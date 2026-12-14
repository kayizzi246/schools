import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
  {
    variants: {
      tone: {
        green: 'bg-ok-bg text-ok',
        amber: 'bg-warn-bg text-warn',
        purple: 'bg-violet-bg text-violet',
        blue: 'bg-info-bg text-info',
        red: 'bg-bad-bg text-bad',
        grey: 'bg-neutral-bg text-muted',
      },
    },
    defaultVariants: { tone: 'grey' },
  },
);

const STATUS_TONE: Record<string, VariantProps<typeof badgeVariants>['tone']> = {
  VERIFIED: 'green',
  PUBLISHED: 'green',
  ADMITTED: 'green',
  ACCEPTED: 'green',
  LIVE: 'green',
  PAID: 'green',
  COMPLETED: 'green',
  NEW: 'amber',
  PENDING: 'amber',
  FEATURED: 'amber',
  REQUESTED: 'amber',
  REPLIED: 'purple',
  IN_REVIEW: 'blue',
  VISIT_BOOKED: 'blue',
  APPROVED: 'blue',
  REJECTED: 'red',
  FAILED: 'red',
  SUSPENDED: 'red',
  REMOVED: 'red',
};

export function Badge({
  className,
  tone,
  status,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants> & { status?: string }) {
  return (
    <span
      className={cn(badgeVariants({ tone: tone ?? (status ? STATUS_TONE[status] : undefined) }), className)}
      {...props}
    />
  );
}
