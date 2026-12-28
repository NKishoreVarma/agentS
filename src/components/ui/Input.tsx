import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

interface FieldProps {
  label?: string;
  helper?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ label, helper, error, htmlFor, children, className = '' }: FieldProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label ? (
        <label htmlFor={htmlFor} className="text-xs font-semibold text-[var(--text-secondary)]">
          {label}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="text-xs font-medium text-[var(--danger-text)]" role="alert">
          {error}
        </p>
      ) : helper ? (
        <p className="text-xs text-[var(--text-muted)]">{helper}</p>
      ) : null}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  rightSlot?: ReactNode;
}

export function Input({ hasError, rightSlot, className = '', ...props }: InputProps) {
  return (
    <div className="relative flex items-center">
      <input
        className={`w-full h-11 px-4 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] backdrop-blur-md text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] border transition-colors ${
          hasError
            ? 'border-[var(--danger-text)] focus-visible:outline-[var(--danger-text)]'
            : 'border-[var(--border)] hover:border-[var(--border-strong)] focus:border-[var(--accent)]'
        } ${rightSlot ? 'pr-11' : ''} ${className}`}
        {...props}
      />
      {rightSlot ? <div className="absolute right-2 flex items-center">{rightSlot}</div> : null}
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export function Select({ hasError, className = '', children, ...props }: SelectProps) {
  return (
    <select
      className={`w-full h-11 px-3.5 py-2 leading-tight appearance-none bg-no-repeat bg-[right_0.75rem_center] pr-9 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] backdrop-blur-md text-sm text-[var(--text)] border transition-colors cursor-pointer bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2393a2b8' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")] ${
        hasError
          ? 'border-[var(--danger-text)]'
          : 'border-[var(--border)] hover:border-[var(--border-strong)] focus:border-[var(--accent)]'
      } ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full min-h-[110px] p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] backdrop-blur-md text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] border border-[var(--border)] hover:border-[var(--border-strong)] focus:border-[var(--accent)] transition-colors resize-y ${className}`}
      {...props}
    />
  );
}
