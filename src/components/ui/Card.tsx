import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
  elevated = false,
}: {
  children: ReactNode;
  className?: string;
  elevated?: boolean;
}) {
  return (
    <div className={`${elevated ? 'sa-card-elevated' : 'sa-card'} ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border)] ${className}`}
    >
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-[var(--text)] leading-snug">{title}</h3>
        {subtitle ? (
          <p className="mt-0.5 text-xs text-[var(--text-muted)] leading-relaxed">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function CardBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

export function ProgressBar({
  value,
  accent = false,
  className = '',
}: {
  value: number;
  accent?: boolean;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      className={`w-full h-2.5 rounded-[var(--radius-full)] bg-[var(--surface-muted)] overflow-hidden ${className}`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-[var(--radius-full)] transition-all duration-500 ease-out ${
          accent ? 'bg-[var(--accent)]' : 'bg-[var(--primary)]'
        }`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
