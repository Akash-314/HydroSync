# HydroSync Innovations LLP — Non-Breaking Implementation & Migration Plan

**Objective:** Deliver all 11 new product, LMS-lite, scheduling, and participant-notification capabilities step-by-step without rebuilding public pages, altering the existing `akvines944@gmail.com` admin allowlist, or losing/corrupting existing Supabase data.

---

## Phase 0 — Pre-Flight & Missing Baseline Repair
- **Goal:** Fix existing bucket drift before adding new media-backed features.
- **Tasks:**
  1. Verify live Supabase migration parity between local `supabase/migrations/*.sql` and remote `https://svujimucfycrbxkemxbt.supabase.co` (`test-integration.js` noted legacy aliases vs `20261210000001`).
  2. Configure `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` & Vercel server env (server-only, never exposed client-side) so server-side user lookup (`enrollments` email-to-UUID matching, signed URLs, notification dispatch) operates reliably alongside SSR cookies.
  3. Add `'resource-files'` bucket in SQL migration + add `'resource-files'` to `ALLOWED_BUCKETS` in `src/app/api/admin/media/route.ts`.
- **Rollback:** Drop bucket/revert `ALLOWED_BUCKETS` array; zero schema disruption.

---

## Phase 1 — Schema & Security Migration (`20261212000000_domain_extensions.sql`)
Create **idempotent** (`ADD COLUMN IF NOT EXISTS`, `CREATE TABLE IF NOT EXISTS`) PostgreSQL migrations:
1. **Alter Existing Tables (Zero Breaking Changes — All New Columns Nullable or Defaulted):**
   - `services`: `brochure_pdf_url`, `brochure_label`, `brochure_size_bytes`.
   - `team_members`: `field_visibility JSONB` (defaults to all `true` so existing records behave identically).
   - `gallery_items`: `destination_url`, `destination_type`, `destination_label`.
   - `internship_batches`: `cycle_season`, `cycle_year`, `cycle_code`.
   - `events`: `institution_id`, `event_scope`, `live_stream_url`.
   - `live_classes`: `course_id`, `course_batch_id`, `internship_program_id`, `internship_batch_id`, `institutional_program_id`, `instructor_id`, `starts_at`, `ends_at`, `timezone`, `session_status`, `visibility_scope`.
2. **Create Net-New Tables + Indexes + Triggers:**
   - `institutions`
   - `institutional_learning_tracks`
   - `instructors`
   - `internship_lectures`
   - `enrollments` (with active-participant SQL helper `public.is_active_participant(...)`)
   - `notifications` & `notification_recipients`
3. **Strict RLS Policies:**
   - All existing `is_authorized_admin()` policies remain untouched for `/admin/*`.
   - Active learners (`user_id = auth.uid()`) can SELECT ONLY their own `enrollments`, `notification_recipients` (plus UPDATE `is_read`/`read_at` ONLY), `enrolled_only` `internship_lectures`, `enrolled_only` `live_classes`, and linked `institution_private` `events`.
   - Instructors (`auth_user_id = auth.uid()`) can SELECT `live_classes` assigned to them and UPDATE operational session fields (`meeting_url`, `recorded_url`, `session_status`) only.
- **Verify:** `node scripts/test-integration.js` + SQL policy checks (`anon`, non-enrolled user, active enrolled user, non-allowlisted user against `/admin`).

---

## Phase 2 — Quick-Win Public & CMS Extensions (Low Risk)
Implement features extending existing catalog collections:
1. **Services PDF Attachments:**
   - Update `CollectionCmsManager` (`services` template) to add PDF upload (`type: 'file'`, `bucket: 'public-assets'`, `folder: 'services-pdfs'`).
   - Update `/services` page + `ServiceCard` to render a crisp PDF download button when `brochure_pdf_url` is present.
2. **Team Member Field-Level Visibility:**
   - Add per-field visibility toggles in `TeamEditor` (`show_avatar`, `show_role`, `show_department`, `show_bio`, `show_skills`, `show_linkedin`, `show_social_links`).
   - Filter rendered fields on `/team` (and server serializer in `catalog.ts`) based on `field_visibility`. Clean up/align unused `TeamMemberCard`.
