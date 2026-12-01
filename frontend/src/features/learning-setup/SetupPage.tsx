import { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { SPRING_PILL } from '../../shared/ui/Motion';
import { useLearning } from './LearningProvider';

export function SetupPage() {
  const { setup, courses, loading, error, refresh } = useLearning();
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
  const levelId = selectedLevel ?? (courseId === setup?.courseId ? setup?.levelId : '') ?? '';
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
      await api.updateSetup({ courseId, levelId });
      refresh();
      navigate(`/courses/${courseId}`);
    } catch (e) {
      setSaveError(e);
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} retry={refresh} />;
  return (
    <>
      <PageHeading eyebrow="BẮT ĐẦU HÀNH TRÌNH" title="Bạn muốn học từ đâu?">
        Chọn khóa học, sau đó chọn trình độ phù hợp với bạn.
      </PageHeading>
      {!courses?.length ? (
        <Empty title="Chưa có khóa học khả dụng.">
          <p>Hãy quay lại khi nội dung được công bố.</p>
        </Empty>
      ) : (
        <>
          <fieldset className="choice-grid" disabled={busy}>
            <legend className="sr-only">Chọn khóa học</legend>
            <LayoutGroup id="setup-courses">
              {courses.map((course, index) => {
                const selected = courseId === course.courseId;
                return (
                  <motion.label
                    key={course.courseId}
                    className={`course-choice ${index % 2 ? 'sand' : ''} ${selected ? 'selected' : ''}`}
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
                        setSelectedCourse(course.courseId);
                        setSelectedLevel('');
                      }}
                    />
                    <h2>{course.name}</h2>
                    <p>Từ vựng · Ngữ pháp · Nghe · Đọc</p>
                    <span className={`button ${selected ? '' : 'secondary'}`}>
                      {selected ? 'Đã chọn' : 'Chọn khóa học này'}
                    </span>
                  </motion.label>
                );
              })}
            </LayoutGroup>
          </fieldset>
          <section className="panel stack">
            <h2>
              Chọn trình độ ·{' '}
              {courses.find((c) => c.courseId === courseId)?.name || 'Chọn khóa học trước'}
            </h2>
            {!courseId ? null : levels.loading ? (
              <Loading />
            ) : levels.error ? (
              <ErrorState error={levels.error} retry={levels.retry} />
            ) : !levels.data?.length ? (
              <p className="muted">Chưa có trình độ khả dụng cho khóa học này.</p>
            ) : (
              <fieldset className="choice-grid" disabled={busy}>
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
                          checked={selected}
                          onChange={() => setSelectedLevel(level.levelId)}
                        />
                        <strong>{level.name}</strong>
                      </motion.label>
                    );
                  })}
                </LayoutGroup>
              </fieldset>
            )}
            <FormError error={saveError} />
            <button
              className="button"
              disabled={busy || levels.loading || !levels.data?.some((l) => l.levelId === levelId)}
              onClick={() => void save()}
            >
              {busy ? 'Đang lưu…' : 'Bắt đầu học →'}
            </button>
            <p className="muted">
              Bạn có thể đổi lựa chọn sau. Lịch sử học và từ đã lưu vẫn được giữ.
            </p>
          </section>
        </>
      )}
    </>
  );
}
