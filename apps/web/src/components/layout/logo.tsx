import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        'font-display text-lg font-[900] tracking-[0.03em] md:text-xl',
        dark ? 'text-navy' : 'text-white',
        className,
      )}
    >
      EDUCATION<span className={dark ? 'text-orange-text' : 'text-orange'}>LISTING</span>
      <span className="sr-only">, home</span>
    </Link>
  );
}
