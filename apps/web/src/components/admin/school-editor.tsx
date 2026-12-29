'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  ChartNoAxesColumn,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileText,
  Inbox,
  LayoutDashboard,
  Rocket,
  School,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { Dropdown } from '@/components/dashboard/dropdown';
import { Loading, LoadError } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import type { ListingData } from '@/components/portal/types';
import { Badge } from '@/components/ui/badge';
import { ADMIN_BASE } from '@/lib/acting';
import { api } from '@/lib/api';
import { label } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { SECTIONS, isInfo, type ListingKind, type TabKey } from './school-sections-list';

const ICONS: Record<TabKey, LucideIcon> = {
  profile: FileText,
  enquiries: Inbox,
  applications: ClipboardList,
  staff: Users,
  plans: CreditCard,
  analytics: ChartNoAxesColumn,
  '': LayoutDashboard,
};

/**
 * The frame around one school's pages in the super admin: which school it is, the way back, and every section one tap
 * away. The section itself shows once the school is known, so its parts always read the right address.
 */
export function ListingEditor({
  kind,
  id,
  children,
}: {
  kind: ListingKind;
  id: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data, error, loading, reload } = useApi<ListingData>(
    `/manage/${kind}?id=${encodeURIComponent(id)}`,
  );
  const root = `${ADMIN_BASE[kind]}/${id}`;
  const part = pathname.slice(root.length + 1).split('/')[0] ?? '';
  const on = isInfo(kind, part) ? 'profile' : part;

  // The name, logo or plan may have changed on the page that was open.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else void reload();
  }, [pathname, reload]);

  const back = (
    <Link
      href={ADMIN_BASE[kind]}
      className="mb-3 inline-flex min-h-11 items-center gap-1.5 font-semibold text-navy"
    >
      <ArrowLeft className="size-4" aria-hidden /> {kind === 'school' ? 'All schools' : 'All institutions'}
    </Link>
  );
  if (loading && !data) return <Loading />;
  if (!data)
    return (
      <>
        {back}
        <LoadError error={error} retry={reload} />
      </>
    );

  return (
    <>
      {back}
      <ListingBand listing={data} />
      <div className="mt-3 mb-6">
        {/* Phones: one list with all sections. */}
        <div className="md:hidden">
          <Dropdown
            aria-label="Section to edit"
            value={on || 'summary'}
            onChange={(v) => router.push(v === 'summary' ? root : `${root}/${v}`)}
            options={SECTIONS[kind].map((s) => ({
              value: s.key || 'summary',
              label: s.label,
              icon: ICONS[s.key],
            }))}
          />
        </div>
        <nav aria-label={`Sections of this ${kind}`} className="max-md:hidden">
          <ul className="flex flex-wrap gap-2">
            {SECTIONS[kind].map((s) => {
              const Icon = ICONS[s.key];
              return (
                <li key={s.key}>
                  <Link
                    href={s.key ? `${root}/${s.key}` : root}
                    aria-current={on === s.key ? 'page' : undefined}
                    className="super-pill school-tab inline-flex min-h-11 items-center gap-2 px-4 text-[14.5px] font-semibold"
                  >
                    <Icon className="size-4" aria-hidden /> {s.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      {children}
    </>
  );
}

function ListingBand({ listing: s }: { listing: ListingData }) {
  const { pending, error, run } = useSubmit();
  const live = s.status === 'VERIFIED';
  const name = String(s.profile.name ?? '');
  /** A draft first goes to the queue like any other, then it is approved: the owner gets the usual message. */
  const publish = () =>
    run(async () => {
      if (s.status !== 'PENDING') await api(`/manage/${s.kind}/submit`, { method: 'POST' });
      await api(`/admin/queue/${s.kind}/${s.id}/decision`, { method: 'POST', json: { decision: 'approve' } });
      window.location.reload();
    });
  return (
    <section
      aria-label={s.kind === 'school' ? 'School' : 'Institution'}
      className="on-green overflow-hidden rounded-[22px] bg-hero p-4 text-white md:p-6"
    >
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-[16px] bg-white md:size-20">
          {s.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- small logo from storage
            <img src={s.logoUrl} alt="" className="size-full object-contain p-1.5" />
          ) : (
            <School className="size-8 text-[#14532d]" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-[21px] leading-tight font-extrabold tracking-[-0.02em] break-words md:text-[28px]">
            {name}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-[14.5px]">
            <Badge status={s.status}>
              {live && <BadgeCheck className="size-3.5" aria-hidden />}
              {live ? 'Live' : label(s.status)}
            </Badge>
            {s.kind === 'school' && <span className="tabular-nums">School ID {s.schoolNo}</span>}
            <span>{PLAN_NAMES[s.planCode as ListingPlanCode] ?? s.planCode} plan</span>
          </p>
        </div>
        {live ? (
          <Link
            href={`/${s.kind === 'school' ? 'schools' : 'institutions'}/${s.slug}`}
            target="_blank"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-5 font-bold text-[#14532d] max-sm:w-full"
          >
            <ExternalLink className="size-[18px]" aria-hidden /> View page
          </Link>
        ) : (
          s.status !== 'SUSPENDED' && (
            <button
              type="button"
              onClick={() => void publish()}
              disabled={pending}
              className={cn(
                'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-orange px-5 font-bold text-on-orange max-sm:w-full',
                pending && 'opacity-70',
              )}
            >
              <Rocket className="size-[18px]" aria-hidden /> {pending ? 'Saving…' : 'Put online'}
            </button>
          )
        )}
      </div>
      {error && (
        <div className="mt-3">
          <FormAlert>{error}</FormAlert>
        </div>
      )}
    </section>
  );
}
