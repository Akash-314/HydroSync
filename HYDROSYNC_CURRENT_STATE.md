# HydroSync Innovations LLP — Current State Audit

**Audit Type:** Strictly Read-Only Codebase, Schema, Auth, Storage, and Workflow Inventory  
**Stack:** Next.js 15.5.29 (App Router), TypeScript, Tailwind CSS 3.4.17, Supabase PostgreSQL, Supabase Storage, Vercel  
**Active Supabase Endpoint:** `https://svujimucfycrbxkemxbt.supabase.co`

---

## 1. Public Website Pages & Routes

### Public Informational & Catalog Routes
| Route | Source File | Data Source / Behavior |
| :--- | :--- | :--- |
| `/` | `src/app/page.tsx` | Reads `page_contents` (`home`), `services`, `courses`, `internship_programs`, `projects`, `events`, `testimonials`, `partners` (`force-dynamic`). Hides empty sections; centers hero when `hero.media_url` is null. |
| `/about` | `src/app/about/page.tsx` | Reads `page_contents` (`about`). |
| `/services` | `src/app/services/page.tsx` | Reads `page_contents` (`services`) and `services` table (`is_active = true`, `status = 'published'`). |
| `/courses` | `src/app/courses/page.tsx` | Reads `page_contents`, `courses`, `course_batches`, `faqs`; renders `<CoursesDirectory />`. |
| `/courses/[slug]` | `src/app/courses/[slug]/page.tsx` | Course detail, modules/syllabus JSON, course batches, and enquiry link. |
| `/internships` | `src/app/internships/page.tsx` | Reads `internship_programs`, `internship_batches`, `internship_form_fields`, `faqs`; renders `<InternshipsDirectory />`. |
| `/live-classes` | `src/app/live-classes/page.tsx` | Reads `live_classes` (`is_published = true`, `status = 'published'`). Global flat list (no course/batch FK or participant gating). |
| `/events` | `src/app/events/page.tsx` | Reads `events` (`is_open = true`, `status = 'published'`). Global open events only (no institution target, participant restriction, or special live-event scoping). |
| `/for-schools` | `src/app/for-schools/page.tsx` | Reads `institutional_programs` (`audience IN ('school', 'both')`). Static/CMS cards + `/contact` enquiry link; no continuous track/curriculum delivery or enrolled school portal. |
| `/for-colleges` | `src/app/for-colleges/page.tsx` | Reads `institutional_programs` (`audience IN ('college', 'both')`). Same as above; no batch/continuous college portal or private campus event stream. |
| `/projects` | `src/app/projects/page.tsx` | Reads `projects` (`is_published = true`, `status = 'published'`). |
| `/team` | `src/app/team/page.tsx` | Reads `team_members` (`is_active = true`, `status = 'published'`). Renders all populated public columns unconditionally. |
| `/gallery` | `src/app/gallery/page.tsx` | Reads `gallery_items` via `<GalleryGrid />`. Renders `image_url` and `video_url` ("Watch Video"). |
| `/blog`, `/blog/[slug]` | `src/app/blog/page.tsx`, `src/app/blog/[slug]/page.tsx` | Reads `blog_posts` + `learning_resources`. |
| `/careers` | `src/app/careers/page.tsx` | Reads `careers` and links/submits to `/api/careers`. |
| `/certifications`, `/partners`, `/testimonials`, `/faq` | Respective `src/app/*/page.tsx` | Read `certifications`, `partners`, `testimonials`, `faqs`. |
| `/contact` | `src/app/contact/page.tsx` | Renders `<ContactForm />` submitting to `/api/contact`. |
| `/apply` | `src/app/apply/page.tsx` | Unified intake (`Internship`, `Course Enquiry`, `Event Registration`) backed by `/api/internships`, `/api/courses`, `/api/events`. |
| `/privacy`, `/terms`, `/refund-policy`, `/sitemap`, `not-found` | Respective `src/app/*/page.tsx` | Static/CMS legal & navigation routes. |

