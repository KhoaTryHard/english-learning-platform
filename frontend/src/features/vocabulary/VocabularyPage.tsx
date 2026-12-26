import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Layers,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../shared/api/platform';
import type { Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { MotionProgress, SPRING_CARD, SPRING_FLIP, SPRING_PILL } from '../../shared/ui/Motion';
import { loadCourseTree } from '../learning/courseTree';
import { useLearning } from '../learning-setup/LearningProvider';
import { useAuth } from '../auth/AuthProvider';
import { useAnkiStore } from './ankiStore';
import type { AnkiBucket, AnkiMap } from './ankiStore';
import { removeWord, saveWord } from './collectionWrites';

type SavedWord = Schema<'SavedVocabulary'>;
type DeckScope = 'all' | AnkiBucket;
const WORDS_PER_PAGE = 10;

function WordPagination({
  page,
  pages,
  onChange,
  label,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  label: string;
}) {
  if (pages <= 1) return null;
  return (
    <nav className="word-pagination" aria-label={label}>
      <button
        type="button"
        className="button secondary"
        aria-label="Trang trước"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <select
        aria-label="Chọn trang"
        value={page}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {Array.from({ length: pages }, (_, i) => (
          <option key={i} value={i + 1}>
            Trang {i + 1} / {pages}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="button secondary"
        aria-label="Trang sau"
        disabled={page === pages}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </nav>
  );
}

function isPlayable(word: SavedWord): word is SavedWord & {
  content: NonNullable<SavedWord['content']>;
} {
  return word.availability !== 'UNAVAILABLE' && !!word.content;
}

function shuffleIds(ids: string[]): string[] {
  const next = [...ids];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

interface AnkiColumnProps {
  bucket: DeckScope;
  titleId: string;
  title: string;
  emptyText: string;
  reviewButtonLabel: string;
  items: SavedWord[];
  page: number;
  playableCount: number;
  records: AnkiMap;
  hideMeaning: boolean;
  busyId?: string;
  onToggleMeaning: () => void;
  onReviewBucket: () => void;
  onReviewWord: (vocabularyId: string) => void;
  onMoveWord: (vocabularyId: string, target: AnkiBucket) => void;
  onRemoveWord: (vocabularyId: string) => void;
}

function AnkiColumn({
  bucket,
  titleId,
  title,
  emptyText,
  reviewButtonLabel,
  items,
  page,
  playableCount,
  records,
  hideMeaning,
  busyId,
  onToggleMeaning,
  onReviewBucket,
  onReviewWord,
  onMoveWord,
  onRemoveWord,
}: AnkiColumnProps) {
  const start = (page - 1) * WORDS_PER_PAGE;
  const visibleWords = items.slice(start, start + WORDS_PER_PAGE);
  return (
    <section className="panel anki-column stack" aria-labelledby={titleId}>
      <div className="between anki-column-header">
        <div className="inline-actions">
          <h2 id={titleId}>{title}</h2>
          <Badge
            tone={bucket === 'all' ? 'neutral' : bucket === 'learning' ? 'warning' : 'success'}
          >
            <span role="status">
              {items.length > WORDS_PER_PAGE && `${start + 1}–${start + visibleWords.length} / `}
              {items.length} từ
            </span>
          </Badge>
        </div>
        <div className="inline-actions">
          <button
            type="button"
            className="text-button"
            disabled={!items.length}
            onClick={onToggleMeaning}
          >
            {hideMeaning ? (
              <Eye size={15} aria-hidden="true" />
            ) : (
              <EyeOff size={15} aria-hidden="true" />
            )}
            {hideMeaning ? 'Hiện nghĩa' : 'Ẩn nghĩa'}
          </button>
          {bucket !== 'all' && (
            <button
              type="button"
              className="button secondary sm"
              disabled={!playableCount}
              onClick={onReviewBucket}
            >
              {reviewButtonLabel}
            </button>
          )}
        </div>
      </div>

      {!items.length ? (
        <p className="muted">{emptyText}</p>
      ) : (
        <div className="vocab-word-list">
          {visibleWords.map((word, index) => {
            const entry = records[word.vocabularyId];
            const targetBucket: AnkiBucket =
              entry?.bucket === 'remembered' ? 'learning' : 'remembered';
            const playable = isPlayable(word);
            return (
              <motion.article
                layout="position"
                transition={SPRING_CARD}
                className="saved-word"
                key={word.vocabularyId}
              >
                <span className="saved-word-number" aria-hidden="true">
                  {start + index + 1}
                </span>
                <div className="between saved-word-top">
                  <div className="inline-actions">
                    <h3 lang={word.content ? 'en' : undefined}>
                      {word.content?.word || 'Từ vựng không khả dụng'}
                    </h3>
                    {playable && word.content.phonetic && !hideMeaning && (
                      <span className="saved-word-phonetic">{word.content.phonetic}</span>
                    )}
                    {bucket !== 'all' && (
                      <Badge
                        tone={bucket === 'remembered' ? 'success' : entry ? 'warning' : 'neutral'}
                      >
                        {bucket === 'remembered'
                          ? `Đã nhớ${entry?.reviews ? ` · ${entry.reviews} lượt` : ''}`
                          : entry
                            ? `Cần ôn (${entry.reviews})`
                            : 'Mới'}
                      </Badge>
                    )}
                  </div>
                  <button
                    type="button"
                    className="text-button danger-link"
                    disabled={!!busyId}
                    onClick={() => onRemoveWord(word.vocabularyId)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    {busyId === word.vocabularyId ? 'Đang bỏ lưu…' : 'Bỏ lưu'}
                  </button>
                </div>

                {!playable ? (
                  <p className="notice">Từ này hiện chưa có đủ thông tin. Bạn vẫn có thể bỏ lưu.</p>
                ) : hideMeaning ? (
                  <p className="muted">
                    Đã ẩn nghĩa — bấm “Hiện nghĩa” hoặc “Ôn thẻ này” để tự kiểm tra.
                  </p>
                ) : (
                  <div className="saved-word-detail">
                    <p className="saved-word-meaning">{word.content.meaning}</p>
                    {word.content.example && (
                      <p className="saved-word-example" lang="en">
                        “{word.content.example}”
                      </p>
                    )}
                  </div>
                )}

                {playable && (
                  <div className="anki-word-actions">
                    <button
                      type="button"
                      className="text-button primary-link"
                      onClick={() => onReviewWord(word.vocabularyId)}
                    >
                      <Layers size={14} aria-hidden="true" />
                      Ôn thẻ này
                    </button>
                    {bucket !== 'all' && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => onMoveWord(word.vocabularyId, targetBucket)}
                      >
                        {targetBucket === 'remembered'
                          ? 'Đánh dấu Đã nhớ →'
                          : '← Chuyển về Chưa nhớ'}
                      </button>
                    )}
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function VocabularyPage() {
  const { user } = useAuth();
  return user ? <VocabularyCollection key={user.userId} userId={user.userId} /> : null;
}

function VocabularyCollection({ userId }: { userId: string }) {
  const list = useResource(api.vocabulary);
  const learning = useLearning();
  const { records, mark } = useAnkiStore(userId);
  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);

  const [search, setSearch] = useState('');
  const [wordPage, setWordPage] = useState(1);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<string>();
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState('');
  const [error, setError] = useState<unknown>();

  const [studying, setStudying] = useState(false);
  const [filter, setFilter] = useState<DeckScope>('all');
  const [scope, setScope] = useState<DeckScope>('all');
  const [roundIds, setRoundIds] = useState<string[] | null>(null);
  const [cursor, setCursor] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [lastAction, setLastAction] = useState<'flip' | 'step'>('step');
  const [roundStats, setRoundStats] = useState({ learning: 0, remembered: 0 });
  const [hideLearningMeaning, setHideLearningMeaning] = useState(false);
  const [hideAllMeaning, setHideAllMeaning] = useState(false);
  const [hideRememberedMeaning, setHideRememberedMeaning] = useState(false);

  const flashcardRef = useRef<HTMLButtonElement>(null);
  const stageRef = useRef<HTMLElement>(null);

  function changeSearch(value: string) {
    setSearch(value);
    setWordPage(1);
  }

  function showWordList(page: number) {
    setStudying(false);
    setWordPage(page);
    requestAnimationFrame(() => {
      toolbarRef.current?.scrollIntoView?.({ block: 'start' });
      toolbarRef.current?.querySelector('select')?.focus({ preventScroll: true });
    });
  }

  async function remove(id: string) {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted) return;
    setBusy(id);
    setError(undefined);
    try {
      await removeWord(id, signal);
      signal.throwIfAborted();
      list.retry();
    } catch (e) {
      if (!signal.aborted) setError(e);
    } finally {
      if (!signal.aborted) setBusy(undefined);
    }
  }

  async function importFromCourses() {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || importing || !list.data) return;
    setImporting(true);
    setError(undefined);
    setImportNotice('');
    try {
      if (learning.error) throw learning.error;
      const courseId = learning.course?.courseId;
      if (!courseId) {
        setImportNotice('Hãy chọn khóa học trước khi nạp từ vựng.');
        return;
      }
      const existing = new Set(list.data.map((w) => w.vocabularyId));
      const tree = await loadCourseTree(courseId, signal);
      signal.throwIfAborted();
      const lessonIds = tree.modules.flatMap((m) => m.lessons.map((l) => l.lessonId));
      const lessons = await Promise.all(lessonIds.map((id) => api.lesson(id, signal)));
      signal.throwIfAborted();
      const toSave = new Set<string>();
      for (const lesson of lessons) {
        for (const word of lesson.vocabulary) {
          if (!existing.has(word.vocabularyId)) toSave.add(word.vocabularyId);
        }
      }
      if (!toSave.size) {
        setImportNotice(
          `Tất cả từ vựng trong khóa ${learning.course?.name} đã nằm trong sổ từ của bạn.`,
        );
        return;
      }
      await Promise.all([...toSave].map((id) => saveWord(id, signal)));
      signal.throwIfAborted();
      setRoundIds(null);
      setCursor(0);
      setFlipped(false);
      setRoundStats({ learning: 0, remembered: 0 });
      setImportNotice(`Đã nạp thêm ${toSave.size} từ vựng từ khóa ${learning.course?.name}.`);
      list.retry();
    } catch (e) {
      if (!signal.aborted) setError(e);
    } finally {
      if (!signal.aborted) setImporting(false);
    }
  }

  if (list.loading) return <Loading />;
  if (list.error) return <ErrorState error={list.error} retry={list.retry} />;

  const allSaved = list.data!;
  const playableAll = allSaved.filter(isPlayable);
  const playableLearning = playableAll.filter(
    (v) => records[v.vocabularyId]?.bucket !== 'remembered',
  );
  const playableRemembered = playableAll.filter(
    (v) => records[v.vocabularyId]?.bucket === 'remembered',
  );
  const playableById = new Map(playableAll.map((v) => [v.vocabularyId, v]));

  const scopeCards =
    scope === 'learning'
      ? playableLearning
      : scope === 'remembered'
        ? playableRemembered
        : playableAll;

  const activeDeck = roundIds
    ? roundIds
        .map((id) => playableById.get(id))
        .filter((v): v is NonNullable<typeof v> => Boolean(v))
    : scopeCards;

  const isCompleted = activeDeck.length > 0 && cursor >= activeDeck.length;
  const activeCard =
    activeDeck.length > 0 && !isCompleted
      ? activeDeck[Math.min(cursor, activeDeck.length - 1)]
      : undefined;

  function startRound(nextScope: DeckScope, focusWordId?: string, shuffle = false) {
    const baseCards =
      nextScope === 'learning'
        ? playableLearning
        : nextScope === 'remembered'
          ? playableRemembered
          : playableAll;
    const baseIds = baseCards.map((v) => v.vocabularyId);
    const ids = shuffle ? shuffleIds(baseIds) : baseIds;
    const startIndex = focusWordId ? Math.max(0, ids.indexOf(focusWordId)) : 0;
    setStudying(true);
    setScope(nextScope);
    setRoundIds(ids);
    setCursor(startIndex);
    setFlipped(false);
    setDirection(1);
    setLastAction('step');
    setRoundStats({ learning: 0, remembered: 0 });
    requestAnimationFrame(() => {
      stageRef.current?.scrollIntoView?.({ block: 'start' });
      flashcardRef.current?.focus({ preventScroll: true });
    });
  }

  function shuffleCurrent() {
    const baseIds = (roundIds ?? scopeCards.map((v) => v.vocabularyId)).filter((id) =>
      playableById.has(id),
    );
    setRoundIds(shuffleIds(baseIds));
    setCursor(0);
    setFlipped(false);
    setDirection(1);
    setLastAction('step');
    setRoundStats({ learning: 0, remembered: 0 });
  }

  function rateCard(vocabularyId: string, bucket: AnkiBucket) {
    if (!roundIds) {
      setRoundIds(scopeCards.map((v) => v.vocabularyId));
    }
    mark(vocabularyId, bucket);
    setRoundStats((s) => ({
      learning: s.learning + (bucket === 'learning' ? 1 : 0),
      remembered: s.remembered + (bucket === 'remembered' ? 1 : 0),
    }));
    setFlipped(false);
    setDirection(1);
    setLastAction('step');
    setCursor((c) => c + 1);
  }

  function handleStageKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement
    )
      return;
    if (!activeCard) return;
    if (event.key === 'ArrowLeft' && cursor > 0) {
      event.preventDefault();
      setFlipped(false);
      setDirection(-1);
      setLastAction('step');
      setCursor(cursor - 1);
    } else if (event.key === 'ArrowRight' && cursor < activeDeck.length - 1) {
      event.preventDefault();
      setFlipped(false);
      setDirection(1);
      setLastAction('step');
      setCursor(cursor + 1);
    } else if (event.key === '1') {
      event.preventDefault();
      rateCard(activeCard.vocabularyId, 'learning');
    } else if (event.key === '2') {
      event.preventDefault();
      rateCard(activeCard.vocabularyId, 'remembered');
    }
  }

  const normalizedSearch = search.toLocaleLowerCase('vi');
  const filteredWords = allSaved.filter((word) => {
    const bucket = records[word.vocabularyId]?.bucket ?? 'learning';
    if (filter !== 'all' && bucket !== filter) return false;
    return `${word.content?.word || ''} ${word.content?.meaning || ''}`
      .toLocaleLowerCase('vi')
      .includes(normalizedSearch);
  });
  const pages = Math.ceil(filteredWords.length / WORDS_PER_PAGE);
  const page = Math.max(1, Math.min(wordPage, pages));

  const activeEntry = activeCard ? records[activeCard.vocabularyId] : undefined;
  const learningTotal = allSaved.filter(
    (v) => records[v.vocabularyId]?.bucket !== 'remembered',
  ).length;
  const rememberedTotal = allSaved.filter(
    (v) => records[v.vocabularyId]?.bucket === 'remembered',
  ).length;
  const selectedPlayableCount = (
    filter === 'all' ? playableAll : filter === 'learning' ? playableLearning : playableRemembered
  ).length;
  const filterLabel =
    filter === 'learning' ? 'Chưa nhớ' : filter === 'remembered' ? 'Đã nhớ' : 'Tất cả';

  return (
    <>
      {!studying && (
        <PageHeading eyebrow="SỔ TỪ VỰNG & FLASHCARD" title="Từ vựng của tôi">
          Xem các từ đã lưu hoặc chọn Học để ôn bằng flashcard.
        </PageHeading>
      )}

      <FormError error={error} />
      {!studying && importNotice && (
        <p className="notice success" role="status">
          <Check size={17} aria-hidden="true" />
          <span>{importNotice}</span>
        </p>
      )}

      {allSaved.length > 0 && !studying && (
        <section className="panel vocab-hub stack" aria-label="Bộ từ">
          <div className="between vocab-hub-bar">
            <div className="inline-actions vocab-mode-row">
              <LayoutGroup id="vocab-filter">
                <div className="segmented-group" role="group" aria-label="Lọc bộ từ">
                  {(
                    [
                      ['all', 'Tất cả', allSaved.length],
                      ['learning', 'Chưa nhớ', learningTotal],
                      ['remembered', 'Đã nhớ', rememberedTotal],
                    ] as const
                  ).map(([key, label, count]) => {
                    const active = filter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`segmented-tab${active ? ' active' : ''}`}
                        aria-pressed={active}
                        onClick={() => {
                          setFilter(key);
                          setWordPage(1);
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="vocab-filter-pill"
                            className="segmented-tab-pill"
                            aria-hidden="true"
                            transition={SPRING_PILL}
                          />
                        )}
                        <span className="segmented-tab-label">
                          {label} ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>
              <button
                type="button"
                className="button vocab-study-trigger"
                disabled={!selectedPlayableCount}
                onClick={() => startRound(filter)}
              >
                <Sparkles size={16} aria-hidden="true" />
                Học
              </button>
            </div>
            <button
              type="button"
              className="button secondary"
              disabled={importing || learning.loading}
              onClick={() => void importFromCourses()}
            >
              <Download size={16} aria-hidden="true" />
              {importing ? 'Đang nạp…' : 'Nạp thêm từ khóa học'}
            </button>
          </div>
          <p className="muted">
            Đang xem <strong>{filterLabel}</strong> ({selectedPlayableCount} từ khả dụng) · Bấm{' '}
            <strong>Học</strong> để mở Flashcard lật thẻ.
          </p>
        </section>
      )}

      {studying && (
        <section
          ref={stageRef}
          className="panel flashcard-stage stack"
          aria-label="Học và ôn Flashcard"
          onKeyDown={handleStageKeyDown}
        >
          <header className="between flashcard-stage-header">
            <h1 className="section-title-with-icon">
              <span className="section-icon primary" aria-hidden="true">
                <Layers size={20} />
              </span>
              Flashcard
            </h1>
            <button type="button" className="text-button" onClick={() => showWordList(page)}>
              <ArrowLeft size={16} aria-hidden="true" />
              Về danh sách từ
            </button>
          </header>

          <div className="flashcard-toolbar">
            <LayoutGroup id="vocab-scope">
              <div
                className="segmented-group flashcard-scope-bar"
                role="group"
                aria-label="Bộ thẻ đang ôn"
              >
                {(
                  [
                    ['all', 'Tất cả', playableAll.length],
                    ['learning', 'Chưa nhớ', playableLearning.length],
                    ['remembered', 'Đã nhớ', playableRemembered.length],
                  ] as const
                ).map(([key, label, count]) => {
                  const active = scope === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`segmented-tab${active ? ' active' : ''}`}
                      aria-pressed={active}
                      disabled={!count}
                      onClick={() => startRound(key)}
                    >
                      {active && (
                        <motion.span
                          layoutId="vocab-scope-pill"
                          className="segmented-tab-pill"
                          aria-hidden="true"
                          transition={SPRING_PILL}
                        />
                      )}
                      <span className="segmented-tab-label">
                        {label} <span className="flashcard-count">{count}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>
            <div className="flashcard-tools">
              <button
                type="button"
                className="button secondary sm"
                disabled={activeDeck.length < 2}
                onClick={shuffleCurrent}
              >
                <Shuffle size={15} aria-hidden="true" />
                Xáo trộn
              </button>
              <button
                type="button"
                className="button secondary sm"
                disabled={!scopeCards.length}
                onClick={() => startRound(scope)}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Ôn lại từ đầu
              </button>
            </div>
          </div>

          {!activeDeck.length ? (
            <Empty title="Chưa có từ khả dụng trong bộ thẻ này.">
              <button type="button" className="button secondary" onClick={() => startRound('all')}>
                Chuyển sang Tất cả ({playableAll.length})
              </button>
            </Empty>
          ) : isCompleted ? (
            <motion.div
              className="flashcard-complete stack"
              role="status"
              initial={{ opacity: 0.92, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_CARD}
            >
              <Badge tone="success">Hoàn thành lượt ôn</Badge>
              <p className="flashcard-complete-title">
                Bạn vừa ôn xong {activeDeck.length} thẻ: {roundStats.remembered} Đã nhớ ·{' '}
                {roundStats.learning} Chưa nhớ.
              </p>
              <div className="inline-actions">
                {playableLearning.length > 0 && (
                  <button type="button" className="button" onClick={() => startRound('learning')}>
                    Ôn lại {playableLearning.length} từ Chưa nhớ →
                  </button>
                )}
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => startRound(scope)}
                >
                  Học lại bộ thẻ này
                </button>
              </div>
            </motion.div>
          ) : (
            activeCard && (
              <>
                <div className="flashcard-progress">
                  <span className="flashcard-counter">
                    Thẻ {cursor + 1} / {activeDeck.length}
                  </span>
                  <MotionProgress
                    value={cursor + 1}
                    max={activeDeck.length}
                    ariaLabel="Vị trí thẻ trong lượt ôn"
                  />
                </div>
                <div className="flashcard-perspective">
                  <motion.button
                    ref={flashcardRef}
                    type="button"
                    className={`flashcard-card ${flipped ? 'flipped' : ''}`}
                    aria-expanded={flipped}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.992 }}
                    onClick={() => {
                      setLastAction('flip');
                      setFlipped((f) => !f);
                    }}
                  >
                    <span className="between flashcard-card-meta">
                      <span className="eyebrow">
                        {flipped ? 'MẶT SAU · NGHĨA & VÍ DỤ' : 'MẶT TRƯỚC · TIẾNG ANH'}
                      </span>
                      <Badge
                        tone={
                          activeEntry?.bucket === 'remembered'
                            ? 'success'
                            : activeEntry?.bucket === 'learning'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {activeEntry?.bucket === 'remembered'
                          ? 'Đã nhớ'
                          : activeEntry?.bucket === 'learning'
                            ? 'Chưa nhớ'
                            : 'Chưa ôn'}
                      </Badge>
                    </span>

                    <motion.span
                      key={`${activeCard.vocabularyId}-${flipped ? 'back' : 'front'}`}
                      className="flashcard-face stack"
                      initial={{
                        opacity: 0.92,
                        rotateX: flipped ? -65 : lastAction === 'flip' ? 65 : 0,
                        x: lastAction === 'flip' ? 0 : direction * 22,
                        scale: 0.98,
                      }}
                      animate={{ opacity: 1, rotateX: 0, x: 0, scale: 1 }}
                      transition={SPRING_FLIP}
                    >
                      {!flipped ? (
                        <>
                          <strong className="flashcard-word" lang="en">
                            {activeCard.content.word}
                          </strong>
                          {activeCard.content.phonetic && (
                            <span className="word-phonetic">{activeCard.content.phonetic}</span>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="flashcard-word-small" lang="en">
                            {activeCard.content.word}
                            {activeCard.content.phonetic ? ` · ${activeCard.content.phonetic}` : ''}
                          </span>
                          <strong className="flashcard-meaning">
                            {activeCard.content.meaning}
                          </strong>
                          {activeCard.content.example && (
                            <span className="flashcard-example" lang="en">
                              “{activeCard.content.example}”
                            </span>
                          )}
                        </>
                      )}
                    </motion.span>
                    <span className="flashcard-flip-hint">
                      Nhấn vào thẻ để {flipped ? 'xem lại từ' : 'xem nghĩa'}
                    </span>
                  </motion.button>
                </div>

                <div className="between flashcard-controls">
                  <div className="inline-actions">
                    <button
                      type="button"
                      className="button secondary"
                      aria-keyshortcuts="ArrowLeft"
                      disabled={cursor === 0}
                      onClick={() => {
                        setFlipped(false);
                        setDirection(-1);
                        setLastAction('step');
                        setCursor((c) => Math.max(0, c - 1));
                      }}
                    >
                      <kbd aria-hidden="true">←</kbd>
                      Trước
                    </button>
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => {
                        setLastAction('flip');
                        setFlipped((f) => !f);
                      }}
                    >
                      {flipped ? 'Ẩn nghĩa' : 'Lật thẻ'}
                    </button>
                    <button
                      type="button"
                      className="button secondary"
                      aria-keyshortcuts="ArrowRight"
                      disabled={cursor >= activeDeck.length - 1}
                      onClick={() => {
                        setFlipped(false);
                        setDirection(1);
                        setLastAction('step');
                        setCursor((c) => Math.min(activeDeck.length - 1, c + 1));
                      }}
                    >
                      Tiếp
                      <kbd aria-hidden="true">→</kbd>
                    </button>
                  </div>
                  <div className="inline-actions">
                    <button
                      type="button"
                      className="button anki-again"
                      aria-keyshortcuts="1"
                      onClick={() => rateCard(activeCard.vocabularyId, 'learning')}
                    >
                      Chưa nhớ
                      <kbd aria-hidden="true">1</kbd>
                    </button>
                    <button
                      type="button"
                      className="button anki-good"
                      aria-keyshortcuts="2"
                      onClick={() => rateCard(activeCard.vocabularyId, 'remembered')}
                    >
                      Đã nhớ
                      <kbd aria-hidden="true">2</kbd>
                    </button>
                  </div>
                </div>
              </>
            )
          )}
        </section>
      )}

      {!studying && allSaved.length > 0 && (
        <div className="vocab-toolbar" ref={toolbarRef}>
          <div className="search-field-wrap">
            <label htmlFor="vocab-search" className="sr-only">
              Tìm từ đã lưu
            </label>
            <div className="input-shell has-trailing">
              <Search size={17} className="input-icon" aria-hidden="true" />
              <input
                id="vocab-search"
                placeholder="Tìm từ hoặc nghĩa…"
                value={search}
                onChange={(e) => changeSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="input-trailing-btn"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => changeSearch('')}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          <WordPagination
            page={page}
            pages={pages}
            onChange={showWordList}
            label="Phân trang đầu danh sách"
          />
        </div>
      )}

      {!studying &&
        (!allSaved.length || (search && !filteredWords.length) ? (
          <Empty title={search ? 'Không tìm thấy từ phù hợp.' : 'Bạn chưa lưu từ nào.'}>
            {search ? (
              <button type="button" className="button secondary" onClick={() => changeSearch('')}>
                Xóa tìm kiếm
              </button>
            ) : (
              <div className="inline-actions">
                <button
                  type="button"
                  className="button"
                  disabled={importing || learning.loading}
                  onClick={() => void importFromCourses()}
                >
                  <Download size={16} aria-hidden="true" />
                  {importing ? 'Đang nạp…' : 'Nạp từ vựng từ khóa học để học Flashcard'}
                </button>
                <Link className="button secondary" to="/courses">
                  <BookOpen size={16} aria-hidden="true" />
                  Mở bài học và chọn “Lưu từ” →
                </Link>
              </div>
            )}
          </Empty>
        ) : (
          <LayoutGroup id="anki-board">
            <div className="anki-board single-column">
              {filter === 'all' && (
                <AnkiColumn
                  bucket="all"
                  titleId="anki-col-all"
                  title="Tất cả từ đã lưu"
                  emptyText="Chưa có từ đã lưu."
                  reviewButtonLabel="Học"
                  items={filteredWords}
                  page={page}
                  playableCount={playableAll.length}
                  records={records}
                  hideMeaning={hideAllMeaning}
                  busyId={busy}
                  onToggleMeaning={() => setHideAllMeaning((v) => !v)}
                  onReviewBucket={() => startRound('all')}
                  onReviewWord={(id) => startRound('all', id)}
                  onMoveWord={mark}
                  onRemoveWord={(id) => void remove(id)}
                />
              )}
              {filter === 'learning' && (
                <AnkiColumn
                  bucket="learning"
                  titleId="anki-col-learning"
                  title="Chưa nhớ"
                  emptyText="Tuyệt vời! Hiện không còn từ nào trong mục Chưa nhớ."
                  reviewButtonLabel="Ôn lại mục Chưa nhớ"
                  items={filteredWords}
                  page={page}
                  playableCount={playableLearning.length}
                  records={records}
                  hideMeaning={hideLearningMeaning}
                  busyId={busy}
                  onToggleMeaning={() => setHideLearningMeaning((v) => !v)}
                  onReviewBucket={() => startRound('learning')}
                  onReviewWord={(id) => startRound('learning', id)}
                  onMoveWord={(id, target) => mark(id, target)}
                  onRemoveWord={(id) => void remove(id)}
                />
              )}
              {filter === 'remembered' && (
                <AnkiColumn
                  bucket="remembered"
                  titleId="anki-col-remembered"
                  title="Đã nhớ"
                  emptyText="Chưa có từ nào được đánh dấu Đã nhớ. Bấm “Học” để ôn bằng Flashcard hoặc chọn “Đánh dấu Đã nhớ” ở mục Chưa nhớ."
                  reviewButtonLabel="Ôn lại mục Đã nhớ"
                  items={filteredWords}
                  page={page}
                  playableCount={playableRemembered.length}
                  records={records}
                  hideMeaning={hideRememberedMeaning}
                  busyId={busy}
                  onToggleMeaning={() => setHideRememberedMeaning((v) => !v)}
                  onReviewBucket={() => startRound('remembered')}
                  onReviewWord={(id) => startRound('remembered', id)}
                  onMoveWord={(id, target) => mark(id, target)}
                  onRemoveWord={(id) => void remove(id)}
                />
              )}
              <WordPagination
                page={page}
                pages={pages}
                onChange={showWordList}
                label="Phân trang cuối danh sách"
              />
            </div>
          </LayoutGroup>
        ))}
    </>
  );
}
