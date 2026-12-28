import { useMemo, useState } from 'react';
import { AlertTriangle, Edit3, HeartPulse, Plus, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { Card, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import { format, parseISO } from 'date-fns';
import { formatDateTimeSafe, nowISO } from '@/lib/format';
import type { BPArm, BPPeriod, HealthBP } from '@/types';
import { cn } from '@/lib/utils';
import { useChartFs } from './useChartFs';

const ARM_LABEL: Record<BPArm, string> = { left: '左臂', right: '右臂' };
const PERIOD_LABEL: Record<BPPeriod, string> = {
  morning: '晨起',
  evening: '睡前',
  after_exercise: '运动后',
  other: '其他',
};

type BpLevel = 'normal' | 'warn' | 'high';

function bpLevel(bp: Pick<HealthBP, 'systolic' | 'diastolic'>): BpLevel {
  if (bp.systolic >= 160 || bp.diastolic >= 100) return 'high';
  if (bp.systolic >= 140 || bp.diastolic >= 90) return 'warn';
  return 'normal';
}

function toLocalInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function blankDraft(): HealthBP {
  const now = nowISO();
  return {
    id: genId(),
    measuredAt: now,
    systolic: 0,
    diastolic: 0,
    pulse: null,
    arm: 'left',
    period: 'morning',
    note: '',
    createdAt: now,
    updatedAt: now,
  };
}

export function BpCard() {
  const { state, upsert, remove } = useApp();
  const chartFs = useChartFs();
  const [draft, setDraft] = useState<HealthBP | null>(null);
  const [deleting, setDeleting] = useState<HealthBP | null>(null);

  const records = useMemo(
    () =>
      [...state.healthBP].sort(
        (a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime(),
      ),
    [state.healthBP],
  );

  const trend = useMemo(() => {
    const asc = [...records].reverse().slice(-30);
    return asc.map((bp) => ({
      time: format(parseISO(bp.measuredAt), 'MM-dd HH:mm'),
      高压: bp.systolic,
      低压: bp.diastolic,
      心率: bp.pulse ?? undefined,
    }));
  }, [records]);

  const openNew = () => setDraft(blankDraft());
  const openEdit = (bp: HealthBP) => setDraft({ ...bp });

  const save = () => {
    if (!draft) return;
    const systolic = Number(draft.systolic);
    const diastolic = Number(draft.diastolic);
    if (!Number.isFinite(systolic) || systolic <= 0 || !Number.isFinite(diastolic) || diastolic <= 0) {
      toast.error('请填写有效的高压和低压数值');
      return;
    }
    const pulse = draft.pulse === null || Number(draft.pulse) === 0 ? null : Number(draft.pulse);
    upsert('healthBP', { ...draft, systolic, diastolic, pulse, updatedAt: nowStamps().updatedAt });
    setDraft(null);
    toast.success('血压记录已保存');
  };

  const confirmDelete = () => {
    if (deleting) remove('healthBP', deleting.id);
    setDeleting(null);
  };

  return (
    <Card>
      <CardTitle className="flex items-center gap-2">
        <HeartPulse size={22} /> 血压记录
      </CardTitle>
      <p className="mb-[var(--gap)] text-[var(--fs-sm)] text-[var(--muted-foreground)]">
        仅作个人备忘，不替代医生诊断；多次明显异常或伴有不适请及时就医。
      </p>

      {records.length === 0 ? (
        <EmptyState icon={HeartPulse} title="暂无血压记录" hint="点击下方按钮记录第一次血压测量" />
      ) : (
        <>
          <div className="mb-[var(--gap)]" style={{ height: '13rem' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
                <XAxis dataKey="time" tick={{ fontSize: chartFs }} />
                <YAxis tick={{ fontSize: chartFs }} />
                <Tooltip contentStyle={{ fontSize: chartFs }} />
                <Legend wrapperStyle={{ fontSize: chartFs }} />
                <Line type="monotone" dataKey="高压" stroke="var(--expense)" strokeWidth={2} />
                <Line type="monotone" dataKey="低压" stroke="var(--warn-amber)" strokeWidth={2} />
                <Line type="monotone" dataKey="心率" stroke="var(--income)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-col gap-[var(--gap)]">
            {records.map((bp) => {
              const level = bpLevel(bp);
              return (
                <div
                  key={bp.id}
                  className="rounded-[var(--radius)] border border-[var(--card-border)] bg-[var(--muted)] p-[var(--card-pad)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                      {formatDateTimeSafe(bp.measuredAt)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="编辑"
                        onClick={() => openEdit(bp)}
                        className="lf-control p-2 text-[var(--muted-foreground)]"
                      >
                        <Edit3 size={20} />
                      </button>
                      <button
                        type="button"
                        aria-label="删除"
                        onClick={() => setDeleting(bp)}
                        className="lf-control p-2 text-[var(--expense)]"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <span className="text-[var(--fs-xl)] font-bold tabular-nums">{bp.systolic}</span>
                    <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">高压</span>
                    <span className="text-[var(--fs-xl)] font-bold tabular-nums">{bp.diastolic}</span>
                    <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">低压</span>
                    {bp.pulse !== null && (
                      <>
                        <span className="text-[var(--fs-xl)] font-bold tabular-nums">{bp.pulse}</span>
                        <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">心率</span>
                      </>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[var(--fs-sm)]">
                    <span className="text-[var(--muted-foreground)]">{ARM_LABEL[bp.arm]}</span>
                    <span className="text-[var(--muted-foreground)]">{PERIOD_LABEL[bp.period]}</span>
                    {level !== 'normal' && (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-[var(--radius)] px-2 py-1 font-medium',
                          level === 'high' ? 'bg-[var(--expense)] text-white' : 'text-[var(--warn-amber)]',
                        )}
                      >
                        <AlertTriangle size={16} />
                        {level === 'high' ? '数值偏高，建议就医评估' : '数值偏高，请注意观察'}
                      </span>
                    )}
                  </div>
                  {bp.note && (
                    <p className="mt-1 text-[var(--fs-sm)] text-[var(--muted-foreground)]">备注：{bp.note}</p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="mt-[var(--gap)]">
        <AppButton variant="primary" size="lg" onClick={openNew} className="w-full">
          <Plus size={20} /> 记录血压
        </AppButton>
      </div>

      <Sheet open={draft !== null} onClose={() => setDraft(null)} title="血压记录">
        {draft && (
          <div className="flex flex-col gap-[var(--gap)]">
            <div>
              <Label>测量时间</Label>
              <Input
                type="datetime-local"
                value={toLocalInput(draft.measuredAt)}
                onChange={(e) => setDraft({ ...draft, measuredAt: new Date(e.target.value).toISOString() })}
              />
            </div>
            <div className="grid grid-cols-3 gap-[var(--gap)]">
              <div>
                <Label>高压</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  value={draft.systolic || ''}
                  onChange={(e) => setDraft({ ...draft, systolic: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>低压</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  value={draft.diastolic || ''}
                  onChange={(e) => setDraft({ ...draft, diastolic: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>心率</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  value={draft.pulse ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, pulse: e.target.value === '' ? null : Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-[var(--gap)]">
              <div>
                <Label>手臂</Label>
                <Select
                  value={draft.arm}
                  onChange={(e) => setDraft({ ...draft, arm: e.target.value as BPArm })}
                >
                  <option value="left">左臂</option>
                  <option value="right">右臂</option>
                </Select>
              </div>
              <div>
                <Label>测量时段</Label>
                <Select
                  value={draft.period}
                  onChange={(e) => setDraft({ ...draft, period: e.target.value as BPPeriod })}
                >
                  <option value="morning">晨起</option>
                  <option value="evening">睡前</option>
                  <option value="after_exercise">运动后</option>
                  <option value="other">其他</option>
                </Select>
              </div>
            </div>
            <div>
              <Label>备注（服药、头晕、休息状态等，可留空）</Label>
              <Textarea
                rows={3}
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </div>
            <AppButton variant="primary" size="lg" onClick={save}>
              保存记录
            </AppButton>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={deleting !== null}
        title="删除血压记录"
        description="删除后无法恢复，确定删除这条记录吗？"
        confirmText="删除"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Card>
  );
}
