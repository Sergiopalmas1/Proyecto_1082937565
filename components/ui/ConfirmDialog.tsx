'use client';

import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: React.ReactNode;
  variant?: 'danger' | 'default';
  confirmLabel?: string;
  cancelLabel?: string;
  /** Make the confirm button show a loading state while the promise resolves. */
  busyOnConfirm?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  variant = 'default',
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  busyOnConfirm = true,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    if (busy) return;
    try {
      if (busyOnConfirm) setBusy(true);
      await onConfirm();
    } finally {
      if (busyOnConfirm) setBusy(false);
    }
  };

  return (
    <Modal isOpen={open} onClose={onClose} size="sm">
      <Modal.Header onClose={onClose}>
        <div className="flex items-center gap-2.5">
          {variant === 'danger' && (
            <div
              className={
                'w-8 h-8 rounded-full flex items-center justify-center ' +
                'bg-[var(--danger-subtle)] text-[var(--danger)]'
              }
            >
              <AlertTriangle className="w-4 h-4" strokeWidth={1.75} />
            </div>
          )}
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            {title}
          </h2>
        </div>
      </Modal.Header>
      {description && (
        <Modal.Body>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
            {description}
          </p>
        </Modal.Body>
      )}
      <Modal.Footer>
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button
          variant={variant === 'danger' ? 'danger' : 'primary'}
          onClick={handleConfirm}
          loading={busy}
        >
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export default ConfirmDialog;
