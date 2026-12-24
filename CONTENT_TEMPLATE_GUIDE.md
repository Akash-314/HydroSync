# HydroSync Minimal Content Architecture & Template Guide

**Project:** HydroSync Innovations LLP  
**Stack:** Next.js 15.5.29 · TypeScript · Tailwind CSS · Supabase PostgreSQL · Supabase Storage

---

## 1. Core Architectural Principle

Every content collection across the HydroSync website begins empty unless verified corporate records exist in Supabase. All fabricated placeholder cards (`FACILITY 01/02/03`, `ALLIANCE CATEGORY 01/02/03`), hardcoded demo courses (`src/data/courses.ts`), demo internship cohorts (`src/data/internships.ts`), and hardcoded fallback arrays (`src/app/api/courses/route.ts`) have been removed.

Public rendering follows strict **Content-Driven Conditional Rendering**:
- **Draft / Archived** records are hidden from all public routes (`status = 'published'` AND boolean visibility flag required).
- **Empty collections** never render placeholder cards, invented counts, or broken empty containers.
- **Optional fields** never render empty labels, empty buttons, or placeholder icons when stored as `NULL` or `[]`.

---

## 2. Predefined Content Templates

All admin managers live under `/admin/*` and are accessible strictly to verified authorized administrators (`akvines944@gmail.com`).

| Content Type | Admin Route | Public Route(s) | Essential Identity Field(s) | Optional Template Groups |
| :--- | :--- | :--- | :--- | :--- |
| **Courses** | `/admin/courses` | `/courses`, `/courses/[slug]`, `/` | `title` (plus auto `slug`) | Category, Level, Duration, Mode, Fee, Discount, Short/Detailed Description, Eligibility, Prerequisites, Outcomes, Technologies, Syllabus Modules, Batches, Instructor, Certificate, Cover Image, SEO |
| **Internships** | `/admin/internships` | `/internships`, `/` | `title` (plus auto `slug`) | Category/Domain, Duration, Mode, Descriptions, Cover Image, Eligibility, Prerequisites, Benefits, Learning Outcomes, Hardware Package, Technologies, Stipend Info, Seats, Application Deadline, Batches, Dynamic Form Config |
| **Events** | `/admin/events` | `/events`, `/` | `title` (+ Start Date or Registration Open to publish) | Event Type, Category, Mode, Start/End Dates, Display Time, Venue, Registration Deadline, External Registration Link, Max Seats, Speaker Info, Cover Image, Gallery URLs |
| **Projects** | `/admin/projects` | `/projects`, `/` | `title` (plus auto `slug`) | Category, Client Type, Problem Statement, Technical Solution, Stack, Features, Outcomes, Cover Image, Additional Images, Documentation URL, GitHub URL, Featured |
| **Team** | `/admin/team` | `/team`, `/about` | `full_name` | Role/Designation, Department, Approved Photograph, Biography, Skills, LinkedIn URL, Display Order |
| **Gallery** | `/admin/gallery` | `/gallery` | `title` (+ Image or Video URL to publish) | Category, Uploaded Image URL, External Video URL, Caption, Alt Text, Display Order |
| **Blog & Insights** | `/admin/blog` | `/blog`, `/blog/[slug]` | `title` (+ Article Content to publish) | URL Slug, Excerpt, Cover Image, Author Name, Category, Read Time, Tags, SEO Title & Description |
| **Services** | `/admin/services` | `/services`, `/` | `title` | Slug, Category, Summary, Detailed Scope, Features, Deliverables, Technologies, Image, CTA Label & URL |
| **Live Classes** | `/admin/live-classes` | `/live-classes` | `title` | Subject, Description, Schedule, Duration, Instructor, Live Meeting URL, Recording URL |
| **Learning Resources** | `/admin/resources` | `/blog` | `title` | Category, Description, Uploaded PDF/File URL, External URL |
| **Institutional Programs** | `/admin/institutional` | `/for-schools`, `/for-colleges` | `title`, `audience` | Program Type, Description, Highlights List, Image, CTA Label & URL |
| **Careers** | `/admin/careers` | `/careers` | `title` | Department, Location, Employment Type, Description, Eligibility, Requirements List, Applications Enabled |
| **Certifications** | `/admin/certifications` | `/certifications` | `title` | Recognition Details, Description, Verification Instructions, Specimen Image |
| **Testimonials** | `/admin/testimonials` | `/testimonials`, `/` | `author_name`, `quote` | Author Title, Organization, Rating, Authorized Photo, Homepage Featured |
| **Partners** | `/admin/partners` | `/partners`, `/` | `name` | Partnership Category, Description, Website URL, Approved Logo |
| **FAQs** | `/admin/faqs` | `/faq`, `/courses`, `/internships` | `question`, `answer` | Category, Display Order |
| **Editable Pages & Legal** | `/admin/pages/[slug]` | All public pages incl. `/privacy`, `/terms`, `/refund-policy` | `page_slug`, `section_key` | Headings, Subtitles, Paragraphs, Images, Primary/Secondary CTAs, Revision History |
