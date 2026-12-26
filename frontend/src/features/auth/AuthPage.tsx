import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api } from '../../shared/api/platform';
import { FormError } from '../../shared/ui/States';
import { AuthHeroIllustration, LinguaTrackLogo } from '../../shared/ui/Illustrations';
import { EASE_OUT_QUINT } from '../../shared/ui/Motion';
import { useAuth } from './AuthProvider';
import {
  validateRegistration,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_BYTES,
  PASSWORD_HINT,
} from './validation';

const BENEFITS = [
  {
    icon: BookOpen,
    title: 'Lộ trình bài bản theo chủ đề',
    description: 'Từ vựng, ngữ pháp, luyện nghe, đọc hiểu và bài tập cuối bài gắn kết liền mạch.',
  },
  {
    icon: History,
    title: 'Lưu giữ trọn vẹn lịch sử học',
    description: 'Chuyển khóa học hoặc trình độ bất cứ lúc nào mà không mất kết quả hay sổ từ.',
  },
  {
    icon: BarChart3,
    title: 'Đo lường tiến độ rõ ràng',
    description: 'Theo dõi tỷ lệ hoàn thành bài học và điểm luyện tập chính xác theo thời gian.',
  },
] as const;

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
      setError(new Error(validation));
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
              <small>English Learning Studio</small>
            </span>
          </Link>

          <div className="auth-message">
            <p className="eyebrow">HỌC TIẾNG ANH CÓ HỆ THỐNG</p>
            <h2>Từng bài học rõ ràng. Mỗi tiến bộ đều được ghi nhận.</h2>
            <p>
              Không gian học tiếng Anh hiện đại giúp bạn làm chủ từ vựng, rèn luyện kỹ năng và theo
              sát tiến trình của riêng mình.
            </p>
          </div>

          <div className="auth-visual-frame">
            <AuthHeroIllustration />
          </div>

          <div className="auth-benefits">
            {BENEFITS.map(({ icon: Icon, title, description }, index) => (
              <motion.div
                className="auth-benefit"
                key={title}
                initial={{ opacity: 0.92, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.24, delay: index * 0.06, ease: EASE_OUT_QUINT }}
              >
                <span className="auth-benefit-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
        <small className="auth-copyright">
          © 2026 LinguaTrack · Nền tảng học tiếng Anh trực tuyến
        </small>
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
          <div className="auth-form-header">
            <span className="auth-pill">
              <ShieldCheck size={14} aria-hidden="true" />
              {register ? 'Đăng ký học viên mới' : 'Đăng nhập an toàn'}
            </span>
            <h1>{register ? 'Tạo tài khoản học viên' : 'Chào mừng trở lại.'}</h1>
            <p className="muted">
              {register
                ? 'Tạo tài khoản để học và theo dõi tiến độ của bạn.'
                : 'Đăng nhập bằng tài khoản của bạn để vào LinguaTrack.'}
            </p>
          </div>

          {!register && location.state?.registered && (
            <p className="notice success" role="status">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>Tài khoản đã được tạo. Bạn có thể đăng nhập ngay.</span>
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
                    {byteCount > MAX_PASSWORD_BYTES
                      ? `Mật khẩu không được vượt quá ${MAX_PASSWORD_BYTES} byte UTF-8.`
                      : PASSWORD_HINT}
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
