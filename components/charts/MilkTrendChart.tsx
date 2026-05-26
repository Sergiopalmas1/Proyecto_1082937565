'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';

export interface MilkTrendPoint {
  date: string; // YYYY-MM-DD
  total: number; // litros
  avg?: number;
}

interface Props {
  data: MilkTrendPoint[];
  target?: number;
  height?: number;
}

function formatDate(s: string): string {
  const d = new Date(s);
  return d.toLocaleDateString('es-CO', { month: 'short', day: '2-digit' });
}

export function MilkTrendChart({ data, target, height = 280 }: Props) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="milkGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-default)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--accent-default)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--border-default)" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={formatDate}
          stroke="var(--ink-tertiary)"
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="var(--ink-tertiary)"
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={40}
        />
        <Tooltip
          contentStyle={{
            background: 'var(--surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-md)',
            fontSize: 12,
          }}
          formatter={(v) => [`${Number(v).toFixed(1)} L`, 'Total']}
          labelFormatter={(l) => formatDate(String(l))}
        />
        {target !== undefined && (
          <ReferenceLine y={target} stroke="var(--ink-tertiary)" strokeDasharray="4 4" label={{ value: `target ${target}L`, fontSize: 10, fill: 'var(--ink-tertiary)' }} />
        )}
        <Area
          type="monotone"
          dataKey="total"
          stroke="var(--accent-default)"
          strokeWidth={2}
          fill="url(#milkGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
