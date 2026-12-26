import { useCallback, useState } from 'react';
import { Filter, Info, RefreshCw, Users } from 'lucide-react';
import { allPages, request, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { Badge, HorizontalBarChart } from '../../shared/ui/Primitives';
import { MotionProgress, StaggerItem } from '../../shared/ui/Motion';

export function StatisticsPage() {
  const [courseId, setCourseId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [filter, setFilter] = useState({ courseId: '', levelId: '' });

  const courses = useResource(
    useCallback((signal: AbortSignal) => allPages<Schema<'Course'>>('/admin/courses', signal), []),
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

  const courseNameOf = (id: string) =>
    courses.data?.find((c) => c.courseId === id)?.name || `Khóa học ${id}`;

  return (
    <>
      <PageHeading
        eyebrow="PHÂN TÍCH & BÁO CÁO"
        title="Thống kê"
        actions={
          <button
            className="button secondary"
            type="button"
            disabled={resource.loading}
            onClick={resource.retry}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Làm mới thống kê
          </button>
        }
      >
        Xem nhanh tình hình học tập theo từng khóa học.
      </PageHeading>

      <form
        className="panel stack statistics-filter-card"
        onSubmit={(event) => {
          event.preventDefault();
          setFilter({ courseId: courseId.trim(), levelId: levelId.trim() });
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
            <input
              disabled={!courseId}
              value={levelId}
              onChange={(event) => setLevelId(event.target.value)}
              pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
              placeholder="Để trống để xem tất cả"
              aria-describedby="statistics-level-help"
            />
          </label>
        </div>
        <small id="statistics-level-help" className="muted">
          Chọn khóa học trước nếu muốn lọc theo trình độ.
        </small>
        <div className="inline-actions">
          <button className="button" type="submit">
            <Filter size={15} aria-hidden="true" />
            Áp dụng bộ lọc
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
              <section className="panel statistics-global-card" aria-label="Thống kê toàn hệ thống">
                <div className="statistics-global-main">
                  <span className="kpi-icon primary" aria-hidden="true">
                    <Users size={20} />
                  </span>
                  <div>
                    <p className="muted">Tổng người học toàn hệ thống</p>
                    <strong className="statistics-global-number">
                      {resource.data.totalLearners}
                    </strong>
                  </div>
                </div>
              </section>
            </StaggerItem>

            {resource.data.courses.length === 0 ? (
              <Empty title="Chưa có thống kê phù hợp." />
            ) : (
              <>
                <div className="statistics-charts-grid">
                  <HorizontalBarChart
                    title="Tiến độ trung bình theo khóa học"
                    items={resource.data.courses.map((row) => ({
                      label: courseNameOf(row.courseId),
                      value: row.averageProgressPercent,
                      secondary: `${row.currentLearnerCount} học viên`,
                      tone: 'primary',
                    }))}
                  />
                  <HorizontalBarChart
                    title="Điểm trung bình Quiz / Test"
                    items={resource.data.courses.map((row) => ({
                      label: courseNameOf(row.courseId),
                      value: row.averageQuizTestScorePercent,
                      secondary: `${row.attemptCounts.QUIZ + row.attemptCounts.TEST} lượt`,
                      tone: 'accent',
                    }))}
                  />
                </div>

                <div className="stack">
                  {resource.data.courses.map((row, index) => {
                    const courseName = courseNameOf(row.courseId);
                    return (
                      <StaggerItem key={`${row.courseId}-${row.levelId}`} index={index + 1}>
                        <section className="panel stats-course-card stack">
                          <div className="between">
                            <h2>{courseName}</h2>
                            <Badge tone="neutral">Trình độ: {row.levelId || 'Tất cả'}</Badge>
                          </div>

                          <div className="stats-metrics">
                            <p className="stats-metric-tile">
                              Người học hiện tại: {row.currentLearnerCount}
                            </p>
                            <p className="stats-metric-tile">
                              Tiến độ trung bình: {percent(row.averageProgressPercent)}
                            </p>
                            <p className="stats-metric-tile">
                              Lượt hoàn thành bài học lần đầu: {row.completedLessonCount}
                            </p>
                            <p className="stats-metric-tile">
                              Điểm Quiz/Test trung bình: {percent(row.averageQuizTestScorePercent)}
                            </p>
                            <p className="stats-metric-tile stats-metric-wide">
                              Lượt làm Exercise: {row.attemptCounts.EXERCISE} · Quiz:{' '}
                              {row.attemptCounts.QUIZ} · Test: {row.attemptCounts.TEST}
                            </p>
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
                  })}
                </div>
              </>
            )}
          </>
        )
      )}

      <p className="notice">
        <Info size={18} aria-hidden="true" />
        <span>
          Tổng người học không thay đổi theo bộ lọc. Tiến độ trung bình gồm người chưa bắt đầu và
          toàn bộ bài học của khóa. Lượt làm gồm làm lại và hết giờ; điểm trung bình dùng mọi kết
          quả Quiz/Test. Hoàn thành bài học chỉ tính lần đầu, giữ khóa/trình độ lúc hoàn thành.
        </span>
      </p>
    </>
  );
}
