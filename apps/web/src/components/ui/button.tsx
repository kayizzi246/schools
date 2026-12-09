import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[9px] px-4 text-[14px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-orange text-on-orange hover:bg-orange-hover',
        navy: 'bg-navy text-white hover:bg-navy-deep',
        outline: 'border border-line bg-white text-ink hover:bg-page',
        ghost: 'text-ink hover:bg-page',
        ghostLight: 'border border-white/40 text-white hover:bg-white/10',
        danger: 'bg-bad text-white hover:opacity-90',
        link: 'min-h-0 px-0 text-navy underline-offset-4 hover:underline',
      },
      size: { sm: 'min-h-9 px-3 text-sm', md: '', lg: 'min-h-12 px-6 text-base', icon: 'w-11 px-0' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = 'Button';
