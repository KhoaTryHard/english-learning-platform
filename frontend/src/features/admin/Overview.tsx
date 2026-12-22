import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  GraduationCap,
  Languages,
  ClipboardList,
  FileUp,
  ArrowUpRight,
  ChartColumn,
  Info,
  Timer,
  NotebookPen,
  type LucideIcon,
} from 'lucide-react';
import { allPages, request, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Loading, ErrorState } from '../../shared/ui/States';

export function metricsOf(stats: Schema<'Statistics'>) {
  return (['EXERCISE', 'QUIZ', 'TEST'] as const).map((k) =>
    stats.courses.reduce((sum, c) => sum + c.attemptCounts[k], 0),
  );
}
export function Metrics({ items }: { items: [LucideIcon, string, number, string?][] }) {
  return (
    <div className="ad-metrics">
      {items.map(([Icon, label, value, to], i) => {
        const content = (
          <>
            <span className={'ad-icon tone' + i}>
              <Icon />
            </span>
            <div>
              {label}
              <strong>{value.toLocaleString('vi')}</strong>
            </div>
          </>
        );
        return to ? (
          <Link key={label} className="panel ad-flex" to={to}>
            {content}
          </Link>
        ) : (
          <div key={label} className="panel ad-flex">
            {content}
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
        [Users, 'Người học toàn hệ thống', stats.totalLearners],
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
const shortcuts: [LucideIcon, string, string][] = [
  [GraduationCap, 'Quản lý khóa học', 'courses'],
  [FileUp, 'Import dữ liệu', 'import'],
  [ClipboardList, 'Quản lý đề thi', 'assessments'],
  [Users, 'Người dùng', 'users'],
];
function DashboardData() {
  const r = useResource(overview);
  if (r.loading) return <Loading />;
  if (!r.data) return <ErrorState error={r.error} retry={r.retry} />;
  const { stats, courses, lessons, words } = r.data;
  const counts = metricsOf(stats),
    total = counts.reduce((a, b) => a + b, 0);
  const ranked = stats.courses
    .filter((c) => c.averageQuizTestScorePercent !== null)
    .sort((a, b) => Number(b.averageQuizTestScorePercent) - Number(a.averageQuizTestScorePercent));
  const empty = stats.courses.length - ranked.length;
  const colors = ['#6050df', '#25b49f', '#f5aa44'];
  let start = 0;
  const stops = counts
    .map((v, i) => {
      const prev = start;
      start += total ? (v / total) * 100 : 0;
      return colors[i] + ' ' + prev + '% ' + start + '%';
    })
    .join(',');
  return (
    <>
      <Metrics
        items={[
          [Users, 'Người học', stats.totalLearners, '/admin/users'],
          [GraduationCap, 'Khóa học', courses.length, '/admin/courses'],
          [BookOpen, 'Bài học', lessons, '/admin/lessons'],
          [Languages, 'Từ vựng', words, '/admin/vocabulary'],
        ]}
      />
      <div className="ad-charts">
        <section className="panel">
          <h2>Điểm trung bình theo khóa học</h2>
          <p className="muted">Kết quả Quiz và Test · Thang điểm 100%</p>
          <div className="ad-ranking">
            {ranked.map((c) => (
              <div key={c.courseId} className="ad-bar">
                <span>{courses.find((x) => x.courseId === c.courseId)?.name ?? 'Chưa có tên khóa học'}</span>
                <div>
                  <div style={{ width: c.averageQuizTestScorePercent + '%' }} />
                </div>
                <b>{c.averageQuizTestScorePercent?.toLocaleString('vi')}%</b>
              </div>
            ))}
          </div>
          {empty > 0 && (
            <p className="ad-note ad-flex">
              <Info size={17} />
              {empty} khóa học chưa có kết quả Quiz hoặc Test.
            </p>
          )}
          {!stats.courses.length && <p>Chưa có thống kê khóa học.</p>}
        </section>
        <section className="panel">
          <h2>Lượt làm bài</h2>
          <p className="muted">Phân bố theo loại bài</p>
          <div
            className="ad-ring"
            style={{ background: total ? 'conic-gradient(' + stops + ')' : '#eeeefa' }}
          >
            <div>
              <strong>{total}</strong>Tổng lượt
            </div>
          </div>
          {counts.map((v, i) => (
            <div className="ad-legend" key={i}>
              <i style={{ background: colors[i] }} />
              {['Bài tập', 'Quiz', 'Test'][i]}
              <b>{v}</b>
              <span>
                {total
                  ? (v / total).toLocaleString('vi', { style: 'percent', maximumFractionDigits: 1 })
                  : '—'}
              </span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
export function AdminHome() {
  return (
    <>
      <header className="page-heading ad-heading">
        <div>
          <h1>Tổng quan quản trị</h1>
          <p className="muted">Theo dõi hoạt động học tập trên toàn hệ thống.</p>
        </div>
        <Link className="button" to="/admin/statistics">
          <ChartColumn />
          Xem thống kê chi tiết
        </Link>
      </header>
      <DashboardData />
      <section className="panel">
        <h2>Thao tác nhanh</h2>
        <div className="ad-shortcuts">
          {shortcuts.map(([Icon, label, path]) => (
            <Link to={'/admin/' + path} key={path}>
              <Icon />
              {label}
              <ArrowUpRight />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
