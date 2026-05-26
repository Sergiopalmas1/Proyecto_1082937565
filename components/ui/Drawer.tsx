'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export type DrawerSize = 'sm' | 'md' | 'lg';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: DrawerSize;
  className?: string;
}

const sizeMap: Record<DrawerSize, string> = {
  sm: 'w-full sm:w-[360px]',
  md: 'w-full sm:w-[480px]',
  lg: 'w-full sm:w-[640px]',
};

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  className = '',
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div
            className="absolute inset-0 bg-[var(--bg-overlay)]"
            onClick={onClose}
            aria-hidden
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className={
              `relative h-full ${sizeMap[size]} ` +
              'bg-[var(--surface)] border-l border-[var(--border-default)] ' +
              'shadow-[var(--shadow-lg)] flex flex-col ' +
              className
            }
          >
            {(title != null || true) && (
              <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  {typeof title === 'string' ? (
                    <h2 className="text-base font-semibold text-[var(--ink-primary)] truncate">
                      {title}
                    </h2>
                  ) : (
                    title
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] transition-colors"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer && (
              <div className="px-5 py-3 border-t border-[var(--border-default)] flex items-center justify-end gap-2">
                {footer}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default Drawer;
