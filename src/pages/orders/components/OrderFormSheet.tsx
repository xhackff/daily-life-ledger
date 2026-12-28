import { useRef, useState, type ChangeEvent } from 'react';
import { Camera, Trash2, Wallet, Bell, ReceiptText } from 'lucide-react';
import { toast } from 'sonner';
import { useApp, genId, nowStamps } from '@/store/AppContext';
import type { ExpenseCategory, Id, Order, OrderStatus, ShopPlatform, Transaction } from '@/types';
import {
  EXPENSE_CATEGORIES,
  ORDER_STATUS_LABEL,
  formatDateTimeSafe,
  formatMoney,
  nowISO,
  parseMoney,
} from '@/lib/format';
import { compressImage, pickImage, requestNotificationPermission, scheduleNotification } from '@/lib/services';
import { Sheet, Modal } from '@/components/ui/modal';
import { AppButton } from '@/components/ui/button';
import { Label, Input, Textarea, Select } from '@/components/ui/field';
import {
  SHOP_PLATFORMS,
  isoToLocalInput,
  localInputToIso,
  hashNotifyId,
} from './statusMeta';

interface OrderDraft {
  platform: ShopPlatform;
  title: string;
  spec: string;
  quantity: number;
  amount: number;
  orderNo: string;
  expressNo: string;
  expressCompany: string;
  pickupCode: string;
  station: string;
  status: OrderStatus;
  orderedAt: string | null;
  shippedAt: string | null;
  arrivedAt: string | null;
  deadlineAt: string | null;
  note: string;
  screenshot: string | null;
  countedAsExpense: boolean;
  linkedTxId: Id | null;
}

function emptyDraft(): OrderDraft {
  return {
    platform: '淘宝',
    title: '',
    spec: '',
    quantity: 1,
    amount: 0,
    orderNo: '',
    expressNo: '',
    expressCompany: '',
    pickupCode: '',
    station: '',
    status: 'pending_shipment',
    orderedAt: null,
    shippedAt: null,
    arrivedAt: null,
    deadlineAt: null,
    note: '',
    screenshot: null,
    countedAsExpense: false,
    linkedTxId: null,
  };
}

interface OrderFormSheetProps {
  open: boolean;
  editing: Order | null;
  onClose: () => void;
}

