/**
 * HydroSync Innovations LLP — Supabase Database Types & Schemas
 *
 * Defines complete TypeScript types for all 17 database tables,
 * insert payloads, storage buckets, and service response wrappers.
 */

export interface DatabaseResponse<T = unknown> {
  success: boolean;
  data: T | null;
  error: string | null;
  isConfigured: boolean;
}

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// -----------------------------------------------------------------------------
// PART 1: FORM SUBMISSION TYPES
// -----------------------------------------------------------------------------

// 1. Contact Enquiries
export type ContactEnquiryRow = {
  id: string;
  created_at: string;
  updated_at: string;
  full_name: string;
  email: string;
  phone: string;
  category: 'Internship' | 'Course' | 'School' | 'College' | 'Enterprise' | 'Other';
  message: string;
  status: 'new' | 'in_review' | 'contacted' | 'resolved' | 'archived';
  metadata: Json | null;
};

export type InsertContactEnquiry = {
  full_name: string;
  email: string;
  phone: string;
  category: 'Internship' | 'Course' | 'School' | 'College' | 'Enterprise' | 'Other';
  message: string;
  status?: 'new' | 'in_review' | 'contacted' | 'resolved' | 'archived';
  metadata?: Json | null;
};

// 2. Internship Applications
export type InternshipApplicationRow = {
  id: string;
  application_id: string;
  created_at: string;
  updated_at: string;
  full_name: string;
  email: string;
  phone: string;
  college: string;
  branch: string;
  year_of_study: string;
  area_of_interest: string | null;
  preferred_program: string;
  preferred_mode: 'Online' | 'Offline' | 'Hybrid';
  resume_url: string | null;
  resume_storage_path?: string | null;
  user_id?: string | null;
  program_id?: string | null;
  batch_id?: string | null;
  cycle_id?: string | null;
  additional_message: string | null;
  status: 'pending' | 'reviewed' | 'shortlisted' | 'interviewed' | 'rejected' | 'accepted';
  metadata: Json | null;
};

export type InsertInternshipApplication = {
  application_id: string;
  full_name: string;
  email: string;
  phone: string;
  college: string;
  branch: string;
  year_of_study: string;
  area_of_interest?: string | null;
  preferred_program: string;
  preferred_mode: 'Online' | 'Offline' | 'Hybrid';
  resume_url?: string | null;
  resume_storage_path?: string | null;
  user_id?: string | null;
  program_id?: string | null;
  batch_id?: string | null;
  cycle_id?: string | null;
  additional_message?: string | null;
  status?: 'pending' | 'reviewed' | 'shortlisted' | 'interviewed' | 'rejected' | 'accepted';
  metadata?: Json | null;
  created_at?: string;
  updated_at?: string;
};

// 3. Course Enquiries
export type CourseEnquiryRow = {
  id: string;
  enquiry_id: string;
  created_at: string;
  updated_at: string;
  full_name: string;
  email: string;
  phone: string;
  college: string;
  course_of_interest: string;
  course_id?: string | null;
  course_batch_id?: string | null;
  learning_mode: 'Online Live' | 'Hands-on Classroom' | 'Hybrid';
  message: string | null;
  status: 'new' | 'contacted' | 'enrolled' | 'cancelled';
  metadata: Json | null;
};

export type InsertCourseEnquiry = {
  enquiry_id: string;
  full_name: string;
  email: string;
  phone: string;
  college: string;
  course_of_interest: string;
  course_id?: string | null;
  course_batch_id?: string | null;
  learning_mode: 'Online Live' | 'Hands-on Classroom' | 'Hybrid';
  message?: string | null;
  status?: 'new' | 'contacted' | 'enrolled' | 'cancelled';
  metadata?: Json | null;
};

// 4. Event Registrations
export type EventRegistrationRow = {
  id: string;
  registration_id: string;
  created_at: string;
  updated_at: string;
  full_name: string;
  email: string;
  phone: string;
  college: string;
  event_or_class: string;
  session_type: 'Event' | 'Masterclass' | 'Workshop' | 'Webinar';
  number_of_attendees: number;
  message: string | null;
  status: 'registered' | 'confirmed' | 'attended' | 'cancelled';
  metadata: Json | null;
};

export type InsertEventRegistration = {
  registration_id: string;
  full_name: string;
  email: string;
  phone: string;
  college: string;
  event_or_class: string;
  session_type?: 'Event' | 'Masterclass' | 'Workshop' | 'Webinar';
  number_of_attendees?: number;
  message?: string | null;
  status?: 'registered' | 'confirmed' | 'attended' | 'cancelled';
  metadata?: Json | null;
};

// 5. School & College (Institutional) Enquiries
export type InstitutionalEnquiryRow = {
  id: string;
  enquiry_id: string;
  created_at: string;
  updated_at: string;
  institution_type: 'school' | 'college' | 'university' | 'polytechnic' | 'corporate';
  institution_name: string;
  contact_person: string;
  designation: string | null;
  email: string;
  phone: string;
  city: string | null;
  state: string | null;
  program_interest: string;
  estimated_students: number | null;
  message: string | null;
  status: 'new' | 'in_discussion' | 'mou_drafted' | 'active' | 'archived';
  metadata: Json | null;
};

