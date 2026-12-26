import { useCallback, useState } from 'react';
import { Clock, Filter, GraduationCap, RefreshCw } from 'lucide-react';
import { allPages, request, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { Badge, HorizontalBarChart } from '../../shared/ui/Primitives';
import { MotionProgress, StaggerItem } from '../../shared/ui/Motion';
import { StatsTotals } from './Overview';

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

  const courseNameOf = (id: string) =>
    courses.data?.find((c) => c.courseId === id)?.name || 'Chưa có tên khóa học';

  return (
    <>
      <PageHeading
        title="Thống kê"
        actions={
          <button
            className="button secondary"
            type="button"
            disabled={resource.loading}
            onClick={resource.retry}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Làm mới thống kê
          </button>
        }
      />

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
          <div role="alert" className="notice error">
            Không tải được trình độ.{' '}
            <button type="button" className="text-button" onClick={levels.retry}>
              Thử lại
            </button>
          </div>
        ) : null}
        {courseId && levels.data?.length === 0 && (
          <small className="muted">Khóa học này chưa có trình độ.</small>
        )}
        <div className="inline-actions">
          <button className="button" type="submit">
            <Filter size={15} aria-hidden="true" />
            Áp dụng bộ lọc
          </button>
        </div>
      </form>

      {courses.error ? <ErrorState error={courses.error} retry={courses.retry} /> : null}

      {resource.loading ? (
        <Loading text="Đang tải dữ liệu thống kê…" />
      ) : resource.error ? (
        <ErrorState error={resource.error} retry={resource.retry} />
      ) : (
        resource.data && (
          <>
            <StatsTotals stats={resource.data} />

            <StaggerItem index={0}>
              <section className="panel ad-sync-bar" aria-label="Thống kê toàn hệ thống">
                <div className="inline-actions">
                  <Clock size={16} className="muted" aria-hidden="true" />
                  <p className="muted">
                    Cập nhật:{' '}
                    <time dateTime={resource.data.generatedAt}>
                      {new Date(resource.data.generatedAt).toLocaleString('vi-VN')}
                    </time>
                  </p>
                </div>
                <Badge tone="secondary">
                  {resource.data.syncState === 'EVENTUAL'
                    ? 'Số liệu có thể chậm vài phút'
                    : 'Đã cập nhật'}
                </Badge>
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
                    title="Điểm Quiz/Test trung bình theo khóa học"
                    items={resource.data.courses.map((row) => ({
                      label: courseNameOf(row.courseId),
                      value: row.averageQuizTestScorePercent,
                      secondary: `${row.attemptCounts.QUIZ + row.attemptCounts.TEST} lượt`,
                      tone: 'accent',
                    }))}
                  />
                </div>

                <div className="ad-statlist">
                  {resource.data.courses.map((row, index) => {
                    const courseName = courseNameOf(row.courseId);
                    const levelLabel = row.levelId
                      ? (row.levelId === filter.levelId && filter.levelName) ||
                        'Chưa có tên trình độ'
                      : 'Tất cả';
                    return (
                      <StaggerItem key={`${row.courseId}-${row.levelId}`} index={index + 1}>
                        <section className="panel stack ad-stat-card">
                          <div className="between">
                            <div className="admin-row-identity">
                              <span className="section-icon primary" aria-hidden="true">
                                <GraduationCap size={18} />
                              </span>
                              <div>
                                <h2>{courseName}</h2>
                                <small className="muted">Trình độ: {levelLabel}</small>
                              </div>
                            </div>
                            <Badge tone={row.currentLearnerCount > 0 ? 'primary' : 'neutral'}>
                              {row.currentLearnerCount} học viên
                            </Badge>
                          </div>

                          <div className="stats-metrics">
                            <div className="stats-metric-tile">
                              Tiến độ trung bình: {percent(row.averageProgressPercent)}
                            </div>
                            <div className="stats-metric-tile">
                              Lượt hoàn thành bài học lần đầu: <b>{row.completedLessonCount}</b>
                            </div>
                            <div className="stats-metric-tile">
                              Điểm Quiz/Test trung bình: {percent(row.averageQuizTestScorePercent)}
                            </div>
                            <div className="stats-metric-tile stats-metric-wide">
                              Bài tập: {row.attemptCounts.EXERCISE} · Quiz: {row.attemptCounts.QUIZ}{' '}
                              · Test: {row.attemptCounts.TEST}
                            </div>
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

      <details className="panel help-details">
        <summary>Cách tính số liệu</summary>
        <ul>
          <li>Tổng số học viên luôn tính trên toàn hệ thống.</li>
          <li>Tiến độ tính trên tất cả bài học, kể cả học viên chưa bắt đầu.</li>
          <li>Mỗi bài học chỉ tính lần hoàn thành đầu tiên, theo khóa và trình độ lúc đó.</li>
          <li>Lượt làm gồm cả lượt làm lại và hết giờ. Điểm trung bình chỉ tính Quiz và Test.</li>
        </ul>
      </details>
    </>
  );
}
