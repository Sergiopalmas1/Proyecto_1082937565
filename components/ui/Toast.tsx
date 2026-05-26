'use client';

import { motion } from 'framer-motion';
import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info } from 'lucide-react';

interface ToastProps {
  key?: React.Key;
  message: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  duration?: number;
  onClose?: () => void;
}

const config: Record<
  NonNullable<ToastProps['type']>,
  { icon: React.ElementType; iconColor: string }
> = {
  success: { icon: CheckCircle2, iconColor: 'text-[var(--success)]' },
  error: { icon: AlertCircle, iconColor: 'text-[var(--danger)]' },
  warning: { icon: AlertTriangle, iconColor: 'text-[var(--warning)]' },
  info: { icon: Info, iconColor: 'text-[var(--info-default)]' },
};

export function Toast({ message, type = 'info', duration = 3000, onClose }: ToastProps) {
  React.useEffect(() => {
    if (duration && onClose) {
      const timer = setTimeout(onClose, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  const { icon: Icon, iconColor } = config[type];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={
        'flex items-start gap-2.5 px-3.5 py-3 ' +
        'bg-[var(--surface)] border border-[var(--border-default)] ' +
        'rounded-[var(--radius-md)] shadow-[var(--shadow-lg)] ' +
        'min-w-[260px] max-w-sm'
      }
      role="status"
    >
      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} strokeWidth={1.75} />
      <p className="text-sm text-[var(--ink-primary)] leading-relaxed">{message}</p>
    </motion.div>
  );
}
