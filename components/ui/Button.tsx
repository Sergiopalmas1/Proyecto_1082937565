'use client';

import React from 'react';
import { LoaderCircle } from 'lucide-react';

/**
 * Button variants — Tech-agro / Linear minimal.
 *
 * Backwards-compat: `success` is an alias of `primary` (kept so existing
 * pages compile). Prefer `primary` for new code.
 */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'success'; // legacy alias

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  /** Legacy single-icon prop (renders to the left). Prefer leftIcon. */
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

const base =
  'inline-flex items-center justify-center gap-1.5 font-medium ' +
  'transition-[background,border,color,box-shadow] duration-150 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ' +
  'focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-[var(--bg-base)] ' +
  'disabled:opacity-50 disabled:cursor-not-allowed select-none whitespace-nowrap';

const sizes: Record<ButtonSize, string> = {
  xs: 'h-7 px-2 text-xs rounded-[var(--radius-sm)]',
  sm: 'h-8 px-3 text-sm rounded-[var(--radius-sm)]',
  md: 'h-9 px-4 text-sm rounded-[var(--radius-md)]',
  lg: 'h-10 px-5 text-base rounded-[var(--radius-md)]',
};

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent-default)] text-[var(--ink-on-accent)] ' +
    'hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)] ' +
    'shadow-[var(--shadow-sm)]',
  // legacy alias maps to primary
  success:
    'bg-[var(--accent-default)] text-[var(--ink-on-accent)] ' +
    'hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)] ' +
    'shadow-[var(--shadow-sm)]',
  secondary:
    'bg-[var(--surface)] text-[var(--ink-primary)] ' +
    'border border-[var(--border-default)] ' +
    'hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)] ' +
    'active:bg-[var(--surface-active)]',
  ghost:
    'bg-transparent text-[var(--ink-secondary)] ' +
    'hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] ' +
    'active:bg-[var(--surface-active)]',
  danger:
    'bg-[var(--danger)] text-white ' +
    'hover:opacity-90 active:opacity-95 ' +
    'shadow-[var(--shadow-sm)]',
};

const iconSize: Record<ButtonSize, string> = {
  xs: 'w-3 h-3',
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-4 h-4',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  icon,
  children,
  disabled,
  className,
  type,
  ...props
}: ButtonProps) {
  const left = leftIcon ?? icon ?? null;
  const isDisabled = disabled || loading;

  return (
    <button
      type={type ?? 'button'}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className ?? ''}`}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <LoaderCircle className={`${iconSize[size]} animate-spin`} strokeWidth={1.75} />
      ) : (
        left && <span className={`inline-flex items-center ${iconSize[size]}`}>{left}</span>
      )}
      {children != null && <span>{children}</span>}
      {!loading && rightIcon && (
        <span className={`inline-flex items-center ${iconSize[size]}`}>{rightIcon}</span>
      )}
    </button>
  );
}

export default Button;
