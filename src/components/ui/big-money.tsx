import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { TxType } from '@/types';

interface BigMoneyProps {
  amount: number;
  type?: TxType;
  className?: string;
}

/** 大号粗体等宽金额；收入绿、支出砖红 */
export function BigMoney({ amount, type, className }: BigMoneyProps) {
  const color =
    type === 'income'
      ? 'text-[var(--income)]'
      : type === 'expense'
        ? 'text-[var(--expense)]'
        : 'text-[var(--foreground)]';
  return (
    <span className={cn('text-[var(--fs-money)] font-bold tabular-nums', color, className)}>
      {formatMoney(amount)}
    </span>
  );
}
