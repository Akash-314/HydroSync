-- =============================================================================
-- Migration: 20261212000000_identity_roles_and_enrollments.sql
-- Description: HydroSync Identity, RBAC (Owner, Manager, Instructor, Learner),
--              Program Instructor Assignments, Real-User Enrollments, and
--              Enrollment Audit History with Strict RLS.
-- Project: HydroSync Innovations LLP
-- =============================================================================

-- Ensure shared updated_at trigger function exists
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. OWNER, MANAGER & INSTRUCTOR VERIFICATION FUNCTIONS
-- -----------------------------------------------------------------------------

-- Strict single-owner check (akvines944@gmail.com only)
CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = auth.uid()
      AND LOWER(TRIM(COALESCE(u.email, ''))) = 'akvines944@gmail.com'
      AND u.email_confirmed_at IS NOT NULL
      AND (u.banned_until IS NULL OR u.banned_until <= NOW())
      AND u.deleted_at IS NULL
  );
$$;

REVOKE ALL ON FUNCTION public.is_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_owner() TO anon, authenticated, service_role;

-- Authorized Portal Admin check: Verified Owner OR explicitly invited & active Manager
CREATE OR REPLACE FUNCTION public.is_authorized_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
      AND (u.banned_until IS NULL OR u.banned_until <= NOW())
      AND u.deleted_at IS NULL
      AND (
        LOWER(TRIM(COALESCE(u.email, ''))) = 'akvines944@gmail.com'
        OR EXISTS (
          SELECT 1
          FROM public.admin_users au
          WHERE au.is_active = true
            AND au.role IN ('owner', 'manager')
            AND (
              au.id = u.id
              OR LOWER(TRIM(au.email)) = LOWER(TRIM(COALESCE(u.email, '')))
            )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_authorized_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_authorized_admin() TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. USER PROFILES TABLE (All Auth Accounts Default Strictly to 'learner')
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'learner' CHECK (role IN ('owner', 'manager', 'instructor', 'learner')),
  email_confirmed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON public.user_profiles (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON public.user_profiles (role);

-- Protect role column from self-escalation by any client
CREATE OR REPLACE FUNCTION public.protect_user_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.email := LOWER(TRIM(COALESCE(NEW.email, OLD.email)));

  -- Owner is immutable
  IF NEW.email = 'akvines944@gmail.com' THEN
    NEW.role := 'owner';
    RETURN NEW;
  END IF;

  -- Prevent public users/managers/instructors from escalating roles themselves
  IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('app.internal_role_sync', true) IS DISTINCT FROM 'true'
       AND auth.role() <> 'service_role'
       AND NOT public.is_owner() THEN
      RAISE EXCEPTION 'Security violation: self-assignment or unauthorized modification of user roles is forbidden.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_profile_role ON public.user_profiles;
CREATE TRIGGER trg_protect_user_profile_role
  BEFORE INSERT OR UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_user_profile_role();

DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- -----------------------------------------------------------------------------
-- 3. SECURE ADMIN_USERS MEMBERSHIP (Owner Only Can Invite/Modify Managers)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'admin_users') THEN
    ALTER TABLE public.admin_users
      ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

    -- Clean any legacy non-owner roles outside owner/manager
    DELETE FROM public.admin_users
    WHERE LOWER(TRIM(email)) <> 'akvines944@gmail.com'
      AND role NOT IN ('manager');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.protect_admin_users_membership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email TEXT := LOWER(TRIM(COALESCE(NEW.email, '')));
BEGIN
  IF v_email = '' THEN
    RAISE EXCEPTION 'Email is required for administrator membership.';
  END IF;

  NEW.email := v_email;

  -- Owner record constraints
  IF v_email = 'akvines944@gmail.com' THEN
    NEW.role := 'owner';
    NEW.is_active := true;
    RETURN NEW;
  END IF;

  -- Only the verified Owner (or service_role backend with explicit owner check) can create/modify Manager rows
  IF auth.role() <> 'service_role' AND NOT public.is_owner() THEN
    RAISE EXCEPTION 'Security policy violation: only the Owner may invite or modify management accounts.';
  END IF;

  -- Non-owner staff in admin_users may only hold 'manager'
  NEW.role := 'manager';

  -- Link auth_user_id automatically if verified user already exists
  IF NEW.auth_user_id IS NULL THEN
    SELECT id INTO NEW.auth_user_id
    FROM auth.users
    WHERE LOWER(TRIM(email)) = v_email
    LIMIT 1;
  END IF;

  -- Sync user_profiles if user exists and is confirmed
  PERFORM set_config('app.internal_role_sync', 'true', true);
  UPDATE public.user_profiles up
  SET role = CASE WHEN NEW.is_active THEN 'manager' ELSE 'learner' END,
      updated_at = NOW()
  WHERE LOWER(TRIM(up.email)) = v_email
    AND EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = up.id AND u.email_confirmed_at IS NOT NULL
    );
  PERFORM set_config('app.internal_role_sync', 'false', true);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_single_authorized_admin ON public.admin_users;
DROP TRIGGER IF EXISTS trg_protect_admin_users_membership ON public.admin_users;
CREATE TRIGGER trg_protect_admin_users_membership
  BEFORE INSERT OR UPDATE ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_admin_users_membership();

CREATE OR REPLACE FUNCTION public.on_admin_user_deleted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF LOWER(TRIM(OLD.email)) = 'akvines944@gmail.com' THEN
    RAISE EXCEPTION 'Security policy violation: cannot remove primary Owner membership.';
  END IF;

  IF auth.role() <> 'service_role' AND NOT public.is_owner() THEN
    RAISE EXCEPTION 'Security policy violation: only the Owner may revoke management accounts.';
  END IF;

  PERFORM set_config('app.internal_role_sync', 'true', true);
  UPDATE public.user_profiles
  SET role = CASE
      WHEN EXISTS (SELECT 1 FROM public.instructors i WHERE LOWER(TRIM(i.email)) = LOWER(TRIM(OLD.email)) AND i.is_active = true)
      THEN 'instructor'
      ELSE 'learner'
    END,
    updated_at = NOW()
  WHERE LOWER(TRIM(email)) = LOWER(TRIM(OLD.email));
  PERFORM set_config('app.internal_role_sync', 'false', true);

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_admin_user_deleted ON public.admin_users;
CREATE TRIGGER trg_admin_user_deleted
  BEFORE DELETE ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.on_admin_user_deleted();

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_users_authorized_only" ON public.admin_users;
DROP POLICY IF EXISTS "admin_users_owner_all" ON public.admin_users;
DROP POLICY IF EXISTS "admin_users_self_read" ON public.admin_users;

CREATE POLICY "admin_users_owner_all"
  ON public.admin_users
  FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

CREATE POLICY "admin_users_self_read"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR auth_user_id = auth.uid()
    OR LOWER(TRIM(email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', '')))
  );

REVOKE ALL ON TABLE public.admin_users FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_users TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. INSTRUCTORS DIRECTORY & PROGRAM ASSIGNMENTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.instructors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  specialization TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  invited_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_instructors_email ON public.instructors (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_instructors_user_id ON public.instructors (user_id);

-- Verified Active Instructor check (defined after public.instructors exists)
CREATE OR REPLACE FUNCTION public.is_instructor()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    JOIN public.instructors inst
      ON (inst.user_id = u.id OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(u.email, ''))))
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
      AND (u.banned_until IS NULL OR u.banned_until <= NOW())
      AND u.deleted_at IS NULL
      AND inst.is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_instructor() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_instructor() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.protect_instructors_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email TEXT := LOWER(TRIM(COALESCE(NEW.email, '')));
BEGIN
  IF v_email = '' THEN
    RAISE EXCEPTION 'Instructor email is required.';
  END IF;
  NEW.email := v_email;

  IF auth.role() <> 'service_role' AND NOT public.is_owner() THEN
    RAISE EXCEPTION 'Only the Owner may invite or modify instructor accounts.';
  END IF;

  IF NEW.user_id IS NULL THEN
    SELECT id INTO NEW.user_id
    FROM auth.users
    WHERE LOWER(TRIM(email)) = v_email
    LIMIT 1;
  END IF;

  -- Sync user_profiles role for confirmed non-owner/non-manager users
  IF NEW.user_id IS NOT NULL THEN
    PERFORM set_config('app.internal_role_sync', 'true', true);
    UPDATE public.user_profiles up
    SET role = CASE
        WHEN up.role IN ('owner', 'manager') THEN up.role
        WHEN NEW.is_active THEN 'instructor'
        ELSE 'learner'
      END,
      updated_at = NOW()
    WHERE up.id = NEW.user_id
      AND EXISTS (
        SELECT 1 FROM auth.users u
        WHERE u.id = up.id AND u.email_confirmed_at IS NOT NULL
      );
    PERFORM set_config('app.internal_role_sync', 'false', true);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_instructors_write ON public.instructors;
CREATE TRIGGER trg_protect_instructors_write
  BEFORE INSERT OR UPDATE ON public.instructors
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_instructors_write();

DROP TRIGGER IF EXISTS trg_instructors_updated_at ON public.instructors;
CREATE TRIGGER trg_instructors_updated_at
  BEFORE UPDATE ON public.instructors
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.instructors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "instructors_admin_read" ON public.instructors;
DROP POLICY IF EXISTS "instructors_self_read" ON public.instructors;
DROP POLICY IF EXISTS "instructors_owner_manage" ON public.instructors;

-- Both Owner & Managers can read instructors so Managers can assign them to programs
CREATE POLICY "instructors_admin_read"
  ON public.instructors FOR SELECT TO authenticated
  USING (public.is_authorized_admin());

CREATE POLICY "instructors_self_read"
  ON public.instructors FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR LOWER(TRIM(email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', '')))
  );

-- Only Owner can invite / edit / remove instructors
CREATE POLICY "instructors_owner_manage"
  ON public.instructors FOR ALL TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

REVOKE ALL ON TABLE public.instructors FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.instructors TO authenticated, service_role;

-- Program-to-Instructor Assignments (Owner OR Manager can assign)
CREATE TABLE IF NOT EXISTS public.instructor_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID NOT NULL REFERENCES public.instructors(id) ON DELETE CASCADE,
  program_type TEXT NOT NULL CHECK (program_type IN ('course', 'internship', 'institutional_program')),
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  internship_program_id UUID REFERENCES public.internship_programs(id) ON DELETE CASCADE,
  institutional_program_id UUID REFERENCES public.institutional_programs(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_by_email TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT chk_instructor_assignment_target CHECK (
    (program_type = 'course' AND course_id IS NOT NULL AND internship_program_id IS NULL AND institutional_program_id IS NULL)
    OR (program_type = 'internship' AND internship_program_id IS NOT NULL AND course_id IS NULL AND institutional_program_id IS NULL)
    OR (program_type = 'institutional_program' AND institutional_program_id IS NOT NULL AND course_id IS NULL AND internship_program_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inst_assign_course
  ON public.instructor_assignments (instructor_id, course_id) WHERE course_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_inst_assign_internship
  ON public.instructor_assignments (instructor_id, internship_program_id) WHERE internship_program_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_inst_assign_institutional
  ON public.instructor_assignments (instructor_id, institutional_program_id) WHERE institutional_program_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_instructor_assignments_updated_at ON public.instructor_assignments;
CREATE TRIGGER trg_instructor_assignments_updated_at
  BEFORE UPDATE ON public.instructor_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.instructor_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "instructor_assignments_admin_all" ON public.instructor_assignments;
DROP POLICY IF EXISTS "instructor_assignments_self_read" ON public.instructor_assignments;

CREATE POLICY "instructor_assignments_admin_all"
  ON public.instructor_assignments FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "instructor_assignments_self_read"
  ON public.instructor_assignments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.instructors i
      WHERE i.id = instructor_assignments.instructor_id
        AND i.is_active = true
        AND (i.user_id = auth.uid() OR LOWER(TRIM(i.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );

REVOKE ALL ON TABLE public.instructor_assignments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.instructor_assignments TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. AUTO-SYNC USER PROFILES & CONFIRMED INVITED ROLES FROM auth.users
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_auth_user_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email TEXT := LOWER(TRIM(COALESCE(NEW.email, '')));
  v_name TEXT;
  v_confirmed BOOLEAN := NEW.email_confirmed_at IS NOT NULL;
  v_role TEXT := 'learner';
BEGIN
  IF v_email = '' THEN
    RETURN NEW;
  END IF;

  v_name := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), '');
  IF v_name IS NULL THEN
    v_name := split_part(v_email, '@', 1);
  END IF;

  -- Determine server-verified role ONLY after email confirmation; never read client user_metadata.role
  IF v_email = 'akvines944@gmail.com' THEN
    v_role := 'owner';
  ELSIF v_confirmed THEN
    IF EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE LOWER(TRIM(au.email)) = v_email AND au.is_active = true AND au.role = 'manager'
    ) THEN
      v_role := 'manager';
    ELSIF EXISTS (
      SELECT 1 FROM public.instructors inst
      WHERE LOWER(TRIM(inst.email)) = v_email AND inst.is_active = true
    ) THEN
      v_role := 'instructor';
    END IF;
  END IF;

  PERFORM set_config('app.internal_role_sync', 'true', true);

  INSERT INTO public.user_profiles (id, email, full_name, role, email_confirmed)
  VALUES (NEW.id, v_email, v_name, v_role, v_confirmed)
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(NULLIF(public.user_profiles.full_name, ''), EXCLUDED.full_name),
    role = CASE
      WHEN v_email = 'akvines944@gmail.com' THEN 'owner'
      WHEN v_confirmed THEN v_role
      ELSE public.user_profiles.role
    END,
    email_confirmed = v_confirmed,
    updated_at = NOW();

  -- Link pending invite records once confirmed
  IF v_confirmed THEN
    UPDATE public.admin_users
    SET auth_user_id = NEW.id
    WHERE LOWER(TRIM(email)) = v_email AND auth_user_id IS NULL;

    UPDATE public.instructors
    SET user_id = NEW.id
    WHERE LOWER(TRIM(email)) = v_email AND user_id IS NULL;
  END IF;

  PERFORM set_config('app.internal_role_sync', 'false', true);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auth_user_sync ON auth.users;
CREATE TRIGGER trg_auth_user_sync
  AFTER INSERT OR UPDATE OF email, email_confirmed_at, raw_user_meta_data ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_sync();

-- Backfill existing auth.users rows into user_profiles safely
SELECT set_config('app.internal_role_sync', 'true', true);
INSERT INTO public.user_profiles (id, email, full_name, role, email_confirmed)
SELECT
  u.id,
  LOWER(TRIM(u.email)),
  COALESCE(NULLIF(TRIM(u.raw_user_meta_data->>'full_name'), ''), split_part(LOWER(TRIM(u.email)), '@', 1)),
  CASE
    WHEN LOWER(TRIM(u.email)) = 'akvines944@gmail.com' THEN 'owner'
    WHEN u.email_confirmed_at IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE LOWER(TRIM(au.email)) = LOWER(TRIM(u.email)) AND au.is_active = true AND au.role = 'manager'
    ) THEN 'manager'
    WHEN u.email_confirmed_at IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.instructors inst
      WHERE LOWER(TRIM(inst.email)) = LOWER(TRIM(u.email)) AND inst.is_active = true
    ) THEN 'instructor'
    ELSE 'learner'
  END,
  u.email_confirmed_at IS NOT NULL
FROM auth.users u
WHERE u.email IS NOT NULL
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  email_confirmed = EXCLUDED.email_confirmed,
  role = CASE
    WHEN EXCLUDED.email = 'akvines944@gmail.com' THEN 'owner'
    ELSE public.user_profiles.role
  END;
SELECT set_config('app.internal_role_sync', 'false', true);

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_profiles_self_select" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_self_update" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_admin_select" ON public.user_profiles;

CREATE POLICY "user_profiles_self_select"
  ON public.user_profiles FOR SELECT TO authenticated
  USING (id = auth.uid());

CREATE POLICY "user_profiles_self_update"
  ON public.user_profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "user_profiles_admin_select"
  ON public.user_profiles FOR SELECT TO authenticated
  USING (public.is_authorized_admin());

REVOKE ALL ON TABLE public.user_profiles FROM anon;
GRANT SELECT, UPDATE ON TABLE public.user_profiles TO authenticated;
GRANT ALL ON TABLE public.user_profiles TO service_role;

-- -----------------------------------------------------------------------------
-- 6. PARTICIPANT ENROLLMENTS & ENROLLMENT STATUS HISTORY
--    Submitted applications NEVER create active enrollments automatically.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  program_type TEXT NOT NULL CHECK (program_type IN ('course', 'internship', 'institutional_program')),
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  course_batch_id UUID REFERENCES public.course_batches(id) ON DELETE SET NULL,
  internship_program_id UUID REFERENCES public.internship_programs(id) ON DELETE CASCADE,
  internship_batch_id UUID REFERENCES public.internship_batches(id) ON DELETE SET NULL,
  institutional_program_id UUID REFERENCES public.institutional_programs(id) ON DELETE CASCADE,
  source_application_type TEXT CHECK (
    source_application_type IS NULL OR
    source_application_type IN ('internship_application', 'course_enquiry', 'institutional_enquiry', 'direct_admin')
  ),
  source_application_id UUID,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'completed', 'withdrawn')),
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by_email TEXT,
  notes TEXT,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  completed_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT chk_enrollment_target_fk CHECK (
    (program_type = 'course' AND course_id IS NOT NULL AND internship_program_id IS NULL AND institutional_program_id IS NULL)
    OR (program_type = 'internship' AND internship_program_id IS NOT NULL AND course_id IS NULL AND institutional_program_id IS NULL)
    OR (program_type = 'institutional_program' AND institutional_program_id IS NOT NULL AND course_id IS NULL AND internship_program_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_enrollments_user_status ON public.enrollments (user_id, status);
CREATE INDEX IF NOT EXISTS idx_enrollments_course ON public.enrollments (course_id) WHERE course_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_enrollments_internship ON public.enrollments (internship_program_id) WHERE internship_program_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_enrollments_institutional ON public.enrollments (institutional_program_id) WHERE institutional_program_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_enrollment_user_course
  ON public.enrollments (user_id, course_id) WHERE course_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_enrollment_user_internship
  ON public.enrollments (user_id, internship_program_id) WHERE internship_program_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_enrollment_user_institutional
  ON public.enrollments (user_id, institutional_program_id) WHERE institutional_program_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_enrollments_updated_at ON public.enrollments;
CREATE TRIGGER trg_enrollments_updated_at
  BEFORE UPDATE ON public.enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Maintain immutable timestamp markers when transitioning enrollment status
CREATE OR REPLACE FUNCTION public.handle_enrollment_status_timestamps()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
    NEW.completed_at := NOW();
  ELSIF NEW.status = 'withdrawn' AND NEW.withdrawn_at IS NULL THEN
    NEW.withdrawn_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enrollment_status_timestamps ON public.enrollments;
CREATE TRIGGER trg_enrollment_status_timestamps
  BEFORE INSERT OR UPDATE OF status ON public.enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_enrollment_status_timestamps();

-- Enrollment Status Audit History
CREATE TABLE IF NOT EXISTS public.enrollment_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  old_status TEXT,
  new_status TEXT NOT NULL CHECK (new_status IN ('active', 'inactive', 'completed', 'withdrawn')),
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_email TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_enrollment_history_enrollment ON public.enrollment_status_history (enrollment_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enrollment_history_user ON public.enrollment_status_history (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.record_enrollment_status_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_email TEXT;
BEGIN
  SELECT email INTO v_actor_email FROM auth.users WHERE id = auth.uid();

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.enrollment_status_history (
      enrollment_id, user_id, old_status, new_status, changed_by, changed_by_email, notes
    )
    VALUES (
      NEW.id, NEW.user_id, NULL, NEW.status, COALESCE(auth.uid(), NEW.approved_by), COALESCE(v_actor_email, NEW.approved_by_email), NEW.notes
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.enrollment_status_history (
      enrollment_id, user_id, old_status, new_status, changed_by, changed_by_email, notes
    )
    VALUES (
      NEW.id, NEW.user_id, OLD.status, NEW.status, auth.uid(), COALESCE(v_actor_email, NEW.approved_by_email), NEW.notes
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_record_enrollment_status_history ON public.enrollments;
CREATE TRIGGER trg_record_enrollment_status_history
  AFTER INSERT OR UPDATE OF status ON public.enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.record_enrollment_status_history();

-- Helper function verifying active participant status in SQL RLS
CREATE OR REPLACE FUNCTION public.is_active_participant(p_program_type TEXT, p_program_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.enrollments e
    WHERE e.user_id = auth.uid()
      AND e.status = 'active'
      AND e.program_type = p_program_type
      AND (
        (p_program_type = 'course' AND e.course_id = p_program_id)
        OR (p_program_type = 'internship' AND e.internship_program_id = p_program_id)
        OR (p_program_type = 'institutional_program' AND e.institutional_program_id = p_program_id)
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_participant(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_participant(TEXT, UUID) TO authenticated, service_role;

-- RLS on enrollments & enrollment_status_history
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "enrollments_admin_all" ON public.enrollments;
DROP POLICY IF EXISTS "enrollments_learner_self_read" ON public.enrollments;
DROP POLICY IF EXISTS "enrollments_instructor_program_read" ON public.enrollments;

CREATE POLICY "enrollments_admin_all"
  ON public.enrollments FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Learners can ONLY read their own enrollments (zero write/escalate, zero other learners)
CREATE POLICY "enrollments_learner_self_read"
  ON public.enrollments FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Assigned Instructors can ONLY read enrollments of their specifically assigned programs
CREATE POLICY "enrollments_instructor_program_read"
  ON public.enrollments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.instructor_assignments ia
      JOIN public.instructors inst ON inst.id = ia.instructor_id
      WHERE inst.is_active = true
        AND ia.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
        AND ia.program_type = enrollments.program_type
        AND (
          (enrollments.program_type = 'course' AND ia.course_id = enrollments.course_id)
          OR (enrollments.program_type = 'internship' AND ia.internship_program_id = enrollments.internship_program_id)
          OR (enrollments.program_type = 'institutional_program' AND ia.institutional_program_id = enrollments.institutional_program_id)
        )
    )
  );

REVOKE ALL ON TABLE public.enrollments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.enrollments TO authenticated, service_role;

ALTER TABLE public.enrollment_status_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "enrollment_history_admin_all" ON public.enrollment_status_history;
DROP POLICY IF EXISTS "enrollment_history_learner_self_read" ON public.enrollment_status_history;

CREATE POLICY "enrollment_history_admin_all"
  ON public.enrollment_status_history FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "enrollment_history_learner_self_read"
  ON public.enrollment_status_history FOR SELECT TO authenticated
  USING (user_id = auth.uid());

REVOKE ALL ON TABLE public.enrollment_status_history FROM anon;
GRANT SELECT, INSERT ON TABLE public.enrollment_status_history TO authenticated, service_role;
