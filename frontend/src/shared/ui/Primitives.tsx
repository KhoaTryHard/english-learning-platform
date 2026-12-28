import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { EASE_OUT_QUINT } from './Motion';

/* ==================== Avatar ==================== */
export function Avatar({
  name,
  size = 'md',
  tone = 'primary',
}: {
  name?: string | null;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'primary' | 'secondary' | 'accent' | 'neutral';
}) {
  const initial = (name?.trim() || 'L').slice(0, 1).toUpperCase();
  return (
    <span className={`ui-avatar ui-avatar-${size} ui-avatar-${tone}`} aria-hidden="true">
      {initial}
    </span>
  );
}

/* ==================== Badge ==================== */
export type BadgeTone =
  'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'error' | 'neutral';

export function Badge({
  tone = 'primary',
  children,
  className = '',
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return <span className={`badge badge-${tone} ${className}`.trim()}>{children}</span>;
}

/* ==================== Breadcrumb ==================== */
export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  if (!items.length) return null;
  return (
    <nav className="ui-breadcrumb" aria-label="Đường dẫn trang">
      <ol>
        {items.map((item, idx) => {
          const last = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`}>
              {idx > 0 && (
                <ChevronRight size={14} aria-hidden="true" className="ui-breadcrumb-sep" />
              )}
              {item.to && !last ? (
                <Link to={item.to}>{item.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ==================== Skeleton ==================== */
export function Skeleton({
  width = '100%',
  height = 16,
  radius = 8,
  className = '',
}: {
  width?: string | number;
  height?: string | number;
  radius?: string | number;
  className?: string;
}) {
  return (
    <span
      className={`ui-skeleton ${className}`.trim()}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div className="panel ui-skeleton-card stack" aria-hidden="true">
      <Skeleton width="35%" height={20} />
      <Skeleton width="70%" height={26} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '60%' : '100%'} height={14} />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="panel ui-skeleton-table stack" aria-hidden="true">
      <Skeleton width="28%" height={20} />
      {Array.from({ length: rows }, (_, i) => (
        <div className="ui-skeleton-row" key={i}>
          <Skeleton width="32%" height={16} />
          <Skeleton width="28%" height={16} />
          <Skeleton width="16%" height={24} radius={999} />
          <Skeleton width="12%" height={16} />
        </div>
      ))}
    </div>
  );
}

/* ==================== Modal & ConfirmDialog ==================== */
export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  maxWidth = 520,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  maxWidth?: number;
}) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => {
      const target =
        dialogRef.current?.querySelector<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
        ) || dialogRef.current;
      target?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      previousFocus.current?.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="ui-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_OUT_QUINT }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            className="ui-modal"
            style={{ maxWidth }}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: EASE_OUT_QUINT }}
          >
            <div className="ui-modal-header">
              <div>
                <h2 id={titleId}>{title}</h2>
                {description && (
                  <p id={descId} className="muted">
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Đóng hộp thoại"
                onClick={onClose}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {children && <div className="ui-modal-body">{children}</div>}
            {footer && <div className="ui-modal-footer">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  tone = 'primary',
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={() => {
        if (!busy) onCancel();
      }}
      footer={
        <>
          <button type="button" className="button secondary" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`button ${tone === 'danger' ? 'danger' : ''}`}
            disabled={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      {children}
    </Modal>
  );
}

/* ==================== Dropdown ==================== */
export function Dropdown({
  trigger,
  children,
  align = 'right',
  label,
}: {
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="ui-dropdown">
      <button
        ref={triggerRef}
        type="button"
        className="ui-dropdown-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            className={`ui-dropdown-menu ui-dropdown-${align}`}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: EASE_OUT_QUINT }}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ==================== Tooltip ==================== */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="ui-tooltip-wrap" data-tooltip={text}>
      {children}
    </span>
  );
}

/* ==================== Toast ==================== */
type ToastTone = 'success' | 'error' | 'warning' | 'info';
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  clear: () => void;
  push: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({
  push: () => {},
  clear: () => {},
});

const durations = { success: 4000, info: 5000, warning: 8000, error: 0 };
const icons = { success: CheckCircle2, info: Info, warning: AlertTriangle, error: XCircle };

export function Toast({
  message,
  tone,
  onClose,
}: {
  message: string;
  tone: ToastTone;
  onClose: () => void;
}) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const remaining = useRef(durations[tone]);
  const paused = hover || focus;
  useEffect(() => {
    if (paused || tone === 'error') return;
    const start = performance.now();
    const timer = window.setTimeout(onClose, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - start));
    };
  }, [paused, tone, onClose]);
  const Icon = icons[tone];
  return (
    <motion.div
      className={'ui-toast ui-toast-' + tone}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
    >
      <Icon size={19} aria-hidden="true" />
      <span role={tone === 'error' ? 'alert' : 'status'}>{message}</span>
      <button type="button" className="icon-button" aria-label="Đóng thông báo" onClick={onClose}>
        <X size={16} aria-hidden="true" />
      </button>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const clear = useCallback(() => setItems([]), []);
  const push = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = nextId.current++;
    setItems((prev) => [
      ...prev.filter((item) => item.message !== message || item.tone !== tone).slice(-2),
      { id, message, tone },
    ]);
  }, []);
  return (
    <ToastContext value={{ push, clear }}>
      {children}
      <div className="ui-toast-region">
        {items.map((item) => (
          <Toast
            key={item.id}
            message={item.message}
            tone={item.tone}
            onClose={() => setItems((prev) => prev.filter((t) => t.id !== item.id))}
          />
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/* ==================== Pagination ==================== */
export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  const start = page * pageSize + 1;
  const end = Math.min(totalItems, (page + 1) * pageSize);
  return (
    <nav className="ui-pagination" aria-label="Phân trang">
      <span className="muted">
        Hiển thị {start}–{end} / {totalItems} mục
      </span>
      <div className="ui-pagination-controls">
        <button
          type="button"
          className="button secondary sm"
          disabled={page <= 0}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Trang trước
        </button>
        <span className="ui-pagination-page">
          Trang {page + 1} / {totalPages}
        </span>
        <button
          type="button"
          className="button secondary sm"
          disabled={page >= totalPages - 1}
          onClick={() => onChange(page + 1)}
        >
          Trang sau
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

/* ==================== Accessible SVG Charts ==================== */
export interface BarDatum {
  label: string;
  value: number | null;
  secondary?: string;
  tone?: 'primary' | 'secondary' | 'accent';
}

export function HorizontalBarChart({
  title,
  items,
  maxValue = 100,
  unit = '%',
}: {
  title: string;
  items: BarDatum[];
  maxValue?: number;
  unit?: string;
}) {
  const safeMax = Math.max(
    maxValue,
    ...items.map((item) => (item.value === null ? 0 : item.value)),
    1,
  );
  return (
    <div className="ui-chart-card panel stack" role="region" aria-label={title}>
      <div className="between">
        <h3>{title}</h3>
      </div>
      <div className="ui-bar-chart">
        {items.map((item, idx) => {
          const width =
            item.value === null ? 0 : Math.min(100, Math.max(0, (item.value / safeMax) * 100));
          return (
            <div className="ui-bar-row" key={`${item.label}-${idx}`}>
              <div className="ui-bar-head">
                <span className="ui-bar-label">{item.label}</span>
                <span className="ui-bar-value">
                  {item.value === null ? 'Chưa đủ dữ liệu' : `${item.value}${unit}`}
                  {item.secondary ? ` · ${item.secondary}` : ''}
                </span>
              </div>
              <div className="ui-bar-track" aria-hidden="true">
                {item.value !== null && (
                  <motion.div
                    className={`ui-bar-fill ui-bar-${item.tone || 'primary'}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: width / 100 }}
                    transition={{ duration: 0.45, delay: idx * 0.04, ease: EASE_OUT_QUINT }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface TrendPoint {
  label: string;
  value: number;
  detail: string;
}

export function ScoreTrendChart({ title, points }: { title: string; points: TrendPoint[] }) {
  const gradId = useId();
  if (points.length < 2) return null;
  const w = 520;
  const h = 160;
  const padX = 28;
  const padY = 20;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const coords = points.map((p, idx) => ({
    x: padX + (innerW * idx) / Math.max(points.length - 1, 1),
    y: padY + innerH - (Math.min(100, Math.max(0, p.value)) / 100) * innerH,
    ...p,
  }));
  const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath = `${linePath} L ${coords.at(-1)!.x} ${padY + innerH} L ${coords[0].x} ${padY + innerH} Z`;
  return (
    <div className="ui-chart-card panel stack" role="region" aria-label={title}>
      <div className="between">
        <h3>{title}</h3>
        <span className="muted">Tỷ lệ điểm (%) theo các lượt gần nhất</span>
      </div>
      <div className="ui-trend-wrap">
        <svg viewBox={`0 0 ${w} ${h}`} className="ui-trend-svg" role="img" aria-label={title}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          {[0, 50, 100].map((tick) => {
            const y = padY + innerH - (tick / 100) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  y1={y}
                  x2={w - padX}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
                <text
                  x={4}
                  y={y + 4}
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="Be Vietnam Pro, sans-serif"
                >
                  {tick}%
                </text>
              </g>
            );
          })}
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path
            d={linePath}
            fill="none"
            stroke="#4F46E5"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {coords.map((pt, i) => (
            <g key={i}>
              <circle cx={pt.x} cy={pt.y} r="4.5" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2.5">
                <title>{`${pt.label}: ${pt.detail}`}</title>
              </circle>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
