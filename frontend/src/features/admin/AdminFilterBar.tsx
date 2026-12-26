import type { ReactNode } from 'react';
import { X } from 'lucide-react';

type Props = {
  layout: 'courses' | 'pair' | 'extended' | 'statistics';
  children: ReactNode;
  onApply: () => void;
  onClear?: () => void;
  busy?: boolean;
};

export function AdminFilterBar({ layout, children, onApply, onClear, busy }: Props) {
  return (
    <form
      className="panel admin-toolbar-card"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onApply();
      }}
    >
      <div className={`admin-toolbar admin-toolbar--${layout}`}>{children}</div>
      {onClear && (
        <button type="button" className="text-button" disabled={busy} onClick={onClear}>
          <X size={14} aria-hidden="true" />
          Xóa bộ lọc
        </button>
      )}
    </form>
  );
}
