# HydroSync Platform — Database & Storage Mapping Report

**Project:** HydroSync Innovations LLP  
**Migrations Applied In Sequence:**
1. `20261113000000_create_submission_tables.sql` & `20261113_master_schema_and_storage.sql`
2. `20261113000001_create_catalog_tables.sql`
3. `20261113000002_create_storage_buckets.sql`
4. `20261113000003_create_admin_and_management_tables.sql`
5. `20261113000004_create_gallery_table.sql`
6. `20261210000000_restrict_admin_rls_and_security.sql`
7. `20261210000001_minimal_content_cms_schema.sql`
8. `20261212000000_identity_roles_and_enrollments.sql`
9. `20261212000001_platform_database_and_storage.sql`

> **Data Integrity Rule:** No migration inserts fake/demo catalog rows, fabricated team profiles, or mock student records. Optional descriptive/media columns remain nullable so content editors never force empty fields.

---

## 1. Feature-to-Database & Storage Mapping

| Feature / Domain | Primary PostgreSQL Table(s) | Related / Foreign-Key Tables | Storage Bucket | Access Control & RLS Policy |
| :--- | :--- | :--- | :--- | :--- |
| **Services & Downloadable PDFs** | `public.services`, `public.service_documents` | `service_documents.service_id -> services.id` (`ON DELETE CASCADE`) | `service-pdfs` (`public: true`, PDF only, 20 MB), `public-assets` | Public `SELECT` on published services (`is_active = true AND status = 'published'`) and published documents of active services; write restricted to `is_authorized_admin()`. |
| **Team Directory & Field Visibility** | `public.team_members` | `field_visibility JSONB` flags per profile; `instructors.team_member_id` optional | `team-photos` (`public: true`, PNG/JPG/WEBP, 10 MB) | Public `SELECT` on `is_active = true AND status = 'published'`; UI/server honors per-field visibility toggles (`show_bio`, `show_avatar`, `show_linkedin`, `show_email`, `show_phone`); admin write only. |
| **Gallery & Google Drive Links** | `public.gallery_items` | Optional `destination_url` + `destination_type ('google_drive' \| 'youtube' \| 'external' \| 'none')` | `gallery` (`public: true`, PNG/JPG/WEBP, 25 MB) | Public `SELECT` on `is_published = true AND status = 'published'`; `is_authorized_admin()` full write access. |
| **Courses, School & College Continuous Learning** | `public.training_programs`, `public.training_batches`, `public.training_enrollments` | `training_programs` links optionally to `courses` (`legacy_course_id`) & `institutional_programs` (`legacy_institutional_id`); `training_batches.program_id -> training_programs.id`; `training_batches.instructor_id -> instructors.id` | `program-media` (`public: true`, images/SVG/PDF, 25 MB) | Programs & open batches publicly readable when published/open; `training_enrollments` private (`user_id = auth.uid()` self-read, assigned instructor read, admin/manager write). |
| **Summer & Winter Internship Cycles** | `public.internship_cycles`, `public.internship_programs`, `public.internship_batches` | `internship_programs.cycle_id -> internship_cycles.id`; `internship_batches.cycle_id -> internship_cycles.id`; `internship_batches.instructor_id -> instructors.id` | `program-media` (`public: true`, 25 MB) | Public `SELECT` on published non-draft cycles (`is_published = true`), published programs, and active batches; admin write only. |
| **Internship Applications vs Approved Enrollments** | `public.internship_applications`, `public.internship_enrollments`, `public.enrollments`, `public.enrollment_status_history` | `internship_applications` links optionally via `user_id`, `program_id`, `batch_id`, `cycle_id`; `internship_enrollments` references `auth.users(id)`, `internship_programs.id`, `internship_cycles.id`, `internship_batches.id`, `internship_applications.id` | `application-attachments` (`public: false`, PDF/DOC/DOCX/ZIP, 10 MB) | Public `INSERT`-only on `internship_applications` (`anon` `SELECT` revoked); applications NEVER automatically create enrollments; `internship_enrollments` & `enrollments` readable strictly by owning learner (`auth.uid()`), assigned instructor, or admin/manager. |
| **Internship & Training Recorded Lectures** | `public.recorded_lectures` | Links to `internship_programs.id`, `internship_cycles.id`, `internship_batches.id`, `training_programs.id`, `training_batches.id`, `instructors.id` | `lecture-resources` (`public: false`, PDF/ZIP/PPTX/DOCX/TXT, 50 MB) | `public_preview` scope publicly readable; `enrolled_only` scope readable ONLY by active enrolled learners (`is_active_participant` / `internship_enrollments` / `training_enrollments`), assigned instructor, or admin/manager. Storage bucket uses signed URLs & active enrollment RLS. |
| **Course Live Classes, Institutional Continuous & Special Live Events** | `public.live_sessions` (plus existing `public.live_classes` & `public.events`) | Links to `training_programs`, `training_batches`, `courses`, `course_batches`, `internship_programs`, `internship_batches`, `institutional_programs`, `instructors` | `live-session-thumbnails` (`public: true`, PNG/JPG/WEBP, 10 MB) | `visibility_scope = 'public'` readable publicly when published; `'enrolled_only'` & `'institution_private'` readable ONLY by active enrolled participants of the target program, assigned instructor, or admin/manager. Assigned instructors can `UPDATE` their own sessions. |
| **Participant-Only Notifications & Learner Center** | `public.notifications`, `public.notification_recipients` | `notification_recipients.notification_id -> notifications.id` (`ON DELETE CASCADE`); `notification_recipients.user_id -> auth.users(id)` | N/A | Zero `anon` access; recipients can `SELECT` & mark `is_read` strictly on rows where `user_id = auth.uid()` AND `notification_recipients` links to their verified account; admins manage dispatch strictly to active participants. |
| **Identity, Roles & Instructor Assignments** | `public.user_profiles`, `public.user_roles`, `public.admin_users`, `public.instructors`, `public.instructor_assignments` | `user_profiles.id -> auth.users(id)`; `user_roles.user_id -> auth.users(id)`; `instructor_assignments.instructor_id -> instructors.id` | `team-photos` (optional staff avatar) | Auto-sync trigger creates `'learner'` profile/role for new signups (`'owner'` strictly for `akvines944@gmail.com`). Anti-escalation triggers block role self-assignment. Only Owner writes `admin_users` / `instructors` / `user_roles`; Owner + Manager assign instructors to programs. |

