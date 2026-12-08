import { useCallback, useState } from 'react';
import { allPages, request, type Schema } from '../../shared/api/client';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { MotionProgress, StaggerItem } from '../../shared/ui/Motion';

export function StatisticsPage() {
  const [courseId, setCourseId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [filter, setFilter] = useState({ courseId: '', levelId: '' });
  const courses = useResource(
    useCallback((signal: AbortSignal) => allPages<Schema<'Course'>>('/admin/courses', signal), []),
  );
  const levels = useResource(
    useCallback(
      (signal: AbortSignal) => (courseId ? api.levels(courseId, signal) : Promise.resolve([])),
      [courseId],
    ),
  );
  const resource = useResource(
    useCallback(
      (signal: AbortSignal) => {
        const query = new URLSearchParams();
        if (filter.courseId) query.set('courseId', filter.courseId);
        if (filter.levelId) query.set('levelId', filter.levelId);
        return request<Schema<'Statistics'>>(`/admin/statistics${query.size ? `?${query}` : ''}`, {
          signal,
        });
      },
      [filter],
    ),
  );
  const percent = (value: number | null) => (value === null ? 'Chưa đủ dữ liệu' : `${value}%`);
  return (
    <>
      <PageHeading title="Thống kê">
        Sáu nhóm chỉ số học tập. Dữ liệu có thể cần thời gian đồng bộ.
      </PageHeading>
      <form
        className="panel stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (
            levelId &&
            !levels.data?.some((level) => level.levelId === levelId && level.courseId === courseId)
          )
            return;
          setFilter({ courseId, levelId });
        }}
      >
        <div className="admin-form-grid statistics-filter-grid">
          <label>
            Khóa học{' '}
            <select
              disabled={courses.loading || !!courses.error}
              value={courseId}
              onChange={(event) => {
                setCourseId(event.target.value);
                setLevelId('');
              }}
            >
              <option value="">Tất cả khóa học</option>
              {courses.data?.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Trình độ (tùy chọn){' '}
            <select
              disabled={!courseId || levels.loading || !!levels.error}
              value={levelId}
              onChange={(event) => setLevelId(event.target.value)}
              aria-describedby="statistics-level-help"
            >
              <option value="">Tất cả trình độ</option>
              {levels.data?.map((level) => (
                <option key={level.levelId} value={level.levelId}>
                  {level.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <small id="statistics-level-help">
          {!courseId
            ? 'Chọn khóa học trước để lọc theo trình độ.'
            : levels.loading
              ? 'Đang tải trình độ…'
              : levels.data?.length === 0
                ? 'Khóa học chưa có trình độ khả dụng. Bạn vẫn có thể xem toàn khóa.'
                : 'Chọn trình độ thuộc khóa học hoặc xem tất cả trình độ.'}
        </small>
        {!!levels.error && <ErrorState error={levels.error} retry={levels.retry} />}
        <div className="inline-actions">
          <button className="button" type="submit">
            Áp dụng bộ lọc
          </button>
          <button
            className="button secondary"
            type="button"
            disabled={resource.loading}
            onClick={resource.retry}
          >
            Làm mới thống kê
          </button>
        </div>
      </form>
      {courses.error ? <ErrorState error={courses.error} retry={courses.retry} /> : null}
      {resource.loading ? (
        <Loading />
      ) : resource.error ? (
        <ErrorState error={resource.error} retry={resource.retry} />
      ) : (
        resource.data && (
          <>
            <StaggerItem index={0}>
              <section className="panel stack" aria-label="Thống kê toàn hệ thống">
                <p>
                  Tổng người học toàn hệ thống: <strong>{resource.data.totalLearners}</strong>
                </p>
                <p className="muted">
                  Cập nhật:{' '}
                  <time dateTime={resource.data.generatedAt}>
                    {new Date(resource.data.generatedAt).toLocaleString('vi-VN')}
                  </time>{' '}
                  ·{' '}
                  {resource.data.syncState === 'EVENTUAL' ? 'Đồng bộ dần' : resource.data.syncState}
                </p>
              </section>
            </StaggerItem>
            {resource.data.courses.length === 0 ? (
              <Empty title="Chưa có thống kê phù hợp." />
            ) : (
              resource.data.courses.map((row, index) => {
                const courseName =
                  courses.data?.find((c) => c.courseId === row.courseId)?.name ||
                  `Khóa học ${row.courseId}`;
                return (
                  <StaggerItem key={`${row.courseId}-${row.levelId}`} index={index + 1}>
                    <section className="panel stack">
                      <h2>{courseName}</h2>
                      <div className="stats-metrics">
                        <p>Trình độ: {row.levelId || 'Tất cả'}</p>
                        <p>Người học hiện tại: {row.currentLearnerCount}</p>
                        <p>Tiến độ trung bình: {percent(row.averageProgressPercent)}</p>
                        <p>Lượt hoàn thành bài học lần đầu: {row.completedLessonCount}</p>
                        <p>
                          Lượt làm Exercise: {row.attemptCounts.EXERCISE} · Quiz:{' '}
                          {row.attemptCounts.QUIZ} · Test: {row.attemptCounts.TEST}
                        </p>
                        <p>Điểm Quiz/Test trung bình: {percent(row.averageQuizTestScorePercent)}</p>
                      </div>
                      {row.averageProgressPercent !== null && (
                        <MotionProgress
                          value={row.averageProgressPercent}
                          max={100}
                          ariaLabel={`Tiến độ trung bình ${courseName}`}
                        />
                      )}
                    </section>
                  </StaggerItem>
                );
              })
            )}
          </>
        )
      )}
      <p className="notice">
        Tổng người học không thay đổi theo bộ lọc. Tiến độ trung bình gồm người chưa bắt đầu và toàn
        bộ bài học của khóa. Lượt làm gồm làm lại và hết giờ; điểm trung bình dùng mọi kết quả
        Quiz/Test. Hoàn thành bài học chỉ tính lần đầu, giữ khóa/trình độ lúc hoàn thành.
      </p>
    </>
  );
}
