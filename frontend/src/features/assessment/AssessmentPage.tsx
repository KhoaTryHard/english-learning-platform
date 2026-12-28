import { useCallback, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookCheck,
  BookOpen,
  Clock,
  HelpCircle,
  Play,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useCourseEnrollment, useLearning } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import type { Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, MotionProgress, SPRING_PILL } from '../../shared/ui/Motion';
import { formatTime } from './answerQueue';
import { useOpenAttempts } from './ResumeAttemptPrompt';
import { assessmentTitle, assessmentDuration } from '../../shared/ui/learningTitles';

function typeMeta(type: string) {
  if (type === 'EXERCISE')
    return {
      tone: 'accent' as const,
      label: 'Bài tập',
      name: 'Bài tập cuối bài',
      icon: BookCheck,
    };
  if (type === 'QUIZ')
    return { tone: 'secondary' as const, label: 'Quiz', name: 'Kiểm tra nhanh', icon: Zap };
  return { tone: 'primary' as const, label: 'Test', name: 'Bài kiểm tra tổng hợp', icon: Award };
}

function OpenTestRow({
  attempt,
  seconds,
  assessment,
}: {
  attempt: Schema<'Attempt'>;
  seconds: number | null;
  assessment?: Schema<'Assessment'>;
}) {
  const { courses } = useLearning();
  const metadata = useResource(
    useCallback(
      (signal: AbortSignal) =>
        assessment ? Promise.resolve(assessment) : api.assessment(attempt.assessmentId, signal),
      [assessment, attempt.assessmentId],
    ),
  );
  const info = assessment ?? metadata.data;
  const title = info ? assessmentTitle(info.title) : 'Bài đang làm';
  const course = courses?.find((c) => c.courseId === attempt.courseId);
  const startedAt = new Date(attempt.startedAt);
  // An untimed attempt can stay open for days, so its time alone would be ambiguous.
  const started =
    seconds === null ? startedAt.toLocaleString('vi-VN') : startedAt.toLocaleTimeString('vi-VN');
  return (
    <article className="open-test-row">
      <div className="open-test-title">
        <h3>{title}</h3>
        <span className="muted">
          {course && `${course.name} · `}Bắt đầu lúc {started}
        </span>
      </div>
      <div className="open-test-progress">
        <span>
          Đã trả lời{' '}
          <strong>
            {attempt.answers.length}/{attempt.questions.length} câu
          </strong>
        </span>
        <MotionProgress
          value={attempt.answers.length}
          max={attempt.questions.length}
          ariaLabel={`Tiến độ ${title}`}
        />
      </div>
      {seconds === null ? (
        <span className="badge neutral">
          <Clock size={15} aria-hidden="true" />
          {assessmentDuration(null)}
        </span>
      ) : (
        <span className={`badge timer${seconds < 60 ? ' urgent' : ''}`} role="timer">
          <Clock size={15} aria-hidden="true" />
          Còn {formatTime(seconds)}
        </span>
      )}
      <Link
        className="button"
        to={`/attempts/${attempt.attemptId}`}
        aria-label={`Tiếp tục làm bài ${title}, bắt đầu lúc ${started}`}
      >
        Tiếp tục làm bài <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </article>
  );
}

const OPEN_TESTS_PREVIEW = 5;

function OpenTests({ assessments }: { assessments: Schema<'Assessment'>[] }) {
  const { data: attempts, error, retry } = useOpenAttempts();
  const [showAll, setShowAll] = useState(false);
  const byId = new Map(assessments.map((item) => [item.assessmentId, item]));
  const open = (attempts ?? []).map(({ attempt, seconds }) => ({
    attempt,
    seconds,
    assessment: byId.get(attempt.assessmentId),
  }));
  // Soonest deadline first; untimed attempts follow in the server's newest-first order.
  const timed = open
    .filter(({ seconds }) => seconds !== null)
    .sort((a, b) => a.seconds! - b.seconds!);
  const tests = [...timed, ...open.filter(({ seconds }) => seconds === null)];
  // Untimed attempts never expire and can pile up; running clocks are never hidden.
  const visible = showAll ? tests : tests.slice(0, Math.max(OPEN_TESTS_PREVIEW, timed.length));

  if (error)
    return (
      <div className="notice between" role="alert">
        Chưa tải được các bài đang làm dở.
        <button type="button" className="text-button" onClick={retry}>
          Thử lại
        </button>
      </div>
    );
  if (!tests.length) return null;
  return (
    <section className="panel open-tests" aria-labelledby="open-tests-title">
      <div className="inline-actions">
        <h2 id="open-tests-title">Bài đang làm dở</h2>
        <Badge tone="primary">{tests.length} lượt</Badge>
      </div>
      {visible.map((test) => (
        <OpenTestRow key={test.attempt.attemptId} {...test} />
      ))}
      {visible.length < tests.length && (
        <button type="button" className="text-link-action" onClick={() => setShowAll(true)}>
          Xem tất cả {tests.length} lượt
        </button>
      )}
    </section>
  );
}

