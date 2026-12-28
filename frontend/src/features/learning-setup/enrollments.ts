import type { Schema } from '../../shared/api/client';

export function enrollmentsOf(setup?: Schema<'Setup'>): Schema<'SetupWrite'>[] {
  if (setup?.enrollments) return setup.enrollments;
  if (!setup?.courseId) return [];
  return [{ courseId: setup.courseId }];
}

export function tabCourseId(userId: string) {
  try {
    return sessionStorage.getItem(`lt:course:${userId}`);
  } catch {
    return null;
  }
}
