'use client';

import React from 'react';
import { Database, LucideIcon } from 'lucide-react';

export interface EmptyStateProps {
  /** Either a Lucide icon component or any ReactNode. */
  icon?: LucideIcon | React.ReactNode;
  title: string;
  description?: string;
  /** Legacy single-action prop (kept for compat). Renders next to primaryAction if both passed. */
  action?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  className?: string;
}

function isComponent(node: unknown): node is LucideIcon {
  return typeof node === 'function';
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  primaryAction,
  secondaryAction,
  className = '',
}: EmptyStateProps) {
  let renderedIcon: React.ReactNode;
  if (icon && isComponent(icon)) {
    const Icon = icon as LucideIcon;
    renderedIcon = <Icon className="w-7 h-7" strokeWidth={1.5} />;
  } else if (icon) {
    renderedIcon = icon;
  } else {
    renderedIcon = <Database className="w-7 h-7" strokeWidth={1.5} />;
  }

  return (
    <div
      className={
        'flex flex-col items-center justify-center text-center ' +
        'py-12 px-6 ' +
        className
      }
    >
      <div
        className={
          'w-12 h-12 rounded-[var(--radius-md)] ' +
          'bg-[var(--bg-subtle)] border border-[var(--border-default)] ' +
          'flex items-center justify-center mb-4 ' +
          'text-[var(--ink-secondary)]'
        }
      >
        {renderedIcon}
      </div>
      <h3 className="text-sm font-semibold text-[var(--ink-primary)] mb-1">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-[var(--ink-secondary)] max-w-md mb-4">
          {description}
        </p>
      )}
      {(primaryAction || secondaryAction || action) && (
        <div className="flex items-center gap-2 mt-1">
          {primaryAction}
          {secondaryAction}
          {action}
        </div>
      )}
    </div>
  );
}

export default EmptyState;
