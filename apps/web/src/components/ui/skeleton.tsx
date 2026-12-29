import { cn } from '@/lib/utils';

/** shadcn/ui skeleton: a grey block with a light band while content loads. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('shimmer rounded-[12px]', className)} {...props} />;
}
