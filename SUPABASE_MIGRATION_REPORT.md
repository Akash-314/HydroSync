# Supabase Migration & Sync Report

**Migration Added:** `supabase/migrations/20261210000001_minimal_content_cms_schema.sql`  
**Combined Dashboard Script Updated:** `supabase/RUN_IN_SUPABASE_SQL_EDITOR.sql` (Section 5)

---

## 1. Schema Changes Applied in Migration `20261210000001`

1. **Relaxed Mandatory Constraints on Optional Columns**
   - `courses`: dropped `NOT NULL` on `category`, `level`, `duration_weeks`, `learning_mode`, `price_inr`, `short_description`; dropped rigid check constraints; added optional template columns (`duration_label`, `cover_image_url`, `discount_text`, `detailed_description`, `eligibility`, `learning_outcomes`, `technologies`, `instructor_info`, `certificate_info`, `featured`, `seo_title`, `seo_description`, `status`, `created_by`, `updated_by`).
   - `internship_programs`: dropped `NOT NULL` on `domain`, `duration`, `mode`, `short_description`, `seats_available`; dropped `internship_programs_mode_check`; added optional fields & application config columns (`category`, `detailed_description`, `cover_image_url`, `prerequisites`, `benefits`, `hardware_package`, `technologies`, `stipend_info`, `application_deadline`, `applications_enabled`, `resume_required`, `required_documents`, `custom_questions`, `status`, `created_by`, `updated_by`).
   - `services`, `events`, `projects`, `team_members`, `gallery_items`, `blog_posts`, `testimonials`, `partners`, `faqs`: dropped `NOT NULL` / restrictive checks on optional metadata columns and standardized `status` (`'draft' | 'published' | 'archived'`), `created_by`, `updated_by`, and missing optional template columns (`deliverables`, `technologies`, `documentation_url`, `github_url`, `features`, `outcomes`, `images`, `video_url`, `alt_text`, `attachments`, `seo_title`, `seo_description`, `skills`, `social_links`, `display_order` on `testimonials`).

2. **New Typed CMS Tables Created**
   - `public.course_batches` & `public.internship_batches` (nullable schedule/capacity/dates, RLS restricted to `is_authorized_admin()` for writes and `is_open = true` / `is_active = true` for public reads).
   - `public.live_classes`
   - `public.learning_resources`
   - `public.careers`
   - `public.certifications`
   - `public.institutional_programs` (`audience IN ('school', 'college', 'both')`)

3. **Security & Grants**
   - Public read (`SELECT` for `anon, authenticated`) requires both `status = 'published'` AND boolean visibility flag (`is_published = true` / `is_active = true` / `is_open = true`).
   - Write operations (`INSERT`, `UPDATE`, `DELETE`) on all CMS and batch tables require `public.is_authorized_admin()` (`akvines944@gmail.com` with verified email).
   - Storage buckets configured (`public-assets`, `gallery`, `project-media`, `blog-media`, `resource-files`, `application-attachments` with private access for applicant resumes).

---

## 2. Deployment Action Required on Remote Supabase Project

Because the local environment does not store `SUPABASE_SERVICE_ROLE_KEY` or run the Supabase CLI directly against the remote database, apply the schema additions safely in the remote Supabase Dashboard:

1. Open your Supabase project -> **SQL Editor**.
2. Execute `supabase/RUN_IN_SUPABASE_SQL_EDITOR.sql` (non-destructive, fully idempotent with `IF EXISTS` / `IF NOT EXISTS`).
3. Verify zero seeded demo records exist in production tables unless intentionally published by `akvines944@gmail.com`.
