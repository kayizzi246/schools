import Image from 'next/image';
import { API_URL } from '@/lib/api';
import { cn } from '@/lib/utils';
import heroImage from '../../../public/images/hero.png';

/** The picture side of the login and sign-up pages: a full-height panel on desktop, a short banner on phones. */
export function AuthArt({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[24px] bg-[radial-gradient(120%_90%_at_80%_0%,#2340c8_0%,#091e6c_55%,#061450_100%)]',
        className,
      )}
    >
      {!compact && (
        <div className="relative z-10 max-w-md p-10 xl:p-12">
          <p className="font-display text-[26px] leading-tight font-extrabold text-white xl:text-[30px]">
            Every school, fee and study guide, checked before it goes live.
          </p>
          <p className="mt-3 text-[#c9d4f5]">
            Compare schools, universities and colleges across Uganda and talk to them directly.
          </p>
        </div>
      )}
      <Image
        src={heroImage}
        alt=""
        priority
        sizes={compact ? '100vw' : '50vw'}
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-auto w-[92%] max-w-[640px]',
          compact && 'top-3 bottom-auto w-[86%]',
        )}
      />
    </div>
  );
}

export function AuthHeading({ title, text, wave = false }: { title: string; text: string; wave?: boolean }) {
  return (
    <div>
      <h1 className="text-[24px] leading-tight font-bold text-ink md:text-[28px]">
        {title}
        {wave && (
          <span className="ml-2 inline-block" aria-hidden>
            👋
          </span>
        )}
      </h1>
      <p className="mt-3 leading-relaxed text-muted">{text}</p>
    </div>
  );
}

export function OrDivider({ label = 'Or' }: { label?: string }) {
  return (
    <div className="my-6 flex items-center gap-4 text-sm text-muted" role="separator" aria-label={label}>
      <span className="h-px flex-1 bg-line" />
      <span aria-hidden>{label}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

const alt =
  'inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-[9px] bg-[#eef2f8] px-4 text-[13px] font-medium text-ink transition-colors hover:bg-[#e3e9f3]';

/** Sends the browser to the API, which hands over to Google and comes back logged in. */
export function GoogleButton({
  next,
  label = 'Continue with Google',
}: {
  next?: string | null;
  label?: string;
}) {
  const q = next ? `?${new URLSearchParams({ next })}` : '';
  return (
    <a href={`${API_URL}/auth/google${q}`} className={alt}>
      <GoogleMark />
      {label}
    </a>
  );
}

export function AltButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={alt} {...props}>
      {children}
    </button>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z"
      />
      <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"
      />
    </svg>
  );
}
