import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney } from '@/lib/format';
import { useChartFs } from './useChartFs';

const PALETTE = ['#46533A', '#6B7A52', '#C8B98A', '#A8543F', '#B7791F'];

export interface Slice {
  name: string;
  value: number;
}

interface PieCardProps {
  title: string;
  slices: Slice[];
  total: number;
}

export function PieCard({ title, slices, total }: PieCardProps) {
  const fs = useChartFs();
  return (
    <div>
      <p className="mb-2 text-[var(--fs-md)] font-semibold">{title}</p>
      <div className="relative" style={{ height: '12rem' }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="55%"
              outerRadius="85%"
              paddingAngle={2}
            >
              {slices.map((s, i) => (
                <Cell key={s.name} fill={PALETTE[i % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ fontSize: fs }} />
            <Legend wrapperStyle={{ fontSize: fs }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[var(--fs-xs)] text-[var(--muted-foreground)]">总额</span>
          <span className="text-[var(--fs-md)] font-bold tabular-nums">{formatMoney(total)}</span>
        </div>
      </div>
    </div>
  );
}
