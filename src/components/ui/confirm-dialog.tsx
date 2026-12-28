import { Modal } from './modal';
import { AppButton } from './button';
import { cn } from '@/lib/utils';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmText = '确认',
  cancelText = '取消',
  danger,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      {description && <p className="mb-[var(--gap)] text-[var(--fs-base)]">{description}</p>}
      <div className="flex gap-[var(--gap)] justify-end">
        <AppButton variant="outline" onClick={onCancel}>
          {cancelText}
        </AppButton>
        <AppButton variant={danger ? 'danger' : 'primary'} onClick={onConfirm} className={cn('min-w-24')}>
          {confirmText}
        </AppButton>
      </div>
    </Modal>
  );
}
