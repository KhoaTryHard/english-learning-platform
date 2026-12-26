import type { ReactNode } from 'react';
import { AlertCircle, RefreshCw, ShieldAlert, WifiOff } from 'lucide-react';
import { ApiFailure } from '../api/client';
import { EmptyIllustration, LinguaTrackLogo } from './Illustrations';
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
  const detail = error instanceof ApiFailure ? error.message.trim() : '';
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
  const fallbackMessage =
    status === 403
      ? 'Bạn hãy đăng nhập bằng tài khoản có quyền phù hợp rồi thử lại.'
      : status === 404
        ? 'Nội dung này có thể đã được ẩn hoặc không còn tồn tại.'
        : status === 503
          ? 'Kết nối đang gặp vấn đề. Bạn hãy thử lại sau ít phút.'
          : status === 0
            ? 'Không thể kết nối. Bạn hãy kiểm tra mạng rồi thử lại.'
            : 'Bạn hãy thử lại sau ít phút.';
  const message = detail || fallbackMessage;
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
  return (
    <div className="form-error" role="alert">
      <div className="form-error-row">
        <AlertCircle size={18} aria-hidden="true" className="form-error-icon" />
        <div className="stack form-error-body">
          <p>
            {error instanceof Error && error.message.trim()
              ? error.message
              : error instanceof ApiFailure
                ? friendlyFailureMessage(error)
                : 'Bạn hãy thử lại.'}
          </p>
          {error instanceof ApiFailure && error.fields.length > 0 && (
            <ul>
              {error.fields.map((f, i) => (
                <li key={i}>
                  {f.field}: {f.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function friendlyFailureMessage(error: ApiFailure) {
  if (error.status === 401) return 'Phiên đăng nhập đã hết. Bạn hãy đăng nhập lại.';
  if (error.status === 403) return 'Bạn chưa có quyền thực hiện thao tác này.';
  if (error.status === 404) return 'Nội dung không còn khả dụng.';
  if (error.status === 409)
    return 'Lựa chọn hiện tại chưa phù hợp. Bạn hãy kiểm tra lại rồi thử lại.';
  if (error.status === 503 || error.status === 0)
    return 'Kết nối đang gặp vấn đề. Bạn hãy thử lại sau.';
  return 'Bạn hãy kiểm tra lại thông tin rồi thử lại.';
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
  eyebrow,
  title,
  breadcrumb,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  breadcrumb?: BreadcrumbItem[];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className={`page-heading ${actions ? 'has-actions' : ''}`}>
      <div className="page-heading-main">
        {breadcrumb && <Breadcrumb items={breadcrumb} />}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {children && <p className="muted">{children}</p>}
      </div>
      {actions && <div className="page-heading-actions">{actions}</div>}
    </header>
  );
}
