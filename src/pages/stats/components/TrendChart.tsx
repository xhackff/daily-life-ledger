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
import type { Bucket } from './aggregate';
import { useChartFs } from './useChartFs';

export function TrendChart({ buckets }: { buckets: Bucket[] }) {
  const fs = useChartFs();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={buckets} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
        <XAxis dataKey="label" tick={{ fontSize: fs }} />
        <YAxis tick={{ fontSize: fs }} />
        <Tooltip contentStyle={{ fontSize: fs }} />
        <Legend wrapperStyle={{ fontSize: fs }} />
        <Line type="monotone" dataKey="income" name="收入" stroke="var(--income)" strokeWidth={2} />
        <Line type="monotone" dataKey="expense" name="支出" stroke="var(--expense)" strokeWidth={2} />
        <Line type="monotone" dataKey="balance" name="结余" stroke="var(--olive-500)" strokeWidth={2} />
      </LineChart>
    </ResponsiveContainer>
  );
}