### Public Auth & Learner Account Routes
| Route | Source File | Purpose |
| :--- | :--- | :--- |
| `/login` | `src/app/login/page.tsx` | Public user login (`POST /api/auth/login`). |
| `/signup`, `/register` | `src/app/signup/page.tsx`, `src/app/register/page.tsx` | Ordinary user signup (`POST /api/auth/register`) enforcing `emailRedirectTo: /auth/callback?next=/account` and standard `user` role only. |
| `/reset-password` | `src/app/reset-password/page.tsx` | Password reset & update flow (`/api/auth/reset-password`, `/api/auth/update-password`). |
| `/auth/callback` | `src/app/auth/callback/route.ts` | Supabase SSR email verification / PKCE exchange callback. |
| `/account` | `src/app/account/page.tsx` | Authenticated ordinary user portal (`AccountPanel`). Currently shows name, email, verified badge, optional Management shortcut (for allowlisted owner only), Sign Out, and 3 quick links (`/courses`, `/internships`, `/events`). **No enrollment view, live-class schedule, recorded lectures, or notification center.** |
| `/access-denied` | `src/app/access-denied/page.tsx` | Shown when non-allowlisted authenticated users attempt `/admin`. |

---

## 2. Existing Admin Panel & Authentication Architecture

### Security & Access Control
1. **Middleware Gate (`src/middleware.ts`):**
   - Uses `@supabase/ssr` `createServerClient` + `supabase.auth.getUser()` (server-verified JWT).
   - Protects `/admin/*` (excluding `/admin/login`, `/admin/reset-password`) and `/api/admin/*` (excluding `/api/admin/auth/*`).
   - Requires `Boolean(user)`, `Boolean(user.email_confirmed_at)`, and `isAuthorizedAdminEmail(user.email)`.
2. **Server-Only Allowlist (`src/lib/supabase/admin-allowlist.ts`):**
   - Hard-pinned default `akvines944@gmail.com` (`assertServerSide()` prevents client bundling). `getAuthorizedAdminEmails()` filters env overrides strictly to `akvines944@gmail.com`.
3. **Server Session Guard (`src/lib/supabase/auth-guard.ts`):**
   - `verifyAdminSession(requiredRoles?)` verifies `getUser()`, checks `banned_until`, `email_confirmed_at`, allowlist match, and `admin_users` active row; auto-provisions `owner` row for verified allowlisted email if absent.
   - `requireAdminOrRedirect()` protects all SSR `/admin/*` layouts/pages (`src/app/admin/layout.tsx`).
   - `verifyPublicUserSession()` checks any signed-in user without leaking admin allowlist details.
4. **PostgreSQL Enforcement (`supabase/migrations/20261210000000_restrict_admin_rls_and_security.sql`):**
   - `public.is_authorized_admin()` (`SECURITY DEFINER`) checks `auth.users` for `LOWER(TRIM(email)) = 'akvines944@gmail.com'`, non-null `email_confirmed_at`, unbanned, undeleted.
   - `trg_enforce_single_authorized_admin` on `public.admin_users` rejects inserts/updates for any other email and coerces `role := 'owner'`.

### Admin Panel Pages (`/admin/*`) & APIs (`/api/admin/*`)
- **Shell:** `src/app/admin/layout.tsx`, `src/components/admin/admin-shell.tsx`, `admin-sidebar.tsx`, `admin-header.tsx`.
- **Dedicated Editors:**
  - `/admin` (Dashboard KPIs from real DB counts + quick actions + activity logs)
  - `/admin/pages`, `/admin/pages/[slug]` (Structured section CMS + `content_revisions`)
  - `/admin/courses`, `/admin/courses/new`, `/admin/courses/[id]` (`CourseEditor`: syllabus, optional fields, `course_batches`)
  - `/admin/internships`, `/admin/internships/new`, `/admin/internships/[id]` (`InternshipEditor`: optional fields, `internship_batches`), `/admin/internships/applications` (Pipeline, signed resume download, status history), `/admin/internships/fields` (Dynamic form builder)
  - `/admin/events`, `/admin/events/new`, `/admin/events/[id]` (`EventEditor`)
  - `/admin/projects`, `/admin/projects/new`, `/admin/projects/[id]` (`ProjectEditor`)
  - `/admin/team`, `/admin/team/new`, `/admin/team/[id]` (`TeamEditor`)
  - `/admin/blog`, `/admin/blog/new`, `/admin/blog/[id]` (`BlogEditor`)
  - `/admin/gallery` (Modal CRUD for `gallery_items`)
  - `/admin/submissions` (Unified inbox across contact, course, event, institutional, career, newsletter)
  - `/admin/media` (Lists/uploads to 4 allowed buckets via `/api/admin/media`)
  - `/admin/settings`, `/admin/team-access`, `/admin/login`, `/admin/reset-password`
