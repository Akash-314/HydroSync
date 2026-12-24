# HydroSync Innovations LLP — Target Architecture

**Design Principles:**
1. Preserve all existing public routes, auth isolation (`akvines944@gmail.com` owner guard, confirmed emails, no public admin links), empty-state philosophy, and design tokens.
2. Extend existing tables cleanly rather than creating parallel duplicate entities where typed extensions fit (`services`, `team_members`, `gallery_items`, `internship_batches`, `live_classes`, `events`).
3. Introduce normalized relational entities ONLY for net-new domain capabilities (participants/enrollments, partner institutions, internship recorded lectures, schedules/instructors, notifications).
4. Strictly enforce least-privilege Row Level Security (`auth.uid()` ownership + active participant verification in PostgreSQL functions).

---

## 1. Domain Architecture Overview

```mermaid
flowchart TB
  subgraph Public & Catalog CMS
    SVC["services (+pdf_attachment_url)"]
    TEAM["team_members (+field_visibility JSONB)"]
    GAL["gallery_items (+drive_url / destination)"]
    TRK["institutional_learning_tracks (Schools & Colleges)"]
  end

  subgraph Cohorts, Schedules & Delivery
    CRS["courses --> course_batches"]
    INT["internship_programs --> internship_batches (cycle_season + year)"]
    LEC["internship_recorded_lectures (program + optional batch)"]
    CLS["live_classes (course/batch/internship/institution + instructor + starts_at)"]
    EVT["events (public OR institution_id special live events)"]
  end

  subgraph Identity, Enrollment & Instructors
    INST["institutions (partner schools & colleges)"]
    INST_DIR["instructors (teaching directory + auth_user_id link)"]
    ENR["enrollments (user_id + target_type + target_id + status='active')"]
  end

  subgraph Targeted Notifications
    NOTIF["notifications (audience_type + target_id + event_type)"]
    RECIP["notification_recipients (user_id + is_read + read_at)"]
  end

  CRS --> CLS
  INT --> LEC
  INT --> CLS
  INST --> TRK
  INST --> EVT
  INST_DIR --> CLS
  ENR --> RECIP
  NOTIF --> RECIP
```

---

## 2. Database Schema Extensions & Net-New Tables

### A. Non-Breaking Extensions to Existing Tables

1. **`public.services` (Downloadable PDF Attachments)**
   - Add columns:
     - `brochure_pdf_url TEXT` (nullable; public HTTPS URL from `public-assets/services-pdfs/...`)
     - `brochure_label TEXT` (optional display label, defaults in UI only to `"Download Service Brochure (PDF)"` when URL exists)
     - `brochure_size_bytes BIGINT` (optional metadata)
   - Security & Validation: Restrict URL domain to trusted Supabase public bucket (`public-assets`) or verified HTTPS PDF URLs via `ALLOWED_BUCKETS` (`public-assets` already permits `application/pdf` up to 20 MB).

2. **`public.team_members` (Field-Level Visibility)**
   - Add column:
     - `field_visibility JSONB NOT NULL DEFAULT '{"show_avatar":true,"show_role":true,"show_department":true,"show_bio":true,"show_skills":true,"show_linkedin":true,"show_social_links":true}'::jsonb`
   - Behavior: Admin can toggle each attribute per team profile in `TeamEditor` (even if data is retained internally, hidden fields are stripped by server query serializer / conditional public renderer on `/team`). Legacy `src/components/shared/team-member-card.tsx` will either be aligned with `TeamMemberRow` + `<img>` or retired cleanly.

3. **`public.gallery_items` (Google Drive Destinations)**
   - Add columns:
     - `destination_url TEXT` (nullable external destination URL, validated for `https://drive.google.com/...` or verified media archive links)
     - `destination_type TEXT CHECK (destination_type IN ('google_drive', 'youtube', 'external', 'none')) DEFAULT 'none'`
     - `destination_label TEXT` (optional CTA text e.g. `"Open Drive Folder"`)
   - Behavior: Preserves existing `image_url` (card thumbnail) and `video_url`. When `destination_url` is set, the gallery card becomes an explicit external destination card (`target="_blank" rel="noopener noreferrer"`).

