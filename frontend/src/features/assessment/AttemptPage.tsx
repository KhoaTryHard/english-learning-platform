import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CloudCheck,
  CloudOff,
  Loader2,
  Send,
} from 'lucide-react';
import { UserFacingError } from '../../shared/ui/messages';
import type { Schema } from '../../shared/api/client';
import { useCourseEnrollment } from '../learning-setup/LearningProvider';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { BrandMark, ErrorState, FormError, Loading } from '../../shared/ui/States';
import { Badge, ConfirmDialog } from '../../shared/ui/Primitives';
import { EASE_OUT_QUINT, MotionProgress, SPRING_PILL } from '../../shared/ui/Motion';
import { AnswerQueue, formatTime, remainingSeconds } from './answerQueue';
import { QuestionPrompt } from './QuestionPrompt';

export function AttemptPage() {
  const { attemptId = '' } = useParams();
  const resource = useResource(
    useCallback((signal: AbortSignal) => api.attempt(attemptId, signal), [attemptId]),
  );
  useCourseEnrollment(resource.data?.courseId);
  if (resource.loading) return <Loading text="Đang mở lại bài làm…" />;
  if (resource.error) return <ErrorState error={resource.error} retry={resource.retry} />;
  return <AttemptEditor key={attemptId} initial={resource.data!} />;
}

