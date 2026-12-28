import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Sheet } from '@/components/ui/modal';
import { AppButton } from '@/components/ui/button';
import { Label, Input, Select, Textarea } from '@/components/ui/field';
import { useApp, nowStamps, genId } from '@/store/AppContext';
import {
  calcMinutes,
  minutesToHours,
  PAYMENT_METHODS,
  todayDate,
} from '@/lib/format';
import type { PayStatus, PaymentMethod, WorkCheckin } from '@/types';

interface CheckinFormSheetProps {
  open: boolean;
  /** 编辑时传入已有记录；新建为 null */
  editing: WorkCheckin | null;
  onClose: () => void;
}

const PAY_STATUS_OPTIONS: { value: PayStatus; label: string }[] = [
  { value: 'paid', label: '已结' },
  { value: 'partial', label: '部分结算' },
  { value: 'unpaid', label: '未结' },
];

export function CheckinFormSheet({ open, editing, onClose }: CheckinFormSheetProps) {
  const { upsert } = useApp();
  const [date, setDate] = useState(todayDate());
  const [clockIn, setClockIn] = useState('');
  const [clockOut, setClockOut] = useState('');
  const [shiftName, setShiftName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [payStatus, setPayStatus] = useState<PayStatus>('unpaid');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('现金');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setDate(editing.date);
      setClockIn(editing.clockIn ?? '');
      setClockOut(editing.clockOut ?? '');
      setShiftName(editing.shiftName);
      setAmountText(editing.amount ? String(editing.amount.toFixed(2)) : '');
      setPayStatus(editing.payStatus);
      setPaymentMethod(editing.paymentMethod);
      setNote(editing.note);
    } else {
      setDate(todayDate());
      setClockIn('');
      setClockOut('');
      setShiftName('');
      setAmountText('');
      setPayStatus('unpaid');
      setPaymentMethod('现金');
      setNote('');
    }
  }, [open, editing]);

  const minutes = calcMinutes(clockIn || null, clockOut || null);
  const amount = Number.parseFloat(amountText.replace(/[¥,\s]/g, ''));
  const validAmount = Number.isFinite(amount) && amount >= 0;

  const handleSave = () => {
    if (!shiftName.trim()) {
      toast.error('请填写班次 / 工作内容');
      return;
    }
    if (!validAmount) {
      toast.error('请填写有效的日结金额');
      return;
    }
    const stamps = nowStamps();
    const item: WorkCheckin = {
      id: editing?.id ?? genId(),
      date: date || todayDate(),
      clockIn: clockIn || null,
      clockOut: clockOut || null,
      workMinutes: minutes,
      shiftName: shiftName.trim(),
      amount: Math.round(amount * 100) / 100,
      payStatus,
      paymentMethod,
      note: note.trim(),
      createdAt: editing?.createdAt ?? stamps.createdAt,
      updatedAt: stamps.updatedAt,
    };
    upsert('workCheckins', item);
    toast.success(editing ? '打卡记录已更新' : '打卡记录已保存');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={editing ? '编辑日结打卡' : '记一次日结打卡'}>
      <div className="flex flex-col gap-[var(--gap)]">
        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label htmlFor="ck-date">日期</Label>
            <Input
              id="ck-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="ck-amount">日结金额（元）</Label>
            <Input
              id="ck-amount"
              inputMode="decimal"
              placeholder="如 180.00"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label htmlFor="ck-in">上班时间</Label>
            <Input
              id="ck-in"
              type="time"
              value={clockIn}
              onChange={(e) => setClockIn(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="ck-out">下班时间</Label>
            <Input
              id="ck-out"
              type="time"
              value={clockOut}
              onChange={(e) => setClockOut(e.target.value)}
            />
          </div>
        </div>

        <p className="text-[var(--fs-sm)] text-[var(--muted-foreground)]">
          工时：{minutesToHours(minutes)}
          {minutes !== null && <span className="tabular-nums">（{minutes} 分钟）</span>}
        </p>

        <div>
          <Label htmlFor="ck-shift">班次 / 工作内容</Label>
          <Input
            id="ck-shift"
            placeholder="如 餐饮帮工、仓库分拣"
            value={shiftName}
            onChange={(e) => setShiftName(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-[var(--gap)]">
          <div>
            <Label htmlFor="ck-status">结算状态</Label>
            <Select
              id="ck-status"
              value={payStatus}
              onChange={(e) => setPayStatus(e.target.value as PayStatus)}
            >
              {PAY_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="ck-method">支付方式</Label>
            <Select
              id="ck-method"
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

        <div>
          <Label htmlFor="ck-note">备注（可选）</Label>
          <Textarea
            id="ck-note"
            rows={3}
            placeholder="如 雇主、地点、扣款或奖金说明"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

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
  );
}
