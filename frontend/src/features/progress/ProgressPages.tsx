import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { api } from '../../shared/api/platform';
import { useLearning } from '../learning-setup/LearningProvider';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { EASE_OUT_QUINT, MotionProgress, ProgressRing } from '../../shared/ui/Motion';

export function ProgressPage() {
  const { setup, course, loading, error, refresh } = useLearning();
  const courseId = setup?.courseId;
  const resource = useResource(
    useCallback(
      (signal: AbortSignal) => (courseId ? api.progress(courseId, signal) : Promise.resolve(null)),
      [courseId],
    ),
  );
  if (loading || resource.loading) return <Loading />;
  if (error || resource.error)
    return (
      <ErrorState
        error={error || resource.error}
        retry={() => {
          refresh();
          resource.retry();
        }}
      />
    );
  return (
    <>
      <PageHeading title="Tiến độ học tập">
        Theo dõi mức độ hoàn thành của khóa {course?.name || 'hiện tại'}.
      </PageHeading>
      {!resource.data ? (
        <Empty title="Chưa có khóa học hiện tại.">
          <Link to="/setup">Chọn khóa học và trình độ →</Link>
        </Empty>
      ) : (
        <motion.section
          className="panel stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT_QUINT }}
        >
          <div className="between">
            <div>
              <h2>{course?.name}</h2>
              <p className="muted">
                {resource.data.completedLessons}/{resource.data.totalLessons} bài học hoàn thành
              </p>
            </div>
            {resource.data.progressPercent !== null && (
              <ProgressRing percent={resource.data.progressPercent} size={84} hideTextFromSR />
            )}
          </div>
          {resource.data.progressPercent !== null && (
            <MotionProgress
              value={resource.data.progressPercent}
              max={100}
              ariaLabel="Tiến độ khóa học"
            />
          )}
          <p className="muted">
            {resource.data.totalLessons === 0
              ? 'Chưa có bài học để tính tỷ lệ.'
              : 'Tỷ lệ được tính trên toàn bộ bài học trong khóa.'}
          </p>
          <small>
            Hoàn thành bài tập cuối bài để ghi nhận tiến độ. Làm lại không tính thêm lượt hoàn
            thành.
          </small>
          <small className="muted">
            Cập nhật: {new Date(resource.data.generatedAt).toLocaleString('vi-VN')} · Đồng bộ dần
          </small>
          <div className="inline-actions">
            <Link to="/history">Xem lịch sử học tập →</Link>
            <button className="button secondary" onClick={resource.retry}>
              Làm mới tiến độ
            </button>
          </div>
        </motion.section>
      )}
    </>
  );
}

export function HistoryPage() {
  const history = useResource(api.history);
  const { courses } = useLearning();
  const [courseId, setCourseId] = useState('');
  const [search, setSearch] = useState('');
  const levels = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        const ids = [...new Set(history.data?.map((row) => row.courseId))].filter((id) =>
          courses?.some((c) => c.courseId === id),
        );
        const groups = await Promise.all(ids.map((id) => api.levels(id, signal).catch(() => [])));
        return new Map(groups.flat().map((level) => [level.levelId, level.name]));
      },
      [history.data, courses],
    ),
  );
  if (history.loading) return <Loading />;
  if (history.error) return <ErrorState error={history.error} retry={history.retry} />;
  const items = history.data!.filter(
    (item) =>
      (!courseId || item.courseId === courseId) &&
      `${item.assessmentType} ${courses?.find((c) => c.courseId === item.courseId)?.name || 'Khóa học không còn hiển thị'}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeading title="Lịch sử học tập">
        Kết quả vẫn được giữ khi bạn đổi khóa học hoặc trình độ.
      </PageHeading>
      <button className="button secondary" onClick={history.retry}>
        Làm mới lịch sử
      </button>
      <div className="history-filters">
        <label>
          <span className="sr-only">Tìm lịch sử</span>
          <input
            placeholder="Tìm theo khóa học hoặc loại bài…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Lọc khóa học</span>
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Tất cả khóa học</option>
            {[...new Set(history.data!.map((h) => h.courseId))].map((id) => (
              <option value={id} key={id}>
                {courses?.find((c) => c.courseId === id)?.name || 'Khóa học không còn hiển thị'}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!items.length ? (
        <Empty
          title={
            courseId || search
              ? 'Không tìm thấy kết quả phù hợp.'
              : 'Chưa có lượt làm được ghi nhận.'
          }
        >
          {courseId || search ? (
            <button
              className="button secondary"
              onClick={() => {
                setCourseId('');
                setSearch('');
              }}
            >
              Xóa bộ lọc
            </button>
          ) : (
            <Link to="/courses">Xem khóa học →</Link>
          )}
        </Empty>
      ) : (
        <motion.div
          className="table-scroll"
          role="region"
          aria-label="Bảng lịch sử học tập"
          tabIndex={0}
          initial={{ opacity: 0.92, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT_QUINT }}
        >
          <table>
            <caption>Các lượt làm đã hoàn thành, bao gồm lượt làm lại</caption>
            <thead>
              <tr>
                <th scope="col">Khóa học</th>
                <th scope="col">Hoạt động</th>
                <th scope="col">Trình độ lúc làm bài</th>
                <th scope="col">Ngày</th>
                <th scope="col">Kết quả</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.historyId}>
                  <td>
                    {courses?.find((c) => c.courseId === item.courseId)?.name ||
                      'Khóa học không còn hiển thị'}
                  </td>
                  <td>{item.assessmentType}</td>
                  <td>
                    {levels.loading
                      ? 'Đang tải…'
                      : (levels.data?.get(item.levelIdAtStart) ?? 'Chưa có thông tin')}
                  </td>
                  <td>{new Date(item.completedAt).toLocaleString('vi-VN')}</td>
                  <td>
                    <Link to={`/results/${item.resultId}`}>
                      {item.earnedPoints}/{item.maxPoints} · {item.scorePercent}% →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      )}
      <p className="notice">
        Khóa và trình độ của kết quả được giữ theo thời điểm làm bài. Kết quả có thể cần thêm thời
        gian xuất hiện sau khi nộp.
      </p>
    </>
  );
}
