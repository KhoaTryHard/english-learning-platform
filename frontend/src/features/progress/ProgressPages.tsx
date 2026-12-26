import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookCheck,
  CheckCircle2,
  Clock,
  History,
  Info,
  RefreshCw,
  Search,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../../shared/api/platform';
import { useLearning } from '../learning-setup/LearningProvider';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { Badge, Pagination, ScoreTrendChart } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, MotionProgress, ProgressRing } from '../../shared/ui/Motion';
import { assessmentTitle } from '../../shared/ui/learningTitles';

const HISTORY_PAGE_SIZE = 10;

export function ProgressPage() {
  const { setup, course, loading, error, refresh } = useLearning();
  const courseId = setup?.courseId;
  const resource = useResource(
    useCallback(
      (signal: AbortSignal) => (courseId ? api.progress(courseId, signal) : Promise.resolve(null)),
      [courseId],
    ),
  );
  const history = useResource(
    useCallback(
      (signal: AbortSignal) =>
        courseId ? api.history(signal).catch(() => []) : Promise.resolve([]),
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

  const courseHistory = (history.data ?? [])
    .filter((item) => item.courseId === courseId)
    .slice(0, 8)
    .reverse();

  return (
    <>
      <PageHeading
        eyebrow="THEO DÕI HỌC TẬP"
        title="Tiến độ học tập"
        actions={
          resource.data && (
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                resource.retry();
                history.retry();
              }}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Làm mới tiến độ
            </button>
          )
        }
      >
        Theo dõi mức độ hoàn thành của khóa {course?.name || 'hiện tại'}.
      </PageHeading>

      {!resource.data ? (
        <Empty title="Chưa có khóa học hiện tại.">
          <Link className="button" to="/setup">
            Chọn khóa học và trình độ →
          </Link>
        </Empty>
      ) : (
        <>
          <motion.section
            className="panel progress-hero stack"
            initial={{ opacity: 0.92, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT_QUINT }}
          >
            <div className="between progress-hero-top">
              <div className="stack progress-hero-copy">
                <Badge tone="primary">KHÓA ĐANG THEO HỌC</Badge>
                <h2>{course?.name}</h2>
                <p className="muted">
                  {resource.data.completedLessons}/{resource.data.totalLessons} bài học hoàn thành
                </p>
              </div>
              {resource.data.progressPercent !== null && (
                <ProgressRing
                  percent={resource.data.progressPercent}
                  size={104}
                  strokeWidth={9}
                  tone={resource.data.progressPercent >= 80 ? 'success' : 'primary'}
                  hideTextFromSR
                />
              )}
            </div>

            {resource.data.progressPercent !== null && (
              <MotionProgress
                value={resource.data.progressPercent}
                max={100}
                ariaLabel="Tiến độ khóa học"
              />
            )}

            <div className="progress-stat-strip">
              <div className="progress-mini-stat">
                <span className="muted">Bài học hoàn thành</span>
                <strong>{resource.data.completedLessons}</strong>
              </div>
              <div className="progress-mini-stat">
                <span className="muted">Tổng số bài học</span>
                <strong>{resource.data.totalLessons}</strong>
              </div>
              <div className="progress-mini-stat">
                <span className="muted">Còn lại</span>
                <strong>
                  {Math.max(0, resource.data.totalLessons - resource.data.completedLessons)}
                </strong>
              </div>
            </div>

            <small className="muted">
              {resource.data.totalLessons === 0
                ? 'Chưa có bài học để tính tiến độ.'
                : 'Hoàn thành bài tập cuối mỗi bài để cập nhật tiến độ.'}
            </small>
            <div className="between progress-footer">
              <small className="muted sync-meta">
                <Clock size={14} aria-hidden="true" />
                Cập nhật lúc {new Date(resource.data.generatedAt).toLocaleTimeString('vi-VN')}
              </small>
              <Link className="text-link-action" to="/history">
                <History size={16} aria-hidden="true" />
                Xem lịch sử học tập →
              </Link>
            </div>
          </motion.section>

          {courseHistory.length >= 2 && (
            <ScoreTrendChart
              title="Biểu đồ kết quả gần đây"
              points={courseHistory.map((item) => ({
                label: new Date(item.completedAt).toLocaleDateString('vi-VN'),
                value: item.scorePercent,
                detail: `${item.assessmentType} · ${item.earnedPoints}/${item.maxPoints} (${item.scorePercent}%)`,
              }))}
            />
          )}
        </>
      )}
    </>
  );
}

function historyTypeBadge(type: string) {
  if (type === 'EXERCISE') return { tone: 'accent' as const, icon: BookCheck, label: 'Bài tập' };
  if (type === 'QUIZ') return { tone: 'secondary' as const, icon: Zap, label: 'Quiz' };
  return { tone: 'primary' as const, icon: Award, label: 'Test' };
}

