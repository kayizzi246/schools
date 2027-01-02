'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ClipboardList, LockKeyhole, Pencil, Send, X } from 'lucide-react';
import { schoolApplicationSchema } from '@edu/shared';
import { PhoneDialog } from '@/components/access/phone-dialog';
import { useAuth } from '@/components/auth-provider';
import { FormAlert, useSubmit } from '@/components/forms';
import { Dropdown } from '@/components/dashboard/dropdown';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { track } from '@/lib/analytics';
import { cn } from '@/lib/utils';

interface Form {
  childName: string;
  day: string;
  month: string;
  year: string;
  childGender: string;
  classLabel: string;
  boarding: string;
  previousSchool: string;
  parentName: string;
  note: string;
}
type Errors = Record<string, string>;

const STEPS = [
  { short: 'Child', title: 'Who is the child?', fields: ['childName', 'childDob', 'childGender'] },
  { short: 'Class', title: 'Which class?', fields: ['classLabel', 'boarding', 'previousSchool'] },
  { short: 'Send', title: 'Check and send', fields: ['parentName', 'note'] },
];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const GENDERS = [
  { value: 'MALE', label: 'Boy' },
  { value: 'FEMALE', label: 'Girl' },
];
const BOARDING = [
  { value: 'DAY', label: 'Day' },
  { value: 'BOARDING', label: 'Boarding' },
  { value: '', label: 'Not sure yet' },
];
const opts = (list: string[]) => list.map((v) => ({ value: v, label: v }));

/** "2021-03-04", '' when nothing is chosen, null when a part is missing or the day does not exist. */
function birthDate({ day, month, year }: Form) {
  if (!day && !month && !year) return '';
  if (!day || !month || !year) return null;
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) ? iso : null;
}
function ageOf(iso: string) {
  const [y = 0, m = 0, d = 0] = iso.split('-').map(Number);
  const now = new Date();
  const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  return now.getFullYear() - y - (before ? 1 : 0);
}

