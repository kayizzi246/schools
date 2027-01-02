'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  Landmark,
  Phone,
  Plus,
  School,
  Search,
  UserRound,
  UserRoundCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  CATEGORY_OPTIONS,
  CURRICULUM_OPTIONS,
  DISTRICTS,
  INSTITUTION_TYPES,
  PLAN_NAMES,
  SCHOOL_TYPES,
  homeFor,
  label,
  registerSchema,
  safeNextPath,
  schoolProfileFields,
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
import { AuthLoading } from '@/components/auth/auth-loading';
import { FieldBox, isPhone } from '@/components/auth/field-box';
import { FindListing, type Contacts } from '@/components/auth/find-listing';
import { Choices, Done, LivePage } from '@/components/auth/onboarding-parts';
import { PlaceField } from '@/components/auth/place-field';
import { PasswordInput } from '@/components/auth/password-input';
import { ACCOUNT_TYPES } from '@/components/auth/role-chooser';
import { ManageList } from '@/components/access/manage-list';
import { useAuth, type Me } from '@/components/auth-provider';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';
import {
  EMPTY,
  createListing,
  listingOf,
  homeOf,
  isVisitor,
  pageSteps,
  paidPlan,
  planStep,
  stepsFor,
  type SignUp,
  type StepId,
} from '@/lib/onboarding';
import { cn } from '@/lib/utils';

const DRAFT = 'signup';
type Errors = Partial<Record<keyof SignUp | 'password', string>>;

