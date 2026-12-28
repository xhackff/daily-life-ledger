import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Camera, Copy, Info, Trash2, X } from 'lucide-react';
import { Sheet, Modal } from '@/components/ui/modal';
import { AppButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
import { cn } from '@/lib/utils';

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

  // 识别状态：loading / 是否解析出字段；总价是否被用户手动改过
  const [recogLoading, setRecogLoading] = useState(false);
  const [parsedAny, setParsedAny] = useState(false);
  const [totalEdited, setTotalEdited] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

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
    setRecogLoading(false);
    setParsedAny(false);
    setTotalEdited(false);
    setConfirmDiscard(false);
  }, [open]);

  const computedTotal = computeWeighTotal(weight, weightUnit, unitPrice, priceUnit);
  const formula = weighFormulaText(weight, weightUnit, unitPrice, priceUnit, computedTotal);
  const confirmedTotal = totalText.trim() ? parseMoney(totalText) : computedTotal;
  const canSave = confirmedTotal !== null && confirmedTotal > 0;

  // 未手动改总价时，重量 × 单价算出的结果自动回填总价框；一旦手填即以手填为准
  useEffect(() => {
    if (computedTotal === null || totalEdited) return;
    setTotalText(computedTotal.toFixed(2));
  }, [computedTotal, totalEdited]);

  const barcodeOnly =
    Boolean(barcode.trim()) && weight === null && unitPrice === null && totalText.trim() === '';

  const ocrHasText = ocrText.trim() !== '';

  const copyOcrText = async () => {
    if (!ocrHasText) {
      toast.info('暂无 OCR 原文可复制');
      return;
    }
    try {
      await navigator.clipboard.writeText(ocrText);
      toast.success('OCR 原文已复制');
    } catch {
      toast.info('复制失败，请长按原文选择后手动复制');
    }
  };

  const hasContent = Boolean(
    receiptImage ||
      barcode.trim() ||
      ocrText.trim() ||
      weight !== null ||
      unitPrice !== null ||
      quantity !== null ||
      totalText.trim() ||
      merchant.trim() ||
      note.trim(),
  );

  const requestClose = () => {
    if (hasContent) setConfirmDiscard(true);
    else onClose();
  };

  const closeAfterDiscard = () => {
    setConfirmDiscard(false);
    onClose();
  };

  const runRecognition = async (image: string) => {
    setRecogLoading(true);
    setParsedAny(false);
    try {
      const [code, enhanced] = await Promise.all([decodeBarcode(image), enhanceForRecognition(image)]);
      if (code) setBarcode(code);
      const text = await recognizeText(enhanced);
      setOcrText(text);
      if (text) {
        const guess = parseWeighLabel(text);
        const anyField =
          guess.weight !== null || guess.unitPrice !== null || guess.total !== null || guess.quantity !== null;
        setParsedAny(anyField);
        if (guess.weight !== null) {
          setWeight(guess.weight);
          setWeightUnit(guess.weightUnit);
        }
        if (guess.unitPrice !== null) {
          setUnitPrice(guess.unitPrice);
          setPriceUnit(guess.priceUnit);
        }
        if (guess.quantity !== null) setQuantity(guess.quantity);
        if (guess.total !== null) {
          setTotalText(guess.total.toFixed(2));
          setTotalEdited(true);
        }
      }
    } catch {
      // 识别失败：保留原图与条码，状态条提示手动补全，不编造金额
      setParsedAny(false);
    } finally {
      setRecogLoading(false);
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
    if (!canSave) {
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
    <Sheet open={open} onClose={requestClose} title="称重标签入账（人工核对）">
      <div className="flex flex-col gap-[var(--gap)]">
        <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          条码通常只含编码、二维码不一定含价格；识别不到价格时保留条码和原图，由你手动填写，金额以确认为准。
        </p>

        {recogLoading && (
          <p className="flex items-center gap-2 rounded-[var(--radius)] bg-[var(--muted)] px-3 py-2 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
            <Info size={18} />
            正在识别，也可直接手动填写
          </p>
        )}
        {!recogLoading && barcode && (
          <p className="flex items-center gap-2 rounded-[var(--radius)] bg-[var(--muted)] px-3 py-2 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
            <Info size={18} />
            条码已识别：<span className="tabular-nums">{barcode}</span>
          </p>
        )}
        {!recogLoading && (
          <p className="flex items-center gap-2 rounded-[var(--radius)] bg-[var(--muted)] px-3 py-2 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
            {parsedAny
              ? '已自动填入重量 / 单价 / 金额等，请核对修改'
              : ocrHasText
                ? '识别到标签文字，但未提取出重量 / 单价；请手动补全'
                : '照片已保存；重量、单价、金额请按称重标签手动补全'}
          </p>
        )}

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
          <p className="mt-2 text-[var(--fs-xs)] text-[var(--muted-foreground)]">
            正对标签、光线充足、四角完整、避免反光和倾斜
          </p>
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

        {barcodeOnly && (
          <p className="flex items-center gap-2 rounded-[var(--radius)] bg-[#f7ecd9] px-3 py-2 text-[var(--fs-sm)] font-semibold text-[var(--warn-amber)]">
            <AlertTriangle size={18} />
            条码通常只含编码，不能算出价格，请按称重标签补全重量、单价或总价
          </p>
        )}
        {ocrText && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label htmlFor="wl-ocr" className="mb-0">OCR 原文（留痕，可长按选择复制）</Label>
              <AppButton size="sm" variant="ghost" onClick={copyOcrText}>
                <Copy size={16} /> 复制原文
              </AppButton>
            </div>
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
              onChange={(e) => {
                setTotalText(e.target.value);
                setTotalEdited(true);
              }}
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

        {!canSave && (
          <p className="flex items-center gap-2 text-[var(--fs-sm)] font-semibold text-[var(--expense)]">
            <AlertTriangle size={18} />
            请填写重量 + 单价，或直接填写总价
          </p>
        )}

        <div className="flex gap-[var(--gap)]">
          <AppButton variant="outline" className="flex-1" onClick={requestClose}>
            取消
          </AppButton>
          <AppButton
            variant="primary"
            disabled={!canSave}
            className={cn('flex-1 min-h-12', !canSave && 'opacity-50')}
            onClick={handleSave}
          >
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

      <ConfirmDialog
        open={confirmDiscard}
        title="放弃这次填写？"
        description="已填内容不会保存。"
        confirmText="放弃并返回"
        cancelText="继续填写"
        danger
        onConfirm={closeAfterDiscard}
        onCancel={() => setConfirmDiscard(false)}
      />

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