const typeFilters = [
  ['ALL', 'Tất cả'],
  ['EXERCISE', 'Bài tập'],
  ['QUIZ', 'Quiz'],
  ['TEST', 'Test'],
] as const;
const typeOrder = { EXERCISE: 0, QUIZ: 1, TEST: 2 };
const titleOrder = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

function compareAssessments(a: Schema<'Assessment'>, b: Schema<'Assessment'>) {
  return (
    typeOrder[a.type] - typeOrder[b.type] ||
    titleOrder.compare(assessmentTitle(a.title), assessmentTitle(b.title))
  );
}

function CourseAssessments({
  course,
  items,
  preview,
  onShowAll,
}: {
  course: Schema<'Course'>;
  items: Schema<'Assessment'>[];
  preview: boolean;
  onShowAll: () => void;
}) {
  const { search } = useLocation();
  const visible = preview ? items.slice(0, 3) : items;
  const heading = `course-assessments-${course.courseId}`;
  return (
    <section className="assessment-course stack" aria-labelledby={heading}>
      <div className="assessment-course-header">
        <div className="section-title-with-icon">
          <span className="section-icon primary">
            <BookOpen size={18} aria-hidden="true" />
          </span>
          <h2 id={heading}>{course.name}</h2>
          <Badge tone="neutral">{items.length} bài</Badge>
        </div>
        {visible.length < items.length && (
          <button type="button" className="text-link-action" onClick={onShowAll}>
            Xem tất cả {items.length} bài <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="course-grid assessment-grid">
        {visible.map((a, index) => {
          const meta = typeMeta(a.type);
          const Icon = meta.icon;
          return (
            <motion.article
              className={`panel assessment-card assessment-card-${meta.tone} stack`}
              key={a.assessmentId}
              initial={{ opacity: 0.92, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.22,
                delay: Math.min(index, 8) * 0.035,
                ease: EASE_OUT_QUINT,
              }}
              whileHover={{ y: -2 }}
            >
              <div className="between">
                <Badge tone={meta.tone}>
                  <Icon size={13} aria-hidden="true" />
                  {meta.label}
                </Badge>
              </div>
              <h3>{assessmentTitle(a.title)}</h3>
              <div className="assessment-meta-row">
                <span>
                  <HelpCircle size={15} aria-hidden="true" />
                  {a.questionCount} câu hỏi
                </span>
                <span>
                  <Clock size={15} aria-hidden="true" />
                  {assessmentDuration(a.timeLimitSeconds)}
                </span>
              </div>
              <div className="assessment-card-footer">
                <Link className="button secondary" to={`/assessments/${a.assessmentId}${search}`}>
                  Xem bài
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

export function AssessmentsPage() {
  const { enrolledCourses, selectCourse, loading, error, refresh } = useLearning();
  const [params, setParams] = useSearchParams();
  const selected = enrolledCourses.find((course) => course.courseId === params.get('courseId'));
  const type = typeFilters.find(([key]) => key === params.get('type'))?.[0] ?? 'ALL';
  const singleId = enrolledCourses.length === 1 ? enrolledCourses[0].courseId : undefined;
  const hasCourses = enrolledCourses.length > 0;
  const list = useResource(
    useCallback(
      (signal: AbortSignal) =>
        hasCourses ? api.assessments(singleId, signal) : Promise.resolve([]),
      [hasCourses, singleId],
    ),
  );

  function filter(courseId: string, nextType: typeof type) {
    const query = new URLSearchParams();
    if (courseId) query.set('courseId', courseId);
    if (nextType !== 'ALL') query.set('type', nextType);
    setParams(query, { replace: true });
  }

  function chooseCourse(courseId: string) {
    if (courseId) selectCourse(courseId);
    filter(courseId, type);
  }

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={refresh} />;

  if (!hasCourses)
    return (
      <>
        <PageHeading title="Bài tập và kiểm tra" />
        <Empty title="Hãy chọn khóa học trước khi luyện tập.">
          <Link className="button" to="/courses">
            Chọn khóa học →
          </Link>
        </Empty>
      </>
    );

  const courses = selected ? [selected] : enrolledCourses;
  const allItems = list.data ?? [];
  const scoped = allItems.filter((item) =>
    courses.some((course) => course.courseId === item.courseId),
  );
  const groups = courses
    .map((course) => ({
      course,
      items: scoped
        .filter(
          (item) => item.courseId === course.courseId && (type === 'ALL' || item.type === type),
        )
        .sort(compareAssessments),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      <PageHeading title="Bài tập và kiểm tra" />

      <OpenTests assessments={allItems} />

      <div className="panel assessment-toolbar-learner">
        <label>
          Khóa học
          <select
            aria-label="Lọc theo khóa học"
            value={selected?.courseId ?? ''}
            onChange={(event) => chooseCourse(event.target.value)}
          >
            <option value="">Tất cả khóa đang học ({enrolledCourses.length})</option>
            {enrolledCourses.map((course) => (
              <option key={course.courseId} value={course.courseId}>
                {course.name}
              </option>
            ))}
          </select>
        </label>
        <div className="assessment-kind-filter">
          <span>Loại bài</span>
          <LayoutGroup id="assessment-type-filter">
            <div
              className="segmented-group assessment-filters"
              role="group"
              aria-label="Lọc theo loại bài"
            >
              {typeFilters.map(([key, label]) => {
                const active = type === key;
                const count =
                  key === 'ALL' ? scoped.length : scoped.filter((item) => item.type === key).length;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`segmented-tab${active ? ' active' : ''}`}
                    aria-pressed={active}
                    onClick={() => filter(selected?.courseId ?? '', key)}
                  >
                    {active && (
                      <motion.span
                        layoutId="assessment-type-pill"
                        className="segmented-tab-pill"
                        aria-hidden="true"
                        transition={SPRING_PILL}
                      />
                    )}
                    <span className="segmented-tab-label">
                      {label} ({list.loading || list.error ? '…' : count})
                    </span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      </div>

      {list.loading ? (
        <Loading />
      ) : list.error ? (
        <ErrorState error={list.error} retry={list.retry} />
      ) : !groups.length ? (
        <Empty title="Chưa có bài phù hợp với lựa chọn này.">
          {(selected || type !== 'ALL') && (
            <button className="button secondary" onClick={() => filter('', 'ALL')}>
              Xóa bộ lọc
            </button>
          )}
        </Empty>
      ) : (
        groups.map(({ course, items }) => (
          <CourseAssessments
            key={course.courseId}
            course={course}
            items={items}
            preview={groups.length > 1}
            onShowAll={() => {
              chooseCourse(course.courseId);
              window.scrollTo(0, 0);
            }}
          />
        ))
      )}
    </>
  );
}

export function AssessmentPage() {
  const { assessmentId = '' } = useParams();
  const listUrl = '/assessments' + useLocation().search;
  const { user } = useAuth();
  const { loading: setupLoading, error: setupError, refresh } = useLearning();
  const metadata = useResource(
    useCallback((signal: AbortSignal) => api.assessment(assessmentId, signal), [assessmentId]),
  );
  const attempts = useOpenAttempts();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const lock = useRef(false);
  const navigate = useNavigate();

  async function start() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    const storageKey = `lt:start:${user!.userId}:${assessmentId}`;
    try {
      let key = sessionStorage.getItem(storageKey);
      if (!key) {
        key = crypto.randomUUID();
        sessionStorage.setItem(storageKey, key);
      }
      const attempt = await api.startAttempt(assessmentId, key);
      sessionStorage.removeItem(storageKey);
      navigate(
        attempt.result ? `/results/${attempt.result.resultId}` : `/attempts/${attempt.attemptId}`,
      );
    } catch (e) {
      setError(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const enrolled = useCourseEnrollment(metadata.data?.courseId);
  if (metadata.loading) return <Loading />;
  if (metadata.error) return <ErrorState error={metadata.error} retry={metadata.retry} />;
  const assessment = metadata.data!;
  if (setupLoading) return <Loading />;
  if (setupError) return <ErrorState error={setupError} retry={refresh} />;

  if (!enrolled)
    return (
      <Empty title="Bạn chưa tham gia khóa học này.">
        <div className="inline-actions">
          <Link
            className="button"
            to={`/courses/${encodeURIComponent(assessment.courseId)}`}
          >
            Xem khóa học
          </Link>
          <Link className="button secondary" to="/courses">
            Về danh sách khóa học
          </Link>
        </div>
      </Empty>
    );

  const inProgress = attempts.data?.filter(({ attempt }) => attempt.assessmentId === assessmentId);
  const meta = typeMeta(assessment.type);
  const title = assessmentTitle(assessment.title);
  const Icon = meta.icon;

  return (
    <>
      <PageHeading
        title={title}
        breadcrumb={[{ label: 'Bài tập và kiểm tra', to: listUrl }, { label: title }]}
      />

      {attempts.loading ? (
        <Loading text="Đang tìm lượt làm chưa hoàn tất…" />
      ) : attempts.error ? (
        <ErrorState error={attempts.error} retry={attempts.retry} />
      ) : (
        !!inProgress?.length && (
          <section className="panel stack in-progress-panel">
            <div className="between">
              <h2>Tiếp tục lượt đang làm</h2>
              <Badge tone="warning">{inProgress.length} lượt đang mở</Badge>
            </div>
            <div className="stack">
              {inProgress.map(({ attempt: a }) => (
                <Link className="lesson-row" to={`/attempts/${a.attemptId}`} key={a.attemptId}>
                  <span className="lesson-number" aria-hidden="true">
                    <Clock size={18} />
                  </span>
                  <span className="lesson-row-copy">
                    <strong>Bắt đầu lúc {new Date(a.startedAt).toLocaleString('vi-VN')}</strong>
                    <small>Tiếp tục với đáp án đã lưu</small>
                  </span>
                  <strong className="purple">Tiếp tục lượt này →</strong>
                </Link>
              ))}
            </div>
          </section>
        )
      )}

      <motion.section
        className="panel assessment-brief stack"
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: EASE_OUT_QUINT }}
      >
        <div className="between">
          <Badge tone={meta.tone}>
            <Icon size={14} aria-hidden="true" />
            {assessment.type === 'EXERCISE' ? meta.name : meta.label}
          </Badge>
          <Badge tone={assessment.ready ? 'success' : 'warning'}>
            {assessment.ready ? 'Sẵn sàng làm bài' : 'Chưa sẵn sàng'}
          </Badge>
        </div>

        <div className="assessment-brief-stats">
          <div className="brief-stat">
            <span className="muted">Số câu</span>
            <strong>{assessment.questionCount}</strong>
          </div>
          <div className="brief-stat">
            <span className="muted">Thời gian làm bài</span>
            <strong>
              {assessmentDuration(
                assessment.type === 'EXERCISE' ? null : assessment.timeLimitSeconds,
              )}
            </strong>
          </div>
          <div className="brief-stat">
            <span className="muted">Số lượt làm</span>
            <strong>Không giới hạn</strong>
          </div>
        </div>

        <p className="notice">
          <ShieldCheck size={16} aria-hidden="true" />
          {assessment.type === 'EXERCISE'
            ? 'Nộp bài để hoàn thành bài học, không yêu cầu điểm tối thiểu.'
            : 'Đồng hồ vẫn chạy khi bạn rời trang. Mỗi lượt làm có kết quả riêng.'}
        </p>

        <FormError error={error} />

        <div className="inline-actions">
          <button
            type="button"
            className={inProgress?.length ? 'button secondary' : 'button'}
            disabled={busy || !assessment.ready}
            onClick={() => void start()}
          >
            <Play size={16} aria-hidden="true" />
            {busy ? 'Đang mở bài…' : 'Bắt đầu lượt làm mới →'}
          </button>
          <Link className="button secondary" to={listUrl}>
            Quay lại danh sách
          </Link>
        </div>
      </motion.section>
    </>
  );
}
