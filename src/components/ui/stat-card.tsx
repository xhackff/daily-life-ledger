import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: ReactNode;
  sub?: string;
  className?: string;
}

export function StatCard({ label, value, sub, className }: StatCardProps) {
  return (
    <div className={cn('rounded-[var(--radius)] bg-[var(--card)] border border-[var(--card-border)] p-[var(--card-pad)] shadow-[var(--card-shadow)]', className)}>
      <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">{label}</p>
      <p className="mt-1 text-[var(--fs-xl)] font-bold tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-[var(--fs-xs)] text-[var(--muted-foreground)]">{sub}</p>}
    </div>
  );
}
