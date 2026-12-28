import { format, formatDate, parseISO } from 'date-fns';
import type {
  ExpenseCategory,
  IncomeCategory,
  OrderStatus,
  PayStatus,
  TxType,
} from '@/types';

/* ───────────────────────── 金额 ───────────────────────── */

/** 格式化为人民币金额：两位小数、千分位、带 ¥；负数保留符号 */
export function formatMoney(amount: number, withSymbol = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe).toFixed(2);
  const [int, dec] = abs.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = `${grouped}.${dec}`;
  const sign = safe < 0 ? '-' : '';
  return withSymbol ? `${sign}¥${body}` : `${sign}${body}`;
}

/** 解析用户输入金额为数字；非法返回 0 */
export function parseMoney(input: string): number {
  const cleaned = input.replace(/[¥,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/* ───────────────────────── 日期时间 ───────────────────────── */

export const DATE_FMT = 'yyyy-MM-dd';
export const TIME_FMT = 'HH:mm';
export const DATETIME_FMT = 'yyyy-MM-dd HH:mm';

export function formatDateSafe(value: string | null | undefined): string {
  if (!value) return '';
  try {
    return formatDate(parseISO(value), DATE_FMT);
  } catch {
    return value;
  }
}

export function formatTimeSafe(value: string | null | undefined): string {
  if (!value) return '';
  try {
    return format(parseISO(value), TIME_FMT);
  } catch {
    return value;
  }
}

export function formatDateTimeSafe(value: string | null | undefined): string {
  if (!value) return '';
  try {
    return format(parseISO(value), DATETIME_FMT);
  } catch {
    return value;
  }
}

/** 当前 ISO 时间 */
export function nowISO(): string {
  return new Date().toISOString();
}

/** 今天日期 YYYY-MM-DD（本地） */
export function todayDate(): string {
  return format(new Date(), DATE_FMT);
}

/* ───────────────────────── 工时 ───────────────────────── */

/** 分钟 → 小时字符串，保留一位小数（如 90 → "1.5h"） */
export function minutesToHours(minutes: number | null): string {
  if (minutes === null || minutes === undefined) return '—';
  const h = minutes / 60;
  return `${h.toFixed(1)}h`;
}

/** 由上下班 HH:mm 推算分钟；缺一边返回 null */
export function calcMinutes(clockIn: string | null, clockOut: string | null): number | null {
  if (!clockIn || !clockOut) return null;
  const [ih, im] = clockIn.split(':').map(Number);
  const [oh, om] = clockOut.split(':').map(Number);
  const start = ih * 60 + im;
  const end = oh * 60 + om;
  const diff = end >= start ? end - start : end + 24 * 60 - start;
  return diff;
}

/* ───────────────────────── 掩码 ───────────────────────── */

/** 单号 / 手机号掩码：保留前 3 与后 4，中间用 * 代替 */
export function maskCode(value: string | null | undefined): string {
  if (!value) return '';
  const v = value.trim();
  if (v.length <= 7) return v;
  const head = v.slice(0, 3);
  const tail = v.slice(-4);
  return `${head}${'*'.repeat(Math.max(3, v.length - 7))}${tail}`;
}

/* ───────────────────────── 分类 / 状态常量与文案 ───────────────────────── */

export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['餐饮', '交通', '超市', '其他'];
export const INCOME_CATEGORIES: IncomeCategory[] = ['日结工资', '兼职', '退款', '其他'];
export const PAYMENT_METHODS = ['现金', '微信', '支付宝', '银行卡', '其他'] as const;

export const PAY_STATUS_LABEL: Record<PayStatus, string> = {
  paid: '已结',
  partial: '部分结算',
  unpaid: '未结',
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_shipment: '待发货',
  shipped: '运输中',
  await_pickup: '待取件',
  pickedup: '已取件',
  returned: '已退货',
  aftersale: '售后中',
};

export const TX_TYPE_LABEL: Record<TxType, string> = {
  expense: '支出',
  income: '收入',
};
