import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
}

/** 居中弹窗 */
export function Modal({ open, onClose, title, children, className }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className={cn(
          'relative w-full max-w-md rounded-[var(--radius)] bg-[var(--card)] p-[var(--card-pad)] shadow-xl',
          className,
        )}
      >
        {title && (
          <div className="mb-[var(--gap)] flex items-center justify-between">
            <h2 className="text-[var(--fs-lg)] font-semibold">{title}</h2>
            <button aria-label="关闭" onClick={onClose} className="lf-control p-2">
              <X size={22} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** 底部弹层（Sheet），适合表单与选择面板 */
export function Sheet({ open, onClose, title, children, className }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className={cn(
          'relative w-full rounded-t-[var(--radius)] bg-[var(--card)] p-[var(--card-pad)] pb-[calc(var(--card-pad)+env(safe-area-inset-bottom))] shadow-xl',
          className,
        )}
      >
        {title && (
          <div className="mb-[var(--gap)] flex items-center justify-between">
            <h2 className="text-[var(--fs-lg)] font-semibold">{title}</h2>
            <button aria-label="关闭" onClick={onClose} className="lf-control p-2">
              <X size={22} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
