import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import { useAuth } from '../../../features/auth/AuthProvider';
import { useLearning } from '../../../features/learning-setup/LearningProvider';
import { BrandMark, FormError } from '../../../shared/ui/States';
import { PageTransition, SPRING_PILL } from '../../../shared/ui/Motion';

function NavIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const links: [string, string, ReactNode][] = [
  [
    '/',
    'Trang chủ',
    <NavIcon key="home">
      <path d="M3 2.25H6.75C7.16421 2.25 7.5 2.58579 7.5 3V8.25C7.5 8.66421 7.16421 9 6.75 9H3C2.58579 9 2.25 8.66421 2.25 8.25V3C2.25 2.58579 2.58579 2.25 3 2.25ZM11.25 2.25H15C15.4142 2.25 15.75 2.58579 15.75 3V5.25C15.75 5.66421 15.4142 6 15 6H11.25C10.8358 6 10.5 5.66421 10.5 5.25V3C10.5 2.58579 10.8358 2.25 11.25 2.25ZM11.25 9H15C15.4142 9 15.75 9.33579 15.75 9.75V15C15.75 15.4142 15.4142 15.75 15 15.75H11.25C10.8358 15.75 10.5 15.4142 10.5 15V9.75C10.5 9.33579 10.8358 9 11.25 9ZM3 12H6.75C7.16421 12 7.5 12.3358 7.5 12.75V15C7.5 15.4142 7.16421 15.75 6.75 15.75H3C2.58579 15.75 2.25 15.4142 2.25 15V12.75C2.25 12.3358 2.58579 12 3 12Z" />
    </NavIcon>,
  ],
  [
    '/courses',
    'Khóa học',
    <NavIcon key="courses">
      <path d="M9 5.25V15.75M9 5.25C9 4.45435 8.6839 3.69129 8.12125 3.12868C7.5586 2.56607 6.79547 2.25 5.99976 2.25H2.24946C1.83525 2.25 1.4994 2.58579 1.4994 3V12.75C1.4994 13.1642 1.83525 13.5 2.24946 13.5H6.74982C7.99246 13.5 9 14.5074 9 15.75M9 5.25C9 4.45435 9.3161 3.69129 9.87875 3.12868C10.4414 2.56607 11.2045 2.25 12.0002 2.25H15.7505C16.1647 2.25 16.5006 2.58579 16.5006 3V12.75C16.5006 13.1642 16.1647 13.5 15.7505 13.5H11.2502C10.0075 13.5 9 14.5074 9 15.75" />
    </NavIcon>,
  ],
  [
    '/progress',
    'Tiến độ học tập',
    <NavIcon key="progress">
      <path d="M3.75 15.75V11.25M9 15.75V6.75M14.25 15.75V2.25" />
    </NavIcon>,
  ],
  [
    '/vocabulary',
    'Từ vựng của tôi',
    <NavIcon key="vocabulary">
      <path d="M3.75 6L5.625 7.875M5.625 7.875L8.25 10.5M5.625 7.875L3 10.5M5.625 7.875L7.5 6L9 3.75M9 3.75H1.5M9 3.75H10.5M5.25 1.5H6M9 16.5L10.5 13.5L12.75 9L15 13.5L16.5 16.5M15 13.5H10.5" />
    </NavIcon>,
  ],
  [
    '/history',
    'Lịch sử học tập',
    <NavIcon key="history">
      <path d="M2.25 9C2.25 12.7279 5.27208 15.75 9 15.75C12.7279 15.75 15.75 12.7279 15.75 9C15.75 5.27208 12.7279 2.25 9 2.25C7.05 2.25 5.29 3.08 4.06 4.4L2.25 6.25M2.25 2.75V6.25H5.75M9 5.25V9L11.75 10.5" />
    </NavIcon>,
  ],
  [
    '/assessments',
    'Quiz / Test',
    <NavIcon key="assessments">
      <rect x="2.75" y="2.75" width="12.5" height="12.5" rx="2.5" />
      <path d="M6.25 9.25L8.25 11.25L12 7" />
    </NavIcon>,
  ],
  [
    '/profile',
    'Hồ sơ',
    <NavIcon key="profile">
      <circle cx="9" cy="6" r="2.75" />
      <path d="M3.75 15.5C3.75 12.8766 6.10051 10.75 9 10.75C11.8995 10.75 14.25 12.8766 14.25 15.5" />
    </NavIcon>,
  ],
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { course, error: setupError } = useLearning();
  const location = useLocation();
  const [menu, setMenu] = useState(false);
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
  return (
    <div
      className="app-shell learner-shell"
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
        <button
          ref={menuButton}
          aria-expanded={menu}
          aria-controls="learner-sidebar"
          onClick={() => setMenu(!menu)}
          className="text-button"
        >
          {menu ? 'Đóng' : 'Menu'}
        </button>
      </div>
      <aside id="learner-sidebar" className={`sidebar ${menu ? 'open' : ''}`}>
        <Link to="/" className="brand desktop-brand">
          <BrandMark subtitle="Không gian học tập" />
        </Link>
        <LayoutGroup id="learner-nav">
          <nav id="learner-navigation" aria-label="Điều hướng chính">
            {links.map(([path, label, icon]) => (
              <NavLink
                to={path}
                key={path}
                end={path === '/'}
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
                      {icon}
                      <span>{label}</span>
                    </span>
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
          <span className="learner-context-title">Không gian học tập</span>
          <Link to="/profile" className="learner-account">
            <span className="learner-avatar" aria-hidden="true">
              {(user?.fullName || user?.email || 'H').slice(0, 1).toUpperCase()}
            </span>
            <span>
              {user?.fullName || user?.email}
              <small>
                {course?.name || (setupError ? 'Chưa tải được khóa học' : 'Chưa chọn khóa học')}
              </small>
            </span>
          </Link>
        </header>
        <main id="main-content" className="page-content" ref={main} tabIndex={-1}>
          <PageTransition routeKey={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
