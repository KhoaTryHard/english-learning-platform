import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardList,
  FileUp,
  GraduationCap,
  Info,
  Languages,
  NotebookPen,
  RefreshCw,
  Timer,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { allPages, request, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { ErrorState, Loading, PageHeading } from '../../shared/ui/States';
import { EASE_OUT_QUINT, MotionLink } from '../../shared/ui/Motion';

const metricTones = ['primary', 'accent', 'secondary', 'success'] as const;

export function metricsOf(stats: Schema<'Statistics'>) {
  return (['EXERCISE', 'QUIZ', 'TEST'] as const).map((k) =>
    stats.courses.reduce((sum, c) => sum + c.attemptCounts[k], 0),
  );
}

export function Metrics({ items }: { items: [LucideIcon, string, number, string?][] }) {
  return (
    <div className="kpi-grid ad-metrics">
      {items.map(([Icon, label, value, to], i) => {
        const tone = metricTones[i % metricTones.length];
        const body = (
          <>
            <div className="kpi-head">
              <span className="kpi-label">{label}</span>
              <span className={`kpi-icon ${tone}`} aria-hidden="true">
                <Icon size={18} />
              </span>
            </div>
            <strong className="kpi-value">{value.toLocaleString('vi')}</strong>
            {to && (
              <span className="ad-kpi-link">
                Xem danh sách
                <ArrowRight size={14} aria-hidden="true" />
              </span>
            )}
          </>
        );
        return to ? (
          <MotionLink
            key={label}
            className="panel kpi-card ad-kpi-clickable"
            to={to}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.99 }}
          >
            {body}
          </MotionLink>
        ) : (
          <div key={label} className="panel kpi-card">
            {body}
          </div>
        );
      })}
    </div>
  );
}

export function StatsTotals({ stats }: { stats: Schema<'Statistics'> }) {
  const [ex, q, t] = metricsOf(stats);
  return (
    <Metrics
      items={[
        [Users, 'Tổng số học viên', stats.totalLearners],
        [NotebookPen, 'Lượt làm bài tập', ex],
        [Timer, 'Lượt làm Quiz', q],
        [ClipboardList, 'Lượt làm Test', t],
      ]}
    />
  );
}

async function overview(signal: AbortSignal) {
  const count = (kind: string) =>
    request<{ totalElements: number }>('/admin/' + kind + '?page=0&size=1', { signal }).then(
      (r) => r.totalElements,
    );
  const [stats, courses, lessons, words] = await Promise.all([
    request<Schema<'Statistics'>>('/admin/statistics', { signal }),
    allPages<Schema<'Course'>>('/admin/courses', signal),
    count('lessons'),
    count('vocabulary'),
  ]);
  return { stats, courses, lessons, words };
}

const shortcuts: {
  icon: LucideIcon;
  label: string;
  path: string;
  tone: 'primary' | 'accent' | 'secondary';
}[] = [
  {
    icon: GraduationCap,
    label: 'Quản lý khóa học',
    path: 'courses',
    tone: 'primary',
  },
  {
    icon: FileUp,
    label: 'Nhập dữ liệu',
    path: 'import',
    tone: 'accent',
  },
  {
    icon: ClipboardList,
    label: 'Bài tập và kiểm tra',
    path: 'assessments',
    tone: 'secondary',
  },
  {
    icon: Users,
    label: 'Người dùng',
    path: 'users',
    tone: 'primary',
  },
];

