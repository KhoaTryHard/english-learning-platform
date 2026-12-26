import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  X,
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FileText,
  Headphones,
  XCircle,
} from 'lucide-react';
import {
  failureText,
  fieldLabel,
  importIssueText,
  UserFacingError,
} from '../../shared/ui/messages';
import { ApiFailure } from '../../shared/api/client';
import type { Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { AdminDialog } from './AdminDialog';
import { Badge } from '../../shared/ui/Primitives';
import { InlineReveal, SPRING_PILL } from '../../shared/ui/Motion';
import {
  downloadTemplate,
  listAdmin,
  previewLessons,
  recordId,
  recordTitle,
  uploadAudio,
  uploadImport,
  type AdminRecord,
  type ImportKind,
  type LessonPreview,
} from './api';
import guideUrl from './assets/LessonTemplate-Guide.docx?url';

export function ImportPage() {
  const [kind, setKind] = useState<ImportKind>('vocabulary');
  const [pending, setPending] = useState(false);

  return (
    <>
      <PageHeading title="Nhập dữ liệu" />
      <LayoutGroup id="admin-import-tabs">
        <div className="segmented-group admin-import-tabs" role="group" aria-label="Loại dữ liệu">
          {(
            [
              ['vocabulary', 'Từ vựng (Excel)', FileSpreadsheet],
              ['lessons', 'Bài học (Word)', FileText],
            ] as const
          ).map(([key, label, Icon]) => {
            const active = kind === key;
            return (
              <button
                key={key}
                type="button"
                disabled={pending}
                className={`segmented-tab${active ? ' active' : ''}`}
                aria-pressed={active}
                onClick={() => setKind(key)}
              >
                {active && (
                  <motion.span
                    layoutId="admin-import-pill"
                    className="segmented-tab-pill"
                    aria-hidden="true"
                    transition={SPRING_PILL}
                  />
                )}
                <span className="segmented-tab-label">
                  <Icon size={15} aria-hidden="true" />
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>
      <ImportForm key={kind} kind={kind} onPending={setPending} />
    </>
  );
}

export function ImportForm({
  kind,
  onPending,
  fixedTarget,
  onImported,
  onClose,
}: {
  kind: ImportKind;
  onPending: (value: boolean) => void;
  fixedTarget?: { id: string; label: string };
  onClose?: () => void;
  onImported?: () => void;
}) {
  const targets = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        if (fixedTarget)
          return {
            courses: [] as Schema<'Course'>[],
            items: [] as AdminRecord[],
          };
        const [courses, items] = await Promise.all([
          listAdmin('courses', '', signal) as Promise<Schema<'Course'>[]>,
          listAdmin(kind === 'vocabulary' ? 'lessons' : 'modules', '', signal),
        ]);
        return { courses, items };
      },
      [kind, fixedTarget],
    ),
  );
  const [courseId, setCourseId] = useState('');
  const [target, setTarget] = useState(fixedTarget?.id ?? '');
  const [preview, setPreview] = useState<LessonPreview[]>([]);
  const [audioError, setAudioError] = useState<unknown>();
  const [tracks, setTracks] = useState<File[]>([]);
  const [choices, setChoices] = useState<string[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const uploaded = useRef(new WeakMap<File, string>());

  function resetPreview() {
    setAudioError(undefined);
    setPreview([]);
    setTracks([]);
    setChoices([]);
  }

  const [file, setFile] = useState<File>();
  const [report, setReport] = useState<ImportReport>();
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [templateError, setTemplateError] = useState<unknown>();
  const lock = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const extension = kind === 'vocabulary' ? '.xlsx' : '.docx';

  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  async function template() {
    setDownloading(true);
    setTemplateError(undefined);
    try {
      await downloadTemplate(kind);
    } catch (e) {
      setTemplateError(e);
    } finally {
      setDownloading(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    setError(undefined);
    if (!file || !file.name.toLowerCase().endsWith(extension)) {
      setError(new UserFacingError(`Chọn đúng tệp ${extension}.`));
      return;
    }
    if (file.size > 5 * 1024 * 1024 || file.size === 0) {
      setError(new UserFacingError('Tệp phải có dữ liệu và không quá 5 MiB.'));
      return;
    }
    if (!target) {
      setError(new UserFacingError('Chọn nơi nhập dữ liệu.'));
      return;
    }
    lock.current = true;
    setBusy(true);
    onPending(true);
    let stage: ImportStage = kind === 'lessons' && !preview.length ? 'preview' : 'upload';
    try {
      if (kind === 'lessons' && !preview.length) {
        const existing = (await listAdmin('lessons', target)) as Schema<'Lesson'>[];
        const nextOrder = existing.reduce(
          (n, l) => (l.moduleId === target ? Math.max(n, l.orderNo + 1) : n),
          1,
        );
        const result = await previewLessons(file, target, String(nextOrder));
        setPreview(result.lessons);
        setChoices(result.lessons.map(() => ''));
        return;
      }
      const orderNo = String(preview[0]?.orderNo ?? 1);
      const ids: string[] = [];
      for (const choice of choices) {
        if (!choice) {
          ids.push('');
          continue;
        }
        const track = tracks[Number(choice)];
        let id = uploaded.current.get(track);
        if (!id) {
          id = (await uploadAudio(track)).audioId;
          uploaded.current.set(track, id);
        }
        ids.push(id);
      }
      stage = 'import';
      const result = ids.some(Boolean)
        ? await uploadImport(kind, file, target, orderNo, ids)
        : await uploadImport(kind, file, target, orderNo);
      if (kind === 'lessons') resetPreview();
      if (mounted.current) setReport({ stage, outcome: result });
    } catch (cause) {
      if (mounted.current) {
        const outcome = cause instanceof ApiFailure ? cause.importOutcome : undefined;
        if (outcome) resetPreview();
        setReport({ stage, outcome, cause });
      }
    } finally {
      lock.current = false;
      if (mounted.current) {
        setBusy(false);
        onPending(false);
      }
    }
  }

  const success = report && classify(report) === 'success';
  function dismiss(choose = false) {
    setReport(undefined);
    if (success) {
      setFile(undefined);
      if (fileInput.current) fileInput.current.value = '';
      if (onImported) {
        onImported();
        return;
      }
    }
    if (choose) fileInput.current?.click();
    if (choose || success || fixedTarget) requestAnimationFrame(() => fileInput.current?.focus());
  }
  const destination =
    fixedTarget?.label ?? targets.data?.items.find((item) => recordId(item) === target);
  const result = report && (
    <ImportResult
      report={report}
      kind={kind}
      fileName={file?.name ?? ''}
      destination={
        typeof destination === 'string' ? destination : destination ? recordTitle(destination) : ''
      }
      dismiss={dismiss}
    />
  );
  const form = (
    <InlineReveal revealKey={kind} className="admin-import-grid">
      <section className="panel admin-editor stack">
        <div className="between admin-editor-header">
          <div>
            <h2>{kind === 'vocabulary' ? 'Nhập từ vựng' : 'Nhập bài học'}</h2>
          </div>
          <button
            type="button"
            className="button secondary sm"
            disabled={downloading}
            onClick={() => void template()}
          >
            <Download size={15} aria-hidden="true" />
            {downloading ? 'Đang tải…' : `Tải mẫu ${extension}`}
          </button>
        </div>

        <FormError error={templateError} />

        {targets.loading ? (
          <Loading text="Đang tải danh sách khóa học…" />
        ) : targets.error ? (
          <ErrorState error={targets.error} retry={targets.retry} />
        ) : (
          <form onSubmit={(e) => void submit(e)} aria-busy={busy} className="stack">
            <fieldset disabled={busy} className="stack">
              {fixedTarget ? (
                <p className="muted admin-meta-bar">
                  {kind === 'vocabulary' ? 'Bài học đích' : 'Chủ đề đích'}:{' '}
                  <strong>{fixedTarget.label}</strong>
                </p>
              ) : (
                (() => {
                  const courses = targets.data?.courses ?? [];
                  const items = targets.data?.items ?? [];
                  const filteredTargets = courseId
                    ? items.filter((t) => 'courseId' in t && t.courseId === courseId)
                    : [];
                  return (
                    <div className="admin-form-grid">
                      <label>
                        Khóa học
                        <select
                          required
                          value={courseId}
                          onChange={(e) => {
                            setCourseId(e.target.value);
                            resetPreview();
                            setTarget('');
                            setError(undefined);
                          }}
                        >
                          <option value="">Chọn khóa học</option>
                          {courses.map((c) => (
                            <option key={c.courseId} value={c.courseId}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {kind === 'vocabulary' ? 'Bài học đích' : 'Chủ đề đích'}
                        <select
                          value={target}
                          required
                          disabled={!courseId}
                          onChange={(e) => {
                            resetPreview();
                            setTarget(e.target.value);
                            setError(undefined);
                          }}
                        >
                          <option value="">
                            {!courseId
                              ? 'Chọn khóa học trước'
                              : filteredTargets.length === 0
                                ? kind === 'vocabulary'
                                  ? 'Khóa học chưa có bài học'
                                  : 'Khóa học chưa có chủ đề'
                                : kind === 'vocabulary'
                                  ? 'Chọn bài học'
                                  : 'Chọn chủ đề'}
                          </option>
                          {filteredTargets.map((t) => (
                            <option key={recordId(t)} value={recordId(t)}>
                              {recordTitle(t)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  );
                })()
              )}

              {kind === 'lessons' && (
                <p className="muted">Bài mới được thêm vào cuối chủ đề theo thứ tự trong Word.</p>
              )}

              <label
                className={`import-dropzone${dragActive ? ' drag-active' : ''}${file ? ' has-file' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (busy) return;
                  if (e.dataTransfer.files.length !== 1) {
                    setError(new UserFacingError('Chọn một tệp mỗi lần.'));
                    return;
                  }
                  const input = e.currentTarget.querySelector('input');
                  if (input) {
                    input.files = e.dataTransfer.files;
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                  }
                }}
              >
                <span className="import-dropzone-icon" aria-hidden="true">
                  <CloudUpload size={22} />
                </span>
                <span className="import-file-label">Chọn tệp hoặc kéo thả vào đây</span>
                <span className="muted">Tệp {extension} · tối đa 5 MiB</span>
                <input
                  aria-label={'Tệp ' + extension}
                  className="sr-only"
                  ref={fileInput}
                  name="importFile"
                  type="file"
                  required
                  accept={extension}
                  onChange={(e) => {
                    resetPreview();
                    setFile(e.target.files?.[0]);
                    setError(undefined);
                  }}
                />
                {file && (
                  <div className="import-file-chip">
                    {kind === 'vocabulary' ? (
                      <FileSpreadsheet size={16} aria-hidden="true" />
                    ) : (
                      <FileText size={16} aria-hidden="true" />
                    )}
                    <strong>{file.name}</strong>
                    <span className="muted">· {(file.size / 1024).toFixed(1)} KiB</span>
                  </div>
                )}
              </label>

              <FormError error={error} />
              {preview.length > 0 && (
                <section className="admin-preview-box stack" aria-label="Xem trước bài học">
                  <div className="between">
                    <h3>{preview.length} bài sẽ được lưu dưới dạng bản nháp</h3>
                  </div>
                  <label className="ad-audio-matcher-label">
                    <span className="inline-actions">
                      <Headphones size={15} aria-hidden="true" />
                      Chọn tệp nghe (không bắt buộc)
                    </span>
                    <input
                      type="file"
                      accept=".mp3,.wav"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        setAudioError(undefined);
                        if (
                          files.some(
                            (f) =>
                              !/[.](mp3|wav)$/i.test(f.name) || !f.size || f.size > 5 * 1024 * 1024,
                          )
                        ) {
                          e.target.value = '';
                          setTracks([]);
                          setChoices(preview.map(() => ''));
                          setAudioError(
                            new UserFacingError(
                              'Chỉ chọn MP3 hoặc WAV có dữ liệu, tối đa 5 MiB mỗi tệp.',
                            ),
                          );
                          return;
                        }
                        setTracks(files);
                        const normalize = (v: string) => v.normalize('NFC').trim().toLowerCase();
                        setChoices(
                          preview.map((row) => {
                            const matches = files.flatMap((f, i) =>
                              normalize(f.name.replace(/[.](mp3|wav)$/i, '')) ===
                              normalize(row.title)
                                ? [String(i)]
                                : [],
                            );
                            return matches.length === 1 ? matches[0] : '';
                          }),
                        );
                      }}
                    />
                  </label>
                  <FormError error={audioError} />
                  <small className="muted">
                    Chọn nhiều MP3 hoặc WAV, tối đa 5 MiB mỗi tệp. Tệp trùng tên bài sẽ được ghép tự
                    động.
                  </small>
                  {tracks.some((_, i) => !choices.includes(String(i))) && (
                    <p className="notice warning">
                      Tệp chưa ghép sẽ không được tải lên. Kiểm tra lựa chọn bên dưới.
                    </p>
                  )}
                  <div className="stack">
                    {preview.map((row, i) => (
                      <article key={row.orderNo} className="ad-summary stack-xs">
                        <div className="between">
                          <strong>
                            {row.orderNo}. {row.title}
                          </strong>
                          <div className="inline-actions">
                            {row.grammar && <Badge tone="primary">Ngữ pháp</Badge>}
                            {row.reading && <Badge tone="secondary">Bài đọc</Badge>}
                            {!row.grammar && !row.reading && (
                              <Badge tone="neutral">Chỉ có giới thiệu</Badge>
                            )}
                          </div>
                        </div>
                        <details>
                          <summary>Xem giới thiệu</summary>
                          <p
                            className="muted"
                            style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                          >
                            {row.content}
                          </p>
                        </details>
                        {tracks.length > 0 && (
                          <label>
                            Bài nghe
                            <select
                              aria-label={'Bài nghe cho ' + row.title}
                              value={choices[i]}
                              onChange={(e) =>
                                setChoices(choices.map((v, k) => (k === i ? e.target.value : v)))
                              }
                            >
                              <option value="">Không kèm âm thanh</option>
                              {tracks.map((f, k) => (
                                <option key={k} value={k}>
                                  {f.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </fieldset>

            <div>
              <button
                className="button"
                disabled={busy || !file || !target || !!audioError}
                type="submit"
              >
                {busy
                  ? 'Đang xử lý…'
                  : kind === 'vocabulary'
                    ? 'Nhập từ vựng'
                    : preview.length
                      ? 'Xác nhận nhập'
                      : 'Xem trước'}
              </button>
            </div>
          </form>
        )}
      </section>

      <aside className="panel import-guide stack">
        <h2>Chuẩn bị tệp</h2>
        <p>
          {kind === 'vocabulary'
            ? 'Tối đa 1.000 dòng. Mỗi dòng cần có từ và nghĩa.'
            : 'Tối đa 100 bài. Bài mới được lưu ở dạng bản nháp.'}
        </p>
        <p className="muted">Chỉ một mục lỗi hoặc trùng cũng khiến toàn bộ tệp bị từ chối.</p>
        <details className="help-details">
          <summary>{kind === 'vocabulary' ? 'Cách điền mẫu Excel' : 'Cách định dạng Word'}</summary>
          {kind === 'vocabulary' ? (
            <ul>
              <li>Giữ nguyên trang tính VOCABULARY và thứ tự các cột.</li>
              <li>
                Điền word (từ) và meaning (nghĩa). Có thể bỏ trống example (ví dụ) và phonetic
                (phiên âm).
              </li>
              <li>Xóa ba dòng ví dụ trong mẫu. Không dùng công thức hoặc gộp ô.</li>
            </ul>
          ) : (
            <ul>
              <li>
                Dùng Heading 1 cho tên bài, viết giới thiệu ngay bên dưới. Mẫu cũ dùng Title vẫn
                nhập được một bài.
              </li>
              <li>Dùng Heading 2 cho Ngữ pháp và Bài đọc nếu có.</li>
              <li>Chỉ dùng văn bản. Không nhúng ảnh, bảng, liên kết hoặc âm thanh.</li>
              <li>Ghép tệp nghe khi xem trước. Thêm từ vựng và bài tập cuối bài sau khi nhập.</li>
            </ul>
          )}
        </details>
        {kind === 'lessons' && (
          <a className="button secondary sm" href={guideUrl} download="LessonTemplate-Guide.docx">
            <Download size={15} aria-hidden="true" /> Tải hướng dẫn chi tiết
          </a>
        )}
      </aside>
    </InlineReveal>
  );
  if (onClose)
    return (
      <AdminDialog
        title={report ? 'Kết quả nhập' : 'Nhập dữ liệu'}
        wide
        busy={busy}
        onClose={report ? () => dismiss() : onClose}
      >
        <div hidden={!!report} className="import-embedded">
          <div className="ad-dialog-toolbar">
            <button type="button" className="text-button" disabled={busy} onClick={onClose}>
              <X size={16} aria-hidden="true" />
              Đóng
            </button>
          </div>
          {form}
        </div>
        {result}
      </AdminDialog>
    );
  return (
    <>
      {form}
      {result && (
        <AdminDialog title="Kết quả nhập" busy={false} onClose={() => dismiss()}>
          {result}
        </AdminDialog>
      )}
    </>
  );
}

type ImportStage = 'preview' | 'upload' | 'import';
type ImportReport = { stage: ImportStage; outcome?: Schema<'ImportOutcome'>; cause?: unknown };

function classify({ stage, outcome: o, cause }: ImportReport) {
  if (!o)
    return stage === 'import' &&
      (!(cause instanceof ApiFailure) || cause.status === 0 || cause.status >= 500)
      ? 'unknown'
      : 'failed';
  if (!Array.isArray(o.createdIds) || !Array.isArray(o.errors)) return 'unknown';
  const counts =
    [o.totalItems, o.validCount, o.invalidCount].every(
      (n) => n !== null && Number.isInteger(n) && n >= 0,
    ) &&
    o.totalItems !== null &&
    o.validCount !== null &&
    o.invalidCount !== null &&
    o.validCount + o.invalidCount === o.totalItems;
  if (
    o.status === 'REJECTED' &&
    o.createdCount === 0 &&
    !o.createdIds.length &&
    (counts || (o.totalItems === null && o.validCount === null && o.invalidCount === null))
  )
    return 'rejected';
  if (
    !cause &&
    stage === 'import' &&
    o.status === 'SUCCESS' &&
    counts &&
    o.invalidCount === 0 &&
    !o.errors.length &&
    o.createdCount > 0 &&
    o.createdCount === o.totalItems &&
    o.createdCount === o.createdIds.length
  )
    return 'success';
  return 'unknown';
}

function ImportResult({
  report,
  kind,
  fileName,
  destination,
  dismiss,
}: {
  report: ImportReport;
  kind: ImportKind;
  fileName: string;
  destination: string;
  dismiss: (choose?: boolean) => void;
}) {
  const { outcome, stage, cause } = report;
  const state = classify(report);
  const success = state === 'success',
    uncertain = state === 'unknown';
  const word = kind === 'vocabulary';
  const subject = word ? 'từ vựng' : 'bài học';
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const title = success
    ? 'Nhập thành công'
    : uncertain
      ? 'Kết quả cần kiểm tra lại'
      : stage === 'preview'
        ? 'Chưa thể xem trước bài học'
        : stage === 'upload'
          ? 'Chưa tải được tệp nghe'
          : 'Chưa thể nhập ' + subject;
  const detail = success
    ? word
      ? 'Đã thêm ' + outcome?.createdCount + ' từ vựng vào bài học.'
      : 'Đã thêm ' + outcome?.createdCount + ' bài học dưới dạng bản nháp.'
    : uncertain
      ? 'Chưa xác định được kết quả nhập. Hãy kiểm tra danh sách trước khi gửi lại.'
      : state === 'rejected'
        ? 'Chưa thêm dữ liệu. Hãy sửa tệp theo hướng dẫn rồi chọn lại tệp.'
        : stage === 'upload'
          ? 'Chưa nhập bài học. Kiểm tra tệp nghe và chọn lại âm thanh.'
          : failureText(cause);
  const Icon = success ? CheckCircle2 : uncertain ? AlertTriangle : XCircle;
  return (
    <section className={'import-result ' + (success ? 'success' : uncertain ? 'warn' : 'rejected')}>
      <header>
        <Icon size={25} aria-hidden="true" />
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Đóng kết quả"
          onClick={() => dismiss()}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      <div className="import-result-body" tabIndex={0}>
        <p>{detail}</p>
        <dl className="import-context">
          <dt>Tệp</dt>
          <dd>{fileName}</dd>
          <dt>{word ? 'Bài học' : 'Chủ đề'}</dt>
          <dd>{destination}</dd>
        </dl>
        {outcome && !uncertain && (
          <>
            <dl className="import-counts">
              <div>
                <dt>Tổng số</dt>
                <dd>{outcome.totalItems ?? 'Không đọc được'}</dd>
              </div>
              <div>
                <dt>Hợp lệ</dt>
                <dd>{outcome.validCount ?? '—'}</dd>
              </div>
              <div>
                <dt>Cần sửa</dt>
                <dd>{outcome.invalidCount ?? '—'}</dd>
              </div>
              <div>
                <dt>Đã thêm</dt>
                <dd>{outcome.createdCount}</dd>
              </div>
            </dl>
            {!!outcome.errors.length && (
              <ul className="import-issues" aria-label="Chi tiết lỗi trong tệp">
                {outcome.errors.map((issue, index) => (
                  <li key={index}>
                    <strong>
                      <span>
                        {issue.row
                          ? 'Dòng ' + issue.row
                          : issue.paragraph
                            ? 'Đoạn ' + issue.paragraph
                            : 'Tệp'}
                      </span>{' '}
                      · {issue.field === 'title' ? 'Tên bài' : fieldLabel(issue.field)}
                    </strong>
                    <p>{importIssueText(issue.message, issue.field, issue.code)}</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      <footer>
        <button
          type="button"
          className={success || uncertain ? 'button' : 'button secondary'}
          onClick={() => dismiss()}
        >
          {success ? 'Hoàn tất' : 'Đóng'}
        </button>
        {!success && !uncertain && stage !== 'upload' && (
          <button type="button" className="button" onClick={() => dismiss(true)}>
            Chọn lại tệp
          </button>
        )}
      </footer>
    </section>
  );
}
