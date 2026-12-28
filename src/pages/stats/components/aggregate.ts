import {
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfDay,
  subDays,
} from 'date-fns';
import type { HealthBP, Transaction, TxType, WorkCheckin } from '@/types';

export type Dim = 'day' | 'week' | 'month' | 'all';

export interface Bucket {
  label: string;
  income: number;
  expense: number;
  balance: number;
}

/** 判断一条记录是否落在所选时间维度内 */
export function inRange(iso: string, dim: Dim): boolean {
  const d = parseISO(iso);
  const now = new Date();
  switch (dim) {
    case 'day':
      return isSameDay(d, now);
    case 'week':
      return d >= startOfDay(subDays(now, 6));
    case 'month':
      return isSameMonth(d, now);
    case 'all':
      return true;
  }
}

export function filterTxs(txs: Transaction[], dim: Dim): Transaction[] {
  return txs.filter((t) => inRange(t.occurredAt, dim));
}

/** 按所选维度生成收支趋势桶（收入 / 支出 / 结余） */
export function buildBuckets(txs: Transaction[], dim: Dim): Bucket[] {
  const filtered = filterTxs(txs, dim);

  if (dim === 'day') {
    const bucket: Bucket = { label: '今天', income: 0, expense: 0, balance: 0 };
    for (const t of filtered) {
      if (t.type === 'income') bucket.income += t.amount;
      else bucket.expense += t.amount;
    }
    bucket.balance = bucket.income - bucket.expense;
    return [bucket];
  }

  if (dim === 'all') {
    const byMonth = new Map<string, Bucket>();
    for (const t of filtered) {
      const label = format(parseISO(t.occurredAt), 'yyyy-MM');
      const b = byMonth.get(label) ?? { label, income: 0, expense: 0, balance: 0 };
      if (t.type === 'income') b.income += t.amount;
      else b.expense += t.amount;
      b.balance = b.income - b.expense;
      byMonth.set(label, b);
    }
    return [...byMonth.values()].sort((a, b) => a.label.localeCompare(b.label));
  }

  const days = dim === 'week' ? 7 : new Date().getDate();
  const buckets: Bucket[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(new Date(), i);
    buckets.push({ label: format(d, 'MM-dd'), income: 0, expense: 0, balance: 0 });
  }
  const index = new Map(buckets.map((b, idx) => [b.label, idx]));
  for (const t of filtered) {
    const label = format(parseISO(t.occurredAt), 'MM-dd');
    const idx = index.get(label);
    if (idx === undefined) continue;
    const b = buckets[idx];
    if (t.type === 'income') b.income += t.amount;
    else b.expense += t.amount;
    b.balance = b.income - b.expense;
  }
  return buckets;
}

/** 按分类汇总某一方向金额 */
export function categorySums(txs: Transaction[], type: TxType): Record<string, number> {
  const map: Record<string, number> = {};
  for (const t of txs) {
    if (t.type !== type) continue;
    map[t.category] = (map[t.category] ?? 0) + t.amount;
  }
  return map;
}

export interface BpSummary {
  count: number;
  avgSys: number | null;
  avgDia: number | null;
  avgPulse: number | null;
  maxSys: number;
  minSys: number;
}

export function summarizeBP(bps: HealthBP[]): BpSummary {
  if (bps.length === 0) {
    return { count: 0, avgSys: null, avgDia: null, avgPulse: null, maxSys: 0, minSys: 0 };
  }
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  const sys = bps.map((b) => b.systolic);
  const dia = bps.map((b) => b.diastolic);
  const pulses = bps.map((b) => b.pulse).filter((p): p is number => p !== null);
  return {
    count: bps.length,
    avgSys: avg(sys),
    avgDia: avg(dia),
    avgPulse: avg(pulses),
    maxSys: Math.max(...sys),
    minSys: Math.min(...sys),
  };
}

export function workSummary(checkins: WorkCheckin[]): { total: number; unpaid: number } {
  const total = checkins.reduce((s, c) => s + c.amount, 0);
  const unpaid = checkins
    .filter((c) => c.payStatus !== 'paid')
    .reduce((s, c) => s + c.amount, 0);
  return { total, unpaid };
}
