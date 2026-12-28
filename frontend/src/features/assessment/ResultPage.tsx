import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, BarChart3, RotateCcw } from 'lucide-react';
import { useCourseEnrollment } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, ProgressRing } from '../../shared/ui/Motion';

export function ResultPage() {
  const { resultId = '' } = useParams();
  const result = useResource(
    useCallback((signal: AbortSignal) => api.result(resultId, signal), [resultId]),
  );

  useCourseEnrollment(result.data?.courseId);
  if (result.loading) return <Loading />;
  if (result.error) return <ErrorState error={result.error} retry={result.retry} />;
  const data = result.data!;
  const timeout = data.status === 'TIMEOUT';
  const tone =
    timeout || data.scorePercent < 50 ? 'warning' : data.scorePercent >= 80 ? 'success' : 'primary';
  const assessmentLabel =
    data.assessmentType === 'EXERCISE'
      ? 'Bài tập'
      : data.assessmentType === 'QUIZ'
        ? 'Quiz'
        : 'Test';

  return (
    <>
      <PageHeading
        title={`Kết quả ${assessmentLabel === 'Bài tập' ? 'bài tập' : assessmentLabel}`}
        breadcrumb={[{ label: 'Bài tập và kiểm tra', to: '/assessments' }, { label: 'Kết quả' }]}
      >
        Hoàn thành {new Date(data.completedAt).toLocaleString('vi-VN')}
      </PageHeading>

      <motion.section
        className={`panel result-hero result-hero-${tone}`}
        initial={{ opacity: 0.9, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: EASE_OUT_QUINT }}
      >
        <div className="result-hero-copy stack">
          <div className="inline-actions">
            <Badge tone={timeout ? 'error' : 'success'}>
              {timeout ? 'ĐÃ HẾT GIỜ' : 'ĐÃ HOÀN THÀNH'}
            </Badge>
          </div>
          <h2>
            Điểm đạt được{' '}
            <strong className="score">
              {data.earnedPoints}/{data.maxPoints}
            </strong>
          </h2>
          {timeout ? (
            <p>Chấm theo đáp án đã lưu khi hết giờ.</p>
          ) : (
            data.assessmentType === 'EXERCISE' && (
              <p>Tiến độ học tập có thể mất ít phút để cập nhật.</p>
            )
          )}
          <div className="inline-actions result-actions">
            <Link className="button secondary" to={`/assessments/${data.assessmentId}`}>
              <RotateCcw size={16} aria-hidden="true" />
              Làm lại
            </Link>
            <Link
              className="button"
              to={data.lessonId ? `/lessons/${data.lessonId}` : `/courses/${data.courseId}`}
            >
              {data.lessonId ? 'Về bài học' : 'Về lộ trình'}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="result-hero-ring">
          <ProgressRing percent={data.scorePercent} size={124} strokeWidth={10} tone={tone} />
          <small className="muted">Tỷ lệ điểm</small>
        </div>
      </motion.section>

      <Link className="text-link-action result-progress-link" to="/progress">
        <BarChart3 size={16} aria-hidden="true" />
        Xem tiến độ học tập →
      </Link>
    </>
  );
}
