import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useMatch, useNavigate } from 'react-router-dom';
import { Clock, FileClock, ListChecks, Play } from 'lucide-react';
import type { Schema } from '../../shared/api/client';
import { api } from '../../shared/api/platform';
import { useResource } from '../../shared/hooks/useResource';
import { assessmentTitle } from '../../shared/ui/learningTitles';
import { formatTime, remainingSeconds } from './answerQueue';

type PendingTest = {
  attempt: Schema<'Attempt'>;
  receivedAt: number;
};

type OpenAttempts = {
  data?: Schema<'Attempt'>[];
  receivedAt: number;
  error?: unknown;
};

const OpenAttemptsContext = createContext<(OpenAttempts & { retry: () => void }) | null>(null);

export function useOpenAttempts() {
  const resource = useContext(OpenAttemptsContext);
  if (!resource) throw new Error('OpenAttemptsProvider missing');
  const { data, receivedAt, error, retry } = resource;
  const [now, setNow] = useState(() => performance.now());
  const elapsed = Math.max(0, now - receivedAt);
  const attempts = data
    ?.map((attempt) => ({
      attempt,
      seconds: remainingSeconds(attempt.deadlineAt, attempt.serverNow, elapsed),
    }))
    .filter(({ seconds }) => seconds === null || seconds > 0);
  const ticking = attempts?.some(({ seconds }) => seconds !== null);

  useEffect(() => {
    if (!ticking) return;
    const timer = window.setInterval(() => setNow(performance.now()), 1000);
    return () => window.clearInterval(timer);
  }, [ticking]);

  return { data: attempts, error, retry, loading: !data && !error };
}

export function OpenAttemptsProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [entryKey, setEntryKey] = useState<string | null>(location.key);
  const activeId = useMatch('/attempts/:attemptId')?.params.attemptId;
  const assessmentPath = useMatch('/assessments/*')?.pathname;
  // A restored attempt URL is an entry point. Starting or resuming in-app is not.
  const alreadyTakingTest = !!activeId && location.key !== entryKey;
  const skipped = useRef<string | null>(null);
  const [pending, setPending] = useState<PendingTest | null>(null);
  const [resource, setResource] = useState<OpenAttempts>({ receivedAt: 0 });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (alreadyTakingTest) return;
    let controller: AbortController | undefined;
    async function check() {
      if (document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        // The server returns the newest attempts first and finalizes expired tests.
        const attempts = (await api.openAttempts(signal)).filter(
          (item) => item.status === 'IN_PROGRESS' && !item.result,
        );
        if (signal.aborted) return;
        const receivedAt = performance.now();
        setResource({ data: attempts, receivedAt });
        const attempt = attempts.find(
          (item) =>
            (!activeId || item.attemptId === activeId) &&
            item.deadlineAt &&
            Date.parse(item.deadlineAt) > Date.parse(item.serverNow),
        );
        setPending(
          attempt && attempt.attemptId !== skipped.current ? { attempt, receivedAt } : null,
        );
      } catch (error) {
        if (!signal.aborted) setResource({ receivedAt: 0, error });
      }
    }
    void check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      controller?.abort();
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, [activeId, alreadyTakingTest, assessmentPath, version]);

  return (
    <OpenAttemptsContext value={{ ...resource, retry: () => setVersion((v) => v + 1) }}>
      {children}
      {pending && !alreadyTakingTest && (!activeId || activeId === pending.attempt.attemptId) && (
        <ResumeDialog
          key={pending.attempt.attemptId}
          pending={pending}
          onSkip={() => {
            skipped.current = pending.attempt.attemptId;
            setPending(null);
            if (activeId)
              navigate(`/assessments/${pending.attempt.assessmentId}`, { replace: true });
          }}
          onResume={() => {
            setPending(null);
            setEntryKey(null);
            if (!activeId) navigate(`/attempts/${pending.attempt.attemptId}`);
          }}
        />
      )}
    </OpenAttemptsContext>
  );
}

function ResumeDialog({
  pending: { attempt, receivedAt },
  onSkip,
  onResume,
}: {
  pending: PendingTest;
  onSkip: () => void;
  onResume: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const assessment = useResource(
    useCallback((signal) => api.assessment(attempt.assessmentId, signal), [attempt.assessmentId]),
  );
  const [now, setNow] = useState(() => performance.now());
  const seconds = remainingSeconds(
    attempt.deadlineAt,
    attempt.serverNow,
    Math.max(0, now - receivedAt),
  );
  const open = !!seconds;

  useEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    element.showModal();
    const timer = window.setInterval(() => setNow(performance.now()), 1000);
    return () => {
      window.clearInterval(timer);
      element.close();
    };
  }, [open]);

  if (!seconds) return null;
  return (
    <dialog
      ref={dialog}
      className="resume-test"
      closedby="none"
      aria-labelledby="resume-title"
      aria-describedby="resume-name resume-note"
      onCancel={(event) => event.preventDefault()}
    >
      <span className="resume-test-icon" aria-hidden="true">
        <FileClock size={28} />
      </span>
      <h2 id="resume-title">Bạn có bài kiểm tra đang làm dở</h2>
      <p id="resume-name" className="muted">
        {assessment.data
          ? assessmentTitle(assessment.data.title)
          : `Bắt đầu lúc ${new Date(attempt.startedAt).toLocaleString('vi-VN')}`}
      </p>
      <div className="resume-test-stats">
        <div>
          <span>
            <ListChecks size={16} aria-hidden="true" /> Đã trả lời
          </span>
          <strong>
            {attempt.answers.length} / {attempt.questions.length} câu
          </strong>
        </div>
        <div>
          <span>
            <Clock size={15} aria-hidden="true" /> Còn lại
          </span>
          <strong role="timer">{formatTime(seconds)}</strong>
        </div>
      </div>
      <p id="resume-note" className="muted">
        Nếu bỏ qua, đồng hồ vẫn tiếp tục đếm ngược.
      </p>
      <div className="resume-test-actions">
        <button type="button" className="button" onClick={onResume}>
          <Play size={16} aria-hidden="true" /> Tiếp tục làm bài
        </button>
        <button type="button" className="button secondary" onClick={onSkip}>
          Bỏ qua
        </button>
      </div>
    </dialog>
  );
}