4. **`public.internship_batches` (Summer & Winter Internship Cycles)**
   - Add columns:
     - `cycle_season TEXT CHECK (cycle_season IN ('summer', 'winter', 'spring', 'autumn', 'ongoing'))`
     - `cycle_year INT CHECK (cycle_year IS NULL OR (cycle_year >= 2024 AND cycle_year <= 2100))`
     - `cycle_code TEXT` (e.g., `SUM-2026`, `WIN-2026`)
   - Add index: `idx_internship_batches_season_year ON internship_batches (cycle_season, cycle_year, is_active)`.
   - Also keep optional default/nullable semantics so existing draft batches do not fail constraints.

5. **`public.live_classes` (Course/Batch Linkage & Structured Scheduling)**
   - Add columns:
     - `course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL`
     - `course_batch_id UUID REFERENCES public.course_batches(id) ON DELETE SET NULL`
     - `internship_program_id UUID REFERENCES public.internship_programs(id) ON DELETE SET NULL`
     - `internship_batch_id UUID REFERENCES public.internship_batches(id) ON DELETE SET NULL`
     - `institutional_program_id UUID REFERENCES public.institutional_programs(id) ON DELETE SET NULL`
     - `instructor_id UUID REFERENCES public.instructors(id) ON DELETE SET NULL`
     - `starts_at TIMESTAMPTZ`
     - `ends_at TIMESTAMPTZ`
     - `timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata'`
     - `session_status TEXT NOT NULL DEFAULT 'scheduled' CHECK (session_status IN ('scheduled', 'live', 'completed', 'cancelled'))`
     - `visibility_scope TEXT NOT NULL DEFAULT 'public' CHECK (visibility_scope IN ('public', 'enrolled_only'))`
   - RLS rule: Anonymous / non-enrolled users can read ONLY `visibility_scope = 'public' AND is_published = true AND status = 'published'` rows (and `meeting_url` is hidden/stripped when `visibility_scope = 'enrolled_only'` via RLS or column-safe view/API so private Zoom/Meet URLs never leak publicly!).

6. **`public.events` (Institution-Specific Special Live Events)**
   - Add columns:
     - `institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL`
     - `event_scope TEXT NOT NULL DEFAULT 'public' CHECK (event_scope IN ('public', 'institution_private', 'participant_only'))`
     - `live_stream_url TEXT` (protected when `event_scope <> 'public'`)
   - Public `/events` renders `event_scope = 'public'` events; partner schools/colleges see their approved `institution_private` events in institutional views or `/account` when enrolled/linked.

---

## 3. Net-New Normalized Tables

### 1. `public.institutions`
Stores approved partner Schools & Colleges (promoted from `institutional_enquiries` or created by Admin):
- `id UUID PRIMARY KEY`, `name TEXT NOT NULL`, `slug TEXT UNIQUE`, `institution_type TEXT CHECK ('school','college','university','polytechnic')`, `city`, `state`, `domain_whitelist TEXT[]` (optional e.g. `@rvce.edu.in` or explicit enrollment code), `access_code TEXT UNIQUE`, `is_active BOOLEAN`, `created_at`, `updated_at`.

### 2. `public.institutional_learning_tracks`
Powers **Continuous School & College Learning** (multi-week / semester-long STEM & engineering tracks for partner schools & colleges):
- `id UUID PRIMARY KEY`
- `institution_id UUID REFERENCES public.institutions(id) ON DELETE CASCADE` (nullable = shared template track for audience `'school' | 'college'`)
- `audience TEXT CHECK (audience IN ('school', 'college', 'both'))`
- `title TEXT NOT NULL`, `slug TEXT UNIQUE`, `summary TEXT`, `curriculum JSONB DEFAULT '[]'`
- `cadence TEXT` (e.g. `"Weekly · Saturday STEM Lab"`), `academic_term TEXT` (e.g. `"AY 2026–27"`)
- `status ContentStatus`, `is_published BOOLEAN`, `display_order INT`