export function HistoryPage() {
  const history = useResource(api.history);
  const { courses } = useLearning();
  const [courseId, setCourseId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const entries = history.data;
  // Resolve each course once, even for many retakes. Archived content can be unavailable.
  const catalog = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        const ids = new Set(entries?.map((entry) => entry.courseId));
        const records = await Promise.all(
          (courses ?? [])
            .filter((course) => ids.has(course.courseId))
            .map(async ({ courseId }) => {
              const [levels, assessments] = await Promise.all([
                api.levels(courseId, signal).catch(() => []),
                api.assessments(courseId, signal).catch(() => []),
              ]);
              return [
                courseId,
                {
                  levels: new Map(levels.map((level) => [level.levelId, level.name])),
                  titles: new Map(
                    assessments.map((item) => [item.assessmentId, assessmentTitle(item.title)]),
                  ),
                },
              ] as const;
            }),
        );
        return new Map(records);
      },
      [entries, courses],
    ),
  );

  if (history.loading) return <Loading />;
  if (history.error) return <ErrorState error={history.error} retry={history.retry} />;

  const courseName = (id: string) =>
    courses?.find((course) => course.courseId === id)?.name ?? 'Khóa học cũ';
  const items = history
    .data!.map((item) => {
      const details = catalog.data?.get(item.courseId);
      return {
        ...item,
        courseName: courseName(item.courseId),
        levelName: details?.levels.get(item.levelIdAtStart),
        activity: details?.titles.get(item.assessmentId),
        meta: historyTypeBadge(item.assessmentType),
      };
    })
    .filter(
      (item) =>
        (!courseId || item.courseId === courseId) &&
        [item.courseName, item.meta.label, item.assessmentType, item.activity, item.levelName]
          .join(' ')
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    );

  const totalPages = Math.max(1, Math.ceil(items.length / HISTORY_PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = items.slice(
    safePage * HISTORY_PAGE_SIZE,
    safePage * HISTORY_PAGE_SIZE + HISTORY_PAGE_SIZE,
  );

  return (
    <>
      <PageHeading
        eyebrow="LỊCH SỬ LÀM BÀI"
        title="Lịch sử học tập"
        actions={
          <button type="button" className="button secondary" onClick={history.retry}>
            <RefreshCw size={16} aria-hidden="true" />
            Làm mới lịch sử
          </button>
        }
      >
        Kết quả vẫn được giữ khi bạn đổi khóa học hoặc trình độ.
      </PageHeading>

      <div className="history-filters panel">
        <div className="field-group">
          <label htmlFor="history-search" className="sr-only">
            Tìm lịch sử
          </label>
          <div className="input-shell has-trailing">
            <Search size={17} className="input-icon" aria-hidden="true" />
            <input
              id="history-search"
              placeholder="Tìm theo khóa học, bài làm hoặc trình độ…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
            {search && (
              <button
                type="button"
                className="input-trailing-btn"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => {
                  setSearch('');
                  setPage(0);
                }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <div className="field-group">
          <label htmlFor="history-course-filter" className="sr-only">
            Lọc khóa học
          </label>
          <select
            id="history-course-filter"
            aria-label="Lọc khóa học"
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Tất cả khóa học</option>
            {[...new Set(history.data!.map((h) => h.courseId))].map((id) => (
              <option value={id} key={id}>
                {courseName(id)}
              </option>
            ))}
          </select>
        </div>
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
              type="button"
              className="button secondary"
              onClick={() => {
                setCourseId('');
                setSearch('');
                setPage(0);
              }}
            >
              Xóa bộ lọc
            </button>
          ) : (
            <Link className="button" to="/courses">
              Xem khóa học →
            </Link>
          )}
        </Empty>
      ) : (
        <>
          <motion.div
            className="table-scroll"
            role="region"
            aria-label="Bảng lịch sử học tập"
            tabIndex={0}
            initial={{ opacity: 0.92, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT_QUINT }}
          >
            <table className="history-table">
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
                {pageItems.map((item) => {
                  const meta = item.meta;
                  const Icon = meta.icon;
                  return (
                    <tr key={item.historyId}>
                      <td>
                        <strong>{item.courseName}</strong>
                      </td>
                      <td>
                        <Badge tone={meta.tone}>
                          <Icon size={13} aria-hidden="true" />
                          {meta.label}
                        </Badge>
                        {item.activity && <div className="history-activity">{item.activity}</div>}
                      </td>
                      <td>
                        {item.levelName ? (
                          <Badge tone="primary">{item.levelName}</Badge>
                        ) : (
                          <span className="muted">
                            {catalog.loading ? 'Đang tải…' : 'Chưa rõ trình độ'}
                          </span>
                        )}
                      </td>
                      <td className="tabular-cell">
                        <time dateTime={item.completedAt}>
                          {new Date(item.completedAt).toLocaleDateString('vi-VN')}
                          <small className="muted">
                            {new Date(item.completedAt).toLocaleTimeString('vi-VN')}
                          </small>
                        </time>
                      </td>
                      <td>
                        <Link className="history-result-link" to={`/results/${item.resultId}`}>
                          {item.earnedPoints}/{item.maxPoints} · {item.scorePercent}% →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </motion.div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={items.length}
            pageSize={HISTORY_PAGE_SIZE}
            onChange={setPage}
          />
        </>
      )}

      <p className="notice">
        <Info size={18} aria-hidden="true" />
        <span>
          Khóa và trình độ của kết quả được giữ theo thời điểm làm bài. Kết quả có thể cần thêm thời
          gian xuất hiện sau khi nộp.
        </span>
      </p>
    </>
  );
}

export { CheckCircle2, ArrowRight };