3. **Gallery Cards with Google Drive Destinations:**
   - Update `/admin/gallery` modal & `/api/admin/gallery` to support `destination_url`, `destination_type`, and `destination_label` with strict `https://` URL validation (allowing Google Drive folder/file URLs).
   - Update `GalleryGrid` card UI to render an explicit clickable Google Drive destination link/badge alongside existing image & video preview.

---

## Phase 3 — Internship Cycles, Recorded Lectures & Course/Batch Live Classes
1. **Summer & Winter Internship Cycles:**
   - Add `cycle_season` (`summer | winter | spring | autumn | ongoing`) + `cycle_year` fields to batch management inside `InternshipEditor` and `/api/admin/batches`.
   - Add seasonal cycle tabs/badges in `InternshipsDirectory` (`/internships`).
2. **Internship-Specific Recorded Lectures:**
   - Add `/api/admin/internships/[id]/lectures` CRUD API + UI tab inside `InternshipEditor`.
   - Add public preview vs enrolled-only gate so active internship participants view their program's module recordings seamlessly inside `/account`.
3. **Course & Batch-Based Live Classes:**
   - Upgrade `/admin/live-classes` (promote from generic `CollectionCmsManager` to a dedicated form/manager or typed custom inputs) so classes link to a specific `course` -> `course_batch` (or `internship_batch` / `institutional_program`), pick structured `starts_at`/`ends_at`, choose `visibility_scope` (`public` vs `enrolled_only`), and select an `instructor`.
   - Upgrade `/live-classes` to filter by `public` live classes and group cleanly with course/batch badges (never leaking `enrolled_only` meeting links publicly).

---

## Phase 4 — Institutions, Continuous School/College Learning & Special Live Events
1. **Partner Institutions & Continuous Tracks:**
   - Add `/admin/institutions` (or section inside `/admin/institutional`) to manage verified partner schools & colleges (`institutions`) and continuous multi-session tracks (`institutional_learning_tracks`).
   - Update `/for-schools` and `/for-colleges` to render published continuous learning tracks alongside workshops/MoU blocks, keeping empty states clean.
2. **Institution-Specific Special Live Events:**
   - Extend `EventEditor` (`/admin/events/[id]`) with `event_scope` (`public | institution_private | participant_only`) and optional `institution_id` selector.
   - Public `/events` renders strictly `event_scope = 'public'`; institutional special live events surface exclusively to enrolled participants of that partner institution inside `/account`.

---

## Phase 5 — Enrollment Pipeline, Admin/Instructor Scheduling & Learner Notification Center
1. **Active Participant Enrollment Management (`/admin/enrollments`):**
   - Allow owner admin to enroll verified registered users into a Course Batch, Internship Batch (Summer/Winter), Institutional Track, or Special Event—either directly from an accepted `internship_applications` / `course_enquiries` row (auto-matching verified `auth.users` email) or via manual user assignment.
   - Add enrollment status lifecycle (`active | completed | suspended | withdrawn`).
2. **Unified Admin & Instructor Scheduler (`/admin/schedules` & `/instructor/schedule`):**
   - Owner Admin views unified chronological schedule across all live classes, institutional continuous sessions, and special events with overlapping instructor/batch conflict checks.
   - Verified assigned instructors access `/instructor/schedule` (strictly non-admin route) to view upcoming assigned classes and post joining/recording links.
3. **Participant-Only Notification Engine & Learner Center (`/account` & `<Navbar />`):**
   - Server API `POST /api/admin/notifications` targets an active cohort/batch/institution, resolves ONLY users with `enrollments.status = 'active'`, creates notification + `notification_recipients` rows (optional email trigger hook only after SMTP provider confirmation).
   - Server API `GET /api/learner/notifications` + `PATCH /api/learner/notifications/[id]/read` backed by RLS (`auth.uid()`).
   - Add unread bell indicator in `<Navbar />` (rendered ONLY when authenticated) and `<NotificationCenter />` + "My Programs & Schedule" inside `/account`.

---

## Dependencies Order Summary
1. **Phase 0 -> Phase 1** (Schema + Buckets must land first).
2. **Phase 2** can ship independently immediately after Phase 1.
3. **Phase 3** depends on `instructors`, `internship_batches` cycle columns, and `live_classes` FKs from Phase 1.
4. **Phase 4** depends on `institutions` & `institutional_learning_tracks` from Phase 1.
5. **Phase 5** depends on `enrollments` (Phase 1) + live classes/lectures/events (Phases 3–4).
