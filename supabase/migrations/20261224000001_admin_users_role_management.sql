-- ============================================================================
-- MIGRATION: 20261224000001_admin_users_role_management.sql
-- HydroSync Admin "Users" Permission Management (Admin-Only Enforcement)
--
-- Enables verified Admins to grant/revoke:
--   1. 'admin'                 -> full Admin Panel access (admin_users)
--   2. 'internship_instructor' -> Internship Instructor workspace (instructors)
--   3. 'learner'               -> default ordinary participant (revokes elevated roles)
--
-- Security:
--   - ONLY verified Admins (public.is_authorized_admin()) may view all users
--     or modify permissions in SQL RLS & RPC.
--   - Ordinary learners, instructors, and anonymous callers are strictly denied.
--   - Primary Owner (akvines944@gmail.com) is immutable and cannot be downgraded.
-- ============================================================================

-- 1. Support 'owner', 'manager', and 'admin' roles cleanly in admin_users
ALTER TABLE public.admin_users
  DROP CONSTRAINT IF EXISTS admin_users_role_check;

ALTER TABLE public.admin_users
  ADD CONSTRAINT admin_users_role_check
  CHECK (role IN ('owner', 'manager', 'admin', 'super_admin'));

-- Ensure is_authorized_admin() recognizes owner, manager, admin, and super_admin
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
      AND (u.banned_until IS NULL OR u.banned_until <= NOW())
      AND u.deleted_at IS NULL
      AND (
        LOWER(TRIM(COALESCE(u.email, ''))) = 'akvines944@gmail.com'
        OR EXISTS (
          SELECT 1
          FROM public.admin_users au
          WHERE au.is_active = true
            AND au.role IN ('owner', 'manager', 'admin', 'super_admin')
            AND (
              au.id = u.id
              OR au.auth_user_id = u.id
              OR LOWER(TRIM(au.email)) = LOWER(TRIM(COALESCE(u.email, '')))
            )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_authorized_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_authorized_admin() TO anon, authenticated, service_role;

-- 2. Allow authorized Admins (and forbid learners/instructors) to manage admin_users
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

  -- Protect primary Owner account from modification by anyone other than Owner/service_role
  IF v_email = 'akvines944@gmail.com' THEN
    IF auth.role() <> 'service_role' AND NOT public.is_owner() AND current_setting('app.internal_role_sync', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Primary Owner membership cannot be modified.';
    END IF;
    NEW.role := 'owner';
    NEW.is_active := true;
    RETURN NEW;
  END IF;

  -- Strictly require Admin authorization (never allow learners or instructors)
  IF current_setting('app.internal_role_sync', true) IS DISTINCT FROM 'true'
     AND auth.role() <> 'service_role'
     AND NOT public.is_authorized_admin() THEN
    RAISE EXCEPTION 'Security policy violation: only an administrator may assign admin permissions.'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.role NOT IN ('manager', 'admin', 'super_admin') THEN
    NEW.role := 'manager';
  END IF;

  IF NEW.auth_user_id IS NULL THEN
    SELECT id INTO NEW.auth_user_id
    FROM auth.users
    WHERE LOWER(TRIM(email)) = v_email
    LIMIT 1;
  END IF;

  PERFORM set_config('app.internal_role_sync', 'true', true);
  UPDATE public.user_profiles up
  SET role = CASE WHEN NEW.is_active THEN 'manager' ELSE 'learner' END,
      updated_at = NOW()
  WHERE LOWER(TRIM(up.email)) = v_email;
  PERFORM set_config('app.internal_role_sync', 'false', true);

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_admin_users_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF LOWER(TRIM(COALESCE(OLD.email, ''))) = 'akvines944@gmail.com' THEN
    RAISE EXCEPTION 'Primary Owner membership cannot be deleted.';
  END IF;

  IF current_setting('app.internal_role_sync', true) IS DISTINCT FROM 'true'
     AND auth.role() <> 'service_role'
     AND NOT public.is_authorized_admin() THEN
    RAISE EXCEPTION 'Security policy violation: only an administrator may revoke admin permissions.'
      USING ERRCODE = '42501';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_admin_users_delete ON public.admin_users;
CREATE TRIGGER trg_protect_admin_users_delete
  BEFORE DELETE ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_admin_users_delete();

-- 3. Allow authorized Admins to grant/revoke Internship Instructor roles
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

  IF current_setting('app.internal_role_sync', true) IS DISTINCT FROM 'true'
     AND auth.role() <> 'service_role'
     AND NOT public.is_authorized_admin() THEN
    RAISE EXCEPTION 'Security policy violation: only an administrator may assign instructor permissions.'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.user_id IS NULL THEN
    SELECT id INTO NEW.user_id
    FROM auth.users
    WHERE LOWER(TRIM(email)) = v_email
    LIMIT 1;
  END IF;

  IF NEW.user_id IS NOT NULL THEN
    PERFORM set_config('app.internal_role_sync', 'true', true);
    UPDATE public.user_profiles up
    SET role = CASE
        WHEN up.role IN ('owner', 'manager') THEN up.role
        WHEN NEW.is_active THEN 'instructor'
        ELSE 'learner'
      END,
      updated_at = NOW()
    WHERE up.id = NEW.user_id;
    PERFORM set_config('app.internal_role_sync', 'false', true);
  END IF;

  RETURN NEW;
END;
$$;

-- Protect role column in user_profiles so only Admins (not learners/instructors) can update roles
CREATE OR REPLACE FUNCTION public.protect_user_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.email := LOWER(TRIM(COALESCE(NEW.email, OLD.email)));

  IF NEW.email = 'akvines944@gmail.com' THEN
    NEW.role := 'owner';
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('app.internal_role_sync', true) IS DISTINCT FROM 'true'
       AND auth.role() <> 'service_role'
       AND NOT public.is_authorized_admin() THEN
      RAISE EXCEPTION 'Security violation: self-assignment or unauthorized modification of user roles is forbidden.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 4. Update RLS Policies for Admin-only User Permission Management
DROP POLICY IF EXISTS "admin_users_owner_all" ON public.admin_users;
DROP POLICY IF EXISTS "admin_users_admin_all" ON public.admin_users;
CREATE POLICY "admin_users_admin_all"
  ON public.admin_users
  FOR ALL
  TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

DROP POLICY IF EXISTS "instructors_owner_manage" ON public.instructors;
DROP POLICY IF EXISTS "instructors_admin_manage" ON public.instructors;
CREATE POLICY "instructors_admin_manage"
  ON public.instructors
  FOR ALL
  TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Allow admins to manage user_roles if table exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_roles') THEN
    DROP POLICY IF EXISTS "user_roles_owner_manage" ON public.user_roles;
    DROP POLICY IF EXISTS "user_roles_admin_manage" ON public.user_roles;
    CREATE POLICY "user_roles_admin_manage"
      ON public.user_roles
      FOR ALL
      TO authenticated
      USING (public.is_authorized_admin())
      WITH CHECK (public.is_authorized_admin());
  END IF;
END $$;

-- 5. Hardened Atomic RPC for Admin Permission Assignment
--    Accepts: 'admin' | 'internship_instructor' | 'learner'
CREATE OR REPLACE FUNCTION public.admin_assign_user_permission(
  p_target_email TEXT,
  p_permission TEXT,
  p_full_name TEXT DEFAULT NULL,
  p_specialization TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_clean_email TEXT := LOWER(TRIM(COALESCE(p_target_email, '')));
  v_perm TEXT := LOWER(TRIM(COALESCE(p_permission, 'learner')));
  v_user_id UUID;
  v_name TEXT;
  v_spec TEXT;
BEGIN
  IF NOT public.is_authorized_admin() THEN
    RAISE EXCEPTION 'Forbidden: only administrators can assign user permissions.'
      USING ERRCODE = '42501';
  END IF;

  IF v_clean_email = '' THEN
    RAISE EXCEPTION 'Target user email is required.';
  END IF;

  IF v_perm NOT IN ('admin', 'internship_instructor', 'learner') THEN
    RAISE EXCEPTION 'Invalid permission "%". Must be admin, internship_instructor, or learner.', v_perm;
  END IF;

  IF v_clean_email = 'akvines944@gmail.com' AND v_perm <> 'admin' THEN
    RAISE EXCEPTION 'Primary Owner (akvines944@gmail.com) cannot be downgraded.';
  END IF;

  SELECT u.id, COALESCE(NULLIF(TRIM(p_full_name), ''), up.full_name, NULLIF(TRIM(u.raw_user_meta_data->>'full_name'), ''), split_part(v_clean_email, '@', 1))
  INTO v_user_id, v_name
  FROM auth.users u
  LEFT JOIN public.user_profiles up ON up.id = u.id
  WHERE LOWER(TRIM(u.email)) = v_clean_email
  LIMIT 1;

  v_name := COALESCE(NULLIF(TRIM(v_name), ''), split_part(v_clean_email, '@', 1));
  v_spec := COALESCE(NULLIF(TRIM(p_specialization), ''), 'Internship Instructor');

  PERFORM set_config('app.internal_role_sync', 'true', true);

  IF v_perm = 'admin' THEN
    INSERT INTO public.admin_users (id, auth_user_id, email, full_name, role, is_active, invited_by, updated_at)
    VALUES (
      COALESCE(v_user_id, gen_random_uuid()),
      v_user_id,
      v_clean_email,
      v_name,
      CASE WHEN v_clean_email = 'akvines944@gmail.com' THEN 'owner' ELSE 'manager' END,
      true,
      v_actor_id,
      NOW()
    )
    ON CONFLICT (email) DO UPDATE SET
      auth_user_id = COALESCE(EXCLUDED.auth_user_id, public.admin_users.auth_user_id),
      full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.admin_users.full_name),
      role = CASE WHEN v_clean_email = 'akvines944@gmail.com' THEN 'owner' ELSE 'manager' END,
      is_active = true,
      updated_at = NOW();

    -- Deactivate non-admin instructor record if switching solely to admin
    UPDATE public.instructors
    SET is_active = false, updated_at = NOW()
    WHERE LOWER(TRIM(email)) = v_clean_email;

    IF v_user_id IS NOT NULL THEN
      UPDATE public.user_profiles
      SET role = CASE WHEN v_clean_email = 'akvines944@gmail.com' THEN 'owner' ELSE 'manager' END,
          updated_at = NOW()
      WHERE id = v_user_id;
    END IF;

  ELSIF v_perm = 'internship_instructor' THEN
    -- Revoke admin access unless primary owner
    DELETE FROM public.admin_users
    WHERE LOWER(TRIM(email)) = v_clean_email
      AND LOWER(TRIM(email)) <> 'akvines944@gmail.com';

    INSERT INTO public.instructors (user_id, email, full_name, specialization, is_active, invited_by, updated_at)
    VALUES (v_user_id, v_clean_email, v_name, v_spec, true, v_actor_id, NOW())
    ON CONFLICT (email) DO UPDATE SET
      user_id = COALESCE(EXCLUDED.user_id, public.instructors.user_id),
      full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.instructors.full_name),
      specialization = EXCLUDED.specialization,
      is_active = true,
      updated_at = NOW();

    IF v_user_id IS NOT NULL THEN
      UPDATE public.user_profiles
      SET role = 'instructor',
          updated_at = NOW()
      WHERE id = v_user_id;
    END IF;

  ELSE
    -- Reset to ordinary learner
    DELETE FROM public.admin_users
    WHERE LOWER(TRIM(email)) = v_clean_email
      AND LOWER(TRIM(email)) <> 'akvines944@gmail.com';

    UPDATE public.instructors
    SET is_active = false, updated_at = NOW()
    WHERE LOWER(TRIM(email)) = v_clean_email;

    IF v_user_id IS NOT NULL THEN
      UPDATE public.user_profiles
      SET role = 'learner',
          updated_at = NOW()
      WHERE id = v_user_id;
    END IF;
  END IF;

  PERFORM set_config('app.internal_role_sync', 'false', true);

  RETURN jsonb_build_object(
    'success', true,
    'email', v_clean_email,
    'user_id', v_user_id,
    'permission', v_perm
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_assign_user_permission(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_assign_user_permission(TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;
