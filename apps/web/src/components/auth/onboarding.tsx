'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  Backpack,
  BedDouble,
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  GraduationCap,
  House,
  Landmark,
  Loader2,
  Mail,
  Phone,
  School,
  Sun,
  UserRound,
  UserRoundCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  BOARDING_TYPES,
  CURRICULA,
  DISTRICTS,
  GENDERS,
  INSTITUTION_TYPES,
  SCHOOL_LEVELS,
  homeFor,
  label,
  registerSchema,
  safeNextPath,
  schoolProfileSchema,
  type Role,
} from '@edu/shared';
import {
  AuthHeading,
  GoogleButton,
  OrDivider,
  SwitchLine,
  authLink,
  authSubmit,
} from '@/components/auth/auth-ui';
import { FieldBox, isEmail, isPhone } from '@/components/auth/field-box';
import { Choices, Done, LivePage } from '@/components/auth/onboarding-parts';
import { PlaceField } from '@/components/auth/place-field';
import { PasswordInput } from '@/components/auth/password-input';
import { ACCOUNT_TYPES } from '@/components/auth/role-chooser';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';
import {
  EMPTY,
  createListing,
  keepListing,
  listingOf,
  isVisitor,
  stepsFor,
  type SignUp,
  type StepId,
} from '@/lib/onboarding';
import { cn } from '@/lib/utils';

const DRAFT = 'signup';
type Errors = Partial<Record<keyof SignUp | 'password', string>>;

const ICONS: Record<string, LucideIcon> = {
  KINDERGARTEN: Baby,
  PRIMARY: Backpack,
  O_LEVEL: BookOpen,
  A_LEVEL: GraduationCap,
  DAY: Sun,
  BOARDING: BedDouble,
  BOTH: House,
  UNIVERSITY: Landmark,
  COLLEGE: Building2,
  TECHNICAL: Wrench,
};
const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: label(v), icon: ICONS[v] }));
const plain = (list: readonly string[]) => list.map((v) => ({ value: v, label: label(v) }));

const PASSWORD_RULES: [string, (p: string) => boolean][] = [
  ['8 characters', (p) => p.length >= 8],
  ['A letter', (p) => /[A-Za-z]/.test(p)],
  ['A number', (p) => /\d/.test(p)],
];

/** This tab only; private windows may refuse. */
function store(f: SignUp | null) {
  try {
    if (f) sessionStorage.setItem(DRAFT, JSON.stringify(f));
    else sessionStorage.removeItem(DRAFT);
  } catch {
    /* nothing is kept */
  }
}

/**
 * Sign-up as an onboarding (owner, 2026-12-16: not a form): one short question per screen, other questions for
 * schools, institutions and teachers. Schools and institutions leave with a saved draft of their page, which
 * grows beside the questions while they answer. Answers stay in this browser tab; the password is never stored.
 */
