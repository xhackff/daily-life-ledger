import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Edit3, Pill, Plus, SkipForward, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import { scheduleNotification } from '@/lib/services';
import { format } from 'date-fns';
import { todayDate } from '@/lib/format';
import { DATE_FMT, nowISO } from '@/lib/format';
import type { MedLog, MedTakeResult, Medication } from '@/types';
import { cn } from '@/lib/utils';

const RESULT_LABEL: Record<MedTakeResult, string> = {
  taken: '已服用',
  remind_later: '稍后提醒',
  skipped: '跳过',
};

function notifyId(medId: string, time: string): number {
  let h = 0;
  const s = `${medId}#${time}`;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return (h % 2_000_000_000) + 1;
}

function blankMed(): Medication {
  const now = nowISO();
  return {
    id: genId(),
    name: '',
    dosage: '',
    times: ['08:00'],
    remindEnabled: true,
    note: '',
    createdAt: now,
    updatedAt: now,
  };
}

interface Slot {
  med: Medication;
  time: string;
  log?: MedLog;
}

export function MedCard() {
  const { state, upsert, remove } = useApp();
  const [draft, setDraft] = useState<Medication | null>(null);
  const [deleting, setDeleting] = useState<Medication | null>(null);
  const today = todayDate();

  const slots = useMemo<Slot[]>(() => {
    const list: Slot[] = [];
    for (const med of state.medications) {
      for (const t of med.times) {
        const log = state.medLogs.find(
          (l) => l.medicationId === med.id && l.date === today && l.plannedTime === t,
        );
        list.push({ med, time: t, log });
      }
    }
    return list.sort((a, b) => a.time.localeCompare(b.time));
  }, [state.medications, state.medLogs, today]);

  const todayTaken = slots.filter((s) => s.log?.result === 'taken').length;

  const recent = useMemo(() => {
    const from = new Date();
    from.setDate(from.getDate() - 6);
    const range = state.medLogs.filter((l) => l.date >= format(from, DATE_FMT));
    const taken = range.filter((l) => l.result === 'taken').length;
    return { total: range.length, taken, rate: range.length ? taken / range.length : null };
  }, [state.medLogs]);

  // 调度今日尚未触发的服药提醒；Web 环境为空操作。系统通知需真机验证，不承诺后台准时送达。
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const med of state.medications) {
        if (!med.remindEnabled) continue;
        for (const t of med.times) {
          const [h, m] = t.split(':').map(Number);
          if (!Number.isFinite(h) || !Number.isFinite(m)) continue;
          const at = new Date();
          at.setHours(h, m, 0, 0);
          if (at.getTime() <= Date.now()) continue;
          try {
            await scheduleNotification({
              notifyId: notifyId(med.id, t),
              title: '服药提醒',
              body: `${med.name}${med.dosage ? ` · ${med.dosage}` : ''}`,
              at,
            });
          } catch {
            // 原生通知失败时静默降级，不影响应用内打卡
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [state.medications]);

  const mark = (slot: Slot, result: MedTakeResult) => {
    const stamps = nowStamps();
    if (slot.log) {
      upsert('medLogs', {
        ...slot.log,
        result,
        takenAt: result === 'taken' ? nowISO() : null,
        updatedAt: stamps.updatedAt,
      });
    } else {
      upsert('medLogs', {
        id: genId(),
        medicationId: slot.med.id,
        date: today,
        plannedTime: slot.time,
        result,
        takenAt: result === 'taken' ? nowISO() : null,
        note: '',
        createdAt: stamps.createdAt,
        updatedAt: stamps.updatedAt,
      });
    }
  };

  const save = () => {
    if (!draft) return;
    if (!draft.name.trim()) {
      toast.error('请填写药品名称');
      return;
    }
    const times = draft.times.map((t) => t.trim()).filter(Boolean);
    if (times.length === 0) {
      toast.error('请至少保留一个服药时间');
      return;
    }
    upsert('medications', { ...draft, times, updatedAt: nowStamps().updatedAt });
    setDraft(null);
    toast.success('药品已保存');
  };

  const confirmDelete = () => {
    if (!deleting) return;
    remove('medications', deleting.id);
    for (const log of state.medLogs) {
      if (log.medicationId === deleting.id) remove('medLogs', log.id);
    }
    setDeleting(null);
  };

  const setTime = (idx: number, value: string) => {
    if (!draft) return;
    const times = [...draft.times];
    times[idx] = value;
    setDraft({ ...draft, times });
  };

  return (
    <Card>
      <CardTitle className="flex items-center gap-2">
        <Pill size={22} /> 用药与服药打卡
      </CardTitle>
      <p className="mb-[var(--gap)] text-[var(--fs-sm)] text-[var(--muted-foreground)]">
        应用内打卡为准；系统级通知需在安卓真机验证，后台准时送达不作承诺。
      </p>

      <div className="mb-[var(--gap)] grid grid-cols-2 gap-[var(--gap)]">
        <div className="rounded-[var(--radius)] bg-[var(--muted)] p-[var(--card-pad)]">
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">今日已服</p>
          <p className="mt-1 text-[var(--fs-xl)] font-bold tabular-nums">
            {todayTaken}
            <span className="text-[var(--fs-sm)] font-normal text-[var(--muted-foreground)]">
              / {slots.length} 次
            </span>
          </p>
        </div>
        <div className="rounded-[var(--radius)] bg-[var(--muted)] p-[var(--card-pad)]">
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">近 7 天完成率</p>
          <p className="mt-1 text-[var(--fs-xl)] font-bold tabular-nums">
            {recent.rate === null ? '暂无记录' : `${Math.round(recent.rate * 100)}%`}
          </p>
        </div>
      </div>

      {slots.length === 0 && state.medications.length === 0 ? (
        <EmptyState icon={Pill} title="暂无用药计划" hint="添加药品后可在此进行今日服药打卡" />
      ) : (
        <div className="flex flex-col gap-[var(--gap)]">
          {slots.map((slot) => {
            const result = slot.log?.result;
            return (
              <div
                key={`${slot.med.id}-${slot.time}`}
                className="rounded-[var(--radius)] border border-[var(--card-border)] bg-[var(--muted)] p-[var(--card-pad)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[var(--fs-md)] font-semibold">{slot.med.name}</p>
                    <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                      <Clock size={14} className="mr-1 inline" />
                      {slot.time}
                      {slot.med.dosage ? ` · ${slot.med.dosage}` : ''}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'rounded-[var(--radius)] px-2 py-1 text-[var(--fs-sm)] font-medium',
                      result === 'taken'
                        ? 'bg-[var(--income)] text-white'
                        : result === 'skipped'
                          ? 'text-[var(--muted-foreground)]'
                          : 'text-[var(--warn-amber)]',
                    )}
                  >
                    {result ? RESULT_LABEL[result] : '待服用'}
                  </span>
                </div>
                <div className="mt-[var(--gap)] grid grid-cols-3 gap-[var(--gap)]">
                  <AppButton variant="primary" size="md" onClick={() => mark(slot, 'taken')}>
                    <Check size={18} /> 已服用
                  </AppButton>
                  <AppButton variant="outline" size="md" onClick={() => mark(slot, 'remind_later')}>
                    <Clock size={18} /> 稍后
                  </AppButton>
                  <AppButton variant="ghost" size="md" onClick={() => mark(slot, 'skipped')}>
                    <SkipForward size={18} /> 跳过
                  </AppButton>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {state.medications.length > 0 && (
        <div className="mt-[var(--gap)] flex flex-col gap-2">
          {state.medications.map((med) => (
            <div
              key={med.id}
              className="flex items-center justify-between gap-2 text-[var(--fs-sm)] text-[var(--muted-foreground)]"
            >
              <span>
                {med.name} · {med.times.join('、')}
                {med.remindEnabled ? ' · 提醒开启' : ' · 提醒关闭'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="编辑药品"
                  onClick={() => setDraft({ ...med })}
                  className="lf-control p-2"
                >
                  <Edit3 size={18} />
                </button>
                <button
                  type="button"
                  aria-label="删除药品"
                  onClick={() => setDeleting(med)}
                  className="lf-control p-2 text-[var(--expense)]"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-[var(--gap)]">
        <AppButton variant="primary" size="lg" onClick={() => setDraft(blankMed())} className="w-full">
          <Plus size={20} /> 添加药品
        </AppButton>
      </div>

      <Sheet open={draft !== null} onClose={() => setDraft(null)} title="药品信息">
        {draft && (
          <div className="flex flex-col gap-[var(--gap)]">
            <div>
              <Label>药品名称</Label>
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="如：降压药"
              />
            </div>
            <div>
              <Label>剂量（如 1 片 / 5ml，可留空）</Label>
              <Input
                value={draft.dosage}
                onChange={(e) => setDraft({ ...draft, dosage: e.target.value })}
              />
            </div>
            <div>
              <Label>每日服药时间</Label>
              <div className="flex flex-col gap-2">
                {draft.times.map((t, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      type="time"
                      value={t}
                      onChange={(e) => setTime(idx, e.target.value)}
                      className="flex-1"
                    />
                    <button
                      type="button"
                      aria-label="删除时间"
                      onClick={() =>
                        setDraft({ ...draft, times: draft.times.filter((_, i) => i !== idx) })
                      }
                      className="lf-control p-2 text-[var(--expense)]"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ))}
                <AppButton
                  variant="outline"
                  size="md"
                  onClick={() => setDraft({ ...draft, times: [...draft.times, '20:00'] })}
                >
                  <Plus size={18} /> 添加时间
                </AppButton>
              </div>
            </div>
            <button
              type="button"
              className="lf-control flex items-center justify-between rounded-[var(--radius)] border border-[var(--border)] bg-white px-4"
              onClick={() => setDraft({ ...draft, remindEnabled: !draft.remindEnabled })}
            >
              <span className="text-[var(--fs-base)]">系统提醒（需真机验证）</span>
              <span className="text-[var(--fs-sm)] font-medium">
                {draft.remindEnabled ? '已开启' : '已关闭'}
              </span>
            </button>
            <div>
              <Label>备注（可留空）</Label>
              <Textarea
                rows={3}
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </div>
            <AppButton variant="primary" size="lg" onClick={save}>
              保存药品
            </AppButton>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={deleting !== null}
        title="删除药品"
        description="删除后该药品及其全部服药打卡记录将一并移除，确定继续吗？"
        confirmText="删除"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Card>
  );
}
