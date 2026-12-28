import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Sheet } from '@/components/ui/modal';
import { AppButton } from '@/components/ui/button';
import { Label, Input, Select, Textarea } from '@/components/ui/field';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  nowISO,
  parseMoney,
} from '@/lib/format';
import { findDuplicateCandidates, type DuplicateCandidate } from '@/lib/duplicate';
import { DuplicateConfirmDialog } from './DuplicateConfirmDialog';
import type {
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
  Transaction,
  TxType,
} from '@/types';

interface TxFormSheetProps {
  open: boolean;
  editing: Transaction | null;
  /** 新建时由账本页传入预填类型（expense / income） */
  prefillType?: TxType;
  onClose: () => void;
}

function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TxFormSheet({ open, editing, prefillType, onClose }: TxFormSheetProps) {
  const { state, upsert } = useApp();

  const [type, setType] = useState<TxType>('expense');
  const [category, setCategory] = useState<string>('餐饮');
  const [amountText, setAmountText] = useState('');
  const [occurredAt, setOccurredAt] = useState(nowISO());
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');

  // 疑似重复记账：候选弹窗与待确认草稿
  const [candidates, setCandidates] = useState<DuplicateCandidate[]>([]);
  const [pendingDraft, setPendingDraft] = useState<Transaction | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setType(editing.type);
      setCategory(editing.category);
      setAmountText(editing.amount ? String(editing.amount.toFixed(2)) : '');
      setOccurredAt(editing.occurredAt);
      setMerchant(editing.merchant);
      setNote(editing.note);
    } else {
      const initType: TxType = prefillType ?? 'expense';
      setType(initType);
      setCategory(initType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setAmountText('');
      setOccurredAt(nowISO());
      setMerchant('');
      setNote('');
    }
  }, [open, editing, prefillType]);

  const categories: readonly string[] = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const switchType = (next: TxType) => {
    setType(next);
    setCategory(next === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const persist = (item: Transaction) => {
    upsert('transactions', item);
    toast.success(`已保存：${item.type === 'expense' ? '支出' : '收入'} ¥${item.amount.toFixed(2)}`);
    setCandidates([]);
    setPendingDraft(null);
    onClose();
  };

  const handleSave = async () => {
    const amount = parseMoney(amountText);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('请填写大于 0 的金额');
      return;
    }
    if (!category) {
      toast.error('请选择分类');
      return;
    }

    const stamps = nowStamps();
    const item: Transaction = {
      id: editing?.id ?? genId(),
      type,
      category: category as ExpenseCategory | IncomeCategory,
      subCategory: editing?.subCategory ?? '',
      amount: Math.round(amount * 100) / 100,
      occurredAt: new Date(occurredAt).toISOString(),
      merchant: merchant.trim(),
      paymentMethod: editing?.paymentMethod ?? ('现金' as PaymentMethod),
      note: note.trim(),
      // 旧记录的凭证照片、条码、称重与 OCR 字段在编辑时原样保留；新记录留空。
      receiptImage: editing?.receiptImage ?? null,
      evidenceKind: editing?.evidenceKind,
      barcode: editing?.barcode,
      items: editing?.items,
      weight: editing?.weight,
      weightUnit: editing?.weightUnit,
      unitPrice: editing?.unitPrice,
      priceUnit: editing?.priceUnit,
      quantity: editing?.quantity,
      ocrText: editing?.ocrText,
      linkedWorkId: editing?.linkedWorkId ?? null,
      createdAt: editing?.createdAt ?? stamps.createdAt,
      updatedAt: stamps.updatedAt,
    };

    // 疑似重复检测；检测异常降级为直接保存，不阻塞记账
    try {
      const found = await findDuplicateCandidates(
        {
          id: editing?.id ?? null,
          type: item.type,
          category: item.category,
          merchant: item.merchant,
          amount: item.amount,
          occurredAt: item.occurredAt,
          barcode: item.barcode,
          receiptImage: item.receiptImage,
          createdAt: item.createdAt,
        },
        state.transactions,
      );
      if (found.length > 0) {
        setPendingDraft(item);
        setCandidates(found);
        return;
      }
    } catch {
      // 降级：继续直接保存
    }
    persist(item);
  };

  const handleViewExisting = () => {
    setCandidates([]);
    setPendingDraft(null);
    onClose();
    window.location.hash = '#/ledger';
  };

  const handleKeepEditing = () => {
    setCandidates([]);
    setPendingDraft(null);
  };

  const handleSaveAnyway = () => {
    if (pendingDraft) persist(pendingDraft);
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title={editing ? '编辑收支记录' : '记一笔收支'}>
        <div className="flex flex-col gap-[var(--gap)]">
          {/* 收支类型 */}
          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <button
              type="button"
              onClick={() => switchType('expense')}
              className={cnToggle(type === 'expense', 'expense')}
            >
              支出
            </button>
            <button
              type="button"
              onClick={() => switchType('income')}
              className={cnToggle(type === 'income', 'income')}
            >
              收入
            </button>
          </div>

          {/* 必填：金额 + 分类 */}
          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <div>
              <Label htmlFor="tx-amount">金额（元）</Label>
              <Input
                id="tx-amount"
                inputMode="decimal"
                placeholder="如 12.50"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="tx-category">分类</Label>
              <Select id="tx-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="tx-time">日期</Label>
            <Input
              id="tx-time"
              type="datetime-local"
              value={toLocalInputValue(occurredAt)}
              onChange={(e) => setOccurredAt(e.target.value)}
            />
          </div>

          {/* 可选信息 */}
          <div>
            <Label htmlFor="tx-merchant">商家（可选）</Label>
            <Input
              id="tx-merchant"
              placeholder="如 小区超市"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="tx-note">备注（可选）</Label>
            <Textarea id="tx-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          <div className="flex gap-[var(--gap)]">
            <AppButton variant="outline" className="flex-1" onClick={onClose}>
              取消
            </AppButton>
            <AppButton variant="primary" className="flex-1" onClick={handleSave}>
              {type === 'expense' ? '保存为支出' : '保存为收入'}
            </AppButton>
          </div>
        </div>
      </Sheet>

      <DuplicateConfirmDialog
        open={candidates.length > 0}
        candidates={candidates}
        onViewExisting={handleViewExisting}
        onKeepEditing={handleKeepEditing}
        onSaveAnyway={handleSaveAnyway}
      />
    </>
  );
}

function cnToggle(active: boolean, kind: TxType | 'neutral'): string {
  let activeCls = 'border-[var(--border)] bg-white text-[var(--foreground)]';
  if (active) {
    activeCls =
      kind === 'income'
        ? 'border-[var(--income)] bg-[var(--income)] text-white'
        : kind === 'expense'
          ? 'border-[var(--expense)] bg-[var(--expense)] text-white'
          : 'border-[var(--primary)] bg-[var(--primary)] text-white';
  }
  return [
    'lf-control rounded-[var(--radius)] border px-4 text-[var(--fs-md)] font-semibold',
    activeCls,
  ].join(' ');
}