export type InsertInstitutionalEnquiry = {
  enquiry_id: string;
  institution_type: 'school' | 'college' | 'university' | 'polytechnic' | 'corporate';
  institution_name: string;
  contact_person: string;
  designation?: string | null;
  email: string;
  phone: string;
  city?: string | null;
  state?: string | null;
  program_interest: string;
  estimated_students?: number | null;
  message?: string | null;
  status?: 'new' | 'in_discussion' | 'mou_drafted' | 'active' | 'archived';
  metadata?: Json | null;
};

// 6. Career Applications
export type CareerApplicationRow = {
  id: string;
  application_id: string;
  created_at: string;
  updated_at: string;
  full_name: string;
  email: string;
  phone: string;
  position_applied: string;
  experience_years: string | null;
  portfolio_or_linkedin: string | null;
  resume_url: string | null;
  cover_letter: string | null;
  status: 'received' | 'under_review' | 'shortlisted' | 'rejected' | 'offered';
  metadata: Json | null;
};

export type InsertCareerApplication = {
  application_id: string;
  full_name: string;
  email: string;
  phone: string;
  position_applied: string;
  experience_years?: string | null;
  portfolio_or_linkedin?: string | null;
  resume_url?: string | null;
  cover_letter?: string | null;
  status?: 'received' | 'under_review' | 'shortlisted' | 'rejected' | 'offered';
  metadata?: Json | null;
};

// 7. Newsletter Subscriptions
export type NewsletterSubscriptionRow = {
  id: string;
  created_at: string;
  updated_at: string;
  email: string;
  source_page: string | null;
  is_active: boolean;
  metadata: Json | null;
};

export type InsertNewsletterSubscription = {
  email: string;
  source_page?: string | null;
  is_active?: boolean;
  metadata?: Json | null;
};

// -----------------------------------------------------------------------------
// PART 2: DYNAMIC PUBLIC CATALOG TYPES
// -----------------------------------------------------------------------------

export type ContentStatus = 'draft' | 'published' | 'archived';

// 8. Courses (Optional fields support NULL / empty arrays)
export type CourseRow = {
  id: string;
  created_at: string;
  updated_at: string;
  slug: string;
  title: string;
  category: string | null;
  level: string | null;
  duration_weeks: number | null;
  duration_label: string | null;
  learning_mode: string | null;
  price_inr: number | null;
  discount_text: string | null;
  short_description: string | null;
  overview: string | null;
  detailed_description: string | null;
  cover_image_url: string | null;
  cover_storage_path?: string | null;
  cycle_id?: string | null;
  eligibility: string | null;
  syllabus: Json | null;
  prerequisites: string[] | null;
  learning_outcomes: string[] | null;
  technologies: string[] | null;
  hardware_tools: string[] | null;
  instructor_info: string | null;
  certificate_info: string | null;
  featured: boolean;
  seo_title: string | null;
  seo_description: string | null;
  status: ContentStatus;
  is_published: boolean;
  display_order: number;
  metadata: Json | null;
  created_by?: string | null;
  updated_by?: string | null;
};

// 9. Internship Programs
export type InternshipProgramRow = {
  id: string;
  created_at: string;
  updated_at: string;
  slug: string;
  title: string;
  category: string | null;
  domain: string | null;
  duration: string | null;
  mode: string | null;
  short_description: string | null;
  detailed_description: string | null;
  cover_image_url: string | null;
  cover_storage_path?: string | null;
  cycle_id?: string | null;
  eligibility: string | null;
  prerequisites: string[] | null;
  benefits: string[] | null;
  learning_outcomes: string[] | null;
  hardware_package: string | null;
  hardware_exposure: string[] | null;
  technologies: string[] | null;
  stipend_info: string | null;
  seats_available: number | null;
  application_deadline: string | null;
  applications_enabled: boolean;
  resume_required: boolean;
  required_documents: string[] | null;
  custom_questions: Json | null;
  status: ContentStatus;
  is_active: boolean;
  display_order: number;
  metadata: Json | null;
  created_by?: string | null;
  updated_by?: string | null;
};

// 10. Services
export type ServiceRow = {
  id: string;
  created_at: string;
  updated_at: string;
  slug: string;
  title: string;
  category: string | null;
  summary: string | null;
  detailed_scope: string | null;
  image_url: string | null;
  features: string[] | null;
  specifications: Json | null;
  deliverables: string[] | null;
  technologies: string[] | null;
  cta_text: string | null;
  cta_url: string | null;
  primary_pdf_url?: string | null;
  service_code?: string | null;
  status: ContentStatus;
  is_active: boolean;
  display_order: number;
  metadata: Json | null;
  created_by?: string | null;
  updated_by?: string | null;
};

// 11. Events
export type EventRow = {
  id: string;
  created_at: string;
  updated_at: string;
  slug: string;
  title: string;
  category: string | null;
  event_type: string | null;
  start_date: string | null;
  end_date: string | null;
  event_time: string | null;
  venue: string | null;
  mode: string | null;
  speaker_name: string | null;
  speaker_title: string | null;
  description: string | null;
  cover_image_url: string | null;
  registration_link: string | null;
  registration_deadline: string | null;
  schedule: Json | null;
  gallery_urls: string[] | null;
  max_seats: number | null;
  registered_count: number;
  status: ContentStatus;
  is_open: boolean;
  metadata: Json | null;
  created_by?: string | null;
  updated_by?: string | null;
};

