import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { maskCode } from '@/lib/format';
import { cn } from '@/lib/utils';

interface MaskedTextProps {
  value: string;
  /** 展示样式：大号取件码 / 普通文本 */
  size?: 'lg' | 'md';
  className?: string;
}

/** 单号 / 取件码掩码展示，眼睛图标切换显隐（状态同时有文字，不只靠颜色） */
export function MaskedText({ value, size = 'md', className }: MaskedTextProps) {
  const [visible, setVisible] = useState(false);
  if (!value) return <span className="text-[var(--muted-foreground)]">—</span>;
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span
        className={cn(
          'font-semibold tabular-nums',
          size === 'lg' ? 'text-[var(--fs-lg)]' : 'text-[var(--fs-base)]',
        )}
      >
        {visible ? value : maskCode(value)}
      </span>
      <button
        type="button"
        aria-label={visible ? '隐藏' : '显示'}
        onClick={() => setVisible((v) => !v)}
        className="lf-control p-1 text-[var(--muted-foreground)]"
      >
        {visible ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </span>
  );
}
