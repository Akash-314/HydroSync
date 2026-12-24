export interface InternshipProgram {
  id: string;
  title: string;
  domain?: string | null;
  summary?: string | null;
  durations?: string[];
  modes?: string[];
  eligibility?: string[];
  skillsGained?: string[];
  hardwareKit?: string | null;
  stipendNote?: string | null;
  featured?: boolean;
}

// Empty by design: internship tracks are managed dynamically from Supabase /admin/internships.
export const INTERNSHIP_PROGRAMS: InternshipProgram[] = [];
export const INTERNSHIP_FAQS: { id: string; question: string; answer: string }[] = [];
export const APPLICATION_PROCESS: { step: string; title: string; desc: string }[] = [];
export const INTERNSHIP_DURATIONS: string[] = [];
export const INTERNSHIP_MODES: string[] = [];
