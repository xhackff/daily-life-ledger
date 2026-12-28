import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Bucket } from './aggregate';
import { useChartFs } from './useChartFs';

export function ExpenseBar({ buckets }: { buckets: Bucket[] }) {
  const fs = useChartFs();
  return (
    <div style={{ height: '12rem' }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={buckets} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
          <XAxis dataKey="label" tick={{ fontSize: fs }} />
          <YAxis tick={{ fontSize: fs }} />
          <Tooltip contentStyle={{ fontSize: fs }} />
          <Legend wrapperStyle={{ fontSize: fs }} />
          <Bar dataKey="expense" name="支出" fill="var(--expense)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
