'use client';

import React from 'react';

/**
 * Badge — Tech-agro / Linear minimal.
 *
 * Backwards-compat: `default` is kept as an alias of `neutral`.
 */
export type BadgeVariant =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'default'; // legacy alias of neutral

export type BadgeSize = 'sm' | 'md';

export interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  /** Show a small color dot to the left. */
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}

const sizeMap: Record<BadgeSize, string> = {
  sm: 'h-5 px-1.5 text-[11px] leading-none gap-1',
  md: 'h-6 px-2 text-xs leading-none gap-1.5',
};

const variantMap: Record<Exclude<BadgeVariant, 'default'>, { bg: string; text: string; border: string; dot: string }> = {
  neutral: {
    bg: 'bg-[var(--bg-subtle)]',
    text: 'text-[var(--ink-secondary)]',
    border: 'border-[var(--border-default)]',
    dot: 'bg-[var(--ink-tertiary)]',
  },
  accent: {
    bg: 'bg-[var(--accent-subtle)]',
    text: 'text-[var(--accent-active)] dark:text-[var(--accent-default)]',
    border: 'border-transparent',
    dot: 'bg-[var(--accent-default)]',
  },
  success: {
    bg: 'bg-[var(--success-subtle)]',
    text: 'text-[var(--accent-active)] dark:text-[var(--success)]',
    border: 'border-transparent',
    dot: 'bg-[var(--success)]',
  },
  warning: {
    bg: 'bg-[var(--warning-subtle)]',
    text: 'text-[var(--warning)] dark:text-[var(--warning)]',
    border: 'border-transparent',
    dot: 'bg-[var(--warning)]',
  },
  danger: {
    bg: 'bg-[var(--danger-subtle)]',
    text: 'text-[var(--danger)]',
    border: 'border-transparent',
    dot: 'bg-[var(--danger)]',
  },
  info: {
    bg: 'bg-[var(--info-subtle)]',
    text: 'text-[var(--info-default)]',
    border: 'border-transparent',
    dot: 'bg-[var(--info-default)]',
  },
};

export function Badge({
  variant = 'neutral',
  size = 'md',
  dot = false,
  className = '',
  children,
}: BadgeProps) {
  // Legacy alias `default` -> `neutral`
  const resolvedVariant: Exclude<BadgeVariant, 'default'> =
    variant === 'default' ? 'neutral' : variant;
  const v = variantMap[resolvedVariant];

  return (
    <span
      className={
        'inline-flex items-center font-medium border ' +
        'rounded-[var(--radius-sm)] ' +
        `${sizeMap[size]} ${v.bg} ${v.text} ${v.border} ${className}`
      }
    >
      {dot && (
        <span
          aria-hidden
          className={`inline-block w-1.5 h-1.5 rounded-full ${v.dot}`}
        />
      )}
      {children}
    </span>
  );
}

export default Badge;
