import { Fragment, useRef, useState } from 'react';
import type { ComponentType, MouseEvent } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  BarChart3,
  ChevronDown,
  ClipboardCheck,
  FileUp,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { BrandMark, FormError } from '../../shared/ui/States';
import { Avatar, Badge, Breadcrumb, Dropdown } from '../../shared/ui/Primitives';
import { PageTransition, SPRING_PILL } from '../../shared/ui/Motion';

export { AdminHome } from './Overview';

interface AdminNavEntry {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  groupHeading?: string;
}

const navEntries: AdminNavEntry[] = [
  { to: '/admin/users', label: 'Người dùng', icon: Users, groupHeading: 'Tài khoản và báo cáo' },
  { to: '/admin/statistics', label: 'Thống kê', icon: BarChart3 },
  {
    to: '/admin/courses',
    label: 'Khóa học',
    icon: GraduationCap,
    groupHeading: 'Khóa học và học liệu',
  },
  { to: '/admin/import', label: 'Nhập dữ liệu', icon: FileUp },
  {
    to: '/admin/assessments',
    label: 'Bài tập và kiểm tra',
    icon: ClipboardCheck,
    groupHeading: 'Đánh giá',
  },
];

export const adminLinks: [string, string][] = navEntries.map(({ to, label }) => [to, label]);

const legacyTitles: Record<string, string> = {
  '/admin/modules': 'Chủ đề',
  '/admin/lessons': 'Bài học',
  '/admin/vocabulary': 'Từ vựng',
  '/admin/learning-contents': 'Học liệu',
};

function breadcrumbItems(pathname: string) {
  if (pathname === '/admin' || pathname === '/admin/') {
    return [{ label: 'Tổng quan quản trị' }];
  }
  const base = [{ label: 'Quản trị', to: '/admin' }];
  if (pathname === '/admin/courses' || pathname.startsWith('/admin/courses/')) {
    return [
      ...base,
      { label: 'Khóa học', to: pathname === '/admin/courses' ? undefined : '/admin/courses' },
    ];
  }
  const matched =
    legacyTitles[pathname] ?? adminLinks.find(([to]) => pathname === to)?.[1] ?? 'Tổng quan';
  return [...base, { label: matched }];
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
      <a className="skip-link" href="#main-content" onClick={() => main.current?.focus()}>
        Đến nội dung chính
      </a>

      <div className="mobile-header">
        <Link className="brand" to="/admin" onClick={navigate}>
          <BrandMark />
        </Link>
        <div className="mobile-header-actions">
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
      </div>

      <aside id="admin-sidebar" className={`sidebar ${menu ? 'open' : ''}`}>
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

            {navEntries.map(({ to, label, icon: Icon, groupHeading }) => (
              <Fragment key={to}>
                {groupHeading && !collapsed && (
                  <span className="sidebar-group-label">{groupHeading}</span>
                )}
                <NavLink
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
              </Fragment>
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
            <Breadcrumb items={breadcrumbItems(location.pathname)} />
          </div>
          <div className="context-bar-right">
            {displayName !== 'Quản trị viên' && (
              <Badge tone="primary" className="admin-role-pill">
                <Shield size={13} aria-hidden="true" />
                Quản trị viên
              </Badge>
            )}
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
                    to="/admin/courses"
                    onClick={close}
                  >
                    <GraduationCap size={15} aria-hidden="true" />
                    Quản lý khóa học
                  </Link>
                  <Link
                    role="menuitem"
                    className="dropdown-item"
                    to="/admin/statistics"
                    onClick={close}
                  >
                    <BarChart3 size={15} aria-hidden="true" />
                    Báo cáo thống kê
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
