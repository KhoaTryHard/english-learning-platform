import { useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Compass,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../../features/auth/AuthProvider';
import { useLearning } from '../../../features/learning-setup/LearningProvider';
import { BrandMark, FormError } from '../../../shared/ui/States';
import { Avatar, Dropdown } from '../../../shared/ui/Primitives';
import { PageTransition, SPRING_PILL } from '../../../shared/ui/Motion';

interface NavEntry {
  path: string;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  mobilePrimary?: boolean;
}

const links: NavEntry[] = [
  {
    path: '/',
    label: 'Trang chủ',
    shortLabel: 'Trang chủ',
    icon: LayoutDashboard,
    mobilePrimary: true,
  },
  {
    path: '/courses',
    label: 'Khóa học',
    shortLabel: 'Khóa học',
    icon: BookOpen,
    mobilePrimary: true,
  },
  {
    path: '/vocabulary',
    label: 'Từ vựng của tôi',
    shortLabel: 'Từ vựng',
    icon: BookMarked,
    mobilePrimary: true,
  },
  {
    path: '/assessments',
    label: 'Quiz / Test',
    shortLabel: 'Kiểm tra',
    icon: ClipboardCheck,
    mobilePrimary: true,
  },
  { path: '/progress', label: 'Tiến độ học tập', shortLabel: 'Tiến độ', icon: BarChart3 },
  { path: '/history', label: 'Lịch sử học tập', shortLabel: 'Lịch sử', icon: History },
  { path: '/profile', label: 'Hồ sơ', shortLabel: 'Hồ sơ', icon: User },
];

function currentPageLabel(pathname: string): string {
  if (pathname === '/') return 'Tổng quan học tập';
  if (pathname.startsWith('/setup')) return 'Chọn khóa học & trình độ';
  if (pathname.startsWith('/courses')) return 'Khóa học';
  if (pathname.startsWith('/vocabulary')) return 'Sổ từ vựng & Flashcard';
  if (pathname.startsWith('/assessments')) return 'Bài tập và kiểm tra';
  if (pathname.startsWith('/results')) return 'Kết quả bài làm';
  if (pathname.startsWith('/progress')) return 'Tiến độ học tập';
  if (pathname.startsWith('/history')) return 'Lịch sử học tập';
  if (pathname.startsWith('/profile')) return 'Hồ sơ cá nhân';
  return 'Không gian học tập';
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { course, enrolledCourses, selectCourse, error: setupError } = useLearning();
  const navigate = useNavigate();
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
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

  const displayName = user?.fullName || user?.email || 'Học viên';
  const courseSubtitle =
    course?.name || (setupError ? 'Chưa tải được khóa học' : 'Chưa chọn khóa học');

  const switcher = enrolledCourses.length > 1 && (
    <label className="context-course-pill course-switcher">
      <BookOpen size={16} aria-hidden="true" />
      <select
        aria-label="Chuyển khóa học"
        value={course?.courseId}
        onChange={(event) => {
          const id = event.target.value;
          selectCourse(id);
          const path = location.pathname;
          if (path === '/assessments' || path.startsWith('/assessments/')) {
            const query = new URLSearchParams(location.search);
            query.set('courseId', id);
            navigate(`/assessments?${query}`);
          } else if (
            path.startsWith('/courses') ||
            path.startsWith('/results/') ||
            path === '/setup'
          )
            navigate(`/courses/${id}`);
        }}
      >
        {enrolledCourses.map((item) => (
          <option key={item.courseId} value={item.courseId}>
            {item.name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div
      className={`app-shell learner-shell ${collapsed ? 'sidebar-collapsed' : ''}`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menu || !menuButton.current?.getClientRects().length) return;
        setMenu(false);
        menuButton.current.focus();
      }}
    >
      <a className="skip-link" href="#main-content" onClick={() => main.current?.focus()}>
        Đến nội dung chính
      </a>

      <div className="mobile-header">
        <Link to="/" className="brand">
          <BrandMark />
        </Link>
        <div className="mobile-header-actions">
          <button
            ref={menuButton}
            type="button"
            aria-expanded={menu}
            aria-controls="learner-sidebar"
            onClick={() => setMenu(!menu)}
            className="mobile-menu-trigger"
          >
            {menu ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            <span>{menu ? 'Đóng' : 'Menu'}</span>
          </button>
        </div>
      </div>

      <aside id="learner-sidebar" className={`sidebar ${menu ? 'open' : ''}`}>
        <div className="sidebar-brand-row">
          <Link to="/" className="brand desktop-brand" title="LinguaTrack">
            <BrandMark subtitle="Không gian học tập" collapsed={collapsed} />
          </Link>
          <button
            type="button"
            className="sidebar-collapse-btn"
            aria-label={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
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

        <LayoutGroup id="learner-nav">
          <nav id="learner-navigation" aria-label="Điều hướng chính">
            {links.map(({ path, label, icon: Icon }) => (
              <NavLink
                to={path}
                key={path}
                end={path === '/'}
                title={collapsed ? label : undefined}
                className={({ isActive }) => `has-pill${isActive ? ' active' : ''}`}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  if (menu && menuButton.current?.getClientRects().length) main.current?.focus();
                  setMenu(false);
                }}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="learner-nav-pill"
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
          </nav>
        </LayoutGroup>

        <div className="sidebar-bottom">
          {!collapsed && (
            <Link
              to={course ? `/courses/${course.courseId}` : '/setup'}
              className="sidebar-course-card"
              onClick={() => setMenu(false)}
            >
              <span className="sidebar-course-icon" aria-hidden="true">
                <Compass size={16} />
              </span>
              <span className="sidebar-course-copy">
                <small>
                  {enrolledCourses.length > 1
                    ? `Đang học ${enrolledCourses.length} khóa`
                    : 'Khóa đang học'}
                </small>
                <strong>{courseSubtitle}</strong>
              </span>
            </Link>
          )}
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
            <span className="learner-context-title">{currentPageLabel(location.pathname)}</span>
          </div>
          <div className="context-bar-right">
            {switcher || (
              <Link
                to={course ? `/courses/${course.courseId}` : '/setup'}
                className="context-course-pill"
              >
                <BookOpen size={15} aria-hidden="true" />
                <span>{courseSubtitle}</span>
              </Link>
            )}
            <Dropdown
              trigger={
                <span className="learner-account">
                  <Avatar name={displayName} size="sm" />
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
                  <Link role="menuitem" className="dropdown-item" to="/profile" onClick={close}>
                    <User size={15} aria-hidden="true" />
                    Hồ sơ cá nhân
                  </Link>
                  <Link role="menuitem" className="dropdown-item" to="/courses" onClick={close}>
                    <Compass size={15} aria-hidden="true" />
                    Quản lý khóa học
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

        <main id="main-content" className="page-content" ref={main} tabIndex={-1}>
          {switcher && <div className="mobile-course-switcher">{switcher}</div>}
          <PageTransition routeKey={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh">
        {links
          .filter((item) => item.mobilePrimary)
          .map(({ path, shortLabel, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) => `mobile-bottom-link${isActive ? ' active' : ''}`}
              onClick={() => setMenu(false)}
            >
              <Icon size={20} aria-hidden={true} />
              <span>{shortLabel}</span>
            </NavLink>
          ))}
      </nav>
    </div>
  );
}
