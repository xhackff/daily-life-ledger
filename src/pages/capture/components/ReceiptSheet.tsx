import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Camera, Plus, Trash2, X } from 'lucide-react';
import { Sheet, Modal } from '@/components/ui/modal';
import { AppButton } from '@/components/ui/button';
import { Label, Input, Textarea } from '@/components/ui/field';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import { nowISO, parseMoney } from '@/lib/format';
import { compressImage, pickImage } from '@/lib/services';
import {
  decodeBarcode,
  enhanceForRecognition,
  recognizeText,
} from '@/pages/capture/lib/recognition';
import type { ReceiptItem, Transaction } from '@/types';
import { findDuplicateCandidates, type DuplicateCandidate } from '@/lib/duplicate';
import { DuplicateConfirmDialog } from '@/pages/ledger/components/DuplicateConfirmDialog';

interface ReceiptSheetProps {
  open: boolean;
  onClose: () => void;
}

const EMPTY_ITEM: ReceiptItem = { name: '', qty: null, unitPrice: null, subtotal: null };

function numOrNull(text: string): number | null {
  const n = Number.parseFloat(text);
  return Number.isFinite(n) ? n : null;
}

function itemSubtotal(item: ReceiptItem): number {
  const manual = item.subtotal;
  if (manual !== null) return manual;
  const qty = item.qty ?? 0;
  const price = item.unitPrice ?? 0;
  return Math.round(qty * price * 100) / 100;
}

export function ReceiptSheet({ open, onClose }: ReceiptSheetProps) {
  const { state, upsert } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);

  const [candidates, setCandidates] = useState<DuplicateCandidate[]>([]);
  const [pendingDraft, setPendingDraft] = useState<Transaction | null>(null);

  const [items, setItems] = useState<ReceiptItem[]>([EMPTY_ITEM]);
  const [totalText, setTotalText] = useState('');
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [barcode, setBarcode] = useState('');
  const [ocrText, setOcrText] = useState('');

  useEffect(() => {
    if (!open) return;
    setItems([EMPTY_ITEM]);
    setTotalText('');
    setMerchant('');
    setNote('');
    setReceiptImage(null);
    setPreviewImage(null);
    setBarcode('');
    setOcrText('');
  }, [open]);

  const autoTotal = items.reduce((sum, it) => sum + itemSubtotal(it), 0);
  const effectiveTotal = totalText.trim() ? parseMoney(totalText) : Math.round(autoTotal * 100) / 100;

  const updateItem = (index: number, patch: Partial<ReceiptItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };
  const addItem = () => setItems((prev) => [...prev, { ...EMPTY_ITEM }]);
  const removeItem = (index: number) =>
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));

  const runRecognition = async (image: string) => {
    try {
      const [code, enhanced] = await Promise.all([decodeBarcode(image), enhanceForRecognition(image)]);
      if (code) setBarcode(code);
      const text = await recognizeText(enhanced);
      setOcrText(text);
    } catch {
      // 失败保留原图，引导手动填写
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
      toast.info(e instanceof Error ? e.message : '请从相册选择小票照片');
    }
  };

  const persist = (tx: Transaction) => {
    upsert('transactions', tx);
    toast.success('小票已入账，可在账本中查看或修改');
    setCandidates([]);
    setPendingDraft(null);
    onClose();
  };

  const handleSave = async () => {
    const validItems = items.filter((it) => it.name.trim() || it.unitPrice !== null || it.subtotal !== null);
    if (effectiveTotal <= 0) {
      toast.error('请填写商品金额或总计');
      return;
    }
    const lines = validItems.map((it) => {
      const sub = itemSubtotal(it).toFixed(2);
      return `${it.name}${it.qty !== null ? ` ×${it.qty}` : ''}${it.unitPrice !== null ? ` @¥${it.unitPrice}` : ''} = ¥${sub}`;
    });
    const detailNote = [note.trim(), lines.length ? `小票明细：\n${lines.join('\n')}` : '']
      .filter(Boolean)
      .join('\n');

    const stamps = nowStamps();
    const tx: Transaction = {
      id: genId(),
      type: 'expense',
      category: '超市',
      subCategory: '小票入账',
      amount: Math.round(effectiveTotal * 100) / 100,
      occurredAt: nowISO(),
      merchant: merchant.trim() || '超市小票',
      paymentMethod: '其他',
      note: detailNote,
      receiptImage,
      evidenceKind: 'receipt',
      barcode: barcode.trim() || undefined,
      items: validItems,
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
    <Sheet open={open} onClose={onClose} title="超市小票入账（人工核对）">
      <div className="flex flex-col gap-[var(--gap)]">
        <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          第一版不做自动文字识别结论：商品名称、数量、单价均可手动填写和修改；识别结果只作辅助留痕。
        </p>

        <div>
          <Label htmlFor="rc-merchant">商家 / 超市名称（可选）</Label>
          <Input
            id="rc-merchant"
            placeholder="如 楼下便利店"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
          />
        </div>

        {items.map((item, index) => (
          <div
            key={index}
            className="rounded-[var(--radius)] border border-[var(--card-border)] bg-white p-[var(--card-pad)]"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[var(--fs-sm)] font-semibold text-[var(--muted-foreground)]">商品 {index + 1}</span>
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
                  placeholder="小计(可改)"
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

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label htmlFor="rc-total">总计（元，可手动修改）</Label>
            <Input
              id="rc-total"
              inputMode="decimal"
              placeholder={`自动合计 ¥${autoTotal.toFixed(2)}`}
              value={totalText}
              onChange={(e) => setTotalText(e.target.value)}
            />
          </div>
          <div>
            <Label>小票照片（可选）</Label>
            <AppButton size="md" variant="outline" onClick={handleNativePick}>
              <Camera size={20} /> 拍照 / 相册
            </AppButton>
          </div>
        </div>
        {receiptImage && (
          <div className="flex items-center gap-[var(--gap)]">
            <button
              type="button"
              aria-label="查看小票照片"
              onClick={() => setPreviewImage(receiptImage)}
              className="lf-control overflow-hidden rounded-[var(--radius)] border border-[var(--card-border)]"
            >
              <img src={receiptImage} alt="小票" className="h-20 w-20 rounded-[var(--radius)] object-cover" />
            </button>
            <AppButton size="sm" variant="ghost" onClick={() => setReceiptImage(null)} className="text-[var(--expense)]">
              <Trash2 size={18} /> 删除照片
            </AppButton>
          </div>
        )}
        {barcode && (
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
            条码：<span className="tabular-nums">{barcode}</span>
          </p>
        )}
        {ocrText && (
          <div>
            <Label htmlFor="rc-ocr">OCR 原文（留痕，可核对）</Label>
            <Textarea
              id="rc-ocr"
              rows={2}
              readOnly
              value={ocrText}
              className="text-[var(--fs-sm)] text-[var(--muted-foreground)]"
            />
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

        <div>
          <Label htmlFor="rc-note">备注（可选）</Label>
          <Textarea id="rc-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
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
      <Modal open={previewImage !== null} onClose={() => setPreviewImage(null)} title="小票照片">
        {previewImage && <img src={previewImage} alt="小票大图" className="w-full rounded-[var(--radius)]" />}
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


