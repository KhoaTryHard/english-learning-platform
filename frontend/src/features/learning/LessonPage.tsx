import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, BrandMark } from '../../shared/ui/States';
import { SPRING_CARD } from '../../shared/ui/Motion';
import { useLearning } from '../learning-setup/LearningProvider';

export function LessonPage() {
  const { lessonId = '' } = useParams();
  const resource = useResource(
    useCallback((signal: AbortSignal) => api.lesson(lessonId, signal), [lessonId]),
  );
  const saved = useResource(api.vocabulary);
  const learning = useLearning();
  const [wordIndex, setWordIndex] = useState(0);
  const [wordDirection, setWordDirection] = useState<1 | -1>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [audioError, setAudioError] = useState<Record<string, boolean>>({});
  if (resource.loading) return <Loading />;
  if (resource.error) return <ErrorState error={resource.error} retry={resource.retry} />;
  const data = resource.data!;
  if (learning.loading) return <Loading />;
  if (learning.error) return <ErrorState error={learning.error} retry={learning.refresh} />;
  if (learning.setup?.courseId !== data.lesson.courseId)
    return (
      <div className="focus-page">
        <header className="focus-header">
          <Link to="/" className="brand">
            <BrandMark />
          </Link>
          <span>Khóa học chưa chọn</span>
          <Link to="/courses">← Danh sách khóa học</Link>
        </header>
        <main className="page-content">
          <Empty title="Hãy chọn khóa học này trước khi mở bài.">
            <p className="muted">
              Bạn chỉ có thể học nội dung của khóa học đang chọn. Đổi khóa học không làm mất lịch sử
              học và từ vựng đã lưu.
            </p>
            <div className="inline-actions">
              <Link
                className="button"
                to={`/setup?courseId=${encodeURIComponent(data.lesson.courseId)}`}
              >
                Chọn khóa học này →
              </Link>
              <Link className="button secondary" to="/courses">
                Về danh sách khóa học
              </Link>
            </div>
          </Empty>
        </main>
      </div>
    );
  const wordCount = data.vocabulary.length;
  const currentWordIndex = wordIndex % Math.max(wordCount, 1);
  const word = data.vocabulary[currentWordIndex];
  const isSaved = saved.data?.some((v) => v.vocabularyId === word?.vocabularyId);
  async function save() {
    if (!word || busy || !saved.data) return;
    setBusy(true);
    setError(undefined);
    try {
      if (isSaved) await api.removeWord(word.vocabularyId);
      else await api.saveWord(word.vocabularyId);
      saved.retry();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="focus-page">
      <header className="focus-header">
        <Link to="/" className="brand">
          <BrandMark />
        </Link>
        <span>Bài {data.lesson.orderNo}</span>
        <Link to={`/courses/${data.lesson.courseId}`}>← Về khóa học</Link>
      </header>
      <main className="lesson-focus">
        <aside className="panel lesson-outline">
          <h2>Mục lục</h2>
          <nav aria-label="Mục lục bài học">
            <a href="#vocabulary">Từ vựng</a>
            <a href="#grammar">Ngữ pháp</a>
            <a href="#listening">Nghe</a>
            <a href="#reading">Đọc</a>
            <a href="#exercise">Bài tập cuối bài</a>
          </nav>
        </aside>
        <div className="lesson-body stack">
          <header className="page-heading lesson-intro">
            <p className="lesson-intro-label">Bài {data.lesson.orderNo}</p>
            <h1>{data.lesson.title}</h1>
            <p className="muted text-content">{data.lesson.content}</p>
          </header>
          <section id="vocabulary" className="panel word-study stack">
            <div className="between word-study-heading">
              <h2>Từ vựng</h2>
              {word && (
                <div className="inline-actions">
                  <span className="muted" role="status">
                    Từ {currentWordIndex + 1} / {wordCount}
                  </span>
                </div>
              )}
            </div>
            {!word ? (
              <Empty title="Chưa có từ vựng trong bài này." />
            ) : (
              <>
                <div className="flashcard-perspective">
                  <motion.div
                    key={word.vocabularyId}
                    className="word-definition"
                    initial={{
                      opacity: 0.92,
                      x: wordDirection * 18,
                    }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={SPRING_CARD}
                  >
                    <h3 lang="en">{word.word}</h3>
                    {word.phonetic && <p className="purple">{word.phonetic}</p>}
                    <strong>{word.meaning}</strong>
                  </motion.div>
                </div>
                {word.example && (
                  <div className="specimen">
                    <p className="eyebrow">Ví dụ</p>
                    <blockquote lang="en">{word.example}</blockquote>
                  </div>
                )}
                <FormError error={error} />
                {saved.error && <ErrorState error={saved.error} retry={saved.retry} />}
                <div className="inline-actions word-study-actions">
                  <button
                    className="button secondary"
                    disabled={busy || saved.loading || !saved.data}
                    onClick={() => void save()}
                  >
                    {busy ? 'Đang lưu…' : isSaved ? 'Bỏ lưu từ' : 'Lưu từ'}
                  </button>
                  <button
                    className="button secondary"
                    disabled={busy || currentWordIndex === 0}
                    onClick={() => {
                      setError(undefined);
                      setWordDirection(-1);
                      setWordIndex(currentWordIndex - 1);
                    }}
                  >
                    ← Từ trước
                  </button>
                  <button
                    className="button"
                    disabled={busy || currentWordIndex >= wordCount - 1}
                    onClick={() => {
                      setError(undefined);
                      setWordDirection(1);
                      setWordIndex(currentWordIndex + 1);
                    }}
                  >
                    Từ tiếp theo →
                  </button>
                </div>
                <Link className="text-button" to="/vocabulary">
                  Mở Sổ từ vựng &amp; Flashcard →
                </Link>
              </>
            )}
          </section>
          {(['GRAMMAR', 'LISTENING', 'READING'] as const).map((type) => (
            <section className="panel stack" id={type.toLowerCase()} key={type}>
              <h2>{type === 'GRAMMAR' ? 'Ngữ pháp' : type === 'LISTENING' ? 'Nghe' : 'Đọc'}</h2>
              {data.contents.filter((c) => c.type === type).length ? (
                data.contents
                  .filter((c) => c.type === type)
                  .map((content) => (
                    <article key={content.contentId} className="stack">
                      <h3>{content.title}</h3>
                      {content.availability === 'UNAVAILABLE' ? (
                        <p className="notice">Tài nguyên hiện không khả dụng.</p>
                      ) : (
                        <>
                          {content.text && <p className="text-content">{content.text}</p>}
                          {type === 'LISTENING' &&
                            (content.resourceUrl &&
                            (/^https?:\/\//.test(content.resourceUrl) ||
                              /^\/seed-media\/toeic-upgrade\/track-[0-9]{3}\.mp3$/.test(
                                content.resourceUrl,
                              )) ? (
                              audioError[content.contentId] ? (
                                <p className="notice" role="status">
                                  Chưa phát được tài nguyên nghe. Hãy thử lại sau.
                                </p>
                              ) : (
                                <audio
                                  aria-label={content.title}
                                  controls
                                  preload="none"
                                  src={content.resourceUrl}
                                  onError={() =>
                                    setAudioError((s) => ({ ...s, [content.contentId]: true }))
                                  }
                                >
                                  Trình duyệt chưa hỗ trợ phát audio.
                                </audio>
                              )
                            ) : (
                              <p className="notice">Chưa có tài nguyên nghe khả dụng.</p>
                            ))}
                        </>
                      )}
                    </article>
                  ))
              ) : (
                <p className="muted">
                  Bài học chưa có nội dung{' '}
                  {type === 'GRAMMAR' ? 'ngữ pháp' : type === 'LISTENING' ? 'nghe' : 'đọc'}.
                </p>
              )}
            </section>
          ))}
          <section id="exercise" className="between exercise-cta">
            <p className="muted">Khi sẵn sàng, hãy làm bài tập cuối bài.</p>
            <Link className="button" to={`/assessments/${data.exerciseId}`}>
              Đến bài tập cuối bài →
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
