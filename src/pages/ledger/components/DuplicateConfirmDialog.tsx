import { Clock3, Eye, Image, PencilLine, Save, ScanLine } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { AppButton } from '@/components/ui/button';
import { BigMoney } from '@/components/ui/big-money';
import { formatDateTimeSafe, TX_TYPE_LABEL } from '@/lib/format';
import type { DuplicateCandidate, DuplicateMatchKind } from '@/lib/duplicate';

interface DuplicateConfirmDialogProps {
  open: boolean;
  candidates: DuplicateCandidate[];
  /** 查看已有记录：关闭弹窗并跳转账本列表 */
  onViewExisting: () => void;
  /** 返回修改：关闭弹窗，保留表单内容与图片，不保存 */
  onKeepEditing: () => void;
  /** 仍要保存：继续原保存逻辑 */
  onSaveAnyway: () => void;
}

const MATCH_ICON: Record<DuplicateMatchKind, typeof Image> = {
  image: Image,
  barcode: ScanLine,
  similarity: Clock3,
};

export function DuplicateConfirmDialog({
  open,
  candidates,
  onViewExisting,
  onKeepEditing,
  onSaveAnyway,
}: DuplicateConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onKeepEditing} title="可能已经记过这笔">
      <p className="mb-[var(--gap)] text-[var(--fs-base)] text-[var(--muted-foreground)]">
        下面是与已有记录相似的条目。可能是同一笔重复记账，也可能是分多次支付或代购多笔，请核对后选择。
      </p>

      <div className="mb-[var(--gap)] flex flex-col gap-[var(--gap)]">
        {candidates.map(({ tx, matched, reasons }) => (
          <div
            key={tx.id}
            className="rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="truncate text-[var(--fs-md)] font-semibold">{tx.merchant || '未填商家'}</span>
              <BigMoney amount={tx.amount} type={tx.type} />
            </div>
            <div className="mb-1 flex flex-wrap gap-x-3 gap-y-1 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
              <span className="tabular-nums">{formatDateTimeSafe(tx.createdAt)}</span>
              <span>
                {TX_TYPE_LABEL[tx.type]} · {tx.category}
              </span>
              {tx.barcode && <span className="tabular-nums">条码 {tx.barcode}</span>}
            </div>
            <ul className="flex flex-col gap-1">
              {reasons.map((reason, i) => {
                const Icon = matched[i] ? MATCH_ICON[matched[i]] : Clock3;
                return (
                  <li key={i} className="flex items-center gap-2 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                    <Icon size={16} className="shrink-0" />
                    <span>{reason}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-[var(--gap)]">
        <AppButton size="lg" variant="outline" onClick={onViewExisting}>
          <Eye size={20} /> 查看已有记录
        </AppButton>
        <AppButton size="lg" variant="outline" onClick={onKeepEditing}>
          <PencilLine size={20} /> 返回修改
        </AppButton>
        <AppButton size="lg" variant="primary" onClick={onSaveAnyway}>
          <Save size={20} /> 仍要保存
        </AppButton>
      </div>
    </Modal>
  );
}