const ICONS: Record<string, LucideIcon> = {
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
 * Sign-up in a few short screens. First "Is your school already here?" (owner, 2026-12-29): yes = find it and get a
 * code on its number (find-listing.tsx). No = who you are, then the school or institution, unless the admin has it here
 * already with this number. Then the plans (plan-step.tsx; owner, 2027-01-02). Answers stay in this browser tab; the password is never stored.
 */
export function Onboarding({ google, sms, contacts }: { google: boolean; sms: boolean; contacts: Contacts }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'));
  /** "Choose Premium" on the prices page: they end at its payment. */
  const plan = paidPlan(params.get('plan'));
  /** "Claim this school" on its public page. */
  const claim = params.get('claim') ?? undefined;
  const { user, loading, reload } = useAuth();
  // Links such as "List my school" already say who it is.
  const asked =
    ACCOUNT_TYPES.find((t) => t.role === params.get('type'))?.role ?? (isVisitor(next) ? 'LEARNER' : '');
  const [f, setF] = useState<SignUp>({
    ...EMPTY,
    role: asked,
    phone: (params.get('phone') ?? '').slice(0, 20), // typed on the "For schools" page
  });
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<StepId>(claim ? 'find' : asked === 'LEARNER' ? 'you' : 'listed');
  const [back, setBack] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState<string | null>(null);
  /** Saved, and the page with the plans is opening: no second tap. */
  const [leaving, setLeaving] = useState(false);
  const { pending, error, fieldErrors, run, setError } = useSubmit();
  const box = useRef<HTMLDivElement>(null);
  const [moved, setMoved] = useState(false);
  const reduce = useReducedMotion();
  /** Made the account on this page (SMS switched off). */
  const [signedUp, setSignedUp] = useState(false);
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
  const isPage = f.role === 'SCHOOL_ADMIN' || f.role === 'INSTITUTION_ADMIN';
  /** After the code or the login: a school goes on with its questions, others where they came from. */
  const after = next ?? (isPage ? pageSteps(f.role, plan) : null);
  const continueWithAccount = () => {
    store(null);
    router.push(`/login?${new URLSearchParams({ phone: f.phone, ...(after && { next: after }) })}`);
  };
  const mine = user?.manage ?? [];
  const steps = stepsFor(f.role, mine.length > 0);
  const at = steps.indexOf(step);
  /** The plans are the last step of a school or institution, on a page of their own. */
  const bars = [...steps, ...(isPage ? ['plan'] : [])];
  /** What they run is known from the link or from their account: not asked again. */
  const ownRole = user?.role === 'SCHOOL_ADMIN' || user?.role === 'INSTITUTION_ADMIN' ? user.role : asked;
  const start: StepId = ownRole ? 'listed' : 'role';
  const prev = steps[at - 1];
  /** The account is made: going back never returns to the name and password. */
  const before: StepId | undefined =
    step === 'role'
      ? 'listed'
      : asked === 'LEARNER'
        ? undefined
        : step === 'you'
          ? start
          : prev === 'you' && user
            ? params.has('page') || signedUp || step === 'mine'
              ? undefined
              : start
            : prev;
  const school = f.role === 'SCHOOL_ADMIN';
  const hasPage = isPage;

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

  const endOf = (role: Role) =>
    role === 'SCHOOL_ADMIN'
      ? homeOf('school', plan)
      : role === 'INSTITUTION_ADMIN'
        ? homeOf('institution', plan)
        : homeFor(role);

  // Logged in already (the SMS code comes back here, or a parent taps "List my school"): on to the school.
  const met = useRef(false);
  const firstOf = (me: Me): StepId => (me.manage?.length ? 'mine' : 'place');
  useEffect(() => {
    if (loading || !user || met.current) return;
    met.current = true;
    const own = user.role === 'SCHOOL_ADMIN' || user.role === 'INSTITUTION_ADMIN';
    if (user.memberships.length || (!own && user.role !== 'LEARNER') || asked === 'LEARNER')
      return void (window.location.href = next ?? endOf(user.role));
    const role = own ? (user.role as SignUp['role']) : asked;
    setF((x) => ({ ...x, role, name: user.name }));
    if (user.manage?.length) setStep('mine');
    else if (role && params.has('page')) setStep('place');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- endOf only reads `plan`, which comes from params
  }, [loading, user, asked, next, params]);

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

  /** Not here yet: on to the normal questions. */
  const add = (listingName?: string) => {
    change({ ...(listingName && { listingName }), role: ownRole || f.role });
    go(ownRole ? (user ? 'place' : 'you') : 'role');
  };

  /** The rules of the API, so a mistake shows on its own screen. */
  const check = (id: StepId): Errors => {
    const bad: Errors = {};
    const { name, phone, password: secret } = registerSchema.shape;
    switch (id) {
      case 'place':
        if (!schoolProfileFields.shape.name.safeParse(f.listingName).success)
          bad.listingName = school ? 'Enter the full name of the school' : 'Enter the full name';
        if (!f.districtSlug) bad.districtSlug = f.address ? 'Pick the district' : 'Enter your location';
        break;
      case 'kind':
        if (!f.schoolType) bad.schoolType = 'Pick one';
        break;
      case 'category':
        if (!f.category) bad.category = 'Pick one';
        if (!f.curriculum) bad.curriculum = 'Pick one';
        break;
      case 'type':
        if (!f.type) bad.type = 'Pick one';
        break;
      case 'you':
        if (!name.safeParse(f.name).success) bad.name = 'Enter your name';
        if (!phone.safeParse(f.phone).success) bad.phone = 'Enter a Ugandan phone number, like 0772 123 456';
        if (!hasAccount && !secret.safeParse(password).success)
          bad.password = 'Use at least 8 characters with a letter and a number';
        break;
    }
    return bad;
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (step === 'you' && hasAccount) return continueWithAccount();
    const last = at === steps.length - 1 && step !== 'you';
    // At the end every screen is checked again: an answer may come from an older visit.
    for (const id of last ? steps : [step]) {
      if (last && id === 'you') continue; // done, and the password is gone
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
    if (step === 'you') return signUp();
    if (!last) return go(steps[at + 1]!);
    const listing = listingOf(f);
    const ok = await run(async () => {
      // A parent's account becomes the school's first.
      if (user?.role === 'LEARNER') await api('/me/owner', { method: 'POST', json: { role: f.role } });
      if (listing) await createListing(listing);
      return true;
    });
    if (!ok) return;
    store(null);
    setLeaving(true);
    // A full page load, so every part of the site sees the new login.
    window.location.href = planStep(school ? 'school' : 'institution', plan);
  }

  async function signUp() {
    const res = await run(() =>
      api<{ phone?: string; user?: { role: Role } }>('/auth/register', {
        method: 'POST',
        json: { name: f.name, phone: f.phone, email: '', password, role: f.role },
      }),
    );
    if (!res) return;
    if (res.phone) {
      const q = new URLSearchParams({ phone: res.phone, purpose: 'VERIFY_PHONE' });
      if (after) q.set('next', after);
      return router.push(`/verify?${q}`);
    }
    // SMS switched off: the account is ready and logged in.
    if (next) return void (window.location.href = next);
    met.current = true;
    setSignedUp(true);
    const me = await reload();
    if (isPage && me) return go(firstOf(me));
    setMoved(true);
    setDone(endOf(f.role as Role));
  }

  const district = DISTRICTS.find((d) => d.slug === f.districtSlug)?.name;
  const titles: Record<StepId, [string, string]> = {
    listed: [
      ownRole === 'INSTITUTION_ADMIN' ? 'Is your institution already here?' : 'Is your school already here?',
      'Look first. It takes a moment.',
    ],
    find: ['', ''],
    role: ['What do you run?', 'It is free.'],
    you: hasPage
      ? ['Create a free account', 'You log in with this.']
      : ['Create your account', 'It is free.'],
    mine: ['Is this yours?', 'It is here already, with your number.'],
    place: [school ? 'Your school' : 'Your institution', 'Its name and place.'],
    kind: ['What type of school?', 'Tap one.'],
    category: ['Who comes to your school?', 'Tap one.'],
    type: ['What is it?', 'Tap one.'],
  };
  const [title, text] = titles[step];

  if (done)
    return (
      <div ref={box}>
        <Done f={f} home={done} />
      </div>
    );
  // Back from the SMS code: not the first screen again while we look who it is.
  if (leaving || (params.has('page') && loading)) return <AuthLoading />;

  if (step === 'find')
    return (
      <FindListing
        only={
          ownRole === 'SCHOOL_ADMIN' ? 'school' : ownRole === 'INSTITUTION_ADMIN' ? 'institution' : undefined
        }
        claim={claim}
        contacts={contacts}
        plan={plan}
        onAdd={add}
        onBack={() => go('listed', true)}
      />
    );

  const early = step === 'listed' || step === 'role';
  return (
    <div ref={box}>
      {hasPage && !early && step !== 'you' && step !== 'mine' && <LivePage f={f} district={district} />}
      {step === 'role' && (
        <button type="button" onClick={() => go('listed', true)} className={cn(backButton, 'mb-6')}>
          <ArrowLeft className="size-[18px]" aria-hidden /> Back
        </button>
      )}
      {!early && steps.length > 1 && (
        <div className="mb-6 flex items-center gap-3">
          {before && (
            <button type="button" onClick={() => go(before, true)} className={backButton}>
              <ArrowLeft className="size-[18px]" aria-hidden /> Back
            </button>
          )}
          <span aria-hidden className="flex flex-1 gap-1.5">
            {bars.map((s, i) => (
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
            {at + 1} of {bars.length}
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
        {plan && early && (
          <p className="mt-4 rounded-[12px] bg-[#fdf0df] px-4 py-3 text-[15.5px] font-[600] text-[#8a4b00]">
            You chose {PLAN_NAMES[plan]}. You pay at the end.
          </p>
        )}
        <div className="mt-6 space-y-4">
          <FormAlert>{error}</FormAlert>

          {step === 'listed' && (
            <ul className="grid gap-3">
              <li>
                <Big icon={Search} title="Yes" text="Find it and open it" onClick={() => go('find')} />
              </li>
              <li>
                <Big icon={Plus} title="No" text="Add it, it is free" onClick={() => add()} />
              </li>
            </ul>
          )}

          {step === 'role' && (
            <ul className="grid gap-3">
              {ACCOUNT_TYPES.map((t) => (
                <li key={t.role}>
                  <Big
                    icon={t.icon}
                    title={t.title}
                    text={t.text}
                    onClick={() => {
                      change({ role: t.role });
                      go(user ? 'place' : 'you');
                    }}
                  />
                </li>
              ))}
            </ul>
          )}

          {step === 'mine' && (
            <ManageList list={mine} plan={plan} onOther={() => (ownRole ? go('place') : go('role'))} />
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

          {step === 'kind' && (
            <Choices
              name="school-type"
              legend={title}
              hideLegend
              value={[f.schoolType]}
              onChange={([v = '']) => change({ schoolType: v })}
              // One tap: a moment to see the choice, then the next screen.
              onPick={() => setTimeout(() => go('category'), 220)}
              options={plain(SCHOOL_TYPES)}
              error={errors.schoolType}
              className="grid grid-cols-2 gap-2.5"
            />
          )}

          {step === 'category' && (
            <>
              <Choices
                name="category"
                legend="Category"
                value={[f.category]}
                onChange={([v = '']) => change({ category: v })}
                options={CATEGORY_OPTIONS}
                error={errors.category}
              />
              <Choices
                name="curriculum"
                legend="Curriculum"
                value={[f.curriculum]}
                onChange={([v = '']) => change({ curriculum: v })}
                options={CURRICULUM_OPTIONS}
                error={errors.curriculum}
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
                <Label htmlFor="name">Your name</Label>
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

          {step === 'you' && !hasAccount && (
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
              <p className="text-[15px] text-muted">
                You agree to our{' '}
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

          {!early && step !== 'mine' && (
            <Button
              type="submit"
              variant="navy"
              className={cn(authSubmit, pending && 'shimmer-band')}
              disabled={pending}
            >
              {step === 'you' && hasAccount
                ? 'Continue with your account'
                : step === 'you'
                  ? pending
                    ? 'One moment…'
                    : 'Create my account'
                  : 'Continue'}
              {!pending && <ArrowRight className="size-5" aria-hidden />}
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
      {!user && (early || step === 'you') && (
        <div className="mt-4">
          {step === 'listed' && (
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

const backButton =
  '-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[9px] px-2 text-[16px] font-semibold text-ink hover:bg-page';

/** A large choice that goes on with one tap. */
function Big({
  icon: Icon,
  title,
  text,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="ob-role group">
      <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#e6f4ea] text-[#14532d]">
        <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] leading-tight font-[800] tracking-[-0.01em] text-ink">
          {title}
        </span>
        <span className="mt-1 block text-[14.5px] font-[600] text-muted">{text}</span>
      </span>
      <ChevronRight
        className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </button>
  );
}