- **Generic Collection CMS (`/api/admin/collections/[collection]` via `CollectionCmsManager`):**
  - Powers `/admin/services`, `/admin/live-classes`, `/admin/resources`, `/admin/careers`, `/admin/certifications`, `/admin/institutional`, `/admin/testimonials`, `/admin/partners`, `/admin/faqs`.

---

## 3. Existing Supabase Database Schema & Migrations

### Applied / Defined Migrations (`supabase/migrations/`)
1. `20261113000000_create_submission_tables.sql` & `20261113_master_schema_and_storage.sql`
2. `20261113000001_create_catalog_tables.sql`
3. `20261113000002_create_storage_buckets.sql`
4. `20261113000003_create_admin_and_management_tables.sql`
5. `20261113000004_create_gallery_table.sql`
6. `20261210000000_restrict_admin_rls_and_security.sql`
7. `20261210000001_minimal_content_cms_schema.sql`

### Active Tables Inventory (32 Typed Entities in `src/lib/supabase/types.ts`)
- **Submissions (Private; `anon` INSERT only, `is_authorized_admin()` SELECT/UPDATE/DELETE):**
  `contact_enquiries`, `internship_applications`, `course_enquiries`, `event_registrations`, `institutional_enquiries`, `career_applications`, `newsletter_subscriptions`.
- **Catalog & CMS (`anon` read `published` rows only; admin full access):**
  `courses`, `course_batches`, `internship_programs`, `internship_batches`, `internship_form_fields`, `services`, `events`, `projects`, `team_members`, `gallery_items`, `blog_posts`, `live_classes`, `learning_resources`, `careers`, `certifications`, `institutional_programs`, `testimonials`, `partners`, `faqs`, `page_contents`, `site_settings`.
- **Admin / Audit (Admin only):**
  `admin_users`, `admin_activity_logs`, `application_status_history`, `content_revisions`.
- **Legacy Aliases Present in Live DB (per `scripts/test-integration.js`):**
  `batches`, `form_field_configs`, `page_sections`, `admin_audit_logs`, `candidate_status_history`.

### Storage Buckets (`20261113000002_create_storage_buckets.sql`)
1. `application-attachments` (`public: false`, 10 MB, `.pdf/.doc/.docx/.zip`)
2. `public-assets` (`public: true`, 20 MB, `.png/.jpg/.webp/.svg/.pdf`)
3. `project-media` (`public: true`, 25 MB, `.png/.jpg/.webp/.svg/.pdf`)
4. `gallery` (`public: true`, 25 MB, `.png/.jpg/.webp`)

> **Known Storage Gap Identified:** `CollectionCmsManager` (`src/components/admin/collection-cms-manager.tsx:148`) configures `learning_resources` uploads with `bucket: 'resource-files'`, which is **missing** from `20261113000002_create_storage_buckets.sql` and rejected (`400 Invalid bucket`) by `ALLOWED_BUCKETS` in `src/app/api/admin/media/route.ts:4`.

---

## 4. Existing User Profiles & Roles
- **Authentication Users (`auth.users`):** Supabase Email/Password + email confirmation (`/auth/callback`). Ordinary users store only `user_metadata.full_name`; there is **no `public.user_profiles` or `learner_profiles` table**.
- **Admin Membership (`public.admin_users`):** Supports `AdminRole` TypeScript union (`owner | super_admin | manager | course_manager | internship_manager | content_editor`), currently **hard-locked at DB trigger + API + middleware** to the single owner `akvines944@gmail.com` (`role = 'owner'`). Note: **no `instructor` role or multi-instructor permission model exists**, nor any institution coordinator role.
- **Participants / Learners:** **No normalized `enrollments`, `batch_enrollments`, `internship_enrollments`, or `user_id` link on `internship_applications` / `course_enquiries` / `event_registrations` exists.** Everything today is unauthenticated lead/application submission rows keyed only by applicant `email`.

---

## 5. Feature-by-Feature Current Status vs New Requirements

