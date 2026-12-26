import type { ReactNode } from 'react';
import { AlertCircle, RefreshCw, ShieldAlert, WifiOff } from 'lucide-react';
import { ApiFailure } from '../api/client';
import { EmptyIllustration, LinguaTrackLogo } from './Illustrations';
import { failureText, fieldIssueText } from './messages';
import { Breadcrumb } from './Primitives';
import type { BreadcrumbItem } from './Primitives';

export function Loading({ text = 'Đang tải nội dung…' }: { text?: string }) {
  return (
    <div className="state loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const status = error instanceof ApiFailure ? error.status : 0;
  const title =
    status === 403
      ? 'Bạn chưa có quyền truy cập.'
      : status === 404
        ? 'Nội dung không còn khả dụng.'
        : status === 503
          ? 'Dịch vụ đang tạm gián đoạn.'
          : 'Chưa thực hiện được yêu cầu.';
  const Icon =
    status === 403 ? ShieldAlert : status === 503 || status === 0 ? WifiOff : AlertCircle;
  const message = failureText(error);
  return (
    <div className="state error-state" role="alert">
      <div className="state-icon error" aria-hidden="true">
        <Icon size={22} />
      </div>
      <div className="stack state-copy">
        <h2>{title}</h2>
        <p>{message}</p>
      </div>
      {retry && (
        <button type="button" className="button secondary" onClick={retry}>
          <RefreshCw size={16} aria-hidden="true" />
          Thử lại
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="state empty-state">
      <EmptyIllustration />
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  const issues =
    error instanceof ApiFailure
      ? [...new Set(error.fields.map(fieldIssueText).filter(Boolean))]
      : [];
  return (
    <div className="form-error" role="alert">
      <div className="form-error-row">
        <AlertCircle size={18} aria-hidden="true" className="form-error-icon" />
        <div className="stack form-error-body">
          <p>{failureText(error)}</p>
          {issues.length > 0 && (
            <ul>
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function BrandMark({
  subtitle,
  collapsed = false,
}: {
  subtitle?: string;
  collapsed?: boolean;
}) {
  return (
    <>
      <span className="brand-mark-wrap" aria-hidden="true">
        <LinguaTrackLogo size={36} />
      </span>
      {!collapsed && (
        <span className="brand-copy">
          LinguaTrack
          {subtitle && <small>{subtitle}</small>}
        </span>
      )}
    </>
  );
}

export function PageHeading({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb?: BreadcrumbItem[];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className={`page-heading ${actions ? 'has-actions' : ''}`}>
      <div className="page-heading-main">
        {breadcrumb && <Breadcrumb items={breadcrumb} />}
        <h1>{title}</h1>
        {children && <p className="muted">{children}</p>}
      </div>
      {actions && <div className="page-heading-actions">{actions}</div>}
    </header>
  );
}
