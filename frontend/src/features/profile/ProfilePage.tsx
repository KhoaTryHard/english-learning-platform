import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Info,
  Mail,
  Save,
  User,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useLearning } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { FormError, PageHeading } from '../../shared/ui/States';
import { Avatar, Badge, useToast } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT } from '../../shared/ui/Motion';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { setup, course, enrolledCourses } = useLearning();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [success, setSuccess] = useState(false);

  const courseId = setup?.courseId;
  const levels = useResource(
    useCallback(
      (signal: AbortSignal) =>
        courseId ? api.levels(courseId, signal).catch(() => []) : Promise.resolve([]),
      [courseId],
    ),
  );
  const currentLevel = levels.data?.find((l) => l.levelId === setup?.levelId);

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
      toast.push('Đã cập nhật hồ sơ cá nhân.', 'success');
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading eyebrow="TÀI KHOẢN CÁ NHÂN" title="Hồ sơ học viên">
        Quản lý thông tin cơ bản và thiết lập học hiện tại.
      </PageHeading>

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
            <p className="muted">{user?.email}</p>
          </div>
          <div className="inline-actions">
            <Badge tone="primary">Học viên</Badge>
            <Badge tone={user?.status === 'ACTIVE' ? 'success' : 'error'}>
              {user?.status === 'ACTIVE' ? 'Đang hoạt động' : user?.status}
            </Badge>
          </div>
          <hr />
          <div className="profile-meta-list">
            <div>
              <BookOpen size={15} aria-hidden="true" />
              <span>Khóa học: {course?.name || 'Chưa chọn'}</span>
            </div>
            {currentLevel && (
              <div>
                <GraduationCap size={15} aria-hidden="true" />
                <span>Trình độ: {currentLevel.name}</span>
              </div>
            )}
          </div>
        </motion.section>

        <motion.section
          className="panel stack"
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05, ease: EASE_OUT_QUINT }}
        >
          <h2>Thông tin cơ bản</h2>
          <form onSubmit={save} className="stack">
            <div className="field-group">
              <label htmlFor="profile-fullname">Họ tên</label>
              <div className="input-shell">
                <User size={17} className="input-icon" aria-hidden="true" />
                <input
                  id="profile-fullname"
                  name="fullName"
                  defaultValue={user?.fullName || ''}
                  autoComplete="name"
                  placeholder="Nhập họ tên hiển thị"
                  maxLength={100}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="profile-email">Email</label>
              <div className="input-shell">
                <Mail size={17} className="input-icon" aria-hidden="true" />
                <input id="profile-email" value={user?.email || ''} readOnly />
              </div>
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
                <CheckCircle2 size={17} aria-hidden="true" />
                <span>Đã cập nhật hồ sơ.</span>
              </motion.p>
            )}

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
              {currentLevel && <Badge tone="accent">Trình độ {currentLevel.name}</Badge>}
            </div>
            <p className="muted profile-course-note">
              <Info size={15} aria-hidden="true" />
              <span>Mỗi khóa có trình độ riêng. Bạn có thể thay đổi bất cứ lúc nào.</span>
            </p>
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
