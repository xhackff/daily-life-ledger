import { useMemo, useState } from 'react';
import { Droplets, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import { format } from 'date-fns';
import { formatDateSafe, nowISO, todayDate } from '@/lib/format';
import { DATE_FMT } from '@/lib/format';
import type { WaterLog } from '@/types';

const QUICK_AMOUNTS = [100, 200, 300];

function consecutiveDays(logs: WaterLog[], goal: number): number {
  const byDate = new Map<string, number>();
  for (const l of logs) byDate.set(l.date, (byDate.get(l.date) ?? 0) + l.amountMl);
  let streak = 0;
  const cursor = new Date();
  const todaySum = byDate.get(todayDate()) ?? 0;
  // 今日尚未达标时，从昨天开始往前数连续达标天数
  if (todaySum < goal) cursor.setDate(cursor.getDate() - 1);
  while (true) {
    const key = format(cursor, DATE_FMT);
    if ((byDate.get(key) ?? 0) >= goal) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function WaterCard() {
  const { state, upsert, remove, updateSettings } = useApp();
  const today = todayDate();
  const goal = state.settings.waterGoalMl;
  const [custom, setCustom] = useState('');
  const [goalDraft, setGoalDraft] = useState(String(goal));
  const [deleting, setDeleting] = useState<WaterLog | null>(null);

  const todayLogs = useMemo(
    () =>
      state.waterLogs
        .filter((l) => l.date === today)
        .sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime()),
    [state.waterLogs, today],
  );

  const todayTotal = todayLogs.reduce((sum, l) => sum + l.amountMl, 0);
  const ratio = goal > 0 ? Math.min(1, todayTotal / goal) : 0;
  const streak = consecutiveDays(state.waterLogs, goal);
  const reminderOn = state.settings.waterReminder.enabled;

  const addWater = (amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('请填写有效的饮水量');
      return;
    }
    const stamps = nowStamps();
    upsert('waterLogs', {
      id: genId(),
      date: today,
      amountMl: Math.round(amount),
      loggedAt: nowISO(),
      note: '',
      createdAt: stamps.createdAt,
      updatedAt: stamps.updatedAt,
    });
  };

  const addCustom = () => {
    addWater(Number(custom));
    setCustom('');
  };

  const saveGoal = () => {
    const n = Number(goalDraft);
    if (!Number.isFinite(n) || n <= 0) {
      toast.error('请填写有效的每日喝水目标');
      return;
    }
    updateSettings({ waterGoalMl: Math.round(n) });
    toast.success('喝水目标已更新');
  };

  const toggleReminder = () => {
    updateSettings({
      waterReminder: { ...state.settings.waterReminder, enabled: !reminderOn },
    });
  };

  return (
    <Card>
      <CardTitle className="flex items-center gap-2">
        <Droplets size={22} /> 喝水记录
      </CardTitle>
      <p className="mb-[var(--gap)] text-[var(--fs-sm)] text-[var(--muted-foreground)]">
        喝水目标为个人习惯记录，不构成医学建议；系统提醒需真机验证。
      </p>

      <div className="rounded-[var(--radius)] bg-[var(--muted)] p-[var(--card-pad)]">
        <div className="flex items-baseline justify-between">
          <p className="text-[var(--fs-xl)] font-bold tabular-nums">
            {todayTotal}
            <span className="text-[var(--fs-sm)] font-normal text-[var(--muted-foreground)]"> ml</span>
          </p>
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
            目标 {goal} ml · 连续达标 {streak} 天
          </p>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-[var(--radius)] bg-white">
          <div
            className="h-full bg-[var(--olive-500)]"
            style={{ width: `${Math.round(ratio * 100)}%` }}
          />
        </div>
        <p className="mt-1 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          完成 {Math.round(ratio * 100)}%
        </p>
      </div>

      <div className="mt-[var(--gap)] grid grid-cols-3 gap-[var(--gap)]">
        {QUICK_AMOUNTS.map((amt) => (
          <AppButton key={amt} variant="outline" size="lg" onClick={() => addWater(amt)}>
            <Plus size={18} /> {amt}ml
          </AppButton>
        ))}
      </div>

      <div className="mt-[var(--gap)] flex items-end gap-2">
        <div className="flex-1">
          <Label>自定义水量（ml）</Label>
          <Input
            type="number"
            inputMode="numeric"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="如 250"
          />
        </div>
        <AppButton variant="primary" size="lg" onClick={addCustom}>
          记录
        </AppButton>
      </div>

      <div className="mt-[var(--gap)] flex items-end gap-2">
        <div className="flex-1">
          <Label>每日目标（ml）</Label>
          <Input
            type="number"
            inputMode="numeric"
            value={goalDraft}
            onChange={(e) => setGoalDraft(e.target.value)}
          />
        </div>
        <AppButton variant="outline" size="lg" onClick={saveGoal}>
          保存目标
        </AppButton>
      </div>

      <button
        type="button"
        className="lf-control mt-[var(--gap)] flex w-full items-center justify-between rounded-[var(--radius)] border border-[var(--border)] bg-white px-4"
        onClick={toggleReminder}
      >
        <span className="text-[var(--fs-base)]">喝水提醒（需真机验证）</span>
        <span className="text-[var(--fs-sm)] font-medium">
          {reminderOn ? '已开启' : '已关闭'}
        </span>
      </button>

      <div className="mt-[var(--gap)]">
        {todayLogs.length === 0 ? (
          <EmptyState icon={Droplets} title="今日暂无喝水记录" hint="点击上方按钮记录一杯水" />
        ) : (
          <div className="flex flex-col gap-2">
            {todayLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-2 rounded-[var(--radius)] border border-[var(--card-border)] bg-[var(--muted)] px-[var(--card-pad)] py-3"
              >
                <span className="text-[var(--fs-md)] font-bold tabular-nums">{log.amountMl} ml</span>
                <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                  {formatDateSafe(log.loggedAt)} {format(new Date(log.loggedAt), 'HH:mm')}
                </span>
                <button
                  type="button"
                  aria-label="删除记录"
                  onClick={() => setDeleting(log)}
                  className="lf-control p-2 text-[var(--expense)]"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="删除喝水记录"
        description="删除后无法恢复，确定删除这条记录吗？"
        confirmText="删除"
        danger
        onConfirm={() => {
          if (deleting) remove('waterLogs', deleting.id);
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />
    </Card>
  );
}
