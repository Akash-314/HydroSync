# Admin Content Management Workflow Guide

This guide explains how non-technical HydroSync managers create, preview, save drafts, publish, and archive website content without touching source code or raw JSON/HTML.

---

## 1. Access & Security
- Sign in at `/login` or `/admin/login` using the authorized administrator account (`akvines944@gmail.com`, verified email required).
- All `/admin/*` pages verify server-side authorization via `requireAdminOrRedirect(...)`.
- All `/api/admin/*` endpoints verify `verifyAdminSession(...)` and check the PostgreSQL allowlist (`public.is_authorized_admin()`).

---

## 2. Standard Publishing Lifecycle

Every content editor uses the unified **Draft -> Preview -> Publish -> Archive** workflow (`src/components/admin/cms-ui.tsx`):

1. **Create Record**: Click **Add Course / Create Internship / Add Service / Add Event**, etc.
2. **Enter Essential Identity**: Only fields marked with a red `*` (typically **Title** or **Name**) are mandatory to create a draft.
3. **Optional Collapsible Sections**: Expand only the groups relevant to your record (e.g., Details, Batches, Syllabus, Links, SEO). Leave irrelevant fields blank.
4. **Media Upload**: Use the **Upload File** button inside any image or resource field to upload directly to the appropriate Supabase Storage bucket (`public-assets`, `gallery`, `project-media`, `blog-media`, `resource-files`).
5. **Save Draft**: Persists the record in Supabase with `status = 'draft'` (`is_published = false`). Drafts never appear on public routes.
6. **Preview**: Click **Preview** in the editor toolbar to review how strictly populated fields will appear publicly.
7. **Publish**: Click **Publish** (`status = 'published'`, `is_published = true`). The API automatically calls `revalidatePath(...)` for affected routes so public pages update without redeploying Vercel.
8. **Archive / Unpublish**: Switch any published item to `draft` or `archived` to remove it immediately from public visibility without losing historical data.

---

## 3. Navigation Overview (`src/components/admin/admin-sidebar.tsx`)
- **Dashboard (`/admin`)**: Real-time Supabase counts and recent activity.
- **Page Management (`/admin/pages`)**: Edit page hero titles, subtitles, body sections, CTAs, and view revision snapshots across Homepage, About, Contact, and Legal pages.
- **Programs**: Courses & Batches (`/admin/courses`), Internship Programs (`/admin/internships`), Candidate Pipeline (`/admin/internships/applications`), Form Field Config (`/admin/internships/fields`).
- **Offerings & Schedules**: Services (`/admin/services`), Live Classes (`/admin/live-classes`), Learning Resources (`/admin/resources`), Events & Workshops (`/admin/events`), Schools & Colleges (`/admin/institutional`).
- **Showcase & Trust**: Projects (`/admin/projects`), Team (`/admin/team`), Gallery (`/admin/gallery`), Blog (`/admin/blog`), Careers (`/admin/careers`), Certifications (`/admin/certifications`), Testimonials (`/admin/testimonials`), Partners (`/admin/partners`), FAQs (`/admin/faqs`).
- **Operations**: Submissions Inbox (`/admin/submissions`), Media Library (`/admin/media`), Website Settings (`/admin/settings`).
