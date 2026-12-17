import * as React from 'react';
import { cn } from '@/lib/utils';

/** shadcn/ui table parts. The wrapper scrolls sideways inside its own box on phones. */
export function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div className="relative w-full overflow-x-auto" tabIndex={0}>
      <table className={cn('w-full caption-bottom text-[15.5px]', className)} {...props} />
    </div>
  );
}
export const TableHeader = (p: React.ComponentProps<'thead'>) => <thead {...p} />;
export const TableBody = ({ className, ...p }: React.ComponentProps<'tbody'>) => (
  <tbody className={cn('[&_tr:last-child]:border-0', className)} {...p} />
);
export const TableRow = ({ className, ...p }: React.ComponentProps<'tr'>) => (
  <tr className={cn('border-b border-[#eef1f4] transition-colors hover:bg-[#f8faf9]', className)} {...p} />
);
export const TableHead = ({ className, ...p }: React.ComponentProps<'th'>) => (
  <th
    className={cn(
      'h-11 px-4 text-left align-middle text-[13.5px] font-semibold tracking-[0.04em] whitespace-nowrap text-muted uppercase',
      className,
    )}
    {...p}
  />
);
export const TableCell = ({ className, ...p }: React.ComponentProps<'td'>) => (
  <td className={cn('px-4 py-3.5 align-middle', className)} {...p} />
);
