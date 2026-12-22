import { CloudUpload, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import { ApiFailure } from '../../shared/api/client';
import type { Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { EASE_OUT_QUINT, InlineReveal, SPRING_PILL } from '../../shared/ui/Motion';
import {
  previewLessons,
  uploadAudio,
  type LessonPreview,
  downloadTemplate,
  listAdmin,
  recordId,
  recordTitle,
  uploadImport,
} from './api';
import type { AdminRecord, ImportKind } from './api';
import guideUrl from './assets/LessonTemplate-Guide.docx?url';

export function ImportPage() {
  const [kind, setKind] = useState<ImportKind>('vocabulary');
  const [pending, setPending] = useState(false);
  return (
    <>
      <PageHeading title="Import dữ liệu">
        Tải mẫu, chọn đích và nhập một file mỗi lần. Dữ liệu trùng được báo lỗi để kiểm tra lại.
      </PageHeading>
      <LayoutGroup id="admin-import-tabs">
        <div className="segmented-group admin-import-tabs" role="group" aria-label="Loại import">
          {(
            [
              ['vocabulary', 'Vocabulary Excel'],
              ['lessons', 'Lesson Word'],
            ] as const
          ).map(([key, label]) => {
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
                <span className="segmented-tab-label">{label}</span>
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
}: {
  kind: ImportKind;
  onPending: (value: boolean) => void;
  fixedTarget?: { id: string; label: string };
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
  const [tracks, setTracks] = useState<File[]>([]);
  const [choices, setChoices] = useState<string[]>([]);
  const uploaded = useRef(new WeakMap<File, string>());
  function resetPreview() {
    setPreview([]);
    setTracks([]);
    setChoices([]);
  }
  const [file, setFile] = useState<File>();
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
    if (!target) {
      setError(new Error('Chọn đích để import.'));
      return;
    }
    lock.current = true;
    setBusy(true);
    onPending(true);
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
      const result = ids.some(Boolean)
        ? await uploadImport(kind, file, target, orderNo, ids)
        : await uploadImport(kind, file, target, orderNo);
      if (kind === 'lessons') resetPreview();
      if (mounted.current) {
        setOutcome(result);
        if (result.status === 'SUCCESS') {
          onImported?.();
        }
      }
    } catch (e) {
      if (mounted.current) {
        setError(e);
        if (e instanceof ApiFailure) {
          setOutcome(e.importOutcome);
          if (e.importOutcome) resetPreview();
        }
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
      <section className="panel admin-editor">
        <h2>{kind === 'vocabulary' ? 'Import Vocabulary' : 'Import Lesson'}</h2>
        <button className="button secondary" disabled={downloading} onClick={() => void template()}>
          <Download />
          {downloading ? 'Đang tải…' : `Tải mẫu ${extension}`}
        </button>
        <FormError error={templateError} />
        {targets.loading ? (
          <Loading />
        ) : targets.error ? (
          <ErrorState error={targets.error} retry={targets.retry} />
        ) : (
          <form onSubmit={(e) => void submit(e)} aria-busy={busy} className="stack">
            <fieldset disabled={busy} className="stack">
              {fixedTarget ? (
                <p className="muted">
                  {kind === 'vocabulary' ? 'Bài học đích' : 'Module đích'}:{' '}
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
                    <>
                      <label>
                        Khóa học
                        <select
                          required
                          value={courseId}
                          onChange={(e) => {
                            setCourseId(e.target.value);
                            resetPreview();

                            setTarget('');
                            setOutcome(undefined);
                            setError(undefined);
                            setUncertain(false);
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
                        {kind === 'vocabulary' ? 'Bài học đích' : 'Module đích'}
                        <select
                          value={target}
                          required
                          disabled={!courseId}
                          onChange={(e) => {
                            resetPreview();

                            setTarget(e.target.value);
                            setOutcome(undefined);
                            setError(undefined);
                            setUncertain(false);
                          }}
                        >
                          <option value="">
                            {!courseId
                              ? 'Chọn khóa học trước'
                              : filteredTargets.length === 0
                                ? kind === 'vocabulary'
                                  ? 'Khóa học chưa có bài học'
                                  : 'Khóa học chưa có Module'
                                : kind === 'vocabulary'
                                  ? 'Chọn bài học'
                                  : 'Chọn Module'}
                          </option>
                          {filteredTargets.map((t) => (
                            <option key={recordId(t)} value={recordId(t)}>
                              {recordTitle(t)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  );
                })()
              )}
              {kind === 'lessons' && (
                <p className="muted">
                  Bài mới được thêm vào cuối Module theo thứ tự trong Word. Để đổi thứ tự sau khi
                  nhập, mở bài học và chọn Thông tin bài.
                </p>
              )}
              <label
                className="ad-upload"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (busy) return;
                  if (e.dataTransfer.files.length !== 1) {
                    setError(new Error('Chọn một file mỗi lần.'));
                    return;
                  }
                  const input = e.currentTarget.querySelector('input');
                  if (input) {
                    input.files = e.dataTransfer.files;
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                  }
                }}
              >
                <CloudUpload />
                <span aria-hidden="true">Kéo thả hoặc chọn file</span>File {extension}
                <input
                  aria-label={'File ' + extension}
                  name="importFile"
                  type="file"
                  required
                  accept={extension}
                  onChange={(e) => {
                    resetPreview();
                    setFile(e.target.files?.[0]);
                    setOutcome(undefined);
                    setError(undefined);
                    setUncertain(false);
                  }}
                />
              </label>
              {file && (
                <p className="muted">
                  {file.name} · {(file.size / 1024).toFixed(1)} KiB
                </p>
              )}
              {preview.length > 0 && (
                <section className="stack" aria-label="Xem trước bài học">
                  <h3>{preview.length} bài sẽ được tạo dưới dạng bản nháp</h3>
                  <label>
                    Chọn tệp nghe (không bắt buộc)
                    <input
                      type="file"
                      accept=".mp3,.wav"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        setError(undefined);
                        if (
                          files.some(
                            (f) =>
                              !/[.](mp3|wav)$/i.test(f.name) || !f.size || f.size > 5 * 1024 * 1024,
                          )
                        ) {
                          e.target.value = '';
                          setTracks([]);
                          setChoices(preview.map(() => ''));
                          setError(
                            new Error('Chỉ chọn MP3 hoặc WAV có dữ liệu, tối đa 5 MiB mỗi tệp.'),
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
                  <small>
                    Chọn nhiều MP3 hoặc WAV, tối đa 5 MiB mỗi tệp. Tệp trùng tên bài sẽ được ghép tự
                    động.
                  </small>
                  {tracks.some((_, i) => !choices.includes(String(i))) && (
                    <p className="notice">
                      Tệp chưa ghép sẽ không được tải lên. Kiểm tra lựa chọn bên dưới.
                    </p>
                  )}
                  {preview.map((row, i) => (
                    <article key={row.orderNo} className="ad-summary">
                      <strong>
                        {row.orderNo}. {row.title}
                      </strong>
                      <p className="muted">
                        {[row.grammar && 'Ngữ pháp', row.reading && 'Bài đọc']
                          .filter(Boolean)
                          .join(' · ') || 'Chỉ có giới thiệu'}
                      </p>
                      <details>
                        <summary>Xem giới thiệu</summary>
                        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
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
                </section>
              )}
            </fieldset>
            <FormError error={error} />
            {uncertain && !outcome && (
              <p className="notice">
                Chưa xác định được kết quả import. Kiểm tra danh sách đích trước khi gửi lại nếu kết
                nối bị ngắt.
              </p>
            )}
            <button className="button" disabled={busy || !file || !target} type="submit">
              {busy
                ? 'Đang xử lý…'
                : kind === 'vocabulary'
                  ? 'Import file'
                  : preview.length
                    ? 'Xác nhận import'
                    : 'Xem trước'}
            </button>
          </form>
        )}
      </section>
      <aside className="panel import-guide">
        <div className="ad-flex">
          <span className="ad-icon tone1">
            {kind === 'vocabulary' ? <FileSpreadsheet /> : <FileText />}
          </span>
          Chuẩn bị file
        </div>
        {kind === 'vocabulary' && (
          <dl className="ad-fields">
            {['word', 'meaning', 'example', 'phonetic'].map((name, i) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{['Từ tiếng Anh', 'Nghĩa tiếng Việt', 'Câu ví dụ', 'Phiên âm'][i]}</dd>
              </div>
            ))}
          </dl>
        )}
        {kind === 'lessons' && (
          <>
            <h3>Một Module, nhiều bài học</h3>
            <ol>
              <li>Dùng Heading 1 cho mỗi tên bài. Viết giới thiệu ngay bên dưới.</li>
              <li>Dùng Heading 2 cho Ngữ pháp và Bài đọc. Xóa cả mục nếu không cần.</li>
              <li>Hệ thống tự chọn số tiếp theo trong Module. Các bài được đánh số liên tiếp.</li>
              <li>
                Bấm Xem trước, ghép âm thanh nếu có rồi xác nhận. Thêm từ vựng và bài tập riêng.
              </li>
            </ol>
            <a className="button secondary" href={guideUrl} download="LessonTemplate-Guide.docx">
              <Download />
              Tải hướng dẫn chi tiết
            </a>
          </>
        )}
        <h2>{kind === 'vocabulary' ? 'Một dòng, một từ và nghĩa.' : 'Tối đa 100 bài mỗi file.'}</h2>
        <p>
          {kind === 'vocabulary'
            ? 'Dùng sheet VOCABULARY; các cột word, meaning, example, phonetic. word và meaning bắt buộc. Không dùng công thức hoặc ô gộp. Mẫu có 3 dòng ví dụ — xóa trước khi nhập dữ liệu của bạn; rê chuột vào tiêu đề cột để xem chú thích.'
            : 'Mẫu cũ dùng Title vẫn nhập một bài. Chỉ dùng văn bản, không nhúng bảng, ảnh, liên kết hoặc âm thanh.'}
        </p>
        <p>Một mục lỗi sẽ từ chối toàn file. Dữ liệu trùng không được bỏ qua hoặc ghi đè.</p>
        <p>
          {kind === 'vocabulary'
            ? 'Tối đa 1.000 dòng dữ liệu và 5 MiB.'
            : 'Bài mới ở trạng thái bản nháp; cấu hình Exercise trước khi xuất bản. Tối đa 5 MiB.'}
        </p>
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
      className="panel import-outcome"
      aria-label="Kết quả import"
      role="status"
      initial={{ opacity: 0.92, y: -6, scale: 0.992 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18, ease: EASE_OUT_QUINT }}
    >
      <h2>
        {!consistent
          ? 'Kết quả cần kiểm tra lại'
          : rejected
            ? 'File đã bị từ chối'
            : 'Import thành công'}
      </h2>
      {!consistent && (
        <p className="notice">
          Phản hồi máy chủ chưa khớp quy tắc import. Kiểm tra dữ liệu đích trước khi gửi lại.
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
        <p>Chưa tạo bản ghi nào. Kiểm tra các mục bên dưới trước khi thử lại.</p>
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
                <th scope="col">Vấn đề</th>
                <th scope="col">Nội dung</th>
              </tr>
            </thead>
            <tbody>
              {outcome.errors.map((e, i) => (
                <tr key={i}>
                  <td>{e.row ? `Dòng ${e.row}` : e.paragraph ? `Đoạn ${e.paragraph}` : 'File'}</td>
                  <td>
                    {(
                      {
                        title: 'Tên bài',
                        content: 'Nội dung',
                        word: 'Từ vựng',
                        meaning: 'Nghĩa',
                        file: 'Tệp',
                        GRAMMAR: 'Ngữ pháp',
                        READING: 'Bài đọc',
                      } as Record<string, string>
                    )[e.field] ?? e.field}
                  </td>
                  <td>
                    {e.code === 'IMPORT_DUPLICATE'
                      ? 'Trùng dữ liệu'
                      : e.code === 'REQUIRED'
                        ? 'Thiếu thông tin'
                        : 'Cần kiểm tra'}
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
