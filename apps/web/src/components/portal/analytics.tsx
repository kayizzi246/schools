'use client';

import Link from 'next/link';
import { BarChart, Kpi, KpiGrid, Loading, LoadError, PageHeader, Panel } from '@/components/dashboard/ui';
import { buttonVariants } from '@/components/ui/button';
import { useApi } from '@/lib/use-api';
import { DayCalendar } from './insights';
import { Milestones } from './week-hub';
import { base, people, type Kind, type Overview } from './types';

const short = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function AnalyticsPage({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useApi<Overview>(`/manage/${kind}/overview`);
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;
  const { kpis } = data;
  const conversion = kpis.views30d ? ((kpis.enquiries30d / kpis.views30d) * 100).toFixed(1) : '0';
  return (
    <>
      <PageHeader title="Visitors & stats" intro="Last 30 days" />
      <div className="space-y-4">
        <KpiGrid>
          <Kpi label="Profile views" value={kpis.views30d.toLocaleString()} />
          <Kpi label="Messages" value={kpis.enquiries30d.toLocaleString()} />
          <Kpi label="Views → message" value={`${conversion}%`} />
          <Kpi label="Saved (all time)" value={kpis.shortlisted.toLocaleString()} />
        </KpiGrid>
        <Milestones week={data.week} />
        {data.series.length > 0 && <DayCalendar days={data.series} writer={people(kind).one} />}
        {data.fullAnalytics ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Profile views per day">
              <BarChart
                label="Profile views per day"
                data={data.series.map((d) => ({ label: short(d.date), value: d.views }))}
              />
            </Panel>
            <Panel title="Messages per day">
              <BarChart
                label="Messages per day"
                data={data.series.map((d) => ({ label: short(d.date), value: d.enquiries }))}
              />
            </Panel>
            {kind === 'institution' && data.topProgrammes.length > 0 && (
              <Panel title="Most-enquired programmes (90 days)" className="lg:col-span-2">
                <ul className="space-y-2">
                  {data.topProgrammes.map((p) => (
                    <li
                      key={p.name}
                      className="flex justify-between gap-3 border-b border-line pb-2 last:border-0"
                    >
                      <span>{p.name}</span>
                      <strong>{p.enquiries}</strong>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        ) : (
          <Panel>
            <p>Daily charts come with Standard.</p>
            <Link href={`${base(kind)}/plans`} className={buttonVariants({ className: 'mt-3' })}>
              See plans
            </Link>
          </Panel>
        )}
      </div>
    </>
  );
}
