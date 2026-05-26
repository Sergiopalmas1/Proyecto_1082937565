'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

export interface MilkPoint {
  date: string;
  am?: number;
  pm?: number;
  total: number;
}

interface Props {
  data: MilkPoint[];
  height?: number;
  showSplit?: boolean;
}

function formatDate(s: string): string {
  const d = new Date(s);
  return d.toLocaleDateString('es-CO', { month: 'short', day: '2-digit' });
}

export function MilkChart({ data, height = 280, showSplit = true }: Props) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
          labelFormatter={(l) => formatDate(String(l))}
          formatter={(v) => `${Number(v).toFixed(1)} L`}
        />
        {showSplit && <Legend wrapperStyle={{ fontSize: 11 }} />}
        {showSplit && (
          <Line type="monotone" dataKey="am" stroke="var(--info-default)" strokeWidth={1.5} dot={false} name="Mañana" />
        )}
        {showSplit && (
          <Line type="monotone" dataKey="pm" stroke="var(--warning)" strokeWidth={1.5} dot={false} name="Tarde" />
        )}
        <Line type="monotone" dataKey="total" stroke="var(--accent-default)" strokeWidth={2.5} dot={false} name="Total" />
      </LineChart>
    </ResponsiveContainer>
  );
}
