import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Camera, Trash2, X } from 'lucide-react';
import { Sheet, Modal } from '@/components/ui/modal';
import { AppButton } from '@/components/ui/button';
import { Label, Input, Textarea } from '@/components/ui/field';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import { nowISO, parseMoney } from '@/lib/format';
import { compressImage, pickImage } from '@/lib/services';
import {
  computeWeighTotal,
  decodeBarcode,
  enhanceForRecognition,
  parseWeighLabel,
  recognizeText,
  weighFormulaText,
} from '@/pages/capture/lib/recognition';
import type { PriceUnit, Transaction, WeightUnit } from '@/types';
import { findDuplicateCandidates, type DuplicateCandidate } from '@/lib/duplicate';
import { DuplicateConfirmDialog } from '@/pages/ledger/components/DuplicateConfirmDialog';

interface WeighLabelSheetProps {
  open: boolean;
  onClose: () => void;
}

function numOrNull(text: string): number | null {
  const n = Number.parseFloat(text);
  return Number.isFinite(n) ? n : null;
}

export function WeighLabelSheet({ open, onClose }: WeighLabelSheetProps) {
  const { state, upsert } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);

  const [candidates, setCandidates] = useState<DuplicateCandidate[]>([]);
  const [pendingDraft, setPendingDraft] = useState<Transaction | null>(null);

  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [barcode, setBarcode] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [weight, setWeight] = useState<number | null>(null);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [unitPrice, setUnitPrice] = useState<number | null>(null);
  const [priceUnit, setPriceUnit] = useState<PriceUnit>('kg');
  const [quantity, setQuantity] = useState<number | null>(null);
  const [totalText, setTotalText] = useState('');
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setReceiptImage(null);
    setPreviewImage(null);
    setBarcode('');
    setOcrText('');
    setWeight(null);
    setWeightUnit('kg');
    setUnitPrice(null);
    setPriceUnit('kg');
    setQuantity(null);
    setTotalText('');
    setMerchant('');
    setNote('');
  }, [open]);

  const computedTotal = computeWeighTotal(weight, weightUnit, unitPrice, priceUnit);
  const formula = weighFormulaText(weight, weightUnit, unitPrice, priceUnit, computedTotal);
  const confirmedTotal = totalText.trim() ? parseMoney(totalText) : computedTotal;

  const runRecognition = async (image: string) => {
    try {
      const [code, enhanced] = await Promise.all([decodeBarcode(image), enhanceForRecognition(image)]);
      if (code) setBarcode(code);
      const text = await recognizeText(enhanced);
      setOcrText(text);
      if (text) {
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
        if (guess.total !== null) setTotalText(guess.total.toFixed(2));
      }
    } catch {
      // 识别失败：保留原图与条码，引导手动填写
    }
  };

  const handlePickFile = async (file: File) => {
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const compressed = await compressImage(String(reader.result ?? ''));
        setReceiptImage(compressed);
        void runRecognition(compressed);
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
      void runRecognition(res.dataUrl);
    } catch (e) {
      if (fileRef.current) fileRef.current.click();
      toast.info(e instanceof Error ? e.message : '请从相册选择标签照片');
    }
  };

  const persist = (tx: Transaction) => {
    upsert('transactions', tx);
    toast.success('称重标签已入账，可在账本中查看或修改');
    setCandidates([]);
    setPendingDraft(null);
    onClose();
  };

  const handleSave = async () => {
    if (confirmedTotal === null || confirmedTotal <= 0) {
      toast.error('请填写重量、单价或总价');
      return;
    }
    const stamps = nowStamps();
    const tx: Transaction = {
      id: genId(),
      type: 'expense',
      category: '超市',
      subCategory: '称重标签',
      amount: Math.round(confirmedTotal * 100) / 100,
      occurredAt: nowISO(),
      merchant: merchant.trim() || '称重商品',
      paymentMethod: '其他',
      note: note.trim(),
      receiptImage,
      evidenceKind: 'weigh_label',
      barcode: barcode.trim() || undefined,
      weight,
      weightUnit,
      unitPrice,
      priceUnit,
      quantity,
      ocrText: ocrText || undefined,
      linkedWorkId: null,
      createdAt: stamps.createdAt,
      updatedAt: stamps.updatedAt,
    };

    try {
      const found = await findDuplicateCandidates(
        {
          type: tx.type,
          category: tx.category,
          merchant: tx.merchant,
          amount: tx.amount,
          occurredAt: tx.occurredAt,
          barcode: tx.barcode,
          receiptImage: tx.receiptImage,
          createdAt: tx.createdAt,
        },
        state.transactions,
      );
      if (found.length > 0) {
        setPendingDraft(tx);
        setCandidates(found);
        return;
      }
    } catch {
      // 检测异常：降级直接保存
    }
    persist(tx);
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
    <Sheet open={open} onClose={onClose} title="称重标签入账（人工核对）">
      <div className="flex flex-col gap-[var(--gap)]">
        <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          条码通常只含编码、二维码不一定含价格；识别不到价格时保留条码和原图，由你手动填写，金额以确认为准。
        </p>

        <div>
          <Label>标签照片（先拍照 / 相册）</Label>
          {receiptImage ? (
            <div className="flex items-center gap-[var(--gap)]">
              <button
                type="button"
                aria-label="查看称重标签照片"
                onClick={() => setPreviewImage(receiptImage)}
                className="lf-control overflow-hidden rounded-[var(--radius)] border border-[var(--card-border)]"
              >
                <img src={receiptImage} alt="称重标签" className="h-20 w-20 rounded-[var(--radius)] object-cover" />
              </button>
              <div className="flex flex-col gap-1">
                <AppButton size="sm" variant="outline" onClick={handleNativePick}>
                  <Camera size={18} /> 重拍 / 换图
                </AppButton>
                <AppButton size="sm" variant="ghost" onClick={() => setReceiptImage(null)} className="text-[var(--expense)]">
                  <Trash2 size={18} /> 删除照片
                </AppButton>
              </div>
            </div>
          ) : (
            <AppButton size="md" variant="outline" onClick={handleNativePick}>
              <Camera size={20} /> 拍照 / 相册
            </AppButton>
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

        {barcode && (
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
            条码：<span className="tabular-nums">{barcode}</span>
          </p>
        )}
        {ocrText && (
          <div>
            <Label htmlFor="wl-ocr">OCR 原文（留痕，可核对）</Label>
            <Textarea
              id="wl-ocr"
              rows={2}
              readOnly
              value={ocrText}
              className="text-[var(--fs-sm)] text-[var(--muted-foreground)]"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label htmlFor="wl-weight">重量</Label>
            <Input
              id="wl-weight"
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
                  className={weighToggle(weightUnit === u)}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label htmlFor="wl-unitprice">单价</Label>
            <Input
              id="wl-unitprice"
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
                  className={weighToggle(priceUnit === u)}
                >
                  元/{u}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label htmlFor="wl-qty">数量（件数，可选）</Label>
            <Input
              id="wl-qty"
              inputMode="decimal"
              value={quantity === null ? '' : String(quantity)}
              onChange={(e) => setQuantity(numOrNull(e.target.value))}
            />
          </div>
          <div>
            <Label htmlFor="wl-total">总价（元，可改）</Label>
            <Input
              id="wl-total"
              inputMode="decimal"
              placeholder={computedTotal !== null ? `自动 ${computedTotal.toFixed(2)}` : '填写总价'}
              value={totalText}
              onChange={(e) => setTotalText(e.target.value)}
            />
          </div>
        </div>

        {formula && (
          <p className="text-[var(--fs-md)] font-semibold tabular-nums text-[var(--primary)]">{formula}</p>
        )}

        <div>
          <Label htmlFor="wl-merchant">商品 / 商家名称（可选）</Label>
          <Input
            id="wl-merchant"
            placeholder="如 散装苹果"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="wl-note">备注（可选）</Label>
          <Textarea id="wl-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="flex gap-[var(--gap)]">
          <AppButton variant="outline" className="flex-1" onClick={onClose}>
            取消
          </AppButton>
          <AppButton variant="primary" className="flex-1" onClick={handleSave}>
            保存为支出
          </AppButton>
        </div>
      </div>
      <Modal open={previewImage !== null} onClose={() => setPreviewImage(null)} title="称重标签照片">
        {previewImage && <img src={previewImage} alt="称重标签大图" className="w-full rounded-[var(--radius)]" />}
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
    </Sheet>
  );
}

function weighToggle(active: boolean): string {
  return [
    'lf-control rounded-[var(--radius)] border px-3 text-[var(--fs-sm)] font-semibold',
    active
      ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
      : 'border-[var(--border)] bg-white text-[var(--foreground)]',
  ].join(' ');
}