### 3. `public.internship_lectures` (Internship-Specific Recorded Lectures)
- `id UUID PRIMARY KEY`
- `program_id UUID NOT NULL REFERENCES public.internship_programs(id) ON DELETE CASCADE`
- `batch_id UUID REFERENCES public.internship_batches(id) ON DELETE SET NULL` (NULL = applies to all batches of that program)
- `module_number INT DEFAULT 1`, `title TEXT NOT NULL`, `description TEXT`
- `video_url TEXT` (stream/Drive/Vimeo/YouTube unlisted URL) or private `storage_path TEXT`
- `duration_minutes INT`, `resource_url TEXT`
- `access_scope TEXT NOT NULL DEFAULT 'enrolled_only' CHECK (access_scope IN ('public_preview', 'enrolled_only'))`
- `status ContentStatus`, `is_published BOOLEAN`, `display_order INT`
- **RLS Security:** Only `is_authorized_admin()` or users passing `public.is_active_participant('internship_program', program_id, batch_id)` can read `enrolled_only` lectures!

### 4. `public.instructors` & Scheduling Model
**Critical Security Constraint:** Keep `akvines944@gmail.com` as the **sole** Portal Owner/Admin in `/admin` (`middleware.ts` + `is_authorized_admin()`), while supporting **Admin & Instructor Scheduling**:
- Option A (Recommended, Zero Privilege Escalation Risk): Create `public.instructors`:
  - `id UUID PRIMARY KEY`, `team_member_id UUID REFERENCES team_members(id)`, `auth_user_id UUID REFERENCES auth.users(id) UNIQUE`, `full_name TEXT NOT NULL`, `email TEXT UNIQUE`, `specialization TEXT`, `is_active BOOLEAN DEFAULT true`.
  - Allow the owner (`akvines944@gmail.com`) in `/admin/schedules` to create/assign instructors, manage all batch/class/event schedules, and detect time conflicts.
  - Provide a dedicated scoped route `/instructor/schedule` (NOT `/admin/*`!) gated strictly to verified `auth_user_id` rows in `public.instructors`, allowing assigned instructors ONLY to view their assigned sessions and update session links/statuses (`meeting_url`, `recorded_url`, `session_status`) for rows where `instructor_id = current_instructor.id` via explicit PostgreSQL RLS.

### 5. `public.enrollments` (Single Source of Truth for Active Participants)
- `id UUID PRIMARY KEY`
- `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
- `target_type TEXT NOT NULL CHECK (target_type IN ('course_batch', 'internship_batch', 'institutional_track', 'event'))`
- `course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE`
- `course_batch_id UUID REFERENCES public.course_batches(id) ON DELETE CASCADE`
- `internship_program_id UUID REFERENCES public.internship_programs(id) ON DELETE CASCADE`
- `internship_batch_id UUID REFERENCES public.internship_batches(id) ON DELETE CASCADE`
- `institution_id UUID REFERENCES public.institutions(id) ON DELETE CASCADE`
- `institutional_track_id UUID REFERENCES public.institutional_learning_tracks(id) ON DELETE CASCADE`
- `event_id UUID REFERENCES public.events(id) ON DELETE CASCADE`
- `source_application_id UUID` (optional back-link to `internship_applications` / `course_enquiries` / `event_registrations` matched by verified user email!)
- `status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'suspended', 'withdrawn'))`
- `enrolled_at TIMESTAMPTZ`, `expires_at TIMESTAMPTZ`
- Unique partial constraints preventing duplicate active enrollments for the same `(user_id, target_type, target_id)`.
- **Security Helper Function:** `public.is_active_participant(...)` (`SECURITY DEFINER`, checks `user_id = auth.uid() AND status = 'active' AND (expires_at IS NULL OR expires_at > NOW())`).

### 6. `public.notifications` & `public.notification_recipients` (Participant-Only Notification Center)
- `public.notifications`:
  - `id UUID PRIMARY KEY`
  - `title TEXT NOT NULL`, `body TEXT NOT NULL`, `category TEXT CHECK ('live_class','lecture','schedule_change','event','announcement')`
  - `target_type TEXT NOT NULL CHECK (target_type IN ('course_batch','internship_batch','institutional_track','institution_event','direct_users'))`
  - `target_id UUID` (cohort/batch/event UUID)
  - `action_url TEXT` (e.g., `/account/classes` or live class deep-link)
  - `created_by UUID REFERENCES auth.users(id)`, `created_at TIMESTAMPTZ`
- `public.notification_recipients`:
  - `id UUID PRIMARY KEY`
  - `notification_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE`
  - `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
  - `is_read BOOLEAN NOT NULL DEFAULT false`, `read_at TIMESTAMPTZ`
  - `UNIQUE (notification_id, user_id)`
