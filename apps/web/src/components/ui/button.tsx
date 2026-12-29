import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'btn inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] px-4 text-[15px] font-semibold transition-[background-color,border-color,box-shadow,transform,filter] duration-150 active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/25 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'btn-primary bg-orange text-on-orange hover:bg-orange-hover',
        navy: 'btn-navy bg-navy text-white hover:bg-navy-deep',
        outline: 'btn-outline border border-line bg-white text-ink hover:border-ink/20 hover:bg-page',
        ghost: 'btn-ghost text-ink hover:bg-page',
        ghostLight: 'border border-white/40 text-white hover:bg-white/10',
        danger: 'btn-danger bg-bad text-white hover:opacity-90',
        link: 'btn-link min-h-0 px-0 text-navy underline-offset-4 hover:underline',
      },
      size: {
        sm: 'btn-sm min-h-9 px-3 text-sm max-sm:min-h-11',
        md: '',
        lg: 'min-h-12 px-5 text-base',
        icon: 'btn-icon w-11 px-0',
      },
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
