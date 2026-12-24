# HydroSync Innovations LLP — Pre-Implementation Test & Verification Baseline

**Recorded Date:** 2026-12-11  
**Baseline Rule:** All checks below were observed against the unmodified current repository and live Supabase backend before writing any new feature code or migrations.

---

## 1. Build & Type Safety Baseline
- **TypeScript (`npx tsc --noEmit`):** Exit code `0` (0 errors across `src/`).
- **Production Build (`npm run build`):** Exit code `0`; `47/47` static/dynamic Next.js 15.5.29 App Router routes compiled cleanly (`First Load JS shared by all: 103 kB`; `Middleware: 95.8 kB`).
- **UI & Responsive CDP Sweep:** All `31` audited routes passed across `11` viewports (`320px`–`1920px`) with `0` console errors, `0` failed local stylesheet/asset requests, and `0` horizontal overflows (`scrollWidth <= innerWidth`).

---

## 2. Live Supabase Database & Storage Baseline (`node scripts/test-integration.js`)
**Endpoint:** `https://svujimucfycrbxkemxbt.supabase.co`  
**Env Vars Present:** `NEXT_PUBLIC_SUPABASE_URL = true`, `NEXT_PUBLIC_SUPABASE_ANON_KEY = true`, `SUPABASE_SERVICE_ROLE_KEY = false` (local env only uses anon/SSR).

| Category | Table / Bucket Tested | Live Baseline Status | Notes |
| :--- | :--- | :--- | :--- |
| Public Catalog (`anon` SELECT) | `courses`, `internship_programs`, `services`, `events`, `projects`, `team_members`, `faqs`, `testimonials`, `partners`, `site_settings`, `gallery_items` | `CONNECTED & READY (200)` | All 11 tables active with `0` rows (empty content collections). |
| Submissions (`anon` SELECT check) | `contact_enquiries`, `internship_applications`, `course_enquiries`, `event_registrations`, `institutional_enquiries`, `career_applications`, `newsletter_subscriptions` | `PERMISSION DENIED (42501)` | Confirms `REVOKE SELECT FROM anon` + RLS protection is enforced publicly. |
| Admin / Legacy Tables | `admin_users`, `admin_audit_logs`, `candidate_status_history` | `PERMISSION DENIED (42501)` | Locked down from anonymous reads. |
| CMS Tables (`anon` SELECT) | `batches`, `form_field_configs`, `page_sections`, `blog_posts` | `CONNECTED & READY (200)` | Empty (`0` rows). |
| Auth Subsystem | `anonClient.auth.getSession()` | `OPERATIONAL` | Email confirmation & PKCE callback enabled. |
| Storage Buckets | `application-attachments`, `public-assets`, `project-media`, `gallery` | `CONNECTED (0 objects)` | **Gap:** `resource-files` bucket referenced by `learning_resources` admin template does not exist yet. |

> **Important Note on Live Schema Parity:** `scripts/test-integration.js` currently checks 25 legacy/initial tables and 4 buckets; it does **not** yet verify `live_classes`, `learning_resources`, `careers`, `certifications`, `institutional_programs`, `course_batches`, `internship_batches`, `admin_activity_logs`, `application_status_history`, or `content_revisions` from migration `20261210000001`.

---

## 3. Security & Regression Guardrails (Must Pass After Every Phase)

| Check ID | Description | Expected Baseline & Post-Implementation Behavior |
| :--- | :--- | :--- |
| `SEC-01` | Public navigation inspection (logged out & ordinary user) | Zero `"Admin"` links, admin wording, or `/admin` routes in `<Navbar />`, `<Footer />`, `/login`, `/signup`, `/account`. |
| `SEC-02` | Direct `/admin` & `/api/admin/*` access as anonymous or ordinary user | Redirects to `/admin/login` or `/access-denied` (`401`/`403` JSON for API routes); only verified `akvines944@gmail.com` enters. |
| `SEC-03` | `admin_users` escalation attempt via DB or API | Blocked by PostgreSQL trigger `trg_enforce_single_authorized_admin` and `is_authorized_admin()`. |
| `SEC-04` | Private submission & resume protection | Anonymous & ordinary users cannot list `internship_applications`, `contact_enquiries`, or read objects inside `application-attachments`. |
| `SEC-05` | Instructor portal isolation (Phase 5 target) | Assigned instructor can access `/instructor/schedule` for assigned sessions ONLY and remains blocked from `/admin/*`. |
| `SEC-06` | Active-participant-only gating (Phases 3–5 target) | Withdrawn, suspended, pending-applicant, or unenrolled users receive `0` notification recipients, cannot read `enrolled_only` lectures/live-class URLs, and cannot read private `institution_private` events. |

---

## 4. Target Verification Matrix for New Features

| Feature | Functional Verification Criteria | Negative / Security Test Criteria |
| :--- | :--- | :--- |
| **Services PDF Attachments** | Upload PDF in `/admin/services` -> `brochure_pdf_url` persists -> `/services` shows downloadable PDF button returning `200 OK application/pdf`. | Reject non-PDF/oversized files (`>20 MB` / invalid MIME); hide download CTA when `brochure_pdf_url` is `NULL`. |
| **Team Field Visibility** | Unchecking e.g. `show_bio` or `show_linkedin` in `TeamEditor` hides those fields on `/team` without deleting DB column data. | Public API/RSC payload must not render or leak toggled-off fields on `/team`. |
| **Gallery Google Drive Links** | Save gallery item with Google Drive `destination_url` -> `/gallery` renders accessible Drive action (`target="_blank" rel="noopener noreferrer"`). | Reject `javascript:` / non-HTTPS URLs; hide destination button when null. |
| **Summer/Winter Internship Cycles** | Create `Summer 2026` and `Winter 2026` batches -> `/internships` groups/filters batches by cycle season cleanly. | Empty cycles do not render empty placeholder cards. |
| **Internship Recorded Lectures** | Upload/link lecture under internship program -> visible in active intern `/account` view. | Anonymous or non-enrolled signed-in users get `403`/empty list for `enrolled_only` lectures. |
| **Course & Batch Live Classes** | Link live class to specific `course` + `course_batch` + `starts_at` -> enrolled learner sees it in `/account`; public sees only `visibility_scope = 'public'`. | `enrolled_only` `meeting_url` never serialized on public `/live-classes` SSR HTML or API responses. |
| **Continuous School/College Learning** | Publish `institutional_learning_tracks` for schools/colleges -> appears on `/for-schools` / `/for-colleges` cleanly. | Archived/draft tracks hidden from public queries. |
| **Institution Special Live Events** | Create `institution_private` event linked to `institution_id` -> visible only to active participants of that institution. | Hidden from public `/events` and users of other institutions. |
| **Active-Participant Notifications** | Admin sends notification to Cohort A (`2 active`, `1 suspended`, `1 unenrolled`) -> only the `2 active` participants receive rows; bell counter & `/account/notifications` update and mark-as-read persists. | Non-recipient querying `notification_recipients` by ID gets `0` rows via RLS (`user_id = auth.uid()`). |
| **Admin & Instructor Scheduling** | Unified schedule detects overlapping instructor time slots; instructor updates `session_status`/`recorded_url` on own session cleanly. | Instructor attempting update on another instructor's session or accessing `/admin/*` gets `403 Forbidden`. |
