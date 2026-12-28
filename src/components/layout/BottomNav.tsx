import { NavLink } from 'react-router-dom';
import { BarChart3, BookOpen, Camera, HeartPulse, Home, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { to: '/today', label: '今日', Icon: Home },
  { to: '/ledger', label: '账本', Icon: BookOpen },
  { to: '/orders', label: '订单', Icon: Package },
  { to: '/capture', label: '拍照', Icon: Camera },
  { to: '/health', label: '健康', Icon: HeartPulse },
  { to: '/stats', label: '统计', Icon: BarChart3 },
] as const;

export function BottomNav() {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--card-border)] bg-[var(--card)]"
      style={{ minHeight: 'var(--nav-h)' }}
    >
      <div className="grid grid-cols-6 h-full">
        {TABS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 py-2 text-[var(--fs-xs)]',
                'min-h-[var(--nav-h)]',
                isActive ? 'text-[var(--primary)] font-semibold' : 'text-[var(--muted-foreground)]',
              )
            }
          >
            <Icon size={24} />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
