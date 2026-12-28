import {
  Package,
  Truck,
  PackageCheck,
  CircleCheck,
  RotateCcw,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import type { OrderStatus, ShopPlatform } from '@/types';
import { ORDER_STATUS_LABEL } from '@/lib/format';

/** 购物平台选项（类型冻结于 ShopPlatform；此处仅做展示常量，不改动类型定义） */
export const SHOP_PLATFORMS: ShopPlatform[] = [
  '淘宝',
  '京东',
  '拼多多',
  '抖音',
  '快手',
  '美团',
  '其他',
];

/** 订单状态 → 图标（状态必须文字 + 图标，不只靠颜色区分） */
export const ORDER_STATUS_ICON: Record<OrderStatus, LucideIcon> = {
  pending_shipment: Package,
  shipped: Truck,
  await_pickup: PackageCheck,
  pickedup: CircleCheck,
  returned: RotateCcw,
  aftersale: ShieldAlert,
};

export { ORDER_STATUS_LABEL };

/** ISO 时间 → datetime-local 输入框本地值（yyyy-MM-ddTHH:mm） */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return format(parseISO(iso), "yyyy-MM-dd'T'HH:mm");
  } catch {
    return '';
  }
}

/** datetime-local 输入框值 → ISO；空值返回 null */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** 由订单 id 生成稳定的本地通知编号（同一订单重复调度会覆盖） */
export function hashNotifyId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % 2_000_000_000;
}
