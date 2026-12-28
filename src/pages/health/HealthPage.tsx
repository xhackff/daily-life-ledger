import { useApp } from '@/store/AppContext';
import { BpCard } from './components/BpCard';
import { MedCard } from './components/MedCard';
import { WaterCard } from './components/WaterCard';

export function HealthPage() {
  const { loaded } = useApp();

  if (!loaded) {
    return <p className="py-10 text-center text-[var(--fs-base)]">数据加载中…</p>;
  }

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      <BpCard />
      <MedCard />
      <WaterCard />
    </div>
  );
}
