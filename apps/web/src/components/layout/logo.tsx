import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        'font-heading text-lg font-[900] tracking-[0.03em] md:text-xl',
        dark ? 'text-navy' : 'text-white',
        className,
      )}
    >
      SCHOOLS<span className={dark ? 'text-orange-text' : 'text-orange'}>PORTAL UG</span>
      <span className="sr-only">, home</span>
    </Link>
  );
}
