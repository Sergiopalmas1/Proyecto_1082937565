'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Legacy convenience prop. Prefer composing with `Modal.Header`. */
  title?: React.ReactNode;
  /** Legacy convenience prop for action buttons in the footer. */
  actions?: React.ReactNode;
  size?: ModalSize;
  children: React.ReactNode;
  className?: string;
  /** Hide the default close (X) button in the header. */
  hideClose?: boolean;
}

const sizeMap: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  fullscreen: 'max-w-none w-screen h-screen rounded-none',
};

function ModalRoot({
  isOpen,
  onClose,
  title,
  actions,
  size = 'md',
  children,
  className = '',
  hideClose = false,
}: ModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // ESC to close + basic focus trap
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && containerRef.current) {
        const focusable = containerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          last.focus();
          e.preventDefault();
        } else if (!e.shiftKey && document.activeElement === last) {
          first.focus();
          e.preventDefault();
        }
      }
    },
    [isOpen, onClose]
  );

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener('keydown', handleKeyDown);
    // Focus the modal on open
    const t = setTimeout(() => {
      containerRef.current?.focus();
    }, 30);
    // Lock background scroll
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      clearTimeout(t);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, handleKeyDown]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--bg-overlay)]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            ref={containerRef}
            tabIndex={-1}
            initial={{ scale: 0.97, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.97, opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={
              `w-full ${sizeMap[size]} ` +
              'bg-[var(--surface)] text-[var(--ink-primary)] ' +
              'border border-[var(--border-default)] ' +
              `rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] outline-none ` +
              'flex flex-col max-h-[90vh] overflow-hidden ' +
              className
            }
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            {/* Legacy title-prop rendering OR composed Header from children */}
            {title != null && (
              <ModalHeader onClose={hideClose ? undefined : onClose}>
                {typeof title === 'string' ? (
                  <h2 className="text-base font-semibold text-[var(--ink-primary)]">{title}</h2>
                ) : (
                  title
                )}
              </ModalHeader>
            )}

            <div className="flex-1 overflow-y-auto">
              {title != null || actions != null ? (
                <ModalBody>{children}</ModalBody>
              ) : (
                children
              )}
            </div>

            {actions != null && <ModalFooter>{actions}</ModalFooter>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface ModalHeaderProps {
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
}

function ModalHeader({ children, onClose, className = '' }: ModalHeaderProps) {
  return (
    <div
      className={
        'px-5 py-4 border-b border-[var(--border-default)] ' +
        'flex items-center justify-between gap-3 ' +
        className
      }
    >
      <div className="flex-1 min-w-0">{children}</div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] transition-colors"
          aria-label="Cerrar"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}

function ModalBody({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`px-5 py-4 ${className}`}>{children}</div>;
}

function ModalFooter({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={
        'px-5 py-3 border-t border-[var(--border-default)] ' +
        'flex items-center justify-end gap-2 ' +
        className
      }
    >
      {children}
    </div>
  );
}

type ModalComponent = typeof ModalRoot & {
  Header: typeof ModalHeader;
  Body: typeof ModalBody;
  Footer: typeof ModalFooter;
};

const ModalWithSubcomponents = ModalRoot as ModalComponent;
ModalWithSubcomponents.Header = ModalHeader;
ModalWithSubcomponents.Body = ModalBody;
ModalWithSubcomponents.Footer = ModalFooter;

export const Modal = ModalWithSubcomponents;
export default Modal;
