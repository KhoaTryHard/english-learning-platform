import { writeFailure } from '../../shared/ui/messages';
import { useToast } from '../../shared/ui/Primitives';
import { useCallback, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  Layers,
  Play,
} from 'lucide-react';
import type { Schema } from '../../shared/api/client';
import { useCourseEnrollment, useLearning } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { CourseCoverArt } from '../../shared/ui/Illustrations';
import { EASE_OUT_QUINT, MotionProgress, ProgressRing } from '../../shared/ui/Motion';
import { loadCourseTree } from './courseTree';
import { lessonDisplay, moduleTitle } from '../../shared/ui/learningTitles';

function EnrollButton({ courseId, name }: { courseId: string; name?: string }) {
  const toast = useToast();
  const { saveEnrollment } = useLearning();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  async function enroll() {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await saveEnrollment({ courseId });
      toast.push(
        name
          ? 'Đã đăng ký khóa học “' + name + '”.'
          : 'Đã đăng ký khóa học. Bạn có thể bắt đầu học ngay.',
        'success',
      );
      navigate(`/courses/${courseId}`);
    } catch (cause) {
      setError(writeFailure(cause, 'việc đăng ký khóa học'));
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="button" disabled={busy} onClick={enroll}>
        {busy ? 'Đang đăng ký…' : 'Đăng ký học'} <ArrowRight size={16} aria-hidden="true" />
      </button>
      <FormError error={error} />
    </>
  );
}

function CourseCard({ course, index }: { course: Schema<'Course'>; index: number }) {
  const { enrollments, setup } = useLearning();
  const { courseId, name } = course;
  const enrollment = enrollments.find((item) => item.courseId === courseId);
  const joined = !!enrollment;
  const current = setup?.courseId === courseId;
  const progress = useResource(
    useCallback(
      (signal: AbortSignal) => (joined ? api.progress(courseId, signal) : Promise.resolve(null)),
      [courseId, joined],
    ),
  );
  return (
    <motion.article
      className={`panel course-card${current ? ' current' : ''}`}
      initial={{ opacity: 0.92, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(index, 8) * 0.035, ease: EASE_OUT_QUINT }}
      whileHover={{ y: -3 }}
    >
      <CourseCoverArt index={index} label={current ? 'Đang xem' : undefined} />
      <div className="course-card-body">
        <div className="course-card-heading">
          <h3>{name}</h3>
        </div>
        {joined && (
          <div className="course-card-progress">
            {progress.loading ? (
              <small>Đang tải tiến độ…</small>
            ) : progress.error ? (
              <button className="text-link-action" onClick={progress.retry}>
                Tải lại tiến độ
              </button>
            ) : progress.data?.progressPercent != null ? (
              <>
                <div className="between">
                  <small className="muted">
                    {progress.data.completedLessons}/{progress.data.totalLessons} bài hoàn thành
                  </small>
                  <strong className="purple">{progress.data.progressPercent}%</strong>
                </div>
                <MotionProgress
                  value={progress.data.progressPercent}
                  max={100}
                  ariaLabel={`Tiến độ ${name}`}
                />
              </>
            ) : (
              <small className="muted">Chưa có bài học.</small>
            )}
          </div>
        )}
        <div className="course-card-footer inline-actions">
          {joined ? (
            <Link className="button" to={`/courses/${courseId}`}>
              Tiếp tục học <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <EnrollButton courseId={courseId} name={name} />
          )}
        </div>
      </div>
    </motion.article>
  );
}

export function CoursesPage() {
  const { courses = [], enrolledCourses, loading, error, refresh } = useLearning();
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={refresh} />;
  const other = courses.filter((course) => !enrolledCourses.includes(course));
  return (
    <>
      <PageHeading title="Khóa học của tôi" />
      {!courses.length && <Empty title="Chưa có khóa học nào." />}
      {[enrolledCourses, other].map(
        (group, index) =>
          group.length > 0 && (
            <section key={index} className="stack course-section">
              <h2>
                {index === 0 ? 'Đang học' : 'Khóa học có thể tham gia'} ({group.length})
              </h2>
              <div className="course-grid">
                {group.map((course) => (
                  <CourseCard
                    key={course.courseId}
                    course={course}
                    index={courses.indexOf(course)}
                  />
                ))}
              </div>
            </section>
          ),
      )}
    </>
  );
}