export function AttemptEditor({ initial }: { initial: Schema<'Attempt'> }) {
  const [attempt, setAttempt] = useState(initial);
  const [answers, setAnswers] = useState(initial.answers);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [pending, setPending] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<unknown>();
  const [submitError, setSubmitError] = useState<UserFacingError>();
  const [syncError, setSyncError] = useState<unknown>();
  const [clock, setClock] = useState(() => {
    const now = performance.now();
    return { tick: now, receivedAt: now };
  });
  const submitLock = useRef(false);
  const timeoutHandled = useRef(false);
  const questionCard = useRef<HTMLElement>(null);
  const focusQuestion = useRef(false);
  const [queue] = useState(
    () => new AnswerQueue((snapshot) => api.answers(initial.attemptId, snapshot)),
  );
  const navigate = useNavigate();

  const seconds = remainingSeconds(
    attempt.deadlineAt,
    attempt.serverNow,
    clock.tick - clock.receivedAt,
  );
  const expired = seconds === 0;
  const terminal = attempt.status !== 'IN_PROGRESS';

  function showQuestion() {
    questionCard.current?.focus({ preventScroll: true });
    questionCard.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
  }

  useEffect(() => {
    if (!focusQuestion.current) return;
    focusQuestion.current = false;
    showQuestion();
  }, [index]);

  function goToQuestion(next: number) {
    if (next === index) {
      showQuestion();
      return;
    }
    setDirection(next > index ? 1 : -1);
    focusQuestion.current = true;
    setIndex(next);
  }

  const accept = useCallback(
    (next: Schema<'Attempt'>) => {
      const now = performance.now();
      setClock({ tick: now, receivedAt: now });
      setAttempt(next);
      if (next.result) navigate(`/results/${next.result.resultId}`, { replace: true });
    },
    [navigate],
  );

  const synchronize = useCallback(async () => {
    try {
      await queue.flush();
    } catch {
      /* Server deadline still needs reconciliation after a failed save. */
    }
    try {
      accept(await api.attempt(initial.attemptId));
      setSyncError(undefined);
      setSubmitError(undefined);
    } catch (e) {
      setSyncError(e);
    }
  }, [queue, initial.attemptId, accept]);

  useEffect(() => {
    if (initial.result) navigate(`/results/${initial.result.resultId}`, { replace: true });
  }, [initial.result, navigate]);

  useEffect(() => {
    if (attempt.deadlineAt === null || terminal) return;
    const timer = window.setInterval(
      () => setClock((previous) => ({ ...previous, tick: performance.now() })),
      250,
    );
    return () => window.clearInterval(timer);
  }, [attempt.deadlineAt, terminal]);

  useEffect(() => {
    if (!expired || terminal || timeoutHandled.current) return;
    timeoutHandled.current = true;
    void synchronize();
  }, [expired, terminal, synchronize]);

  useEffect(() => {
    if (!expired) timeoutHandled.current = false;
  }, [expired]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void synchronize();
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [synchronize]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending || error) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending, error]);

  async function persist(next: Schema<'Answer'>[]) {
    setPending((n) => n + 1);
    try {
      const response = await queue.enqueue(next);
      accept(response);
      setError(undefined);
    } catch (e) {
      setError(e);
    } finally {
      setPending((n) => n - 1);
    }
  }

  function choose(answer: Schema<'Answer'>) {
    if (submitting || expired || terminal) return;
    const next = [...answers.filter((a) => a.questionId !== answer.questionId), answer];
    setAnswers(next);
    void persist(next);
  }

  async function submit() {
    if (submitLock.current || terminal) return;
    submitLock.current = true;
    setSubmitting(true);
    setConfirmOpen(false);
    try {
      const saved = await queue.enqueue(answers);
      setError(undefined);
      accept(saved);
      if (!saved.result) {
        let result;
        try {
          result = await api.submit(initial.attemptId);
        } catch {
          setSubmitError(
            new UserFacingError(
              'Đã lưu đáp án nhưng chưa xác nhận được kết quả nộp bài. Chọn “Cập nhật bài làm” để kiểm tra trước khi nộp lại.',
            ),
          );
          return;
        }
        navigate(`/results/${result.resultId}`, { replace: true });
      }
    } catch (e) {
      setError(e);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const question = attempt.questions[index];
  const answer = answers.find((a) => a.questionId === question?.questionId);

  if (!question)
    return (
      <ErrorState
        error={new UserFacingError('Lượt làm không có câu hỏi hợp lệ.')}
        retry={() => void synchronize()}
      />
    );

  const unansweredIndices = attempt.questions
    .map((q, i) => (answers.some((a) => a.questionId === q.questionId) ? -1 : i))
    .filter((i) => i >= 0);

  return (
    <div className="focus-page attempt-page">
      <header className="focus-header attempt-header">
        <Link to="/" className="brand">
          <BrandMark />
        </Link>

        <div className="attempt-header-progress">
          <div className="between">
            <strong>{attempt.deadlineAt === null ? 'Bài tập cuối bài' : 'Quiz / Test'}</strong>
            <span className="muted">
              {answers.length}/{attempt.questions.length} câu đã trả lời
            </span>
          </div>
          <MotionProgress
            value={answers.length}
            max={attempt.questions.length}
            ariaLabel="Tiến độ trả lời câu hỏi"
          />
        </div>

        {seconds !== null ? (
          <span
            className={`badge timer ${seconds < 60 ? 'urgent' : ''}`}
            role="timer"
            aria-label="Thời gian còn lại"
          >
            <Clock size={14} aria-hidden="true" />
            Còn lại {formatTime(seconds)}
          </span>
        ) : (
          <Badge tone="accent">Không giới hạn thời gian</Badge>
        )}
      </header>

      <main className={`assessment-focus ${attempt.deadlineAt === null ? 'exercise-layout' : ''}`}>
        <aside className="panel question-navigation">
          <div className="between">
            <h2>Câu hỏi</h2>
            {unansweredIndices.length > 0 && (
              <Badge tone="neutral">Còn {unansweredIndices.length} câu</Badge>
            )}
          </div>

          <LayoutGroup id="attempt-grid">
            <nav aria-label="Chọn câu hỏi" className="question-grid">
              {attempt.questions.map((q, i) => {
                const isAnswered = answers.some((a) => a.questionId === q.questionId);
                return (
                  <button
                    type="button"
                    className={[i === index && 'current', isAnswered && 'answered']
                      .filter(Boolean)
                      .join(' ')}
                    key={q.questionId}
                    aria-current={i === index ? 'step' : undefined}
                    aria-label={`Câu ${i + 1} · ${isAnswered ? 'đã chọn đáp án' : 'chưa chọn đáp án'}`}
                    onClick={() => goToQuestion(i)}
                  >
                    {i === index && (
                      <motion.span
                        layoutId="attempt-question-ring"
                        className="question-current-ring"
                        aria-hidden="true"
                        transition={SPRING_PILL}
                      />
                    )}
                    <span>{i + 1}</span>
                  </button>
                );
              })}
            </nav>
          </LayoutGroup>

          <div className="question-legend" aria-hidden="true">
            <span>
              <i className="legend-dot current" /> Đang chọn
            </span>
            <span>
              <i className="legend-dot answered" /> Đã trả lời
            </span>
            <span>
              <i className="legend-dot pending" /> Chưa trả lời
            </span>
          </div>

          {!!(answers.length || pending || error) && (
            <p
              role="status"
              className={`save-status ${pending ? 'saving' : error ? 'failed' : 'synced'}`}
            >
              {pending ? (
                <>
                  <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                  Đang lưu đáp án…
                </>
              ) : error ? (
                <>
                  <CloudOff size={14} aria-hidden="true" />
                  Đáp án mới chưa lưu.
                </>
              ) : (
                <>
                  <CloudCheck size={14} aria-hidden="true" />
                  Đáp án đã được lưu.
                </>
              )}
            </p>
          )}

          <Link className="text-button" to={`/assessments/${attempt.assessmentId}`}>
            <ArrowLeft size={14} aria-hidden="true" />
            Về thông tin bài
          </Link>
        </aside>

        <div className="question-workspace stack">
          <motion.section
            key={question.questionId}
            ref={questionCard}
            tabIndex={-1}
            aria-labelledby="attempt-question"
            className="panel question-card stack"
            initial={{ opacity: 0.94, x: direction * 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT_QUINT }}
          >
            <div className="between">
              <Badge tone="primary">
                CÂU {index + 1} / {attempt.questions.length}
              </Badge>
              <span className="muted question-type-hint">
                {question.questionType === 'SINGLE_CHOICE'
                  ? 'Chọn một đáp án.'
                  : 'Chọn Đúng hoặc Sai.'}
              </span>
            </div>

            <QuestionPrompt content={question.content} />

            <fieldset
              className="answer-options"
              disabled={submitting || expired || terminal || !!submitError}
            >
              <legend className="sr-only">Đáp án câu {index + 1}</legend>
              {question.questionType === 'SINGLE_CHOICE'
                ? question.options.map((option, i) => {
                    const selected =
                      answer?.questionType === 'SINGLE_CHOICE' &&
                      answer.optionId === option.optionId;
                    return (
                      <motion.label
                        className={`answer-option ${selected ? 'selected' : ''}`}
                        key={option.optionId}
                        whileTap={{ scale: 0.992 }}
                      >
                        <input
                          type="radio"
                          name={question.questionId}
                          value={option.optionId}
                          checked={selected}
                          onChange={() =>
                            choose({
                              questionId: question.questionId,
                              questionType: 'SINGLE_CHOICE',
                              optionId: option.optionId,
                            })
                          }
                        />
                        <span className="answer-letter" aria-hidden="true">
                          {selected ? <Check size={15} /> : String.fromCharCode(65 + i)}
                        </span>
                        <span className="answer-text">{option.text}</span>
                      </motion.label>
                    );
                  })
                : [true, false].map((value) => {
                    const selected =
                      answer?.questionType === 'TRUE_FALSE' && answer.value === value;
                    return (
                      <motion.label
                        className={`answer-option ${selected ? 'selected' : ''}`}
                        key={String(value)}
                        whileTap={{ scale: 0.992 }}
                      >
                        <input
                          type="radio"
                          name={question.questionId}
                          value={String(value)}
                          checked={selected}
                          onChange={() =>
                            choose({
                              questionId: question.questionId,
                              questionType: 'TRUE_FALSE',
                              value,
                            })
                          }
                        />
                        <span className="answer-letter" aria-hidden="true">
                          {selected ? <Check size={15} /> : value ? 'Đ' : 'S'}
                        </span>
                        <span className="answer-text">{value ? 'Đúng' : 'Sai'}</span>
                      </motion.label>
                    );
                  })}
            </fieldset>
          </motion.section>

          <FormError error={error || syncError || submitError} />

          {!!(error || syncError || submitError) && (
            <div className="inline-actions">
              {!!error && (
                <button
                  type="button"
                  className="button secondary"
                  disabled={submitting || pending > 0 || expired}
                  onClick={() => void persist(answers)}
                >
                  Lưu lại đáp án
                </button>
              )}
              <button type="button" className="button secondary" onClick={() => void synchronize()}>
                Cập nhật bài làm
              </button>
            </div>
          )}

          <div className="attempt-action-bar">
            <div className="inline-actions">
              <button
                type="button"
                className="button secondary"
                disabled={index === 0}
                onClick={() => goToQuestion(index - 1)}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Câu trước
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={index === attempt.questions.length - 1}
                onClick={() => goToQuestion(index + 1)}
              >
                Câu tiếp theo
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              className="button"
              disabled={submitting || terminal || expired || !!submitError}
              onClick={() => setConfirmOpen(true)}
            >
              <Send size={15} aria-hidden="true" />
              {submitting ? 'Đang nộp bài…' : 'Nộp bài'}
            </button>
          </div>

          {attempt.deadlineAt !== null && (
            <p className="muted" role={expired ? 'status' : undefined}>
              {expired
                ? 'Hết giờ. Bài được chấm theo đáp án đã lưu.'
                : 'Khi hết giờ, chỉ các đáp án đã lưu được chấm.'}
            </p>
          )}
        </div>
      </main>

      <ConfirmDialog
        open={confirmOpen}
        title="Xác nhận nộp bài?"
        description="Bạn không thể sửa đáp án sau khi nộp."
        confirmLabel={submitting ? 'Đang nộp bài…' : 'Xác nhận nộp bài'}
        cancelLabel="Quay lại làm bài"
        busy={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void submit()}
      >
        {unansweredIndices.length > 0 ? (
          <div className="unanswered-warning" role="status">
            <div className="unanswered-warning-head">
              <AlertTriangle size={18} aria-hidden="true" />
              <strong>Còn {unansweredIndices.length} câu hỏi chưa trả lời</strong>
            </div>
            <p className="muted">Chọn số câu để quay lại.</p>
            <div className="unanswered-chips">
              {unansweredIndices.map((qIdx) => (
                <button
                  key={qIdx}
                  type="button"
                  className="unanswered-chip"
                  onClick={() => {
                    setConfirmOpen(false);
                    goToQuestion(qIdx);
                  }}
                >
                  Câu {qIdx + 1}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="all-answered-notice">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>Đã trả lời đủ {attempt.questions.length} câu hỏi.</span>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
