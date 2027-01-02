'use client';

import { track } from '@/lib/analytics';
import Link from 'next/link';
import { CheckCircle2, MessageSquare, Phone, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { maskPhone, normalizeUgPhone } from '@edu/shared';
import { PhoneDialog } from '@/components/access/phone-dialog';
import { useAuth } from '@/components/auth-provider';
import { FormAlert, useSubmit } from '@/components/forms';
import { Dropdown } from '@/components/dashboard/dropdown';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { FieldError, Input, Label, Textarea } from '@/components/ui/input';
import { ApiError, api } from '@/lib/api';
import { responseTime } from '@/lib/format';
import { ShortlistButton } from './shortlist-button';

export interface EnquiryTarget {
  kind: 'school' | 'institution';
  id: string;
  name: string;
  phone: string | null;
  responseTimeMins: number | null;
  classOptions: string[];
  programmeId?: string;
  classLabel?: string;
}

type Step = 'form' | 'otp' | 'done';

export function EnquiryCard({ target, compact = false }: { target: EnquiryTarget; compact?: boolean }) {
  const { user, loading, reload } = useAuth();
  const [step, setStep] = useState<Step>('form');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    password: '',
    classLabel: target.classLabel ?? target.classOptions[0] ?? '',
    message: '',
  });
  const [code, setCode] = useState('');
  const [phoneE164, setPhoneE164] = useState('');
  const [exists, setExists] = useState(false);
  const [asking, setAsking] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { pending, error, run, setError } = useSubmit();

  useEffect(() => {
    if (user && !form.name) setForm((f) => ({ ...f, name: user.name }));
  }, [user, form.name]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [k]: e.target.value });
    // The red text goes as soon as someone works on that box.
    if (errors[k]) setErrors({ ...errors, [k]: '' });
  };

  async function sendEnquiry() {
    const body = {
      [target.kind === 'school' ? 'schoolId' : 'institutionId']: target.id,
      programmeId: target.programmeId,
      classLabel: form.classLabel || undefined,
      message: form.message,
      name: form.name || undefined,
    };
    const r = await run(() => api<{ id: string }>('/enquiries', { method: 'POST', json: body }));
    if (r) {
      setStep('done');
      track('enquiry_sent', { item_type: target.kind, item_id: target.id, programme_id: target.programmeId });
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return; // do not treat a signed-in user as a guest before /me answers
    const errs: Record<string, string> = {};
    if (form.message.trim().length < 5) errs.message = 'Write a short message (at least 5 characters)';
    if (!user) {
      if (form.name.trim().length < 2) errs.name = 'Enter your name';
      if (!normalizeUgPhone(form.phone)) errs.phone = 'Enter a valid Ugandan phone number';
      if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(form.password))
        errs.password = 'At least 8 characters with a letter and a number';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (user) return sendEnquiry();

    // Not logged in: create a free account, confirm the phone by SMS, then send.
    setExists(false);
    try {
      const r = await api<{ phone?: string; user?: unknown }>('/auth/register', {
        method: 'POST',
        json: { name: form.name, phone: form.phone, password: form.password, role: 'LEARNER' },
      });
      if (r.user || !r.phone) {
        // SMS switched off: the account is ready and logged in, so the message goes straight away.
        await reload();
        await sendEnquiry();
        return;
      }
      setPhoneE164(r.phone);
      setStep('otp');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setExists(true);
      else setError(err instanceof ApiError ? err.message : 'Something went wrong');
    }
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(() =>
      api('/auth/verify-phone', { method: 'POST', json: { phone: phoneE164, code } }),
    );
    if (!ok) return;
    await reload();
    await sendEnquiry();
  }

  const reply = responseTime(target.responseTimeMins);

  return (
    <Card className={compact ? '' : 'lg:sticky lg:top-32'} id="enquire">
      <CardBody className="space-y-3 p-4">
        {step === 'done' ? (
          <div className="space-y-3 text-center" role="status" data-testid="enquiry-success">
            <CheckCircle2 className="mx-auto size-12 text-ok" aria-hidden />
            <h2 className="text-lg font-bold">Message sent</h2>
            <p className="text-muted">
              {target.name} will reply by SMS and in your dashboard
              {reply ? `. They usually reply ${reply}` : ''}.
            </p>
            <Link
              href="/dashboard/enquiries"
              className={buttonVariants({ variant: 'navy', className: 'w-full' })}
            >
              Track my enquiry
            </Link>
          </div>
        ) : step === 'otp' ? (
          <form onSubmit={onVerify} className="space-y-3">
            <h2 className="text-lg font-bold">Confirm your phone</h2>
            <p className="text-sm text-muted">
              We sent a 6-digit code to {maskPhone(phoneE164)}. Your enquiry will be sent right after.
            </p>
            <FormAlert>{error}</FormAlert>
            <Label htmlFor="enq-code">Code</Label>
            <Input
              id="enq-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className="text-center text-xl tracking-[0.4em]"
            />
            <Button type="submit" className="w-full" disabled={pending || code.length !== 6}>
              {pending ? 'Sending…' : 'Confirm & send message'}
            </Button>
          </form>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3" noValidate>
            <h2 className="text-lg font-bold">
              {target.kind === 'school' ? 'Ask this school' : 'Ask a question'}
            </h2>
            {/* Trust reassurance at the point of action: all three are always true on a public (verified) profile. */}
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] font-medium text-muted">
              <li className="inline-flex items-center gap-1">
                <ShieldCheck className="size-3.5 text-ok" aria-hidden /> Verified{' '}
                {target.kind === 'school' ? 'school' : 'institution'}
              </li>
              <li className="inline-flex items-center gap-1">
                <MessageSquare className="size-3.5 text-ok" aria-hidden /> Reply by SMS
              </li>
              <li className="inline-flex items-center gap-1">
                <CheckCircle2 className="size-3.5 text-ok" aria-hidden /> Free to send
              </li>
            </ul>
            <FormAlert>{error}</FormAlert>
            {exists && (
              <FormAlert tone="info">
                You already have an account with this number.{' '}
                <button type="button" onClick={() => setAsking(true)} className="font-semibold underline">
                  Get a code and send it
                </button>
              </FormAlert>
            )}
            <div>
              <Label htmlFor="enq-name">Your name</Label>
              <Input
                id="enq-name"
                autoComplete="name"
                value={form.name}
                onChange={set('name')}
                aria-invalid={!!errors.name}
              />
              <FieldError>{errors.name}</FieldError>
            </div>
            {!user && (
              <div>
                <Label htmlFor="enq-phone">Phone</Label>
                <Input
                  id="enq-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="07XX XXX XXX"
                  value={form.phone}
                  onChange={set('phone')}
                  aria-invalid={!!errors.phone}
                />
                <FieldError>{errors.phone}</FieldError>
              </div>
            )}
            {target.classOptions.length > 0 && (
              <div>
                <Label htmlFor="enq-class">{target.kind === 'school' ? 'Class' : 'Programme'}</Label>
                <Dropdown
                  id="enq-class"
                  value={form.classLabel}
                  onChange={(v) => setForm({ ...form, classLabel: v })}
                  options={target.classOptions.map((c) => ({ value: c, label: c }))}
                />
              </div>
            )}
            <div>
              <Label htmlFor="enq-message">Message</Label>
              <Textarea
                id="enq-message"
                rows={3}
                placeholder="e.g. Do you have places for next term? Is there transport?"
                value={form.message}
                onChange={set('message')}
                aria-invalid={!!errors.message}
              />
              <FieldError>{errors.message}</FieldError>
            </div>
            {!user && (
              <div>
                <Label htmlFor="enq-password">Choose a password</Label>
                <Input
                  id="enq-password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={set('password')}
                  aria-invalid={!!errors.password}
                  aria-describedby="enq-pw-hint"
                />
                <p id="enq-pw-hint" className="mt-1 text-xs text-muted">
                  We’ll create your free account so you can track replies.
                </p>
                <FieldError>{errors.password}</FieldError>
              </div>
            )}
            <Button type="submit" className="w-full" disabled={pending || loading}>
              {pending ? 'Sending…' : 'Send message'}
            </Button>
            {reply && <p className="text-center text-sm text-muted">Usually replies {reply}</p>}
          </form>
        )}
        {step === 'form' && (
          <div className="flex gap-2 border-t border-line pt-3">
            <ShortlistButton
              targetType={target.kind === 'school' ? 'SCHOOL' : 'INSTITUTION'}
              targetId={target.id}
              size="md"
              className="flex-1"
            />
            {target.phone && (
              <a
                href={`tel:${target.phone}`}
                className={buttonVariants({ variant: 'outline', className: 'flex-1' })}
              >
                <Phone className="size-4" aria-hidden /> Call
              </a>
            )}
          </div>
        )}
      </CardBody>
      <PhoneDialog
        open={asking}
        why="We text you a code. Then your message goes."
        onClose={() => setAsking(false)}
        onDone={() => {
          setAsking(false);
          setExists(false);
          void sendEnquiry();
        }}
      />
    </Card>
  );
}
