import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import { useAuth } from '../auth/AuthProvider';
import { BrandMark, FormError } from '../../shared/ui/States';
import { EASE_OUT_QUINT, MotionLink, PageTransition, SPRING_PILL } from '../../shared/ui/Motion';

const groups = [
  {
    name: 'Tài khoản và báo cáo',
    links: [
      ['/admin/users', 'Người dùng'],
      ['/admin/statistics', 'Thống kê'],
    ],
  },
  {
    name: 'Khóa học và học liệu',
    links: [
      ['/admin/courses', 'Khóa học'],
      ['/admin/modules', 'Module'],
      ['/admin/lessons', 'Bài học'],
      ['/admin/vocabulary', 'Từ vựng'],
      ['/admin/learning-contents', 'Học liệu'],
      ['/admin/import', 'Import dữ liệu'],
    ],
  },
  {
    name: 'Bài luyện tập và kiểm tra',
    links: [['/admin/assessments', 'Bài luyện tập và kiểm tra']],
  },
];
export const adminLinks = groups.flatMap(({ links }) => links);

export function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menu, setMenu] = useState(false);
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
  return (
    <div
      className="app-shell admin-shell"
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
          className="text-button"
          aria-expanded={menu}
          aria-controls="admin-sidebar"
          onClick={() => setMenu(!menu)}
        >
          {menu ? 'Đóng' : 'Menu'}
        </button>
      </div>
      <aside id="admin-sidebar" className={`sidebar ${menu ? 'open' : ''}`}>
        <Link className="brand desktop-brand" to="/admin">
          <BrandMark subtitle="Không gian quản trị" />
        </Link>
        <LayoutGroup id="admin-nav">
          <nav id="admin-navigation" aria-label="Điều hướng quản trị">
            <NavLink
              to="/admin"
              end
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
                  <span className="nav-link-content">Tổng quan</span>
                </>
              )}
            </NavLink>
            {adminLinks.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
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
                    <span className="nav-link-content">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </LayoutGroup>
        <button type="button" className="logout" disabled={busy} onClick={() => void signOut()}>
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11 4H5v16h6M10 12h10m-4-4 4 4-4 4" />
          </svg>
          {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </button>
        <FormError error={error} />
      </aside>
      <div className="workspace">
        <header className="context-bar">
          <span className="learner-context-title">Không gian quản trị</span>
          <div className="learner-account">
            <span className="learner-avatar" aria-hidden="true">
              {(user?.fullName || user?.email || 'Q').slice(0, 1).toUpperCase()}
            </span>
            <span>
              {user?.fullName || user?.email}
              <small>Quản trị viên</small>
            </span>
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
  return (
    <>
      <header className="page-heading">
        <h1>Tổng quan quản trị</h1>
        <p className="muted">Quản lý tài khoản, nội dung học và kết quả học tập.</p>
      </header>
      {groups.map(({ name, links }, groupIndex) => (
        <section key={name} className="admin-home-section stack">
          <h2>{name}</h2>
          <div className="admin-home-grid">
            {links.map(([to, label], itemIndex) => (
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
                <strong>{label}</strong>
                <span className="purple" aria-hidden="true">
                  →
                </span>
              </MotionLink>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
