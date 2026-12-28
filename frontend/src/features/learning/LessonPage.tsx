import { useToast } from '../../shared/ui/Primitives';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Headphones,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { api } from '../../shared/api/platform';
import { isPlayableAudio } from '../../shared/api/media';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, BrandMark } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { SPRING_CARD } from '../../shared/ui/Motion';
import { lessonDisplay } from '../../shared/ui/learningTitles';
import { savedWordKey, wordKey } from '../vocabulary/wordIdentity';
import { useCourseEnrollment, useLearning } from '../learning-setup/LearningProvider';

const contentSections = [
  { type: 'GRAMMAR', title: 'Ngữ pháp', icon: Sparkles, tone: 'primary' },
  { type: 'LISTENING', title: 'Nghe', icon: Headphones, tone: 'secondary' },
  { type: 'READING', title: 'Đọc', icon: FileText, tone: 'accent' },
] as const;

export function LessonPage() {
  const { lessonId = '' } = useParams();
  const resource = useResource(
    useCallback((signal: AbortSignal) => api.lesson(lessonId, signal), [lessonId]),
  );
  const toast = useToast();
  const saved = useResource(api.vocabulary);
  const learning = useLearning();
  const enrolled = useCourseEnrollment(resource.data?.lesson.courseId);
  const [wordIndex, setWordIndex] = useState(0);
  const [wordDirection, setWordDirection] = useState<1 | -1>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [audioError, setAudioError] = useState<Record<string, boolean>>({});
  const [audioPlayed, setAudioPlayed] = useState<Record<string, boolean>>({});

  if (resource.loading) return <Loading />;
  if (resource.error) return <ErrorState error={resource.error} retry={resource.retry} />;
  const data = resource.data!;
  if (learning.loading) return <Loading />;
  if (learning.error) return <ErrorState error={learning.error} retry={learning.refresh} />;

  if (!enrolled)
    return (
      <div className="focus-page">
        <header className="focus-header">
          <Link to="/" className="brand">
            <BrandMark />
          </Link>
          <Badge tone="warning">Khóa học chưa chọn</Badge>
          <Link className="focus-back-link" to="/courses">
            <ArrowLeft size={16} aria-hidden="true" />
            Danh sách khóa học
          </Link>
        </header>
        <main className="page-content">
          <Empty title="Bạn chưa tham gia khóa học này.">
            <div className="inline-actions">
              <Link className="button" to={`/courses/${encodeURIComponent(data.lesson.courseId)}`}>
                Xem khóa học
              </Link>
              <Link className="button secondary" to="/courses">
                Về danh sách khóa học
              </Link>
            </div>
          </Empty>
        </main>
      </div>
    );

  const display = lessonDisplay(data.lesson);
  const wordCount = data.vocabulary.length;
  const currentWordIndex = wordIndex % Math.max(wordCount, 1);
  const word = data.vocabulary[currentWordIndex];
  const savedCopies = word
    ? (saved.data ?? []).filter(
        (v) => v.vocabularyId === word.vocabularyId || savedWordKey(v) === wordKey(word),
      )
    : [];
  const isSaved = savedCopies.length > 0;
  const sections = contentSections
    .map((section) => ({
      ...section,
      id: section.type.toLowerCase(),
      items: data.contents.filter(
        (item) =>
          item.type === section.type &&
          (item.availability === 'UNAVAILABLE' ||
            item.text?.trim() ||
            (item.type === 'LISTENING' && item.resourceUrl?.trim())),
      ),
    }))
    .filter((section) => section.items.length > 0);

  async function save() {
    if (!word || busy || !saved.data) return;
    setBusy(true);
    setError(undefined);
    try {
      if (isSaved) {
        const results = await Promise.allSettled(
          savedCopies.map((v) => api.removeWord(v.vocabularyId)),
        );
        const failed = results.find((r) => r.status === 'rejected');
        if (failed) {
          if (results.some((r) => r.status === 'fulfilled')) saved.retry();
          throw failed.reason;
        }
      } else await api.saveWord(word.vocabularyId);
      toast.push(
        isSaved ? 'Đã bỏ lưu từ “' + word.word + '”.' : 'Đã thêm “' + word.word + '” vào sổ từ.',
        'success',
      );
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
        <div className="focus-header-center">
          <Badge tone="primary">Bài {display.number}</Badge>
          <strong className="focus-lesson-title">{display.title}</strong>
        </div>
        <Link className="focus-back-link" to={`/courses/${data.lesson.courseId}`}>
          <ArrowLeft size={16} aria-hidden="true" />
          Về khóa học
        </Link>
      </header>

      <main className="lesson-focus">
        {(word || sections.length > 0 || data.exerciseId) && (
          <aside className="panel lesson-outline">
            <h2>Mục lục</h2>
            <nav aria-label="Mục lục bài học">
              {word && (
                <a href="#vocabulary">
                  <BookMarked size={16} aria-hidden="true" />
                  Từ vựng
                </a>
              )}
              {sections.map(({ id, title, icon: Icon }) => (
                <a key={id} href={`#${id}`}>
                  <Icon size={16} aria-hidden="true" />
                  {title}
                </a>
              ))}
              {data.exerciseId && (
                <a href="#exercise">
                  <ClipboardCheck size={16} aria-hidden="true" />
                  Bài tập cuối bài
                </a>
              )}
            </nav>
          </aside>
        )}

        <div className="lesson-body stack">
          <header className="page-heading lesson-intro">
            <p className="lesson-intro-label">
              <BookOpen size={14} aria-hidden="true" />
              {display.skill && `${display.skill} · `}Bài {display.number}
            </p>
            <h1>{display.title}</h1>
            {data.lesson.content?.trim() && (
              <p className="muted text-content">{data.lesson.content}</p>
            )}
          </header>

          {word && (
            <section id="vocabulary" className="panel word-study stack">
              <div className="between word-study-heading">
                <div className="section-title-with-icon">
                  <span className="section-icon primary" aria-hidden="true">
                    <BookMarked size={18} />
                  </span>
                  <h2>Từ vựng</h2>
                </div>
                <div className="inline-actions">
                  <Badge tone="neutral" className="word-counter-badge">
                    <span role="status">
                      Từ {currentWordIndex + 1} / {wordCount}
                    </span>
                  </Badge>
                </div>
              </div>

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
                  <div className="word-definition-top">
                    <h3 lang="en">{word.word}</h3>
                    {word.phonetic && <span className="word-phonetic">{word.phonetic}</span>}
                  </div>
                  <strong className="word-meaning">{word.meaning}</strong>
                </motion.div>
              </div>

              {word.example && (
                <div className="specimen">
                  <p className="eyebrow">VÍ DỤ TRONG NGỮ CẢNH</p>
                  <blockquote lang="en">{word.example}</blockquote>
                </div>
              )}

              <FormError error={error} />
              {saved.error ? <ErrorState error={saved.error} retry={saved.retry} /> : null}

              <div className="inline-actions word-study-actions">
                <button
                  type="button"
                  className={`button ${isSaved ? 'secondary saved-active' : 'secondary'}`}
                  disabled={busy || saved.loading || !saved.data}
                  onClick={() => void save()}
                >
                  {isSaved ? (
                    <BookmarkCheck size={16} aria-hidden="true" />
                  ) : (
                    <Bookmark size={16} aria-hidden="true" />
                  )}
                  {busy ? 'Đang lưu…' : isSaved ? 'Bỏ lưu từ' : 'Lưu từ'}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy || currentWordIndex === 0}
                  onClick={() => {
                    setError(undefined);
                    setWordDirection(-1);
                    setWordIndex(currentWordIndex - 1);
                  }}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Từ trước
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={busy || currentWordIndex >= wordCount - 1}
                  onClick={() => {
                    setError(undefined);
                    setWordDirection(1);
                    setWordIndex(currentWordIndex + 1);
                  }}
                >
                  Từ tiếp theo
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>

              <Link className="text-button word-vocab-link" to="/vocabulary">
                Mở Sổ từ vựng &amp; Flashcard →
              </Link>
            </section>
          )}

          {sections.map(({ id, type, title, icon: SectionIcon, tone, items }) => (
            <section className="panel lesson-content-section stack" id={id} key={id}>
              <div className="section-title-with-icon">
                <span className={`section-icon ${tone}`} aria-hidden="true">
                  <SectionIcon size={18} />
                </span>
                <h2>{title}</h2>
              </div>

              <div className="lesson-articles stack">
                {items.map((content) => (
                  <article key={content.contentId} className="lesson-article stack">
                    <h3>{content.title}</h3>
                    {content.availability === 'UNAVAILABLE' ? (
                      <p className="notice">Tạm thời chưa mở được nội dung này.</p>
                    ) : (
                      <>
                        {content.text?.trim() && <p className="text-content">{content.text}</p>}
                        {type === 'LISTENING' &&
                          content.resourceUrl &&
                          (isPlayableAudio(content.resourceUrl) ? (
                            audioError[content.contentId] ? (
                              <p className="notice" role="status">
                                Không phát được bài nghe. Vui lòng thử lại sau.
                              </p>
                            ) : (
                              <div className="audio-player-shell">
                                <div className="audio-player-meta">
                                  <Volume2 size={16} aria-hidden="true" />
                                  <span>Bài nghe</span>
                                </div>
                                <audio
                                  aria-label={content.title}
                                  controls
                                  preload="none"
                                  src={content.resourceUrl}
                                  onPlay={() =>
                                    setAudioPlayed((s) => ({ ...s, [content.contentId]: true }))
                                  }
                                  onError={() =>
                                    setAudioError((s) => ({ ...s, [content.contentId]: true }))
                                  }
                                >
                                  Trình duyệt chưa hỗ trợ phát âm thanh.
                                </audio>
                                {/* A site muted in the browser still plays without any error event,
                                    so the page cannot detect it and offers guidance instead. */}
                                {audioPlayed[content.contentId] && (
                                  <p className="audio-player-hint" role="status">
                                    Không nghe thấy tiếng? Hãy kiểm tra âm lượng và quyền Âm thanh
                                    của trang này trong trình duyệt.
                                  </p>
                                )}
                              </div>
                            )
                          ) : (
                            <p className="notice">Chưa có tệp âm thanh.</p>
                          ))}
                      </>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}

          {data.exerciseId && (
            <section id="exercise" className="exercise-cta-card">
              <div className="exercise-cta-copy">
                <span className="exercise-cta-icon" aria-hidden="true">
                  <CheckCircle2 size={22} />
                </span>
                <div>
                  <h2>Bài tập cuối bài</h2>
                  <p className="muted">Nộp bài tập để hoàn thành bài học.</p>
                </div>
              </div>
              <Link className="button" to={`/assessments/${data.exerciseId}`}>
                Đến bài tập cuối bài →
              </Link>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
