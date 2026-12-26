import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import type { Schema } from '../../shared/api/client';
import { enrollmentsOf, tabCourseId } from './enrollments';

interface LearningContextValue {
  setup?: Schema<'Setup'>;
  courses?: Schema<'Course'>[];
  course?: Schema<'Course'>;
  enrollments: Schema<'SetupWrite'>[];
  enrolledCourses: Schema<'Course'>[];
  selectCourse: (id: string) => void;
  saveEnrollment: (pair: Schema<'SetupWrite'>) => Promise<void>;
  loading: boolean;
  error?: unknown;
  refresh: () => void;
}
const Context = createContext<LearningContextValue | null>(null);
export function LearningProvider({
  children,
  userId = '',
}: {
  children: ReactNode;
  userId?: string;
}) {
  const setup = useResource(api.setup);
  const courses = useResource(api.courses);
  const [selected, setSelected] = useState(() => tabCourseId(userId));
  const channel = useRef<BroadcastChannel | null>(null);
  const { retry } = setup;
  useEffect(() => {
    if (!userId || typeof BroadcastChannel === 'undefined') return;
    const updates = new BroadcastChannel(`lt:enrollments:${userId}`);
    updates.onmessage = retry;
    channel.current = updates;
    return () => {
      channel.current = null;
      updates.close();
    };
  }, [userId, retry]);
  const enrollments = enrollmentsOf(setup.data).filter((item) =>
    courses.data?.some((course) => course.courseId === item.courseId),
  );
  const enrolledCourses = (courses.data ?? []).filter((course) =>
    enrollments.some((item) => item.courseId === course.courseId),
  );
  const active =
    enrollments.find((item) => item.courseId === selected) ??
    enrollments.find((item) => item.courseId === setup.data?.courseId) ??
    enrollments[0];
  // Pin the initial preference so a save in another tab cannot switch this one.
  if (active && active.courseId !== selected) setSelected(active.courseId);
  const selectCourse = useCallback((id: string) => setSelected(id), []);
  useEffect(() => {
    if (!selected) return;
    try {
      sessionStorage.setItem(`lt:course:${userId}`, selected);
    } catch {
      // The in-memory selection still works when browser storage is disabled.
    }
  }, [selected, userId]);
  async function saveEnrollment(pair: Schema<'SetupWrite'>) {
    await api.updateSetup(pair);
    selectCourse(pair.courseId);
    retry();
    channel.current?.postMessage('updated');
  }
  const refresh = () => {
    setup.retry();
    courses.retry();
  };
  return (
    <Context
      value={{
        setup: setup.data && {
          ...setup.data,
          courseId: active?.courseId ?? null,
          levelId: active?.levelId ?? null,
        },
        enrollments,
        enrolledCourses,
        selectCourse,
        saveEnrollment,
        courses: courses.data,
        course: enrolledCourses.find((c) => c.courseId === active?.courseId),
        loading: setup.loading || courses.loading,
        error: setup.error || courses.error,
        refresh,
      }}
    >
      {children}
    </Context>
  );
}
export function useLearning() {
  const value = useContext(Context);
  if (!value) throw new Error('LearningProvider missing');
  return value;
}

// A direct lesson or assessment link selects its own course in this tab only.
export function useCourseEnrollment(courseId?: string) {
  const { enrollments, selectCourse } = useLearning();
  const enrolled = enrollments.some((item) => item.courseId === courseId);
  useEffect(() => {
    if (courseId && enrolled) selectCourse(courseId);
  }, [courseId, enrolled, selectCourse]);
  return enrolled;
}
