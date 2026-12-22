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
  RotateCcw,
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
import { assessmentTitle } from '../../shared/ui/learningTitles';

function typeMeta(type: string) {
  if (type === 'EXERCISE')
    return {
      tone: 'accent' as const,
      label: 'EXERCISE',
      name: 'Bài tập cuối bài',
      icon: BookCheck,
    };
  if (type === 'QUIZ')
    return { tone: 'secondary' as const, label: 'QUIZ', name: 'Kiểm tra nhanh', icon: Zap };
  return { tone: 'primary' as const, label: 'TEST', name: 'Bài kiểm tra tổng hợp', icon: Award };
}

function OpenTestRow({
  attempt,
  seconds,
  assessment,
}: {
  attempt: Schema<'Attempt'>;
  seconds: number;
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
  const title = info ? assessmentTitle(info.title) : 'Bài kiểm tra';
  const course = courses?.find((c) => c.courseId === attempt.courseId);
  const started = new Date(attempt.startedAt).toLocaleTimeString('vi-VN');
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
      <span className={`badge timer${seconds < 60 ? ' urgent' : ''}`} role="timer">
        <Clock size={15} aria-hidden="true" />
        Còn {formatTime(seconds)}
      </span>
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

function OpenTests({ assessments }: { assessments: Schema<'Assessment'>[] }) {
  const { data: attempts, error, retry } = useOpenAttempts();
  const byId = new Map(assessments.map((item) => [item.assessmentId, item]));
  const tests = (attempts ?? [])
    .flatMap(({ attempt, seconds }) => {
      const assessment = byId.get(attempt.assessmentId);
      return seconds === null || assessment?.type === 'EXERCISE'
        ? []
        : [{ attempt, seconds, assessment }];
    })
    .sort((a, b) => a.seconds - b.seconds);

  if (error)
    return (
      <div className="notice between" role="alert">
        Chưa tải được các bài kiểm tra đang làm.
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
      {tests.map((test) => (
        <OpenTestRow key={test.attempt.attemptId} {...test} />
      ))}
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
                  {a.type}
                </Badge>
                <span className="muted assessment-type-name">{meta.name}</span>
              </div>
              <h3>{assessmentTitle(a.title)}</h3>
              <div className="assessment-meta-row">
                <span>
                  <HelpCircle size={15} aria-hidden="true" />
                  {a.questionCount} câu hỏi
                </span>
                <span>
                  <Clock size={15} aria-hidden="true" />
                  {a.timeLimitSeconds === null
                    ? 'Không giới hạn'
                    : `${Math.ceil(a.timeLimitSeconds / 60)} phút`}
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
        <PageHeading eyebrow="ĐÁNH GIÁ NĂNG LỰC" title="Luyện tập Quiz / Test" />
        <Empty title="Hãy chọn khóa học trước khi luyện tập.">
          <Link className="button" to="/setup">
            Chọn khóa học và trình độ →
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
      <PageHeading eyebrow="LUYỆN TẬP & KIỂM TRA" title="Luyện tập Quiz / Test">
        Chọn khóa học và loại bài để luyện tập. Bạn có thể làm lại không giới hạn.
      </PageHeading>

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
      <Empty title="Hãy chọn khóa học chứa bài này trước khi bắt đầu.">
        <div className="inline-actions">
          <Link
            className="button"
            to={`/setup?courseId=${encodeURIComponent(assessment.courseId)}`}
          >
            Chọn khóa học này →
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
        eyebrow={assessment.type}
        title={title}
        breadcrumb={[{ label: 'Luyện tập', to: listUrl }, { label: title }]}
      >
        Hai dạng câu hỏi: Một đáp án và Đúng / Sai.
      </PageHeading>

      <motion.section
        className="panel assessment-brief stack"
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: EASE_OUT_QUINT }}
      >
        <div className="between">
          <Badge tone={meta.tone}>
            <Icon size={14} aria-hidden="true" />
            {meta.name}
          </Badge>
          <Badge tone={assessment.ready ? 'success' : 'warning'}>
            {assessment.ready ? 'Sẵn sàng làm bài' : 'Chưa sẵn sàng'}
          </Badge>
        </div>

        <div className="assessment-brief-stats">
          <div className="brief-stat">
            <span className="muted">Số lượng câu hỏi</span>
            <strong>{assessment.questionCount} câu hỏi</strong>
          </div>
          <div className="brief-stat">
            <span className="muted">Thời gian làm bài</span>
            <strong>
              {assessment.type === 'EXERCISE' || assessment.timeLimitSeconds === null
                ? 'Không giới hạn'
                : `${Math.ceil(assessment.timeLimitSeconds / 60)} phút`}
            </strong>
          </div>
          <div className="brief-stat">
            <span className="muted">Số lượt làm</span>
            <strong>Không giới hạn</strong>
          </div>
        </div>

        <div className="assessment-rules stack">
          <h3>Quy định bài làm</h3>
          <ul>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>
                {assessment.type === 'EXERCISE'
                  ? 'Bài tập cuối bài không có đồng hồ. Hoàn thành bài tập để ghi nhận hoàn thành bài học, không yêu cầu ngưỡng điểm.'
                  : `Thời gian làm bài: ${Math.ceil((assessment.timeLimitSeconds || 0) / 60)} phút. Bạn có thể rời trang rồi quay lại, thời gian vẫn tiếp tục được tính.`}
              </span>
            </li>
            <li>
              <RotateCcw size={16} aria-hidden="true" />
              <span>Bạn có thể làm lại không giới hạn. Mỗi lần làm mới có kết quả riêng.</span>
            </li>
          </ul>
        </div>

        <FormError error={error} />

        <div className="inline-actions">
          <button
            type="button"
            className="button"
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
                    <small>Các đáp án bạn đã chọn vẫn được giữ lại</small>
                  </span>
                  <strong className="purple">Tiếp tục lượt này →</strong>
                </Link>
              ))}
            </div>
          </section>
        )
      )}
    </>
  );
}
