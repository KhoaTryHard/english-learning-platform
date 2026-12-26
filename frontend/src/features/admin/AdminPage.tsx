import { isLocalTrack, isUploadedAudio, isPlayableAudio } from '../../shared/api/media';
import { AdminDialog } from './AdminDialog';
import {
  BookOpen,
  Layers,
  Headphones,
  NotebookPen,
  BookText,
  Pencil,
  Plus,
  RefreshCw,
  House,
  Plane,
  BriefcaseBusiness,
  Monitor,
  GraduationCap,
  Globe,
} from 'lucide-react';
import { allPages, type Schema } from '../../shared/api/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { listAdmin, readAdmin, recordId, recordTitle, uploadAudio, writeAdmin } from './api';
import type { AdminKind, AdminRecord, Draft } from './api';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { InlineReveal } from '../../shared/ui/Motion';

const materialNames: Record<string, string> = {
  GRAMMAR: 'Ngữ pháp',
  LISTENING: 'Bài nghe',
  READING: 'Bài đọc',
};
const descriptions: Record<AdminKind, string> = {
  users: 'Tìm theo tên hoặc email để cập nhật thông tin và quyền truy cập của người học.',
  courses: 'Chọn một khóa học để quản lý Module và soạn bài học.',
  modules: 'Lọc theo khóa học để sắp xếp các Module và cập nhật trạng thái xuất bản.',
  lessons: 'Chọn Module để tìm bài học, chỉnh sửa nội dung hoặc thay đổi thứ tự.',
  vocabulary: 'Tìm theo từ hoặc nghĩa tiếng Việt. Để thêm từ mới, chọn Import từ vựng.',
  'learning-contents':
    'Chọn loại học liệu để quản lý ngữ pháp, bài đọc và âm thanh của từng bài học.',
};
const labels: Record<AdminKind, string> = {
  users: 'Người dùng',
  courses: 'Khóa học',
  modules: 'Module',
  lessons: 'Bài học',
  vocabulary: 'Từ vựng',
  'learning-contents': 'Học liệu',
};
export function isAdminKind(value: string | undefined): value is AdminKind {
  return !!value && Object.hasOwn(labels, value);
}
export function AdminPage() {
  const { kind } = useParams();
  return isAdminKind(kind) ? (
    <ResourcePage key={kind} kind={kind} />
  ) : (
    <Empty title="Không tìm thấy mục quản trị." />
  );
}

