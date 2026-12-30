import { formatUGX } from '@edu/shared';
import { env } from '../config/env';
import type { WhatsAppMessage } from './providers';

/**
 * Notification templates. SMS policy (CLAUDE.md): SMS only for otp, enquiry_received, enquiry_reply,
 * subscription_expiring, receipt (plans only), claim_call (to us) and application_received (to the owner; 2026-12-29: email is off, so nobody saw them). Everything else is email + in-app.
 * WhatsApp (owner, 2026-12-11): school and institution teams get their notices by WhatsApp + in-app instead of
 * email / SMS. Two Meta templates carry them all: `lead_alert` (new parent message) and `school_update`
 * (everything else); their exact wording is in docs/WHATSAPP.md and must match what WhatsApp Manager approved.
 */
export type TemplateData = Record<string, string | number | undefined | null>;

export interface Template {
  sms?: (d: TemplateData) => string;
  email?: (d: TemplateData) => {
    subject: string;
    heading: string;
    body: string;
    cta?: { label: string; href: string };
  };
  inApp?: (d: TemplateData) => { title: string; body: string; link?: string };
  whatsapp?: (d: TemplateData) => WhatsAppMessage;
}

const web = () => env.WEB_ORIGIN.split(',')[0]!;
const s = (v: unknown) => (v === undefined || v === null ? '' : String(v));

/** `school_update` template: "Update for {{1}}: {{2}}" with an "Open dashboard" button to {{1}} of the URL. */
const update = (name: unknown, text: string, link: unknown = '/dashboard'): WhatsAppMessage => ({
  template: 'school_update',
  params: [s(name) || 'your listing', text],
  button: s(link) || '/dashboard',
  preview: `Update for ${s(name)}: ${text}`,
});