| Requirement | Current State | What Exists | What Is Missing |
| :--- | :--- | :--- | :--- |
| **1. Services with downloadable PDF attachments** | Partial (text/image only) | `services` table, `/services` public page, `CollectionCmsManager` (`services` template), `public-assets` bucket allows `application/pdf`. | DB columns (`pdf_url`, `brochure_title` or `attachments` JSONB), Admin PDF upload field + API handling, Public PDF download CTA on `/services` (and `ServiceCard`), clean URL validation. |
| **2. Team member profiles & field-level visibility** | Partial (entity-level publish only) | `team_members` table (`full_name`, `role`, `department`, `bio`, `avatar_url`, `linkedin_url`, `skills`, `social_links`), `TeamEditor`, `/team` page. Note `TeamMemberCard` is legacy unused static component (`member.name` without image `<img>`). | `field_visibility` / `visible_fields` JSONB (or boolean flags) allowing per-profile toggle of bio, avatar, department, skills, LinkedIn/social links, email/phone; Admin checkboxes in `TeamEditor`; public `/team` + card conditional enforcement. |
| **3. Gallery cards with Google Drive destinations** | Partial (image + generic `video_url`) | `gallery_items` (`image_url`, `video_url`, `caption`, `alt_text`), `/admin/gallery`, `<GalleryGrid />`. | Explicit Google Drive / external album destination column (`external_url` / `drive_url`, optional link label/type), Drive URL validation, clear clickable card action on `<GalleryGrid />` ("Open in Google Drive" / media destination) distinct from `video_url`. |
| **4. Summer & Winter internship cycles** | Missing structured cycles | `internship_programs` + `internship_batches` (free-text `batch_name`, `start_date`, `end_date`), static placeholder in settings ("Summer 2026..."). | Structured `cycle_type` / `season` (`summer | winter | special` etc.) & `academic_year` / `cycle_label` columns + indexes on `internship_batches` (or `internship_cycles` FK), season filter tabs in `/internships`, admin cycle selector & grouping. |
| **5. Internship-specific recorded lectures** | Missing | `live_classes.recorded_url` (unlinked global field) and `learning_resources`. | Normalized `internship_lectures` (or typed `recorded_lectures` linked to `internship_programs` & optionally `internship_batches`), module/week ordering, duration, video/recording URL, resource attachment, participant access policy (public preview vs enrolled interns only), Admin CRUD & Intern playback UI in `/account` or track portal. |
| **6. Course & batch-based live classes** | Partial (flat unlinked `live_classes`) | `live_classes` table (`title`, `slug`, `subject`, `schedule`, `duration`, `instructor`, `meeting_url`, `recorded_url`), `courses`, `course_batches`, `/live-classes`. | Foreign keys `course_id`, `batch_id` (and optionally `internship_batch_id` / `institutional_program_id`), `starts_at`/`ends_at` TIMESTAMPTZ (not free-text string), `status` (`scheduled | live | completed | cancelled`), audience gating (`public` vs `enrolled_batch_only`), Calendar/Batch join view, instructor assignment. |
| **7. Continuous school & college learning** | Partial (static marketing cards) | `institutional_programs` (`audience: school | college | both`), `/for-schools`, `/for-colleges`, `institutional_enquiries`. | Institution entity (`institutions`), multi-module continuous learning tracks (`learning_tracks` / recurring schedules / session series for partner schools & colleges), enrolled institution membership (`institution_memberships` / student access codes), continuous resource/class feed. |
| **8. Institution-specific special live events** | Missing | `events` (global open public events), `institutional_programs`. | `scope` (`public | institutional | cohort`), `institution_id` (nullable FK), `access_code` or `is_private` gating on `events` / special live sessions, targeted registration/RSVP flow for partner schools & colleges. |
| **9. Notifications for active enrolled participants only** | Missing | None. `auth-guard.ts` has no notification/enrollment lookup; no notification table exists. | `enrollments` / `program_participants` source of truth (`status = 'active'`), `notifications` & `notification_recipients` (or scoped `notifications`) tables with strict RLS ensuring only `user_id = auth.uid()` WITH active enrollment can SELECT/mark read. |
| **10. Admin & instructor scheduling** | Missing structured scheduling & instructor RBAC | Admin forms use plain text strings (`schedule TEXT` on `course_batches`, `internship_batches`, `live_classes`); `admin_users` trigger blocks anyone except `akvines944@gmail.com`. | Normalized `schedules` / structured `starts_at` + `ends_at` + `timezone` + `recurrence_rule` + `instructor_id`; safe RBAC extension (separate `instructors` profile or scoped `staff_permissions` / instructor portal without opening full `/admin` owner allowlist unnecessarily); conflict/calendar admin scheduler UI. |
| **11. Learner notification center** | Missing | `/account` (`AccountPanel.tsx`) renders static 3-card quick links only. | Learner notification bell/feed API (`/api/learner/notifications`), unread count badge in `<Navbar />` (for signed-in users), `/account/notifications` or `<NotificationCenter />` inside `/account` with mark-as-read & target deep-links (live class join link, lecture drop, cycle update), and zero public exposure. |
