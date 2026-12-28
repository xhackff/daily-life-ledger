import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { TodayPage } from '@/pages/today/TodayPage';
import { LedgerPage } from '@/pages/ledger/LedgerPage';
import { OrdersPage } from '@/pages/orders/OrdersPage';
import { CapturePage } from '@/pages/capture/CapturePage';
import { HealthPage } from '@/pages/health/HealthPage';
import { StatsPage } from '@/pages/stats/StatsPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/today" element={<TodayPage />} />
          <Route path="/ledger" element={<LedgerPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/capture" element={<CapturePage />} />
          <Route path="/health" element={<HealthPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
