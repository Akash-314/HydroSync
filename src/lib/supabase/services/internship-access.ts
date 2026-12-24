/**
 * HydroSync Innovations LLP — Internship Recorded Lecture Access Helpers
 *
 * Strictly enforces that ONLY active enrolled interns in the associated
 * internship program (and matching batch, when batch-scoped) may view
 * recorded internship lectures and their private lecture-resources notes.
 */

import type { EnrollmentStatus, RecordedLectureRow } from '../types';

export interface ActiveInternshipMembership {
  program_id: string;
  batch_id: string | null;
  status: EnrollmentStatus;
}

export function canAccessInternshipLecture(
  lecture: Pick<RecordedLectureRow, 'internship_program_id' | 'internship_batch_id' | 'status' | 'is_published'>,
  memberships: ActiveInternshipMembership[]
): boolean {
  if (!lecture.internship_program_id) return false;
  if (lecture.status !== 'published' || !lecture.is_published) return false;

  return memberships.some((m) => {
    if (m.status !== 'active') return false;
    if (m.program_id !== lecture.internship_program_id) return false;
    // If lecture targets a specific batch, intern's active enrollment MUST be in that batch
    if (lecture.internship_batch_id) {
      return m.batch_id === lecture.internship_batch_id;
    }
    return true;
  });
}

export function validateExternalVideoUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return 'Video URL must be a valid https:// URL.';
  }
  if (parsed.protocol !== 'https:') {
    return 'Video URL must use https:// from an approved external hosting provider.';
  }
  return null;
}
