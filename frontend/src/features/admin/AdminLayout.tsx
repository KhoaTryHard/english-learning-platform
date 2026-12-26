import { useCallback, useRef, useState } from 'react';
import type { ComponentType, MouseEvent } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BookMarked,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  FileText,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Shield,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { allPages, request } from '../../shared/api/client';
import type { Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { BrandMark, ErrorState, FormError, Loading } from '../../shared/ui/States';
import {
  Avatar,
  Badge,
  Breadcrumb,
  Dropdown,
  HorizontalBarChart,
} from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, MotionLink, PageTransition, SPRING_PILL } from '../../shared/ui/Motion';

interface AdminNavItem {
  to: string;
  label: string;
  description: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
}

interface AdminNavGroup {
  name: string;
  links: AdminNavItem[];
}

const groups: AdminNavGroup[] = [
  {
    name: 'Tài khoản và báo cáo',
    links: [
      {
        to: '/admin/users',
        label: 'Người dùng',
        description: 'Tra cứu tài khoản, cập nhật thông tin và trạng thái truy cập.',
        icon: Users,
      },
      {
        to: '/admin/statistics',
        label: 'Thống kê',
        description: 'Phân tích số liệu học viên, tiến độ và kết quả theo khóa học.',
        icon: BarChart3,
      },
    ],
  },
  {
    name: 'Khóa học và học liệu',
    links: [
      {
        to: '/admin/courses',
        label: 'Khóa học',
        description: 'Tạo bản nháp, chỉnh sửa và xuất bản khóa học.',
        icon: BookOpen,
      },
      {
        to: '/admin/modules',
        label: 'Chủ đề',
        description: 'Sắp xếp chủ đề và cấu trúc lộ trình học tập.',
        icon: Layers,
      },
      {
        to: '/admin/lessons',
        label: 'Bài học',
        description: 'Biên soạn nội dung bài học và kiểm soát điều kiện xuất bản.',
        icon: FileText,
      },
      {
        to: '/admin/vocabulary',
        label: 'Từ vựng',
        description: 'Quản lý danh mục từ vựng, phiên âm và ví dụ.',
        icon: BookMarked,
      },
      {
        to: '/admin/learning-contents',
        label: 'Học liệu',
        description: 'Quản lý nội dung Ngữ pháp, Nghe và Đọc hiểu.',
        icon: FolderKanban,
      },
      {
        to: '/admin/import',
        label: 'Import dữ liệu',
        description: 'Nhập từ vựng từ Excel (.xlsx) và bài học từ Word (.docx).',
        icon: Upload,
      },
    ],
  },
  {
    name: 'Bài luyện tập và kiểm tra',
    links: [
      {
        to: '/admin/assessments',
        label: 'Bài luyện tập và kiểm tra',
        description: 'Cấu hình Exercise, Quiz, Test và ngân hàng câu hỏi.',
        icon: ClipboardCheck,
      },
    ],
  },
];

export const adminLinks: [string, string][] = groups.flatMap(({ links }) =>
  links.map(({ to, label }) => [to, label] as [string, string]),
);

