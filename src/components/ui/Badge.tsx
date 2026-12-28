import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'teal' | 'coral' | 'success' | 'warning' | 'danger' | 'info';

const toneMap: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--surface-muted)] text-[var(--text-secondary)] border-[var(--border)]',
  teal: 'bg-[var(--teal-50)] text-[var(--teal-badge-text)] border-[var(--teal-200)]',
  coral: 'bg-[var(--coral-50)] text-[var(--coral-badge-text)] border-[var(--coral-100)]',
  success: 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]',
  warning: 'bg-[var(--warning-bg)] text-[var(--warning-text)] border-[var(--warning-border)]',
  danger: 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]',
  info: 'bg-[var(--info-bg)] text-[var(--info-text)] border-[var(--info-border)]',
};

const dotMap: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--text-muted)]',
  teal: 'bg-[var(--teal-600)]',
  coral: 'bg-[var(--coral-500)]',
  success: 'bg-[var(--success-text)]',
  warning: 'bg-[var(--warning-text)]',
  danger: 'bg-[var(--danger-text)]',
  info: 'bg-[var(--info-text)]',
};

export function Badge({
  tone = 'neutral',
  dot = false,
  pulse = false,
  children,
  className = '',
}: {
  tone?: BadgeTone;
  dot?: boolean;
  pulse?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-full)] border text-[11px] font-semibold tracking-[0.01em] whitespace-nowrap ${toneMap[tone]} ${className}`}
    >
      {dot ? (
        <span
          className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotMap[tone]} ${
            pulse ? 'animate-pulse-soft' : ''
          }`}
        />
      ) : null}
      {children}
    </span>
  );
}
