import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '../auth/AuthProvider';
import { useLearning } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import { FormError, PageHeading } from '../../shared/ui/States';
import { EASE_OUT_QUINT } from '../../shared/ui/Motion';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { course } = useLearning();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [success, setSuccess] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fullName = String(new FormData(event.currentTarget).get('fullName') || '').trim();
    if ([...fullName].length > 100) {
      setError(new Error('Họ tên không được vượt quá 100 ký tự.'));
      return;
    }
    setBusy(true);
    setError(undefined);
    setSuccess(false);
    try {
      setUser(await api.updateProfile(fullName || null));
      setSuccess(true);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading title="Hồ sơ học viên">
        Quản lý thông tin cơ bản và thiết lập học hiện tại.
      </PageHeading>
      <div className="profile-grid">
        <motion.section
          className="panel stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0, ease: EASE_OUT_QUINT }}
        >
          <div className="profile-avatar" aria-hidden="true">
            {(user?.fullName || user?.email || 'H').slice(0, 1).toUpperCase()}
          </div>
          <h2>{user?.fullName || 'Học viên'}</h2>
          <p className="muted">{user?.email}</p>
          <span className="badge">Learner</span>
        </motion.section>
        <motion.section
          className="panel stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05, ease: EASE_OUT_QUINT }}
        >
          <h2>Thông tin cơ bản</h2>
          <form onSubmit={save} className="stack">
            <label>
              Họ tên
              <input name="fullName" defaultValue={user?.fullName || ''} autoComplete="name" />
            </label>
            <label>
              Email
              <input value={user?.email || ''} readOnly />
            </label>
            <div className="read-only-fields">
              <span>Vai trò: {user?.role}</span>
              <span>Trạng thái: {user?.status}</span>
            </div>
            <FormError error={error} />
            {success && (
              <motion.p
                role="status"
                className="notice success"
                initial={{ opacity: 0.9, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: EASE_OUT_QUINT }}
              >
                Đã cập nhật hồ sơ.
              </motion.p>
            )}
            <button type="submit" disabled={busy} className="button">
              {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </form>
        </motion.section>
      </div>
      <motion.section
        className="panel stack"
        initial={{ opacity: 0.92, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.1, ease: EASE_OUT_QUINT }}
      >
        <h2>Khóa học & trình độ hiện tại</h2>
        <p>{course?.name || 'Chưa chọn khóa học'}</p>
        <Link className="button secondary" to="/setup">
          Cập nhật lựa chọn
        </Link>
        <p className="muted">
          Thay đổi khóa học hoặc trình độ không làm mất lịch sử học tập trước đó.
        </p>
      </motion.section>
    </>
  );
}
