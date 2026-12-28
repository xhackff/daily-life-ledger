import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Settings } from 'lucide-react';
import { BottomNav } from './BottomNav';
import { cn } from '@/lib/utils';

const PAGE_TITLES: Record<string, string> = {
  '/today': '今日',
  '/ledger': '账本',
  '/orders': '订单',
  '/capture': '拍照',
  '/health': '健康',
  '/stats': '统计',
  '/settings': '设置',
};

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const title = PAGE_TITLES[location.pathname] ?? '雨中客日常台账';
  const showNav = location.pathname !== '/settings';

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-[var(--card-pad)] pt-[var(--card-pad)] pb-[var(--gap)]">
        <h1 className="text-[var(--fs-xl)] font-bold">{title}</h1>
        <button
          aria-label="设置"
          onClick={() => navigate('/settings')}
          className={cn('lf-control rounded-[var(--radius)] p-2 text-[var(--muted-foreground)]', !showNav && 'hidden')}
        >
          <Settings size={24} />
        </button>
      </header>

      <main className="flex-1 px-[var(--card-pad)] pb-[calc(var(--nav-h)+var(--gap))]">
        <Outlet />
      </main>

      {showNav && <BottomNav />}
    </div>
  );
}
