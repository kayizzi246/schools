import { cn } from '@/lib/utils';

/** shadcn/ui skeleton: a soft pulsing block while content loads. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-pulse rounded-[12px] bg-[#e9edf1]', className)} {...props} />;
}