/** A few choices as large buttons: real radio inputs, so arrow keys and screen readers work. */
function Choices({
  name,
  legend,
  required,
  value,
  onChange,
  options,
  error,
  className,
}: {
  name: string;
  legend: string;
  required?: boolean;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  error?: string;
  className: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink">
        {legend}
        {required && (
          <span className="ml-0.5 text-bad" aria-hidden>
            *
          </span>
        )}
      </legend>
      <div className={className}>
        {options.map((o) => (
          <label key={o.value} className="apply-choice">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              required={required}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}

/**
 * "Apply online" (schools on the Standard / Premium plan): a pop-up form for the child's details in three short steps
 * (owner, 2026-12-15). Parents must be logged in (their confirmed phone goes with the application). What they typed is
 * kept in this browser tab until it is sent. The school answers from its dashboard.
 */
export function ApplyOnline({
  schoolId,
  schoolName,
  classOptions,
  boardingType,
  className,
}: {
  schoolId: string;
  schoolName: string;
  classOptions: string[];
  boardingType: string;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const { user, loading } = useAuth();
  const draftKey = `apply:${schoolId}`;
  const empty: Form = {
    childName: '',
    day: '',
    month: '',
    year: '',
    childGender: '',
    classLabel: classOptions.length === 1 ? classOptions[0]! : '',
    boarding: boardingType === 'BOARDING' ? 'BOARDING' : boardingType === 'DAY' ? 'DAY' : '',
    previousSchool: '',
    parentName: '',
    note: '',
  };
  const [f, setF] = useState(empty);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);
  const [asking, setAsking] = useState(false);
  const { pending, error, run, setError } = useSubmit();

  // Back from the log-in page (#apply) the form opens by itself, with what was typed before.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(draftKey);
      if (saved) setF((x) => ({ ...x, ...(JSON.parse(saved) as Partial<Form>) }));
    } catch {
      /* private mode */
    }
    // From a link with #apply, or the "Apply" button in the bar at the bottom of phones.
    const openFromHash = () => {
      if (window.location.hash !== '#apply') return;
      setOpen(true);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, [draftKey]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      heading.current?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    // "Parent" is the name of an account made with only a phone number.
    if (user && user.name !== 'Parent' && !f.parentName) setF((x) => ({ ...x, parentName: user.name }));
    // Only fill it in once: a parent may empty the field to type another name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const change = (patch: Partial<Form>) => {
    const next = { ...f, ...patch };
    setF(next);
    setErrors((e) => {
      const left = { ...e };
      for (const k of Object.keys(patch))
        delete left[k === 'day' || k === 'month' || k === 'year' ? 'childDob' : k];
      return left;
    });
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  };

  const dob = birthDate(f);
  const body = () => ({
    schoolId,
    childName: f.childName,
    childDob: dob || null,
    childGender: f.childGender || null,
    classLabel: f.classLabel,
    boarding: f.boarding || null,
    previousSchool: f.previousSchool || null,
    parentName: f.parentName,
    note: f.note || null,
  });

  /** The same rules as the API, so a mistake shows on its own step. */
  const check = (fields: string[]): Errors => {
    const r = schoolApplicationSchema.safeParse(body());
    const found: Errors = {};
    if (!r.success)
      for (const i of r.error.issues) {
        const k = String(i.path[0]);
        if (fields.includes(k) && !found[k]) found[k] = i.message;
      }
    if (dob === null && fields.includes('childDob'))
      found.childDob = 'Choose a real day, month and year, or leave all three empty';
    return found;
  };

  const show = (n: number) => {
    setStep(n);
    setError(null);
    requestAnimationFrame(() => heading.current?.focus());
  };

  /** Goes to the first step with a mistake and puts the cursor in it. */
  const complain = (found: Errors) => {
    setErrors(found);
    const at = STEPS.findIndex((s) => s.fields.some((k) => found[k]));
    if (at >= 0) setStep(at);
    setTimeout(
      () =>
        ref.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"], fieldset:has(.text-bad svg) input')
          ?.focus(),
      50,
    );
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = check(step < 2 ? STEPS[step]!.fields : STEPS.flatMap((s) => s.fields));
    if (Object.keys(found).length) return complain(found);
    if (step < 2) return show(step + 1);
    const r = await run(() => api('/applications', { method: 'POST', json: body() }));
    if (!r) return;
    setDone(true);
    track('application_sent', { item_type: 'school', item_id: schoolId });
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      /* private mode */
    }
    requestAnimationFrame(() => heading.current?.focus());
  }

  const restart = () => {
    setDone(false);
    setStep(0);
    setErrors({});
    setF({ ...empty, parentName: f.parentName });
    requestAnimationFrame(() => heading.current?.focus());
  };
  const close = () => {
    setOpen(false);
    if (done) restart();
  };

  const first = f.childName.trim().split(/\s+/)[0] || 'The child';
  const age = dob ? ageOf(dob) : null;
  const year = new Date().getFullYear();
  const summary: [string, string, number][] = [
    ['Child', f.childName.trim(), 0],
    ...(dob
      ? ([['Born', `${f.day} ${MONTHS[Number(f.month) - 1]} ${f.year}`, 0]] as [string, string, number][])
      : []),
    ...(f.childGender
      ? ([['Boy or girl', f.childGender === 'MALE' ? 'Boy' : 'Girl', 0]] as [string, string, number][])
      : []),
    ['Class', f.classLabel, 1],
    ...(boardingType === 'BOTH'
      ? ([['Day or boarding', BOARDING.find((b) => b.value === f.boarding)?.label ?? 'Not sure yet', 1]] as [
          string,
          string,
          number,
        ][])
      : []),
    ...(f.previousSchool.trim()
      ? ([['Previous school', f.previousSchool.trim(), 1]] as [string, string, number][])
      : []),
  ];
  const form = Boolean(user) && !done;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'flex min-h-11 w-full items-center justify-center gap-2 rounded-[9px] bg-white px-3 text-[15px] font-bold text-navy transition-colors hover:bg-white/90 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none',
          className,
        )}
      >
        <ClipboardList className="size-4" aria-hidden /> Apply online
      </button>
      <dialog
        ref={ref}
        aria-labelledby="apply-title"
        onClose={close}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
        className="mx-0 mt-auto mb-0 max-h-[94dvh] w-full max-w-none overflow-hidden rounded-t-[24px] bg-white p-0 text-ink backdrop:bg-[#0a0a0a]/45 backdrop:backdrop-blur-[3px] sm:m-auto sm:w-[min(580px,calc(100vw-32px))] sm:rounded-[24px]"
      >
        <form onSubmit={(e) => void submit(e)} noValidate className="flex max-h-[94dvh] flex-col">
          <div className="px-4 pt-3 sm:px-5 sm:pt-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 pt-1">
                <p id="apply-title" className="truncate text-[15px] text-muted">
                  Apply to <strong className="font-semibold text-ink">{schoolName}</strong>
                </p>
                <h2
                  ref={heading}
                  tabIndex={-1}
                  className="mt-1 text-[23px] leading-tight font-[800] tracking-[-0.02em] text-ink outline-none sm:text-[26px]"
                >
                  {done ? 'Application sent' : form ? STEPS[step]!.title : 'Your phone number first'}
                </h2>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-page hover:text-ink"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            {form && (
              <ol className="mt-3 grid grid-cols-3 gap-2" aria-label="Steps">
                {STEPS.map((s, i) => (
                  <li key={s.short} aria-current={i === step ? 'step' : undefined}>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-[#e3e8ee]">
                      <span
                        className="block h-full rounded-full bg-[#15803d] transition-[width] duration-500 ease-out motion-reduce:transition-none"
                        style={{ width: i <= step ? '100%' : '0%' }}
                      />
                    </span>
                    <span
                      className={cn(
                        'mt-1.5 flex items-center gap-1 text-[13.5px]',
                        i === step ? 'font-bold text-ink' : 'text-muted',
                      )}
                    >
                      {i < step && <Check className="size-3.5 text-ok" strokeWidth={3} aria-hidden />}
                      {s.short}
                      {i < step && <span className="sr-only"> (done)</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            {done ? (
              <div className="text-center">
                <span
                  aria-hidden
                  className="mx-auto grid size-20 place-items-center rounded-full bg-[#15803d] text-white ease-[cubic-bezier(.34,1.56,.64,1)] motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in-0 motion-safe:zoom-in-50"
                >
                  <Check className="size-10" strokeWidth={3} />
                </span>
                <p className="mx-auto mt-3 max-w-sm text-[16px] leading-relaxed text-ink">
                  {schoolName} has the application for <strong>{f.childName.trim()}</strong>, {f.classLabel}.
                </p>
                <ol className="mx-auto mt-5 max-w-sm space-y-3 text-left text-[15.5px] text-ink">
                  {[
                    'The school reads your application.',
                    `It may call you on ${user?.phone ?? 'your phone'}.`,
                    // Decisions are in-app only (no email or SMS), so do not promise a message.
                    'You can also call the school to ask for its answer.',
                  ].map((t, i) => (
                    <li key={t} className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="grid size-8 shrink-0 place-items-center rounded-full bg-[#dff3e6] text-[14px] font-bold text-[#14532d]"
                      >
                        {i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ol>
              </div>
            ) : loading ? (
              <p role="status" className="py-6 text-center text-muted">
                Loading…
              </p>
            ) : !user ? (
              <div className="pb-2">
                <p className="text-[16px] leading-relaxed text-ink">
                  The school calls you on your phone number. We text you a code, then you fill in the form.
                  Free.
                </p>
                <button
                  type="button"
                  onClick={() => setAsking(true)}
                  className="mt-4 flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[10px] bg-orange px-4 font-bold text-on-orange hover:bg-orange-hover"
                >
                  Use my phone number
                </button>
              </div>
            ) : (
              <div
                key={step}
                className="space-y-4 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0 motion-safe:slide-in-from-right-6"
              >
                <FormAlert>{error}</FormAlert>
                {step === 0 && (
                  <>
                    <div>
                      <Label htmlFor="ap-child" required>
                        Child&rsquo;s full name
                      </Label>
                      <Input
                        id="ap-child"
                        value={f.childName}
                        onChange={(e) => change({ childName: e.target.value })}
                        required
                        maxLength={80}
                        autoComplete="off"
                        className="min-h-12 text-[17px]"
                        aria-invalid={Boolean(errors.childName) || undefined}
                      />
                      <FieldError>{errors.childName}</FieldError>
                    </div>
                    <fieldset>
                      <legend className="mb-2 text-sm font-semibold text-ink">
                        Date of birth <span className="font-normal text-muted">(optional)</span>
                      </legend>
                      <div className="grid grid-cols-[1fr_1.5fr_1.15fr] gap-2">
                        <Dropdown
                          aria-label="Day of birth"
                          value={f.day}
                          onChange={(day) => change({ day })}
                          placeholder="Day"
                          invalid={Boolean(errors.childDob)}
                          options={opts(Array.from({ length: 31 }, (_, i) => String(i + 1)))}
                        />
                        <Dropdown
                          aria-label="Month of birth"
                          value={f.month}
                          onChange={(month) => change({ month })}
                          placeholder="Month"
                          invalid={Boolean(errors.childDob)}
                          options={MONTHS.map((label, i) => ({ value: String(i + 1), label }))}
                        />
                        <Dropdown
                          aria-label="Year of birth"
                          value={f.year}
                          onChange={(y) => change({ year: y })}
                          placeholder="Year"
                          invalid={Boolean(errors.childDob)}
                          options={opts(Array.from({ length: 30 }, (_, i) => String(year - i)))}
                        />
                      </div>
                      <FieldError>{errors.childDob}</FieldError>
                      {age !== null && age >= 0 && !errors.childDob && (
                        <p role="status" className="mt-2 text-[14.5px] text-muted">
                          {first} is{' '}
                          <strong className="font-semibold text-ink">
                            {age === 0 ? 'under 1 year' : `${age} ${age === 1 ? 'year' : 'years'}`} old
                          </strong>
                          .
                        </p>
                      )}
                    </fieldset>
                    <Choices
                      name="ap-gender"
                      legend="Boy or girl"
                      value={f.childGender}
                      onChange={(childGender) => change({ childGender })}
                      options={GENDERS}
                      className="grid grid-cols-2 gap-2"
                    />
                  </>
                )}
                {step === 1 && (
                  <>
                    <Choices
                      name="ap-class"
                      legend="Class"
                      required
                      value={f.classLabel}
                      onChange={(classLabel) => change({ classLabel })}
                      options={opts(classOptions)}
                      error={errors.classLabel}
                      className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                    />
                    {boardingType === 'BOTH' && (
                      <Choices
                        name="ap-boarding"
                        legend="Day or boarding"
                        value={f.boarding}
                        onChange={(boarding) => change({ boarding })}
                        options={BOARDING}
                        className="grid grid-cols-3 gap-2"
                      />
                    )}
                    <div>
                      <Label htmlFor="ap-prev">
                        Previous school <span className="font-normal text-muted">(if any)</span>
                      </Label>
                      <Input
                        id="ap-prev"
                        value={f.previousSchool}
                        onChange={(e) => change({ previousSchool: e.target.value })}
                        maxLength={120}
                        className="min-h-12 text-[17px]"
                      />
                    </div>
                  </>
                )}
                {step === 2 && (
                  <>
                    <dl className="overflow-hidden rounded-[16px] bg-[#f3f7f4] py-1.5">
                      {summary.map(([name, value, at]) => (
                        <div key={name} className="flex items-center gap-3 pr-1 pl-4 text-[15.5px]">
                          <dt className="w-[38%] shrink-0 text-muted">{name}</dt>
                          <dd className="flex min-w-0 flex-1 items-center justify-between gap-2 font-semibold text-ink">
                            <span className="min-w-0 break-words">{value}</span>
                            <button
                              type="button"
                              onClick={() => show(at)}
                              aria-label={`Change: ${name}`}
                              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-navy hover:bg-white"
                            >
                              <Pencil className="size-4" aria-hidden />
                            </button>
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="flex items-start gap-2 text-[14.5px] leading-relaxed text-muted">
                      <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>
                        Only {schoolName} gets these details, with your phone number ({user.phone}).
                      </span>
                    </p>
                    <div>
                      <Label htmlFor="ap-parent" required>
                        Your name (parent or guardian)
                      </Label>
                      <Input
                        id="ap-parent"
                        value={f.parentName}
                        onChange={(e) => change({ parentName: e.target.value })}
                        required
                        maxLength={80}
                        autoComplete="name"
                        className="min-h-12 text-[17px]"
                        aria-invalid={Boolean(errors.parentName) || undefined}
                      />
                      <FieldError>{errors.parentName}</FieldError>
                    </div>
                    <div>
                      <Label htmlFor="ap-note">
                        Anything the school should know{' '}
                        <span className="font-normal text-muted">(optional)</span>
                      </Label>
                      <Textarea
                        id="ap-note"
                        rows={2}
                        value={f.note}
                        onChange={(e) => change({ note: e.target.value })}
                        maxLength={1500}
                        className="text-[17px]"
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {(form || done) && !loading && (
            <div className="flex gap-2 px-4 pt-2 pb-[max(20px,env(safe-area-inset-bottom))] sm:px-5 sm:pb-5">
              {done ? (
                <>
                  <Button type="button" variant="outline" className="min-h-12 flex-1" onClick={restart}>
                    Another child
                  </Button>
                  <Button type="button" variant="navy" className="min-h-12 flex-1" onClick={close}>
                    Done
                  </Button>
                </>
              ) : (
                <>
                  {step > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-12"
                      onClick={() => show(step - 1)}
                      disabled={pending}
                    >
                      <ArrowLeft className="size-4" aria-hidden /> Back
                    </Button>
                  )}
                  <Button type="submit" className="min-h-12 flex-1 text-[16px]" disabled={pending}>
                    {step < 2 ? (
                      <>
                        Continue <ArrowRight className="size-4" aria-hidden />
                      </>
                    ) : pending ? (
                      'Sending…'
                    ) : (
                      <>
                        <Send className="size-4" aria-hidden /> Send application
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          )}
        </form>
      </dialog>
      {/* Over the form, which goes on as soon as the code is right (owner, 2027-01-02; before: the log-in page). */}
      <PhoneDialog
        open={asking}
        why="We text you a code. Then you fill in the form."
        onClose={() => setAsking(false)}
        onDone={() => setAsking(false)}
      />
    </>
  );
}
