import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  BookText,
  Filter,
  Headphones,
  Layers,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Shield,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { ApiFailure } from '../../shared/api/client';
import { UserFacingError, writeFailure } from '../../shared/ui/messages';
import { isLocalTrack, isPlayableAudio, isUploadedAudio } from '../../shared/api/media';
import { allPages, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import {
  Empty,
  ErrorState,
  FormError,
  useFieldFeedback,
  Loading,
  PageHeading,
} from '../../shared/ui/States';
import { Avatar, Badge, useToast } from '../../shared/ui/Primitives';
import { CourseCoverArt } from '../../shared/ui/Illustrations';
import { EASE_OUT_QUINT, InlineReveal, SPRING_PILL } from '../../shared/ui/Motion';
import { AdminFilterBar } from './AdminFilterBar';
import { AdminDialog } from './AdminDialog';
import { listAdmin, readAdmin, recordId, recordTitle, uploadAudio, writeAdmin } from './api';
import type { AdminKind, AdminRecord, Draft } from './api';

const materialNames: Record<string, string> = {
  GRAMMAR: 'Ngữ pháp',
  LISTENING: 'Bài nghe',
  READING: 'Bài đọc',
};

const labels: Record<AdminKind, string> = {
  users: 'Người dùng',
  courses: 'Khóa học',
  modules: 'Chủ đề',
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
          setOpen(false);
          list.retry();
          parents.retry();
        }}
      />
    </AdminDialog>
  );

  return (
    <>
      <PageHeading
        title={labels[kind]}
        actions={
          <div className="admin-actions">
            <button
              type="button"
              className="button secondary"
              onClick={list.retry}
              disabled={writing}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Làm mới
            </button>
            {canCreate && (
              <button
                type="button"
                className="button"
                disabled={writing}
                onClick={() => {
                  setSelection(undefined);
                  setOpen(true);
                }}
              >
                <Plus size={16} aria-hidden="true" />
                Tạo mới
              </button>
            )}
            {kind === 'vocabulary' && (
              <Link className="button" to="/admin/import">
                <Upload size={16} aria-hidden="true" />
                Nhập từ vựng
              </Link>
            )}
          </div>
        }
      />

      {kind === 'learning-contents' && (
        <LayoutGroup id="admin-material-tabs">
          <div
            className="segmented-group admin-material-tabs"
            role="group"
            aria-label="Lọc loại học liệu"
          >
            {(
              [
                ['', 'Tất cả'],
                ['GRAMMAR', 'Ngữ pháp'],
                ['READING', 'Bài đọc'],
                ['LISTENING', 'Bài nghe'],
              ] as const
            ).map(([t, label]) => {
              const active = category === t;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={writing}
                  className={`segmented-tab${active ? ' active' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    setPage(1);
                    setCategory(t);
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-material-pill"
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
      )}

      <AdminFilterBar
        layout={kind === 'courses' ? 'courses' : kind === 'users' ? 'pair' : 'extended'}
        busy={writing}
        onApply={() => {
          if (kind === 'courses') return;
          setPage(1);
          setApplied(filter);
          setOpen(false);
        }}
        onClear={
          query || applied || status || category || filter
            ? () => {
                setQuery('');
                setApplied('');
                setFilter('');
                setCategory('');
                setStatus('');
                setPage(1);
              }
            : undefined
        }
      >
        {kind !== 'users' && (
          <label>
            Tìm kiếm
            <div className="input-shell">
              <Search size={16} className="input-icon" aria-hidden="true" />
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
            </div>
          </label>
        )}
        {kind !== 'courses' && (
          <label>
            {kind === 'users'
              ? 'Tìm người dùng'
              : `Lọc theo ${kind === 'modules' ? 'khóa học' : kind === 'lessons' ? 'chủ đề' : 'bài học'}`}
            {kind === 'users' ? (
              <div className="input-shell">
                <Search size={16} className="input-icon" aria-hidden="true" />
                <input
                  type="search"
                  disabled={writing}
                  value={filter}
                  maxLength={200}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Tên hoặc email"
                />
              </div>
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
        {kind !== 'courses' && (
          <button className="button secondary" type="submit" disabled={writing}>
            <Filter size={15} aria-hidden="true" />
            Áp dụng
          </button>
        )}
      </AdminFilterBar>

      {!!parents.error && <ErrorState error={parents.error} retry={parents.retry} />}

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
                {labels[kind]} · {rows.length}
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
                {visibleRows.map((row) => {
                  const isUser = 'email' in row;
                  const isActive = 'status' in row && row.status === 'ACTIVE';
                  const isPublished = 'published' in row && row.published;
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
                  const iconTone =
                    kind === 'modules'
                      ? 'primary'
                      : kind === 'lessons'
                        ? 'accent'
                        : 'type' in row && row.type === 'LISTENING'
                          ? 'secondary'
                          : 'type' in row && row.type === 'GRAMMAR'
                            ? 'primary'
                            : 'accent';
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
                        <div className="admin-row-identity">
                          {isUser ? (
                            <Avatar
                              name={recordTitle(row)}
                              size="sm"
                              tone={row.role === 'ADMIN' ? 'secondary' : 'primary'}
                            />
                          ) : (
                            kind !== 'vocabulary' && (
                              <span className={`section-icon ${iconTone}`} aria-hidden="true">
                                <Icon size={17} />
                              </span>
                            )
                          )}
                          <div className="admin-row-title-wrap">
                            <strong>{recordTitle(row)}</strong>
                            {parent && parentNames.get(parent) && (
                              <small className="admin-subline">{parentNames.get(parent)}</small>
                            )}
                          </div>
                        </div>
                      </th>
                      <td>
                        <div className="admin-row-info">
                          {isUser ? (
                            <>
                              <span>{row.email}</span>
                              <Badge tone={row.role === 'ADMIN' ? 'secondary' : 'neutral'}>
                                {row.role === 'ADMIN' && <Shield size={12} aria-hidden="true" />}
                                {row.role === 'ADMIN' ? 'Quản trị viên' : 'Học viên'}
                              </Badge>
                            </>
                          ) : 'meaning' in row ? (
                            <span>
                              {row.meaning}
                              {row.phonetic ? ` · ${row.phonetic}` : ''}
                            </span>
                          ) : 'type' in row ? (
                            <Badge
                              tone={
                                row.type === 'GRAMMAR'
                                  ? 'primary'
                                  : row.type === 'LISTENING'
                                    ? 'secondary'
                                    : 'accent'
                              }
                            >
                              {materialNames[row.type] ?? 'Học liệu'}
                            </Badge>
                          ) : 'orderNo' in row ? (
                            <Badge tone="neutral">Thứ tự {row.orderNo}</Badge>
                          ) : (
                            <span className="muted">Khóa học</span>
                          )}
                        </div>
                        {'availability' in row && row.availability === 'UNAVAILABLE' && (
                          <p className="notice admin-inline-notice">Chưa mở được học liệu</p>
                        )}
                      </td>
                      {'meaning' in row && <td>{row.example || '—'}</td>}
                      <td>
                        <span
                          className={`admin-status ${
                            'status' in row
                              ? isActive
                                ? 'published'
                                : 'blocked'
                              : isPublished
                                ? 'published'
                                : ''
                          }`}
                        >
                          {'status' in row
                            ? isActive
                              ? 'Hoạt động'
                              : 'Đã chặn'
                            : isPublished
                              ? 'Đã xuất bản'
                              : 'Bản nháp'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="text-button admin-edit-btn"
                          disabled={writing}
                          id={kind === 'vocabulary' ? 'edit-record-' + recordId(row) : undefined}
                          aria-label={`Xem / sửa ${recordTitle(row)}`}
                          onClick={() => {
                            setSelection(recordId(row));
                            setOpen(true);
                          }}
                        >
                          <Pencil size={14} aria-hidden="true" />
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
                <span aria-live="polite" className="muted">
                  {start + 1}–{start + visibleRows.length} trong {rows.length}{' '}
                  {kind === 'users' ? 'người dùng' : kind === 'vocabulary' ? 'từ' : 'mục'}
                </span>
                <div className="ui-pagination-controls">
                  <button
                    type="button"
                    className="button secondary sm"
                    disabled={writing || current === 1}
                    onClick={() => changePage(current - 1)}
                  >
                    Trước
                  </button>
                  <strong className="ui-pagination-page">
                    Trang {current} / {pages}
                  </strong>
                  <button
                    type="button"
                    className="button secondary sm"
                    disabled={writing || current === pages}
                    onClick={() => changePage(current + 1)}
                  >
                    Sau
                  </button>
                </div>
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
  if (detail.loading) return <Loading text="Đang tải…" />;
  if (detail.error)
    return (
      <section className="panel stack">
        <ErrorState error={detail.error} retry={detail.retry} />
        {onClose && (
          <button type="button" className="text-button" onClick={onClose}>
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
  const toast = useToast();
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
  const feedback = useFieldFeedback(
    error,
    {
      users: ['fullName'],
      courses: ['name'],
      modules: ['title', 'orderNo'],
      lessons: ['title', 'orderNo', 'content'],
      vocabulary: ['word', 'meaning', 'phonetic', 'example'],
      'learning-contents': ['title', draft.type === 'LISTENING' ? 'resourceUrl' : 'text'],
    }[kind],
  );
  const lock = useRef(false);
  const mounted = useRef(true);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    mounted.current = true;
    if (titleRef.current?.closest('dialog')) titleRef.current.focus();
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
  const set = (key: string, value: string) => {
    setError(undefined);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  async function onAudioFile(file?: File) {
    if (!file) return;
    setAudioError(undefined);
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.mp3') && !lower.endsWith('.wav')) {
      setAudioError(new UserFacingError('Chỉ hỗ trợ tệp MP3 hoặc WAV.'));
      return;
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setAudioError(new UserFacingError('Chọn tệp âm thanh có dữ liệu, tối đa 5 MiB.'));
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
          {...feedback.props(key)}
          required={required}
          maxLength={maxLength}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
          rows={5}
        />
      ) : (
        <input
          name={key}
          {...feedback.props(key)}
          required={required}
          maxLength={maxLength}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
        />
      )}
      {feedback.hint(key)}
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
    const missing = requiredText.find((key) => !draft[key]?.trim());
    if (missing) {
      setError(new UserFacingError('Hãy nhập nội dung, không chỉ nhập khoảng trắng.', missing));
      return;
    }
    if (
      ['modules', 'lessons'].includes(kind) &&
      (!Number.isSafeInteger(Number(draft.orderNo)) || Number(draft.orderNo) < 1)
    ) {
      setError(new UserFacingError('Nhập số nguyên từ 1 trở lên.', 'orderNo'));
      return;
    }
    lock.current = true;
    setBusy(true);
    onPending(true);
    setError(undefined);
    try {
      const saved = await writeAdmin(kind, id, draft);
      if (mounted.current) {
        const name = labels[kind].toLocaleLowerCase('vi');
        let message = 'Đã cập nhật ' + name + '.';
        if (!id) message = 'Đã lưu bản nháp ' + name + '.';
        else if (row && 'status' in row && 'status' in saved && saved.status !== row.status)
          message =
            saved.status === 'BLOCKED'
              ? 'Đã chặn tài khoản học viên.'
              : 'Đã mở lại tài khoản học viên.';
        else if (
          row &&
          'published' in row &&
          'published' in saved &&
          row.published !== saved.published
        )
          message = saved.published
            ? 'Đã xuất bản ' + name + '.'
            : 'Đã chuyển ' + name + ' về bản nháp.';
        onSaved();
        toast.push(message, 'success');
      }
    } catch (e) {
      if (!mounted.current) return;
      if (e instanceof ApiFailure && e.code === 'RESOURCE_CONFLICT' && !e.fields.length) {
        const scope = kind === 'lessons' ? 'chủ đề' : 'khóa học';
        if (kind === 'lessons' || kind === 'modules')
          setError(
            new UserFacingError(
              'Chưa thể lưu ' +
                labels[kind].toLocaleLowerCase('vi') +
                '. Tên hoặc thứ tự có thể đã được dùng trong ' +
                scope +
                ' này. Hãy kiểm tra lại cả hai mục.',
            ),
          );
        else if (kind === 'courses')
          setError(
            new UserFacingError('Tên khóa học có thể đã được dùng. Hãy kiểm tra lại tên.', 'name'),
          );
        else if (kind === 'vocabulary')
          setError(
            new UserFacingError('Hãy kiểm tra xem từ và nghĩa này đã có trong bài học chưa.'),
          );
        else setError(e);
      } else if (kind === 'lessons' && e instanceof ApiFailure && e.code === 'ASSESSMENT_NOT_READY')
        setError(
          new UserFacingError(
            'Chưa thể xuất bản bài học. Mở Bài tập cuối bài, thêm ít nhất một câu có đáp án đúng và bật Sẵn sàng.',
          ),
        );
      else setError(writeFailure(e, 'việc lưu ' + labels[kind].toLocaleLowerCase('vi')));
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
      <section className="panel admin-editor stack" aria-label="Chỉnh sửa nội dung">
        <div className="between admin-editor-header">
          <div>
            <h2 tabIndex={-1} ref={titleRef}>
              {readonlyAdmin
                ? 'Thông tin tài khoản'
                : id
                  ? `Sửa ${labels[kind].toLowerCase()}`
                  : 'Tạo bản nháp'}
            </h2>
          </div>
          {onClose && (
            <button type="button" className="text-button" disabled={busy} onClick={onClose}>
              <X size={15} aria-hidden="true" />
              Đóng chỉnh sửa
            </button>
          )}
        </div>

        {readonlyAdmin ? (
          <p className="notice">Chỉ có thể xem thông tin quản trị viên.</p>
        ) : !id ? (
          <p className="muted">Lưu bản nháp trước khi xuất bản.</p>
        ) : null}

        {kind === 'lessons' && id && onClose && <LessonSummary lessonId={id} />}
        <FormError error={feedback.summary} />
        {!!parents.error && <ErrorState error={parents.error} retry={parents.retry} />}

        <form onSubmit={(e) => void submit(e)} aria-busy={busy}>
          <fieldset disabled={busy || !!readonlyAdmin} className="admin-form-grid">
            {needsParent && (
              <label>
                {kind === 'modules' ? 'Khóa học' : kind === 'lessons' ? 'Chủ đề' : 'Bài học'}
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
                  {...feedback.props('orderNo')}
                  value={draft.orderNo}
                  onChange={(e) => set('orderNo', e.target.value)}
                />
                {feedback.hint('orderNo')}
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
                  <div className="ad-audio-field stack">
                    <label>
                      Tải tệp âm thanh (MP3, WAV, tối đa 5 MiB)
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
                    {uploadedName && !uploadingAudio && (
                      <small>Chọn Lưu thay đổi để gắn âm thanh vào học liệu.</small>
                    )}
                    {uploadingAudio && <p className="muted">Đang tải âm thanh…</p>}
                    {!uploadingAudio && uploadedName && (
                      <p className="muted">Đã tải lên: {uploadedName}</p>
                    )}
                    <FormError error={audioError} />
                    {!isUploadedAudio(draft.resourceUrl) && !isLocalTrack(draft.resourceUrl) ? (
                      <label>
                        Liên kết âm thanh (HTTPS)
                        <input
                          type="text"
                          required
                          disabled={uploadingAudio}
                          pattern="https://.*"
                          maxLength={2048}
                          placeholder="https://…"
                          {...feedback.props('resourceUrl')}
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
                    {feedback.hint('resourceUrl')}
                    {isPlayableAudio(draft.resourceUrl.trim()) && (
                      <div className="audio-player-shell">
                        <div className="audio-player-meta">
                          <Volume2 size={15} aria-hidden="true" />
                          <span>Nghe thử âm thanh</span>
                        </div>
                        <audio
                          aria-label="Nghe thử âm thanh"
                          controls
                          preload="none"
                          src={draft.resourceUrl.trim()}
                        />
                      </div>
                    )}
                  </div>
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

          {kind === 'users' && draft.status === 'BLOCKED' && !readonlyAdmin && (
            <p className="notice warning-notice">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>Học viên bị chặn sẽ mất quyền truy cập.</span>
            </p>
          )}

          {kind === 'lessons' && (
            <p className="notice">Bài tập cuối bài phải sẵn sàng trước khi xuất bản.</p>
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
              <Save size={16} aria-hidden="true" />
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
      <div className="course-grid ad-cards">
        {rows.map((r, i) => {
          if (!('name' in r)) return null;
          const count = structure.data?.get(r.courseId);
          return (
            <motion.article
              className={`panel course-card ad-course-card${r.published ? ' published' : ''}`}
              key={r.courseId}
              initial={{ opacity: 0.92, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.22,
                delay: Math.min(i, 8) * 0.035,
                ease: EASE_OUT_QUINT,
              }}
              whileHover={{ y: -3 }}
            >
              <CourseCoverArt index={i} />
              <div className="course-card-body">
                <div className="course-card-heading">
                  <h2>{r.name}</h2>
                  <span className={'admin-status ' + (r.published ? 'published' : '')}>
                    {r.published ? 'Đã xuất bản' : 'Bản nháp'}
                  </span>
                </div>
                {structure.data ? (
                  <div className="ad-course-counts">
                    <span>
                      <Layers size={14} aria-hidden="true" />
                      {count?.modules ?? 0} chủ đề
                    </span>
                    <span>
                      <BookOpen size={14} aria-hidden="true" />
                      {count?.lessons ?? 0} bài học
                    </span>
                  </div>
                ) : null}
                <div className="course-card-footer between ad-card-actions">
                  <button
                    type="button"
                    disabled={writing}
                    className="text-button admin-edit-btn"
                    aria-label={'Xem / sửa ' + r.name}
                    id={'edit-record-' + r.courseId}
                    onClick={() => select(r.courseId)}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    Sửa
                  </button>
                  <Link className="button sm" to={`/admin/courses/${r.courseId}`}>
                    Mở nội dung
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </motion.article>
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
    <div className="ad-summary between">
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
