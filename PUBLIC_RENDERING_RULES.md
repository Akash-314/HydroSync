# Public Rendering Rules

All public routes read exclusively from Supabase via `src/lib/supabase/services/catalog.ts` (`force-dynamic` + `revalidatePath` on admin edits).

---

## Mandatory Public Rendering Rules Enforced Across Every Page

1. **Published Records Only**
   - Every catalog helper filters `.eq('is_published', true)` / `.eq('is_active', true)` / `.eq('is_open', true)` AND checks `!row.status || row.status === 'published'`.
   - Draft and archived records never render publicly.

2. **Empty Collections Never Fake Data**
   - Homepage (`src/app/page.tsx`): Entire sections for Services, Courses, Internships, Projects, Events, Testimonials, and Partners are completely omitted when their published collection is empty.
   - Dedicated pages (`/courses`, `/internships`, `/services`, `/events`, `/live-classes`, `/projects`, `/team`, `/gallery`, `/blog`, `/testimonials`, `/partners`, `/faq`, `/careers`, `/certifications`, `/for-schools`, `/for-colleges`): Display `<ContentEmptyState />` with an intentional next action instead of blank white areas or fake cards.

3. **Zero Empty Optional Containers or Labels**
   - **No image placeholders**: If `cover_image_url`, `image_url`, `avatar_url`, or `logo_url` is `NULL`, no `<img>` or fake mockup box is rendered; grid spans expand cleanly to fill the card width.
   - **No empty array headings**: Sections such as `Prerequisites`, `Benefits`, `Skills & Outcomes`, `Hardware Package`, `Stipend`, `Batches`, `Syllabus`, `Deliverables`, `Technologies`, `Features`, and `Outcomes` render only if populated (`length > 0` or truthy string).
   - **No dead link buttons**: Documentation, GitHub, Live Meeting, Recorded Lecture, WhatsApp, and CTA buttons only render when both a valid label and non-empty URL exist (`services/page.tsx` `wa.me/null` bug eliminated).
   - **No unverified pricing/dates**: Free/unspecified prices do not show `₹0` unless explicitly saved; missing dates do not show `1970-01-01`.
