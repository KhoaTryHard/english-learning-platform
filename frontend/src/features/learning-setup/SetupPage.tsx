import { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import { ArrowRight, Check, GraduationCap, Info } from 'lucide-react';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { CourseCoverArt } from '../../shared/ui/Illustrations';
import { SPRING_PILL } from '../../shared/ui/Motion';
import { useLearning } from './LearningProvider';

export function SetupPage() {
  const { setup, courses, loading, error, refresh, enrollments, saveEnrollment } = useLearning();
  const [params] = useSearchParams();
  const [selectedCourse, setSelectedCourse] = useState<string>();
  const [selectedLevel, setSelectedLevel] = useState<string>();
  const requestedCourse = params.get('courseId');
  const courseId =
    selectedCourse ??
    (courses?.some((course) => course.courseId === requestedCourse)
      ? requestedCourse
      : setup?.courseId) ??
    '';
  const enrollment = enrollments.find((item) => item.courseId === courseId);
  const levelId = selectedLevel ?? enrollment?.levelId ?? '';
  const loadLevels = useCallback(
    (signal: AbortSignal) => (courseId ? api.levels(courseId, signal) : Promise.resolve([])),
    [courseId],
  );
  const levels = useResource(loadLevels);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<unknown>();
  const navigate = useNavigate();

  async function save() {
    if (!courseId || !levels.data?.some((l) => l.levelId === levelId) || busy) return;
    setBusy(true);
    setSaveError(undefined);
    try {
      await saveEnrollment({ courseId, levelId });
      navigate(`/courses/${courseId}`);
    } catch (e) {
      setSaveError(e);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={refresh} />;

  const activeCourseName = courses?.find((c) => c.courseId === courseId)?.name;

  return (
    <>
      <PageHeading eyebrow="THIẾT LẬP HỌC TẬP" title="Chọn khóa học và trình độ">
        Bạn có thể học nhiều khóa song song. Mỗi khóa có trình độ và tiến độ riêng.
      </PageHeading>

      {!courses?.length ? (
        <Empty title="Chưa có khóa học khả dụng.">
          <p className="muted">Hãy quay lại khi nội dung được công bố.</p>
        </Empty>
      ) : (
        <div className="setup-flow stack">
          <section className="stack">
            <div className="setup-step-heading">
              <span className="setup-step-num">1</span>
              <div>
                <h2>Chọn khóa học</h2>
                <p className="muted">Chọn một khóa để tham gia hoặc cập nhật trình độ.</p>
              </div>
            </div>

            <fieldset className="choice-grid" disabled={busy}>
              <legend className="sr-only">Chọn khóa học</legend>
              <LayoutGroup id="setup-courses">
                {courses.map((course, index) => {
                  const selected = courseId === course.courseId;
                  return (
                    <motion.label
                      key={course.courseId}
                      className={`course-choice ${selected ? 'selected' : ''}`}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.99 }}
                    >
                      {selected && (
                        <motion.span
                          layoutId="setup-course-ring"
                          className="choice-active-ring"
                          aria-hidden="true"
                          transition={SPRING_PILL}
                        />
                      )}
                      <input
                        type="radio"
                        name="course"
                        value={course.courseId}
                        checked={selected}
                        onChange={() => {
                          setSaveError(undefined);
                          setSelectedCourse(course.courseId);
                          setSelectedLevel(undefined);
                        }}
                      />
                      <CourseCoverArt index={index} label={selected ? 'Đã chọn' : undefined} />
                      <div className="course-choice-body">
                        <div className="between">
                          <h3>{course.name}</h3>
                          <span
                            className={`choice-check ${selected ? 'checked' : ''}`}
                            aria-hidden="true"
                          >
                            {selected && <Check size={14} />}
                          </span>
                        </div>
                        <p className="muted">
                          {enrollments.some((e) => e.courseId === course.courseId)
                            ? 'Đang học'
                            : 'Chưa tham gia'}
                        </p>
                        <span className={`choice-cta ${selected ? 'selected' : ''}`}>
                          {selected ? 'Đã chọn khóa học này' : 'Chọn khóa học này'}
                        </span>
                      </div>
                    </motion.label>
                  );
                })}
              </LayoutGroup>
            </fieldset>
          </section>

          <section className="panel stack setup-level-panel">
            <div className="setup-step-heading">
              <span className="setup-step-num">2</span>
              <div>
                <h2>Chọn trình độ · {activeCourseName || 'Chọn khóa học trước'}</h2>
                <p className="muted">Chọn mức độ phù hợp với mục tiêu hiện tại của bạn.</p>
              </div>
            </div>

            {!courseId ? (
              <p className="muted">Hãy chọn một khóa học ở bước 1 để xem danh sách trình độ.</p>
            ) : levels.loading ? (
              <Loading text="Đang tải danh sách trình độ…" />
            ) : levels.error ? (
              <ErrorState error={levels.error} retry={levels.retry} />
            ) : !levels.data?.length ? (
              <p className="muted">Chưa có trình độ khả dụng cho khóa học này.</p>
            ) : (
              <fieldset className="level-grid" disabled={busy}>
                <legend className="sr-only">Chọn trình độ</legend>
                <LayoutGroup id="setup-levels">
                  {levels.data.map((level) => {
                    const selected = levelId === level.levelId;
                    return (
                      <motion.label
                        className={`level-choice ${selected ? 'selected' : ''}`}
                        key={level.levelId}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.99 }}
                      >
                        {selected && (
                          <motion.span
                            layoutId="setup-level-ring"
                            className="choice-active-ring"
                            aria-hidden="true"
                            transition={SPRING_PILL}
                          />
                        )}
                        <input
                          type="radio"
                          name="level"
                          value={level.levelId}
                          aria-label={level.name}
                          checked={selected}
                          onChange={() => setSelectedLevel(level.levelId)}
                        />
                        <span className="level-icon" aria-hidden="true">
                          <GraduationCap size={18} />
                        </span>
                        <strong>{level.name}</strong>
                        <span
                          className={`choice-check ${selected ? 'checked' : ''}`}
                          aria-hidden="true"
                        >
                          {selected && <Check size={14} />}
                        </span>
                      </motion.label>
                    );
                  })}
                </LayoutGroup>
              </fieldset>
            )}

            <FormError error={saveError} />

            <div className="setup-confirm-bar">
              <button
                type="button"
                className="button"
                disabled={
                  busy || levels.loading || !levels.data?.some((l) => l.levelId === levelId)
                }
                onClick={() => void save()}
              >
                {busy ? 'Đang lưu…' : enrollment ? 'Lưu và vào học' : 'Bắt đầu học'}
                {!busy && <ArrowRight size={16} aria-hidden="true" />}
              </button>
              <p className="setup-reassurance">
                <Info size={16} aria-hidden="true" />
                <span>Các khóa đã tham gia, lịch sử học và từ đã lưu vẫn được giữ.</span>
              </p>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
