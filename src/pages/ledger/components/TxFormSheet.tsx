import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Camera, Plus, Trash2, X, ScanLine } from 'lucide-react';
import { Sheet, Modal } from '@/components/ui/modal';
import { AppButton } from '@/components/ui/button';
import { Label, Input, Select, Textarea } from '@/components/ui/field';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  formatDateSafe,
  nowISO,
  parseMoney,
} from '@/lib/format';
import { compressImage, pickImage } from '@/lib/services';
import {
  computeWeighTotal,
  decodeBarcode,
  enhanceForRecognition,
  parseWeighLabel,
  recognizeText,
  weighFormulaText,
} from '@/pages/capture/lib/recognition';
import { findDuplicateCandidates, type DuplicateCandidate } from '@/lib/duplicate';
import { DuplicateConfirmDialog } from './DuplicateConfirmDialog';
import type {
  EvidenceKind,
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
  PriceUnit,
  ReceiptItem,
  Transaction,
  TxType,
  WeightUnit,
  WorkCheckin,
} from '@/types';

interface TxFormSheetProps {
  open: boolean;
  editing: Transaction | null;
  /** 新建时由账本页传入预填类型（expense / income） */
  prefillType?: TxType;
  onClose: () => void;
}

const EVIDENCE_OPTIONS: { value: EvidenceKind; label: string }[] = [
  { value: 'receipt', label: '纸质小票' },
  { value: 'weigh_label', label: '称重标签' },
  { value: 'screenshot', label: '截图' },
  { value: 'other', label: '其他' },
];

const EMPTY_ITEM: ReceiptItem = { name: '', qty: null, unitPrice: null, subtotal: null };

function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function numOrNull(text: string): number | null {
  const n = Number.parseFloat(text);
  return Number.isFinite(n) ? n : null;
}