---

## 2. Storage Buckets Summary

| Bucket ID | Visibility | Max Size | Allowed MIME Types | Security Model |
| :--- | :--- | :--- | :--- | :--- |
| `service-pdfs` | Public | 20 MB | `application/pdf` | Public read; `is_authorized_admin()` upload/update/delete. |
| `team-photos` | Public | 10 MB | `image/png`, `image/jpeg`, `image/webp` | Public read; `is_authorized_admin()` write. |
| `gallery` | Public | 25 MB | `image/png`, `image/jpeg`, `image/webp` | Public read; `is_authorized_admin()` write. |
| `program-media` | Public | 25 MB | `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml`, `application/pdf` | Public read; `is_authorized_admin()` write. |
| `lecture-resources` | **Private** | 50 MB | `pdf`, `zip`, `doc`, `docx`, `ppt`, `pptx`, `txt` | Blocked to `anon`; `SELECT` restricted via RLS to active enrolled learners, active instructors, and admins via time-limited signed URLs. |
| `live-session-thumbnails` | Public | 10 MB | `image/png`, `image/jpeg`, `image/webp` | Public read; `is_authorized_admin()` write. |
| `application-attachments` | **Private** | 10 MB | `pdf`, `doc`, `docx`, `zip` | Public `INSERT`-only during form application; `SELECT` strictly `is_authorized_admin()` via signed URLs. |
| `public-assets`, `project-media` | Public (Legacy Preserved) | 20–25 MB | Images + PDF | Preserved for existing logos, projects, and legacy asset URLs. |
