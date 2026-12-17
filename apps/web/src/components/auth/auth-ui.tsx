import Link from 'next/link';
import { API_URL } from '@/lib/api';
import { cn } from '@/lib/utils';

export function AuthHeading({ title, text, wave = false }: { title: string; text: string; wave?: boolean }) {
  return (
    <div>
      <h1
        id="auth-title"
        tabIndex={-1}
        className="outline-none text-balance text-[36px] leading-[1.08] font-[900] tracking-[-0.025em] text-ink md:text-[44px]"
      >
        {title}
        {wave && (
          <span className="ml-2 inline-block" aria-hidden>
            👋
          </span>
        )}
      </h1>
      <p className="mt-3 text-pretty text-[17.5px] leading-relaxed text-muted">{text}</p>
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
  'inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-[10px] border-[2.2px] border-[var(--field-border)] bg-transparent px-4 text-[16.5px] font-semibold text-ink transition-[background-color,border-color,transform] duration-150 hover:border-ink hover:bg-page active:scale-[.98]';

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

/** Main submit button of the auth forms: full width (the orange to gold is in globals.css, .auth-side). */
export const authSubmit = 'w-full';

/** Underlined text link of the auth pages. */
export const authLink =
  'font-semibold text-ink underline underline-offset-4 transition-colors hover:text-orange-text';

/** "New here? Create an account": one line under the main button. */
export function SwitchLine({
  text,
  href,
  children,
}: {
  text: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <p className="text-center text-[16.5px] text-ink">
      {text}{' '}
      <Link href={href} className={cn(authLink, 'inline-flex min-h-11 items-center')}>
        {children}
      </Link>
    </p>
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
