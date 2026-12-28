import { useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Settings } from 'lucide-react';
import { App } from '@capacitor/app';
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
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  /** 保证一定能回到首页：优先路由跳转，兜底改 hash */
  const goHome = () => {
    try {
      navigate('/today');
    } catch {
      window.location.hash = '#/today';
    }
  };

  useEffect(() => {
    let removeListener: (() => void) | undefined;
    try {
      App.addListener('backButton', (event) => {
        // 设置页无底部导航，硬件返回统一回首页
        if (pathRef.current === '/settings') {
          goHome();
          return;
        }
        if (event.canGoBack) {
          window.history.back();
        } else {
          void App.exitApp();
        }
      })
        .then((listener) => {
          removeListener = () => listener.remove();
        })
        .catch(() => {
          /* 插件不可用时保留页面上的返回按钮 */
        });
    } catch {
      /* Web 环境或插件缺失时不阻断 UI */
    }
    return () => {
      try {
        removeListener?.();
      } catch {
        /* 卸载兜底 */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-[var(--card-pad)] pt-[var(--card-pad)] pb-[var(--gap)]">
        <h1 className="text-[var(--fs-xl)] font-bold">{title}</h1>
        {showNav ? (
          <button
            aria-label="设置"
            onClick={() => navigate('/settings')}
            className={cn(
              'lf-control min-h-12 min-w-12 rounded-[var(--radius)] p-2 text-[var(--muted-foreground)]',
            )}
          >
            <Settings size={24} />
          </button>
        ) : (
          <button
            aria-label="返回首页"
            onClick={goHome}
            className="lf-control flex min-h-12 min-w-12 items-center gap-2 rounded-[var(--radius)] px-3 text-[var(--fs-md)] font-semibold text-[var(--foreground)]"
          >
            <ArrowLeft size={24} />
            返回
          </button>
        )}
      </header>

      <main className="flex-1 px-[var(--card-pad)] pb-[calc(var(--nav-h)+var(--gap))]">
        <Outlet />
      </main>

      {showNav && <BottomNav />}
    </div>
  );
}
