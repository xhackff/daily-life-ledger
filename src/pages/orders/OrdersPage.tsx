import { useMemo, useState } from 'react';
import { Plus, Search, PackageOpen } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/store/AppContext';
import type { Order, OrderStatus, ShopPlatform } from '@/types';
import { ORDER_STATUS_LABEL, formatDateSafe, nowISO } from '@/lib/format';
import { cancelAllNotifications } from '@/lib/services';
import { Card, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Select } from '@/components/ui/field';
import { OrderCard } from './components/OrderCard';
import { OrderListItem } from './components/OrderListItem';
import { OrderFormSheet } from './components/OrderFormSheet';
import { SHOP_PLATFORMS } from './components/statusMeta';

const STATUS_ORDER: OrderStatus[] = [
  'pending_shipment',
  'shipped',
  'await_pickup',
  'pickedup',
  'returned',
  'aftersale',
];

function timeOrEnd(iso: string | null | undefined): number {
  return iso ? new Date(iso).getTime() : Number.POSITIVE_INFINITY;
}

function orderTime(o: Order): number {
  return new Date(o.arrivedAt ?? o.orderedAt ?? o.createdAt).getTime();
}

export function OrdersPage() {
  const { state, loaded, upsert } = useApp();
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | ShopPlatform>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);

  const awaiting = useMemo(() => {
    return state.orders
      .filter((o) => o.status === 'await_pickup')
      .sort(
        (a, b) =>
          timeOrEnd(a.arrivedAt) - timeOrEnd(b.arrivedAt) ||
          timeOrEnd(a.deadlineAt) - timeOrEnd(b.deadlineAt),
      );
  }, [state.orders]);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return state.orders
      .filter((o) => (statusFilter === 'all' ? true : o.status === statusFilter))
      .filter((o) => (platformFilter === 'all' ? true : o.platform === platformFilter))
      .filter((o) => {
        if (!dateFilter) return true;
        return (
          formatDateSafe(o.orderedAt) === dateFilter ||
          formatDateSafe(o.arrivedAt) === dateFilter ||
          formatDateSafe(o.shippedAt) === dateFilter
        );
      })
      .filter((o) => {
        if (!kw) return true;
        const hay = [
          o.title,
          o.spec,
          o.platform,
          o.pickupCode,
          o.station,
          o.orderNo,
          o.expressNo,
          o.expressCompany,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(kw);
      })
      .sort((a, b) => orderTime(b) - orderTime(a));
  }, [state.orders, statusFilter, platformFilter, dateFilter, keyword]);

  const grouped = useMemo(() => {
    return STATUS_ORDER.map((s) => ({
      status: s,
      items: filtered.filter((o) => o.status === s),
    })).filter((g) => g.items.length > 0);
  }, [filtered]);

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(order: Order) {
    setEditing(order);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  function handlePickedup(order: Order) {
    const next: Order = { ...order, status: 'pickedup', updatedAt: nowISO() };
    upsert('orders', next);
    // 当前服务封装仅提供取消全部待发通知；取件完成后清理本地待发提醒（v1 限制见交付报告）
    void cancelAllNotifications();
    toast.success('已标记为已取件');
  }

  if (!loaded) {
    return (
      <Card>
        <EmptyState icon={PackageOpen} title="数据加载中…" hint="请稍候，正在读取本机台账记录。" />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      <div className="flex items-center justify-between gap-[var(--gap)]">
        <p className="text-[var(--fs-base)] text-[var(--muted-foreground)]">
          共 {state.orders.length} 条订单 · 待取件 {awaiting.length} 条
        </p>
        <AppButton variant="primary" size="lg" onClick={openNew}>
          <Plus size={20} aria-hidden />
          新增订单
        </AppButton>
      </div>

      {/* 待取件卡片区 */}
      <Card>
        <CardTitle>待取件</CardTitle>
        {awaiting.length === 0 ? (
          <EmptyState
            icon={PackageOpen}
            title="暂无待取件订单"
            hint="订单到达驿站后会显示在这里，方便现场查看取件码和驿站位置。"
          />
        ) : (
          <div className="flex flex-col gap-[var(--gap)]">
            {awaiting.map((order) => (
              <OrderCard key={order.id} order={order} onMarkPickedup={handlePickedup} onOpen={openEdit} />
            ))}
          </div>
        )}
      </Card>

      {/* 筛选与搜索 */}
      <Card className="flex flex-col gap-[var(--gap)]">
        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Select
              aria-label="按状态筛选"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
            >
              <option value="all">全部状态</option>
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {ORDER_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Select
              aria-label="按平台筛选"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'all' | ShopPlatform)}
            >
              <option value="all">全部平台</option>
              {SHOP_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <Input
            type="date"
            aria-label="按日期筛选"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
          <div className="relative">
            <Search
              size={20}
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]"
            />
            <Input
              aria-label="关键词搜索"
              className="pl-10"
              placeholder="商品 / 取件码 / 驿站 / 单号"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
        </div>
      </Card>

      {/* 全部订单列表（按状态分组） */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={PackageOpen}
            title="没有符合条件的订单"
            hint="可调整筛选条件，或点击右上角「新增订单」手动录入。"
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-[var(--gap)]">
          {grouped.map((group) => (
            <section key={group.status} className="flex flex-col gap-[var(--gap)]">
              <div className="flex items-center gap-2 px-1">
                <span className="text-[var(--fs-md)] font-semibold text-[var(--foreground)]">
                  {ORDER_STATUS_LABEL[group.status]}
                </span>
                <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)] tabular-nums">
                  {group.items.length}
                </span>
              </div>
              {group.items.map((order) => (
                <OrderListItem key={order.id} order={order} onOpen={openEdit} />
              ))}
            </section>
          ))}
        </div>
      )}

      {formOpen && <OrderFormSheet open={formOpen} editing={editing} onClose={closeForm} />}
    </div>
  );
}
