'use client';

import React from 'react';

export type SkeletonVariant = 'text' | 'rect' | 'circle' | 'card' | 'table';

export interface SkeletonProps {
  variant?: SkeletonVariant;
  className?: string;
  width?: string | number;
  height?: string | number;
  /** For `text` variant: render N lines stacked vertically. */
  count?: number;
}

function dim(v: string | number | undefined): string | undefined {
  if (v === undefined) return undefined;
  return typeof v === 'number' ? `${v}px` : v;
}

function styleOf(width?: string | number, height?: string | number) {
  return {
    width: dim(width),
    height: dim(height),
  };
}

export function Skeleton({
  variant = 'rect',
  className = '',
  width,
  height,
  count = 1,
}: SkeletonProps) {
  if (variant === 'text') {
    const lines = Math.max(1, count);
    return (
      <span className={`flex flex-col gap-1.5 ${className}`} aria-hidden="true">
        {Array.from({ length: lines }).map((_, i) => (
          <span
            key={i}
            className="sigb-skeleton block h-3"
            style={styleOf(width ?? (i === lines - 1 && lines > 1 ? '60%' : '100%'), height ?? 12)}
          />
        ))}
      </span>
    );
  }

  if (variant === 'circle') {
    const size = dim(width ?? height ?? 32);
    return (
      <span
        className={`sigb-skeleton inline-block rounded-full ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      />
    );
  }

  if (variant === 'card') {
    return (
      <div
        className={
          'bg-[var(--surface)] border border-[var(--border-default)] ' +
          `rounded-[var(--radius-lg)] p-5 ${className}`
        }
        aria-hidden="true"
      >
        <span className="sigb-skeleton block h-3 w-1/3 mb-3" />
        <span className="sigb-skeleton block h-6 w-2/3 mb-4" />
        <span className="sigb-skeleton block h-3 w-full mb-1.5" />
        <span className="sigb-skeleton block h-3 w-5/6" />
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div
        className={
          'border border-[var(--border-default)] rounded-[var(--radius-lg)] ' +
          'bg-[var(--surface)] overflow-hidden ' +
          className
        }
        aria-hidden="true"
      >
        <div className="bg-[var(--bg-subtle)] px-4 py-3 flex gap-4 border-b border-[var(--border-default)]">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className="sigb-skeleton h-3 flex-1" />
          ))}
        </div>
        {Array.from({ length: count > 1 ? count : 5 }).map((_, r) => (
          <div
            key={r}
            className="px-4 py-3 flex gap-4 border-b border-[var(--border-default)] last:border-b-0"
          >
            {Array.from({ length: 5 }).map((_, c) => (
              <span key={c} className="sigb-skeleton h-3 flex-1" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  // rect (default)
  return (
    <span
      className={`sigb-skeleton block ${className}`}
      style={styleOf(width ?? '100%', height ?? 16)}
      aria-hidden="true"
    />
  );
}

export default Skeleton;