// 12. Projects Showcase
export type ProjectRow = {
  id: string;
  created_at: string;
  updated_at: string;
  slug: string;
  title: string;
  category: string | null;
  client_type: string | null;
  description: string | null;
  problem_statement: string | null;
  technical_solution: string | null;
  stack: string[] | null;
  features: string[] | null;
  outcomes: string[] | null;
  images: string[] | null;
  image_url: string | null;
  documentation_url: string | null;
  github_url: string | null;
  metrics: Json | null;
  featured: boolean;
  status: ContentStatus;
  is_published: boolean;
  display_order: number;
  metadata: Json | null;
  created_by?: string | null;
  updated_by?: string | null;
};

// 13. Team Members
export type TeamMemberRow = {
  id: string;
  created_at: string;
  updated_at: string;
  full_name: string;
  role: string | null;
  department: string | null;
  bio: string | null;
  avatar_url: string | null;
  linkedin_url: string | null;
  skills: string[] | null;
  social_links: Json | null;
  email?: string | null;
  phone?: string | null;
  joining_date?: string | null;
  address?: string | null;
  photo_storage_path?: string | null;
  field_visibility?: Json | null;
  display_order: number;
  status: ContentStatus;
  is_active: boolean;
  metadata: Json | null;
  created_by?: string | null;
  updated_by?: string | null;
};

// 14. FAQs
export type FaqRow = {
  id: string;
  created_at: string;
  updated_at: string;
  question: string;
  answer: string;
  category: string | null;
  display_order: number;
  status: ContentStatus;
  is_published: boolean;
  created_by?: string | null;
  updated_by?: string | null;
};

// 15. Testimonials
export type TestimonialRow = {
  id: string;
  created_at: string;
  updated_at: string;
  author_name: string;
  author_title: string | null;
  organization: string | null;
  quote: string;
  rating: number | null;
  avatar_url: string | null;
  is_featured: boolean;
  status: ContentStatus;
  is_published: boolean;
  metadata: Json | null;
  created_by?: string | null;
  updated_by?: string | null;
};

// 16. Partners
export type PartnerRow = {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  partner_type: string | null;
  description: string | null;
  logo_url: string | null;
  website: string | null;
  status: ContentStatus;
  is_active: boolean;
  display_order: number;
  created_by?: string | null;
  updated_by?: string | null;
};

// 17. Site Settings
export type SiteSettingRow = {
  key: string;
  value: Json;
  description: string | null;
  updated_at: string;
};

// -----------------------------------------------------------------------------
// Database Schema Map for SupabaseClient<Database>
// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// PART 3: ADMIN & MANAGEMENT TYPES
// -----------------------------------------------------------------------------

export type AdminRole = 'owner' | 'super_admin' | 'admin' | 'manager' | 'course_manager' | 'internship_manager' | 'content_editor';
export type AppUserRole = 'owner' | 'manager' | 'instructor' | 'learner';
export type EnrollmentProgramType = 'course' | 'internship' | 'institutional_program';
export type EnrollmentStatus = 'active' | 'inactive' | 'completed' | 'withdrawn';

export type TeamFieldVisibility = {
  show_avatar?: boolean;
  show_role?: boolean;
  show_department?: boolean;
  show_bio?: boolean;
  show_skills?: boolean;
  show_linkedin?: boolean;
  show_social_links?: boolean;
  show_email?: boolean;
  show_phone?: boolean;
  show_address?: boolean;
  show_joining_date?: boolean;
};

// 17b. User Profiles (RBAC Identity Source)
export type UserProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: AppUserRole;
  email_confirmed: boolean;
  phone?: string | null;
  institution_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
};

// 17c-2. Normalized User Roles
export type UserRoleRow = {
  id: string;
  user_id: string | null;
  email: string;
  role: AppUserRole;
  is_active: boolean;
  assigned_by: string | null;
  assigned_by_email: string | null;
  created_at: string;
  updated_at: string;
};

