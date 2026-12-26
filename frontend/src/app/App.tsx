import { useEffect } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { EASE_OUT_QUINT } from '../shared/ui/Motion';
import { ToastProvider } from '../shared/ui/Primitives';
import { AuthProvider, useAuth } from '../features/auth/AuthProvider';
import { AuthPage } from '../features/auth/AuthPage';
import { LearningProvider } from '../features/learning-setup/LearningProvider';
import { SetupPage } from '../features/learning-setup/SetupPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { AppLayout } from './layouts/desktop/AppLayout';
import { DashboardPage } from '../features/learning/DashboardPage';
import { CoursePage, CoursesPage } from '../features/learning/CoursesPage';
import { LessonPage } from '../features/learning/LessonPage';
import { AssessmentPage, AssessmentsPage } from '../features/assessment/AssessmentPage';
import { AttemptPage } from '../features/assessment/AttemptPage';
import { OpenAttemptsProvider } from '../features/assessment/ResumeAttemptPrompt';
import { ResultPage } from '../features/assessment/ResultPage';
import { VocabularyPage } from '../features/vocabulary/VocabularyPage';
import { HistoryPage, ProgressPage } from '../features/progress/ProgressPages';
import { Empty } from '../shared/ui/States';
import { AdminHome, AdminLayout } from '../features/admin/AdminLayout';
import { AdminPage } from '../features/admin/AdminPage';
import {
  CourseDetailPage,
  LessonDetailPage,
  ModuleDetailPage,
} from '../features/admin/CourseBuilder';
import { ImportPage } from '../features/admin/ImportPage';
import { StatisticsPage } from '../features/admin/StatisticsPage';
import { AdminAssessmentsPage } from '../features/admin/AssessmentsPage';

export function Protected({ role = 'LEARNER' }: { role?: 'LEARNER' | 'ADMIN' }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user)
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user.status !== 'ACTIVE')
    return (
      <main className="standalone-state">
        <Empty title="Tài khoản chưa sẵn sàng." />
      </main>
    );
  if (user.role !== role)
    return role === 'LEARNER' ? (
      <Navigate to="/admin" replace />
    ) : (
      <main className="standalone-state">
        <Empty title="Bạn chưa có quyền quản trị.">
          <Link className="button" to="/">
            Về không gian học
          </Link>
        </Empty>
      </main>
    );
  if (role === 'ADMIN') return <Outlet />;
  return (
    <LearningProvider key={user.userId} userId={user.userId}>
      <OpenAttemptsProvider key={user.userId}>
        <Outlet />
      </OpenAttemptsProvider>
    </LearningProvider>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: EASE_OUT_QUINT }}>
      <ToastProvider>
        <BrowserRouter>
          <ScrollToTop />
          {import.meta.env.DEV && import.meta.env.MODE === 'demo' && (
            <div className="mock-banner" role="status" aria-label="Chế độ demo">
              <strong>Bản xem thử</strong> — Bạn đang trải nghiệm dữ liệu mẫu.
            </div>
          )}
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<AuthPage />} />
              <Route path="/register" element={<AuthPage register />} />
              <Route element={<Protected role="ADMIN" />}>
                <Route path="admin" element={<AdminLayout />}>
                  <Route index element={<AdminHome />} />
                  <Route path="import" element={<ImportPage />} />
                  <Route path="statistics" element={<StatisticsPage />} />
                  <Route path="assessments" element={<AdminAssessmentsPage />} />
                  <Route path="courses/:courseId" element={<CourseDetailPage />} />
                  <Route
                    path="courses/:courseId/modules/:moduleId"
                    element={<ModuleDetailPage />}
                  />
                  <Route
                    path="courses/:courseId/modules/:moduleId/lessons/:lessonId"
                    element={<LessonDetailPage />}
                  />
                  <Route path=":kind" element={<AdminPage />} />
                </Route>
              </Route>
              <Route element={<Protected />}>
                <Route element={<AppLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="setup" element={<SetupPage />} />
                  <Route path="courses" element={<CoursesPage />} />
                  <Route path="courses/:courseId" element={<CoursePage />} />
                  <Route path="assessments" element={<AssessmentsPage />} />
                  <Route path="assessments/:assessmentId" element={<AssessmentPage />} />
                  <Route path="results/:resultId" element={<ResultPage />} />
                  <Route path="vocabulary" element={<VocabularyPage />} />
                  <Route path="progress" element={<ProgressPage />} />
                  <Route path="history" element={<HistoryPage />} />
                </Route>
                <Route path="lessons/:lessonId" element={<LessonPage />} />
                <Route path="attempts/:attemptId" element={<AttemptPage />} />
              </Route>
              <Route
                path="*"
                element={
                  <main className="standalone-state">
                    <Empty title="Không tìm thấy trang này.">
                      <Link className="button" to="/">
                        Về trang chủ
                      </Link>
                    </Empty>
                  </main>
                }
              />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  );
}
