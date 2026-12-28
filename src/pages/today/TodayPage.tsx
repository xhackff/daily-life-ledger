import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  CalendarCheck,
  Droplets,
  HeartPulse,
  Package,
  Pencil,
  Trash2,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/store/AppContext';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { BigMoney } from '@/components/ui/big-money';
import {
  formatDateSafe,
  formatDateTimeSafe,
  minutesToHours,
  PAY_STATUS_LABEL,
  todayDate,
} from '@/lib/format';
import type { Order, PayStatus, Transaction, WorkCheckin } from '@/types';
import { CheckinFormSheet } from './components/CheckinFormSheet';
import { cn } from '@/lib/utils';

const STATUS_ICON: Record<PayStatus, typeof CalendarCheck> = {
  paid: CalendarCheck,
  partial: Wallet,
  unpaid: Briefcase,
};

function orderPickupRank(a: Order, b: Order): number {
  const aKey = a.arrivedAt ?? a.deadlineAt ?? '';
  const bKey = b.arrivedAt ?? b.deadlineAt ?? '';
  return aKey.localeCompare(bKey);
}

export function TodayPage() {
  const navigate = useNavigate();
  const { state, remove, loaded } = useApp();

  const [checkinOpen, setCheckinOpen] = useState(false);
  const [editingCheckin, setEditingCheckin] = useState<WorkCheckin | null>(null);
  const [deletingCheckin, setDeletingCheckin] = useState<WorkCheckin | null>(null);

  const today = todayDate();
  const monthPrefix = today.slice(0, 7);

  const { todayIncome, todayExpense, todayBalance, monthIncome, monthExpense } = useMemo(() => {
    let ti = 0;
    let te = 0;
    let mi = 0;
    let me = 0;
    for (const tx of state.transactions) {
      const day = formatDateSafe(tx.occurredAt);
      const month = day.slice(0, 7);
      if (tx.type === 'income') {
        if (day === today) ti += tx.amount;
        if (month === monthPrefix) mi += tx.amount;
      } else {
        if (day === today) te += tx.amount;
        if (month === monthPrefix) me += tx.amount;
      }
    }
    return {
      todayIncome: ti,
      todayExpense: te,
      todayBalance: ti - te,
      monthIncome: mi,
      monthExpense: me,
    };
  }, [state.transactions, today, monthPrefix]);

  const recentTx = useMemo(
    () =>
      [...state.transactions]
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .slice(0, 5),
    [state.transactions],
  );

  const pendingOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === 'await_pickup')
        .sort(orderPickupRank)
        .slice(0, 3),
    [state.orders],
  );

  const checkinsToday = useMemo(
    () =>
      [...state.workCheckins]
        .filter((w) => w.date === today)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [state.workCheckins, today],
  );

  const openNewCheckin = () => {
    setEditingCheckin(null);
    setCheckinOpen(true);
  };

  const openEditCheckin = (item: WorkCheckin) => {
    setEditingCheckin(item);
    setCheckinOpen(true);
  };

  const confirmDeleteCheckin = () => {
    if (!deletingCheckin) return;
    remove('workCheckins', deletingCheckin.id);
    toast.success('打卡记录已删除');
    setDeletingCheckin(null);
  };

  const goTxForm = (type: 'expense' | 'income') => {
    // 账本页表单通过 location state 预填类型；无 state 时默认支出
    navigate('/ledger', { state: { prefillType: type } });
  };

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      {/* 今日概览 */}
      <Card>
        <CardHeader>
          <CardTitle>今日概览</CardTitle>
        </CardHeader>
        <div className="grid grid-cols-3 gap-[var(--gap)]">
          <div className="flex flex-col gap-1">
            <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">今日收入</span>
            <BigMoney amount={todayIncome} type="income" />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">今日支出</span>
            <BigMoney amount={todayExpense} type="expense" />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">今日结余</span>
            <BigMoney amount={todayBalance} />
          </div>
        </div>
        <div className="mt-[var(--gap)] grid grid-cols-2 gap-[var(--gap)] border-t border-[var(--card-border)] pt-[var(--gap)]">
          <div className="flex flex-col gap-1">
            <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">本月累计收入</span>
            <span className="text-[var(--fs-lg)] font-bold tabular-nums text-[var(--income)]">
              ¥{monthIncome.toFixed(2)}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">本月累计支出</span>
            <span className="text-[var(--fs-lg)] font-bold tabular-nums text-[var(--expense)]">
              ¥{monthExpense.toFixed(2)}
            </span>
          </div>
        </div>
      </Card>

      {/* 快捷操作 */}
      <div className="grid grid-cols-2 gap-[var(--gap)]">
        <AppButton size="lg" variant="primary" onClick={() => goTxForm('expense')}>
          <ArrowUpRight size={22} />
          记一笔支出
        </AppButton>
        <AppButton size="lg" variant="secondary" onClick={() => goTxForm('income')}>
          <ArrowDownLeft size={22} />
          记一笔收入
        </AppButton>
        <AppButton size="lg" variant="outline" onClick={openNewCheckin}>
          <Briefcase size={22} />
          上班打卡
        </AppButton>
        <AppButton size="lg" variant="outline" onClick={() => navigate('/health')}>
          <HeartPulse size={22} />
          记血压
        </AppButton>
        <AppButton size="lg" variant="outline" className="col-span-2" onClick={() => navigate('/health')}>
          <Droplets size={22} />
          喝水 +100ml
        </AppButton>
      </div>

      {/* 日结打卡 */}
      <Card>
        <CardHeader>
          <CardTitle>今日日结打卡</CardTitle>
          <AppButton size="sm" variant="ghost" onClick={openNewCheckin}>
            新增
          </AppButton>
        </CardHeader>
        {checkinsToday.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="今天还没有打卡记录"
            hint="点上方「上班打卡」记录班次、工时和日结金额"
          />
        ) : (
          <div className="flex flex-col gap-[var(--gap)]">
            {checkinsToday.map((item) => {
              const StatusIcon = STATUS_ICON[item.payStatus];
              return (
                <div
                  key={item.id}
                  className="rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]"
                >
                  <div className="flex items-start justify-between gap-[var(--gap)]">
                    <div className="flex flex-col gap-1">
                      <span className="text-[var(--fs-md)] font-semibold">{item.shiftName}</span>
                      <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                        {item.clockIn ?? '—'} 至 {item.clockOut ?? '—'} · 工时 {minutesToHours(item.workMinutes)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[var(--fs-sm)]">
                        <StatusIcon size={16} />
                        {PAY_STATUS_LABEL[item.payStatus]} · {item.paymentMethod}
                      </span>
                      {item.note && (
                        <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">备注：{item.note}</span>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <BigMoney amount={item.amount} type="income" />
                      <div className="flex gap-1">
                        <button
                          type="button"
                          aria-label="编辑打卡"
                          onClick={() => openEditCheckin(item)}
                          className="lf-control p-2 text-[var(--muted-foreground)]"
                        >
                          <Pencil size={20} />
                        </button>
                        <button
                          type="button"
                          aria-label="删除打卡"
                          onClick={() => setDeletingCheckin(item)}
                          className="lf-control p-2 text-[var(--expense)]"
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* 最近收支 */}
      <Card>
        <CardHeader>
          <CardTitle>最近收支</CardTitle>
          <AppButton size="sm" variant="ghost" onClick={() => navigate('/ledger')}>
            全部
          </AppButton>
        </CardHeader>
        {recentTx.length === 0 ? (
          <EmptyState icon={Wallet} title="还没有收支记录" hint="从上方快捷按钮记第一笔" />
        ) : (
          <div className="flex flex-col gap-[var(--gap)]">
            {recentTx.map((tx) => (
              <TxRow key={tx.id} tx={tx} />
            ))}
          </div>
        )}
      </Card>

      {/* 待取件提醒 */}
      <Card>
        <CardHeader>
          <CardTitle>待取件提醒</CardTitle>
          <AppButton size="sm" variant="ghost" onClick={() => navigate('/orders')}>
            去订单
          </AppButton>
        </CardHeader>
        {pendingOrders.length === 0 ? (
          <EmptyState icon={Package} title="暂无待取件" hint="快递到达驿站后会在这里提醒" />
        ) : (
          <div className="flex flex-col gap-[var(--gap)]">
            {pendingOrders.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => navigate('/orders')}
                className={cn(
                  'flex items-center justify-between gap-[var(--gap)] rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)] text-left',
                  'lf-control',
                )}
              >
                <div className="flex flex-col gap-1">
                  <span className="text-[var(--fs-md)] font-semibold">{order.title || order.platform}</span>
                  <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                    {order.station || '驿站待填'}
                    {order.deadlineAt ? ` · 截止 ${formatDateTimeSafe(order.deadlineAt)}` : ''}
                  </span>
                </div>
                <span className="text-[var(--fs-lg)] font-bold tabular-nums text-[var(--primary)]">
                  {order.pickupCode || '—'}
                </span>
              </button>
            ))}
          </div>
        )}
      </Card>

      <CheckinFormSheet
        open={checkinOpen}
        editing={editingCheckin}
        onClose={() => {
          setCheckinOpen(false);
          setEditingCheckin(null);
        }}
      />

      <ConfirmDialog
        open={deletingCheckin !== null}
        title="删除打卡记录"
        description="删除后该条班次、工时和日结金额将不再显示，且无法恢复。确定删除吗？"
        confirmText="删除"
        danger
        onConfirm={confirmDeleteCheckin}
        onCancel={() => setDeletingCheckin(null)}
      />

      {!loaded && (
        <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">数据加载中…</p>
      )}
    </div>
  );
}

function TxRow({ tx }: { tx: Transaction }) {
  return (
    <div className="flex items-center justify-between gap-[var(--gap)] rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]">
      <div className="flex flex-col gap-1">
        <span className="text-[var(--fs-md)] font-semibold">
          {tx.category}
          {tx.subCategory ? ` · ${tx.subCategory}` : ''}
        </span>
        <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          {tx.merchant || '未填来源'} · {formatDateTimeSafe(tx.occurredAt)}
        </span>
      </div>
      <BigMoney amount={tx.amount} type={tx.type} />
    </div>
  );
}
