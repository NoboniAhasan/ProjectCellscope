import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

export const buttonVariants = cva(
  'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap border border-transparent font-medium transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary/85',
        glass: 'border-border bg-card text-foreground hover:border-muted-foreground/45 hover:bg-secondary',
        ghost: 'text-muted-foreground hover:bg-secondary hover:text-foreground',
        danger: 'border-rose-400/25 bg-rose-500/10 text-rose-800 hover:bg-rose-500/20',
        success: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/20',
      },
      size: {
        sm: 'h-8 gap-1.5 rounded-full px-3 text-xs',
        md: 'h-10 gap-2 rounded-full px-4 text-sm',
        lg: 'h-12 gap-2.5 rounded-full px-5 text-sm',
      },
    },
    defaultVariants: { variant: 'glass', size: 'md' },
  },
);

interface Props extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant, size, loading, icon, className, children, disabled, type = 'button', ...rest }, ref,
) {
  return (
    <button {...rest} ref={ref} type={type} disabled={disabled || loading} aria-busy={loading}
      className={cn(buttonVariants({ variant, size }), className)}>
      {loading ? <Loader2 aria-hidden className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});
