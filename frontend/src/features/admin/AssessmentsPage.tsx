import { useCallback, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { assessmentDuration } from '../../shared/ui/learningTitles';
import { UserFacingError, writeFailure } from '../../shared/ui/messages';
import { allPages, mutate, request, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import {
  Empty,
  ErrorState,
  FormError,
  useFieldFeedback,
  Loading,
  PageHeading,
} from '../../shared/ui/States';
import { Toast, Badge, type BadgeTone } from '../../shared/ui/Primitives';
import { InlineReveal, SPRING_PILL } from '../../shared/ui/Motion';
import { AdminFilterBar } from './AdminFilterBar';
import { AdminDialog } from './AdminDialog';

type Assessment = Schema<'Assessment'>;
type Detail = Schema<'AssessmentDetail'>;
type Question = Schema<'AdminQuestion'>;
const path = (id: string) => `/admin/assessments/${encodeURIComponent(id)}`;

const assessmentNames: Record<string, string> = { EXERCISE: 'Bài tập', QUIZ: 'Quiz', TEST: 'Test' };
const assessmentTones: Record<string, BadgeTone> = {
  EXERCISE: 'accent',
  QUIZ: 'secondary',
  TEST: 'primary',
};

export function AdminAssessmentsPage() {
  const [courseId, setCourseId] = useState('');
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useResource(
    useCallback(
      (signal: AbortSignal) => allPages<Assessment>(`/admin/assessments${filter}`, signal),
      [filter],
    ),
  );
  const courses = useResource(
    useCallback((signal: AbortSignal) => allPages<Schema<'Course'>>('/admin/courses', signal), []),
  );
  const results = list.data?.filter((a) =>
    a.title.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')),
  );
  const [page, setPage] = useState(1);
  const tableRef = useRef<HTMLDivElement>(null);
  const pageSize = 10;
  const total = results?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;

  function changePage(next: number) {
    setPage(next);
    tableRef.current?.focus({ preventScroll: true });
    tableRef.current?.scrollIntoView({ block: 'start' });
  }

  const activeType = new URLSearchParams(filter).get('type') || '';

  return (
    <>
      {(creating || selected) && (
        <AdminDialog
          title={creating ? 'Tạo bài mới' : 'Xem / sửa bài'}
          wide
          busy={busy}
          onClose={() => {
            setCreating(false);
            setSelected(undefined);
          }}
        >
          {notice && <Toast tone="success" message={notice} onClose={() => setNotice('')} />}
          <AssessmentEditor
            key={selected || 'new'}
            id={selected}
            onPending={(pending) => {
              if (pending) setNotice('');
              setBusy(pending);
            }}
            onClose={() => {
              setCreating(false);
              setNotice('');
              setSelected(undefined);
            }}
            onSaved={(id, message) => {
              setNotice(message);
              setCreating(false);
              setSelected(id);
              list.retry();
            }}
          />
        </AdminDialog>
      )}

      <PageHeading
        title="Bài tập và kiểm tra"
        actions={
          <>
            <button className="button secondary" type="button" disabled={busy} onClick={list.retry}>
              <RefreshCw size={16} aria-hidden="true" />
              Làm mới
            </button>
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={() => {
                setNotice('');
                setCreating(true);
                setSelected(undefined);
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Tạo bài mới
            </button>
          </>
        }
      />

      <LayoutGroup id="admin-assessment-type-tabs">
        <div className="segmented-group" role="group" aria-label="Lọc theo loại bài">
          {(['', 'EXERCISE', 'QUIZ', 'TEST'] as const).map((t, i) => {
            const active = activeType === t;
            return (
              <button
                key={t || 'ALL'}
                type="button"
                disabled={busy}
                className={`segmented-tab${active ? ' active' : ''}`}
                aria-pressed={active}
                onClick={() => {
                  const params = new URLSearchParams();
                  if (courseId) params.set('courseId', courseId);
                  if (t) params.set('type', t);
                  setType(t);
                  setPage(1);
                  setFilter(params.size ? '?' + params : '');
                  setSelected(undefined);
                  setCreating(false);
                }}
              >
                {active && (
                  <motion.span
                    layoutId="admin-assessment-type-pill"
                    className="segmented-tab-pill"
                    aria-hidden="true"
                    transition={SPRING_PILL}
                  />
                )}
                <span className="segmented-tab-label">
                  {['Tất cả', 'Bài tập', 'Quiz', 'Test'][i]}
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <AdminFilterBar
        layout="pair"
        busy={busy}
        onClear={
          search || courseId || filter
            ? () => {
                setSearch('');
                setCourseId('');
                setType('');
                setFilter('');
                setPage(1);
              }
            : undefined
        }
        onApply={() => {
          const q = new URLSearchParams();
          if (courseId) q.set('courseId', courseId);
          if (type) q.set('type', type);
          setPage(1);
          setFilter(q.size ? `?${q}` : '');
          setSelected(undefined);
          setCreating(false);
        }}
      >
        <label>
          Tìm kiếm
          <div className="input-shell">
            <Search size={16} className="input-icon" aria-hidden="true" />
            <input
              value={search}
              type="search"
              disabled={busy}
              placeholder="Tìm tên đề"
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
        </label>
        <label>
          Khóa học
          <select
            disabled={busy || courses.loading || !!courses.error}
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            <option value="">Tất cả</option>
            {courses.data?.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <button className="button secondary" disabled={busy}>
          Áp dụng
        </button>
      </AdminFilterBar>

      {courses.error ? <ErrorState error={courses.error} retry={courses.retry} /> : null}

      <div className="ad-stack">
        {list.loading ? (
          <Loading text="Đang tải danh sách bài kiểm tra…" />
        ) : list.error ? (
          <ErrorState error={list.error} retry={list.retry} />
        ) : !results?.length ? (
          <Empty title="Chưa có bài phù hợp." />
        ) : (
          <div
            ref={tableRef}
            className="panel admin-table-wrap"
            role="region"
            aria-labelledby="admin-assessment-list"
            tabIndex={0}
          >
            <table className="admin-table">
              <caption id="admin-assessment-list">Danh sách · {total} bài</caption>
              <thead>
                <tr>
                  <th scope="col">Tên bài</th>
                  <th scope="col">Loại</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {results.slice(start, start + pageSize).map((a) => (
                  <tr
                    key={a.assessmentId}
                    className={selected === a.assessmentId ? 'ad-selected' : undefined}
                  >
                    <th scope="row">
                      <div className="admin-row-identity">
                        <span
                          className={`section-icon ${assessmentTones[a.type] || 'primary'}`}
                          aria-hidden="true"
                        >
                          {a.type === 'QUIZ' ? (
                            <Timer size={18} />
                          ) : a.type === 'TEST' ? (
                            <ClipboardList size={18} />
                          ) : (
                            <BookOpen size={18} />
                          )}
                        </span>
                        <div className="admin-row-title-wrap">
                          <strong>{a.title}</strong>
                          <small className="muted ad-row-sub">
                            <Clock size={12} aria-hidden="true" />
                            {a.timeLimitSeconds
                              ? assessmentDuration(a.timeLimitSeconds)
                              : 'Không giới hạn thời gian'}
                          </small>
                        </div>
                      </div>
                    </th>
                    <td>
                      <div className="inline-actions">
                        <Badge tone={assessmentTones[a.type] || 'primary'}>
                          {assessmentNames[a.type]}
                        </Badge>
                        <span className="muted">· {a.questionCount} câu</span>
                      </div>
                    </td>
                    <td>
                      <span className={'admin-status ' + (a.ready ? 'published' : '')}>
                        {a.ready ? 'Sẵn sàng' : 'Bản nháp'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="text-button admin-edit-btn"
                        aria-label={'Xem / sửa ' + a.title}
                        disabled={busy}
                        onClick={() => {
                          setCreating(false);
                          setNotice('');
                          setSelected(a.assessmentId);
                        }}
                      >
                        <Pencil size={14} aria-hidden="true" /> Xem / sửa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pages > 1 && (
              <nav className="ad-user-pages" aria-label="Phân trang bài luyện tập và kiểm tra">
                <span aria-live="polite">
                  {start + 1}–{Math.min(start + pageSize, total)} trong {total} bài
                </span>
                <button
                  type="button"
                  className="button secondary sm"
                  disabled={current === 1}
                  onClick={() => changePage(current - 1)}
                >
                  Trước
                </button>
                <strong>
                  Trang {current} / {pages}
                </strong>
                <button
                  type="button"
                  className="button secondary sm"
                  disabled={current === pages}
                  onClick={() => changePage(current + 1)}
                >
                  Sau
                </button>
              </nav>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function focusEditor(node: HTMLElement | null) {
  if (node?.closest('dialog')) node.focus();
}

export function AssessmentEditor({
  id,
  preset,
  onPending,
  onClose,
  onSaved,
}: {
  id?: string;
  preset?: { type?: Assessment['type']; courseId?: string; lessonId?: string };
  onPending: (v: boolean) => void;
  onClose?: () => void;
  onSaved: (id: string, message: string) => void;
}) {
  const resource = useResource(
    useCallback(
      (signal: AbortSignal) => (id ? request<Detail>(path(id), { signal }) : Promise.resolve(null)),
      [id],
    ),
  );
  if (resource.loading) return <Loading text="Đang tải cấu hình bài kiểm tra…" />;
  if (resource.error)
    return (
      <div className="panel stack">
        {onClose && (
          <button type="button" className="text-button" onClick={onClose}>
            Đóng chỉnh sửa
          </button>
        )}
        <ErrorState error={resource.error} retry={resource.retry} />
      </div>
    );
  return (
    <AssessmentForm
      key={`${id}-${resource.data?.questions.length}`}
      initial={resource.data || undefined}
      preset={preset}
      onPending={onPending}
      onClose={onClose}
      onSaved={onSaved}
      reload={resource.retry}
    />
  );
}

function AssessmentForm({
  initial,
  preset,
  onPending,
  onClose,
  onSaved,
  reload,
}: {
  initial?: Detail;
  preset?: { type?: Assessment['type']; courseId?: string; lessonId?: string };
  onPending: (v: boolean) => void;
  onClose?: () => void;
  onSaved: (id: string, message: string) => void;
  reload: () => void;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [type, setType] = useState<Assessment['type']>(initial?.type || preset?.type || 'EXERCISE');
  const [courseId, setCourseId] = useState(initial?.courseId || preset?.courseId || '');
  const [lessonId, setLessonId] = useState(initial?.lessonId || preset?.lessonId || '');
  const [seconds, setSeconds] = useState(String(initial?.timeLimitSeconds || ''));
  const [ready, setReady] = useState(initial?.ready || false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState<unknown>();
  const feedback = useFieldFeedback(error, [
    'title',
    ...(!initial ? ['courseId', 'lessonId'] : []),
    ...(type === 'EXERCISE' ? [] : ['timeLimitSeconds']),
  ]);

  const [question, setQuestion] = useState<Question | 'new'>();

  const courses = useResource(
    useCallback(
      (signal: AbortSignal) =>
        initial
          ? request<Schema<'Course'>>('/admin/courses/' + encodeURIComponent(initial.courseId), {
              signal,
            }).then((item) => [item])
          : allPages<Schema<'Course'>>('/admin/courses', signal),
      [initial],
    ),
  );
  const lessons = useResource(
    useCallback(
      (signal: AbortSignal) =>
        initial
          ? !initial.lessonId
            ? Promise.resolve([])
            : request<Schema<'Lesson'>>('/admin/lessons/' + encodeURIComponent(initial.lessonId), {
                signal,
              }).then((item) => [item])
          : allPages<Schema<'Lesson'>>('/admin/lessons', signal),
      [initial],
    ),
  );

  async function save(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    onPending(true);
    setError(undefined);

    try {
      const configuration = {
        title: title.trim(),
        timeLimitSeconds: type === 'EXERCISE' ? null : Number(seconds),
      };
      if (
        !configuration.title ||
        (type !== 'EXERCISE' &&
          (!Number.isInteger(configuration.timeLimitSeconds) || Number(seconds) <= 0))
      )
        throw new UserFacingError(
          !configuration.title ? 'Hãy nhập tên bài.' : 'Nhập số giây nguyên từ 1 trở lên.',
          !configuration.title ? 'title' : 'timeLimitSeconds',
        );
      if (!initial && (!courseId || (type === 'EXERCISE' && !lessonId)))
        throw new UserFacingError('Chọn khóa học và bài học liên kết.');
      const body: Schema<'AssessmentPatch'> | Schema<'AssessmentCreate'> = initial
        ? { ...configuration, ready }
        : { ...configuration, type, courseId, lessonId: lessonId || null };
      const result = await mutate<Assessment>(
        initial ? path(initial.assessmentId) : '/admin/assessments',
        initial ? 'PATCH' : 'POST',
        body,
      );
      onSaved(
        result.assessmentId,
        !initial
          ? 'Đã tạo bản nháp. Hãy thêm câu hỏi và đáp án.'
          : initial.ready === ready
            ? 'Đã lưu cấu hình.'
            : ready
              ? 'Bài đã sẵn sàng nhận lượt làm mới.'
              : 'Đã ngừng nhận lượt làm mới.',
      );
    } catch (e) {
      setError(writeFailure(e, 'việc lưu cấu hình'));
    } finally {
      lock.current = false;
      setBusy(false);
      onPending(false);
    }
  }

  const pending = (value: boolean) => {
    setBusy(value);
    onPending(value);
  };

  return (
    <InlineReveal revealKey={initial?.assessmentId || 'new'}>
      <section className="panel admin-editor stack">
        <div className="between admin-editor-header">
          <h2 tabIndex={-1} ref={focusEditor}>
            {initial ? 'Cấu hình bài và câu hỏi' : 'Tạo bài nháp'}
          </h2>
          {onClose && (
            <button type="button" className="text-button" disabled={busy} onClick={onClose}>
              <X size={15} aria-hidden="true" />
              Đóng chỉnh sửa
            </button>
          )}
        </div>
        <form className="stack" onChange={() => setError(undefined)} onSubmit={(e) => void save(e)}>
          <fieldset disabled={busy} className="stack">
            <div className="admin-form-grid">
              <label>
                Tên bài
                <input
                  required
                  maxLength={200}
                  {...feedback.props('title')}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                {feedback.hint('title')}
              </label>
              <label>
                Loại bài
                <select
                  disabled={!!initial || !!preset?.type}
                  value={type}
                  onChange={(e) => setType(e.target.value as Assessment['type'])}
                >
                  {['EXERCISE', 'QUIZ', 'TEST'].map((t) => (
                    <option key={t} value={t}>
                      {assessmentNames[t]}
                    </option>
                  ))}
                </select>
              </label>
              {!initial && (
                <>
                  <label>
                    Khóa học của bài
                    <select
                      required
                      disabled={!!preset?.courseId}
                      {...feedback.props('courseId')}
                      value={courseId}
                      onChange={(e) => {
                        setCourseId(e.target.value);
                        setLessonId('');
                      }}
                    >
                      <option value="">Chọn khóa học</option>
                      {courses.data?.map((c) => (
                        <option key={c.courseId} value={c.courseId}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {feedback.hint('courseId')}
                  </label>
                  <label>
                    Bài học liên kết
                    <select
                      required={type === 'EXERCISE'}
                      disabled={!!preset?.lessonId}
                      {...feedback.props('lessonId')}
                      value={lessonId}
                      onChange={(e) => setLessonId(e.target.value)}
                    >
                      <option value="">
                        {type === 'EXERCISE' ? 'Chọn bài học' : 'Không gắn bài học'}
                      </option>
                      {lessons.data
                        ?.filter((l) => l.courseId === courseId)
                        .map((l) => (
                          <option key={l.lessonId} value={l.lessonId}>
                            {l.title}
                          </option>
                        ))}
                    </select>
                    {feedback.hint('lessonId')}
                  </label>
                </>
              )}
              {type !== 'EXERCISE' && (
                <label>
                  Thời gian (giây)
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    {...feedback.props('timeLimitSeconds')}
                    value={seconds}
                    onChange={(e) => setSeconds(e.target.value)}
                  />
                  {feedback.hint('timeLimitSeconds')}
                </label>
              )}
            </div>
            {initial ? (
              <p className="muted admin-meta-bar">
                Khóa học:{' '}
                <strong>
                  {courses.data?.[0]?.name ??
                    (courses.loading ? 'Đang tải…' : 'Chưa có tên khóa học')}
                </strong>{' '}
                · Bài học:{' '}
                <strong>
                  {initial.lessonId
                    ? (lessons.data?.[0]?.title ??
                      (lessons.loading ? 'Đang tải…' : 'Chưa có tên bài học'))
                    : 'Không gắn bài học'}
                </strong>
              </p>
            ) : (
              <>
                {courses.error ? <ErrorState error={courses.error} retry={courses.retry} /> : null}
                {lessons.error ? <ErrorState error={lessons.error} retry={lessons.retry} /> : null}
              </>
            )}
            {type === 'EXERCISE' && (
              <p className="muted">Bài tập cuối bài không giới hạn thời gian.</p>
            )}
            {initial && (
              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  checked={ready}
                  onChange={(e) => setReady(e.target.checked)}
                  aria-describedby="assessment-readiness-help"
                />{' '}
                Sẵn sàng nhận lượt làm mới
              </label>
            )}
            {initial && (
              <p className="muted" id="assessment-readiness-help">
                Cần ít nhất một câu hỏi có đáp án đúng. Thay đổi chỉ áp dụng cho lượt làm mới.
              </p>
            )}
            <div>
              <button className="button" type="submit">
                {busy ? 'Đang lưu…' : 'Lưu cấu hình'}
              </button>
            </div>
          </fieldset>
          <FormError error={feedback.summary} />
        </form>
        {initial && (
          <div className="stack ad-questions-section">
            <div className="between">
              <h3>Câu hỏi ({initial.questionCount})</h3>
              <button
                type="button"
                className="button secondary sm"
                disabled={busy}
                onClick={() => setQuestion('new')}
              >
                <Plus size={15} aria-hidden="true" />
                Thêm câu hỏi
              </button>
            </div>
            {initial.questions.length === 0 ? (
              <p className="muted">Chưa có câu hỏi.</p>
            ) : (
              <div className="stack">
                {initial.questions.map((q, index) => (
                  <div className="admin-question-row ad-question" key={q.questionId}>
                    <div className="between">
                      <div className="admin-question-copy">
                        <span className="admin-question-num" aria-hidden="true">
                          {index + 1}
                        </span>
                        <div className="stack-xs">
                          <p className="admin-question-stem">
                            <strong>Câu {index + 1}. </strong>
                            {q.content}
                          </p>
                          <div className="inline-actions">
                            <Badge tone="neutral">{q.points} điểm</Badge>
                            <Badge tone={q.questionType === 'TRUE_FALSE' ? 'secondary' : 'primary'}>
                              {q.questionType === 'TRUE_FALSE' ? 'Đúng / Sai' : 'Chọn một đáp án'}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="text-button admin-edit-btn"
                        aria-label={'Sửa câu hỏi ' + q.content}
                        disabled={busy}
                        onClick={() => setQuestion(q)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Sửa câu hỏi
                      </button>
                    </div>
                    <details open={q === initial.questions[0]}>
                      <summary>Đáp án</summary>
                      {q.questionType === 'SINGLE_CHOICE' ? (
                        q.options.map((o) => (
                          <div
                            key={o.optionId}
                            className={q.correctOptionId === o.optionId ? 'ad-correct' : ''}
                          >
                            <span>{o.text}</span>
                            {q.correctOptionId === o.optionId && (
                              <Check size={16} aria-label="Đúng" />
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="ad-correct">
                          <span>{q.correctAnswer ? 'Đúng' : 'Sai'}</span>
                          <Check size={16} aria-hidden="true" />
                        </div>
                      )}
                    </details>
                  </div>
                ))}
              </div>
            )}
            {question && (
              <AdminDialog
                title={question === 'new' ? 'Thêm câu hỏi' : 'Sửa câu hỏi'}
                busy={busy}
                onClose={() => setQuestion(undefined)}
              >
                <QuestionForm
                  key={question === 'new' ? 'new' : question.questionId}
                  assessmentId={initial.assessmentId}
                  initial={question === 'new' ? undefined : question}
                  onPending={pending}
                  onClose={() => setQuestion(undefined)}
                  onSaved={() => {
                    setQuestion(undefined);
                    reload();
                    onSaved(initial.assessmentId, 'Đã lưu câu hỏi.');
                  }}
                />
              </AdminDialog>
            )}
          </div>
        )}
      </section>
    </InlineReveal>
  );
}

function QuestionForm({
  assessmentId,
  initial,
  onPending,
  onClose,
  onSaved,
}: {
  assessmentId: string;
  initial?: Question;
  onPending: (v: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [type, setType] = useState<Question['questionType']>(
    initial?.questionType || 'SINGLE_CHOICE',
  );
  const [content, setContent] = useState(initial?.content || '');
  const [points, setPoints] = useState(String(initial?.points || 1));
  const [options, setOptions] = useState(
    initial?.questionType === 'SINGLE_CHOICE'
      ? initial.options
      : Array.from({ length: 2 }, () => ({ optionId: crypto.randomUUID(), text: '' })),
  );
  const [correct, setCorrect] = useState(
    initial?.questionType === 'SINGLE_CHOICE' ? initial.correctOptionId : '',
  );
  const [answer, setAnswer] = useState(
    initial?.questionType === 'TRUE_FALSE' ? String(initial.correctAnswer) : '',
  );
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState<unknown>();

  const feedback = useFieldFeedback(error, [
    'points',
    'content',
    type === 'TRUE_FALSE' ? 'correctAnswer' : 'options',
  ]);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    setError(undefined);
    const base = { content: content.trim(), points: Number(points) };
    if (!base.content || !Number.isFinite(base.points) || base.points <= 0) {
      setError(
        new UserFacingError(
          !base.content ? 'Hãy nhập nội dung câu hỏi.' : 'Số điểm phải lớn hơn 0.',
          !base.content ? 'content' : 'points',
        ),
      );
      return;
    }
    if (
      type === 'SINGLE_CHOICE' &&
      (options.length < 2 ||
        options.length > 6 ||
        options.some((o) => !o.text.trim()) ||
        new Set(options.map((o) => o.text.trim())).size !== options.length ||
        !options.some((o) => o.optionId === correct))
    ) {
      setError(
        new UserFacingError('Cần 2–6 lựa chọn khác nhau và chọn một đáp án đúng.', 'options'),
      );
      return;
    }
    if (type === 'TRUE_FALSE' && answer === '') {
      setError(new UserFacingError('Chọn đáp án Đúng hoặc Sai.', 'correctAnswer'));
      return;
    }
    const body: Schema<'QuestionWrite'> =
      type === 'TRUE_FALSE'
        ? { ...base, questionType: type, correctAnswer: answer === 'true' }
        : {
            ...base,
            questionType: type,
            options: options.map((o) => ({ ...o, text: o.text.trim() })),
            correctOptionId: correct,
          };
    lock.current = true;
    setBusy(true);
    onPending(true);
    try {
      await mutate(
        `${path(assessmentId)}/questions${initial ? `/${encodeURIComponent(initial.questionId)}` : ''}`,
        initial ? 'PUT' : 'POST',
        body,
      );
      onSaved();
    } catch (e) {
      setError(writeFailure(e, 'việc lưu câu hỏi'));
    } finally {
      lock.current = false;
      setBusy(false);
      onPending(false);
    }
  }

  return (
    <InlineReveal revealKey={initial?.questionId || 'new'}>
      <form
        tabIndex={-1}
        ref={focusEditor}
        className="panel question-editor-card stack"
        onChange={() => setError(undefined)}
        onSubmit={(e) => void save(e)}
      >
        <div className="between admin-editor-header">
          <h3>{initial ? 'Sửa câu hỏi' : 'Câu hỏi mới'}</h3>
          <button type="button" className="text-button" disabled={busy} onClick={onClose}>
            <X size={15} aria-hidden="true" />
            Hủy câu hỏi
          </button>
        </div>
        <fieldset className="stack" disabled={busy}>
          <div className="admin-form-grid">
            <label>
              Loại câu hỏi
              <select
                value={type}
                onChange={(e) => setType(e.target.value as Question['questionType'])}
              >
                <option value="SINGLE_CHOICE">Chọn một đáp án</option>
                <option value="TRUE_FALSE">Đúng / Sai</option>
              </select>
            </label>
            <label>
              Điểm
              <input
                type="number"
                required
                step="any"
                {...feedback.props('points')}
                value={points}
                onChange={(e) => setPoints(e.target.value)}
              />
              {feedback.hint('points')}
            </label>
            <label>
              Nội dung câu hỏi
              <textarea
                required
                {...feedback.props('content')}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              {feedback.hint('content')}
            </label>
          </div>
          {type === 'TRUE_FALSE' ? (
            <label>
              Đáp án đúng
              <select
                required
                {...feedback.props('correctAnswer')}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              >
                <option value="">Chọn đáp án</option>
                <option value="true">Đúng</option>
                <option value="false">Sai</option>
              </select>
              {feedback.hint('correctAnswer')}
            </label>
          ) : (
            <fieldset className="stack" tabIndex={-1} {...feedback.props('options')}>
              <legend className="question-options-legend">Lựa chọn và đáp án đúng</legend>
              {feedback.hint('options')}
              {options.map((o, i) => {
                const isCorrect = correct === o.optionId;
                return (
                  <div
                    className={`admin-option-card ${isCorrect ? 'is-correct' : ''}`}
                    key={o.optionId}
                  >
                    <label>
                      Lựa chọn {i + 1}
                      <input
                        required
                        value={o.text}
                        onChange={(e) =>
                          setOptions(
                            options.map((v) =>
                              v.optionId === o.optionId ? { ...v, text: e.target.value } : v,
                            ),
                          )
                        }
                      />
                    </label>
                    <div className="between">
                      <label className="admin-checkbox">
                        <input
                          type="radio"
                          name="correct-option"
                          checked={isCorrect}
                          onChange={() => setCorrect(o.optionId)}
                        />{' '}
                        Đáp án đúng {i + 1}
                      </label>
                      <button
                        type="button"
                        className="text-button"
                        disabled={options.length <= 2}
                        onClick={() => {
                          setOptions(options.filter((v) => v.optionId !== o.optionId));
                          if (correct === o.optionId) setCorrect('');
                        }}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        Bỏ lựa chọn {i + 1}
                      </button>
                    </div>
                  </div>
                );
              })}
              <div>
                <button
                  type="button"
                  className="button secondary sm"
                  disabled={options.length >= 6}
                  onClick={() =>
                    setOptions([...options, { optionId: crypto.randomUUID(), text: '' }])
                  }
                >
                  <Plus size={15} aria-hidden="true" />
                  Thêm lựa chọn
                </button>
              </div>
            </fieldset>
          )}
          <div className="inline-actions">
            <button type="submit" className="button">
              {busy ? 'Đang lưu…' : 'Lưu câu hỏi'}
            </button>
          </div>
        </fieldset>
        <FormError error={feedback.summary} />
      </form>
    </InlineReveal>
  );
}
