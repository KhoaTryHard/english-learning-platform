import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { useLearning } from '../learning-setup/LearningProvider';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { EASE_OUT_QUINT } from '../../shared/ui/Motion';
import { loadCourseTree } from './courseTree';
import book from '../../shared/assets/figma/courses-imgBookOpen.svg';
import arrow from '../../shared/assets/figma/courses-imgArrowRight.svg';
import info from '../../shared/assets/figma/courses-imgInfo.svg';
import play from '../../shared/assets/figma/course-imgPlay.svg';
import chevron from '../../shared/assets/figma/course-imgChevronRight.svg';

export function CoursesPage() {
  const { courses, setup, loading, error, refresh } = useLearning();
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={refresh} />;
  return (
    <>
      <div className="heading-actions">
        <PageHeading title="Khóa học của tôi">
          Chọn khóa học để mở lộ trình bài học. Chỉ khóa học đang chọn mới có thể vào học.
        </PageHeading>
        <Link className="button secondary" to="/setup">
          Đổi khóa học / trình độ
        </Link>
      </div>
      {!courses?.length ? (
        <Empty title="Chưa có khóa học khả dụng." />
      ) : (
        <div className="course-grid">
          {courses.map((course, index) => {
            const isCurrent = setup?.courseId === course.courseId;
            return (
              <motion.article
                key={course.courseId}
                className={`panel course-card${isCurrent ? ' current' : ''}`}
                initial={{ opacity: 0.92, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: Math.min(index, 8) * 0.035,
                  ease: EASE_OUT_QUINT,
                }}
                whileHover={{ y: -3 }}
              >
                <div className="course-card-heading">
                  <span className="icon-tile">
                    <img src={book} alt="" />
                  </span>
                  <h2>{course.name}</h2>
                  {isCurrent ? (
                    <span className="badge">Khóa hiện tại</span>
                  ) : (
                    <span className="badge neutral">Chưa chọn</span>
                  )}
                </div>
                <p className="muted">Từ vựng · Ngữ pháp · Nghe · Đọc · Bài tập</p>
                {isCurrent ? (
                  <Link className="button" to={`/courses/${course.courseId}`}>
                    Vào khóa học →
                  </Link>
                ) : (
                  <Link
                    className="button secondary"
                    to={`/setup?courseId=${encodeURIComponent(course.courseId)}`}
                  >
                    Chọn khóa học <img src={arrow} alt="" />
                  </Link>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
      <p className="notice">
        <img src={info} alt="" />
        Khi đổi khóa học hoặc trình độ, lịch sử học và từ đã lưu vẫn được giữ.
      </p>
    </>
  );
}

export function CoursePage() {
  const { courseId = '' } = useParams();
  const learning = useLearning();
  const selected = learning.setup?.courseId === courseId;
  const resource = useResource(
    useCallback(
      (signal: AbortSignal) =>
        selected ? loadCourseTree(courseId, signal) : Promise.resolve(null),
      [courseId, selected],
    ),
  );
  if (learning.loading) return <Loading />;
  if (learning.error) return <ErrorState error={learning.error} retry={learning.refresh} />;
  if (!selected)
    return (
      <Empty title="Hãy chọn khóa học này trước khi vào học.">
        <p className="muted">
          Bạn chỉ có thể học nội dung của khóa học đang chọn. Đổi khóa học không làm mất lịch sử học
          và từ vựng đã lưu.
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
  const first = data.modules.flatMap((m) => m.lessons)[0];
  return (
    <>
      <motion.section
        className="course-hero"
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT_QUINT }}
      >
        <span className="badge">KHÔNG GIAN HỌC</span>
        <h1>{data.course.name}</h1>
        <p>Học theo bài. Luyện tập sau mỗi chặng.</p>
        <div className="inline-actions">
          <span>{data.modules.length} chủ đề</span>
          <span>{data.modules.reduce((n, m) => n + m.lessons.length, 0)} bài học đang công bố</span>
        </div>
        {first && (
          <Link className="button" to={`/lessons/${first.lessonId}`}>
            Bắt đầu học <img src={play} alt="" />
          </Link>
        )}
      </motion.section>
      <h2>Nội dung khóa học</h2>
      {!data.modules.length ? (
        <Empty title="Khóa học chưa có module khả dụng." />
      ) : (
        data.modules.map((module, index) => (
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
            <h3>
              Chủ đề {module.orderNo} — {module.title}
            </h3>
            {!module.lessons.length ? (
              <p className="muted">Chưa có bài học khả dụng.</p>
            ) : (
              module.lessons.map((lesson) => (
                <Link
                  className="lesson-row"
                  to={`/lessons/${lesson.lessonId}`}
                  key={lesson.lessonId}
                >
                  <span className="lesson-number">{lesson.orderNo}</span>
                  <span className="lesson-row-copy">
                    <strong>{lesson.title}</strong>
                    <small>Từ vựng · Ngữ pháp · Nghe · Đọc · Bài tập</small>
                  </span>
                  <span className="badge neutral">Mở bài học</span>
                  <img src={chevron} alt="" />
                </Link>
              ))
            )}
          </motion.section>
        ))
      )}
      <p className="muted">
        Mở bài học chưa tính hoàn thành. Hoàn thành bài tập cuối bài để ghi nhận tiến độ.
      </p>
    </>
  );
}
