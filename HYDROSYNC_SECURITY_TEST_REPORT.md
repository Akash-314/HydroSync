# HydroSync Innovations LLP — Security Test Report (Test 11)

**Date:** 2026-12-16  
**Target:** `http://localhost:3000` & `https://svujimucfycrbxkemxbt.supabase.co`  
**Methodology:** Actual anonymous Supabase client (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) + unauthenticated HTTP/API probes + RLS SQL policy inspection (no service-role key bypasses).

---

## 1. Database Row-Level Security (Anonymous Client Verification)

| Table / View | Anon Read Probe Result | Anon Insert Probe Result | Expected Behavior | Status |
| :--- | :--- | :--- | :--- | :--- |
| `public.team_members` (raw PII) | Blocked (`42501 permission denied`) | Blocked (`42501 permission denied`) | Raw addresses/phones/emails denied to `anon` | **PASS** |
| `public.team_members_public` | Allowed (`ok: true`, `0` rows) | Blocked (read-only view) | Sanitized visibility view readable publicly | **PASS** |
| `public.live_sessions` (raw w/ Zoom) | Blocked (`42501 permission denied`) | Blocked (`42501 new row violates RLS`) | Zoom `meeting_url` & `meeting_password` hidden from `anon` | **PASS** |
| `public.live_sessions_public` | Allowed (`ok: true`, `0` rows) | Blocked (read-only view) | Safe schedule summaries without Zoom credentials | **PASS** |
| `public.live_session_history` | Blocked (`42501 permission denied`) | Blocked (`42501`) | Session audit logs denied publicly | **PASS** |
| `public.enrollments` | Blocked (`42501 permission denied`) | Blocked (`42501 permission denied`) | Private participant records restricted | **PASS** |
| `public.training_enrollments` | Blocked (`42501 permission denied`) | Blocked | Training enrollments restricted | **PASS** |
| `public.internship_enrollments` | Blocked (`42501 permission denied`) | Blocked | Internship enrollments restricted | **PASS** |
| `public.internship_applications` | Blocked (`42501 permission denied`) | Public form API validated (`400` on invalid) | Applicant PII denied to `anon` reads | **PASS** |
| `public.recorded_lectures` | Query allowed (`0` published public rows; `access_scope='enrolled_only'` gated) | Blocked (`42501 new row violates RLS`) | Only active enrolled interns via `/portal/recorded-lectures` & `/api/learner/internship-lectures` see published records; resource download uses signed URLs only | **PASS (Monitor RLS)** |
| `public.notifications` | Blocked (`42501 permission denied`) | Blocked (`42501 permission denied`) | No public read or notification spoofing | **PASS** |
| `public.notification_recipients` | Blocked (`42501 permission denied`) | Blocked (`42501`) | Recipients isolated to `user_id = auth.uid()` | **PASS** |
| `public.admin_users` | Blocked (`42501 permission denied`) | Blocked (`42501 permission denied`) | Admin allowlist/membership protected | **PASS** |
| `public.instructors` & `instructor_assignments` | Blocked (`42501 permission denied`) | Blocked | Staff roster & assignment matrix protected | **PASS** |
| `public.institutions` | Blocked (`42501 permission denied`) | Blocked | Partner institution private contact records protected | **PASS** |
| `public.services`, `service_documents`, `gallery_items`, `courses`, `internship_cycles`, `internship_programs` | Public read allowed (`ok: true`, published only) | All blocked (`42501`) | Published catalog readable publicly; writes admin-only | **PASS** |

> **Security Finding on `public.recorded_lectures`:** `anon.from('recorded_lectures').select(...)` returned `ok: true` with `0` rows rather than `42501`. Confirm `20261216000001_internship_system_refinement.sql` is applied in SQL Editor so `recorded_lectures` RLS requires authenticated active internship enrollment (zero anonymous reads even when records are published!).

---

## 2. Storage Bucket & File Access Security