export function CoursePage() {
  const { courseId = '' } = useParams();
  const learning = useLearning();
  const selected = useCourseEnrollment(courseId);
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});

  const resource = useResource(
    useCallback(
      (signal: AbortSignal) =>
        selected ? loadCourseTree(courseId, signal) : Promise.resolve(null),
      [courseId, selected],
    ),
  );

  const progress = useResource(
    useCallback(
      (signal: AbortSignal) =>
        selected ? api.progress(courseId, signal).catch(() => null) : Promise.resolve(null),
      [courseId, selected],
    ),
  );

  const history = useResource(
    useCallback(
      (signal: AbortSignal) =>
        selected ? api.history(signal).catch(() => []) : Promise.resolve([]),
      [selected],
    ),
  );

  if (learning.loading) return <Loading />;
  if (learning.error) return <ErrorState error={learning.error} retry={learning.refresh} />;

  if (!selected)
    return (
      <Empty title="Bạn chưa tham gia khóa học này.">
        <div className="inline-actions">
          <EnrollButton courseId={courseId} />
          <Link className="button secondary" to="/courses">
            Về danh sách khóa học
          </Link>
        </div>
      </Empty>
    );

  if (resource.loading) return <Loading />;
  if (resource.error) return <ErrorState error={resource.error} retry={resource.retry} />;

  const data = resource.data!;
  const allLessons = data.modules.flatMap((m) => m.lessons);
  const completedLessonIds = new Set(
    (history.data ?? [])
      .filter((h) => h.courseId === courseId && h.assessmentType === 'EXERCISE' && h.lessonId)
      .map((h) => h.lessonId as string),
  );
  const unfinished = allLessons.find((l) => !completedLessonIds.has(l.lessonId));
  const nextLesson = unfinished ?? allLessons[0];
  const progressData = progress.data;

  function toggleModule(moduleId: string) {
    setCollapsedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  }

  return (
    <>
      <motion.section
        className="course-hero learning-course-hero"
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT_QUINT }}
      >
        <div className="course-hero-main">
          <div className="stack course-hero-copy">
            <h1>{data.course.name}</h1>

            <div className="course-hero-meta">
              <span>
                <Layers size={15} aria-hidden="true" />
                {data.modules.length} chủ đề
              </span>
              <span>
                <BookOpen size={15} aria-hidden="true" />
                {allLessons.length} bài học
              </span>
              {progressData && (
                <span>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  {progressData.completedLessons}/{progressData.totalLessons} đã hoàn thành
                </span>
              )}
            </div>
            {nextLesson && (
              <div className="inline-actions">
                <Link className="button hero-primary-btn" to={`/lessons/${nextLesson.lessonId}`}>
                  <Play size={16} aria-hidden="true" />
                  {!unfinished
                    ? 'Ôn lại bài'
                    : completedLessonIds.size
                      ? 'Tiếp tục học'
                      : 'Bắt đầu học'}
                </Link>
                <Link
                  className="button hero-secondary-btn"
                  to={`/assessments?courseId=${courseId}`}
                >
                  Luyện Quiz / Test
                </Link>
              </div>
            )}
          </div>
          {progressData?.progressPercent != null && (
            <ProgressRing
              ariaLabel="Tiến độ khóa học"
              percent={progressData.progressPercent}
              size={96}
              strokeWidth={8}
              tone="accent"
              inverted
            />
          )}
        </div>
      </motion.section>

      <h2>Lộ trình bài học</h2>

      {!data.modules.length ? (
        <Empty title="Khóa học chưa có chủ đề." />
      ) : (
        <div className="learning-path-list stack">
          {data.modules.map((module, index) => {
            const isCollapsed = !!collapsedModules[module.moduleId];
            const doneInModule = module.lessons.filter((l) =>
              completedLessonIds.has(l.lessonId),
            ).length;
            return (
              <motion.section
                className="panel module-panel"
                key={module.moduleId}
                initial={{ opacity: 0.92, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: Math.min(index, 8) * 0.04,
                  ease: EASE_OUT_QUINT,
                }}
              >
                <button
                  type="button"
                  className="module-accordion-trigger"
                  aria-expanded={!isCollapsed}
                  onClick={() => toggleModule(module.moduleId)}
                >
                  <div className="module-accordion-title">
                    <span className="module-index-badge">Chủ đề {module.orderNo}</span>
                    <h3>{moduleTitle(module)}</h3>
                  </div>
                  <div className="module-accordion-meta">
                    <span className="muted">
                      {doneInModule > 0
                        ? `${doneInModule}/${module.lessons.length} bài hoàn thành`
                        : `${module.lessons.length} bài học`}
                    </span>
                    {isCollapsed ? (
                      <ChevronRight size={18} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={18} aria-hidden="true" />
                    )}
                  </div>
                </button>

                {!isCollapsed &&
                  (!module.lessons.length ? (
                    <p className="muted module-empty-note">Chủ đề này chưa có bài học.</p>
                  ) : (
                    <div className="module-lessons-path">
                      {module.lessons.map((lesson) => {
                        const completed = completedLessonIds.has(lesson.lessonId);
                        const display = lessonDisplay(lesson);
                        return (
                          <Link
                            className={`lesson-row ${completed ? 'completed' : ''}`}
                            to={`/lessons/${lesson.lessonId}`}
                            key={lesson.lessonId}
                          >
                            <span
                              className={`lesson-number ${completed ? 'completed' : ''}`}
                              aria-hidden="true"
                            >
                              {completed ? (
                                <CheckCircle2 size={18} />
                              ) : display.skill ? (
                                <BookOpen size={18} />
                              ) : (
                                display.number
                              )}
                            </span>
                            <span className="lesson-row-copy">
                              <strong>
                                {display.skill && `Bài ${display.number} · `}
                                {display.title}
                              </strong>
                            </span>
                            <Badge tone={completed ? 'success' : 'neutral'}>
                              {completed ? 'Đã hoàn thành' : 'Mở bài học'}
                            </Badge>
                            <ChevronRight
                              size={18}
                              className="lesson-row-arrow"
                              aria-hidden="true"
                            />
                          </Link>
                        );
                      })}
                    </div>
                  ))}
              </motion.section>
            );
          })}
        </div>
      )}

      <p className="notice">
        <Info size={18} aria-hidden="true" />
        <span>Nộp bài tập cuối bài để hoàn thành bài học.</span>
      </p>
    </>
  );
}
