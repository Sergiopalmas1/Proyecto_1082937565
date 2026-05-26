'use client';

import { ResponsiveContainer, AreaChart, Area } from 'recharts';

interface Props {
  data: number[];
  color?: string;
  height?: number;
}

export function KpiSparkline({ data, color = 'var(--accent-default)', height = 40 }: Props) {
  const points = data.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={points} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`sparkline-${color}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.4} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={`url(#sparkline-${color})`} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
