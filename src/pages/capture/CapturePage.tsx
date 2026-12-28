import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Scale, ReceiptText, Share2, Tag, Type } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { AppButton } from '@/components/ui/button';
import { Label, Input, Select, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import { parseMoney } from '@/lib/format';
import { compressImage, pickImage, sharePayload } from '@/lib/services';
import { ReceiptSheet } from './components/ReceiptSheet';
import { WeighLabelSheet } from './components/WeighLabelSheet';
import type { Transaction } from '@/types';

export function CapturePage() {
  const { upsert } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [weighOpen, setWeighOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // 识别辅助：手动填写商品名 / 价格 / 分类 / 条码
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCategory, setItemCategory] = useState('其他');
  const [barcode, setBarcode] = useState('');
  const [manualNote, setManualNote] = useState('');

  useEffect(() => {
    if (!receiptOpen && !weighOpen) setPhoto(null);
  }, [receiptOpen, weighOpen]);

  const handlePickFile = async (file: File) => {
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const compressed = await compressImage(String(reader.result ?? ''));
        setPhoto(compressed);
        toast.success('照片已保存到本机，可分享给外部工具识别');
      };
      reader.readAsDataURL(file);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '图片读取失败');
    }
  };

  const handleNativePick = async () => {
    try {
      const res = await pickImage();
      setPhoto(res.dataUrl);
    } catch (e) {
      if (fileRef.current) fileRef.current.click();
      toast.info(e instanceof Error ? e.message : '请从相册选择照片');
    }
  };

  const shareImage = async () => {
    if (!photo) {
      toast.error('请先拍照或选择一张图片');
      return;
    }
    const ok = await sharePayload({
      title: '识别这张图片',
      text: itemName ? `请识别：${itemName}` : '请识别图片中的商品或物体',
      image: photo,
    });
    if (ok) toast.success('已调出系统分享，可选择豆包或浏览器搜索');
    else toast.info('当前环境未直接打开分享；可长按图片保存后，到豆包或搜索框手动上传');
  };

  const shareText = async () => {
    const keywords = [itemName, barcode ? `条码 ${barcode}` : ''].filter(Boolean).join(' ');
    if (!keywords) {
      toast.error('请先填写商品名称或条码');
      return;
    }
    const ok = await sharePayload({ title: '商品关键词', text: keywords });
    if (ok) {
      toast.success('关键词已分享，可粘贴到搜索或豆包');
    } else {
      try {
        await navigator.clipboard.writeText(keywords);
        toast.success('关键词已复制，可粘贴到搜索或豆包');
      } catch {
        toast.info('请手动复制关键词去搜索');
      }
    }
  };

  const saveManualTx = () => {
    const amount = parseMoney(itemPrice);
    if (!itemName.trim()) {
      toast.error('请填写商品名称');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('请填写有效的商品价格');
      return;
    }
    const stamps = nowStamps();
    const tx: Transaction = {
      id: genId(),
      type: 'expense',
      category: itemCategory as Transaction['category'],
      subCategory: '拍照识别辅助',
      amount: Math.round(amount * 100) / 100,
      occurredAt: new Date().toISOString(),
      merchant: itemName.trim(),
      paymentMethod: '其他',
      note: [manualNote.trim(), barcode ? `条码：${barcode}` : ''].filter(Boolean).join('\n'),
      receiptImage: photo,
      evidenceKind: 'other',
      barcode: barcode.trim() || undefined,
      linkedWorkId: null,
      createdAt: stamps.createdAt,
      updatedAt: stamps.updatedAt,
    };
    upsert('transactions', tx);
    toast.success('已保存为支出记录，可在账本中修改');
    setItemName('');
    setItemPrice('');
    setBarcode('');
    setManualNote('');
    setPhoto(null);
  };

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      <Card>
        <CardHeader>
          <CardTitle>拍照入口</CardTitle>
        </CardHeader>
        <div className="flex flex-col gap-[var(--gap)]">
          <AppButton size="lg" variant="primary" onClick={() => setReceiptOpen(true)}>
            <ReceiptText size={22} />
            纸质小票
          </AppButton>
          <AppButton size="lg" variant="outline" onClick={() => setWeighOpen(true)}>
            <Scale size={22} />
            称重标签
          </AppButton>
          <AppButton size="lg" variant="outline" onClick={handleNativePick}>
            <Camera size={22} />
            通用商品 / 物体
          </AppButton>
        </div>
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
      </Card>

      {/* 识别辅助 */}
      <Card>
        <CardHeader>
          <CardTitle>识别辅助（外部工具兜底）</CardTitle>
        </CardHeader>
        <p className="mb-[var(--gap)] text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          本应用不接入云端 OCR 或视觉识别密钥。拍照后可通过系统分享把图片或关键词发给豆包、浏览器搜索等外部工具；识别结果回到 App 后由你手动确认入账，错误结果可修改或删除。
        </p>

        {photo ? (
          <div className="mb-[var(--gap)] flex items-center gap-[var(--gap)]">
            <button
              type="button"
              aria-label="查看照片"
              onClick={() => setPreview(photo)}
              className="lf-control overflow-hidden rounded-[var(--radius)] border border-[var(--card-border)]"
            >
              <img src={photo} alt="待识别照片" className="h-20 w-20 object-cover" />
            </button>
            <div className="flex flex-col gap-1">
              <AppButton size="sm" variant="outline" onClick={handleNativePick}>
                <Camera size={18} /> 重拍 / 换图
              </AppButton>
              <AppButton size="sm" variant="ghost" onClick={() => setPhoto(null)} className="text-[var(--expense)]">
                删除照片
              </AppButton>
            </div>
          </div>
        ) : (
          <AppButton size="md" variant="outline" className="mb-[var(--gap)]" onClick={handleNativePick}>
            <ImageIcon size={20} /> 先拍照或从相册选择
          </AppButton>
        )}

        <div className="flex flex-col gap-[var(--gap)]">
          <div>
            <Label htmlFor="cp-name">商品 / 物体名称（手动填写）</Label>
            <Input
              id="cp-name"
              placeholder="如 某品牌饮料、路边植物"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <div>
              <Label htmlFor="cp-price">价格（元，可选）</Label>
              <Input
                id="cp-price"
                inputMode="decimal"
                placeholder="如 6.50"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="cp-category">支出分类</Label>
              <Select id="cp-category" value={itemCategory} onChange={(e) => setItemCategory(e.target.value)}>
                <option value="餐饮">餐饮</option>
                <option value="交通">交通</option>
                <option value="超市">超市</option>
                <option value="其他">其他</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="cp-barcode">条码 / 编号（可选，手动输入）</Label>
            <Input
              id="cp-barcode"
              placeholder="条码仅提供编码，商品名和价格需手动核对"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="cp-note">备注（可选）</Label>
            <Textarea id="cp-note" rows={2} value={manualNote} onChange={(e) => setManualNote(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-[var(--gap)]">
            <AppButton variant="outline" onClick={shareImage}>
              <Share2 size={20} /> 分享图片识别
            </AppButton>
            <AppButton variant="outline" onClick={shareText}>
              <Type size={20} /> 只分享关键词
            </AppButton>
          </div>

          <div className="flex gap-[var(--gap)]">
            <AppButton variant="ghost" className="flex-1" onClick={() => (window.location.hash = '#/ledger')}>
              去账本查看
            </AppButton>
            <AppButton variant="primary" className="flex-1" onClick={saveManualTx}>
              <Tag size={20} /> 保存为支出
            </AppButton>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>说明与边界</CardTitle>
        </CardHeader>
        <ul className="flex flex-col gap-2 text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          <li>· 识别结果仅供辅助，名称、价格、分类均可人工修改；错误记录可在账本中删除。</li>
          <li>· 条码只能稳定提供编码，不承诺自动匹配商品库；无匹配时以手动填写为准。</li>
          <li>· 称重标签按 重量 × 单价 计算总价；g 先换算为 kg，总价可直接手动修改。</li>
          <li>· 系统分享能否直接打开豆包对话页，取决于手机品牌与系统设置；未打开时可保存图片后手动上传。</li>
          <li>· 无网络或分享不可用时，照片、条码和手动录入仍可正常保存到本机。</li>
        </ul>
      </Card>

      <ReceiptSheet open={receiptOpen} onClose={() => setReceiptOpen(false)} />
      <WeighLabelSheet open={weighOpen} onClose={() => setWeighOpen(false)} />

      <Modal open={preview !== null} onClose={() => setPreview(null)} title="待识别照片">
        {preview && <img src={preview} alt="照片大图" className="w-full rounded-[var(--radius)]" />}
      </Modal>
    </div>
  );
}
