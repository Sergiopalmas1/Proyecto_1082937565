'use client';

import React from 'react';
import { ArrowDown, ArrowUp, LucideIcon } from 'lucide-react';

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  /** Optional Lucide icon shown in the top-right. */
  icon?: LucideIcon;
  /** Optional trend percentage. Positive = green up, negative = red down. */
  trend?: number;
  /** Custom trend label override (e.g. "vs ayer"). */
  trendLabel?: string;
  /** Reverse the color meaning (down is good). */
  inverseTrend?: boolean;
  /** Optional sparkline data (placeholder div until recharts integration). */
  sparkline?: number[];
  className?: string;
  onClick?: () => void;
}

export function KpiCard({
  label,
  value,
  icon,
  trend,
  trendLabel,
  inverseTrend = false,
  sparkline,
  className = '',
  onClick,
}: KpiCardProps) {
  const Icon = icon;
  const trendPositive = trend !== undefined && trend >= 0;
  const isGood = inverseTrend ? !trendPositive : trendPositive;
  const trendColor =
    trend === undefined
      ? ''
      : isGood
      ? 'text-[var(--success)]'
      : 'text-[var(--danger)]';
  const TrendIcon = trendPositive ? ArrowUp : ArrowDown;

  const interactive = onClick
    ? 'cursor-pointer hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] transition-colors'
    : '';

  return (
    <div
      onClick={onClick}
      className={
        'bg-[var(--surface)] border border-[var(--border-default)] ' +
        'rounded-[var(--radius-lg)] p-4 ' +
        `${interactive} ${className}`
      }
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-[var(--ink-tertiary)] uppercase tracking-wide">
          {label}
        </p>
        {Icon && (
          <Icon
            className="w-4 h-4 text-[var(--ink-tertiary)]"
            strokeWidth={1.5}
          />
        )}
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <p className="text-2xl font-semibold text-[var(--ink-primary)] tabular-nums leading-tight">
            {value}
          </p>
          {trend !== undefined && (
            <div className={`mt-1.5 flex items-center gap-1 text-xs font-medium ${trendColor}`}>
              <TrendIcon className="w-3 h-3" strokeWidth={2} />
              <span className="tabular-nums">
                {trendPositive ? '+' : ''}
                {trend.toFixed(1)}%
              </span>
              {trendLabel && (
                <span className="text-[var(--ink-tertiary)] font-normal ml-1">
                  {trendLabel}
                </span>
              )}
            </div>
          )}
        </div>
        {sparkline && sparkline.length > 0 && (
          <KpiSparklinePlaceholder data={sparkline} positive={isGood} />
        )}
      </div>
    </div>
  );
}

/**
 * Lightweight sparkline placeholder rendered with pure CSS bars.
 * Real recharts integration goes in a follow-up.
 */
function KpiSparklinePlaceholder({
  data,
  positive,
}: {
  data: number[];
  positive: boolean;
}) {
  if (data.length === 0) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const color = positive ? 'var(--success)' : 'var(--danger)';

  return (
    <div
      aria-hidden
      className="flex items-end gap-[2px] h-8 w-20"
    >
      {data.map((v, i) => {
        const h = ((v - min) / range) * 100;
        return (
          <span
            key={i}
            className="flex-1 rounded-[1px]"
            style={{
              height: `${Math.max(8, h)}%`,
              backgroundColor: color,
              opacity: 0.85,
            }}
          />
        );
      })}
    </div>
  );
}

export default KpiCard;
