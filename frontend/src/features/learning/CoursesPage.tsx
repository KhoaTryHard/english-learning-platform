import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { CourseCoverArt } from '../../shared/ui/Illustrations';
import { EASE_OUT_QUINT, MotionProgress, ProgressRing } from '../../shared/ui/Motion';
import { loadCourseTree } from './courseTree';
import { lessonDisplay, moduleTitle } from '../../shared/ui/learningTitles';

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
  const levels = useResource(
    useCallback(
      (signal: AbortSignal) => (joined ? api.levels(courseId, signal) : Promise.resolve([])),
      [courseId, joined],
    ),
  );
  const level = levels.data?.find((item) => item.levelId === enrollment?.levelId);
  const setupUrl = `/setup?courseId=${encodeURIComponent(courseId)}`;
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
          {level && <Badge tone="primary">{level.name}</Badge>}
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
            <>
              <Link className="button" to={`/courses/${courseId}`}>
                Vào khóa học <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="text-link-action" to={setupUrl}>
                Đổi trình độ
              </Link>
            </>
          ) : (
            <Link className="button secondary" to={setupUrl}>
              Tham gia khóa học <ArrowRight size={16} aria-hidden="true" />
            </Link>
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
      <PageHeading eyebrow="DANH MỤC KHÓA HỌC" title="Khóa học của tôi">
        Học nhiều khóa song song, mỗi khóa có trình độ và tiến độ riêng.
      </PageHeading>
      {!courses.length && <Empty title="Chưa có khóa học khả dụng." />}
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
      <Empty title="Hãy chọn khóa học này trước khi vào học.">
        <p className="muted">
          Chọn trình độ để tham gia khóa học này. Các khóa bạn đang học vẫn được giữ nguyên.
        </p>
        <div className="inline-actions">
          <Link className="button" to={`/setup?courseId=${encodeURIComponent(courseId)}`}>
            Chọn khóa học này →
          </Link>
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
  const nextLesson = allLessons.find((l) => !completedLessonIds.has(l.lessonId)) || allLessons[0];
  const progressData = progress.data;

  function toggleModule(moduleId: string) {
    setCollapsedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  }

  return (
    <>
      <motion.section
        className="course-hero"
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT_QUINT }}
      >
        <div className="course-hero-main">
          <div className="stack course-hero-copy">
            <span className="hero-eyebrow-pill">KHÔNG GIAN HỌC</span>
            <h1>{data.course.name}</h1>
            <p className="hero-subtext">Học theo bài. Luyện tập và kiểm chứng sau mỗi chặng.</p>
            <div className="course-hero-meta">
              <span>
                <Layers size={15} aria-hidden="true" />
                {data.modules.length} chủ đề
              </span>
              <span>
                <BookOpen size={15} aria-hidden="true" />
                {allLessons.length} bài học đang công bố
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
                  Bắt đầu học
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
              percent={progressData.progressPercent}
              size={96}
              strokeWidth={8}
              tone="accent"
              inverted
            />
          )}
        </div>
      </motion.section>

      <div className="section-header-row">
        <div>
          <h2>Lộ trình bài học</h2>
          <p className="muted">Mở từng chủ đề để chọn bài học bạn muốn bắt đầu hoặc ôn lại.</p>
        </div>
      </div>

      {!data.modules.length ? (
        <Empty title="Khóa học chưa có chủ đề khả dụng." />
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
                    <p className="muted module-empty-note">Chưa có bài học khả dụng.</p>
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
        <span>
          Mở bài học chưa tính hoàn thành. Hoàn thành bài tập cuối bài để ghi nhận tiến độ.
        </span>
      </p>
    </>
  );
}