- **Dispatch Rule ("Active Enrolled Participants Only"):**
  - Server dispatch query joins `public.enrollments WHERE status = 'active'` (and `(expires_at IS NULL OR expires_at > NOW())`) for the matching `target_type`/`target_id`, verifying the user also exists in `auth.users` with confirmed email, and fans out rows into `notification_recipients`. Unenrolled users, withdrawn/suspended users, draft applications, and anonymous visitors **never** receive recipient rows and are **blocked by RLS** (`USING (user_id = auth.uid() AND EXISTS active enrollment)`).

---

## 4. Storage Bucket Alignment

1. Add missing `resource-files` bucket (`public: true`, 25 MB, `.pdf/.zip/.doc/.docx/.png/.jpg`) in storage migration AND add `'resource-files'` to `ALLOWED_BUCKETS` in `src/app/api/admin/media/route.ts` (fixes existing broken upload path for `/admin/resources`).
2. Add optional `lecture-materials` private bucket (or use existing `public-assets/services-pdfs/` for public service PDFs + external Drive links for video archives to stay well within Supabase Storage free/pro quotas).

---

## 5. UI & Route Surface Additions

- **Admin Panel (`/admin/*`, owner `akvines944@gmail.com` only):**
  - Enhance `/admin/services` (PDF upload field), `/admin/team/[id]` (field visibility checkboxes), `/admin/gallery` (`destination_url` / Drive link field), `/admin/internships/[id]` (Summer/Winter cycle selector + Recorded Lectures tab), `/admin/live-classes` (Course/Batch/Institution linker + `starts_at`/`ends_at` + instructor selector).
  - Add `/admin/enrollments` (activate learners from confirmed applications/enquiries or manual assign by verified user email).
  - Add `/admin/schedules` (unified calendar/timeline across course live classes, internship sessions, school/college continuous tracks, and special events + conflict warnings).
  - Add `/admin/notifications` (composer scoped strictly to active participants of a selected cohort/batch/institution + delivery log).
- **Learner Portal (`/account/*`):**
  - Extend `/account` into tabbed/sectioned Learner Workspace (only visible when signed in):
    - *My Active Enrollments* (active course batches, summer/winter internships, school/college tracks)
    - *My Live Schedule & Special Events* (upcoming live join links & past recordings for enrolled items only)
    - *Recorded Lectures* (internship-specific module video feed)
    - *Notification Center* (`/account/notifications` + Navbar unread bell badge `>= 1` shown strictly when authenticated).
- **Instructor Portal (`/instructor/schedule`):**
  - Strictly scoped read/update view for assigned `instructors` rows (`instructor_id`), completely separate from `/admin/*`.
