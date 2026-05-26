'use client';

import React, { createContext, useContext, useId } from 'react';
import { motion } from 'framer-motion';

interface TabsContextValue {
  value: string;
  onChange: (next: string) => void;
  /** Unique id to scope the layoutId of the active indicator. */
  uid: string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs(): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error('Tabs subcomponents must be used inside <Tabs>');
  }
  return ctx;
}

export interface TabsProps {
  value: string;
  onChange: (next: string) => void;
  children: React.ReactNode;
  className?: string;
}

export function Tabs({ value, onChange, children, className = '' }: TabsProps) {
  const uid = useId();
  return (
    <TabsContext.Provider value={{ value, onChange, uid }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

export interface TabsListProps {
  children: React.ReactNode;
  className?: string;
  /** Visual style: 'underline' (default Linear-style) or 'pills'. */
  variant?: 'underline' | 'pills';
}

export function TabsList({
  children,
  className = '',
  variant = 'underline',
}: TabsListProps) {
  const base =
    variant === 'underline'
      ? 'relative flex items-center gap-1 border-b border-[var(--border-default)]'
      : 'relative inline-flex items-center gap-1 p-1 ' +
        'rounded-[var(--radius-md)] bg-[var(--bg-subtle)] ' +
        'border border-[var(--border-default)]';
  return (
    <div role="tablist" className={`${base} ${className}`} data-variant={variant}>
      {children}
    </div>
  );
}

export interface TabsTriggerProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'value'> {
  value: string;
  children: React.ReactNode;
}

export function TabsTrigger({
  value,
  children,
  className = '',
  ...rest
}: TabsTriggerProps) {
  const { value: active, onChange, uid } = useTabs();
  const isActive = active === value;

  return (
    <button
      role="tab"
      type="button"
      aria-selected={isActive}
      tabIndex={isActive ? 0 : -1}
      data-state={isActive ? 'active' : 'inactive'}
      onClick={() => onChange(value)}
      className={
        'relative px-3 py-2 text-sm font-medium ' +
        'transition-colors focus-visible:outline-none ' +
        (isActive
          ? 'text-[var(--ink-primary)] '
          : 'text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)] ') +
        className
      }
      {...rest}
    >
      <span className="relative z-10">{children}</span>
      {isActive && (
        <motion.span
          layoutId={`tabs-indicator-${uid}`}
          className="absolute left-0 right-0 bottom-[-1px] h-[2px] bg-[var(--accent-default)] rounded-full"
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        />
      )}
    </button>
  );
}

export interface TabsContentProps {
  value: string;
  children: React.ReactNode;
  className?: string;
}

export function TabsContent({ value, children, className = '' }: TabsContentProps) {
  const { value: active } = useTabs();
  if (active !== value) return null;
  return (
    <div role="tabpanel" className={className}>
      {children}
    </div>
  );
}

export default Tabs;
