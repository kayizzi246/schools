'use client';

import Link from 'next/link';
import { Star } from 'lucide-react';
import {
  BarChart,
  Empty,
  Kpi,
  KpiGrid,
  Loading,
  LoadError,
  Meter,
  PageHeader,
  Panel,
  TableBox,
  Td,
  Th,
} from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { EMPTY, dateTime, label, responseTime } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { ListingStatus } from './listing-status';
import { ProfileForm } from './profile-form';
import { base, type Kind, type Overview } from './types';

/** Portal home. When the account has no listing yet, it shows the "create your listing" form instead. */
export function PortalOverview({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useApi<Overview>(`/manage/${kind}/overview`);
  const b = base(kind);

  if (loading && !data) return <Loading />;
  if (error?.status === 404)
    return (
      <>
        <PageHeader
          title={kind === 'school' ? 'Add your school' : 'Add your institution'}
          intro="Fill in the basics. You can add photos, fees and more next, then submit it for verification. Listing is free."
        />
        <ProfileForm kind={kind} mode="create" onSaved={reload} />
      </>
    );
  if (error || !data) return <LoadError error={error} retry={reload} />;

  const { listing, kpis, strength } = data;
  const reply = responseTime(listing.responseTimeMins);
  return (
    <>
      <PageHeader title={listing.name} intro={reply ? `You usually reply ${reply}.` : undefined} />
      <div className="space-y-5">
        <ListingStatus
          kind={kind}
          status={listing.status}
          slug={listing.slug}
          reason={listing.rejectionReason}
          pendingChanges={listing.hasPendingChanges}
          onChange={reload}
        />
        <KpiGrid>
          <Kpi label="New enquiries" value={kpis.newEnquiries} href={`${b}/enquiries?status=NEW`} />
          <Kpi
            label="Profile views (30 days)"
            value={kpis.views30d.toLocaleString()}
            href={`${b}/analytics`}
          />
          <Kpi label="Shortlisted by parents" value={kpis.shortlisted.toLocaleString()} />
          <Kpi
            label="Rating"
            value={
              <span className="inline-flex items-center gap-1">
                {kpis.reviewCount ? kpis.rating.toFixed(1) : EMPTY}{' '}
                <Star className="size-5 fill-orange text-orange" aria-hidden />
              </span>
            }
            hint={`${kpis.reviewCount} reviews`}
          />
        </KpiGrid>

        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <Panel
            title="Latest enquiries"
            actions={
              <Link href={`${b}/enquiries`} className="text-sm font-semibold text-navy underline">
                Open inbox
              </Link>
            }
          >
            {data.recentEnquiries.length === 0 ? (
              <Empty>No enquiries yet. A complete profile with photos and fees gets more.</Empty>
            ) : (
              <TableBox minWidth={480}>
                <thead>
                  <tr>
                    <Th>{kind === 'school' ? 'Parent' : 'Student'}</Th>
                    <Th>{kind === 'school' ? 'Class' : 'Programme'}</Th>
                    <Th>Received</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentEnquiries.map((e) => (
                    <tr key={e.id}>
                      <Td>
                        <Link
                          href={`${b}/enquiries/${e.id}`}
                          className="font-semibold text-navy hover:underline"
                        >
                          {e.name}
                        </Link>
                      </Td>
                      <Td>{e.about ?? EMPTY}</Td>
                      <Td className="whitespace-nowrap">{dateTime(e.createdAt)}</Td>
                      <Td>
                        <Badge status={e.status}>{label(e.status)}</Badge>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableBox>
            )}
          </Panel>

          <Panel title="Profile strength">
            <p className="mb-2 font-display text-3xl font-bold">{strength.score}%</p>
            <Meter value={strength.score} label="Profile strength" />
            {strength.tips.length > 0 ? (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
                {strength.tips.slice(0, 5).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ok">Your profile is complete. Great!</p>
            )}
            <div className="mt-4 grid gap-2">
              <Link href={`${b}/profile`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                Edit profile
              </Link>
              {listing.planCode !== 'FEATURED' && (
                <Link href={`${b}/plans`} className={buttonVariants({ size: 'sm' })}>
                  {listing.planCode === 'FREE' ? 'Upgrade your plan' : 'Get Featured'}
                </Link>
              )}
            </div>
            {data.subscription && (
              <p className="mt-3 text-xs text-muted">
                {data.subscription.plan} plan until {dateTime(data.subscription.endsAt)}
              </p>
            )}
          </Panel>
        </div>

        {kind === 'institution' && data.topProgrammes.length > 0 && (
          <Panel title="Most-enquired programmes (90 days)">
            <BarChart
              label="Enquiries per programme"
              data={data.topProgrammes.map((p) => ({
                label: p.name.replace(/^(Bachelor|Diploma|Certificate|Master)( of| in)? /, ''),
                value: p.enquiries,
              }))}
            />
          </Panel>
        )}
      </div>
    </>
  );
}
