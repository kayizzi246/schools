import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main
      id="main"
      className="container-page flex min-h-[60vh] flex-col items-center justify-center gap-4 py-16 text-center"
    >
      <p className="font-display text-6xl font-bold text-orange-text">404</p>
      <h1 className="text-2xl font-bold">We couldn’t find that page</h1>
      <p className="max-w-md text-muted">
        The listing may have been removed or is waiting for verification. Try searching instead.
      </p>
      <Link href="/schools" className={buttonVariants()}>
        Search schools and courses
      </Link>
    </main>
  );
}
