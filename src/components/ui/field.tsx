import {
  forwardRef,
  type InputHTMLAttributes,
  type LabelHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/utils';

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('mb-2 block text-[var(--fs-sm)] font-medium text-[var(--muted-foreground)]', className)}
      {...props}
    />
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'lf-control w-full rounded-[var(--radius)] border border-[var(--input)] bg-white px-4 text-[var(--fs-base)] focus:outline-none focus:border-[var(--ring)]',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-[var(--radius)] border border-[var(--input)] bg-white px-4 py-3 text-[var(--fs-base)] focus:outline-none focus:border-[var(--ring)]',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'lf-control w-full rounded-[var(--radius)] border border-[var(--input)] bg-white px-4 text-[var(--fs-base)] focus:outline-none focus:border-[var(--ring)]',
        className,
      )}
      {...props}
    />
  ),
);
Select.displayName = 'Select';
