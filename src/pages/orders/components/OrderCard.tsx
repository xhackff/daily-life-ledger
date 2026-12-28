import { MapPin, Clock3, CheckCheck } from 'lucide-react';
import type { Order } from '@/types';
import { formatMoney, formatDateTimeSafe } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { MaskedText } from '@/components/ui/masked-text';
import { ORDER_STATUS_ICON, ORDER_STATUS_LABEL } from './statusMeta';

interface OrderCardProps {
  order: Order;
  onMarkPickedup: (order: Order) => void;
  onOpen: (order: Order) => void;
}

/** 顶部「待取件」卡片：大号字展示商品、平台、取件码、驿站、截止时间 */
export function OrderCard({ order, onMarkPickedup, onOpen }: OrderCardProps) {
  const StatusIcon = ORDER_STATUS_ICON[order.status];
  const deadline = order.deadlineAt ? formatDateTimeSafe(order.deadlineAt) : '';
  const arrived = order.arrivedAt ? formatDateTimeSafe(order.arrivedAt) : '';

  return (
    <Card className="flex flex-col gap-[var(--gap)]">
      <button
        type="button"
        onClick={() => onOpen(order)}
        className="flex items-center justify-between gap-[var(--gap)] text-left"
      >
        <span className="inline-flex items-center gap-2 rounded-[var(--radius)] bg-[var(--muted)] px-3 py-1 text-[var(--fs-sm)] font-medium">
          {order.platform}
        </span>
        <span className="inline-flex items-center gap-2 text-[var(--fs-base)] font-medium text-[var(--foreground)]">
          <StatusIcon size={20} aria-hidden />
          {ORDER_STATUS_LABEL[order.status]}
        </span>
      </button>

      <div className="text-[var(--fs-lg)] font-bold leading-snug text-[var(--foreground)]">
        {order.title || '未填写商品名称'}
      </div>

      {(order.spec || order.quantity > 0) && (
        <div className="text-[var(--fs-base)] text-[var(--muted-foreground)]">
          {order.spec}
          {order.spec && order.quantity > 0 ? ' · ' : ''}
          {order.quantity > 0 ? `数量 ×${order.quantity}` : ''}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-[var(--fs-base)]">
          <span className="text-[var(--muted-foreground)]">取件码</span>
          <MaskedText value={order.pickupCode} size="lg" />
        </div>
        {order.station && (
          <div className="flex items-center gap-2 text-[var(--fs-base)]">
            <MapPin size={20} className="shrink-0 text-[var(--muted-foreground)]" aria-hidden />
            <span className="text-[var(--foreground)]">{order.station}</span>
          </div>
        )}
        <div className="flex items-center gap-2 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          <Clock3 size={18} aria-hidden />
          {arrived && <span>到达：{arrived}</span>}
          {arrived && deadline && <span> · </span>}
          {deadline && <span>截止：{deadline}</span>}
          {!arrived && !deadline && <span>暂无时间信息</span>}
        </div>
      </div>

      <div className="flex items-center justify-between gap-[var(--gap)]">
        <span className="text-[var(--fs-money)] font-bold tabular-nums text-[var(--foreground)]">
          {formatMoney(order.amount)}
        </span>
        <AppButton size="lg" variant="primary" onClick={() => onMarkPickedup(order)}>
          <CheckCheck size={20} aria-hidden />
          一键已取件
        </AppButton>
      </div>
    </Card>
  );
}