export const TEMPLATES = {
  otp: {
    sms: (d) => `Your verification code is ${s(d.code)}. It expires in 10 minutes. Do not share it.`,
    email: (d) => ({
      subject: 'Your verification code',
      heading: 'Your verification code',
      body: `Use this code: <strong style="font-size:22px;letter-spacing:4px">${s(d.code)}</strong><br>It expires in 10 minutes.`,
    }),
  },
  welcome: {
    email: (d) => ({
      subject: 'Welcome!',
      heading: `Welcome, ${s(d.name)}`,
      body: 'Your account is ready. Search verified schools, universities and study materials across Uganda.',
      cta: { label: 'Start searching', href: `${web()}/search` },
    }),
    inApp: () => ({ title: 'Welcome!', body: 'Your account is ready.', link: '/schools' }),
  },
  password_reset: {
    email: (d) => ({
      subject: 'Reset your password',
      heading: 'Reset your password',
      body: 'We received a request to reset your password. The link is valid for 1 hour. If you did not ask for this, ignore this email.',
      cta: {
        label: 'Reset password',
        href: `${web()}/reset-password?identifier=${encodeURIComponent(s(d.email))}&code=${encodeURIComponent(s(d.code))}`,
      },
    }),
  },
  enquiry_received: {
    sms: (d) =>
      `New enquiry from ${s(d.parentName)}${d.classLabel ? ` for ${s(d.classLabel)}` : ''}. Reply at ${web()}/dashboard`,
    email: (d) => ({
      subject: `New enquiry from ${s(d.parentName)}`,
      heading: 'You have a new enquiry',
      body: `<strong>${s(d.parentName)}</strong>${d.classLabel ? ` (${s(d.classLabel)})` : ''} wrote:<br><em>“${s(d.message)}”</em>`,
      cta: { label: 'Reply now', href: `${web()}${s(d.link)}` },
    }),
    inApp: (d) => ({
      title: 'New enquiry',
      body: `${s(d.parentName)}: ${s(d.message).slice(0, 120)}`,
      link: s(d.link),
    }),
    // lead_alert: "New message from a parent. From: {{1}} · Phone: {{2}} · Class: {{3}} · Message: {{4}}"
    whatsapp: (d) => ({
      template: 'lead_alert',
      params: [
        s(d.parentName),
        s(d.parentPhone) || '-',
        s(d.classLabel) || 'Not given',
        s(d.message).slice(0, 300),
      ],
      button: s(d.link),
      preview: `New message from ${s(d.parentName)} (${s(d.parentPhone)})${d.classLabel ? ` for ${s(d.classLabel)}` : ''}: ${s(d.message)}`,
    }),
  },
  enquiry_reply: {
    sms: (d) => `${s(d.listingName)} replied to your enquiry. Read it at ${web()}/dashboard/enquiries`,
    email: (d) => ({
      subject: `${s(d.listingName)} replied`,
      heading: `${s(d.listingName)} replied to your enquiry`,
      body: `<em>“${s(d.message)}”</em>`,
      cta: { label: 'Open conversation', href: `${web()}${s(d.link)}` },
    }),
    inApp: (d) => ({
      title: `${s(d.listingName)} replied`,
      body: s(d.message).slice(0, 140),
      link: s(d.link),
    }),
  },
  /** To the school team: a parent applied online (Standard / Premium plans). */
  application_received: {
    sms: (d) =>
      `New application: ${s(d.childName)} for ${s(d.classLabel)}. Parent: ${s(d.parentPhone)}. See ${web()}/dashboard`,
    email: (d) => ({
      subject: `New application: ${s(d.childName)} for ${s(d.classLabel)}`,
      heading: 'You have a new online application',
      body: `<strong>${s(d.parentName)}</strong> (${s(d.parentPhone)}) applied for <strong>${s(d.childName)}</strong>, ${s(d.classLabel)}.`,
      cta: { label: 'Open application', href: `${web()}${s(d.link)}` },
    }),
    inApp: (d) => ({
      title: 'New application',
      body: `${s(d.childName)} for ${s(d.classLabel)}, from ${s(d.parentName)}`,
      link: s(d.link),
    }),
    whatsapp: (d) =>
      update(
        d.name,
        `new online application for ${s(d.childName)} (${s(d.classLabel)}) from ${s(d.parentName)}, ${s(d.parentPhone)}.`,
        d.link,
      ),
  },
  /** To the parent: the school accepted or declined the application. */
  application_decided: {
    email: (d) => ({
      subject: `${s(d.name)}: application ${s(d.result)}`,
      heading: `Your application was ${s(d.result)}`,
      body: `${s(d.name)} ${s(d.result)} the application for <strong>${s(d.childName)}</strong> (${s(d.classLabel)}).${d.note ? `<br>Note from the school: <em>“${s(d.note)}”</em>` : ''}`,
      cta: { label: 'See the school', href: `${web()}${s(d.link)}` },
    }),
    inApp: (d) => ({
      title: `Application ${s(d.result)}`,
      body: `${s(d.name)}: ${s(d.childName)}, ${s(d.classLabel)}${d.note ? `. ${s(d.note)}` : ''}`,
      link: s(d.link),
    }),
  },
  listing_approved: {
    email: (d) => ({
      subject: `${s(d.name)} is now live`,
      heading: 'Your listing is verified and live',
      body: `${s(d.name)} now appears in search results. Complete your profile to rank higher.`,
      cta: { label: 'Open dashboard', href: `${web()}/dashboard` },
    }),
    inApp: (d) => ({ title: 'Listing approved', body: `${s(d.name)} is now live.`, link: '/dashboard' }),
    whatsapp: (d) => update(d.name, 'your listing is verified and now live in search.'),
  },
  listing_rejected: {
    email: (d) => ({
      subject: `Action needed: ${s(d.name)}`,
      heading: 'Your listing needs changes',
      body: `Reason: <strong>${s(d.reason)}</strong><br>Please update your listing and submit it again.`,
      cta: { label: 'Fix listing', href: `${web()}/dashboard` },
    }),
    inApp: (d) => ({ title: 'Listing needs changes', body: s(d.reason), link: '/dashboard' }),
    whatsapp: (d) => update(d.name, `your listing needs changes. Reason: ${s(d.reason)}`),
  },
  change_reviewed: {
    email: (d) => ({
      subject: `Your ${s(d.section)} update was ${s(d.result)}`,
      heading: `Update ${s(d.result)}`,
      body: `Your changes to <strong>${s(d.section)}</strong> for ${s(d.name)} were ${s(d.result)}.${d.reason ? `<br>Reason: ${s(d.reason)}` : ''}`,
      cta: { label: 'Open dashboard', href: `${web()}/dashboard` },
    }),
    inApp: (d) => ({
      title: `Update ${s(d.result)}`,
      body: `${s(d.section)}: ${s(d.name)}${d.reason ? `: ${s(d.reason)}` : ''}`,
      link: '/dashboard',
    }),
    whatsapp: (d) =>
      update(
        d.name,
        `your ${s(d.section)} update was ${s(d.result)}.${d.reason ? ` Reason: ${s(d.reason)}` : ''}`,
      ),
  },
  bursary_approved: {
    email: (d) => ({
      subject: `Listed: ${s(d.title)}`,
      heading: 'Your bursary is listed',
      body: `<strong>${s(d.title)}</strong> now appears in the bursaries directory.`,
      cta: { label: 'See bursaries', href: `${web()}/bursaries` },
    }),
    inApp: (d) => ({ title: 'Bursary listed', body: s(d.title), link: '/bursaries' }),
    whatsapp: (d) => update(d.title, 'your bursary is now listed in the bursaries directory.', '/bursaries'),
  },
  bursary_rejected: {
    email: (d) => ({
      subject: `Action needed: ${s(d.title)}`,
      heading: 'Your bursary needs changes',
      body: `Reason: <strong>${s(d.reason)}</strong><br>Please update the bursary and save it again.`,
      cta: { label: 'Open dashboard', href: `${web()}/dashboard` },
    }),
    inApp: (d) => ({ title: 'Bursary needs changes', body: s(d.reason), link: '/dashboard' }),
    whatsapp: (d) => update(d.title, `your bursary needs changes. Reason: ${s(d.reason)}`),
  },
  material_approved: {
    email: (d) => ({
      subject: `Published: ${s(d.title)}`,
      heading: 'Your material is published',
      body: `<strong>${s(d.title)}</strong> is now available to learners.`,
      cta: { label: 'View', href: `${web()}/materials/${s(d.slug)}` },
    }),
    inApp: (d) => ({ title: 'Material published', body: s(d.title), link: '/dashboard/provider' }),
  },
  material_rejected: {
    email: (d) => ({
      subject: `Not approved: ${s(d.title)}`,
      heading: 'Your material was not approved',
      body: `<strong>${s(d.title)}</strong><br>Reason: ${s(d.reason)}`,
      cta: { label: 'Open dashboard', href: `${web()}/dashboard/provider` },
    }),
    inApp: (d) => ({
      title: 'Material not approved',
      body: `${s(d.title)}: ${s(d.reason)}`,
      link: '/dashboard/provider',
    }),
  },
  review_moderated: {
    inApp: (d) => ({
      title: `Your review was ${s(d.result)}`,
      body: s(d.reason) || 'Thank you for your feedback.',
      link: '/dashboard',
    }),
  },
  /** "We call you" at sign-up: a school that cannot get a code (owner, 2026-12-30: the first sales). */
  claim_call: {
    sms: (d) => `Call ${s(d.person)} ${s(d.phone)}: wants to manage ${s(d.name)} on SchoolsPortal UG.`,
    inApp: (d) => ({
      title: `Call ${s(d.person)}, ${s(d.phone)}`,
      body: `Wants to manage ${s(d.name)} (${s(d.district)}). Sure it is them? Put this number on the page, then they can log in.`,
      link: s(d.link),
    }),
  },
  receipt: {
    sms: (d) =>
      `Paid ${formatUGX(Number(d.total ?? 0))}: ${s(d.what)}. Ref ${s(d.ref)}. Thank you. SchoolsPortal UG`,
    email: (d) => ({
      subject: `Receipt ${s(d.ref)}`,
      heading: 'Payment received. Thank you',
      body: `Reference: <strong>${s(d.ref)}</strong><br>${s(d.items)}<br>Total paid: <strong>${formatUGX(Number(d.total ?? 0))}</strong><br>Method: ${s(d.method)}`,
      cta: { label: s(d.ctaLabel) || 'Open dashboard', href: `${web()}${s(d.link) || '/dashboard'}` },
    }),
    inApp: (d) => ({
      title: 'Payment received',
      body: `${d.what ? `${s(d.what)}. ` : ''}${formatUGX(Number(d.total ?? 0))}, ref ${s(d.ref)}`,
      link: s(d.link) || '/dashboard',
    }),
    whatsapp: (d) =>
      update(
        d.name || 'your account',
        `payment received: ${formatUGX(Number(d.total ?? 0))}, ref ${s(d.ref)}.`,
        d.link,
      ),
  },
  payout_sent: {
    email: (d) => ({
      subject: 'Your payout has been sent',
      heading: 'Payout sent',
      body: `${formatUGX(Number(d.amount ?? 0))} was sent to ${s(d.number)}.<br>Reference: <strong>${s(d.reference)}</strong>`,
    }),
    inApp: (d) => ({
      title: 'Payout sent',
      body: `${formatUGX(Number(d.amount ?? 0))}, ref ${s(d.reference)}`,
      link: '/dashboard/provider/earnings',
    }),
  },
  payout_rejected: {
    email: (d) => ({
      subject: 'Payout request not approved',
      heading: 'Payout request not approved',
      body: `Reason: ${s(d.reason)}. The amount is back in your balance.`,
    }),
    inApp: (d) => ({ title: 'Payout not approved', body: s(d.reason), link: '/dashboard/provider/earnings' }),
  },
  subscription_expiring: {
    sms: (d) =>
      `Your ${s(d.plan)} plan for ${s(d.name)} expires on ${s(d.date)}. Renew at ${web()}${s(d.link) || '/dashboard'}`,
    email: (d) => ({
      subject: `Your ${s(d.plan)} plan expires on ${s(d.date)}`,
      heading: 'Your plan is expiring soon',
      body: `The ${s(d.plan)} plan for <strong>${s(d.name)}</strong> ends on ${s(d.date)}. Renew to keep your benefits.`,
      cta: { label: 'Renew plan', href: `${web()}${s(d.link) || '/dashboard'}` },
    }),
    inApp: (d) => ({
      title: 'Plan expiring soon',
      body: `${s(d.plan)} ends ${s(d.date)}`,
      link: s(d.link) || '/dashboard',
    }),
    whatsapp: (d) => update(d.name, `your ${s(d.plan)} plan ends on ${s(d.date)}. Renew to keep it.`, d.link),
  },
  subscription_expired: {
    email: (d) => ({
      subject: `Your ${s(d.plan)} plan has ended`,
      heading: 'Your plan has ended',
      body: `${s(d.name)} is now on the Free plan.`,
      cta: { label: 'Upgrade again', href: `${web()}${s(d.link) || '/dashboard'}` },
    }),
    inApp: (d) => ({
      title: 'Plan ended',
      body: `${s(d.name)} is now on the Free plan.`,
      link: s(d.link) || '/dashboard',
    }),
    whatsapp: (d) =>
      update(d.name, `your ${s(d.plan)} plan has ended. You are now on the Free plan.`, d.link),
  },
  staff_invited: {
    sms: (d) => `You were added as staff for ${s(d.name)}. Log in at ${web()}/login with this phone number.`,
    inApp: (d) => ({
      title: 'Staff access granted',
      body: `You can now manage ${s(d.name)}.`,
      link: '/dashboard',
    }),
    whatsapp: (d) =>
      update(d.name, 'you were added to the team. Log in with this phone number to manage it.'),
  },
} satisfies Record<string, Template>;

