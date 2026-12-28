import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--primary)] text-[var(--primary-text)] hover:bg-[var(--primary-hover)] shadow-[var(--shadow-sm)] border border-transparent',
  accent:
    'bg-[var(--accent)] text-[var(--accent-text)] hover:bg-[var(--accent-hover)] shadow-[var(--shadow-sm)] border border-transparent',
  secondary:
    'bg-[var(--surface-muted)] backdrop-blur-md text-[var(--text)] hover:bg-[var(--surface-hover)] border border-[var(--border)] shadow-[var(--specular)]',
  ghost:
    'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] border border-transparent',
  danger:
    'bg-[var(--danger-bg)] text-[var(--danger-text)] hover:brightness-110 border border-[var(--danger-border)]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-8.5 px-3.5 text-xs rounded-[var(--radius-full)] gap-1.5',
  md: 'h-10 px-4.5 text-sm rounded-[var(--radius-full)] gap-2',
  lg: 'h-11.5 px-6 text-sm rounded-[var(--radius-full)] gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap select-none active:scale-[0.985] ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : icon ? <span className="shrink-0">{icon}</span> : null}
      {children}
    </button>
  );
}
