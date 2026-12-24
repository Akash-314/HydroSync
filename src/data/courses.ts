export interface Course {
  id: string;
  title: string;
  category?: string | null;
  shortDescription?: string | null;
  duration?: string | null;
  mode?: string | null;
  fee?: string | null;
  outcomes?: string[];
  prerequisites?: string | null;
  hardwareKitIncluded?: boolean;
  featured?: boolean;
}

// Empty by design: courses are managed dynamically from Supabase /admin/courses.
export const COURSE_CATEGORIES: string[] = [];
export const COURSES_DATA: Course[] = [];
export const COURSES_FAQS: { id: string; question: string; answer: string }[] = [];
