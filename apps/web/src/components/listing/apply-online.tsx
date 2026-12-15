'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ClipboardList, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { FormAlert, useSubmit } from '@/components/forms';
import { Dropdown } from '@/components/dashboard/dropdown';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { track } from '@/lib/analytics';
import { cn } from '@/lib/utils';

/**
 * "Apply online" (schools on the Standard / Premium plan): a pop-up form for the child's details. Parents must be
 * logged in (their confirmed phone goes with the application). The school answers from its dashboard.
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
  const [open, setOpen] = useState(false);
  const { user, loading } = useAuth();
  const path = usePathname();
  const empty = {
    childName: '',
    childDob: '',
    childGender: '',
    classLabel: classOptions[0] ?? '',
    boarding: boardingType === 'BOARDING' ? 'BOARDING' : boardingType === 'DAY' ? 'DAY' : '',
    previousSchool: '',
    parentName: '',
    note: '',
  };
  const [f, setF] = useState(empty);
  const [done, setDone] = useState(false);
  const { pending, error, fieldErrors, run } = useSubmit();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (user && !f.parentName) setF((x) => ({ ...x, parentName: user.name }));
  }, [user, f.parentName]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = await run(() =>
      api('/applications', {
        method: 'POST',
        json: {
          schoolId,
          childName: f.childName,
          childDob: f.childDob || null,
          childGender: f.childGender || null,
          classLabel: f.classLabel,
          boarding: f.boarding || null,
          previousSchool: f.previousSchool || null,
          parentName: f.parentName,
          note: f.note || null,
        },
      }),
    );
    if (r) {
      setDone(true);
      track('application_sent', { item_type: 'school', item_id: schoolId });
    }
  }

  const close = () => {
    setOpen(false);
    if (done) {
      setDone(false);
      setF({ ...empty, parentName: f.parentName });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'flex min-h-11 w-full items-center justify-center gap-2 rounded-[9px] bg-white px-3 text-[14px] font-bold text-navy transition-colors hover:bg-white/90 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none',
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
        className="mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-[22px] bg-white p-0 text-ink backdrop:bg-[#0a0a0a]/45 backdrop:backdrop-blur-[3px] sm:m-auto sm:w-[min(560px,calc(100vw-32px))] sm:rounded-[22px]"
      >
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex items-center gap-3 bg-navy-deep px-4 py-3 text-white sm:px-5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange text-on-orange">
              <ClipboardList className="size-[18px]" aria-hidden />
            </span>
            <h2 id="apply-title" className="min-w-0 flex-1 truncate text-[18px] font-[900] text-white">
              Apply to {schoolName}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="grid size-10 place-items-center rounded-full text-white/85 hover:bg-white/10 hover:text-white"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            {done ? (
              <div className="py-6 text-center">
                <CheckCircle2 className="mx-auto size-12 text-ok" aria-hidden />
                <p className="mt-3 text-[18px] font-bold">Application sent</p>
                <p className="mt-1 text-muted">
                  {schoolName} will call you or answer here. You get a message when they decide.
                </p>
                <Button className="mt-5" variant="navy" onClick={close}>
                  Done
                </Button>
              </div>
            ) : loading ? null : !user ? (
              <div className="py-6 text-center">
                <p className="text-[16px]">Log in or create a free account to apply online.</p>
                <p className="mt-1 text-sm text-muted">The school needs your confirmed phone number.</p>
                <Link
                  href={`/login?next=${encodeURIComponent(path)}`}
                  className="mt-5 inline-flex min-h-11 items-center rounded-[9px] bg-orange px-5 font-bold text-on-orange hover:bg-orange-hover"
                >
                  Log in to apply
                </Link>
              </div>
            ) : (
              <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
                <FormAlert>{error}</FormAlert>
                <div>
                  <Label htmlFor="ap-child" required>
                    Child&rsquo;s full name
                  </Label>
                  <Input
                    id="ap-child"
                    value={f.childName}
                    onChange={set('childName')}
                    required
                    maxLength={80}
                    autoComplete="off"
                    aria-invalid={Boolean(fieldErrors.childName) || undefined}
                  />
                  <FieldError>{fieldErrors.childName}</FieldError>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ap-class" required>
                      Class
                    </Label>
                    <Dropdown
                      id="ap-class"
                      value={f.classLabel}
                      onChange={(v) => setF({ ...f, classLabel: v })}
                      options={classOptions.map((c) => ({ value: c, label: c }))}
                    />
                    <FieldError>{fieldErrors.classLabel}</FieldError>
                  </div>
                  {boardingType === 'BOTH' && (
                    <div>
                      <Label htmlFor="ap-boarding">Day or boarding</Label>
                      <Dropdown
                        id="ap-boarding"
                        value={f.boarding}
                        onChange={(v) => setF({ ...f, boarding: v })}
                        placeholder="Not sure yet"
                        options={[
                          { value: 'DAY', label: 'Day' },
                          { value: 'BOARDING', label: 'Boarding' },
                        ]}
                      />
                    </div>
                  )}
                  <div>
                    <Label htmlFor="ap-dob">Date of birth</Label>
                    <Input
                      id="ap-dob"
                      type="date"
                      value={f.childDob}
                      onChange={set('childDob')}
                      max={new Date().toISOString().slice(0, 10)}
                      aria-invalid={Boolean(fieldErrors.childDob) || undefined}
                    />
                    <FieldError>{fieldErrors.childDob}</FieldError>
                  </div>
                  <div>
                    <Label htmlFor="ap-gender">Boy or girl</Label>
                    <Dropdown
                      id="ap-gender"
                      value={f.childGender}
                      onChange={(v) => setF({ ...f, childGender: v })}
                      placeholder="Choose…"
                      options={[
                        { value: 'MALE', label: 'Boy' },
                        { value: 'FEMALE', label: 'Girl' },
                      ]}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="ap-prev">Previous school</Label>
                  <Input
                    id="ap-prev"
                    value={f.previousSchool}
                    onChange={set('previousSchool')}
                    maxLength={120}
                    placeholder="If any"
                  />
                </div>
                <div>
                  <Label htmlFor="ap-parent" required>
                    Your name (parent or guardian)
                  </Label>
                  <Input
                    id="ap-parent"
                    value={f.parentName}
                    onChange={set('parentName')}
                    required
                    maxLength={80}
                    autoComplete="name"
                    aria-invalid={Boolean(fieldErrors.parentName) || undefined}
                  />
                  <FieldError>{fieldErrors.parentName}</FieldError>
                </div>
                <div>
                  <Label htmlFor="ap-note">Anything the school should know</Label>
                  <Textarea id="ap-note" rows={3} value={f.note} onChange={set('note')} maxLength={1500} />
                </div>
                <p className="text-[13px] text-muted">
                  The school sees your name and phone number ({user.phone}) to contact you.
                </p>
                <Button type="submit" className="w-full" disabled={pending}>
                  {pending ? 'Sending…' : 'Send application'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
