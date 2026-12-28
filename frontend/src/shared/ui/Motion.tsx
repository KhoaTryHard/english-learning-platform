import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';

export const MotionLink = motion.create(Link);

export const EASE_OUT_QUINT = [0.22, 1, 0.36, 1] as const;

export const SPRING_PILL = {
  type: 'spring',
  stiffness: 480,
  damping: 36,
  mass: 0.8,
} as const;

export const SPRING_CARD = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.8,
} as const;

export const SPRING_FLIP = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
  mass: 0.75,
} as const;

export function PageTransition({ routeKey, children }: { routeKey: string; children: ReactNode }) {
  return (
    <motion.div
      key={routeKey}
      className="page-transition"
      initial={{ opacity: 0.92, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: EASE_OUT_QUINT }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  index = 0,
  className,
  children,
}: {
  index?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0.92, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.22,
        delay: Math.min(index, 8) * 0.035,
        ease: EASE_OUT_QUINT,
      }}
    >
      {children}
    </motion.div>
  );
}

export function InlineReveal({
  revealKey,
  className,
  children,
}: {
  revealKey?: string | number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      key={revealKey}
      className={className}
      initial={{ opacity: 0.92, y: -6, scale: 0.992 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18, ease: EASE_OUT_QUINT }}
    >
      {children}
    </motion.div>
  );
}

export function MotionProgress({
  value,
  max = 100,
  ariaLabel,
  tone = 'primary',
}: {
  value: number;
  max?: number;
  ariaLabel: string;
  tone?: 'primary' | 'success' | 'accent' | 'inverted';
}) {
  const safeMax = max > 0 ? max : 100;
  const ratio = Math.min(1, Math.max(0, value / safeMax));
  return (
    <div className={`motion-progress motion-progress-${tone}`}>
      <progress value={value} max={max} aria-label={ariaLabel} />
      <motion.span
        aria-hidden="true"
        className="motion-progress-fill"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: ratio }}
        transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      />
    </div>
  );
}

export function ProgressRing({
  percent,
  size = 84,
  strokeWidth = 7,
  ariaLabel,
  tone = 'primary',
  inverted = false,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  ariaLabel?: string;
  tone?: 'primary' | 'success' | 'warning' | 'accent';
  inverted?: boolean;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;
  return (
    <div
      className={`progress-ring progress-ring-${tone} ${inverted ? 'inverted' : ''}`}
      style={{ width: size, height: size }}
      role={ariaLabel ? 'progressbar' : undefined}
      aria-label={ariaLabel}
      aria-valuenow={ariaLabel ? clamped : undefined}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="progress-ring-track"
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {clamped > 0 && (
          <motion.circle
            className="progress-ring-bar"
            cx={center}
            cy={center}
            r={radius}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: clamped / 100 }}
            transition={{ duration: 0.55, ease: EASE_OUT_QUINT }}
          />
        )}
      </svg>
      <strong>{percent}%</strong>
    </div>
  );
}
