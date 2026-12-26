import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookCheck,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  Clock,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useLearning } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, MotionLink, ProgressRing } from '../../shared/ui/Motion';
import { loadCourseTree } from './courseTree';
import { lessonDisplay } from '../../shared/ui/learningTitles';

function assessmentBadge(type: string) {
  if (type === 'EXERCISE') return { tone: 'accent' as const, label: 'Bài tập', icon: BookCheck };
  if (type === 'QUIZ') return { tone: 'secondary' as const, label: 'Quiz', icon: Zap };
  return { tone: 'primary' as const, label: 'Test', icon: Award };
}

export function DashboardPage() {
  const { user } = useAuth();
  const { setup, course, loading, error, refresh } = useLearning();
  const courseId = setup?.courseId;
  const dashboard = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        if (!courseId) return null;
        const [progress, history] = await Promise.all([
          api.progress(courseId, signal),
          api.history(signal),
        ]);
        return { progress, recentHistory: history.filter((entry) => entry.courseId === courseId) };
      },
      [courseId],
    ),
  );
  const content = useResource(
    useCallback(
      (signal: AbortSignal) =>
        courseId ? loadCourseTree(courseId, signal) : Promise.resolve(null),
      [courseId],
    ),
  );

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={refresh} />;

  if (!setup?.courseId)
    return (
      <>
        <PageHeading title={`Chào ${user?.fullName || 'bạn'}`} />
        <Empty title="Bạn chưa tham gia khóa học nào.">
          <Link className="button" to="/setup">
            Chọn khóa học và trình độ →
          </Link>
        </Empty>
      </>
    );

  const progress = dashboard.data?.progress;
  const recentHistory = dashboard.data?.recentHistory ?? [];
  const completed = new Set(
    recentHistory.filter((item) => item.assessmentType === 'EXERCISE').map((item) => item.lessonId),
  );
  const modules = content.data?.modules ?? [];
  const next = modules.find((module) =>
    module.lessons.some((lesson) => !completed.has(lesson.lessonId)),
  );
  const firstModule = next ?? modules.find((module) => module.lessons.length);
  const first =
    next?.lessons.find((lesson) => !completed.has(lesson.lessonId)) ?? firstModule?.lessons[0];
  const display = first && lessonDisplay(first);

  return (
    <>
      <PageHeading
        title={`Chào ${user?.fullName || 'bạn'}`}
        actions={
          <button
            type="button"
            className="button secondary dashboard-refresh"
            onClick={() => {
              dashboard.retry();
              content.retry();
            }}
            disabled={dashboard.loading || content.loading}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Làm mới
          </button>
        }
      />

      <div className="dashboard-feature-grid">
        <motion.section
          className="dashboard-hero-card"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0, ease: EASE_OUT_QUINT }}
        >
          <div className="dashboard-hero-top">
            <div className="stack dashboard-hero-copy">
              <h2>{course?.name}</h2>
              {dashboard.loading ? (
                <Loading text="Đang tải tiến độ…" />
              ) : dashboard.error ? (
                <ErrorState error={dashboard.error} retry={dashboard.retry} />
              ) : (
                <p className="hero-subtext">
                  {progress
                    ? `${progress.completedLessons}/${progress.totalLessons} bài học đã hoàn thành`
                    : 'Chưa có dữ liệu tiến độ'}
                </p>
              )}
            </div>
            {progress?.progressPercent != null && (
              <ProgressRing
                ariaLabel="Tiến độ khóa học"
                percent={progress.progressPercent}
                size={92}
                strokeWidth={8}
                tone="accent"
                inverted
              />
            )}
          </div>

          <div className="inline-actions dashboard-hero-actions">
            <Link className="button hero-primary-btn" to={`/courses/${setup.courseId}`}>
              Xem lộ trình →
            </Link>
          </div>
        </motion.section>

        <motion.section
          className="panel dashboard-feature dashboard-next-card"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05, ease: EASE_OUT_QUINT }}
        >
          <Badge tone="warning">{first && !next ? 'Ôn tập' : 'Bài học tiếp theo'}</Badge>
          {content.loading || dashboard.loading ? (
            <Loading />
          ) : content.error ? (
            <ErrorState error={content.error} retry={content.retry} />
          ) : first ? (
            <>
              <p className="next-module-label">
                {display?.skill ? `${display.skill} · Bài ${display.number}` : firstModule?.title}
              </p>
              <h2>{display?.title}</h2>
              <Link className="button" to={`/lessons/${first.lessonId}`}>
                {next ? 'Tiếp tục học' : 'Ôn lại bài'}
              </Link>
            </>
          ) : (
            <>
              <p className="muted">Khóa học chưa có bài học.</p>
              <Link className="button secondary" to={`/courses/${setup.courseId}`}>
                Xem khóa học →
              </Link>
            </>
          )}
        </motion.section>
      </div>

      <section className="quick-access-grid" aria-label="Truy cập nhanh">
        <MotionLink
          to={`/courses/${setup.courseId}`}
          className="panel quick-access-card"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
        >
          <span className="quick-icon primary" aria-hidden="true">
            <BookOpen size={20} />
          </span>
          <div className="quick-copy">
            <strong>Lộ trình khóa học</strong>
          </div>
          <ArrowRight size={16} className="quick-arrow" aria-hidden="true" />
        </MotionLink>

        <MotionLink
          to="/vocabulary"
          className="panel quick-access-card"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
        >
          <span className="quick-icon accent" aria-hidden="true">
            <BookMarked size={20} />
          </span>
          <div className="quick-copy">
            <strong>Từ vựng &amp; Flashcard</strong>
          </div>
          <ArrowRight size={16} className="quick-arrow" aria-hidden="true" />
        </MotionLink>

        <MotionLink
          to={`/assessments?courseId=${setup.courseId}`}
          className="panel quick-access-card"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
        >
          <span className="quick-icon secondary" aria-hidden="true">
            <ClipboardCheck size={20} />
          </span>
          <div className="quick-copy">
            <strong>Quiz &amp; Test</strong>
          </div>
          <ArrowRight size={16} className="quick-arrow" aria-hidden="true" />
        </MotionLink>
      </section>

      <motion.section
        className="panel dashboard-history"
        initial={{ opacity: 0.92, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.1, ease: EASE_OUT_QUINT }}
      >
        <div className="between">
          <div>
            <h2>Hoạt động gần đây</h2>
          </div>
          <Link className="text-link-action" to="/history">
            Xem lịch sử →
          </Link>
        </div>

        {dashboard.loading ? (
          <Loading text="Đang tải lịch sử…" />
        ) : dashboard.error ? (
          <p className="muted">Lịch sử chưa tải được.</p>
        ) : recentHistory.length ? (
          <div className="dashboard-history-list">
            {recentHistory.slice(0, 3).map((item) => {
              const meta = assessmentBadge(item.assessmentType);
              const Icon = meta.icon;
              return (
                <MotionLink
                  key={item.submissionId}
                  to={`/results/${item.resultId}`}
                  className="history-summary-card"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                >
                  <div className="between">
                    <Badge tone={meta.tone}>
                      <Icon size={13} aria-hidden="true" />
                      {meta.label}
                    </Badge>
                    <strong className="history-score-pill">{item.scorePercent}%</strong>
                  </div>
                  <div className="history-summary-meta">
                    <span className="muted">
                      <Clock size={13} aria-hidden="true" />{' '}
                      {new Date(item.completedAt).toLocaleDateString('vi-VN')}
                    </span>
                    <span className="purple">Xem kết quả →</span>
                  </div>
                </MotionLink>
              );
            })}
          </div>
        ) : (
          <div className="inline-empty">
            <p className="muted">Chưa có kết quả trong khóa này.</p>
          </div>
        )}
      </motion.section>
    </>
  );
}
