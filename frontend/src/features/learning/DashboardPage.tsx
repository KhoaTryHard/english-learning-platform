import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '../auth/AuthProvider';
import { useLearning } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { EASE_OUT_QUINT, MotionLink, MotionProgress, ProgressRing } from '../../shared/ui/Motion';
import { loadCourseTree } from './courseTree';

export function DashboardPage() {
  const { user } = useAuth();
  const { setup, course, loading, error, refresh } = useLearning();
  const dashboard = useResource(api.dashboard);
  const courseId = setup?.courseId;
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
        <PageHeading title={`Chào ${user?.fullName || 'bạn'}, mình bắt đầu nhé.`}>
          Một bài học rõ ràng, một bước tiến trong tiếng Anh.
        </PageHeading>
        <Empty title="Chọn khóa học đầu tiên của bạn.">
          <Link className="button" to="/setup">
            Chọn khóa học và trình độ →
          </Link>
        </Empty>
      </>
    );
  const firstModule = content.data?.modules.find((module) => module.lessons.length > 0);
  const first = firstModule?.lessons[0];
  const progress = dashboard.data?.progress;
  return (
    <>
      <PageHeading title={`Chào ${user?.fullName || 'bạn'}, tiếp tục học nhé!`}>
        {course ? `Bạn đang học khóa ${course.name}.` : 'Theo dõi quá trình học tập của bạn.'}
      </PageHeading>
      <div className="dashboard-feature-grid">
        <motion.section
          className="panel dashboard-feature"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0, ease: EASE_OUT_QUINT }}
        >
          <span className="badge">KHÓA HỌC HIỆN TẠI</span>
          <div className="between dashboard-course-heading">
            <div>
              <h2>{course?.name}</h2>
              {dashboard.loading ? (
                <Loading text="Đang tải tiến độ…" />
              ) : dashboard.error ? (
                <ErrorState error={dashboard.error} retry={dashboard.retry} />
              ) : (
                <p className="muted">
                  {progress
                    ? `${progress.completedLessons}/${progress.totalLessons} bài học đã hoàn thành`
                    : 'Chưa có dữ liệu tiến độ'}
                </p>
              )}
            </div>
            {progress?.progressPercent != null && (
              <ProgressRing percent={progress.progressPercent} size={80} hideTextFromSR />
            )}
          </div>
          {progress?.progressPercent != null && (
            <MotionProgress
              value={progress.progressPercent}
              max={100}
              ariaLabel="Tiến độ khóa học"
            />
          )}
          {progress && (
            <small className="muted">Tiến độ có thể cập nhật chậm sau khi nộp bài.</small>
          )}
          <Link className="button" to={`/courses/${setup.courseId}`}>
            Xem lộ trình →
          </Link>
        </motion.section>
        <motion.section
          className="panel dashboard-feature"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05, ease: EASE_OUT_QUINT }}
        >
          <span className="badge dashboard-lesson-badge">BÀI HỌC ĐẦU TIÊN</span>
          {content.loading ? (
            <Loading />
          ) : content.error ? (
            <ErrorState error={content.error} retry={content.retry} />
          ) : first ? (
            <>
              <p className="purple">{firstModule?.title}</p>
              <h2>{first.title}</h2>
              <Link className="button secondary" to={`/lessons/${first.lessonId}`}>
                Mở bài học →
              </Link>
            </>
          ) : (
            <>
              <p className="muted">Chưa có bài học khả dụng.</p>
              <Link to={`/courses/${setup.courseId}`}>Xem khóa học →</Link>
            </>
          )}
        </motion.section>
      </div>
      <motion.section
        className="panel dashboard-history"
        initial={{ opacity: 0.92, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.1, ease: EASE_OUT_QUINT }}
      >
        <div className="between">
          <h2>Hoạt động gần đây</h2>
          <Link to="/history">Xem lịch sử →</Link>
        </div>
        {dashboard.loading ? (
          <Loading text="Đang tải lịch sử…" />
        ) : dashboard.error ? (
          <p className="muted">Lịch sử chưa tải được.</p>
        ) : dashboard.data?.recentHistory.length ? (
          <div className="dashboard-history-list">
            {dashboard.data.recentHistory.slice(0, 3).map((item) => (
              <MotionLink
                key={item.submissionId}
                to={`/results/${item.resultId}`}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
              >
                <strong>
                  {item.assessmentType} · {item.scorePercent}%
                </strong>
                <small>{new Date(item.completedAt).toLocaleDateString('vi-VN')}</small>
              </MotionLink>
            ))}
          </div>
        ) : (
          <p className="muted">Chưa có hoạt động học được ghi nhận.</p>
        )}
      </motion.section>
      <button
        className="button secondary dashboard-refresh"
        onClick={() => {
          dashboard.retry();
          content.retry();
        }}
        disabled={dashboard.loading || content.loading}
      >
        Làm mới tổng quan
      </button>
    </>
  );
}
