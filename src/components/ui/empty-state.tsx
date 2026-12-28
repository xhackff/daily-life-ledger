import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  hint?: string;
  className?: string;
}

export function EmptyState({ icon: Icon, title, hint, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 py-10 text-center', className)}>
      {Icon && <Icon size={36} className="text-[var(--muted-foreground)]" />}
      <p className="text-[var(--fs-md)] font-medium">{title}</p>
      {hint && <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">{hint}</p>}
    </div>
  );
}