export function OrderFormSheet({ open, editing, onClose }: OrderFormSheetProps) {
  const { state, upsert, remove } = useApp();
  const [draft, setDraft] = useState<OrderDraft>(() => {
    if (!editing) return emptyDraft();
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = editing;
    void _id;
    void _c;
    void _u;
    return { ...emptyDraft(), ...rest };
  });
  const [reminderLocal, setReminderLocal] = useState<string>(() => isoToLocalInput(editing?.deadlineAt));
  const [expenseCat, setExpenseCat] = useState<ExpenseCategory>('其他');
  const [deleteAsk, setDeleteAsk] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof OrderDraft>(key: K, value: OrderDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const expenseTxs = state.transactions.filter((t) => t.type === 'expense');
  const linkedTx = draft.linkedTxId
    ? expenseTxs.find((t) => t.id === draft.linkedTxId)
    : undefined;

  async function handlePickScreenshot() {
    try {
      const res = await pickImage();
      set('screenshot', res.dataUrl);
    } catch {
      // 浏览器（Web）降级：走页面内文件选择入口，不抛未捕获异常
      fileRef.current?.click();
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result ?? '');
      try {
        const compressed = await compressImage(raw);
        set('screenshot', compressed);
      } catch {
        set('screenshot', raw);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function createLinkedExpense() {
    if (draft.amount <= 0) {
      toast.error('请先填写订单金额，再记录支出');
      return;
    }
    const tx: Transaction = {
      id: genId(),
      type: 'expense',
      category: expenseCat,
      subCategory: '网购订单',
      amount: draft.amount,
      occurredAt: draft.orderedAt ?? nowISO(),
      merchant: draft.platform,
      paymentMethod: '其他',
      note: `${draft.platform} · ${draft.title || '网购商品'}`,
      receiptImage: draft.screenshot,
      linkedWorkId: null,
      ...nowStamps(),
    };
    upsert('transactions', tx);
    setDraft((prev) => ({ ...prev, countedAsExpense: true, linkedTxId: tx.id }));
    toast.success('已生成一笔关联支出，订单不会重复记账');
  }

  async function handleSave() {
    if (!draft.title.trim()) {
      toast.error('请填写商品名称');
      return;
    }
    if (draft.amount < 0) {
      toast.error('金额不能为负数');
      return;
    }

    const stamps = editing ? { createdAt: editing.createdAt, updatedAt: nowISO() } : nowStamps();
    const order: Order = {
      id: editing?.id ?? genId(),
      ...draft,
      ...stamps,
    };
    upsert('orders', order);

    // 取件提醒：调度本地通知；Web 环境为空操作，需真机验证送达，不在此承诺后台一定送达
    if (reminderLocal) {
      const at = localInputToIso(reminderLocal);
      if (at) {
        try {
          await requestNotificationPermission();
          await scheduleNotification({
            notifyId: hashNotifyId(order.id),
            title: '取件提醒',
            body: `${order.platform} · ${order.title}${order.pickupCode ? ` · 取件码 ${order.pickupCode}` : ''}`,
            at: new Date(at),
          });
          toast.info('已设置取件提醒（系统通知需在安卓真机验证送达）');
        } catch {
          toast.info('提醒设置失败，可在真机上重试；浏览器环境不会实际弹出通知');
        }
      }
    }

    toast.success(editing ? '订单已更新' : '订单已保存');
    onClose();
  }

  function handleDeleteOrder(alsoDeleteTx: boolean) {
    if (editing) {
      remove('orders', editing.id);
      if (alsoDeleteTx && editing.linkedTxId) {
        remove('transactions', editing.linkedTxId);
      }
      toast.success(alsoDeleteTx ? '订单与关联支出已删除' : '订单已删除（关联支出保留）');
    }
    setDeleteAsk(false);
    onClose();
  }

  const statusOptions = Object.entries(ORDER_STATUS_LABEL) as [OrderStatus, string][];

  return (
    <Sheet open={open} onClose={onClose} title={editing ? '编辑订单' : '新增订单'}>
      <div className="flex max-h-[70dvh] flex-col gap-[var(--gap)] overflow-y-auto">
        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label>购物平台</Label>
            <Select
              value={draft.platform}
              onChange={(e) => set('platform', e.target.value as ShopPlatform)}
            >
              {SHOP_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>订单状态</Label>
            <Select
              value={draft.status}
              onChange={(e) => set('status', e.target.value as OrderStatus)}
            >
              {statusOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <Label>商品名称</Label>
          <Input
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="如：保暖外套、手机壳"
          />
        </div>

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label>规格 / 颜色</Label>
            <Input
              value={draft.spec}
              onChange={(e) => set('spec', e.target.value)}
              placeholder="如：黑色 L 码"
            />
          </div>
          <div>
            <Label>数量</Label>
            <Input
              type="number"
              min={1}
              value={draft.quantity}
              onChange={(e) =>
                set('quantity', Math.max(1, Math.floor(Number(e.target.value) || 1)))
              }
            />
          </div>
        </div>

        <div>
          <Label>订单金额（元）</Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={draft.amount}
            onChange={(e) => set('amount', parseMoney(e.target.value))}
          />
        </div>

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label>订单号</Label>
            <Input
              value={draft.orderNo}
              onChange={(e) => set('orderNo', e.target.value)}
              placeholder="可留空"
            />
          </div>
          <div>
            <Label>快递单号</Label>
            <Input
              value={draft.expressNo}
              onChange={(e) => set('expressNo', e.target.value)}
              placeholder="可留空"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label>快递公司</Label>
            <Input
              value={draft.expressCompany}
              onChange={(e) => set('expressCompany', e.target.value)}
              placeholder="如：中通、顺丰"
            />
          </div>
          <div>
            <Label>取件码</Label>
            <Input
              value={draft.pickupCode}
              onChange={(e) => set('pickupCode', e.target.value)}
              placeholder="如：3-2-1024"
            />
          </div>
        </div>

        <div>
          <Label>驿站 / 快递柜位置</Label>
          <Input
            value={draft.station}
            onChange={(e) => set('station', e.target.value)}
            placeholder="如：小区南门菜鸟驿站"
          />
        </div>

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label>下单时间</Label>
            <Input
              type="datetime-local"
              value={isoToLocalInput(draft.orderedAt)}
              onChange={(e) => set('orderedAt', localInputToIso(e.target.value))}
            />
          </div>
          <div>
            <Label>发货时间</Label>
            <Input
              type="datetime-local"
              value={isoToLocalInput(draft.shippedAt)}
              onChange={(e) => set('shippedAt', localInputToIso(e.target.value))}
            />
          </div>
          <div>
            <Label>到达驿站时间</Label>
            <Input
              type="datetime-local"
              value={isoToLocalInput(draft.arrivedAt)}
              onChange={(e) => set('arrivedAt', localInputToIso(e.target.value))}
            />
          </div>
          <div>
            <Label>取件截止时间</Label>
            <Input
              type="datetime-local"
              value={isoToLocalInput(draft.deadlineAt)}
              onChange={(e) => set('deadlineAt', localInputToIso(e.target.value))}
            />
          </div>
        </div>

        <div>
          <Label>备注</Label>
          <Textarea
            rows={3}
            value={draft.note}
            onChange={(e) => set('note', e.target.value)}
            placeholder="其他需要记下的内容"
          />
        </div>

        {/* 订单 / 短信截图 */}
        <div className="flex flex-col gap-2">
          <Label>订单或短信截图</Label>
          {draft.screenshot && (
            <img
              src={draft.screenshot}
              alt="订单截图"
              className="max-h-40 w-full rounded-[var(--radius)] border border-[var(--card-border)] object-contain bg-white"
            />
          )}
          <div className="flex flex-wrap gap-[var(--gap)]">
            <AppButton variant="outline" size="md" onClick={handlePickScreenshot}>
              <Camera size={18} aria-hidden />
              {draft.screenshot ? '重拍 / 更换' : '拍照或相册选择'}
            </AppButton>
            {draft.screenshot && (
              <AppButton variant="danger" size="sm" onClick={() => set('screenshot', null)}>
                <Trash2 size={16} aria-hidden />
                删除截图
              </AppButton>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {/* 账本关联：避免重复记账 */}
        <div className="flex flex-col gap-3 rounded-[var(--radius)] border border-[var(--card-border)] bg-[var(--muted)] p-[var(--card-pad)]">
          <div className="flex items-center gap-2">
            <Wallet size={20} aria-hidden />
            <span className="text-[var(--fs-md)] font-semibold">日常支出关联</span>
          </div>
          <label className="flex items-center gap-3 text-[var(--fs-base)]">
            <input
              type="checkbox"
              className="lf-control"
              checked={draft.countedAsExpense}
              onChange={(e) => {
                const checked = e.target.checked;
                setDraft((prev) => ({
                  ...prev,
                  countedAsExpense: checked,
                  linkedTxId: checked ? prev.linkedTxId : null,
                }));
              }}
            />
            该订单已计入日常支出（勾选后不再重复扣账）
          </label>

          {draft.countedAsExpense && (
            <div className="flex flex-col gap-2">
              <Label>关联已有支出记录</Label>
              <Select
                value={draft.linkedTxId ?? ''}
                onChange={(e) => set('linkedTxId', (e.target.value || null) as Id | null)}
              >
                <option value="">未关联（请选择一笔支出）</option>
                {expenseTxs.map((tx) => (
                  <option key={tx.id} value={tx.id}>
                    {formatMoney(tx.amount)} · {tx.category} · {formatDateTimeSafe(tx.occurredAt)}
                  </option>
                ))}
              </Select>
              {linkedTx && (
                <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
                  关联支出：{formatMoney(linkedTx.amount)} · {linkedTx.merchant || linkedTx.note} ·{' '}
                  {formatDateTimeSafe(linkedTx.occurredAt)}
                </p>
              )}
              {!linkedTx && draft.linkedTxId && (
                <p className="text-[var(--fs-sm)] text-[var(--warn-amber)]">
                  关联的支出记录已不存在，请重新选择
                </p>
              )}
            </div>
          )}

          {!draft.countedAsExpense && (
            <div className="flex flex-col gap-2">
              <Label>新支出分类（同时记一笔支出时使用）</Label>
              <Select
                value={expenseCat}
                onChange={(e) => setExpenseCat(e.target.value as ExpenseCategory)}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              <AppButton variant="secondary" size="md" onClick={createLinkedExpense}>
                <ReceiptText size={18} aria-hidden />
                同时记一笔支出（{formatMoney(draft.amount)}）
              </AppButton>
            </div>
          )}
        </div>

        {/* 取件提醒 */}
        <div className="flex flex-col gap-2 rounded-[var(--radius)] border border-[var(--card-border)] bg-[var(--muted)] p-[var(--card-pad)]">
          <div className="flex items-center gap-2">
            <Bell size={20} aria-hidden />
            <span className="text-[var(--fs-md)] font-semibold">取件提醒</span>
          </div>
          <Label>提醒时间（保存后调度本地通知）</Label>
          <div className="flex gap-[var(--gap)]">
            <Input
              type="datetime-local"
              value={reminderLocal}
              onChange={(e) => setReminderLocal(e.target.value)}
            />
            {reminderLocal && (
              <AppButton variant="outline" size="md" onClick={() => setReminderLocal('')}>
                取消提醒
              </AppButton>
            )}
          </div>
          <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
            系统通知仅在安卓真机生效；浏览器环境为空操作，后台是否准时送达需真机验证。
          </p>
        </div>

        {/* 底部操作 */}
        <div className="flex flex-wrap items-center justify-between gap-[var(--gap)] pt-2">
          {editing ? (
            <AppButton variant="danger" size="md" onClick={() => setDeleteAsk(true)}>
              <Trash2 size={18} aria-hidden />
              删除订单
            </AppButton>
          ) : (
            <span />
          )}
          <div className="flex gap-[var(--gap)]">
            <AppButton variant="outline" onClick={onClose}>
              取消
            </AppButton>
            <AppButton variant="primary" size="lg" onClick={handleSave}>
              保存订单
            </AppButton>
          </div>
        </div>
      </div>

      <Modal
        open={deleteAsk}
        onClose={() => setDeleteAsk(false)}
        title="删除订单"
      >
        <p className="mb-[var(--gap)] text-[var(--fs-base)]">
          {editing?.linkedTxId
            ? '该订单关联了一笔支出记录。删除订单时是否一并删除这笔支出？'
            : '确定删除这条订单记录吗？删除后无法恢复。'}
        </p>
        <div className="flex flex-wrap justify-end gap-[var(--gap)]">
          <AppButton variant="outline" onClick={() => setDeleteAsk(false)}>
            取消
          </AppButton>
          {editing?.linkedTxId && (
            <AppButton variant="outline" onClick={() => handleDeleteOrder(false)}>
              仅删除订单
            </AppButton>
          )}
          <AppButton variant="danger" onClick={() => handleDeleteOrder(Boolean(editing?.linkedTxId))}>
            {editing?.linkedTxId ? '删除订单并删除支出' : '确认删除'}
          </AppButton>
        </div>
      </Modal>
    </Sheet>
  );
}
