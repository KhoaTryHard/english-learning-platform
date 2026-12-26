import { StatsTotals } from './Overview';
import { useCallback, useState } from 'react';
import { allPages, request, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { MotionProgress, StaggerItem } from '../../shared/ui/Motion';

export function StatisticsPage() {
  const [courseId, setCourseId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [filter, setFilter] = useState({ courseId: '', levelId: '', levelName: '' });
  const courses = useResource(
    useCallback((signal: AbortSignal) => allPages<Schema<'Course'>>('/admin/courses', signal), []),
  );
  const levels = useResource(
    useCallback(
      (signal: AbortSignal) =>
        courseId
          ? allPages<Schema<'Level'>>(
              '/admin/courses/' + encodeURIComponent(courseId) + '/levels',
              signal,
            )
          : Promise.resolve([]),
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
        So sánh tiến độ và kết quả học tập giữa các khóa học.
      </PageHeading>
      <form
        className="panel stack ad-statfilter"
        onSubmit={(event) => {
          event.preventDefault();
          setFilter({
            courseId,
            levelId,
            levelName: levels.data?.find((l) => l.levelId === levelId)?.name ?? '',
          });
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
            Trình độ
            <select
              value={levelId}
              onChange={(event) => setLevelId(event.target.value)}
              disabled={!courseId || !levels.data?.length}
            >
              <option value="">
                {courseId && levels.loading ? 'Đang tải trình độ…' : 'Tất cả trình độ'}
              </option>
              {levels.data?.map((level) => (
                <option key={level.levelId} value={level.levelId}>
                  {level.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {courseId && levels.error ? (
          <div role="alert">
            Không tải được trình độ.{' '}
            <button type="button" className="text-button" onClick={levels.retry}>
              Thử lại
            </button>
          </div>
        ) : null}
        {courseId && levels.data?.length === 0 && <small>Khóa học này chưa có trình độ.</small>}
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
            <StatsTotals stats={resource.data} />
            <StaggerItem index={0}>
              <section aria-label="Thống kê toàn hệ thống">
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
              <div className="ad-statlist">
                {resource.data.courses.map((row, index) => {
                  const courseName =
                    courses.data?.find((c) => c.courseId === row.courseId)?.name ||
                    'Chưa có tên khóa học';
                  return (
                    <StaggerItem key={`${row.courseId}-${row.levelId}`} index={index + 1}>
                      <section className="panel ad-statrow">
                        <h2>{courseName}</h2>
                        <div className="stats-metrics">
                          <p>
                            Trình độ:{' '}
                            {row.levelId
                              ? (row.levelId === filter.levelId && filter.levelName) ||
                                'Chưa có tên trình độ'
                              : 'Tất cả'}
                          </p>
                          <p>
                            Người học hiện tại: <b>{row.currentLearnerCount}</b>
                          </p>
                          <p>Tiến độ trung bình: {percent(row.averageProgressPercent)}</p>
                          <p>
                            Lượt hoàn thành bài học lần đầu: <b>{row.completedLessonCount}</b>
                          </p>
                          <p>
                            Lượt làm Exercise: {row.attemptCounts.EXERCISE} · Quiz:{' '}
                            {row.attemptCounts.QUIZ} · Test: {row.attemptCounts.TEST}
                          </p>
                          <p>
                            Điểm Quiz/Test trung bình: {percent(row.averageQuizTestScorePercent)}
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
