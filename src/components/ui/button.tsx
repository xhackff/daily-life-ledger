import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-[var(--radius)] font-medium transition-colors focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none lf-control',
  {
    variants: {
      variant: {
        primary: 'bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--olive-900)]',
        secondary: 'bg-[var(--secondary)] text-white hover:opacity-90',
        outline: 'border border-[var(--border)] bg-white text-[var(--foreground)] hover:bg-[var(--muted)]',
        ghost: 'text-[var(--foreground)] hover:bg-[var(--muted)]',
        danger: 'bg-[var(--expense)] text-white hover:opacity-90',
      },
      size: {
        md: 'px-4 text-[var(--fs-base)]',
        lg: 'px-5 text-[var(--fs-md)] lf-control-lg',
        sm: 'px-3 text-[var(--fs-sm)] min-h-10',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const AppButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
AppButton.displayName = 'AppButton';
