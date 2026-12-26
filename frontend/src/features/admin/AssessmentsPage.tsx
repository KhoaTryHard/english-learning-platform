import { useCallback, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Award,
  BookCheck,
  CheckCircle2,
  Clock,
  Filter,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { allPages, mutate, request, type Schema } from '../../shared/api/client';
import { useResource } from '../../shared/hooks/useResource';
import { Empty, ErrorState, FormError, Loading, PageHeading } from '../../shared/ui/States';
import { Badge, useToast } from '../../shared/ui/Primitives';
import { InlineReveal } from '../../shared/ui/Motion';

type Assessment = Schema<'Assessment'>;
type Detail = Schema<'AssessmentDetail'>;
type Question = Schema<'AdminQuestion'>;
const path = (id: string) => `/admin/assessments/${encodeURIComponent(id)}`;

function typeBadge(type: Assessment['type']) {
  if (type === 'EXERCISE') return { tone: 'accent' as const, icon: BookCheck };
  if (type === 'QUIZ') return { tone: 'secondary' as const, icon: Zap };
  return { tone: 'primary' as const, icon: Award };
}

export function AdminAssessmentsPage() {
  const [courseId, setCourseId] = useState('');
  const [type, setType] = useState('');
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string>();
  const [creating, setCreating] = useState(false);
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

  return (
    <>
      <PageHeading
        eyebrow="NGÂN HÀNG BÀI TẬP & ĐỀ THI"
        title="Bài luyện tập và kiểm tra"
        actions={
          <div className="admin-actions">
            <button className="button secondary" type="button" disabled={busy} onClick={list.retry}>
              <RefreshCw size={15} aria-hidden="true" />
              Làm mới
            </button>
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={() => {
                setCreating(true);
                setSelected(undefined);
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Tạo bài mới
            </button>
          </div>
        }
      >
        Quản lý Exercise, Quiz, Test và câu hỏi. Lượt làm cũ giữ nguyên nội dung tại thời điểm bắt
        đầu.
      </PageHeading>

      <form
        className="panel admin-toolbar assessment-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          const q = new URLSearchParams();
          if (courseId) q.set('courseId', courseId);
          if (type) q.set('type', type);
          setFilter(q.size ? `?${q}` : '');
          setSelected(undefined);
          setCreating(false);
        }}
      >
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
        <label>
          Loại bài
          <select disabled={busy} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Tất cả</option>
            {['EXERCISE', 'QUIZ', 'TEST'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <button className="button secondary" type="submit" disabled={busy}>
          <Filter size={15} aria-hidden="true" />
          Áp dụng
        </button>
      </form>

      {courses.error ? <ErrorState error={courses.error} retry={courses.retry} /> : null}

      {(creating || selected) && (
        <AssessmentEditor
          key={selected || 'new'}
          id={selected}
          onPending={setBusy}
          onClose={() => {
            setCreating(false);
            setSelected(undefined);
          }}
          onSaved={(id) => {
            setCreating(false);
            setSelected(id);
            list.retry();
          }}
        />
      )}

      {list.loading ? (
        <Loading />
      ) : list.error ? (
        <ErrorState error={list.error} retry={list.retry} />
      ) : !list.data?.length ? (
        <Empty title="Chưa có bài phù hợp." />
      ) : (
        <div
          className="panel admin-table-wrap"
          role="region"
          aria-labelledby="admin-assessment-list"
          tabIndex={0}
        >
          <table className="admin-table">
            <caption id="admin-assessment-list">
              Exercise / Quiz / Test · {list.data.length} bài
            </caption>
            <thead>
              <tr>
                <th scope="col">Tên bài</th>
                <th scope="col">Loại &amp; Quy mô</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((a) => {
                const meta = typeBadge(a.type);
                const Icon = meta.icon;
                return (
                  <tr key={a.assessmentId}>
                    <th scope="row">
                      <strong>{a.title}</strong>
                      <small className="admin-id">{a.assessmentId}</small>
                    </th>
                    <td>
                      <div className="admin-row-info">
                        <Badge tone={meta.tone}>
                          <Icon size={12} aria-hidden="true" />
                          {a.type}
                        </Badge>
                        <span>{a.questionCount} câu</span>
                        {a.timeLimitSeconds !== null && (
                          <span className="muted">
                            <Clock size={12} aria-hidden="true" />{' '}
                            {Math.ceil(a.timeLimitSeconds / 60)}p
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`admin-status ${a.ready ? 'published' : 'draft'}`}>
                        {a.ready ? 'Sẵn sàng' : 'Bản nháp'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="text-button admin-edit-btn"
                        disabled={busy}
                        onClick={() => {
                          setCreating(false);
                          setSelected(a.assessmentId);
                        }}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Xem / sửa {a.title}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function AssessmentEditor({
  id,
  onPending,
  onClose,
  onSaved,
}: {
  id?: string;
  onPending: (v: boolean) => void;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const resource = useResource(
    useCallback(
      (signal: AbortSignal) => (id ? request<Detail>(path(id), { signal }) : Promise.resolve(null)),
      [id],
    ),
  );
  if (resource.loading) return <Loading />;
  if (resource.error) return <ErrorState error={resource.error} retry={resource.retry} />;
  return (
    <AssessmentForm
      key={`${id}-${resource.data?.questions.length}`}
      initial={resource.data || undefined}
      onPending={onPending}
      onClose={onClose}
      onSaved={onSaved}
      reload={resource.retry}
    />
  );
}

function AssessmentForm({
  initial,
  onPending,
  onClose,
  onSaved,
  reload,
}: {
  initial?: Detail;
  onPending: (v: boolean) => void;
  onClose: () => void;
  onSaved: (id: string) => void;
  reload: () => void;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [type, setType] = useState<Assessment['type']>(initial?.type || 'EXERCISE');
  const [courseId, setCourseId] = useState(initial?.courseId || '');
  const [lessonId, setLessonId] = useState(initial?.lessonId || '');
  const [seconds, setSeconds] = useState(String(initial?.timeLimitSeconds || ''));
  const [ready, setReady] = useState(initial?.ready || false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState('');
  const [question, setQuestion] = useState<Question | 'new'>();
  const toast = useToast();

  const courses = useResource(
    useCallback(
      (signal: AbortSignal) =>
        initial
          ? Promise.resolve([] as Schema<'Course'>[])
          : allPages<Schema<'Course'>>('/admin/courses', signal),
      [initial],
    ),
  );
  const lessons = useResource(
    useCallback(
      (signal: AbortSignal) =>
        initial
          ? Promise.resolve([] as Schema<'Lesson'>[])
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
    setNotice('');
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
        throw new Error('Nhập tên bài và thời gian nguyên dương cho Quiz/Test.');
      if (!initial && (!courseId || (type === 'EXERCISE' && !lessonId)))
        throw new Error('Chọn khóa học và bài học cho Exercise.');
      const body: Schema<'AssessmentPatch'> | Schema<'AssessmentCreate'> = initial
        ? { ...configuration, ready }
        : { ...configuration, type, courseId, lessonId: lessonId || null };
      const result = await mutate<Assessment>(
        initial ? path(initial.assessmentId) : '/admin/assessments',
        initial ? 'PATCH' : 'POST',
        body,
      );
      setNotice('Đã lưu cấu hình bài làm.');
      toast.push('Đã lưu cấu hình bài đánh giá.', 'success');
      onSaved(result.assessmentId);
    } catch (e) {
      setError(e);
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
          <div>
            <h2>{initial ? 'Cấu hình bài và câu hỏi' : 'Tạo bài nháp'}</h2>
            <p className="muted">
              {initial
                ? 'Chỉnh sửa thông tin bài làm, trạng thái sẵn sàng và danh sách câu hỏi.'
                : 'Tạo bài mới ở trạng thái bản nháp, sau đó thêm câu hỏi trước khi bật sẵn sàng.'}
            </p>
          </div>
          <button type="button" className="text-button" disabled={busy} onClick={onClose}>
            <X size={16} aria-hidden="true" />
            Đóng chỉnh sửa
          </button>
        </div>

        <form className="stack" onSubmit={(e) => void save(e)}>
          <fieldset disabled={busy} className="stack">
            <div className="admin-form-grid">
              <label>
                Tên bài
                <input
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                Loại bài
                <select
                  disabled={!!initial}
                  value={type}
                  onChange={(e) => setType(e.target.value as Assessment['type'])}
                >
                  {['EXERCISE', 'QUIZ', 'TEST'].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              {!initial && (
                <>
                  <label>
                    Khóa học của bài
                    <select
                      required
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
                  </label>
                  <label>
                    Bài học liên kết
                    <select
                      required={type === 'EXERCISE'}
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
                    value={seconds}
                    onChange={(e) => setSeconds(e.target.value)}
                  />
                </label>
              )}
            </div>

            {initial ? null : (
              <>
                {courses.error ? <ErrorState error={courses.error} retry={courses.retry} /> : null}
                {lessons.error ? <ErrorState error={lessons.error} retry={lessons.retry} /> : null}
              </>
            )}

            {type === 'EXERCISE' && <p className="muted">Exercise không giới hạn thời gian.</p>}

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
                Thêm câu hỏi và đáp án trước khi bật bài làm.
              </p>
            )}
            <button className="button" type="submit">
              <Save size={16} aria-hidden="true" />
              {busy ? 'Đang lưu…' : 'Lưu cấu hình'}
            </button>
          </fieldset>
          <FormError error={error} />
          {notice && (
            <p className="notice success" role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{notice}</span>
            </p>
          )}
        </form>

        {initial && (
          <div className="question-manager stack">
            <hr />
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

            {!initial.questions.length ? (
              <p className="muted">
                Chưa có câu hỏi nào. Nhấn “Thêm câu hỏi” để bổ sung ngân hàng câu hỏi cho bài này.
              </p>
            ) : (
              <div className="admin-question-list stack">
                {initial.questions.map((q, idx) => (
                  <div className="admin-question-row between" key={q.questionId}>
                    <div className="admin-question-copy">
                      <span className="admin-question-num">{idx + 1}</span>
                      <div>
                        <p className="admin-question-stem">{q.content}</p>
                        <div className="inline-actions admin-question-meta">
                          <Badge tone="neutral">{q.points} điểm</Badge>
                          <Badge tone={q.questionType === 'SINGLE_CHOICE' ? 'primary' : 'accent'}>
                            {q.questionType}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="text-button admin-edit-btn"
                      disabled={busy}
                      onClick={() => setQuestion(q)}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      Sửa câu hỏi {q.content}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {question && (
              <QuestionForm
                key={question === 'new' ? 'new' : question.questionId}
                assessmentId={initial.assessmentId}
                initial={question === 'new' ? undefined : question}
                onPending={pending}
                onClose={() => setQuestion(undefined)}
                onSaved={() => {
                  setQuestion(undefined);
                  reload();
                  onSaved(initial.assessmentId);
                }}
              />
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

  async function save(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    setError(undefined);
    const base = { content: content.trim(), points: Number(points) };
    if (!base.content || !Number.isFinite(base.points) || base.points <= 0) {
      setError(new Error('Nội dung và điểm dương là bắt buộc.'));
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
      setError(new Error('Cần 2–6 lựa chọn khác nhau và chọn một đáp án đúng.'));
      return;
    }
    if (type === 'TRUE_FALSE' && answer === '') {
      setError(new Error('Chọn đáp án Đúng hoặc Sai.'));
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
      setError(e);
    } finally {
      lock.current = false;
      setBusy(false);
      onPending(false);
    }
  }

  return (
    <InlineReveal revealKey={initial?.questionId || 'new'}>
      <form className="panel question-editor-card stack" onSubmit={(e) => void save(e)}>
        <div className="between">
          <h3>{initial ? 'Sửa câu hỏi' : 'Câu hỏi mới'}</h3>
          <button type="button" className="text-button" onClick={onClose}>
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
                value={points}
                onChange={(e) => setPoints(e.target.value)}
              />
            </label>
          </div>

          <label>
            Nội dung câu hỏi
            <textarea
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
            />
          </label>

          {type === 'TRUE_FALSE' ? (
            <label>
              Đáp án đúng
              <select required value={answer} onChange={(e) => setAnswer(e.target.value)}>
                <option value="">Chọn đáp án</option>
                <option value="true">Đúng</option>
                <option value="false">Sai</option>
              </select>
            </label>
          ) : (
            <fieldset className="stack">
              <legend className="question-options-legend">Lựa chọn và đáp án đúng</legend>
              <div className="admin-options-grid stack">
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
                      <div className="between admin-option-footer">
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
                          className="text-button danger-link"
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
              </div>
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
            </fieldset>
          )}

          <div className="inline-actions">
            <button type="submit" className="button">
              <Save size={16} aria-hidden="true" />
              {busy ? 'Đang lưu…' : 'Lưu câu hỏi'}
            </button>
          </div>
        </fieldset>
        <FormError error={error} />
      </form>
    </InlineReveal>
  );
}
