import { Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * A school's place in the national exams, the same gold badge everywhere (owner, 2026-12-30): "No. 1" on orange and
 * the exam under it. `line` = one line for tight places ("UACE No. 1").
 */
export function ExamBadge({
  rank,
  name,
  line = false,
  className,
}: {
  rank: number;
  /** "UACE 2025" */
  name: string;
  line?: boolean;
  className?: string;
}) {
  const no = `No. ${rank.toLocaleString('en-US')}`;
  if (line)
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1 rounded-full bg-orange px-2 text-[12.5px] leading-5 font-[800] whitespace-nowrap text-on-orange tabular-nums',
          className,
        )}
      >
        <Trophy className="size-3" strokeWidth={2.75} aria-hidden />
        {name.split(' ')[0]} {no}
      </span>
    );
  return (
    <span
      title={`Number ${rank.toLocaleString('en-US')} in Uganda, ${name}`}
      className={cn(
        'inline-flex w-max flex-col overflow-hidden rounded-[10px] bg-[#fff1de] text-center whitespace-nowrap ring-1 ring-orange',
        className,
      )}
    >
      <span className="flex items-center justify-center gap-1 bg-orange px-2.5 py-0.5 text-[14.5px] leading-5 font-[800] tracking-[-0.01em] text-on-orange tabular-nums">
        <Trophy className="size-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
        {no}
      </span>
      <span className="px-2 py-0.5 text-[12px] leading-4 font-semibold tracking-normal text-[#8a4b00]">
        {name}
      </span>
    </span>
  );
}
