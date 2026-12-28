import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HealthBP } from '@/types';
import { cn } from '@/lib/utils';
import { useChartFs } from './useChartFs';

const METRICS = [
  { key: 'systolic', label: '高压', color: 'var(--expense)' },
  { key: 'diastolic', label: '低压', color: 'var(--warn-amber)' },
  { key: 'pulse', label: '心率', color: 'var(--income)' },
] as const;

type MetricKey = (typeof METRICS)[number]['key'];

export function BpTrend({ records }: { records: HealthBP[] }) {
  const [metric, setMetric] = useState<MetricKey>('systolic');
  const fs = useChartFs();

  const data = useMemo(
    () =>
      [...records].reverse().map((bp) => ({
        time: format(parseISO(bp.measuredAt), 'MM-dd HH:mm'),
        高压: bp.systolic,
        低压: bp.diastolic,
        心率: bp.pulse ?? undefined,
      })),
    [records],
  );

  const active = METRICS.find((m) => m.key === metric) ?? METRICS[0];

  return (
    <div>
      <div className="mb-2 flex gap-2">
        {METRICS.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setMetric(m.key)}
            className={cn(
              'lf-control rounded-[var(--radius)] border px-3 text-[var(--fs-sm)] font-medium',
              metric === m.key
                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                : 'border-[var(--border)] bg-white text-[var(--foreground)]',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div style={{ height: '12rem' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
            <XAxis dataKey="time" tick={{ fontSize: fs }} />
            <YAxis tick={{ fontSize: fs }} />
            <Tooltip contentStyle={{ fontSize: fs }} />
            <Legend wrapperStyle={{ fontSize: fs }} />
            <Line
              type="monotone"
              dataKey={active.label}
              name={active.label}
              stroke={active.color}
              strokeWidth={2}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