// 17g. Service Documents (Downloadable PDFs)
export type ServiceDocumentRow = {
  id: string;
  service_id: string;
  title: string;
  description: string | null;
  file_url: string | null;
  storage_bucket: string | null;
  storage_path: string | null;
  file_size_bytes: number | null;
  mime_type: string | null;
  display_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

// 17h. Training Programs, Batches & Enrollments
export type TrainingProgramCategory = 'course' | 'school_continuous' | 'college_continuous' | 'workshop_series';

export type TrainingProgramRow = {
  id: string;
  slug: string;
  title: string;
  program_category: TrainingProgramCategory;
  legacy_course_id: string | null;
  legacy_institutional_id: string | null;
  subtitle: string | null;
  short_description: string | null;
  detailed_description: string | null;
  level: string | null;
  duration_label: string | null;
  delivery_mode: string | null;
  fee_inr: number | null;
  cover_image_url: string | null;
  cover_storage_path: string | null;
  eligibility: string | null;
  prerequisites: string[] | null;
  learning_outcomes: string[] | null;
  technologies: string[] | null;
  syllabus: Json | null;
  featured: boolean;
  display_order: number;
  status: ContentStatus;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
};

export type TrainingBatchRow = {
  id: string;
  program_id: string;
  instructor_id: string | null;
  legacy_course_batch_id?: string | null;
  batch_name: string | null;
  batch_code: string | null;
  start_date: string | null;
  end_date: string | null;
  schedule_summary: string | null;
  learning_mode: string | null;
  capacity: number | null;
  seats_filled: number;
  enrollment_close_date?: string | null;
  is_open: boolean;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
};

export type InstitutionRow = {
  id: string;
  name: string;
  institution_type: 'school' | 'college' | 'university' | 'polytechnic';
  city: string | null;
  state: string | null;
  contact_person: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  website_url: string | null;
  status: 'active' | 'inactive';
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

export type TrainingEnrollmentRow = {
  id: string;
  user_id: string;
  user_email: string;
  program_id: string;
  batch_id: string | null;
  institution_id?: string | null;
  institution_name?: string | null;
  source_enquiry_id: string | null;
  status: EnrollmentStatus;
  approved_by: string | null;
  approved_by_email: string | null;
  notes: string | null;
  enrolled_at: string;
  completed_at: string | null;
  withdrawn_at: string | null;
  created_at: string;
  updated_at: string;
};

// 17i. Internship Cycles & Internship Enrollments
export type InternshipCycleRow = {
  id: string;
  slug: string;
  name: string;
  season: 'summer' | 'winter' | 'spring' | 'autumn' | 'special';
  cycle_year: number;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  application_open_date: string | null;
  application_close_date: string | null;
  status: 'draft' | 'open' | 'ongoing' | 'completed' | 'archived';
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

export type InternshipEnrollmentRow = {
  id: string;
  user_id: string;
  user_email: string;
  program_id: string;
  cycle_id: string | null;
  batch_id: string | null;
  application_id: string | null;
  status: EnrollmentStatus;
  approved_by: string | null;
  approved_by_email: string | null;
  notes: string | null;
  enrolled_at: string;
  completed_at: string | null;
  withdrawn_at: string | null;
  created_at: string;
  updated_at: string;
};

// 17j. Recorded Lectures
export type RecordedLectureRow = {
  id: string;
  title: string;
  description: string | null;
  internship_program_id: string | null;
  internship_cycle_id: string | null;
  internship_batch_id: string | null;
  training_program_id: string | null;
  training_batch_id: string | null;
  instructor_id: string | null;
  module_number: number | null;
  duration_minutes: number | null;
  thumbnail_url?: string | null;
  thumbnail_storage_path?: string | null;
  video_url: string | null;
  resource_bucket: string | null;
  resource_path: string | null;
  resource_title: string | null;
  access_scope: 'public_preview' | 'enrolled_only';
  display_order: number;
  status: ContentStatus;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

// 17k. Live Sessions (Courses, Batches, Internships & Special Institutional Events)
export type LiveSessionKind = 'course_live' | 'batch_live' | 'internship_live' | 'institutional_continuous' | 'special_live_event';
export type LiveSessionCategory = 'regular_training_class' | 'school_special_event' | 'college_special_event';
export type LiveSessionWorkflowStatus = 'scheduled' | 'live' | 'completed' | 'cancelled';

export type LiveSessionRow = {
  id: string;
  slug: string;
  title: string;
  session_kind: LiveSessionKind;
  session_category?: LiveSessionCategory;
  description: string | null;
  thumbnail_url: string | null;
  thumbnail_storage_path: string | null;
  training_program_id: string | null;
  training_batch_id: string | null;
  course_id: string | null;
  course_batch_id: string | null;
  internship_program_id: string | null;
  internship_batch_id: string | null;
  institutional_program_id: string | null;
  institution_target: string | null;
  instructor_id: string | null;
  starts_at: string | null;
  ends_at: string | null;
  timezone: string;
  meeting_url: string | null;
  meeting_password?: string | null;
  additional_instructions?: string | null;
  last_notified_hash?: string | null;
  recording_url: string | null;
  visibility_scope: 'public' | 'enrolled_only' | 'institution_private';
  session_status: LiveSessionWorkflowStatus;
  display_order: number;
  status: ContentStatus;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

export type LiveSessionHistoryRow = {
  id: string;
  session_id: string;
  action: 'created' | 'published' | 'rescheduled' | 'cancelled' | 'completed' | 'updated';
  previous_starts_at: string | null;
  previous_ends_at: string | null;
  previous_timezone: string | null;
  previous_session_status: string | null;
  previous_status: string | null;
  new_starts_at: string | null;
  new_ends_at: string | null;
  new_timezone: string | null;
  new_session_status: string | null;
  new_status: string | null;
  changed_by: string | null;
  changed_by_email: string | null;
  notes: string | null;
  created_at: string;
};

// 17l. Notifications & Notification Recipients
export type NotificationType =
  | 'new_live_class'
  | 'class_rescheduled'
  | 'class_cancelled'
  | 'special_event_scheduled'
  | 'program_update';

export type NotificationRow = {
  id: string;
  notification_type?: NotificationType;
  session_id?: string | null;
  dedup_key?: string | null;
  title: string;
  message: string;
  category: 'live_session' | 'recorded_lecture' | 'schedule_change' | 'internship_cycle' | 'institutional_event' | 'announcement';
  target_scope: 'training_program' | 'training_batch' | 'institutional_program' | 'internship_program' | 'internship_cycle' | 'internship_batch' | 'live_session' | 'direct_participant';
  target_id: string | null;
  action_url: string | null;
  created_by: string | null;
  created_by_email: string | null;
  created_at: string;
};

export type NotificationRecipientRow = {
  id: string;
  notification_id: string;
  user_id: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

// 17c. Instructors Directory
export type InstructorRow = {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  specialization: string | null;
  is_active: boolean;
  invited_by: string | null;
  invited_by_email: string | null;
  created_at: string;
  updated_at: string;
};

// 17d. Instructor Program Assignments
export type InstructorAssignmentRow = {
  id: string;
  instructor_id: string;
  program_type: EnrollmentProgramType;
  course_id: string | null;
  course_batch_id?: string | null;
  training_program_id?: string | null;
  training_batch_id?: string | null;
  internship_program_id: string | null;
  institutional_program_id: string | null;
  assigned_by: string | null;
  assigned_by_email: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

// 17e. Enrollments (Real Authenticated Users Only)
export type EnrollmentRow = {
  id: string;
  user_id: string;
  user_email: string;
  program_type: EnrollmentProgramType;
  course_id: string | null;
  course_batch_id: string | null;
  internship_program_id: string | null;
  internship_batch_id: string | null;
  institutional_program_id: string | null;
  institution_id?: string | null;
  institution_name?: string | null;
  source_application_type: 'internship_application' | 'course_enquiry' | 'institutional_enquiry' | 'direct_admin' | null;
  source_application_id: string | null;
  status: EnrollmentStatus;
  approved_by: string | null;
  approved_by_email: string | null;
  notes: string | null;
  enrolled_at: string;
  completed_at: string | null;
  withdrawn_at: string | null;
  created_at: string;
  updated_at: string;
};

// 17f. Enrollment Status History
export type EnrollmentStatusHistoryRow = {
  id: string;
  enrollment_id: string;
  user_id: string;
  old_status: string | null;
  new_status: EnrollmentStatus;
  changed_by: string | null;
  changed_by_email: string | null;
  notes: string | null;
  created_at: string;
};

// 18. Admin Users
export type AdminUserRow = {
  id: string;
  auth_user_id?: string | null;
  email: string;
  full_name: string;
  role: AdminRole;
  is_active: boolean;
  invited_by: string | null;
  last_sign_in_at: string | null;
  created_at: string;
  updated_at: string;
};

export type InsertAdminUser = {
  id?: string;
  auth_user_id?: string | null;
  email: string;
  full_name: string;
  role?: AdminRole;
  is_active?: boolean;
  invited_by?: string | null;
  last_sign_in_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

// 19. Admin Activity Logs
export type AdminActivityLogRow = {
  id: string;
  admin_id: string | null;
  admin_email: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Json;
  created_at: string;
};

export type InsertAdminActivityLog = {
  admin_id?: string | null;
  admin_email: string;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details?: Json;
};

// 20. Application Status History
export type ApplicationStatusHistoryRow = {
  id: string;
  application_id: string;
  application_type: 'internship' | 'career' | 'course' | 'contact' | 'event' | 'institutional';
  old_status: string;
  new_status: string;
  changed_by: string | null;
  changed_by_email: string | null;
  notes: string | null;
  created_at: string;
};

export type InsertApplicationStatusHistory = {
  application_id: string;
  application_type: 'internship' | 'career' | 'course' | 'contact' | 'event' | 'institutional';
  old_status: string;
  new_status: string;
  changed_by?: string | null;
  changed_by_email?: string | null;
  notes?: string | null;
};

// 21. Course Batches
export type CourseBatchRow = {
  id: string;
  course_id: string | null;
  instructor_id?: string | null;
  training_batch_id?: string | null;
  batch_name: string | null;
  batch_code: string | null;
  start_date: string | null;
  end_date: string | null;
  schedule: string | null;
  learning_mode: string | null;
  capacity: number | null;
  seats_booked: number;
  enrollment_open_date: string | null;
  enrollment_close_date: string | null;
  is_open: boolean;
  status?: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
};

export type InsertCourseBatch = Partial<CourseBatchRow>;

// 22. Internship Batches
export type InternshipBatchRow = {
  id: string;
  program_id: string | null;
  cycle_id?: string | null;
  instructor_id?: string | null;
  cycle_season?: 'summer' | 'winter' | 'spring' | 'autumn' | 'special' | null;
  cycle_year?: number | null;
  batch_name: string | null;
  batch_code: string | null;
  start_date: string | null;
  end_date: string | null;
  schedule: string | null;
  duration_weeks: number | null;
  mode: string | null;
  capacity: number | null;
  seats_enrolled: number;
  application_deadline: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type InsertInternshipBatch = Partial<InternshipBatchRow>;

// 23. Internship Form Fields
export type InternshipFormFieldRow = {
  id: string;
  field_key: string;
  label: string;
  field_type: 'text' | 'email' | 'tel' | 'select' | 'radio' | 'textarea' | 'file' | 'checkbox';
  placeholder: string | null;
  help_text: string | null;
  is_required: boolean;
  options: Json;
  display_order: number;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type InsertInternshipFormField = {
  id?: string;
  field_key: string;
  label: string;
  field_type: 'text' | 'email' | 'tel' | 'select' | 'radio' | 'textarea' | 'file' | 'checkbox';
  placeholder?: string | null;
  help_text?: string | null;
  is_required?: boolean;
  options?: Json;
  display_order?: number;
  is_enabled?: boolean;
  created_at?: string;
  updated_at?: string;
};

// 24. Page Contents (CMS)
export type PageContentRow = {
  id: string;
  page_slug: string;
  section_key: string;
  title: string | null;
  subtitle: string | null;
  content: string | null;
  media_url: string | null;
  cta_text: string | null;
  cta_url: string | null;
  secondary_cta_text: string | null;
  secondary_cta_url: string | null;
  extra_data: Json;
  display_order: number;
  is_published: boolean;
  status: 'draft' | 'published' | 'archived';
  created_at: string;
  updated_at: string;
};

export type InsertPageContent = {
  id?: string;
  page_slug: string;
  section_key: string;
  title?: string | null;
  subtitle?: string | null;
  content?: string | null;
  media_url?: string | null;
  cta_text?: string | null;
  cta_url?: string | null;
  secondary_cta_text?: string | null;
  secondary_cta_url?: string | null;
  extra_data?: Json;
  display_order?: number;
  is_published?: boolean;
  status?: 'draft' | 'published' | 'archived';
  created_at?: string;
  updated_at?: string;
};

// 25. Content Revisions
export type ContentRevisionRow = {
  id: string;
  page_slug: string;
  section_key: string;
  version_number: number;
  snapshot: Json;
  created_by: string | null;
  created_at: string;
};

export type InsertContentRevision = {
  page_slug: string;
  section_key: string;
  version_number: number;
  snapshot: Json;
  created_by?: string | null;
};

// 26. Blog Posts
export type BlogPostRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string | null;
  cover_image_url: string | null;
  author_name: string | null;
  category: string | null;
  tags: string[] | null;
  attachments: Json | null;
  read_time_minutes: number | null;
  seo_title: string | null;
  seo_description: string | null;
  status: ContentStatus;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
};

export type InsertBlogPost = Partial<BlogPostRow> & {
  slug: string;
  title: string;
};

// 27. Gallery Items
export type GalleryItemRow = {
  id: string;
  created_at: string;
  updated_at: string;
  title: string;
  category: string | null;
  image_url: string | null;
  thumbnail_storage_path?: string | null;
  video_url: string | null;
  destination_url?: string | null;
  destination_type?: 'google_drive' | 'youtube' | 'external' | 'none' | null;
  destination_label?: string | null;
  event_date?: string | null;
  caption: string | null;
  alt_text: string | null;
  display_order: number;
  status: ContentStatus;
  is_published: boolean;
  metadata: Json | null;
  created_by?: string | null;
  updated_by?: string | null;
};

export type InsertGalleryItem = Partial<GalleryItemRow> & {
  title: string;
};

// 28. Live Classes
export type LiveClassRow = {
  id: string;
  title: string;
  slug: string;
  subject: string | null;
  description: string | null;
  schedule: string | null;
  duration: string | null;
  instructor: string | null;
  meeting_url: string | null;
  recorded_url: string | null;
  resource_links: Json | null;
  status: ContentStatus;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
};

// 29. Learning Resources
export type LearningResourceRow = {
  id: string;
  title: string;
  slug: string;
  category: string | null;
  description: string | null;
  file_url: string | null;
  external_url: string | null;
  status: ContentStatus;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
};

// 30. Careers
export type CareerRow = {
  id: string;
  title: string;
  slug: string;
  department: string | null;
  location: string | null;
  employment_type: string | null;
  description: string | null;
  eligibility: string | null;
  requirements: string[] | null;
  applications_enabled: boolean;
  form_config: Json | null;
  status: ContentStatus;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
};

// 31. Certifications
export type CertificationRow = {
  id: string;
  title: string;
  slug: string;
  recognition_details: string | null;
  description: string | null;
  image_url: string | null;
  verification_info: string | null;
  status: ContentStatus;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
};

// 32. Institutional Programs (Schools & Colleges)
export type InstitutionalProgramRow = {
  id: string;
  audience: 'school' | 'college' | 'both';
  title: string;
  slug: string;
  program_type: string | null;
  description: string | null;
  highlights: string[] | null;
  image_url: string | null;
  cta_text: string | null;
  cta_url: string | null;
  primary_pdf_url?: string | null;
  service_code?: string | null;
  technologies?: string[] | null;
  learning_areas?: string[] | null;
  workshop_info?: string | null;
  is_continuous?: boolean;
  status: ContentStatus;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
};

export type Database = {
  public: {
    Tables: {
      contact_enquiries: {
        Row: ContactEnquiryRow;
        Insert: InsertContactEnquiry;
        Update: Partial<InsertContactEnquiry>;
        Relationships: [];
      };
      internship_applications: {
        Row: InternshipApplicationRow;
        Insert: InsertInternshipApplication;
        Update: Partial<InsertInternshipApplication>;
        Relationships: [];
      };
      course_enquiries: {
        Row: CourseEnquiryRow;
        Insert: InsertCourseEnquiry;
        Update: Partial<InsertCourseEnquiry>;
        Relationships: [];
      };
      event_registrations: {
        Row: EventRegistrationRow;
        Insert: InsertEventRegistration;
        Update: Partial<InsertEventRegistration>;
        Relationships: [];
      };
      institutional_enquiries: {
        Row: InstitutionalEnquiryRow;
        Insert: InsertInstitutionalEnquiry;
        Update: Partial<InsertInstitutionalEnquiry>;
        Relationships: [];
      };
      career_applications: {
        Row: CareerApplicationRow;
        Insert: InsertCareerApplication;
        Update: Partial<InsertCareerApplication>;
        Relationships: [];
      };
      newsletter_subscriptions: {
        Row: NewsletterSubscriptionRow;
        Insert: InsertNewsletterSubscription;
        Update: Partial<InsertNewsletterSubscription>;
        Relationships: [];
      };
      courses: {
        Row: CourseRow;
        Insert: Partial<CourseRow> & { title: string; slug: string };
        Update: Partial<CourseRow>;
        Relationships: [];
      };
      internship_programs: {
        Row: InternshipProgramRow;
        Insert: Partial<InternshipProgramRow> & { title: string; slug: string };
        Update: Partial<InternshipProgramRow>;
        Relationships: [];
      };
      services: {
        Row: ServiceRow;
        Insert: Partial<ServiceRow> & { title: string; slug: string };
        Update: Partial<ServiceRow>;
        Relationships: [];
      };
      events: {
        Row: EventRow;
        Insert: Partial<EventRow> & { title: string; slug: string };
        Update: Partial<EventRow>;
        Relationships: [];
      };
      projects: {
        Row: ProjectRow;
        Insert: Partial<ProjectRow> & { title: string; slug: string };
        Update: Partial<ProjectRow>;
        Relationships: [];
      };
      team_members: {
        Row: TeamMemberRow;
        Insert: Partial<TeamMemberRow> & { full_name: string };
        Update: Partial<TeamMemberRow>;
        Relationships: [];
      };
      faqs: {
        Row: FaqRow;
        Insert: Partial<FaqRow> & { question: string; answer: string };
        Update: Partial<FaqRow>;
        Relationships: [];
      };
      testimonials: {
        Row: TestimonialRow;
        Insert: Partial<TestimonialRow> & { author_name: string; quote: string };
        Update: Partial<TestimonialRow>;
        Relationships: [];
      };
      partners: {
        Row: PartnerRow;
        Insert: Partial<PartnerRow> & { name: string };
        Update: Partial<PartnerRow>;
        Relationships: [];
      };
      live_classes: {
        Row: LiveClassRow;
        Insert: Partial<LiveClassRow> & { title: string; slug: string };
        Update: Partial<LiveClassRow>;
        Relationships: [];
      };
      learning_resources: {
        Row: LearningResourceRow;
        Insert: Partial<LearningResourceRow> & { title: string; slug: string };
        Update: Partial<LearningResourceRow>;
        Relationships: [];
      };
      careers: {
        Row: CareerRow;
        Insert: Partial<CareerRow> & { title: string; slug: string };
        Update: Partial<CareerRow>;
        Relationships: [];
      };
      certifications: {
        Row: CertificationRow;
        Insert: Partial<CertificationRow> & { title: string; slug: string };
        Update: Partial<CertificationRow>;
        Relationships: [];
      };
      institutional_programs: {
        Row: InstitutionalProgramRow;
        Insert: Partial<InstitutionalProgramRow> & { title: string; slug: string };
        Update: Partial<InstitutionalProgramRow>;
        Relationships: [];
      };
      site_settings: {
        Row: SiteSettingRow;
        Insert: SiteSettingRow;
        Update: Partial<SiteSettingRow>;
        Relationships: [];
      };
      admin_users: {
        Row: AdminUserRow;
        Insert: InsertAdminUser;
        Update: Partial<InsertAdminUser>;
        Relationships: [];
      };
      admin_activity_logs: {
        Row: AdminActivityLogRow;
        Insert: InsertAdminActivityLog;
        Update: Partial<InsertAdminActivityLog>;
        Relationships: [];
      };
      application_status_history: {
        Row: ApplicationStatusHistoryRow;
        Insert: InsertApplicationStatusHistory;
        Update: Partial<InsertApplicationStatusHistory>;
        Relationships: [];
      };
      course_batches: {
        Row: CourseBatchRow;
        Insert: InsertCourseBatch;
        Update: Partial<InsertCourseBatch>;
        Relationships: [];
      };
      internship_batches: {
        Row: InternshipBatchRow;
        Insert: InsertInternshipBatch;
        Update: Partial<InsertInternshipBatch>;
        Relationships: [];
      };
      internship_form_fields: {
        Row: InternshipFormFieldRow;
        Insert: InsertInternshipFormField;
        Update: Partial<InsertInternshipFormField>;
        Relationships: [];
      };
      page_contents: {
        Row: PageContentRow;
        Insert: InsertPageContent;
        Update: Partial<InsertPageContent>;
        Relationships: [];
      };
      content_revisions: {
        Row: ContentRevisionRow;
        Insert: InsertContentRevision;
        Update: Partial<InsertContentRevision>;
        Relationships: [];
      };
      blog_posts: {
        Row: BlogPostRow;
        Insert: InsertBlogPost;
        Update: Partial<InsertBlogPost>;
        Relationships: [];
      };
      gallery_items: {
        Row: GalleryItemRow;
        Insert: InsertGalleryItem;
        Update: Partial<InsertGalleryItem>;
        Relationships: [];
      };
      user_profiles: {
        Row: UserProfileRow;
        Insert: Partial<UserProfileRow> & { id: string; email: string };
        Update: Partial<UserProfileRow>;
        Relationships: [];
      };
      instructors: {
        Row: InstructorRow;
        Insert: Partial<InstructorRow> & { email: string; full_name: string };
        Update: Partial<InstructorRow>;
        Relationships: [];
      };
      instructor_assignments: {
        Row: InstructorAssignmentRow;
        Insert: Partial<InstructorAssignmentRow> & { instructor_id: string; program_type: EnrollmentProgramType };
        Update: Partial<InstructorAssignmentRow>;
        Relationships: [];
      };
      enrollments: {
        Row: EnrollmentRow;
        Insert: Partial<EnrollmentRow> & { user_id: string; user_email: string; program_type: EnrollmentProgramType };
        Update: Partial<EnrollmentRow>;
        Relationships: [];
      };
      enrollment_status_history: {
        Row: EnrollmentStatusHistoryRow;
        Insert: Partial<EnrollmentStatusHistoryRow> & { enrollment_id: string; user_id: string; new_status: EnrollmentStatus };
        Update: Partial<EnrollmentStatusHistoryRow>;
        Relationships: [];
      };
      user_roles: {
        Row: UserRoleRow;
        Insert: Partial<UserRoleRow> & { email: string; role: AppUserRole };
        Update: Partial<UserRoleRow>;
        Relationships: [];
      };
      service_documents: {
        Row: ServiceDocumentRow;
        Insert: Partial<ServiceDocumentRow> & { service_id: string; title: string };
        Update: Partial<ServiceDocumentRow>;
        Relationships: [];
      };
      training_programs: {
        Row: TrainingProgramRow;
        Insert: Partial<TrainingProgramRow> & { slug: string; title: string };
        Update: Partial<TrainingProgramRow>;
        Relationships: [];
      };
      training_batches: {
        Row: TrainingBatchRow;
        Insert: Partial<TrainingBatchRow> & { program_id: string };
        Update: Partial<TrainingBatchRow>;
        Relationships: [];
      };
      training_enrollments: {
        Row: TrainingEnrollmentRow;
        Insert: Partial<TrainingEnrollmentRow> & { user_id: string; user_email: string; program_id: string };
        Update: Partial<TrainingEnrollmentRow>;
        Relationships: [];
      };
      institutions: {
        Row: InstitutionRow;
        Insert: Partial<InstitutionRow> & { name: string };
        Update: Partial<InstitutionRow>;
        Relationships: [];
      };
      internship_cycles: {
        Row: InternshipCycleRow;
        Insert: Partial<InternshipCycleRow> & { slug: string; name: string; season: InternshipCycleRow['season']; cycle_year: number };
        Update: Partial<InternshipCycleRow>;
        Relationships: [];
      };
      internship_enrollments: {
        Row: InternshipEnrollmentRow;
        Insert: Partial<InternshipEnrollmentRow> & { user_id: string; user_email: string; program_id: string };
        Update: Partial<InternshipEnrollmentRow>;
        Relationships: [];
      };
      recorded_lectures: {
        Row: RecordedLectureRow;
        Insert: Partial<RecordedLectureRow> & { title: string };
        Update: Partial<RecordedLectureRow>;
        Relationships: [];
      };
      live_sessions: {
        Row: LiveSessionRow;
        Insert: Partial<LiveSessionRow> & { slug: string; title: string };
        Update: Partial<LiveSessionRow>;
        Relationships: [];
      };
      live_session_history: {
        Row: LiveSessionHistoryRow;
        Insert: Partial<LiveSessionHistoryRow> & { session_id: string; action: LiveSessionHistoryRow['action'] };
        Update: Partial<LiveSessionHistoryRow>;
        Relationships: [];
      };
      notifications: {
        Row: NotificationRow;
        Insert: Partial<NotificationRow> & { title: string; message: string; target_scope: NotificationRow['target_scope'] };
        Update: Partial<NotificationRow>;
        Relationships: [];
      };
      notification_recipients: {
        Row: NotificationRecipientRow;
        Insert: Partial<NotificationRecipientRow> & { notification_id: string; user_id: string };
        Update: Partial<NotificationRecipientRow>;
        Relationships: [];
      };
    };
    Views: {
      team_members_public: {
        Row: Omit<TeamMemberRow, 'photo_storage_path' | 'metadata' | 'created_by' | 'updated_by'>;
        Relationships: [];
      };
    };
    Functions: {
      admin_assign_user_permission: {
        Args: {
          p_target_email: string;
          p_permission: string;
          p_full_name?: string | null;
          p_specialization?: string | null;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