export function TxFormSheet({ open, editing, prefillType, onClose }: TxFormSheetProps) {
  const { state, upsert } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const recognizingRef = useRef(false);

  const [type, setType] = useState<TxType>('expense');
  const [category, setCategory] = useState<string>('餐饮');
  const [subCategory, setSubCategory] = useState('');
  const [amountText, setAmountText] = useState('');
  const [occurredAt, setOccurredAt] = useState(nowISO());
  const [merchant, setMerchant] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('现金');
  const [note, setNote] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [linkedWorkId, setLinkedWorkId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // 凭证 / 识别字段
  const [evidenceKind, setEvidenceKind] = useState<EvidenceKind>('receipt');
  const [barcode, setBarcode] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [items, setItems] = useState<ReceiptItem[]>([EMPTY_ITEM]);
  const [weight, setWeight] = useState<number | null>(null);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [unitPrice, setUnitPrice] = useState<number | null>(null);
  const [priceUnit, setPriceUnit] = useState<PriceUnit>('kg');
  const [quantity, setQuantity] = useState<number | null>(null);

  // 疑似重复记账：候选弹窗与待确认草稿
  const [candidates, setCandidates] = useState<DuplicateCandidate[]>([]);
  const [pendingDraft, setPendingDraft] = useState<Transaction | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setType(editing.type);
      setCategory(editing.category);
      setSubCategory(editing.subCategory);
      setAmountText(editing.amount ? String(editing.amount.toFixed(2)) : '');
      setOccurredAt(editing.occurredAt);
      setMerchant(editing.merchant);
      setPaymentMethod(editing.paymentMethod);
      setNote(editing.note);
      setReceiptImage(editing.receiptImage);
      setLinkedWorkId(editing.linkedWorkId);
      setEvidenceKind(editing.evidenceKind ?? 'receipt');
      setBarcode(editing.barcode ?? '');
      setOcrText(editing.ocrText ?? '');
      setItems(editing.items?.length ? editing.items.map((i) => ({ ...i })) : [EMPTY_ITEM]);
      setWeight(editing.weight ?? null);
      setWeightUnit(editing.weightUnit ?? 'kg');
      setUnitPrice(editing.unitPrice ?? null);
      setPriceUnit(editing.priceUnit ?? 'kg');
      setQuantity(editing.quantity ?? null);
    } else {
      const initType: TxType = prefillType ?? 'expense';
      setType(initType);
      setCategory(initType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setSubCategory('');
      setAmountText('');
      setOccurredAt(nowISO());
      setMerchant('');
      setPaymentMethod('现金');
      setNote('');
      setReceiptImage(null);
      setLinkedWorkId(null);
      setEvidenceKind('receipt');
      setBarcode('');
      setOcrText('');
      setItems([EMPTY_ITEM]);
      setWeight(null);
      setWeightUnit('kg');
      setUnitPrice(null);
      setPriceUnit('kg');
      setQuantity(null);
    }
    setPreviewImage(null);
  }, [open, editing, prefillType]);

  const categories: readonly string[] = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const switchType = (next: TxType) => {
    setType(next);
    setCategory(next === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const linkedWorkList: WorkCheckin[] = state.workCheckins
    .filter((w) => w.date === formatDateSafe(occurredAt))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const weighTotal = computeWeighTotal(weight, weightUnit, unitPrice, priceUnit);
  const formula = weighFormulaText(weight, weightUnit, unitPrice, priceUnit, weighTotal);

  const runRecognition = async (image: string, kind: EvidenceKind) => {
    if (recognizingRef.current) return;
    recognizingRef.current = true;
    try {
      const [code, enhanced] = await Promise.all([
        decodeBarcode(image),
        enhanceForRecognition(image),
      ]);
      if (code) setBarcode(code);
      const text = await recognizeText(enhanced);
      setOcrText(text);
      if (kind === 'weigh_label' && text) {
        const guess = parseWeighLabel(text);
        if (guess.weight !== null) {
          setWeight(guess.weight);
          setWeightUnit(guess.weightUnit);
        }
        if (guess.unitPrice !== null) {
          setUnitPrice(guess.unitPrice);
          setPriceUnit(guess.priceUnit);
        }
        if (guess.quantity !== null) setQuantity(guess.quantity);
        if (guess.total !== null) setAmountText(guess.total.toFixed(2));
      }
    } catch {
      // 识别失败：保留原图与已填字段，引导手动补全
    } finally {
      recognizingRef.current = false;
    }
  };

  const handlePickFile = async (file: File) => {
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const compressed = await compressImage(String(reader.result ?? ''));
        setReceiptImage(compressed);
        void runRecognition(compressed, evidenceKind);
      };
      reader.readAsDataURL(file);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '图片读取失败');
    }
  };

  const handleNativePick = async () => {
    try {
      const res = await pickImage();
      setReceiptImage(res.dataUrl);
      void runRecognition(res.dataUrl, evidenceKind);
    } catch (e) {
      if (fileRef.current) fileRef.current.click();
      toast.info(e instanceof Error ? e.message : '请从相册选择凭证照片');
    }
  };

  const updateItem = (index: number, patch: Partial<ReceiptItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };
  const addItem = () => setItems((prev) => [...prev, { ...EMPTY_ITEM }]);
  const removeItem = (index: number) =>
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));

  const persist = (item: Transaction) => {
    upsert('transactions', item);
    toast.success(editing ? '收支记录已更新' : '收支记录已保存');
    setCandidates([]);
    setPendingDraft(null);
    onClose();
  };

  const handleSave = async () => {
    const amount = parseMoney(amountText);
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error('请填写有效的金额');
      return;
    }
    if (!category) {
      toast.error('请选择分类');
      return;
    }
    const cleanItems = items
      .filter((it) => it.name.trim() || it.unitPrice !== null || it.subtotal !== null)
      .map((it) => ({
        name: it.name.trim(),
        qty: it.qty,
        unitPrice: it.unitPrice,
        subtotal: it.subtotal,
      }));

    const stamps = nowStamps();
    const item: Transaction = {
      id: editing?.id ?? genId(),
      type,
      category: category as ExpenseCategory | IncomeCategory,
      subCategory: subCategory.trim(),
      amount: Math.round(amount * 100) / 100,
      occurredAt: new Date(occurredAt).toISOString(),
      merchant: merchant.trim(),
      paymentMethod,
      note: note.trim(),
      receiptImage,
      evidenceKind,
      barcode: barcode.trim() || undefined,
      items: cleanItems.length ? cleanItems : undefined,
      weight,
      weightUnit,
      unitPrice,
      priceUnit,
      quantity,
      ocrText: ocrText || undefined,
      linkedWorkId,
      createdAt: editing?.createdAt ?? stamps.createdAt,
      updatedAt: stamps.updatedAt,
    };

    // 疑似重复检测；检测异常静默降级为直接保存，不阻塞记账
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
          {/* 类型切换 */}
          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <button type="button" onClick={() => switchType('expense')} className={cnToggle(type === 'expense', 'expense')}>
              支出
            </button>
            <button type="button" onClick={() => switchType('income')} className={cnToggle(type === 'income', 'income')}>
              收入
            </button>
          </div>

          {/* 凭证类型 + 条码 */}
          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <div>
              <Label htmlFor="tx-evidence">凭证类型</Label>
              <Select
                id="tx-evidence"
                value={evidenceKind}
                onChange={(e) => setEvidenceKind(e.target.value as EvidenceKind)}
              >
                {EVIDENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="tx-barcode">条码 / 二维码（可改）</Label>
              <Input
                id="tx-barcode"
                placeholder="扫码后自动填入"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
              />
            </div>
          </div>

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
            <Label htmlFor="tx-sub">子分类（可选，如 午餐 / 车费）</Label>
            <Input id="tx-sub" value={subCategory} onChange={(e) => setSubCategory(e.target.value)} />
          </div>

          <div>
            <Label htmlFor="tx-time">发生时间</Label>
            <Input
              id="tx-time"
              type="datetime-local"
              value={toLocalInputValue(occurredAt)}
              onChange={(e) => setOccurredAt(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <div>
              <Label htmlFor="tx-merchant">商家 / 来源</Label>
              <Input
                id="tx-merchant"
                placeholder="如 小区超市"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="tx-method">支付方式</Label>
              <Select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* 凭证照片：先拍照 / 扫码 → 识别带入 → 人工确认 */}
          <div>
            <Label>凭证照片（先拍照或扫码留凭证）</Label>
            {receiptImage ? (
              <div className="flex items-center gap-[var(--gap)]">
                <button
                  type="button"
                  aria-label="查看凭证照片"
                  onClick={() => setPreviewImage(receiptImage)}
                  className="lf-control overflow-hidden rounded-[var(--radius)] border border-[var(--card-border)]"
                >
                  <img src={receiptImage} alt="凭证" className="h-20 w-20 object-cover" />
                </button>
                <div className="flex flex-col gap-1">
                  <AppButton size="sm" variant="outline" onClick={handleNativePick}>
                    <Camera size={18} /> 重拍 / 换图
                  </AppButton>
                  <AppButton
                    size="sm"
                    variant="ghost"
                    onClick={() => setReceiptImage(null)}
                    className="text-[var(--expense)]"
                  >
                    <Trash2 size={18} /> 删除照片
                  </AppButton>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2 rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-white p-[var(--card-pad)]">
                <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                  可先拍照、从相册选择或扫码留下凭证；识别结果会自动带入，再由你核对修改。
                </p>
                <AppButton size="md" variant="outline" onClick={handleNativePick}>
                  <ScanLine size={20} /> 拍照 / 相册 / 扫码
                </AppButton>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handlePickFile(file);
                e.target.value = '';
              }}
            />
          </div>

          {/* 称重标签计价区 */}
          {evidenceKind === 'weigh_label' && (
            <div className="flex flex-col gap-[var(--gap)] rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]">
              <p className="text-[var(--fs-md)] font-semibold">称重标签计价（可手动修改）</p>
              <div className="grid grid-cols-2 gap-[var(--gap)]">
                <div>
                  <Label htmlFor="tx-weight">重量</Label>
                  <Input
                    id="tx-weight"
                    inputMode="decimal"
                    placeholder="如 0.850"
                    value={weight === null ? '' : String(weight)}
                    onChange={(e) => setWeight(numOrNull(e.target.value))}
                  />
                </div>
                <div>
                  <Label>重量单位</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['kg', 'g'] as WeightUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setWeightUnit(u)}
                        className={cnToggle(weightUnit === u, 'neutral')}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-[var(--gap)]">
                <div>
                  <Label htmlFor="tx-unitprice">单价</Label>
                  <Input
                    id="tx-unitprice"
                    inputMode="decimal"
                    placeholder="如 12.80"
                    value={unitPrice === null ? '' : String(unitPrice)}
                    onChange={(e) => setUnitPrice(numOrNull(e.target.value))}
                  />
                </div>
                <div>
                  <Label>单价单位</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['kg', 'g'] as PriceUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setPriceUnit(u)}
                        className={cnToggle(priceUnit === u, 'neutral')}
                      >
                        元/{u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <Label htmlFor="tx-qty">数量（件数，可选）</Label>
                <Input
                  id="tx-qty"
                  inputMode="decimal"
                  value={quantity === null ? '' : String(quantity)}
                  onChange={(e) => setQuantity(numOrNull(e.target.value))}
                />
              </div>
              {formula && (
                <p className="text-[var(--fs-md)] font-semibold tabular-nums text-[var(--primary)]">{formula}</p>
              )}
              <p className="text-[var(--fs-xs)] text-[var(--muted-foreground)]">
                条码通常只含编码、二维码不一定含价格；识别不到价格时请手动填写，金额以你确认为准。
              </p>
            </div>
          )}

          {/* 小票商品明细 */}
          {evidenceKind !== 'weigh_label' && (
            <div className="flex flex-col gap-[var(--gap)]">
              <Label>商品明细（可增删改）</Label>
              {items.map((item, index) => (
                <div
                  key={index}
                  className="rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[var(--fs-sm)] font-semibold text-[var(--muted-foreground)]">
                      商品 {index + 1}
                    </span>
                    <button
                      type="button"
                      aria-label="删除商品"
                      onClick={() => removeItem(index)}
                      className="lf-control p-2 text-[var(--expense)]"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Input
                      placeholder="商品名称"
                      value={item.name}
                      onChange={(e) => updateItem(index, { name: e.target.value })}
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        inputMode="decimal"
                        placeholder="数量"
                        value={item.qty === null ? '' : String(item.qty)}
                        onChange={(e) => updateItem(index, { qty: numOrNull(e.target.value) })}
                      />
                      <Input
                        inputMode="decimal"
                        placeholder="单价"
                        value={item.unitPrice === null ? '' : String(item.unitPrice)}
                        onChange={(e) => updateItem(index, { unitPrice: numOrNull(e.target.value) })}
                      />
                      <Input
                        inputMode="decimal"
                        placeholder="小计"
                        value={item.subtotal === null ? '' : String(item.subtotal)}
                        onChange={(e) => updateItem(index, { subtotal: numOrNull(e.target.value) })}
                      />
                    </div>
                  </div>
                </div>
              ))}
              <AppButton size="md" variant="outline" onClick={addItem}>
                <Plus size={20} /> 添加商品
              </AppButton>
            </div>
          )}

          {/* 关联日结打卡 */}
          <div>
            <Label htmlFor="tx-work">关联当天日结（可选，收入常用）</Label>
            <Select
              id="tx-work"
              value={linkedWorkId ?? ''}
              onChange={(e) => setLinkedWorkId(e.target.value || null)}
            >
              <option value="">不关联</option>
              {linkedWorkList.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.shiftName} · ¥{w.amount.toFixed(2)} · {w.date}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="tx-note">备注（可选）</Label>
            <Textarea id="tx-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          {ocrText && (
            <div>
              <Label htmlFor="tx-ocr">OCR 原文（留痕，可核对修改）</Label>
              <Textarea
                id="tx-ocr"
                rows={2}
                readOnly
                value={ocrText}
                onChange={(e) => setOcrText(e.target.value)}
                className="text-[var(--fs-sm)] text-[var(--muted-foreground)]"
              />
            </div>
          )}

          <div className="flex gap-[var(--gap)]">
            <AppButton variant="outline" className="flex-1" onClick={onClose}>
              取消
            </AppButton>
            <AppButton variant="primary" className="flex-1" onClick={handleSave}>
              保存
            </AppButton>
          </div>
        </div>
      </Sheet>

      <Modal open={previewImage !== null} onClose={() => setPreviewImage(null)} title="凭证照片">
        {previewImage && <img src={previewImage} alt="凭证大图" className="w-full rounded-[var(--radius)]" />}
        <div className="mt-[var(--gap)] flex justify-end">
          <AppButton variant="outline" onClick={() => setPreviewImage(null)}>
            <X size={18} /> 关闭
          </AppButton>
        </div>
      </Modal>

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
