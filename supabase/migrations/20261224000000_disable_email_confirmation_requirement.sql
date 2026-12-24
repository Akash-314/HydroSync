-- ============================================================================
-- MIGRATION: 20261224000000_disable_email_confirmation_requirement.sql
-- HydroSync One-Time Registration (No Email Confirmation Required)
-- 1. Confirm all existing accounts in auth.users & public.user_profiles
-- 2. Auto-confirm new registrations via BEFORE INSERT trigger on auth.users
-- 3. Remove email_confirmed_at IS NOT NULL gating from RBAC helper functions
-- ============================================================================

-- 1. Auto-confirm all existing unconfirmed users (never touches generated column confirmed_at)
DO $$
BEGIN
  UPDATE auth.users
  SET email_confirmed_at = COALESCE(email_confirmed_at, now())
  WHERE email_confirmed_at IS NULL;
EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
  RAISE NOTICE 'Skipped auth.users backfill: %', SQLERRM;
END $$;

ALTER TABLE public.user_profiles
  ALTER COLUMN email_confirmed SET DEFAULT true;

UPDATE public.user_profiles
SET email_confirmed = true,
    updated_at = NOW()
WHERE email_confirmed = false;

-- 2. Auto-confirm new registrations at insert time so one-time sign-up requires no confirmation link
CREATE OR REPLACE FUNCTION public.auto_confirm_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN
    NEW.email_confirmed_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  DROP TRIGGER IF EXISTS trg_auto_confirm_auth_user ON auth.users;
  CREATE TRIGGER trg_auto_confirm_auth_user
    BEFORE INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.auto_confirm_auth_user();
EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
  RAISE NOTICE 'Could not attach trg_auto_confirm_auth_user on auth.users: %', SQLERRM;
END $$;

-- 3. Update RBAC helper functions without requiring email_confirmed_at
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
      AND (u.banned_until IS NULL OR u.banned_until <= NOW())
      AND u.deleted_at IS NULL
  );
$$;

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
            AND au.role IN ('owner', 'manager')
            AND (
              au.id = u.id
              OR LOWER(TRIM(au.email)) = LOWER(TRIM(COALESCE(u.email, '')))
            )
        )
      )
  );
$$;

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
      AND (u.banned_until IS NULL OR u.banned_until <= NOW())
      AND u.deleted_at IS NULL
      AND inst.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_auth_user_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email TEXT := LOWER(TRIM(COALESCE(NEW.email, '')));
  v_name TEXT;
  v_role TEXT := 'learner';
BEGIN
  IF v_email = '' THEN
    RETURN NEW;
  END IF;

  v_name := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), '');
  IF v_name IS NULL THEN
    v_name := split_part(v_email, '@', 1);
  END IF;

  IF v_email = 'akvines944@gmail.com' THEN
    v_role := 'owner';
  ELSIF EXISTS (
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

  PERFORM set_config('app.internal_role_sync', 'true', true);

  INSERT INTO public.user_profiles (id, email, full_name, role, email_confirmed)
  VALUES (NEW.id, v_email, v_name, v_role, true)
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(NULLIF(public.user_profiles.full_name, ''), EXCLUDED.full_name),
    role = CASE
      WHEN v_email = 'akvines944@gmail.com' THEN 'owner'
      ELSE v_role
    END,
    email_confirmed = true,
    updated_at = NOW();

  UPDATE public.admin_users
  SET auth_user_id = NEW.id
  WHERE LOWER(TRIM(email)) = v_email AND auth_user_id IS NULL;

  UPDATE public.instructors
  SET user_id = NEW.id
  WHERE LOWER(TRIM(email)) = v_email AND user_id IS NULL;

  PERFORM set_config('app.internal_role_sync', 'false', true);
  RETURN NEW;
END;
$$;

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