export function Onboarding({ google, sms, mail }: { google: boolean; sms: boolean; mail: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'));
  // Links such as "List my school" already say who it is.
  const asked =
    ACCOUNT_TYPES.find((t) => t.role === params.get('type'))?.role ?? (isVisitor(next) ? 'LEARNER' : '');
  const [f, setF] = useState<SignUp>({
    ...EMPTY,
    role: asked,
    phone: (params.get('phone') ?? '').slice(0, 20), // typed on the "For schools" page
  });
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<StepId>(asked ? stepsFor(asked).find((s) => s !== 'role')! : 'role');
  const [back, setBack] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState<{ home: string; saved: boolean } | null>(null);
  const { pending, error, fieldErrors, run, setError } = useSubmit();
  const box = useRef<HTMLDivElement>(null);
  const [moved, setMoved] = useState(false);
  const reduce = useReducedMotion();
  /** The number that was found to have an account: offer to continue with it. */
  const [known, setKnown] = useState('');
  useEffect(() => {
    if (!isPhone(f.phone) || f.phone === known) return;
    let stale = false;
    const t = setTimeout(() => {
      api<{ registered: boolean }>('/auth/phone-check', { method: 'POST', json: { phone: f.phone } })
        .then((r) => !stale && setKnown(r.registered ? f.phone : ''))
        .catch(() => undefined); // the sign-up itself checks again
    }, 350);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [f.phone, known]);
  const hasAccount = Boolean(known) && known === f.phone;
  const continueWithAccount = () => {
    keepListing(f); // the school they described goes on that account
    store(null);
    router.push(`/login?${new URLSearchParams({ phone: f.phone, ...(next && { next }) })}`);
  };
  const steps = stepsFor(f.role);
  const at = steps.indexOf(step);
  const school = f.role === 'SCHOOL_ADMIN';
  const hasPage = school || f.role === 'INSTITUTION_ADMIN';

  // Back on the page: what was typed before (a link that names the account type or phone wins).
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null') as Partial<SignUp> | null;
      if (saved)
        setF((x) => ({
          ...x,
          ...saved,
          role: x.role || saved.role || '',
          phone: x.phone || saved.phone || '',
        }));
    } catch {
      /* nothing kept */
    }
  }, []);

  // A new screen: the cursor goes to its first field; on touch screens to the title, so no keyboard jumps up.
  useEffect(() => {
    if (!moved) return;
    const mouse = window.matchMedia('(pointer: fine)').matches;
    const field = mouse
      ? box.current?.querySelector<HTMLElement>('input:not([type="radio"], [type="checkbox"])')
      : null;
    (field ?? box.current?.querySelector<HTMLElement>('h1'))?.focus();
  }, [step, done, moved]);

  // The API refused the name or phone: show it where it was typed.
  useEffect(() => {
    if (!fieldErrors.phone && !fieldErrors.name) return;
    setErrors((e) => ({ ...e, phone: fieldErrors.phone, name: fieldErrors.name }));
    setStep('you');
  }, [fieldErrors]);

  const change = (patch: Partial<SignUp>) => {
    const form = { ...f, ...patch };
    setF(form);
    store(form);
    setErrors((e) => {
      const left = { ...e };
      for (const k of Object.keys(patch) as (keyof SignUp)[]) delete left[k];
      return left;
    });
  };
  const go = (to: StepId, backwards = false) => {
    setMoved(true);
    setBack(backwards);
    setErrors({});
    setError(null);
    setStep(to);
  };

  /** The rules of the API, so a mistake shows on its own screen. */
  const check = (id: StepId): Errors => {
    const bad: Errors = {};
    const { name, phone, email, password: secret } = registerSchema.shape;
    switch (id) {
      case 'place':
        if (!schoolProfileSchema.shape.name.safeParse(f.listingName).success)
          bad.listingName = school ? 'Enter the full name of the school' : 'Enter the full name';
        if (!f.districtSlug) bad.districtSlug = f.address ? 'Pick the district' : 'Enter your location';
        break;
      case 'levels':
        if (!f.levels.length) bad.levels = 'Pick at least one level';
        if (!f.curricula.length) bad.curricula = 'Pick at least one curriculum';
        break;
      case 'days':
        if (!f.boardingType) bad.boardingType = 'Pick one';
        if (!f.gender) bad.gender = 'Pick one';
        break;
      case 'type':
        if (!f.type) bad.type = 'Pick one';
        break;
      case 'you':
        if (!name.safeParse(f.name).success) bad.name = 'Enter your name';
        if (!phone.safeParse(f.phone).success) bad.phone = 'Enter a Ugandan phone number, like 0772 123 456';
        break;
      case 'password':
        if (!secret.safeParse(password).success)
          bad.password = 'Use at least 8 characters with a letter and a number';
        if (!email.safeParse(f.email).success) bad.email = 'Check this email address';
        break;
    }
    return bad;
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (step === 'you' && hasAccount) return continueWithAccount();
    const last = step === 'password';
    // At the end every screen is checked again: an answer may come from an older visit.
    for (const id of last ? steps : [step]) {
      const bad = check(id);
      if (!Object.keys(bad).length) continue;
      if (id !== step) go(id, true);
      setErrors(bad);
      setTimeout(
        () =>
          box.current
            ?.querySelector<HTMLElement>('[aria-invalid="true"], fieldset:has(p svg) input')
            ?.focus(),
        60,
      );
      return;
    }
    if (!last) return go(steps[at + 1]!);

    const res = await run(() =>
      api<{ phone?: string; user?: { role: Role } }>('/auth/register', {
        method: 'POST',
        json: { name: f.name, phone: f.phone, email: mail ? f.email : '', password, role: f.role },
      }),
    );
    if (!res) return;
    store(null);
    const home = next ?? homeFor(f.role as Role);
    if (res.user) {
      // SMS switched off: the account is ready and logged in.
      const listing = listingOf(f);
      if (next && !listing) return void (window.location.href = next);
      const saved = !listing || Boolean(await run(() => createListing(listing)));
      setMoved(true);
      setDone({ home, saved });
    } else if (res.phone) {
      keepListing(f);
      const q = new URLSearchParams({ phone: res.phone, purpose: 'VERIFY_PHONE' });
      if (next) q.set('next', home);
      router.push(`/verify?${q}`);
    }
  }

  const district = DISTRICTS.find((d) => d.slug === f.districtSlug)?.name;
  const first = f.name.trim().split(/\s+/)[0];
  const titles: Record<StepId, [string, string]> = {
    role: ['Create a free account', 'What do you run?'],
    place: school
      ? ['Register your school', 'Its name and where it is.']
      : ['Register your institution', 'Its name and where it is.'],
    levels: ['Which levels do you teach?', 'Pick all you have.'],
    days: ['Who comes to your school?', 'Parents search by this.'],
    type: ['What is it?', 'Add your courses later.'],
    you: [
      hasPage ? 'And you?' : 'What is your name?',
      hasPage ? 'For your account. Not shown on your page.' : 'For your account.',
    ],
    password: [first ? `Almost done, ${first}` : 'Almost done', 'Choose a password.'],
  };
  const [title, text] = titles[step];

  if (done)
    return (
      <div ref={box}>
        {hasPage && <LivePage f={f} district={district} />}
        <Done f={f} {...done} />
      </div>
    );

  return (
    <div ref={box}>
      {hasPage && step !== 'role' && <LivePage f={f} district={district} />}
      {step !== 'role' && (
        <div className="mb-6 flex items-center gap-3">
          {at > 0 && (
            <button
              type="button"
              onClick={() => go(steps[at - 1]!, true)}
              className="-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[9px] px-2 text-[16px] font-semibold text-ink hover:bg-page"
            >
              <ArrowLeft className="size-[18px]" aria-hidden /> Back
            </button>
          )}
          <span aria-hidden className="flex flex-1 gap-1.5">
            {steps.map((s, i) => (
              <span key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e5eae7]">
                <span
                  className="block h-full origin-left rounded-full bg-[#2a7a4f] transition-transform duration-500 motion-reduce:transition-none"
                  style={{ transform: `scaleX(${i <= at ? 1 : 0})` }}
                />
              </span>
            ))}
          </span>
          <span className="text-[14.5px] text-muted tabular-nums">
            <span className="sr-only">Step </span>
            {at + 1} of {steps.length}
          </span>
        </div>
      )}

      <motion.form
        key={step}
        method="post"
        onSubmit={onSubmit}
        noValidate
        aria-labelledby="auth-title"
        initial={reduce || !moved ? false : { opacity: 0, x: back ? -36 : 36 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <AuthHeading title={title} text={text} />
        <div className="mt-6 space-y-4">
          <FormAlert>{error}</FormAlert>

          {step === 'role' && (
            <ul className="grid gap-3">
              {ACCOUNT_TYPES.map((t) => (
                <li key={t.role}>
                  <button
                    type="button"
                    onClick={() => {
                      change({ role: t.role });
                      go(stepsFor(t.role)[1]!);
                    }}
                    className="ob-role group"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#e6f4ea] text-[#14532d]">
                      <t.icon className="size-[22px]" strokeWidth={1.75} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[18px] leading-tight font-[800] tracking-[-0.01em] text-ink">
                        {t.title}
                      </span>
                      <span className="mt-1 block text-[14.5px] font-[600] text-muted">{t.text}</span>
                    </span>
                    <ChevronRight
                      className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {step === 'place' && (
            <>
              <div>
                <Label htmlFor="listing-name">{school ? 'School name' : 'Name'}</Label>
                <FieldBox icon={school ? School : Landmark}>
                  <Input
                    id="listing-name"
                    autoComplete="organization"
                    maxLength={120}
                    placeholder={school ? 'e.g. Hilltop Primary School' : 'e.g. Hilltop University'}
                    value={f.listingName}
                    onChange={(e) => change({ listingName: e.target.value })}
                    aria-invalid={!!errors.listingName}
                  />
                </FieldBox>
                <FieldError>{errors.listingName}</FieldError>
              </div>
              <div>
                <Label htmlFor="listing-place">Location</Label>
                <PlaceField
                  id="listing-place"
                  value={{ address: f.address, districtSlug: f.districtSlug, lat: f.lat, lng: f.lng }}
                  onChange={(p) => change(p)}
                  invalid={!!errors.districtSlug}
                />
                <FieldError>{errors.districtSlug}</FieldError>
              </div>
            </>
          )}

          {step === 'levels' && (
            <>
              <Choices
                many
                name="levels"
                legend="Levels"
                value={f.levels}
                onChange={(levels) => change({ levels })}
                options={opts(SCHOOL_LEVELS)}
                error={errors.levels}
              />
              <Choices
                many
                name="curricula"
                legend="Curriculum"
                value={f.curricula}
                onChange={(curricula) => change({ curricula })}
                options={plain(CURRICULA)}
                error={errors.curricula}
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
              />
            </>
          )}

          {step === 'days' && (
            <>
              <Choices
                name="boarding"
                legend="Day or boarding"
                value={[f.boardingType]}
                onChange={([v = '']) => change({ boardingType: v })}
                options={opts(BOARDING_TYPES)}
                error={errors.boardingType}
                className="grid gap-2.5 sm:grid-cols-3"
              />
              <Choices
                name="gender"
                legend="Boys or girls"
                value={[f.gender]}
                onChange={([v = '']) => change({ gender: v })}
                options={plain(GENDERS)}
                error={errors.gender}
                className="grid grid-cols-3 gap-2.5"
              />
            </>
          )}

          {step === 'type' && (
            <Choices
              name="type"
              legend={title}
              hideLegend
              value={[f.type]}
              onChange={([v = '']) => change({ type: v })}
              options={opts(INSTITUTION_TYPES)}
              error={errors.type}
              className="grid gap-2.5 sm:grid-cols-3"
            />
          )}

          {step === 'you' && (
            <>
              <div>
                <Label htmlFor="name">Your full name</Label>
                <FieldBox icon={UserRound}>
                  <Input
                    id="name"
                    autoComplete="name"
                    maxLength={80}
                    value={f.name}
                    onChange={(e) => change({ name: e.target.value })}
                    aria-invalid={!!errors.name}
                  />
                </FieldBox>
                <FieldError>{errors.name}</FieldError>
              </div>
              <div>
                <Label htmlFor="phone">Phone number</Label>
                <FieldBox icon={Phone} ok={isPhone(f.phone)}>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="07XX XXX XXX"
                    value={f.phone}
                    onChange={(e) => change({ phone: e.target.value })}
                    aria-invalid={!!errors.phone}
                    aria-describedby="phone-hint"
                  />
                </FieldBox>
                <p id="phone-hint" className="mt-1.5 text-[14px] text-muted">
                  {sms ? 'We send a code to this number.' : 'You log in with this number.'}
                </p>
                <FieldError>{errors.phone}</FieldError>
                <div aria-live="polite">
                  {hasAccount && (
                    <div className="mt-3 flex items-center gap-3 rounded-[14px] bg-[#e6f4ea] p-3.5 text-[#14532d]">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white">
                        <UserRoundCheck className="size-5" aria-hidden />
                      </span>
                      <p className="text-[15px] leading-snug">
                        <strong className="block text-[16.5px] font-[800]">
                          You already have an account
                        </strong>
                        {hasPage ? 'Log in and we add this page to it.' : 'Log in to go on.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {step === 'password' && (
            <>
              <div>
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrors((x) => ({ ...x, password: undefined }));
                  }}
                  aria-invalid={!!errors.password}
                  aria-describedby="pw-rules"
                />
                <ul id="pw-rules" className="mt-2.5 flex flex-wrap gap-2">
                  {PASSWORD_RULES.map(([rule, ok]) => (
                    <li
                      key={rule}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[14px] font-medium transition-colors',
                        ok(password) ? 'bg-[#dff3e6] text-[#1d6b37]' : 'bg-page text-muted',
                      )}
                    >
                      {ok(password) && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                      {rule}
                      {ok(password) && <span className="sr-only">: done</span>}
                    </li>
                  ))}
                </ul>
                <FieldError>{errors.password ?? fieldErrors.password}</FieldError>
              </div>
              {mail && (
                <div>
                  <Label htmlFor="email">Email (optional)</Label>
                  <FieldBox icon={Mail} ok={isEmail(f.email)}>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={f.email}
                      onChange={(e) => change({ email: e.target.value })}
                      aria-invalid={!!errors.email}
                      aria-describedby="email-hint"
                    />
                  </FieldBox>
                  <p id="email-hint" className="mt-1.5 text-[14px] text-muted">
                    Only if you forget your password.
                  </p>
                  <FieldError>{errors.email ?? fieldErrors.email}</FieldError>
                </div>
              )}
              <p className="text-[15px] text-muted">
                By creating an account you agree to our{' '}
                <Link href="/terms" target="_blank" className={authLink}>
                  Terms
                </Link>{' '}
                and{' '}
                <Link href="/privacy" target="_blank" className={authLink}>
                  Privacy Policy
                </Link>
                .
              </p>
            </>
          )}

          {step === 'password' && (
            <Button type="submit" variant="navy" className={authSubmit} disabled={pending}>
              {pending && <Loader2 className="size-5 animate-spin" aria-hidden />}
              {pending ? 'Creating your account…' : 'Create my account'}
            </Button>
          )}
          {step !== 'role' && step !== 'password' && (
            <Button type="submit" variant="navy" className={authSubmit}>
              {step === 'you' && hasAccount ? 'Continue with your account' : 'Continue'}
              <ArrowRight className="size-5" aria-hidden />
            </Button>
          )}
        </div>
      </motion.form>

      {step === 'role' && google && (
        <>
          <OrDivider />
          <GoogleButton next={next} label="Sign up with Google" />
        </>
      )}
      {(at <= 0 || step === 'password') && (
        <div className="mt-4">
          {step === 'role' && (
            <SwitchLine text="Parent or student? No account needed." href="/schools">
              Find a school
            </SwitchLine>
          )}
          <SwitchLine
            text="Already have an account?"
            href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          >
            Log in
          </SwitchLine>
        </div>
      )}
    </div>
  );
}
