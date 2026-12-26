import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Compass, Mail, Save, User } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useLearning } from '../learning-setup/LearningProvider';
import { UserFacingError, writeFailure } from '../../shared/ui/messages';
import { api } from '../../shared/api/platform';
import { FormError, PageHeading, useFieldFeedback } from '../../shared/ui/States';
import { Avatar, Badge, useToast } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT } from '../../shared/ui/Motion';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { course, enrolledCourses } = useLearning();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const feedback = useFieldFeedback(error, ['fullName']);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fullName = String(new FormData(event.currentTarget).get('fullName') || '').trim();
    if ([...fullName].length > 100) {
      setError(new UserFacingError('Họ tên không được vượt quá 100 ký tự.', 'fullName'));
      return;
    }
    setBusy(true);
    setError(undefined);

    try {
      setUser(await api.updateProfile(fullName || null));

      toast.push('Đã cập nhật hồ sơ.', 'success');
    } catch (e) {
      setError(writeFailure(e, 'việc cập nhật hồ sơ'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading title="Hồ sơ học viên" />

      <div className="profile-grid">
        <motion.section
          className="panel profile-identity-card stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0, ease: EASE_OUT_QUINT }}
        >
          <Avatar name={user?.fullName || user?.email} size="lg" />
          <div className="stack profile-identity-copy">
            <h2>{user?.fullName || 'Học viên'}</h2>
          </div>
          <div className="inline-actions">
            {user?.fullName && <Badge tone="primary">Học viên</Badge>}
            <Badge tone={user?.status === 'ACTIVE' ? 'success' : 'error'}>
              {user?.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã chặn'}
            </Badge>
          </div>
        </motion.section>

        <motion.section
          className="panel stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05, ease: EASE_OUT_QUINT }}
        >
          <h2>Thông tin cơ bản</h2>
          <form onChange={() => setError(undefined)} onSubmit={save} className="stack">
            <div className="field-group">
              <label htmlFor={feedback.props('fullName').id}>Họ tên</label>
              <div className="input-shell">
                <User size={17} className="input-icon" aria-hidden="true" />
                <input
                  {...feedback.props('fullName')}
                  name="fullName"
                  defaultValue={user?.fullName || ''}
                  autoComplete="name"
                  placeholder="Nhập họ tên hiển thị"
                  maxLength={100}
                />
              </div>
              {feedback.hint('fullName')}
            </div>

            <div className="field-group">
              <label htmlFor="profile-email">Email</label>
              <div className="input-shell">
                <Mail size={17} className="input-icon" aria-hidden="true" />
                <input id="profile-email" value={user?.email || ''} readOnly />
              </div>
            </div>

            <FormError error={feedback.summary} />

            <button type="submit" disabled={busy} className="button">
              <Save size={16} aria-hidden="true" />
              {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </form>
        </motion.section>
      </div>

      <motion.section
        className="panel profile-course-card"
        initial={{ opacity: 0.92, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.1, ease: EASE_OUT_QUINT }}
      >
        <div className="between">
          <div className="stack">
            <h2>Khóa học của tôi ({enrolledCourses.length})</h2>
            <div className="inline-actions">
              <strong className="profile-course-name">
                {course?.name || 'Chưa chọn khóa học'}
              </strong>
            </div>
          </div>
          <Link className="button secondary" to="/courses">
            <Compass size={16} aria-hidden="true" />
            Quản lý khóa học
          </Link>
        </div>
      </motion.section>
    </>
  );
}
