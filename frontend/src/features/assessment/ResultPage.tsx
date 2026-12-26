import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useCourseEnrollment } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, ProgressRing } from '../../shared/ui/Motion';

function feedbackCopy(scorePercent: number, status: string) {
  if (status === 'TIMEOUT') {
    return {
      headline: 'Thời gian làm bài đã hết.',
      body: 'Bài làm đã được chấm dựa trên những câu bạn đã trả lời. Bạn có thể luyện lại bất cứ lúc nào.',
      tone: 'warning' as const,
    };
  }
  if (scorePercent >= 80) {
    return {
      headline: 'Xuất sắc! Bạn nắm bài rất vững.',
      body: 'Bạn đã làm rất tốt. Hãy tiếp tục với bài học tiếp theo nhé.',
      tone: 'success' as const,
    };
  }
  if (scorePercent >= 50) {
    return {
      headline: 'Tốt lắm! Bạn đang tiến bộ đều đặn.',
      body: 'Bạn đã nắm được phần lớn nội dung. Hãy xem lại những câu còn phân vân nhé.',
      tone: 'primary' as const,
    };
  }
  return {
    headline: 'Thêm một bước luyện tập đáng quý.',
    body: 'Mỗi lần luyện tập đều giúp bạn tiến bộ hơn. Hãy thử lại khi sẵn sàng nhé.',
    tone: 'warning' as const,
  };
}

export function ResultPage() {
  const { resultId = '' } = useParams();
  const result = useResource(
    useCallback((signal: AbortSignal) => api.result(resultId, signal), [resultId]),
  );

  useCourseEnrollment(result.data?.courseId);
  if (result.loading) return <Loading />;
  if (result.error) return <ErrorState error={result.error} retry={result.retry} />;
  const data = result.data!;
  const feedback = feedbackCopy(data.scorePercent, data.status);
  const assessmentLabel =
    data.assessmentType === 'EXERCISE'
      ? 'Bài tập'
      : data.assessmentType === 'QUIZ'
        ? 'Quiz'
        : 'Test';

  return (
    <>
      <PageHeading
        eyebrow="KẾT QUẢ BÀI LÀM"
        title={`Kết quả ${assessmentLabel.toLowerCase()}`}
        breadcrumb={[{ label: 'Luyện tập', to: '/assessments' }, { label: 'Kết quả' }]}
      >
        Hoàn thành {new Date(data.completedAt).toLocaleString('vi-VN')}
      </PageHeading>

      <motion.section
        className={`panel result-hero result-hero-${feedback.tone}`}
        initial={{ opacity: 0.9, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: EASE_OUT_QUINT }}
      >
        <div className="result-hero-copy stack">
          <div className="inline-actions">
            <Badge tone={data.status === 'TIMEOUT' ? 'error' : 'success'}>
              {data.status === 'TIMEOUT' ? 'ĐÃ HẾT GIỜ' : 'ĐÃ HOÀN THÀNH'}
            </Badge>
            <Badge tone="neutral">{assessmentLabel}</Badge>
          </div>
          <h2>
            <Sparkles size={20} aria-hidden="true" className="result-sparkle" />
            {feedback.headline}
          </h2>
          <p className="muted">{feedback.body}</p>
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
          <ProgressRing
            percent={data.scorePercent}
            size={124}
            strokeWidth={10}
            tone={feedback.tone}
          />
          <small className="muted">Tỷ lệ đúng</small>
        </div>
      </motion.section>

      <div className="result-grid">
        <motion.section
          className="panel result-metric-card stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.04, ease: EASE_OUT_QUINT }}
        >
          <span className="kpi-icon primary" aria-hidden="true">
            <Award size={18} />
          </span>
          <strong className="score">
            {data.earnedPoints}/{data.maxPoints}
          </strong>
          <p className="muted">Số câu trả lời đúng</p>
        </motion.section>

        <motion.section
          className="panel result-metric-card stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.08, ease: EASE_OUT_QUINT }}
        >
          <span className="kpi-icon success" aria-hidden="true">
            <CheckCircle2 size={18} />
          </span>
          <strong className="score">{data.scorePercent}%</strong>
          <p className="muted">Tỷ lệ trả lời đúng</p>
        </motion.section>

        <motion.section
          className="panel result-metric-card stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.12, ease: EASE_OUT_QUINT }}
        >
          <span className="kpi-icon secondary" aria-hidden="true">
            <Clock size={18} />
          </span>
          <strong>Ngày làm bài</strong>
          <p className="muted">{new Date(data.completedAt).toLocaleDateString('vi-VN')}</p>
        </motion.section>
      </div>

      <section className="panel stack">
        <h2>
          {data.assessmentType === 'EXERCISE'
            ? 'Bài tập đã được ghi nhận.'
            : 'Thêm một bước luyện tập.'}
        </h2>
        <p className="muted">
          {data.assessmentType === 'EXERCISE'
            ? 'Bài học này đã được ghi nhận hoàn thành. Bạn có thể xem lại hoặc chuyển sang bài tiếp theo.'
            : 'Kết quả đã được lưu. Bạn có thể luyện lại hoặc tiếp tục với bài học tiếp theo.'}
        </p>
        <Link className="text-link-action" to="/progress">
          <BarChart3 size={16} aria-hidden="true" />
          Xem tiến độ học tập →
        </Link>
      </section>
    </>
  );
}
