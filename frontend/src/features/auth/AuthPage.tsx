import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { api } from '../../shared/api/platform';
import { FormError } from '../../shared/ui/States';
import { EASE_OUT_QUINT } from '../../shared/ui/Motion';
import { useAuth } from './AuthProvider';
import { validateRegistration } from './validation';
import routeIcon from '../../assets/figma-auth/route.svg';
import historyIcon from '../../assets/figma-auth/history.svg';
import progressIcon from '../../assets/figma-auth/progress.svg';

export function AuthPage({ register = false }: { register?: boolean }) {
  const { user, setUser } = useAuth();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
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
            <span className="auth-brand-mark">L</span>
            <span>LinguaTrack</span>
          </Link>
          <div className="auth-message">
            <p className="eyebrow">HỌC TIẾNG ANH CÓ HỆ THỐNG</p>
            <h2>Từng bài học rõ ràng. Mỗi tiến bộ đều được ghi nhận.</h2>
            <p>
              Không gian học tập tập trung giúp bạn theo dõi khóa học, luyện tập và ôn lại kiến
              thức.
            </p>
          </div>
          <div className="auth-benefits">
            {[
              [
                routeIcon,
                'Lộ trình mạch lạc',
                'Theo dõi bài học, bài tập và đánh giá trong một luồng nhất quán.',
              ],
              [
                historyIcon,
                'Lịch sử được lưu giữ',
                'Lịch sử các khóa học trước đây luôn được giữ lại khi bạn thay đổi lựa chọn học.',
              ],
              [
                progressIcon,
                'Tiến độ dễ hiểu',
                'Tập trung vào kết quả học tập, không có yếu tố xếp hạng.',
              ],
            ].map(([icon, title, description], index) => (
              <motion.div
                className="auth-benefit"
                key={title}
                initial={{ opacity: 0.92, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.24, delay: index * 0.06, ease: EASE_OUT_QUINT }}
              >
                <span className="auth-benefit-icon">
                  <img src={icon} alt="" />
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
        <small className="auth-copyright">© 2026 LinguaTrack • Đồ án phần mềm đại học</small>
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
          <h1>{register ? 'Tạo tài khoản học viên' : 'Chào mừng trở lại.'}</h1>
          <p className="muted">
            {register
              ? 'Tạo tài khoản để học và theo dõi tiến độ của bạn.'
              : 'Đăng nhập bằng tài khoản của bạn để vào LinguaTrack.'}
          </p>
          {!register && location.state?.registered && (
            <p className="notice success" role="status">
              Tài khoản đã được tạo. Bạn có thể đăng nhập ngay.
            </p>
          )}
          <form onSubmit={submit} aria-busy={busy}>
            {register && (
              <label>
                Họ tên (không bắt buộc)
                <input name="fullName" autoComplete="name" placeholder="Tên của bạn" />
              </label>
            )}
            <label>
              Email
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="ban@example.com"
              />
            </label>
            <label>
              Mật khẩu
              <input
                name="password"
                type="password"
                required
                autoComplete={register ? 'new-password' : 'current-password'}
                placeholder={register ? 'Tối thiểu 15 ký tự' : 'Nhập mật khẩu'}
                aria-describedby={register ? 'password-help' : undefined}
              />
            </label>
            {register && (
              <>
                <small id="password-help">
                  Ít nhất 15 ký tự Unicode, tối đa 72 byte UTF-8. Mật khẩu được giữ nguyên khoảng
                  trắng.
                </small>
                <label>
                  Xác nhận mật khẩu
                  <input
                    name="confirmation"
                    type="password"
                    required
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                  />
                </label>
              </>
            )}
            <FormError error={error} />
            <button className="button" type="submit" disabled={busy}>
              {busy ? 'Đang xử lý…' : register ? 'Tạo tài khoản →' : 'Đăng nhập →'}
            </button>
          </form>
          <Link to={register ? '/login' : '/register'}>
            {register ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
          </Link>
        </motion.div>
      </section>
    </main>
  );
}
