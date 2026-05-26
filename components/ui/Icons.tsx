'use client';

import React from 'react';
import {
  BarChart3,
  Beef,
  FileText,
  Home,
  Syringe,
  Users,
  Wind,
  Moon,
  Sun,
  Check,
  AlertTriangle,
  Plus,
  ArrowLeft,
} from 'lucide-react';

/**
 * Linear-style icons: strokeWidth 1.5, currentColor by default.
 *
 * Pages can override sizing/colors via the `className` prop.
 */

const SW = 1.5;

export function CowIcon({ className }: { className?: string }) {
  return <Beef className={className ?? 'w-10 h-10'} strokeWidth={SW} />;
}

export function AppLogo({ className }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className ?? ''}`}>
      <Beef
        className="w-5 h-5 text-[var(--accent-default)]"
        strokeWidth={SW}
      />
      <span className="font-semibold text-[15px] text-[var(--ink-primary)]">
        SIG Bovino
      </span>
    </div>
  );
}

export function DashboardIcon({ className }: { className?: string }) {
  return <BarChart3 className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function BarnIcon({ className }: { className?: string }) {
  return <Home className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function MilkIcon({ className }: { className?: string }) {
  return <Wind className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function ReportIcon({ className }: { className?: string }) {
  return <FileText className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function UserGroupIcon({ className }: { className?: string }) {
  return <Users className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function AuditIcon({ className }: { className?: string }) {
  return <FileText className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function ReproductionIcon({ className }: { className?: string }) {
  return <Beef className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function SyringeIcon({ className }: { className?: string }) {
  return <Syringe className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function AlertIcon({ className }: { className?: string }) {
  return <AlertTriangle className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function StatsIcon({ className }: { className?: string }) {
  return <BarChart3 className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function PlusIcon({ className }: { className?: string }) {
  return <Plus className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function ArrowLeftIcon({ className }: { className?: string }) {
  return <ArrowLeft className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function MoonIcon({ className }: { className?: string }) {
  return <Moon className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function SunIcon({ className }: { className?: string }) {
  return <Sun className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}

export function CheckIcon({ className }: { className?: string }) {
  return <Check className={className ?? 'w-5 h-5'} strokeWidth={SW} />;
}
