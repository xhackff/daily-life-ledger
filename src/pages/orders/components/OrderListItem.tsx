import { MapPin } from 'lucide-react';
import type { Order } from '@/types';
import { formatMoney, formatDateTimeSafe } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { MaskedText } from '@/components/ui/masked-text';
import { ORDER_STATUS_ICON, ORDER_STATUS_LABEL } from './statusMeta';

interface OrderListItemProps {
  order: Order;
  onOpen: (order: Order) => void;
}

/** 全部订单列表项：平台、商品、数量、金额、状态文字+图标、掩码单号、驿站、时间 */
export function OrderListItem({ order, onOpen }: OrderListItemProps) {
  const StatusIcon = ORDER_STATUS_ICON[order.status];
  const timeText =
    formatDateTimeSafe(order.arrivedAt) ||
    formatDateTimeSafe(order.orderedAt) ||
    formatDateTimeSafe(order.createdAt);

  return (
    <Card>
      <button
        type="button"
        onClick={() => onOpen(order)}
        className="flex w-full flex-col gap-2 text-left"
      >
        <div className="flex items-center justify-between gap-[var(--gap)]">
          <span className="inline-flex items-center gap-2 rounded-[var(--radius)] bg-[var(--muted)] px-3 py-1 text-[var(--fs-sm)] font-medium">
            {order.platform}
          </span>
          <span className="inline-flex items-center gap-2 text-[var(--fs-base)] font-medium">
            <StatusIcon size={20} aria-hidden />
            {ORDER_STATUS_LABEL[order.status]}
          </span>
        </div>

        <div className="flex items-start justify-between gap-[var(--gap)]">
          <div className="flex flex-col gap-1">
            <span className="text-[var(--fs-md)] font-semibold text-[var(--foreground)]">
              {order.title || '未填写商品名称'}
            </span>
            <span className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
              {order.spec}
              {order.spec && order.quantity > 0 ? ' · ' : ''}
              {order.quantity > 0 ? `数量 ×${order.quantity}` : ''}
            </span>
          </div>
          <span className="shrink-0 text-[var(--fs-lg)] font-bold tabular-nums text-[var(--foreground)]">
            {formatMoney(order.amount)}
          </span>
        </div>

        <div className="flex flex-col gap-1 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          {order.orderNo && (
            <div className="flex items-center gap-2">
              <span>订单号</span>
              <MaskedText value={order.orderNo} />
            </div>
          )}
          {order.expressNo && (
            <div className="flex items-center gap-2">
              <span>快递单号</span>
              <MaskedText value={order.expressNo} />
            </div>
          )}
          {order.station && (
            <div className="flex items-center gap-1">
              <MapPin size={16} aria-hidden />
              <span>{order.station}</span>
            </div>
          )}
          {order.pickupCode && (
            <div className="flex items-center gap-2">
              <span>取件码</span>
              <MaskedText value={order.pickupCode} />
            </div>
          )}
          <span className="tabular-nums">{timeText || '暂无时间'}</span>
        </div>
      </button>
    </Card>
  );
}
