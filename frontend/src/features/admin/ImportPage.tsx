import { useCallback, useEffect, useRef, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Upload,
  XCircle,
} from 'lucide-react';
import { ApiFailure } from '../../shared/api/client';
import type { Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { Badge } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, InlineReveal, SPRING_PILL } from '../../shared/ui/Motion';
import { downloadTemplate, listAdmin, recordId, recordTitle, uploadImport } from './api';
import type { ImportKind } from './api';

export function ImportPage() {
  const [kind, setKind] = useState<ImportKind>('vocabulary');
  const [pending, setPending] = useState(false);

  return (
    <>
      <PageHeading eyebrow="QUẢN TRỊ / NHẬP DỮ LIỆU" title="Thêm học liệu">
        Tải mẫu, chọn nơi lưu và thêm một file mỗi lần.
      </PageHeading>
      <LayoutGroup id="admin-import-tabs">
        <div className="segmented-group admin-import-tabs" role="group" aria-label="Loại import">
          {(
            [
              ['vocabulary', 'Từ vựng Excel', FileSpreadsheet],
              ['lessons', 'Bài học Word', FileText],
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

function ImportForm({
  kind,
  onPending,
}: {
  kind: ImportKind;
  onPending: (value: boolean) => void;
}) {
  const targets = useResource(
    useCallback(
      (signal: AbortSignal) => listAdmin(kind === 'vocabulary' ? 'lessons' : 'modules', '', signal),
      [kind],
    ),
  );
  const [target, setTarget] = useState('');
  const [orderNo, setOrderNo] = useState('1');
  const [file, setFile] = useState<File>();
  const [dragActive, setDragActive] = useState(false);
  const [outcome, setOutcome] = useState<Schema<'ImportOutcome'>>();
  const [error, setError] = useState<unknown>();
  const [uncertain, setUncertain] = useState(false);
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

  function handleSelectFile(nextFile?: File) {
    setFile(nextFile);
    setOutcome(undefined);
    setError(undefined);
    setUncertain(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    if (busy) return;
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) handleSelectFile(dropped);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    setError(undefined);
    setUncertain(false);
    setOutcome(undefined);
    if (!file || !file.name.toLowerCase().endsWith(extension)) {
      setError(new Error(`Chọn đúng file ${extension}.`));
      return;
    }
    if (file.size > 5 * 1024 * 1024 || file.size === 0) {
      setError(new Error('File phải có dữ liệu và không quá 5 MiB.'));
      return;
    }
    if (
      !target ||
      (kind === 'lessons' && (!Number.isSafeInteger(Number(orderNo)) || Number(orderNo) < 1))
    ) {
      setError(new Error('Chọn đích và thứ tự nguyên dương hợp lệ.'));
      return;
    }
    lock.current = true;
    setBusy(true);
    onPending(true);
    try {
      const result = await uploadImport(kind, file, target, orderNo);
      if (mounted.current) setOutcome(result);
    } catch (e) {
      if (mounted.current) {
        setError(e);
        if (e instanceof ApiFailure) setOutcome(e.importOutcome);
        setUncertain(!(e instanceof ApiFailure) || e.status === 0 || e.status >= 500);
      }
    } finally {
      lock.current = false;
      if (mounted.current) {
        setBusy(false);
        onPending(false);
      }
    }
  }

  return (
    <InlineReveal revealKey={kind} className="admin-import-grid">
      <section className="panel admin-editor stack">
        <div className="between">
          <div>
            <h2>{kind === 'vocabulary' ? 'Thêm từ vựng' : 'Thêm bài học'}</h2>
            <p className="muted">
              Hỗ trợ file {extension} tối đa 5 MiB, kiểm tra toàn bộ trước khi ghi.
            </p>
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
          <Loading />
        ) : targets.error ? (
          <ErrorState error={targets.error} retry={targets.retry} />
        ) : (
          <form onSubmit={(e) => void submit(e)} aria-busy={busy} className="stack">
            <fieldset disabled={busy} className="stack">
              <label>
                {kind === 'vocabulary' ? 'Bài học đích' : 'Module đích'}
                <select
                  value={target}
                  required
                  onChange={(e) => {
                    setTarget(e.target.value);
                    setOutcome(undefined);
                    setError(undefined);
                    setUncertain(false);
                  }}
                >
                  <option value="">Chọn đích import</option>
                  {targets.data?.map((t) => (
                    <option key={recordId(t)} value={recordId(t)}>
                      {recordTitle(t)}
                    </option>
                  ))}
                </select>
              </label>

              {kind === 'lessons' && (
                <label>
                  Thứ tự bài học
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={orderNo}
                    onChange={(e) => {
                      setOrderNo(e.target.value);
                      setOutcome(undefined);
                      setError(undefined);
                      setUncertain(false);
                    }}
                  />
                </label>
              )}

              <div
                className={`import-dropzone ${dragActive ? 'drag-active' : ''} ${file ? 'has-file' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!busy) setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
              >
                <div className="import-dropzone-icon" aria-hidden="true">
                  <Upload size={22} />
                </div>
                <label htmlFor="admin-import-file" className="import-file-label">
                  File {extension}
                </label>
                <p className="muted">Kéo thả file {extension} vào đây hoặc chọn từ máy tính</p>
                <input
                  id="admin-import-file"
                  name="importFile"
                  type="file"
                  required
                  accept={extension}
                  onChange={(e) => handleSelectFile(e.target.files?.[0])}
                />
                {file && (
                  <div className="import-file-chip">
                    <Badge tone="primary">{extension}</Badge>
                    <strong>{file.name}</strong>
                    <span className="muted">{(file.size / 1024).toFixed(1)} KiB</span>
                  </div>
                )}
              </div>
            </fieldset>

            <FormError error={error} />

            {uncertain && !outcome && (
              <p className="notice warning-notice">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>
                  Chưa xác định được kết quả. Kiểm tra danh sách đích trước khi gửi lại nếu kết nối
                  bị ngắt.
                </span>
              </p>
            )}

            <button className="button" disabled={busy || !file || !target} type="submit">
              {busy ? (
                <>
                  <span className="spinner spinner-light" aria-hidden="true" />
                  Đang import…
                </>
              ) : (
                <>
                  <Upload size={16} aria-hidden="true" />
                  Thêm file
                </>
              )}
            </button>
          </form>
        )}
      </section>

      <aside className="panel import-guide stack">
        <p className="eyebrow">CHUẨN BỊ FILE</p>
        <h2>{kind === 'vocabulary' ? 'Một dòng, một từ và nghĩa.' : 'Một file, một bài học.'}</h2>
        <ul className="import-guide-list">
          <li>
            {kind === 'vocabulary'
              ? 'Dùng sheet VOCABULARY; các cột word, meaning, example, phonetic. word và meaning bắt buộc. Không dùng công thức hoặc ô gộp.'
              : 'Đoạn không rỗng đầu tiên dùng style Title, tiếp theo là nội dung dạng văn bản. Không nhúng bảng, ảnh, hyperlink hoặc macro.'}
          </li>
          <li>Một mục lỗi sẽ từ chối toàn file. Dữ liệu trùng không được bỏ qua hoặc ghi đè.</li>
          <li>
            {kind === 'vocabulary'
              ? 'Tối đa 1.000 dòng dữ liệu và 5 MiB.'
              : 'Bài mới ở trạng thái bản nháp; cấu hình Exercise trước khi xuất bản. Tối đa 5 MiB.'}
          </li>
        </ul>
      </aside>

      {outcome && <ImportOutcome outcome={outcome} />}
    </InlineReveal>
  );
}

export function ImportOutcome({ outcome }: { outcome: Schema<'ImportOutcome'> }) {
  const rejected = outcome.status === 'REJECTED';
  const consistent = rejected
    ? outcome.createdCount === 0 && outcome.createdIds.length === 0
    : outcome.invalidCount === 0 &&
      outcome.errors.length === 0 &&
      outcome.createdCount === outcome.createdIds.length;

  return (
    <motion.section
      className={`panel import-outcome stack ${!consistent ? 'warn' : rejected ? 'rejected' : 'success'}`}
      aria-label="Kết quả import"
      role="status"
      initial={{ opacity: 0.92, y: -6, scale: 0.992 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18, ease: EASE_OUT_QUINT }}
    >
      <div className="between">
        <div className="inline-actions">
          {!consistent ? (
            <AlertTriangle size={20} className="outcome-icon warn" aria-hidden="true" />
          ) : rejected ? (
            <XCircle size={20} className="outcome-icon error" aria-hidden="true" />
          ) : (
            <CheckCircle2 size={20} className="outcome-icon success" aria-hidden="true" />
          )}
          <h2>
            {!consistent
              ? 'Kết quả cần kiểm tra lại'
              : rejected
                ? 'File đã bị từ chối'
                : 'Import thành công'}
          </h2>
        </div>
        <Badge tone={!consistent ? 'warning' : rejected ? 'error' : 'success'}>
          {outcome.status}
        </Badge>
      </div>

      {!consistent && (
        <p className="notice">
          Kết quả chưa khớp với dữ liệu trong file. Kiểm tra lại danh sách đích trước khi gửi lại.
        </p>
      )}

      <dl className="import-counts">
        <div>
          <dt>Tổng mục</dt>
          <dd>{outcome.totalItems ?? 'Không đọc được'}</dd>
        </div>
        <div>
          <dt>Hợp lệ</dt>
          <dd>{outcome.validCount ?? '—'}</dd>
        </div>
        <div>
          <dt>Không hợp lệ</dt>
          <dd>{outcome.invalidCount ?? '—'}</dd>
        </div>
        <div>
          <dt>Đã tạo</dt>
          <dd>{outcome.createdCount}</dd>
        </div>
      </dl>

      {consistent && rejected && (
        <p className="muted">Không tạo bản ghi nào từ file này. Sửa file rồi import lại.</p>
      )}

      {outcome.errors.length > 0 && (
        <div
          className="admin-table-wrap"
          role="region"
          aria-labelledby="admin-import-issues"
          tabIndex={0}
        >
          <table className="admin-table">
            <caption id="admin-import-issues">Chi tiết lỗi trong file</caption>
            <thead>
              <tr>
                <th scope="col">Vị trí</th>
                <th scope="col">Trường</th>
                <th scope="col">Mã lỗi</th>
                <th scope="col">Nội dung</th>
              </tr>
            </thead>
            <tbody>
              {outcome.errors.map((e, i) => (
                <tr key={i}>
                  <td>{e.row ? `Dòng ${e.row}` : e.paragraph ? `Đoạn ${e.paragraph}` : 'File'}</td>
                  <td>
                    <code className="mono-chip">{e.field}</code>
                  </td>
                  <td>
                    <Badge tone="error">{e.code}</Badge>
                  </td>
                  <td>{e.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </motion.section>
  );
}
