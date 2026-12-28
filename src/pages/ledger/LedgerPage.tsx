import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { useApp } from '@/store/AppContext';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Modal } from '@/components/ui/modal';
import { BigMoney } from '@/components/ui/big-money';
import { Label, Input, Select } from '@/components/ui/field';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatDateSafe,
  formatDateTimeSafe,
  todayDate,
} from '@/lib/format';
import type { Transaction, TxType } from '@/types';
import { TxFormSheet } from './components/TxFormSheet';
import { cn } from '@/lib/utils';

type TypeFilter = 'all' | TxType;
type DateFilter = 'all' | 'today' | 'week' | 'month' | 'custom';

interface Filters {
  type: TypeFilter;
  category: string;
  date: DateFilter;
  start: string;
  end: string;
  keyword: string;
}

const EMPTY_FILTERS: Filters = {
  type: 'all',
  category: 'all',
  date: 'all',
  start: '',
  end: '',
  keyword: '',
};

function inRange(day: string, f: Filters): boolean {
  if (f.date === 'all') return true;
  if (f.date === 'today') return day === todayDate();
  const today = new Date();
  if (f.date === 'week') {
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay());
    return day >= formatDateSafe(start.toISOString()) && day <= formatDateSafe(today.toISOString());
  }
  if (f.date === 'month') return day.slice(0, 7) === todayDate().slice(0, 7);
  if (f.date === 'custom') {
    if (f.start && day < f.start) return false;
    if (f.end && day > f.end) return false;
    return true;
  }
  return true;
}