function adminBreadcrumb(pathname: string) {
  const base = [{ label: 'Quản trị', to: '/admin' }];
  if (pathname === '/admin' || pathname === '/admin/') return [{ label: 'Tổng quan quản trị' }];
  const found = groups.flatMap((g) => g.links).find((item) => pathname.startsWith(item.to));
  if (found) return [...base, { label: found.label }];
  return base;
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  async function signOut() {
    setBusy(true);
    setError(undefined);
    try {
      await logout();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  function navigate(event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (menu && toggle.current?.getClientRects().length) main.current?.focus();
    setMenu(false);
  }

  const displayName = user?.fullName || user?.email || 'Quản trị viên';

  return (
    <div
      className={`app-shell admin-shell ${collapsed ? 'sidebar-collapsed' : ''}`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menu || !toggle.current?.getClientRects().length) return;
        setMenu(false);
        toggle.current.focus();
      }}
    >
      <a className="skip-link" href="#main-content">
        Đến nội dung chính
      </a>

      <div className="mobile-header">
        <Link className="brand" to="/admin" onClick={navigate}>
          <BrandMark />
        </Link>
        <button
          ref={toggle}
          type="button"
          className="mobile-menu-trigger"
          aria-expanded={menu}
          aria-controls="admin-sidebar"
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          <span>{menu ? 'Đóng' : 'Menu'}</span>
        </button>
      </div>

      <aside id="admin-sidebar" className={`sidebar admin-sidebar ${menu ? 'open' : ''}`}>
        <div className="sidebar-brand-row">
          <Link className="brand desktop-brand" to="/admin" title="LinguaTrack Quản trị">
            <BrandMark subtitle="Không gian quản trị" collapsed={collapsed} />
          </Link>
          <button
            type="button"
            className="sidebar-collapse-btn"
            aria-label={collapsed ? 'Mở rộng thanh quản trị' : 'Thu gọn thanh quản trị'}
            title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>
        </div>

        <LayoutGroup id="admin-nav">
          <nav id="admin-navigation" aria-label="Điều hướng quản trị">
            <NavLink
              to="/admin"
              end
              title={collapsed ? 'Tổng quan' : undefined}
              className={({ isActive }) => `has-pill${isActive ? ' active' : ''}`}
              onClick={navigate}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="admin-nav-pill"
                      className="nav-active-pill"
                      aria-hidden="true"
                      transition={SPRING_PILL}
                    />
                  )}
                  <span className="nav-link-content">
                    <LayoutDashboard size={18} aria-hidden="true" />
                    <span className="nav-link-label">Tổng quan</span>
                  </span>
                </>
              )}
            </NavLink>

            {groups.map((group) => (
              <div className="admin-nav-group" key={group.name}>
                {!collapsed && <span className="sidebar-group-label">{group.name}</span>}
                {group.links.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) => `has-pill${isActive ? ' active' : ''}`}
                    onClick={navigate}
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <motion.span
                            layoutId="admin-nav-pill"
                            className="nav-active-pill"
                            aria-hidden="true"
                            transition={SPRING_PILL}
                          />
                        )}
                        <span className="nav-link-content">
                          <Icon size={18} aria-hidden={true} />
                          <span className="nav-link-label">{label}</span>
                        </span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </LayoutGroup>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="logout"
            disabled={busy}
            title={collapsed ? 'Đăng xuất' : undefined}
            onClick={() => void signOut()}
          >
            <LogOut size={18} aria-hidden="true" />
            <span className="logout-label">{busy ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
          </button>
          <FormError error={error} />
        </div>
      </aside>

      <div className="workspace">
        <header className="context-bar">
          <div className="context-bar-left">
            <Breadcrumb items={adminBreadcrumb(location.pathname)} />
          </div>
          <div className="context-bar-right">
            <Badge tone="primary" className="admin-role-pill">
              <Shield size={13} aria-hidden="true" />
              Quản trị viên
            </Badge>
            <Dropdown
              trigger={
                <span className="learner-account">
                  <Avatar name={displayName} size="sm" tone="secondary" />
                  <span className="learner-account-copy">
                    <strong>{displayName}</strong>
                    <small>{user?.email}</small>
                  </span>
                  <ChevronDown size={15} aria-hidden="true" className="account-chevron" />
                </span>
              }
            >
              {(close) => (
                <>
                  <div className="dropdown-header">
                    <strong>{displayName}</strong>
                    <small>{user?.email}</small>
                  </div>
                  <Link
                    role="menuitem"
                    className="dropdown-item"
                    to="/admin/statistics"
                    onClick={close}
                  >
                    <BarChart3 size={15} aria-hidden="true" />
                    Xem thống kê chi tiết
                  </Link>
                  <div className="dropdown-divider" />
                  <button
                    role="menuitem"
                    type="button"
                    className="dropdown-item danger"
                    disabled={busy}
                    onClick={() => {
                      close();
                      void signOut();
                    }}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    {busy ? 'Đang đăng xuất…' : 'Đăng xuất tài khoản'}
                  </button>
                </>
              )}
            </Dropdown>
          </div>
        </header>

        <main className="page-content" id="main-content" tabIndex={-1} ref={main}>
          <PageTransition routeKey={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}

export function AdminHome() {
  const stats = useResource(
    useCallback(
      (signal: AbortSignal) => request<Schema<'Statistics'>>('/admin/statistics', { signal }),
      [],
    ),
  );
  const courses = useResource(
    useCallback((signal: AbortSignal) => allPages<Schema<'Course'>>('/admin/courses', signal), []),
  );

  const statCourses = stats.data?.courses ?? [];
  const validProgress = statCourses
    .map((c) => c.averageProgressPercent)
    .filter((v): v is number => v !== null);
  const avgProgress =
    validProgress.length > 0
      ? Math.round((validProgress.reduce((a, b) => a + b, 0) / validProgress.length) * 10) / 10
      : null;

  const validScores = statCourses
    .map((c) => c.averageQuizTestScorePercent)
    .filter((v): v is number => v !== null);
  const avgScore =
    validScores.length > 0
      ? Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 10) / 10
      : null;

  const totalAttempts = statCourses.reduce(
    (sum, c) => sum + c.attemptCounts.EXERCISE + c.attemptCounts.QUIZ + c.attemptCounts.TEST,
    0,
  );

  return (
    <>
      <header className="page-heading has-actions">
        <div className="page-heading-main">
          <p className="eyebrow">BẢNG ĐIỀU KHIỂN QUẢN TRỊ</p>
          <h1>Tổng quan quản trị</h1>
          <p className="muted">
            Quản lý tài khoản học viên, cấu trúc khóa học, học liệu và theo dõi số liệu học tập.
          </p>
        </div>
        <div className="page-heading-actions">
          <button
            type="button"
            className="button secondary"
            disabled={stats.loading || courses.loading}
            onClick={() => {
              stats.retry();
              courses.retry();
            }}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Làm mới số liệu
          </button>
          <Link className="button" to="/admin/statistics">
            Xem báo cáo chi tiết
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {stats.loading ? (
        <Loading text="Đang tải số liệu tổng quan…" />
      ) : stats.error ? (
        <ErrorState error={stats.error} retry={stats.retry} />
      ) : (
        stats.data && (
          <section className="stack" aria-label="Chỉ số tổng quan hệ thống">
            <div className="kpi-grid">
              <div className="panel kpi-card">
                <div className="kpi-head">
                  <span className="kpi-label">Tổng học viên</span>
                  <span className="kpi-icon primary" aria-hidden="true">
                    <Users size={18} />
                  </span>
                </div>
                <strong className="kpi-value">{stats.data.totalLearners}</strong>
                <small className="muted">Tài khoản học viên trên toàn hệ thống</small>
              </div>

              <div className="panel kpi-card">
                <div className="kpi-head">
                  <span className="kpi-label">Tiến độ trung bình</span>
                  <span className="kpi-icon accent" aria-hidden="true">
                    <TrendingUp size={18} />
                  </span>
                </div>
                <strong className="kpi-value">
                  {avgProgress === null ? 'Chưa đủ dữ liệu' : `${avgProgress}%`}
                </strong>
                <small className="muted">Trung bình trên {statCourses.length} nhóm khóa học</small>
              </div>

              <div className="panel kpi-card">
                <div className="kpi-head">
                  <span className="kpi-label">Điểm Quiz / Test TB</span>
                  <span className="kpi-icon secondary" aria-hidden="true">
                    <ClipboardCheck size={18} />
                  </span>
                </div>
                <strong className="kpi-value">
                  {avgScore === null ? 'Chưa đủ dữ liệu' : `${avgScore}%`}
                </strong>
                <small className="muted">Tính trên toàn bộ lượt nộp Quiz &amp; Test</small>
              </div>

              <div className="panel kpi-card">
                <div className="kpi-head">
                  <span className="kpi-label">Tổng lượt làm bài</span>
                  <span className="kpi-icon success" aria-hidden="true">
                    <BarChart3 size={18} />
                  </span>
                </div>
                <strong className="kpi-value">{totalAttempts}</strong>
                <small className="muted">Tổng số lượt làm bài trong các khóa học</small>
              </div>
            </div>

            {statCourses.length > 0 && (
              <HorizontalBarChart
                title="Tiến độ trung bình theo khóa học"
                items={statCourses.slice(0, 6).map((row) => ({
                  label:
                    courses.data?.find((c) => c.courseId === row.courseId)?.name ||
                    `Khóa học ${row.courseId.slice(0, 8)}`,
                  value: row.averageProgressPercent,
                  secondary: `${row.currentLearnerCount} học viên`,
                  tone: 'primary',
                }))}
              />
            )}
          </section>
        )
      )}

      {groups.map(({ name, links }, groupIndex) => (
        <section key={name} className="admin-home-section stack">
          <div className="section-header-row">
            <h2>{name}</h2>
          </div>
          <div className="admin-home-grid">
            {links.map(({ to, label, description, icon: Icon }, itemIndex) => (
              <MotionLink
                className="panel admin-home-card"
                key={to}
                to={to}
                initial={{ opacity: 0.92, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: Math.min(groupIndex * 2 + itemIndex, 8) * 0.035,
                  ease: EASE_OUT_QUINT,
                }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
              >
                <div className="admin-home-card-top">
                  <span className="admin-home-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <ArrowRight size={17} className="admin-home-arrow" aria-hidden="true" />
                </div>
                <div className="admin-home-card-body">
                  <strong>{label}</strong>
                  <p className="muted">{description}</p>
                </div>
              </MotionLink>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
