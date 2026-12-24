# Optional Field Schema & Validation Specification

**Migration File:** `supabase/migrations/20261210000001_minimal_content_cms_schema.sql`  
**Validation Library:** `src/lib/cms/validators.ts`  
**Database Types:** `src/lib/supabase/types.ts`

---

## 1. Nullable Schema Philosophy

To ensure non-technical managers are never forced to fabricate data or fill placeholders just to satisfy database constraints:
- All optional text fields allow `NULL` (normalized via `optStr()` so empty strings become `NULL`).
- All optional numeric metrics/fees/capacities allow `NULL` (normalized via `optNum()` so blank inputs become `NULL` rather than `0`).
- All optional arrays (`prerequisites`, `benefits`, `learning_outcomes`, `technologies`, `hardware_tools`, `features`, `deliverables`, `outcomes`, `images`, `tags`, `skills`, `highlights`, `requirements`, `gallery_urls`) default to `'{}'` (`[]`) and allow zero items.
- All optional dates/timestamps (`start_date`, `end_date`, `application_deadline`, `registration_deadline`) allow `NULL` (normalized via `optDate()`).
- Restrictive legacy enum `CHECK` constraints on categories, learning modes, and event types were dropped where free-form or evolving company offerings are needed, while lifecycle `status` retains strict `'draft' | 'published' | 'archived'` validation.

---

## 2. Server-Side Sanitization & Publishing Rules (`src/lib/cms/validators.ts`)

| Entity Type | Draft Requirement | Additional Publish Requirement |
| :--- | :--- | :--- |
| `course` | `title` (non-empty) | Same (`title` + generated `slug`) |
| `internship` | `title` (non-empty) | Same |
| `service` | `title` (non-empty) | Same |
| `project` | `title` (non-empty) | Same |
| `live_class` | `title` (non-empty) | Same |
| `learning_resource` | `title` (non-empty) | Same |
| `career` | `title` (non-empty) | Same |
| `certification` | `title` (non-empty) | Same |
| `institutional_program` | `title` (non-empty) | Same |
| `partner` | `name` (non-empty) | Same |
| `team` | `full_name` (non-empty) | Same |
| `event` | `title` (non-empty) | Requires `start_date` OR `is_open` |
| `blog` | `title` (non-empty) | Requires non-empty `content` |
| `gallery` | `title` (non-empty) | Requires `image_url` OR `video_url` |
| `testimonial` | `author_name` & `quote` | Same |
| `faq` | `question` & `answer` | Same |

---

## 3. Audit Columns & RLS Dual-Flag Synchronization
Every content write populates `created_by` (on insert), `updated_by`, `updated_at`, `status` (`'draft' | 'published' | 'archived'`), and synchronizes legacy boolean flags (`is_published`, `is_active`, or `is_open`) so existing and updated RLS policies consistently restrict drafts from anonymous/non-admin callers.
