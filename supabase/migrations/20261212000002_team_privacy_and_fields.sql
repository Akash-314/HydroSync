-- =============================================================================
-- Migration: 20261212000002_team_privacy_and_fields.sql
-- Description: Adds joining_date and address to public.team_members,
--              enforces private-by-default field_visibility flags, and exposes
--              a sanitized public.team_members_public view so unapproved PII
--              cannot be read directly via the Supabase Data API.
-- Project: HydroSync Innovations LLP
-- =============================================================================

ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS joining_date DATE,
  ADD COLUMN IF NOT EXISTS address TEXT;

ALTER TABLE public.team_members
  ALTER COLUMN field_visibility
  SET DEFAULT '{"show_avatar":true,"show_role":true,"show_department":true,"show_bio":true,"show_skills":true,"show_linkedin":true,"show_social_links":true,"show_email":false,"show_phone":false,"show_address":false,"show_joining_date":false}'::jsonb;

-- Sanitized Public View: masks every unapproved field at SQL level
CREATE OR REPLACE VIEW public.team_members_public AS
SELECT
  id,
  created_at,
  updated_at,
  full_name,
  CASE WHEN COALESCE((field_visibility->>'show_role')::boolean, true) THEN role ELSE NULL END AS role,
  CASE WHEN COALESCE((field_visibility->>'show_department')::boolean, true) THEN department ELSE NULL END AS department,
  CASE WHEN COALESCE((field_visibility->>'show_bio')::boolean, true) THEN bio ELSE NULL END AS bio,
  CASE WHEN COALESCE((field_visibility->>'show_avatar')::boolean, true) THEN avatar_url ELSE NULL END AS avatar_url,
  CASE WHEN COALESCE((field_visibility->>'show_linkedin')::boolean, true) THEN linkedin_url ELSE NULL END AS linkedin_url,
  CASE WHEN COALESCE((field_visibility->>'show_skills')::boolean, true) THEN skills ELSE '{}'::text[] END AS skills,
  CASE WHEN COALESCE((field_visibility->>'show_social_links')::boolean, true) THEN social_links ELSE '{}'::jsonb END AS social_links,
  CASE WHEN COALESCE((field_visibility->>'show_email')::boolean, false) THEN email ELSE NULL END AS email,
  CASE WHEN COALESCE((field_visibility->>'show_phone')::boolean, false) THEN phone ELSE NULL END AS phone,
  CASE WHEN COALESCE((field_visibility->>'show_address')::boolean, false) THEN address ELSE NULL END AS address,
  CASE WHEN COALESCE((field_visibility->>'show_joining_date')::boolean, false) THEN joining_date ELSE NULL END AS joining_date,
  display_order,
  status,
  is_active,
  field_visibility
FROM public.team_members
WHERE is_active = true AND status = 'published';

REVOKE ALL ON TABLE public.team_members FROM anon;
DROP POLICY IF EXISTS "team_members_public_read" ON public.team_members;
DROP POLICY IF EXISTS "team_members_admin_select" ON public.team_members;
CREATE POLICY "team_members_admin_select"
  ON public.team_members FOR SELECT TO authenticated
  USING (public.is_authorized_admin());

GRANT SELECT ON public.team_members_public TO anon, authenticated, service_role;
