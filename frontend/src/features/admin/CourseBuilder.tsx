import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookText,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileUp,
  Headphones,
  Layers,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
  Volume2,
  X,
} from 'lucide-react';
import { UserFacingError } from '../../shared/ui/messages';
import { isPlayableAudio } from '../../shared/api/media';
import { allPages, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, InlineReveal, SPRING_PILL } from '../../shared/ui/Motion';
import { AdminDialog } from './AdminDialog';
import { listAdmin, readAdmin } from './api';
import { AdminEditor } from './AdminPage';
import { ImportForm } from './ImportPage';
import { AssessmentEditor } from './AssessmentsPage';

type Course = Schema<'Course'>;
type Module = Schema<'Module'>;
type Lesson = Schema<'Lesson'>;
type Vocabulary = Schema<'Vocabulary'>;
type Content = Schema<'LearningContent'>;
type Assessment = Schema<'Assessment'>;

type Crumb = { label: string; to?: string };

function BuilderBreadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav className="ui-breadcrumb" aria-label="Breadcrumb">
      <ol>
        {items.map((item, i) => (
          <li key={item.to ?? `${item.label}-${i}`}>
            {i > 0 && <ChevronRight size={14} aria-hidden="true" className="ui-breadcrumb-sep" />}
            {item.to && i < items.length - 1 ? (
              <Link to={item.to}>{item.label}</Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined}>{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function StatusBadge({
  published,
  activeLabel = 'Đã xuất bản',
  draftLabel = 'Bản nháp',
}: {
  published: boolean;
  activeLabel?: string;
  draftLabel?: string;
}) {
  return (
    <span className={`admin-status ${published ? 'published' : ''}`}>
      {published ? activeLabel : draftLabel}
    </span>
  );
}

export function CourseDetailPage() {
  const { courseId = '' } = useParams();
  const [editing, setEditing] = useState<'course' | 'new-module' | string>();
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');

  const data = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        const [course, modules, lessons] = await Promise.all([
          readAdmin('courses', courseId, signal) as Promise<Course>,
          listAdmin('modules', courseId, signal) as Promise<Module[]>,
          listAdmin('lessons', '', signal) as Promise<Lesson[]>,
        ]);
        const sortedModules = [...modules].sort((a, b) => a.orderNo - b.orderNo);
        const lessonCounts = new Map<string, { total: number; published: number }>();
        for (const l of lessons) {
          const entry = lessonCounts.get(l.moduleId) ?? { total: 0, published: 0 };
          entry.total++;
          if (l.published) entry.published++;
          lessonCounts.set(l.moduleId, entry);
        }
        return { course, modules: sortedModules, lessonCounts };
      },
      [courseId],
    ),
  );

  if (data.loading) return <Loading text="Đang tải khóa học…" />;
  if (!data.data) return <ErrorState error={data.error} retry={data.retry} />;

  const { course, modules, lessonCounts } = data.data;
  const nextOrderNo = modules.reduce((max, m) => Math.max(max, m.orderNo), 0) + 1;
  const totalLessons = modules.reduce((s, m) => s + (lessonCounts.get(m.moduleId)?.total ?? 0), 0);

  return (
    <>
      <BuilderBreadcrumb
        items={[{ label: 'Khóa học', to: '/admin/courses' }, { label: course.name }]}
      />

      <motion.section
        className="course-hero admin-builder-hero"
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT_QUINT }}
      >
        <div className="course-hero-main">
          <div className="stack course-hero-copy">
            <div className="inline-actions">
              <StatusBadge published={course.published} />
            </div>
            <h1>{course.name}</h1>

            <div className="course-hero-meta">
              <span>
                <Layers size={15} aria-hidden="true" />
                {modules.length} chủ đề
              </span>
              <span>
                <BookOpen size={15} aria-hidden="true" />
                {totalLessons} bài học
              </span>
            </div>
          </div>

          <div className="inline-actions admin-hero-actions">
            <button
              className="button hero-secondary-btn"
              type="button"
              disabled={busy}
              onClick={data.retry}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Làm mới
            </button>
            <button
              className="button hero-secondary-btn"
              type="button"
              disabled={busy}
              onClick={() => {
                setSuccess('');
                setEditing('course');
              }}
            >
              <Pencil size={15} aria-hidden="true" />
              Sửa khóa học
            </button>
            <button
              className="button hero-primary-btn"
              type="button"
              disabled={busy}
              onClick={() => {
                setSuccess('');
                setEditing('new-module');
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Thêm chủ đề
            </button>
          </div>
        </div>
      </motion.section>

      {success && (
        <InlineReveal revealKey={success}>
          <p className="notice success" role="status">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{success}</span>
          </p>
        </InlineReveal>
      )}

      {editing === 'course' && (
        <AdminDialog title="Soạn nội dung" busy={busy} onClose={() => setEditing(undefined)}>
          <AdminEditor
            key={`course-${courseId}`}
            kind="courses"
            id={courseId}
            onPending={setBusy}
            onClose={() => setEditing(undefined)}
            onSaved={() => {
              setSuccess('Đã lưu khóa học.');

              setEditing(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {editing === 'new-module' && (
        <AdminDialog title="Soạn nội dung" busy={busy} onClose={() => setEditing(undefined)}>
          <AdminEditor
            key={`new-module-${nextOrderNo}`}
            kind="modules"
            preset={{ courseId, orderNo: String(nextOrderNo) }}
            onPending={setBusy}
            onClose={() => setEditing(undefined)}
            onSaved={() => {
              setSuccess('Đã thêm chủ đề.');

              setEditing(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {editing && editing !== 'course' && editing !== 'new-module' && (
        <AdminDialog title="Soạn nội dung" busy={busy} onClose={() => setEditing(undefined)}>
          <AdminEditor
            key={`module-${editing}`}
            kind="modules"
            id={editing}
            onPending={setBusy}
            onClose={() => setEditing(undefined)}
            onSaved={() => {
              setSuccess('Đã lưu chủ đề.');

              setEditing(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {!modules.length ? (
        <Empty title="Khóa học chưa có chủ đề." />
      ) : (
        <div className="ad-builder-list" role="list" aria-label="Danh sách chủ đề">
          {modules.map((m, idx) => {
            const count = lessonCounts.get(m.moduleId) ?? { total: 0, published: 0 };
            return (
              <motion.article
                className="panel ad-builder-item"
                role="listitem"
                key={m.moduleId}
                initial={{ opacity: 0.92, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: Math.min(idx, 8) * 0.035,
                  ease: EASE_OUT_QUINT,
                }}
              >
                <div className="ad-builder-lead">
                  <div className="ad-builder-meta">
                    <div className="inline-actions">
                      <span className="module-index-badge">Chủ đề {m.orderNo}</span>
                      <h2>{m.title}</h2>
                      <StatusBadge published={m.published} />
                    </div>
                    <p className="muted">
                      {count.total} bài học · {count.published} đã xuất bản
                    </p>
                  </div>
                </div>
                <div className="inline-actions">
                  <button
                    className="text-button admin-edit-btn"
                    type="button"
                    disabled={busy}
                    aria-label={`Sửa ${m.title}`}
                    onClick={() => {
                      setSuccess('');
                      setEditing(m.moduleId);
                    }}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    Sửa
                  </button>
                  <Link
                    className="button sm"
                    to={`/admin/courses/${courseId}/modules/${m.moduleId}`}
                  >
                    Xem bài học
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </>
  );
}

export function ModuleDetailPage() {
  const { courseId = '', moduleId = '' } = useParams();
  const [panel, setPanel] = useState<'module' | 'new-lesson' | 'import' | string>();
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');

  const data = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        const [course, mod, lessons] = await Promise.all([
          readAdmin('courses', courseId, signal) as Promise<Course>,
          readAdmin('modules', moduleId, signal) as Promise<Module>,
          listAdmin('lessons', moduleId, signal) as Promise<Lesson[]>,
        ]);
        const sortedLessons = [...lessons].sort((a, b) => a.orderNo - b.orderNo);

        const [words, contents, exercises] = await Promise.all([
          listAdmin('vocabulary', '', signal).catch(() => null) as Promise<Vocabulary[] | null>,
          listAdmin('learning-contents', '', signal).catch(() => null) as Promise<Content[] | null>,
          allPages<Assessment>('/admin/assessments?type=EXERCISE', signal).catch(() => null),
        ]);
        const vocabMap = new Map<string, number>();
        if (words)
          for (const w of words) vocabMap.set(w.lessonId, (vocabMap.get(w.lessonId) ?? 0) + 1);
        const contentMap = new Map<string, number>();
        if (contents)
          for (const c of contents)
            contentMap.set(c.lessonId, (contentMap.get(c.lessonId) ?? 0) + 1);
        const exerciseMap = new Map<string, Assessment>();
        if (exercises)
          for (const ex of exercises) if (ex.lessonId) exerciseMap.set(ex.lessonId, ex);

        return {
          course,
          module: mod,
          lessons: sortedLessons,
          vocabMap: words ? vocabMap : null,
          contentMap: contents ? contentMap : null,
          exerciseMap: exercises ? exerciseMap : null,
        };
      },
      [courseId, moduleId],
    ),
  );

  if (data.loading) return <Loading text="Đang tải chủ đề…" />;
  if (!data.data) return <ErrorState error={data.error} retry={data.retry} />;

  const { course, module: mod, lessons, vocabMap, contentMap, exerciseMap } = data.data;
  const nextOrderNo = lessons.reduce((max, l) => Math.max(max, l.orderNo), 0) + 1;
  const publishedLessons = lessons.filter((l) => l.published).length;

  return (
    <>
      <BuilderBreadcrumb
        items={[
          { label: 'Khóa học', to: '/admin/courses' },
          { label: course.name, to: `/admin/courses/${courseId}` },
          { label: mod.title },
        ]}
      />

      <motion.section
        className="course-hero admin-builder-hero"
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT_QUINT }}
      >
        <div className="course-hero-main">
          <div className="stack course-hero-copy">
            <div className="inline-actions">
              <span className="hero-eyebrow-pill">Chủ đề {mod.orderNo}</span>
              <StatusBadge published={mod.published} />
            </div>
            <h1>{mod.title}</h1>

            <div className="course-hero-meta">
              <span>
                <BookOpen size={15} aria-hidden="true" />
                {lessons.length} bài học
              </span>
              <span>
                <CheckCircle2 size={15} aria-hidden="true" />
                {publishedLessons} đã xuất bản
              </span>
            </div>
          </div>

          <div className="inline-actions admin-hero-actions">
            <button
              className="button hero-secondary-btn"
              type="button"
              disabled={busy}
              onClick={data.retry}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Làm mới
            </button>
            <button
              className="button hero-secondary-btn"
              type="button"
              disabled={busy}
              onClick={() => {
                setSuccess('');
                setPanel('module');
              }}
            >
              <Pencil size={15} aria-hidden="true" />
              Sửa chủ đề
            </button>
            <button
              className="button hero-secondary-btn"
              type="button"
              disabled={busy}
              onClick={() => {
                setSuccess('');
                setPanel(panel === 'import' ? undefined : 'import');
              }}
            >
              <FileUp size={15} aria-hidden="true" />
              Nhập từ Word (.docx)
            </button>
            <button
              className="button hero-primary-btn"
              type="button"
              disabled={busy}
              onClick={() => {
                setSuccess('');
                setPanel('new-lesson');
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Thêm bài học
            </button>
          </div>
        </div>
      </motion.section>

      {success && (
        <InlineReveal revealKey={success}>
          <p className="notice success" role="status">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{success}</span>
          </p>
        </InlineReveal>
      )}

      {panel === 'module' && (
        <AdminDialog title="Soạn nội dung" busy={busy} onClose={() => setPanel(undefined)}>
          <AdminEditor
            key={`module-${moduleId}`}
            kind="modules"
            id={moduleId}
            onPending={setBusy}
            onClose={() => setPanel(undefined)}
            onSaved={() => {
              setSuccess('Đã lưu chủ đề.');

              setPanel(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {panel === 'new-lesson' && (
        <AdminDialog title="Soạn nội dung" busy={busy} onClose={() => setPanel(undefined)}>
          <AdminEditor
            key={`new-lesson-${nextOrderNo}`}
            kind="lessons"
            preset={{ moduleId, orderNo: String(nextOrderNo) }}
            onPending={setBusy}
            onClose={() => setPanel(undefined)}
            onSaved={() => {
              setSuccess('Đã thêm bài học.');

              setPanel(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {panel === 'import' && (
        <AdminDialog wide title="Nhập dữ liệu" busy={busy} onClose={() => setPanel(undefined)}>
          <div className="ad-dialog-toolbar">
            <button
              className="text-button"
              type="button"
              disabled={busy}
              onClick={() => setPanel(undefined)}
            >
              <X size={15} aria-hidden="true" />
              Đóng
            </button>
          </div>
          <ImportForm
            key={`import-lesson-${moduleId}-${nextOrderNo}`}
            kind="lessons"
            fixedTarget={{ id: moduleId, label: mod.title }}
            onPending={setBusy}
            onImported={() => {
              setPanel(undefined);
              setSuccess('Đã nhập bài học từ Word.');

              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {panel && panel !== 'module' && panel !== 'new-lesson' && panel !== 'import' && (
        <AdminDialog title="Soạn nội dung" busy={busy} onClose={() => setPanel(undefined)}>
          <AdminEditor
            key={`lesson-${panel}`}
            kind="lessons"
            id={panel}
            onPending={setBusy}
            onClose={() => setPanel(undefined)}
            onSaved={() => {
              setSuccess('Đã lưu bài học.');

              setPanel(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {!lessons.length ? (
        <Empty title="Chủ đề chưa có bài học." />
      ) : (
        <div className="ad-builder-list" role="list" aria-label="Danh sách bài học">
          {lessons.map((l, idx) => {
            const ex = exerciseMap?.get(l.lessonId);
            return (
              <motion.article
                className="panel ad-builder-item"
                role="listitem"
                key={l.lessonId}
                initial={{ opacity: 0.92, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: Math.min(idx, 8) * 0.035,
                  ease: EASE_OUT_QUINT,
                }}
              >
                <div className="ad-builder-lead">
                  <div className="ad-builder-meta">
                    <div className="inline-actions">
                      <span className="module-index-badge">Bài {l.orderNo}</span>
                      <h2>{l.title}</h2>
                      <StatusBadge published={l.published} />
                    </div>
                    <p className="muted">
                      {vocabMap ? `${vocabMap.get(l.lessonId) ?? 0} từ vựng` : 'Từ vựng: —'} ·{' '}
                      {contentMap ? `${contentMap.get(l.lessonId) ?? 0} học liệu` : 'Học liệu: —'} ·{' '}
                      {exerciseMap
                        ? ex?.ready
                          ? `Bài tập sẵn sàng (${ex.questionCount} câu)`
                          : ex
                            ? `Bài tập nháp (${ex.questionCount} câu)`
                            : 'Chưa có bài tập'
                        : 'Bài tập: —'}
                    </p>
                  </div>
                </div>
                <div className="inline-actions">
                  <button
                    className="text-button admin-edit-btn"
                    type="button"
                    disabled={busy}
                    aria-label={`Sửa ${l.title}`}
                    onClick={() => {
                      setSuccess('');
                      setPanel(l.lessonId);
                    }}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    Sửa
                  </button>
                  <Link
                    className="button sm"
                    to={`/admin/courses/${courseId}/modules/${moduleId}/lessons/${l.lessonId}`}
                  >
                    Soạn bài
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </>
  );
}

type LessonTab = 'info' | 'vocab' | 'GRAMMAR' | 'LISTENING' | 'READING' | 'exercise';

export function LessonDetailPage() {
  const { courseId = '', moduleId = '', lessonId = '' } = useParams();
  const [tab, setTab] = useState<LessonTab>('info');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [editingWord, setEditingWord] = useState<string>();
  const [editingContent, setEditingContent] = useState<'new' | string>();
  const [creatingExercise, setCreatingExercise] = useState(false);

  const data = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        const [course, mod, lesson, words, contents, exercises] = await Promise.all([
          readAdmin('courses', courseId, signal) as Promise<Course>,
          readAdmin('modules', moduleId, signal) as Promise<Module>,
          readAdmin('lessons', lessonId, signal) as Promise<Lesson>,
          listAdmin('vocabulary', lessonId, signal) as Promise<Vocabulary[]>,
          listAdmin('learning-contents', lessonId, signal) as Promise<Content[]>,
          allPages<Assessment>('/admin/assessments?type=EXERCISE', signal).catch(() => null),
        ]);
        const exercise = exercises?.find((ex) => ex.lessonId === lessonId) ?? null;
        return {
          course,
          module: mod,
          lesson,
          words,
          contents,
          exercise,
          exercisesLoaded: !!exercises,
        };
      },
      [courseId, moduleId, lessonId],
    ),
  );

  if (data.loading) return <Loading text="Đang tải bài học…" />;
  if (!data.data) return <ErrorState error={data.error} retry={data.retry} />;

  const { course, module: mod, lesson, words, contents, exercise, exercisesLoaded } = data.data;
  const filteredContents = contents.filter((c) => c.type === tab);
  const tabs: [LessonTab, string][] = [
    ['info', 'Thông tin bài'],
    ['vocab', `Từ vựng (${words.length})`],
    ['GRAMMAR', `Ngữ pháp (${contents.filter((c) => c.type === 'GRAMMAR').length})`],
    ['LISTENING', `Bài nghe (${contents.filter((c) => c.type === 'LISTENING').length})`],
    ['READING', `Bài đọc (${contents.filter((c) => c.type === 'READING').length})`],
    ['exercise', `Bài tập cuối bài${exercise?.ready ? ' ✓' : ''}`],
  ];

  return (
    <>
      <BuilderBreadcrumb
        items={[
          { label: 'Khóa học', to: '/admin/courses' },
          { label: course.name, to: `/admin/courses/${courseId}` },
          { label: mod.title, to: `/admin/courses/${courseId}/modules/${moduleId}` },
          { label: `Bài ${lesson.orderNo}: ${lesson.title}` },
        ]}
      />

      <motion.section
        className="course-hero admin-builder-hero"
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT_QUINT }}
      >
        <div className="course-hero-main">
          <div className="stack course-hero-copy">
            <div className="inline-actions">
              <StatusBadge published={lesson.published} />
            </div>
            <h1>
              Bài {lesson.orderNo}: {lesson.title}
            </h1>

            <div className="course-hero-meta">
              <span>{words.length} từ vựng</span>
              <span>{contents.length} học liệu</span>
              <span>
                <ClipboardCheck size={15} aria-hidden="true" />
                {exercise?.ready
                  ? `Bài tập sẵn sàng (${exercise.questionCount} câu)`
                  : exercise
                    ? `Bài tập nháp (${exercise.questionCount} câu)`
                    : 'Chưa có bài tập'}
              </span>
            </div>
          </div>

          <div className="inline-actions admin-hero-actions">
            <button
              className="button hero-secondary-btn"
              type="button"
              disabled={busy}
              onClick={data.retry}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Làm mới
            </button>
            <Link
              className="button hero-secondary-btn"
              to={`/admin/courses/${courseId}/modules/${moduleId}`}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Về chủ đề
            </Link>
          </div>
        </div>
      </motion.section>

      {success && (
        <InlineReveal revealKey={success}>
          <p className="notice success" role="status">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{success}</span>
          </p>
        </InlineReveal>
      )}

      <LayoutGroup id="admin-lesson-tabs">
        <div
          className="segmented-group ad-lesson-tabs"
          role="tablist"
          aria-label="Thành phần bài học"
        >
          {tabs.map(([key, label]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={busy}
                className={`segmented-tab${active ? ' active' : ''}`}
                onClick={() => {
                  if (key === tab) return;
                  setEditingContent(undefined);
                  setTab(key);
                  setSuccess('');
                }}
              >
                {active && (
                  <motion.span
                    layoutId="admin-lesson-tab-pill"
                    className="segmented-tab-pill"
                    aria-hidden="true"
                    transition={SPRING_PILL}
                  />
                )}
                <span className="segmented-tab-label">{label}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <InlineReveal revealKey={tab} className="stack">
        {tab === 'info' && (
          <AdminEditor
            key={`lesson-info-${lessonId}-${lesson.title}-${lesson.orderNo}-${lesson.published}`}
            kind="lessons"
            id={lessonId}
            onPending={setBusy}
            onSaved={() => {
              setSuccess('Đã lưu bài học.');

              data.retry();
            }}
          />
        )}

        {tab === 'vocab' && (
          <>
            <div className="between ad-tab-bar">
              <h2>Từ vựng</h2>
              <button
                className="button"
                type="button"
                disabled={busy}
                onClick={() => {
                  setSuccess('');
                  setEditingWord(undefined);
                  setShowImport((v) => !v);
                }}
              >
                <FileUp size={16} aria-hidden="true" />
                Nhập từ Excel (.xlsx)
              </button>
            </div>
            {showImport && (
              <AdminDialog
                wide
                title="Nhập dữ liệu"
                busy={busy}
                onClose={() => setShowImport(false)}
              >
                <div className="ad-dialog-toolbar">
                  <button
                    className="text-button"
                    type="button"
                    disabled={busy}
                    onClick={() => setShowImport(false)}
                  >
                    <X size={15} aria-hidden="true" />
                    Đóng
                  </button>
                </div>
                <ImportForm
                  key={`vocab-import-${lessonId}`}
                  kind="vocabulary"
                  fixedTarget={{ id: lessonId, label: lesson.title }}
                  onPending={setBusy}
                  onImported={() => {
                    setShowImport(false);
                    setSuccess('Đã nhập từ vựng.');

                    data.retry();
                  }}
                />
              </AdminDialog>
            )}
            {editingWord && (
              <AdminDialog
                title="Soạn nội dung"
                busy={busy}
                onClose={() => setEditingWord(undefined)}
              >
                <AdminEditor
                  key={`word-${editingWord}`}
                  kind="vocabulary"
                  id={editingWord}
                  onPending={setBusy}
                  onClose={() => setEditingWord(undefined)}
                  onSaved={() => {
                    setSuccess('Đã cập nhật từ vựng.');

                    setEditingWord(undefined);
                    data.retry();
                  }}
                />
              </AdminDialog>
            )}
            {!words.length ? (
              <Empty title="Bài học chưa có từ vựng." />
            ) : (
              <div className="panel admin-table-wrap" tabIndex={0}>
                <table className="admin-table">
                  <caption>Từ vựng · {words.length} từ</caption>
                  <thead>
                    <tr>
                      <th scope="col">Từ</th>
                      <th scope="col">Nghĩa</th>
                      <th scope="col">Ví dụ</th>
                      <th scope="col">Trạng thái</th>
                      <th scope="col">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {words.map((w) => (
                      <tr key={w.vocabularyId}>
                        <th scope="row">
                          <strong>{w.word}</strong>
                          {w.phonetic && <small className="admin-subline">{w.phonetic}</small>}
                        </th>
                        <td>{w.meaning}</td>
                        <td>{w.example || '—'}</td>
                        <td>
                          <StatusBadge published={w.published} />
                        </td>
                        <td>
                          <button
                            className="text-button admin-edit-btn"
                            type="button"
                            disabled={busy}
                            aria-label={`Sửa ${w.word}`}
                            onClick={() => {
                              setShowImport(false);
                              setEditingWord(w.vocabularyId);
                            }}
                          >
                            <Pencil size={14} aria-hidden="true" />
                            Sửa
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {(tab === 'GRAMMAR' || tab === 'LISTENING' || tab === 'READING') && (
          <>
            <div className="between ad-tab-bar">
              <h2>
                {tab === 'LISTENING' ? 'Bài nghe' : tab === 'GRAMMAR' ? 'Ngữ pháp' : 'Bài đọc'}
              </h2>
              <button
                className="button"
                type="button"
                disabled={busy}
                onClick={() => {
                  setSuccess('');
                  setEditingContent('new');
                }}
              >
                <Plus size={16} aria-hidden="true" />
                {tab === 'LISTENING'
                  ? 'Thêm bài nghe'
                  : tab === 'GRAMMAR'
                    ? 'Thêm ngữ pháp'
                    : 'Thêm bài đọc'}
              </button>
            </div>
            {editingContent === 'new' && (
              <AdminDialog
                title="Soạn nội dung"
                busy={busy}
                onClose={() => setEditingContent(undefined)}
              >
                <AdminEditor
                  key={`new-content-${lessonId}`}
                  kind="learning-contents"
                  preset={{ lessonId, type: tab }}
                  onPending={setBusy}
                  onClose={() => setEditingContent(undefined)}
                  onSaved={() => {
                    setSuccess('Đã lưu bản nháp. Chọn Sửa để xuất bản.');

                    setEditingContent(undefined);
                    data.retry();
                  }}
                />
              </AdminDialog>
            )}
            {editingContent && editingContent !== 'new' && (
              <AdminDialog
                title="Soạn nội dung"
                busy={busy}
                onClose={() => setEditingContent(undefined)}
              >
                <AdminEditor
                  key={`content-${editingContent}`}
                  kind="learning-contents"
                  id={editingContent}
                  onPending={setBusy}
                  onClose={() => setEditingContent(undefined)}
                  onSaved={() => {
                    setSuccess('Đã lưu thay đổi học liệu.');

                    setEditingContent(undefined);
                    data.retry();
                  }}
                />
              </AdminDialog>
            )}
            {!filteredContents.length ? (
              <Empty title="Chưa có học liệu phù hợp trong bài này." />
            ) : (
              <div className="ad-builder-list" role="list" aria-label="Danh sách học liệu">
                {filteredContents.map((c) => {
                  const Icon =
                    c.type === 'LISTENING'
                      ? Headphones
                      : c.type === 'GRAMMAR'
                        ? NotebookPen
                        : BookText;
                  const tone =
                    c.type === 'LISTENING'
                      ? 'secondary'
                      : c.type === 'GRAMMAR'
                        ? 'primary'
                        : 'accent';
                  const typeLabel =
                    c.type === 'LISTENING' ? 'Nghe' : c.type === 'GRAMMAR' ? 'Ngữ pháp' : 'Đọc';
                  return (
                    <article className="panel ad-builder-item" role="listitem" key={c.contentId}>
                      <div className="ad-builder-lead align-top">
                        <span aria-hidden="true" className={`section-icon ${tone}`}>
                          <Icon size={18} />
                        </span>
                        <div className="ad-builder-meta">
                          <div className="inline-actions">
                            <Badge tone={tone}>{typeLabel}</Badge>
                            <h2>{c.title}</h2>
                            <StatusBadge published={c.published} />
                          </div>
                          {c.type === 'LISTENING' &&
                          c.resourceUrl &&
                          isPlayableAudio(c.resourceUrl) ? (
                            <div className="audio-player-shell ad-audio-shell">
                              <div className="audio-player-meta">
                                <Volume2 size={15} aria-hidden="true" />
                                <span>Nghe thử</span>
                              </div>
                              <audio
                                className="ad-audio-preview"
                                aria-label={c.title}
                                controls
                                preload="none"
                                src={c.resourceUrl}
                              />
                            </div>
                          ) : (
                            c.text && <p className="muted ad-snippet">{c.text}</p>
                          )}
                          {c.availability === 'UNAVAILABLE' && (
                            <p className="notice">Chưa mở được học liệu này.</p>
                          )}
                        </div>
                      </div>
                      <button
                        className="text-button admin-edit-btn"
                        type="button"
                        disabled={busy}
                        aria-label={`Sửa ${c.title}`}
                        onClick={() => setEditingContent(c.contentId)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Sửa
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'exercise' && (
          <>
            {!exercisesLoaded ? (
              <ErrorState
                error={new UserFacingError('Không tải được danh sách bài tập cuối bài.')}
                retry={data.retry}
              />
            ) : exercise ? (
              <>
                <div className="ad-summary between">
                  <p>
                    <strong>{exercise.title}</strong> · {exercise.questionCount} câu hỏi
                  </p>
                  <StatusBadge
                    published={exercise.ready}
                    activeLabel="Sẵn sàng"
                    draftLabel="Bản nháp"
                  />
                </div>
                <AssessmentEditor
                  key={`exercise-${exercise.assessmentId}`}
                  id={exercise.assessmentId}
                  onPending={setBusy}
                  onSaved={(_, message) => {
                    setSuccess(message);

                    data.retry();
                  }}
                />
              </>
            ) : creatingExercise ? (
              <AdminDialog
                title="Soạn nội dung"
                busy={busy}
                onClose={() => setCreatingExercise(false)}
              >
                <AssessmentEditor
                  key={`new-exercise-${lessonId}`}
                  preset={{ type: 'EXERCISE', courseId, lessonId }}
                  onPending={setBusy}
                  onClose={() => setCreatingExercise(false)}
                  onSaved={() => {
                    setSuccess('Đã tạo bài tập. Thêm câu hỏi để mở bài cho học viên.');

                    setCreatingExercise(false);
                    data.retry();
                  }}
                />
              </AdminDialog>
            ) : (
              <div className="panel stack">
                <h2>Chưa có bài tập cuối bài</h2>
                <p className="muted">Tạo bài tập và thêm câu hỏi trước khi xuất bản bài học.</p>
                <div>
                  <button
                    className="button"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSuccess('');
                      setCreatingExercise(true);
                    }}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Tạo bài tập cuối bài
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </InlineReveal>
    </>
  );
}