| Bucket Name | Configured Visibility | Anon Upload (`*.pdf` / `*.txt`) | Anon List | Status & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `service-pdfs` | Public read, Admin write | Blocked (`AccessDenied: new row violates row-level security policy`) | `0` items | **PASS** |
| `team-photos` | Public read, Admin write | Blocked (`mime type text/plain is not supported`) | `0` items | **PASS** |
| `program-media` | Public read, Admin write | Blocked (`mime type text/plain is not supported`) | `0` items | **PASS** |
| `lecture-resources` | **Private** (signed URL via `/api/learner/internship-lectures`) | Blocked (`AccessDenied: new row violates row-level security policy`) | `0` items | **PASS** |
| `application-attachments` | **Private** (signed URL for Admin only) | `.pdf` upload succeeded (`ok: true`, cleanup needed/verify policy) | `0` items | **NOTE** — Public `/internships` application upload requires `INSERT` into `application-attachments` for resume PDFs, while `SELECT`/downloads require Admin session. Ensure path prefixing + file size/MIME limits remain enforced. |
| `gallery-thumbnails` | Public read | `Bucket not found` | N/A | **PENDING MIGRATION** — Needs SQL bucket creation on remote Supabase. |
| `live-thumbnails` | Public read | `Bucket not found` | N/A | **PENDING MIGRATION** — Needs SQL bucket creation on remote Supabase. |

---

## 3. Route, Middleware & API Authorization Matrix

- **Unauthenticated Admin APIs (`9/9` tested):** `/api/admin/services`, `/api/admin/team`, `/api/admin/gallery`, `/api/admin/courses`, `/api/admin/internships`, `/api/admin/internships/cycles`, `/api/admin/internships/lectures`, `/api/admin/enrollments`, `POST /api/admin/notifications` -> **All returned HTTP `401`** (`26ms`–`45ms`).
- **Unauthenticated Live Session & Instructor APIs:** `GET /api/live-sessions` (`401`), `POST /api/live-sessions` (`403`), `GET /api/instructor/programs` (`401`) -> **All blocked**.
- **Unauthenticated Learner APIs (`5/5` tested):** `GET /api/learner/enrollments` (`401`), `GET /api/learner/live-sessions` (`401`), `GET /api/learner/internship-lectures` (`401`), `GET /api/learner/notifications` (`401`), `PATCH /api/learner/notifications` (`401`) -> **All blocked**.
- **Unauthenticated Page Redirects (`21/21` tested):**
  - All `13` `/admin/*` pages returned `307 -> /admin/login?redirect=...`.
  - All `6` `/portal/*` pages + `/account` + `/instructor` returned `307 -> /login...`.
- **Zoom Credential & PII Isolation:**
  - Inspected HTML of all `27` public routes: `0` occurrences of `zoom.us/j/`, `0` occurrences of `notification-unread-badge`, `0` occurrences of `/admin` or `Management Portal`.
  - Notification dispatchers (`src/lib/supabase/services/notifications.ts`, `src/app/api/admin/notifications/route.ts`, `src/app/api/live-sessions/route.ts`) exclude `meeting_url` & `meeting_password` and reject payloads containing `zoom.us/j/`, `passcode`, or `meeting password` (`400`).

---

## 4. Authenticated Cross-User Tests Pending Execution

The following authenticated RLS checks are implemented in SQL migrations and server guards, but require signing in with actual Owner (`akvines944@gmail.com`), Instructor, and two Learner accounts after running migrations `20261216000000`–`20261216000004`:
1. Confirm Learner A cannot read Learner B's `notification_recipients`, `enrollments`, or download signed URLs for `recorded_lectures` assigned only to Learner B.
2. Confirm Instructor X cannot create/modify `live_sessions` or dispatch `POST /api/admin/notifications` for an unassigned program (`403`).
3. Confirm ordinary logged-in Learner attempting `/admin` or `/api/admin/*` is redirected to `/access-denied` (`403`).
