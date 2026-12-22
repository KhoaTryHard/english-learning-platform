import { AdminDialog } from './AdminDialog';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookText,
  ChevronRight,
  FileUp,
  Headphones,
  Layers,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { Fragment, useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { allPages, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, Loading } from '../../shared/ui/States';
import { InlineReveal } from '../../shared/ui/Motion';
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

function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav className="ad-breadcrumb" aria-label="Breadcrumb">
      {items.map((item, i) => (
        <Fragment key={item.to ?? `${item.label}-${i}`}>
          {i > 0 && <ChevronRight size={14} aria-hidden="true" />}
          {item.to && i < items.length - 1 ? (
            <Link to={item.to}>{item.label}</Link>
          ) : (
            <span aria-current={i === items.length - 1 ? 'page' : undefined}>{item.label}</span>
          )}
        </Fragment>
      ))}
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

const audioUrlPattern = /^(https:\/\/|\/api\/v1\/media\/audio\/[0-9a-f-]{36}$)/i;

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

  return (
    <>
      <Breadcrumb items={[{ label: 'Khóa học', to: '/admin/courses' }, { label: course.name }]} />
      <div className="ad-resource-heading">
        <header className="page-heading">
          <div className="ad-flex">
            <h1>{course.name}</h1>
            <StatusBadge published={course.published} />
          </div>
          <p className="muted">
            Quản lý Module thuộc khóa học này — không cần chọn lại &ldquo;Khóa học đích&rdquo;.
          </p>
        </header>
        <div className="admin-actions">
          <button className="button secondary" type="button" disabled={busy} onClick={data.retry}>
            <RefreshCw />
            Làm mới
          </button>
          <button
            className="button secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              setSuccess('');
              setEditing('course');
            }}
          >
            <Pencil />
            Sửa khóa học
          </button>
          <button
            className="button"
            type="button"
            disabled={busy}
            onClick={() => {
              setSuccess('');
              setEditing('new-module');
            }}
          >
            <Plus />
            Thêm Module
          </button>
        </div>
      </div>

      {success && (
        <InlineReveal revealKey={success}>
          <p className="notice success" role="status">
            {success}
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
              setSuccess('Đã lưu thay đổi khóa học trên máy chủ.');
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
              setSuccess('Đã thêm Module mới vào khóa học.');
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
              setSuccess('Đã lưu thay đổi Module trên máy chủ.');
              setEditing(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {!modules.length ? (
        <Empty title="Khóa học chưa có Module. Bấm “Thêm Module” để bắt đầu." />
      ) : (
        <div className="ad-builder-list" role="list" aria-label="Danh sách Module">
          {modules.map((m, idx) => {
            const count = lessonCounts.get(m.moduleId) ?? { total: 0, published: 0 };
            return (
              <article className="panel ad-builder-item" role="listitem" key={m.moduleId}>
                <div className="ad-flex">
                  <span aria-hidden="true" className={`ad-icon tone${idx % 4}`}>
                    <Layers />
                  </span>
                  <div className="ad-builder-meta">
                    <div className="ad-flex">
                      <span className="ad-order-chip">#{m.orderNo}</span>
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
                    className="text-button"
                    type="button"
                    disabled={busy}
                    aria-label={`Sửa ${m.title}`}
                    onClick={() => {
                      setSuccess('');
                      setEditing(m.moduleId);
                    }}
                  >
                    <Pencil />
                    Sửa
                  </button>
                  <Link className="button" to={`/admin/courses/${courseId}/modules/${m.moduleId}`}>
                    Xem bài học
                    <ArrowRight />
                  </Link>
                </div>
              </article>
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

        // Load auxiliary summary counts safely so a secondary outage never blocks the module view.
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

  if (data.loading) return <Loading text="Đang tải Module…" />;
  if (!data.data) return <ErrorState error={data.error} retry={data.retry} />;

  const { course, module: mod, lessons, vocabMap, contentMap, exerciseMap } = data.data;
  const nextOrderNo = lessons.reduce((max, l) => Math.max(max, l.orderNo), 0) + 1;

  return (
    <>
      <Breadcrumb
        items={[
          { label: 'Khóa học', to: '/admin/courses' },
          { label: course.name, to: `/admin/courses/${courseId}` },
          { label: mod.title },
        ]}
      />
      <div className="ad-resource-heading">
        <header className="page-heading">
          <div className="ad-flex">
            <h1>{mod.title}</h1>
            <StatusBadge published={mod.published} />
          </div>
          <p className="muted">Tạo bài mới hoặc Import Word (.docx) sẽ tự gắn vào Module này.</p>
        </header>
        <div className="admin-actions">
          <button className="button secondary" type="button" disabled={busy} onClick={data.retry}>
            <RefreshCw />
            Làm mới
          </button>
          <button
            className="button secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              setSuccess('');
              setPanel('module');
            }}
          >
            <Pencil />
            Sửa Module
          </button>
          <button
            className="button secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              setSuccess('');
              setPanel(panel === 'import' ? undefined : 'import');
            }}
          >
            <FileUp />
            Import Word (.docx)
          </button>
          <button
            className="button"
            type="button"
            disabled={busy}
            onClick={() => {
              setSuccess('');
              setPanel('new-lesson');
            }}
          >
            <Plus />
            Thêm bài học
          </button>
        </div>
      </div>

      {success && (
        <InlineReveal revealKey={success}>
          <p className="notice success" role="status">
            {success}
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
              setSuccess('Đã lưu thay đổi Module trên máy chủ.');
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
              setSuccess('Đã thêm bài học mới vào Module.');
              setPanel(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {panel === 'import' && (
        <AdminDialog wide title="Import dữ liệu" busy={busy} onClose={() => setPanel(undefined)}>
          <button
            className="text-button"
            type="button"
            disabled={busy}
            onClick={() => setPanel(undefined)}
          >
            Đóng import
          </button>
          <ImportForm
            key={`import-lesson-${moduleId}-${nextOrderNo}`}
            kind="lessons"
            fixedTarget={{ id: moduleId, label: mod.title }}
            onPending={setBusy}
            onImported={() => {
              setPanel(undefined);
              setSuccess('Đã import bài học từ file Word vào Module này.');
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
              setSuccess('Đã lưu thay đổi bài học trên máy chủ.');
              setPanel(undefined);
              data.retry();
            }}
          />
        </AdminDialog>
      )}

      {!lessons.length ? (
        <Empty title="Module chưa có bài học. Bấm “Thêm bài học” hoặc “Import Word (.docx)”." />
      ) : (
        <div className="ad-builder-list" role="list" aria-label="Danh sách bài học">
          {lessons.map((l, idx) => {
            const ex = exerciseMap?.get(l.lessonId);
            return (
              <article className="panel ad-builder-item" role="listitem" key={l.lessonId}>
                <div className="ad-flex">
                  <span aria-hidden="true" className={`ad-icon tone${idx % 4}`}>
                    <BookOpen />
                  </span>
                  <div className="ad-builder-meta">
                    <div className="ad-flex">
                      <span className="ad-order-chip">Bài {l.orderNo}</span>
                      <h2>{l.title}</h2>
                      <StatusBadge published={l.published} />
                    </div>
                    <p className="muted">
                      {vocabMap ? `${vocabMap.get(l.lessonId) ?? 0} từ vựng` : 'Từ vựng: —'} ·{' '}
                      {contentMap ? `${contentMap.get(l.lessonId) ?? 0} học liệu` : 'Học liệu: —'} ·{' '}
                      {exerciseMap
                        ? ex?.ready
                          ? `Exercise sẵn sàng (${ex.questionCount} câu)`
                          : ex
                            ? `Exercise bản nháp (${ex.questionCount} câu)`
                            : 'Chưa có Exercise'
                        : 'Exercise: —'}
                    </p>
                  </div>
                </div>
                <div className="inline-actions">
                  <button
                    className="text-button"
                    type="button"
                    disabled={busy}
                    aria-label={`Sửa ${l.title}`}
                    onClick={() => {
                      setSuccess('');
                      setPanel(l.lessonId);
                    }}
                  >
                    <Pencil />
                    Sửa
                  </button>
                  <Link
                    className="button"
                    to={`/admin/courses/${courseId}/modules/${moduleId}/lessons/${l.lessonId}`}
                  >
                    Soạn bài
                    <ArrowRight />
                  </Link>
                </div>
              </article>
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
      <Breadcrumb
        items={[
          { label: 'Khóa học', to: '/admin/courses' },
          { label: course.name, to: `/admin/courses/${courseId}` },
          { label: mod.title, to: `/admin/courses/${courseId}/modules/${moduleId}` },
          { label: `Bài ${lesson.orderNo}: ${lesson.title}` },
        ]}
      />
      <div className="ad-resource-heading">
        <header className="page-heading">
          <div className="ad-flex">
            <h1>
              Bài {lesson.orderNo}: {lesson.title}
            </h1>
            <StatusBadge published={lesson.published} />
          </div>
          <p className="muted">
            Chọn từng phần để soạn nội dung. Kiểm tra bài tập cuối bài trước khi xuất bản.
          </p>
        </header>
        <div className="admin-actions">
          <button className="button secondary" type="button" disabled={busy} onClick={data.retry}>
            <RefreshCw />
            Làm mới
          </button>
          <Link className="button secondary" to={`/admin/courses/${courseId}/modules/${moduleId}`}>
            <ArrowLeft />
            Về Module
          </Link>
        </div>
      </div>

      {success && (
        <InlineReveal revealKey={success}>
          <p className="notice success" role="status">
            {success}
          </p>
        </InlineReveal>
      )}

      <div className="ad-lesson-tabs" role="tablist" aria-label="Thành phần bài học">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            disabled={busy}
            className={tab === key ? 'active' : undefined}
            onClick={() => {
              if (key === tab) return;
              setEditingContent(undefined);
              setTab(key);
              setSuccess('');
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <InlineReveal revealKey={tab} className="stack">
        {tab === 'info' && (
          <AdminEditor
            key={`lesson-info-${lessonId}-${lesson.title}-${lesson.orderNo}-${lesson.published}`}
            kind="lessons"
            id={lessonId}
            onPending={setBusy}
            onSaved={() => {
              setSuccess('Đã lưu thông tin bài học trên máy chủ.');
              data.retry();
            }}
          />
        )}

        {tab === 'vocab' && (
          <>
            <div className="ad-resource-heading">
              <p className="muted">
                Từ vựng được gắn trực tiếp vào bài <strong>{lesson.title}</strong>.
              </p>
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
                <FileUp />
                Import Excel (.xlsx)
              </button>
            </div>
            {showImport && (
              <AdminDialog
                wide
                title="Import dữ liệu"
                busy={busy}
                onClose={() => setShowImport(false)}
              >
                <button
                  className="text-button"
                  type="button"
                  disabled={busy}
                  onClick={() => setShowImport(false)}
                >
                  Đóng import
                </button>
                <ImportForm
                  key={`vocab-import-${lessonId}`}
                  kind="vocabulary"
                  fixedTarget={{ id: lessonId, label: lesson.title }}
                  onPending={setBusy}
                  onImported={() => {
                    setShowImport(false);
                    setSuccess('Đã import từ vựng vào bài học.');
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
              <Empty title="Chưa có từ vựng trong bài này. Bấm “Import Excel (.xlsx)” để thêm." />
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
                          {w.phonetic && <small>{w.phonetic}</small>}
                        </th>
                        <td>{w.meaning}</td>
                        <td>{w.example || '—'}</td>
                        <td>
                          <StatusBadge published={w.published} />
                        </td>
                        <td>
                          <button
                            className="text-button"
                            type="button"
                            disabled={busy}
                            aria-label={`Sửa ${w.word}`}
                            onClick={() => {
                              setShowImport(false);
                              setEditingWord(w.vocabularyId);
                            }}
                          >
                            <Pencil />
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
            {
              <div className="ad-resource-heading">
                <p className="muted">
                  {tab === 'LISTENING'
                    ? 'Tải tệp MP3, WAV (tối đa 5 MiB) hoặc dán liên kết HTTPS. Nghe thử trước khi lưu.'
                    : tab === 'GRAMMAR'
                      ? 'Soạn cấu trúc, cách dùng và câu ví dụ.'
                      : 'Thêm tiêu đề và nội dung đoạn đọc.'}
                </p>
                <button
                  className="button"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setSuccess('');
                    setEditingContent('new');
                  }}
                >
                  <Plus />
                  {tab === 'LISTENING'
                    ? 'Thêm bài nghe / Nhập MP3'
                    : tab === 'GRAMMAR'
                      ? 'Thêm ngữ pháp'
                      : 'Thêm bài đọc'}
                </button>
              </div>
            }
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
                    setSuccess('Đã lưu bản nháp. Chọn Sửa và tích Xuất bản để học viên xem được.');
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
                {filteredContents.map((c, idx) => {
                  const Icon =
                    c.type === 'LISTENING'
                      ? Headphones
                      : c.type === 'GRAMMAR'
                        ? NotebookPen
                        : BookText;
                  const typeLabel =
                    c.type === 'LISTENING' ? 'Nghe' : c.type === 'GRAMMAR' ? 'Ngữ pháp' : 'Đọc';
                  return (
                    <article className="panel ad-builder-item" role="listitem" key={c.contentId}>
                      <div
                        className="ad-flex"
                        style={{ alignItems: 'flex-start', minWidth: 0, flex: 1 }}
                      >
                        <span aria-hidden="true" className={`ad-icon tone${idx % 4}`}>
                          <Icon />
                        </span>
                        <div className="ad-builder-meta">
                          <div className="ad-flex">
                            <span className="ad-order-chip">{typeLabel}</span>
                            <h2>{c.title}</h2>
                            <StatusBadge published={c.published} />
                          </div>
                          {c.type === 'LISTENING' &&
                          c.resourceUrl &&
                          audioUrlPattern.test(c.resourceUrl) ? (
                            <audio
                              className="ad-audio-preview"
                              aria-label={c.title}
                              controls
                              preload="none"
                              src={c.resourceUrl}
                            />
                          ) : (
                            c.text && <p className="muted ad-snippet">{c.text}</p>
                          )}
                          {c.availability === 'UNAVAILABLE' && (
                            <p className="notice">Tài nguyên hiện không khả dụng.</p>
                          )}
                        </div>
                      </div>
                      <button
                        className="text-button"
                        type="button"
                        disabled={busy}
                        aria-label={`Sửa ${c.title}`}
                        onClick={() => setEditingContent(c.contentId)}
                      >
                        <Pencil />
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
                error={new Error('Không tải được danh sách bài tập cuối bài.')}
                retry={data.retry}
              />
            ) : exercise ? (
              <>
                <div className="ad-summary between">
                  <p style={{ margin: 0 }}>
                    Bài tập gắn với bài học: <strong>{exercise.title}</strong> ·{' '}
                    {exercise.questionCount} câu hỏi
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
                  onSaved={() => {
                    setSuccess('Đã lưu cấu hình bài tập cuối bài.');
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
                    setSuccess(
                      'Đã tạo Exercise cho bài học. Thêm câu hỏi và bật sẵn sàng để xuất bản.',
                    );
                    setCreatingExercise(false);
                    data.retry();
                  }}
                />
              </AdminDialog>
            ) : (
              <div className="panel stack">
                <h2>Chưa có Exercise cuối bài</h2>
                <p className="muted">
                  Tạo Exercise gắn sẵn vào bài <strong>{lesson.title}</strong> để đủ điều kiện xuất
                  bản bài học.
                </p>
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
                    <Plus />
                    Tạo Exercise cho bài này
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