export function LedgerPage() {
  const location = useLocation();
  const { state, remove } = useApp();

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [prefillType, setPrefillType] = useState<TxType>('expense');

  // 从今日页跳转时读取预填类型
  useEffect(() => {
    const st = location.state as { prefillType?: TxType } | null;
    if (st?.prefillType) {
      setPrefillType(st.prefillType);
      setFormOpen(true);
    }
  }, [location.state]);

  const categoryOptions = useMemo(() => {
    const base = filters.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    return ['all', ...base];
  }, [filters.type]);

  const filtered = useMemo(() => {
    const kw = filters.keyword.trim().toLowerCase();
    return [...state.transactions]
      .filter((tx) => {
        if (filters.type !== 'all' && tx.type !== filters.type) return false;
        if (filters.category !== 'all' && tx.category !== filters.category) return false;
        const day = formatDateSafe(tx.occurredAt);
        if (!inRange(day, filters)) return false;
        if (kw) {
          const hay = `${tx.merchant} ${tx.note} ${tx.category} ${tx.subCategory}`.toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [state.transactions, filters]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, balance: income - expense };
  }, [filtered]);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (tx: Transaction) => {
    setEditing(tx);
    setFormOpen(true);
  };

  const confirmDelete = () => {
    if (!deleting) return;
    remove('transactions', deleting.id);
    setDeleting(null);
  };

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      <Card>
        <CardHeader>
          <CardTitle>筛选条件</CardTitle>
        </CardHeader>
        <div className="flex flex-col gap-[var(--gap)]">
          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <div>
              <Label htmlFor="f-type">类型</Label>
              <Select
                id="f-type"
                value={filters.type}
                onChange={(e) => set({ type: e.target.value as TypeFilter, category: 'all' })}
              >
                <option value="all">全部</option>
                <option value="expense">支出</option>
                <option value="income">收入</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="f-category">分类</Label>
              <Select
                id="f-category"
                value={filters.category}
                onChange={(e) => set({ category: e.target.value })}
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c === 'all' ? '全部分类' : c}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <div>
              <Label htmlFor="f-date">日期范围</Label>
              <Select
                id="f-date"
                value={filters.date}
                onChange={(e) => set({ date: e.target.value as DateFilter })}
              >
                <option value="all">全部时间</option>
                <option value="today">今天</option>
                <option value="week">本周</option>
                <option value="month">本月</option>
                <option value="custom">自定义区间</option>
              </Select>
            </div>
            <div className="flex items-end">
              <AppButton size="sm" variant="ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
                重置筛选
              </AppButton>
            </div>
          </div>

          {filters.date === 'custom' && (
            <div className="grid grid-cols-2 gap-[var(--gap)]">
              <div>
                <Label htmlFor="f-start">开始日期</Label>
                <Input
                  id="f-start"
                  type="date"
                  value={filters.start}
                  onChange={(e) => set({ start: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="f-end">结束日期</Label>
                <Input
                  id="f-end"
                  type="date"
                  value={filters.end}
                  onChange={(e) => set({ end: e.target.value })}
                />
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="f-keyword">关键词（商家 / 备注 / 分类）</Label>
            <div className="flex items-center gap-2">
              <Search size={20} className="text-[var(--muted-foreground)]" />
              <Input
                id="f-keyword"
                placeholder="输入关键词搜索"
                value={filters.keyword}
                onChange={(e) => set({ keyword: e.target.value })}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* 汇总 */}
      <div className="grid grid-cols-3 gap-[var(--gap)]">
        <div className="rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]">
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">收入</p>
          <BigMoney amount={totals.income} type="income" />
        </div>
        <div className="rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]">
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">支出</p>
          <BigMoney amount={totals.expense} type="expense" />
        </div>
        <div className="rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]">
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">结余</p>
          <BigMoney amount={totals.balance} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>收支明细（{filtered.length} 条）</CardTitle>
          <AppButton size="sm" variant="primary" onClick={openNew}>
            <Plus size={18} /> 记一笔
          </AppButton>
        </CardHeader>
        {filtered.length === 0 ? (
          <EmptyState icon={Wallet} title="没有符合条件的记录" hint="调整筛选条件，或点上方「记一笔」新增" />
        ) : (
          <div className="flex flex-col gap-[var(--gap)]">
            {filtered.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center gap-[var(--gap)] rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]"
              >
                {tx.receiptImage && (
                  <button
                    type="button"
                    aria-label="查看小票"
                    onClick={() => setPreview(tx.receiptImage)}
                    className="lf-control shrink-0 overflow-hidden rounded-[var(--radius)] border border-[var(--card-border)]"
                  >
                    <img src={tx.receiptImage} alt="小票" className="h-16 w-16 object-cover" />
                  </button>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[var(--fs-md)] font-semibold">
                    {tx.category}
                    {tx.subCategory ? ` · ${tx.subCategory}` : ''}
                  </span>
                  <span className="truncate text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                    {tx.merchant || '未填来源'} · {formatDateTimeSafe(tx.occurredAt)}
                  </span>
                  {tx.note && (
                    <span className="truncate text-[var(--fs-sm)] text-[var(--muted-foreground)]">备注：{tx.note}</span>
                  )}
                  {tx.barcode && (
                    <span className="truncate text-[var(--fs-xs)] text-[var(--muted-foreground)]">
                      条码：<span className="tabular-nums">{tx.barcode}</span>
                    </span>
                  )}
                  {tx.evidenceKind === 'weigh_label' && tx.weight !== null && (
                    <span className="truncate text-[var(--fs-xs)] text-[var(--muted-foreground)] tabular-nums">
                      称重 {tx.weight}{tx.weightUnit}
                      {tx.unitPrice !== null ? ` × ${tx.unitPrice}元/${tx.priceUnit}` : ''}
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <BigMoney amount={tx.amount} type={tx.type} />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-label="编辑记录"
                      onClick={() => openEdit(tx)}
                      className="lf-control p-2 text-[var(--muted-foreground)]"
                    >
                      <Pencil size={20} />
                    </button>
                    <button
                      type="button"
                      aria-label="删除记录"
                      onClick={() => setDeleting(tx)}
                      className="lf-control p-2 text-[var(--expense)]"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <TxFormSheet
        open={formOpen}
        editing={editing}
        prefillType={prefillType}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />

      <Modal open={preview !== null} onClose={() => setPreview(null)} title="小票照片">
        {preview && <img src={preview} alt="小票大图" className="w-full rounded-[var(--radius)]" />}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="删除收支记录"
        description="删除后该条金额、分类和小票照片将不再显示，且无法恢复。确定删除吗？"
        confirmText="删除"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
