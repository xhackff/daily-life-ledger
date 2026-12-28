import { useMemo, useState } from 'react';
import { Card, CardTitle } from '@/components/ui/card';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { useApp } from '@/store/AppContext';
import {
  buildBuckets,
  categorySums,
  filterTxs,
  inRange,
  summarizeBP,
  workSummary,
  type Dim,
} from './components/aggregate';
import { TrendChart } from './components/TrendChart';
import { PieCard, type Slice } from './components/PieCard';
import { BpTrend } from './components/BpTrend';
import { ExpenseBar } from './components/ExpenseBar';
import { BackupCard } from './components/BackupCard';
import { formatMoney, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/format';
import { cn } from '@/lib/utils';

const DIMS: { value: Dim; label: string }[] = [
  { value: 'day', label: '日' },
  { value: 'week', label: '周' },
  { value: 'month', label: '月' },
  { value: 'all', label: '全部' },
];

export function StatsPage() {
  const { state, loaded } = useApp();
  const [dim, setDim] = useState<Dim>('week');

  const txs = useMemo(() => filterTxs(state.transactions, dim), [state.transactions, dim]);
  const buckets = useMemo(() => buildBuckets(state.transactions, dim), [state.transactions, dim]);

  const totalIncome = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;

  const days =
    dim === 'day' ? 1 : dim === 'week' ? 7 : dim === 'month' ? new Date().getDate() : Math.max(buckets.length, 1);
  const dailyAvg = totalExpense / days;

  const checkins = useMemo(
    () => state.workCheckins.filter((c) => inRange(c.date, dim)),
    [state.workCheckins, dim],
  );
  const work = workSummary(checkins);

  const bps = useMemo(
    () => state.healthBP.filter((b) => inRange(b.measuredAt, dim)),
    [state.healthBP, dim],
  );
  const bp = summarizeBP(bps);

  const expenseCat = categorySums(txs, 'expense');
  const incomeCat = categorySums(txs, 'income');
  const expenseSlices: Slice[] = EXPENSE_CATEGORIES.filter(
    (c) => (expenseCat[c] ?? 0) > 0,
  ).map((name) => ({ name, value: expenseCat[name] }));
  const incomeSlices: Slice[] = INCOME_CATEGORIES.filter(
    (c) => (incomeCat[c] ?? 0) > 0,
  ).map((name) => ({ name, value: incomeCat[name] }));

  const topExpense = Object.entries(expenseCat).sort((a, b) => b[1] - a[1])[0];
  const meal = expenseCat['餐饮'] ?? 0;
  const traffic = expenseCat['交通'] ?? 0;
  const market = expenseCat['超市'] ?? 0;

  const hasAnyData = txs.length > 0 || checkins.length > 0 || bps.length > 0;

  if (!loaded) {
    return <p className="py-10 text-center text-[var(--fs-base)]">数据加载中…</p>;
  }

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      {/* 时间维度切换 */}
      <div className="grid grid-cols-4 gap-[var(--gap)]">
        {DIMS.map((d) => (
          <button
            key={d.value}
            type="button"
            onClick={() => setDim(d.value)}
            className={cn(
              'lf-control rounded-[var(--radius)] border text-[var(--fs-md)] font-medium',
              dim === d.value
                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                : 'border-[var(--border)] bg-white text-[var(--foreground)]',
            )}
          >
            {d.label}
          </button>
        ))}
      </div>

      {!hasAnyData ? (
        <EmptyState title="暂无统计数据" hint="记录收支、日结打卡或血压后，这里会自动生成图表与小结" />
      ) : (
        <>
          {/* 汇总卡片 */}
          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <StatCard label="总收入" value={formatMoney(totalIncome)} />
            <StatCard label="总支出" value={formatMoney(totalExpense)} />
            <StatCard label="净结余" value={formatMoney(balance)} />
            <StatCard label="日均支出" value={formatMoney(dailyAvg)} sub={`按 ${days} 天计算`} />
            <StatCard label="未结工资" value={formatMoney(work.unpaid)} sub="未结 / 部分结算合计" />
            <StatCard
              label="血压平均值"
              value={bp.avgSys !== null ? `${Math.round(bp.avgSys)} / ${Math.round(bp.avgDia ?? 0)}` : '暂无记录'}
              sub={bp.avgPulse !== null ? `心率 ${Math.round(bp.avgPulse)}` : 'mmHg 高压 / 低压'}
            />
          </div>

          {/* 收支趋势折线 */}
          {txs.length > 0 && (
            <Card>
              <CardTitle>收入 · 支出 · 结余趋势</CardTitle>
              <div style={{ height: '13rem' }}>
                <TrendChart buckets={buckets} />
              </div>
            </Card>
          )}

          {/* 分类占比环形图 */}
          {(expenseSlices.length > 0 || incomeSlices.length > 0) && (
            <Card>
              <div className="grid grid-cols-1 gap-[var(--gap)]">
                {expenseSlices.length > 0 && (
                  <PieCard title="支出分类占比" slices={expenseSlices} total={totalExpense} />
                )}
                {incomeSlices.length > 0 && (
                  <PieCard title="收入来源占比" slices={incomeSlices} total={totalIncome} />
                )}
              </div>
            </Card>
          )}

          {/* 每日支出柱状对比 */}
          {buckets.some((b) => b.expense > 0) && (
            <Card>
              <CardTitle>每日支出对比</CardTitle>
              <ExpenseBar buckets={buckets} />
            </Card>
          )}

          {/* 血压趋势 */}
          {bps.length > 0 && (
            <Card>
              <CardTitle>血压趋势（个人备忘，不构成医疗诊断）</CardTitle>
              <BpTrend records={bps} />
            </Card>
          )}

          {/* 自动文字小结 */}
          <Card>
            <CardTitle>本期小结</CardTitle>
            <div className="flex flex-col gap-2 text-[var(--fs-base)]">
              {topExpense && (
                <p>
                  支出最多的分类：{topExpense[0]}（{formatMoney(topExpense[1])}）。
                </p>
              )}
              <p>
                餐饮 {formatMoney(meal)} · 交通 {formatMoney(traffic)} · 超市 {formatMoney(market)}。
              </p>
              <p>
                {balance >= 0
                  ? `本期结余 ${formatMoney(balance)}。`
                  : `本期超支 ${formatMoney(-balance)}。`}
              </p>
              <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                以上仅为本机记录归纳；血压相关内容不构成医疗诊断，如有不适请咨询医生。
              </p>
            </div>
          </Card>
        </>
      )}

      <BackupCard />
    </div>
  );
}