function DashboardData({
  r,
}: {
  r: ReturnType<typeof useResource<Awaited<ReturnType<typeof overview>>>>;
}) {
  if (r.loading) return <Loading text="Đang tải số liệu tổng quan…" />;
  if (!r.data) return <ErrorState error={r.error} retry={r.retry} />;

  const { stats, courses, lessons, words } = r.data;
  const counts = metricsOf(stats);
  const total = counts.reduce((a, b) => a + b, 0);
  const publishedCourses = courses.filter((c) => c.published).length;

  const validProgress = stats.courses
    .map((c) => c.averageProgressPercent)
    .filter((v): v is number => v !== null);
  const avgProgress =
    validProgress.length > 0
      ? Math.round(validProgress.reduce((a, b) => a + b, 0) / validProgress.length)
      : null;

  const ranked = stats.courses
    .filter((c) => c.averageQuizTestScorePercent !== null)
    .sort((a, b) => Number(b.averageQuizTestScorePercent) - Number(a.averageQuizTestScorePercent));
  const empty = stats.courses.length - ranked.length;

  const colors = ['#4F46E5', '#14B8A6', '#0EA5E9'];
  let start = 0;
  const stops = counts
    .map((v, i) => {
      const prev = start;
      start += total ? (v / total) * 100 : 0;
      return `${colors[i]} ${prev}% ${start}%`;
    })
    .join(', ');

  return (
    <>
      <div className="admin-overview-strip">
        <span>
          <GraduationCap aria-hidden="true" size={19} />
          {publishedCourses}/{courses.length} khóa học đã xuất bản
        </span>
        {avgProgress !== null && (
          <span>
            Tiến độ trung bình các khóa <strong>{avgProgress}%</strong>
          </span>
        )}
      </div>

      <Metrics
        items={[
          [Users, 'Người học', stats.totalLearners, '/admin/users'],
          [GraduationCap, 'Khóa học', courses.length, '/admin/courses'],
          [BookOpen, 'Bài học', lessons, '/admin/lessons'],
          [Languages, 'Từ vựng', words, '/admin/vocabulary'],
        ]}
      />

      <div className="ad-charts">
        <section className="panel stack">
          <div>
            <h2>Điểm trung bình theo khóa học</h2>
            <p className="muted">Tính trên các lượt làm Quiz và Test</p>
          </div>
          {ranked.length > 0 ? (
            <div className="ad-ranking">
              {ranked.map((c, idx) => (
                <div key={c.courseId} className="ad-bar">
                  <span className="ad-bar-name">
                    {courses.find((x) => x.courseId === c.courseId)?.name ?? 'Chưa có tên khóa học'}
                  </span>
                  <div className="ad-bar-track">
                    <motion.div
                      className={`ad-bar-fill ${idx === 0 ? 'top' : ''}`}
                      initial={{ scaleX: 0 }}
                      animate={{
                        scaleX: Math.min(
                          1,
                          Math.max(0, (c.averageQuizTestScorePercent ?? 0) / 100),
                        ),
                      }}
                      transition={{ duration: 0.45, delay: idx * 0.04, ease: EASE_OUT_QUINT }}
                    />
                  </div>
                  <b>{c.averageQuizTestScorePercent?.toLocaleString('vi')}%</b>
                </div>
              ))}
            </div>
          ) : !stats.courses.length ? (
            <p className="muted">Chưa có thống kê khóa học.</p>
          ) : (
            <div className="ad-chart-empty">
              <span className="ad-chart-empty-icon" aria-hidden="true">
                <BarChart3 size={22} />
              </span>
              <strong>Chưa có điểm Quiz / Test</strong>
            </div>
          )}
          {empty > 0 && ranked.length > 0 && (
            <p className="ad-note ad-flex">
              <Info size={16} aria-hidden="true" />
              <span>{empty} khóa học chưa có kết quả Quiz hoặc Test.</span>
            </p>
          )}
        </section>

        <section className="panel stack">
          <div>
            <h2>Lượt làm bài</h2>
          </div>
          <div
            className="ad-ring"
            style={{ background: total ? `conic-gradient(${stops})` : 'var(--surface-muted)' }}
          >
            <div>
              <strong>{total.toLocaleString('vi')}</strong>
              <span>Tổng lượt</span>
            </div>
          </div>
          <div className="ad-legend-list">
            {counts.map((v, i) => (
              <div className="ad-legend" key={i}>
                <i style={{ background: colors[i] }} aria-hidden="true" />
                <span>{['Bài tập', 'Quiz', 'Test'][i]}</span>
                <b>{v.toLocaleString('vi')}</b>
                <span className="ad-legend-pct">
                  {total
                    ? (v / total).toLocaleString('vi', {
                        style: 'percent',
                        maximumFractionDigits: 1,
                      })
                    : '—'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

export function AdminHome() {
  const r = useResource(overview);
  return (
    <>
      <PageHeading
        title="Tổng quan quản trị"
        actions={
          <>
            <button
              type="button"
              className="button secondary"
              disabled={r.loading}
              onClick={r.retry}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Làm mới
            </button>
            <Link className="button" to="/admin/statistics">
              <BarChart3 size={16} aria-hidden="true" />
              Xem thống kê
            </Link>
          </>
        }
      />

      <DashboardData r={r} />

      <section className="stack" aria-label="Thao tác nhanh">
        <h2>Thao tác nhanh</h2>
        <div className="quick-access-grid ad-quick-grid">
          {shortcuts.map(({ icon: Icon, label, path, tone }) => (
            <MotionLink
              to={`/admin/${path}`}
              key={path}
              className="panel quick-access-card"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
            >
              <span className={`quick-icon ${tone}`} aria-hidden="true">
                <Icon size={20} />
              </span>
              <div className="quick-copy">
                <strong>{label}</strong>
              </div>
              <ArrowRight size={16} className="quick-arrow" aria-hidden="true" />
            </MotionLink>
          ))}
        </div>
      </section>
    </>
  );
}