export type TemplateName = keyof typeof TEMPLATES;

const HTML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** The template values with every text made safe to put in HTML. */
export function escapeHtml(d: TemplateData): TemplateData {
  return Object.fromEntries(
    Object.entries(d).map(([k, v]) => [
      k,
      typeof v === 'string' ? v.replace(/[&<>"']/g, (c) => HTML[c]!) : v,
    ]),
  ) as TemplateData;
}

/** Branded HTML email (navy header, orange CTA with navy text). Inline styles for email clients. */
export function renderEmail(t: { heading: string; body: string; cta?: { label: string; href: string } }) {
  const brand = process.env.BRAND_NAME || 'SchoolsPortal UG';
  // The first word white, the rest orange: "SchoolsPortal UG" gives SCHOOLS + PORTAL UG.
  const first = /^[A-Z]?[^A-Z ]*/.exec(brand)![0];
  return `<!doctype html><html><body style="margin:0;background:#f4f6f9;font-family:Inter,Arial,sans-serif;color:#1c2733">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #e3e8ee;border-radius:14px;overflow:hidden">
<tr><td style="background:#0b4a2d;padding:18px 24px;font-weight:700;font-size:18px;letter-spacing:.5px;color:#fff">${first.toUpperCase()}<span style="color:#f39c32">${brand.slice(first.length).toUpperCase()}</span></td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:20px;color:#0b4a2d">${t.heading}</h1>
<div style="font-size:15px;line-height:1.6">${t.body}</div>
${t.cta ? `<p style="margin:24px 0 0"><a href="${t.cta.href}" style="display:inline-block;background:#f39c32;color:#0b4a2d;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:9px">${t.cta.label}</a></p>` : ''}
</td></tr><tr><td style="padding:16px 24px;border-top:1px solid #e3e8ee;font-size:12px;color:#5b6774">You received this email because you have an account with ${brand}.</td></tr>
</table></td></tr></table></body></html>`;
}
