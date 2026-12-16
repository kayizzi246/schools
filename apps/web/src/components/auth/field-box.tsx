import { Check, type LucideIcon } from 'lucide-react';
import { normalizeUgPhone } from '@edu/shared';

/**
 * A field of the login and sign-up pages with an icon in front (owner, 2026-12-16: "advanced forms") and, when `ok`,
 * a green tick behind it. Looks: `.auth-field` in globals.css.
 */
export function FieldBox({
  icon: Icon,
  ok = false,
  children,
}: {
  icon: LucideIcon;
  ok?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="auth-field">
      {children}
      <Icon className="auth-field-icon" strokeWidth={2} aria-hidden />
      {ok && (
        <span className="auth-field-ok" aria-hidden>
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </div>
  );
}

export const isPhone = (v: string) => Boolean(normalizeUgPhone(v));
export const isEmail = (v: string) => /^\S+@\S+\.\S{2,}$/.test(v.trim());
