import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { UserFacingError } from '../../shared/ui/messages';
import { api } from '../../shared/api/platform';
import { FormError } from '../../shared/ui/States';
import { AuthHeroIllustration, LinguaTrackLogo } from '../../shared/ui/Illustrations';
import { EASE_OUT_QUINT } from '../../shared/ui/Motion';
import { notifySessionChange } from './session';
import { useAuth } from './AuthProvider';
import {
  validateRegistration,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_BYTES,
  PASSWORD_HINT,
  PASSWORD_TOO_LONG,
} from './validation';

export function AuthPage({ register = false }: { register?: boolean }) {
  const { user, setUser } = useAuth();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const from = location.state?.from;
  const returnTo =
    typeof from === 'string' &&
    from.startsWith('/') &&
    !from.startsWith('//') &&
    !/^\/(login|register)/.test(from)
      ? from
      : '/';

  if (user)
    return (
      <Navigate
        to={user.role === 'ADMIN' && !returnTo.startsWith('/admin') ? '/admin' : returnTo}
        replace
      />
    );

  const charCount = [...passwordDraft].length;
  const byteCount = new TextEncoder().encode(passwordDraft).length;
  const passwordValid = charCount >= MIN_PASSWORD_LENGTH && byteCount <= MAX_PASSWORD_BYTES;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim().toLowerCase();
    const password = String(form.get('password'));
    const fullName = String(form.get('fullName') || '').trim();
    const validation = register
      ? validateRegistration(email, password, String(form.get('confirmation')), fullName)
      : undefined;
    if (validation) {
      setError(new UserFacingError(validation));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      if (register) {
        await api.register({ email, password, fullName: fullName || null });
        navigate('/login', { replace: true, state: { registered: true } });
      } else {
        const result = await api.login({ email, password });
        setUser(result.user);
        notifySessionChange();
        navigate(
          result.user.role === 'ADMIN' && !returnTo.startsWith('/admin') ? '/admin' : returnTo,
          { replace: true },
        );
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={`auth-page ${register ? 'registration' : ''}`}>
      <aside className="brand-story">
        <div className="auth-intro">
          <Link className="brand auth-brand" to="/login">
            <LinguaTrackLogo size={40} />
            <span className="auth-brand-text">
              <strong>LinguaTrack</strong>
              <small>Học tiếng Anh trực tuyến</small>
            </span>
          </Link>

          <div className="auth-visual-frame">
            <AuthHeroIllustration />
          </div>
        </div>
        <small className="auth-copyright">© 2026 LinguaTrack</small>
      </aside>

      <section className="auth-area">
        <motion.div
          key={register ? 'register' : 'login'}
          className="auth-form-wrap"
          initial={{ opacity: 0.92, y: 10 }}
          animate={
            error ? { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] } : { opacity: 1, y: 0, x: 0 }
          }
          transition={{ duration: 0.24, ease: EASE_OUT_QUINT }}
        >
          <h1>{register ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>

          {!register && location.state?.registered && (
            <p className="notice success" role="status">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>Đã tạo tài khoản. Vui lòng đăng nhập.</span>
            </p>
          )}

          <form onSubmit={submit} aria-busy={busy} className="auth-form">
            {register && (
              <div className="field-group">
                <label htmlFor="auth-fullname">Họ tên (không bắt buộc)</label>
                <div className="input-shell">
                  <User size={17} className="input-icon" aria-hidden="true" />
                  <input
                    id="auth-fullname"
                    name="fullName"
                    autoComplete="name"
                    placeholder="Nguyễn Văn A"
                    maxLength={100}
                  />
                </div>
              </div>
            )}

            <div className="field-group">
              <label htmlFor="auth-email">Email</label>
              <div className="input-shell">
                <Mail size={17} className="input-icon" aria-hidden="true" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  placeholder="ban@example.com"
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="auth-password">Mật khẩu</label>
              <div className="input-shell has-trailing">
                <Lock size={17} className="input-icon" aria-hidden="true" />
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={register ? 'new-password' : 'current-password'}
                  placeholder={
                    register ? `Tối thiểu ${MIN_PASSWORD_LENGTH} ký tự` : 'Nhập mật khẩu'
                  }
                  aria-describedby={register ? 'password-help' : undefined}
                  onChange={register ? (e) => setPasswordDraft(e.target.value) : undefined}
                />
                <button
                  type="button"
                  className="input-trailing-btn"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? (
                    <EyeOff size={17} aria-hidden="true" />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
              {register && (
                <div className="password-meter-wrap">
                  {passwordDraft.length > 0 && (
                    <div className="password-meter-bar" aria-hidden="true">
                      <span
                        className={`password-meter-fill ${
                          byteCount > MAX_PASSWORD_BYTES ? 'error' : passwordValid ? 'good' : 'warn'
                        }`}
                        style={{
                          width: `${Math.min(100, (charCount / MIN_PASSWORD_LENGTH) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                  <small
                    id="password-help"
                    className={byteCount > MAX_PASSWORD_BYTES ? 'text-error' : ''}
                  >
                    {byteCount > MAX_PASSWORD_BYTES ? PASSWORD_TOO_LONG : PASSWORD_HINT}
                    {passwordDraft.length > 0 ? ` (${charCount} ký tự)` : ''}
                  </small>
                </div>
              )}
            </div>

            {register && (
              <div className="field-group">
                <label htmlFor="auth-confirmation">Xác nhận mật khẩu</label>
                <div className="input-shell has-trailing">
                  <Lock size={17} className="input-icon" aria-hidden="true" />
                  <input
                    id="auth-confirmation"
                    name="confirmation"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                  />
                  <button
                    type="button"
                    className="input-trailing-btn"
                    aria-label={showConfirm ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'}
                    onClick={() => setShowConfirm((v) => !v)}
                  >
                    {showConfirm ? (
                      <EyeOff size={17} aria-hidden="true" />
                    ) : (
                      <Eye size={17} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <FormError error={error} />

            <button className="button auth-submit" type="submit" disabled={busy}>
              {busy ? (
                <>
                  <span className="spinner spinner-light" aria-hidden="true" />
                  Đang xử lý…
                </>
              ) : (
                <>
                  {register ? 'Tạo tài khoản' : 'Đăng nhập'}
                  <ArrowRight size={17} aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <div className="auth-footer-switch">
            <Link to={register ? '/login' : '/register'}>
              {register ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
            </Link>
          </div>
        </motion.div>
      </section>
    </main>
  );
}