export function ResourcePage({ kind }: { kind: AdminKind }) {
  const [filter, setFilter] = useState('');
  const [applied, setApplied] = useState('');
  const [selection, setSelection] = useState<string>();
  const [open, setOpen] = useState(false);
  const [success, setSuccess] = useState('');
  const [writing, setWriting] = useState(false);
  const load = useCallback(
    (signal: AbortSignal) => listAdmin(kind, applied, signal),
    [kind, applied],
  );
  const list = useResource(load);
  const parentKind = kind === 'modules' ? 'courses' : kind === 'lessons' ? 'modules' : 'lessons';
  const parents = useResource(
    useCallback(
      (signal: AbortSignal) =>
        kind === 'users' || kind === 'courses'
          ? Promise.resolve([] as AdminRecord[])
          : listAdmin(parentKind, '', signal),
      [kind, parentKind],
    ),
  );
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const rows =
    list.data?.filter((row) => {
      const state = 'status' in row ? row.status : row.published ? 'published' : 'draft';
      const text = [recordTitle(row), 'meaning' in row ? row.meaning : ''].join(' ');
      return (
        (!status || state === status) &&
        (!category || ('type' in row && row.type === category)) &&
        text.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))
      );
    }) ?? [];
  const [page, setPage] = useState(1);
  const tableRef = useRef<HTMLDivElement>(null);
  const pageSize = 10;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const visibleRows = rows.slice(start, start + pageSize);
  function changePage(next: number) {
    setPage(next);
    tableRef.current?.focus({ preventScroll: true });
    tableRef.current?.scrollIntoView({ block: 'start' });
  }
  const parentNames = new Map(parents.data?.map((p) => [recordId(p), recordTitle(p)]));
  const canCreate = kind !== 'users' && kind !== 'vocabulary';
  const editor = open && (
    <AdminDialog
      title={(selection ? 'Chỉnh sửa ' : 'Tạo ') + labels[kind].toLowerCase()}
      busy={writing}
      onClose={() => setOpen(false)}
    >
      <AdminEditor
        key={`${kind}-${selection || 'new'}`}
        kind={kind}
        id={selection}
        onPending={setWriting}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setSuccess('Đã lưu thay đổi trên máy chủ.');
          setOpen(false);
          list.retry();
          parents.retry();
        }}
      />
    </AdminDialog>
  );
  return (
    <>
      <div className="ad-resource-heading">
        <PageHeading title={labels[kind]}>{descriptions[kind]}</PageHeading>
        {kind === 'learning-contents' && (
          <div className="ad-tabs">
            {['', 'GRAMMAR', 'READING', 'LISTENING'].map((t, i) => (
              <button
                key={t}
                disabled={writing}
                aria-pressed={category === t}
                onClick={() => {
                  setPage(1);
                  setCategory(t);
                }}
              >
                {['Tất cả', 'Ngữ pháp', 'Bài đọc', 'Bài nghe'][i]}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="admin-toolbar">
        {kind !== 'users' && (
          <label className="ad-search">
            Tìm kiếm
            <input
              type="search"
              disabled={writing}
              placeholder={kind === 'vocabulary' ? 'Từ hoặc nghĩa tiếng Việt' : 'Tìm theo tên'}
              value={query}
              onChange={(e) => {
                setPage(1);
                setQuery(e.target.value);
              }}
            />
          </label>
        )}
        {kind !== 'courses' && (
          <form
            className="admin-filter"
            onSubmit={(e) => {
              e.preventDefault();
              if (writing) return;
              setPage(1);
              setApplied(filter);
              setOpen(false);
            }}
          >
            <label>
              {kind === 'users'
                ? 'Tìm người dùng'
                : `Lọc theo ${kind === 'modules' ? 'khóa học' : kind === 'lessons' ? 'module' : 'bài học'}`}
              {kind === 'users' ? (
                <input
                  type="search"
                  disabled={writing}
                  value={filter}
                  maxLength={200}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Tên hoặc email"
                />
              ) : (
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  disabled={writing || parents.loading || !!parents.error}
                >
                  <option value="">Tất cả</option>
                  {parents.data?.map((row) => (
                    <option key={recordId(row)} value={recordId(row)}>
                      {recordTitle(row)}
                    </option>
                  ))}
                </select>
              )}
            </label>
            <button className="button secondary" type="submit" disabled={writing}>
              Áp dụng
            </button>
          </form>
        )}
        <div className="ad-state">
          <label htmlFor="record-state">Lọc trạng thái</label>
          <select
            id="record-state"
            disabled={writing}
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {kind === 'users' ? (
              <>
                <option value="ACTIVE">Hoạt động</option>
                <option value="BLOCKED">Đã chặn</option>
              </>
            ) : (
              <>
                <option value="published">Đã xuất bản</option>
                <option value="draft">Bản nháp</option>
              </>
            )}
          </select>
        </div>
        <div className="admin-actions">
          <button className="button secondary" onClick={list.retry} disabled={writing}>
            <RefreshCw />
            Làm mới
          </button>
          {canCreate && (
            <button
              className="button"
              disabled={writing}
              onClick={() => {
                setSelection(undefined);
                setOpen(true);
                setSuccess('');
              }}
            >
              <Plus />
              Tạo mới
            </button>
          )}
          {kind === 'vocabulary' && (
            <Link className="button" to="/admin/import">
              Import từ vựng
            </Link>
          )}
        </div>
      </div>
      {(query || applied || status || category || filter) && (
        <div className="ad-clear">
          <button
            type="button"
            className="text-button"
            disabled={writing}
            onClick={() => {
              setQuery('');
              setApplied('');
              setFilter('');
              setCategory('');
              setStatus('');
              setPage(1);
            }}
          >
            Xóa bộ lọc
          </button>
        </div>
      )}
      {!!parents.error && <ErrorState error={parents.error} retry={parents.retry} />}
      {success && (
        <InlineReveal revealKey={success}>
          <p className="notice success" role="status">
            {success}
          </p>
        </InlineReveal>
      )}
      <div className="ad-stack">
        {editor}
        {list.loading ? (
          <Loading />
        ) : list.error ? (
          <ErrorState error={list.error} retry={list.retry} />
        ) : !rows.length ? (
          <Empty
            title={
              applied || query || status || category
                ? 'Không có kết quả phù hợp.'
                : 'Chưa có dữ liệu.'
            }
          />
        ) : kind === 'courses' ? (
          <CourseCards
            rows={rows}
            writing={writing}
            select={(id) => {
              setSelection(id);
              setOpen(true);
              setSuccess('');
            }}
          />
        ) : (
          <div
            ref={tableRef}
            className="panel admin-table-wrap"
            role="region"
            aria-labelledby="admin-record-list"
            tabIndex={0}
          >
            <table className="admin-table">
              <caption id="admin-record-list">
                {labels[kind]} · {rows.length} bản ghi
              </caption>
              <thead>
                <tr>
                  <th scope="col">{kind === 'users' ? 'Tài khoản' : 'Tên / Nội dung'}</th>
                  <th scope="col">Thông tin</th>
                  {kind === 'vocabulary' && <th scope="col">Ví dụ</th>}
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, index) => {
                  const Icon =
                    kind === 'modules'
                      ? Layers
                      : kind === 'lessons'
                        ? BookOpen
                        : 'type' in row && row.type === 'LISTENING'
                          ? Headphones
                          : 'type' in row && row.type === 'GRAMMAR'
                            ? NotebookPen
                            : BookText;
                  const parent =
                    'vocabularyId' in row || 'contentId' in row
                      ? row.lessonId
                      : 'lessonId' in row
                        ? row.moduleId
                        : 'moduleId' in row
                          ? row.courseId
                          : '';
                  return (
                    <tr
                      key={recordId(row)}
                      className={open && selection === recordId(row) ? 'ad-selected' : undefined}
                    >
                      <th scope="row">
                        <div className="ad-flex">
                          {kind !== 'vocabulary' && (
                            <span
                              aria-hidden="true"
                              className={
                                'ad-icon tone' +
                                (index % 4) +
                                (kind === 'users' ? ' ad-avatar' : '')
                              }
                            >
                              {kind === 'users' ? (
                                recordTitle(row)
                                  .split(' ')
                                  .map((x) => x[0])
                                  .slice(-2)
                                  .join('')
                                  .toUpperCase()
                              ) : (
                                <Icon />
                              )}
                            </span>
                          )}
                          <div>
                            <strong>{recordTitle(row)}</strong>
                            {parent && <small>{parentNames.get(parent)}</small>}
                          </div>
                        </div>
                      </th>
                      <td>
                        {'email' in row
                          ? row.email
                          : 'meaning' in row
                            ? row.meaning
                            : 'type' in row
                              ? (materialNames[row.type] ?? row.type)
                              : 'orderNo' in row
                                ? `Thứ tự ${row.orderNo}`
                                : 'Khóa học'}
                        {'availability' in row && row.availability === 'UNAVAILABLE' && (
                          <p className="notice">Tài nguyên không khả dụng</p>
                        )}
                      </td>
                      {'meaning' in row && <td>{row.example || '—'}</td>}
                      <td>
                        <span
                          className={`admin-status ${('status' in row ? row.status === 'ACTIVE' : row.published) ? 'published' : ''}`}
                        >
                          {'status' in row
                            ? row.status === 'ACTIVE'
                              ? 'Hoạt động'
                              : 'Đã chặn'
                            : 'published' in row && row.published
                              ? 'Đã xuất bản'
                              : 'Bản nháp'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="text-button"
                          disabled={writing}
                          id={kind === 'vocabulary' ? 'edit-record-' + recordId(row) : undefined}
                          aria-label={`Xem / sửa ${recordTitle(row)}`}
                          onClick={() => {
                            setSelection(recordId(row));
                            setOpen(true);
                            setSuccess('');
                          }}
                        >
                          <Pencil />
                          Xem / sửa
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {pages > 1 && (
              <nav
                aria-label={'Phân trang ' + labels[kind].toLowerCase()}
                className="ad-user-pages"
              >
                <span aria-live="polite">
                  {start + 1}–{start + visibleRows.length} trong {rows.length}{' '}
                  {kind === 'users' ? 'người dùng' : kind === 'vocabulary' ? 'từ' : 'mục'}
                </span>
                <button
                  type="button"
                  className="button secondary"
                  disabled={writing || current === 1}
                  onClick={() => changePage(current - 1)}
                >
                  Trước
                </button>
                <strong>
                  Trang {current} / {pages}
                </strong>
                <button
                  type="button"
                  className="button secondary"
                  disabled={writing || current === pages}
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

function toDraft(row?: AdminRecord): Draft {
  const d: Draft = {
    fullName: '',
    status: 'ACTIVE',
    name: '',
    title: '',
    content: '',
    orderNo: '1',
    courseId: '',
    moduleId: '',
    lessonId: '',
    word: '',
    meaning: '',
    example: '',
    phonetic: '',
    type: 'GRAMMAR',
    text: '',
    resourceUrl: '',
    published: 'false',
  };
  for (const [key, value] of Object.entries(row || {}))
    d[key] = value === null ? '' : String(value);
  return d;
}

export function AdminEditor({
  kind,
  id,
  preset,
  onClose,
  onSaved,
  onPending,
}: {
  kind: AdminKind;
  id?: string;
  preset?: Partial<Draft>;
  onClose?: () => void;
  onSaved: () => void;
  onPending: (value: boolean) => void;
}) {
  const detail = useResource(
    useCallback(
      (signal: AbortSignal) => (id ? readAdmin(kind, id, signal) : Promise.resolve(undefined)),
      [kind, id],
    ),
  );
  if (detail.loading) return <Loading text="Đang tải bản ghi…" />;
  if (detail.error)
    return (
      <section className="panel">
        <ErrorState error={detail.error} retry={detail.retry} />
        {onClose && (
          <button className="text-button" onClick={onClose}>
            Đóng chỉnh sửa
          </button>
        )}
      </section>
    );
  return (
    <EditorForm
      key={recordIdOrNew(detail.data)}
      kind={kind}
      id={id}
      row={detail.data}
      preset={preset}
      onClose={onClose}
      onSaved={onSaved}
      onPending={onPending}
    />
  );
}
function recordIdOrNew(row?: AdminRecord) {
  return row ? recordId(row) : 'new';
}

function EditorForm({
  kind,
  id,
  row,
  preset,
  onClose,
  onSaved,
  onPending,
}: {
  kind: AdminKind;
  id?: string;
  row?: AdminRecord;
  preset?: Partial<Draft>;
  onClose?: () => void;
  onSaved: () => void;
  onPending: (value: boolean) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => {
    const base = toDraft(row);
    if (!row && preset)
      for (const [k, v] of Object.entries(preset)) if (v !== undefined) base[k] = v;
    return base;
  });
  const [busy, setBusy] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<unknown>();
  const [uploadedName, setUploadedName] = useState('');
  const [error, setError] = useState<unknown>();
  const lock = useRef(false);
  const mounted = useRef(true);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    mounted.current = true;
    titleRef.current?.focus();
    return () => {
      mounted.current = false;
    };
  }, []);
  const parentKind = kind === 'modules' ? 'courses' : kind === 'lessons' ? 'modules' : 'lessons';
  const parentPreset =
    kind === 'modules'
      ? preset?.courseId
      : kind === 'lessons'
        ? preset?.moduleId
        : kind === 'learning-contents'
          ? preset?.lessonId
          : undefined;
  const needsParent =
    !id && ['modules', 'lessons', 'learning-contents'].includes(kind) && !parentPreset;
  const parents = useResource(
    useCallback(
      (signal: AbortSignal) =>
        needsParent ? listAdmin(parentKind, '', signal) : Promise.resolve([] as AdminRecord[]),
      [needsParent, parentKind],
    ),
  );
  const set = (key: string, value: string) => setDraft((prev) => ({ ...prev, [key]: value }));
  async function onAudioFile(file?: File) {
    if (!file) return;
    setAudioError(undefined);
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.mp3') && !lower.endsWith('.wav')) {
      setAudioError(new Error('Chỉ hỗ trợ file .mp3 hoặc .wav.'));
      return;
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setAudioError(new Error('File âm thanh phải có dữ liệu và tối đa 5 MiB.'));
      return;
    }
    onPending(true);
    setUploadingAudio(true);
    try {
      const res = await uploadAudio(file);
      if (mounted.current) {
        set('resourceUrl', res.url);
        setUploadedName(res.fileName);
      }
    } catch (e) {
      if (mounted.current) setAudioError(e);
    } finally {
      if (mounted.current) {
        setUploadingAudio(false);
        onPending(false);
      }
    }
  }
  const text = (
    key: string,
    label: string,
    maxLength: number,
    required = true,
    multiline = false,
  ) => (
    <label key={key}>
      {label}
      {multiline ? (
        <textarea
          name={key}
          required={required}
          maxLength={maxLength}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
          rows={5}
        />
      ) : (
        <input
          name={key}
          required={required}
          maxLength={maxLength}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
        />
      )}
    </label>
  );
  const readonlyAdmin = kind === 'users' && row && 'role' in row && row.role === 'ADMIN';
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current || readonlyAdmin || uploadingAudio) return;
    const requiredText =
      kind === 'courses'
        ? ['name']
        : kind === 'users'
          ? []
          : kind === 'vocabulary'
            ? ['word', 'meaning']
            : kind === 'lessons'
              ? ['title', 'content']
              : kind === 'learning-contents'
                ? ['title', draft.type === 'LISTENING' ? 'resourceUrl' : 'text']
                : ['title'];
    if (requiredText.some((key) => !draft[key]?.trim())) {
      setError(new Error('Nội dung bắt buộc không được chỉ chứa khoảng trắng.'));
      return;
    }
    if (
      ['modules', 'lessons'].includes(kind) &&
      (!Number.isSafeInteger(Number(draft.orderNo)) || Number(draft.orderNo) < 1)
    ) {
      setError(new Error('Thứ tự phải là số nguyên dương.'));
      return;
    }
    lock.current = true;
    setBusy(true);
    onPending(true);
    setError(undefined);
    try {
      await writeAdmin(kind, id, draft);
      if (mounted.current) onSaved();
    } catch (e) {
      if (mounted.current) setError(e);
    } finally {
      lock.current = false;
      if (mounted.current) {
        setBusy(false);
        onPending(false);
      }
    }
  }
  return (
    <InlineReveal revealKey={`${kind}-${id || 'new'}`}>
      <section className="panel admin-editor" aria-label="Chỉnh sửa bản ghi">
        <div className="between">
          <h2 tabIndex={-1} ref={titleRef}>
            {id ? 'Chi tiết và chỉnh sửa' : 'Tạo bản nháp mới'}{' '}
            <small className="ad-context">{labels[kind]}</small>
          </h2>
          {onClose && (
            <button className="text-button" disabled={busy} onClick={onClose}>
              Đóng chỉnh sửa
            </button>
          )}
        </div>
        {readonlyAdmin ? (
          <p className="notice">Tài khoản Admin chỉ đọc tại đây.</p>
        ) : !id ? (
          <p className="muted">
            Bản ghi mới chưa xuất bản. Hoàn thiện nội dung trước khi bật hiển thị.
          </p>
        ) : null}
        {kind === 'lessons' && id && <LessonSummary lessonId={id} />}
        <FormError error={error} />
        {!!parents.error && <ErrorState error={parents.error} retry={parents.retry} />}
        <form onSubmit={(e) => void submit(e)} aria-busy={busy}>
          <fieldset disabled={busy || !!readonlyAdmin} className="admin-form-grid">
            {needsParent && (
              <label>
                {kind === 'modules' ? 'Khóa học' : kind === 'lessons' ? 'Module' : 'Bài học'}
                <select
                  required
                  value={
                    draft[
                      kind === 'modules' ? 'courseId' : kind === 'lessons' ? 'moduleId' : 'lessonId'
                    ]
                  }
                  onChange={(e) =>
                    set(
                      kind === 'modules'
                        ? 'courseId'
                        : kind === 'lessons'
                          ? 'moduleId'
                          : 'lessonId',
                      e.target.value,
                    )
                  }
                  disabled={parents.loading || !!parents.error}
                >
                  <option value="">Chọn cấp cha</option>
                  {parents.data?.map((p) => (
                    <option key={recordId(p)} value={recordId(p)}>
                      {recordTitle(p)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {kind === 'users' && (
              <>
                <label>
                  Email
                  <input value={row && 'email' in row ? row.email : ''} readOnly />
                </label>
                {text('fullName', 'Họ tên', 100, false)}
                <label>
                  Trạng thái tài khoản
                  <select value={draft.status} onChange={(e) => set('status', e.target.value)}>
                    <option value="ACTIVE">Hoạt động</option>
                    <option value="BLOCKED">Đã chặn</option>
                  </select>
                </label>
              </>
            )}
            {kind === 'courses' && text('name', 'Tên khóa học', 200)}
            {['modules', 'lessons', 'learning-contents'].includes(kind) &&
              text('title', 'Tiêu đề', 200)}
            {['modules', 'lessons'].includes(kind) && (
              <label>
                Thứ tự
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={draft.orderNo}
                  onChange={(e) => set('orderNo', e.target.value)}
                />
              </label>
            )}
            {kind === 'lessons' && text('content', 'Nội dung bài học', 20000, true, true)}
            {kind === 'vocabulary' && (
              <>
                {text('word', 'Từ vựng', 128)}
                {text('meaning', 'Nghĩa', 500)}
                {text('phonetic', 'Phiên âm', 128, false)}
                {text('example', 'Ví dụ', 1000, false, true)}
              </>
            )}
            {kind === 'learning-contents' && (
              <>
                <label>
                  Loại học liệu
                  <select
                    value={draft.type}
                    disabled={!!id || !!preset?.type || uploadingAudio}
                    onChange={(e) => set('type', e.target.value)}
                  >
                    <option value="GRAMMAR">Ngữ pháp</option>
                    <option value="LISTENING">Bài nghe</option>
                    <option value="READING">Bài đọc</option>
                  </select>
                </label>
                {draft.type === 'LISTENING' ? (
                  <>
                    <label>
                      Tải file âm thanh (.mp3, .wav, tối đa 5 MiB)
                      <input
                        type="file"
                        accept=".mp3,.wav,audio/mpeg,audio/wav"
                        disabled={busy || uploadingAudio}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          void onAudioFile(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {uploadingAudio && <p className="muted">Đang tải file âm thanh…</p>}
                    {!uploadingAudio && uploadedName && (
                      <p className="muted">Đã tải lên: {uploadedName}</p>
                    )}
                    <FormError error={audioError} />
                    {!isUploadedAudio(draft.resourceUrl) && !isLocalTrack(draft.resourceUrl) ? (
                      <label>
                        URL âm thanh (tự điền khi tải file, hoặc dán link HTTPS)
                        <input
                          type="text"
                          required
                          disabled={uploadingAudio}
                          pattern="https://.*"
                          maxLength={2048}
                          placeholder="https://... hoặc tải file ở trên"
                          value={draft.resourceUrl}
                          onChange={(e) => {
                            setAudioError(undefined);
                            setUploadedName('');
                            set('resourceUrl', e.target.value);
                          }}
                        />
                      </label>
                    ) : (
                      <button
                        type="button"
                        className="text-button"
                        disabled={uploadingAudio}
                        onClick={() => {
                          setUploadedName('');
                          setAudioError(undefined);
                          set('resourceUrl', '');
                        }}
                      >
                        Dùng liên kết HTTPS thay cho tệp
                      </button>
                    )}
                    {isPlayableAudio(draft.resourceUrl.trim()) && (
                      <audio
                        aria-label="Nghe thử âm thanh"
                        controls
                        preload="none"
                        src={draft.resourceUrl.trim()}
                      />
                    )}
                  </>
                ) : (
                  text('text', 'Nội dung học liệu', 20000, true, true)
                )}
              </>
            )}
            {id && kind !== 'users' && (
              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  checked={draft.published === 'true'}
                  onChange={(e) => set('published', String(e.target.checked))}
                />
                Xuất bản
              </label>
            )}
          </fieldset>
          {kind === 'lessons' && (
            <p className="notice">
              Xuất bản bài học cần Exercise cuối bài sẵn sàng. Nếu kiểm tra không đạt hoặc dịch vụ
              gián đoạn, thay đổi chưa được xác nhận.
            </p>
          )}
          {!readonlyAdmin && (
            <button
              className="button"
              type="submit"
              disabled={
                busy ||
                uploadingAudio ||
                (draft.type === 'LISTENING' && !!audioError) ||
                (needsParent && (parents.loading || !!parents.error))
              }
            >
              {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          )}
        </form>
      </section>
    </InlineReveal>
  );
}

async function courseStructure(signal: AbortSignal) {
  const [modules, lessons] = await Promise.all([
    allPages<Schema<'Module'>>('/admin/modules', signal),
    allPages<Schema<'Lesson'>>('/admin/lessons', signal),
  ]);
  const totals = new Map<string, { modules: number; lessons: number }>();
  const byModule = new Map<string, string>();
  for (const m of modules) {
    const count = totals.get(m.courseId) ?? { modules: 0, lessons: 0 };
    count.modules++;
    totals.set(m.courseId, count);
    byModule.set(m.moduleId, m.courseId);
  }
  for (const l of lessons) {
    const count = totals.get(byModule.get(l.moduleId) ?? '');
    if (count) count.lessons++;
  }
  return totals;
}
function CourseCards({
  rows,
  writing,
  select,
}: {
  rows: AdminRecord[];
  writing: boolean;
  select: (id: string) => void;
}) {
  const structure = useResource(courseStructure);
  return (
    <>
      <div className="ad-cards">
        {rows.map((r, i) => {
          if (!('name' in r)) return null;
          const Icon = /du lịch/i.test(r.name)
            ? Plane
            : /công sở/i.test(r.name)
              ? BriefcaseBusiness
              : /công nghệ/i.test(r.name)
                ? Monitor
                : /đời sống/i.test(r.name)
                  ? House
                  : i % 2
                    ? Globe
                    : GraduationCap;
          const count = structure.data?.get(r.courseId);
          return (
            <section className={'panel ad-card tone' + (i % 6)} key={r.courseId}>
              <div className="ad-banner">
                <Icon />
              </div>
              <div>
                <h2>{r.name}</h2>
                {structure.data && (
                  <p className="muted">
                    {count?.modules ?? 0} module · {count?.lessons ?? 0} bài học
                  </p>
                )}
                <div className="between ad-card-actions">
                  <span className={'admin-status ' + (r.published ? 'published' : '')}>
                    {r.published ? 'Đã xuất bản' : 'Bản nháp'}
                  </span>
                  <div className="inline-actions">
                    <button
                      disabled={writing}
                      className="text-button"
                      aria-label={'Xem / sửa ' + r.name}
                      id={'edit-record-' + r.courseId}
                      onClick={() => select(r.courseId)}
                    >
                      <Pencil />
                      Sửa
                    </button>
                    <Link className="button" to={`/admin/courses/${r.courseId}`}>
                      Mở nội dung →
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
      {structure.error ? <ErrorState error={structure.error} retry={structure.retry} /> : null}
    </>
  );
}

function LessonSummary({ lessonId }: { lessonId: string }) {
  const summary = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        const [words, materials, exams] = await Promise.all([
          listAdmin('vocabulary', lessonId, signal),
          listAdmin('learning-contents', lessonId, signal),
          allPages<Schema<'Assessment'>>('/admin/assessments?type=EXERCISE', signal),
        ]);
        return { words: words.length, materials, exam: exams.find((a) => a.lessonId === lessonId) };
      },
      [lessonId],
    ),
  );
  if (summary.loading) return <Loading />;
  if (!summary.data) return <ErrorState error={summary.error} retry={summary.retry} />;
  const { words, materials, exam } = summary.data;
  const count = (type: string) => materials.filter((m) => 'type' in m && m.type === type).length;
  return (
    <div className="ad-summary">
      <p>
        {words} từ vựng · {count('GRAMMAR')} mục ngữ pháp · {count('READING')} bài đọc ·{' '}
        {count('LISTENING')} bài nghe
      </p>
      <span className={'admin-status ' + (exam?.ready ? 'published' : '')}>
        {exam
          ? 'Bài tập · ' + exam.questionCount + ' câu · ' + (exam.ready ? 'Sẵn sàng' : 'Bản nháp')
          : 'Chưa có bài tập'}
      </span>
    </div>
  );
}
