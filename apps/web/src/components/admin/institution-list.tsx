'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Clock, ExternalLink, GraduationCap, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { LogoImg } from '@/components/ui/logo-img';
import { Empty, Loading, LoadError, Meter, PageHeader } from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ADMIN_INSTITUTIONS } from '@/lib/acting';
import { label } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { Pager } from './admin-pages';
import { DeleteListing } from './delete-listing';
import { PauseListing } from './pause-listing';

interface List {
  total: number;
  page: number;
  pageSize: number;
  items: {
    id: string;
    name: string;
    slug: string;
    status: string;
    planCode: string;
    profileScore: number;
    hasPendingChanges: boolean;
    district: string;
    imageUrl: string | null;
    programmes: number;
    /** People who manage the page themselves. */
    team: number;
  }[];
}

/** Every university and institute, to find and edit (owner, 2026-12-29), like the list of schools. */
export function AdminInstitutions() {
  const params = useSearchParams();
  const [typed, setTyped] = useState(params.get('q') ?? '');
  const [q, setQ] = useState(typed);
  const [page, setPage] = useState(() => Math.max(1, Number(params.get('page')) || 1));
  // Search by itself a moment after the last letter.
  useEffect(() => {
    if (typed.trim() === q) return;
    const t = setTimeout(() => {
      setQ(typed.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [typed, q]);
  const query = new URLSearchParams({ ...(q && { q }), ...(page > 1 && { page: String(page) }) }).toString();
  useEffect(() => {
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  }, [query]);
  const [gone, setGone] = useState<List['items'][number] | null>(null);
  const { data, error, loading, reload } = useApi<List>(`/admin/institutions${query ? `?${query}` : ''}`);

  return (
    <>
      <PageHeader
        title="Institutions"
        intro="Find a university or institute and edit everything on its page."
        actions={
          <Link href={`${ADMIN_INSTITUTIONS}/new`} className={buttonVariants()}>
            <Plus className="size-4" aria-hidden /> Add an institution
          </Link>
        }
      />
      <div role="search" className="relative mb-4 max-w-xl">
        <label htmlFor="institutions-q" className="sr-only">
          Search institutions
        </label>
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted"
          aria-hidden
        />
        <Input
          id="institutions-q"
          type="search"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Name or phone"
          className="pl-11"
        />
      </div>
      {error ? (
        <LoadError error={error} retry={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <p className="mb-3 text-[14.5px] text-muted tabular-nums" aria-live="polite">
            {data.total.toLocaleString()} {data.total === 1 ? 'institution' : 'institutions'}
          </p>
          {data.items.length === 0 ? (
            <Empty icon={GraduationCap}>{q ? 'No institution matches.' : 'No institutions yet.'}</Empty>
          ) : (
            <ul
              aria-label="Institutions"
              className={cn('space-y-2.5 transition-opacity', loading && 'opacity-60')}
            >
              {data.items.map((i) => (
                <li key={i.id} className="dash-card flex flex-wrap items-center gap-x-5 gap-y-3 p-3 md:p-4">
                  <div className="flex min-w-0 flex-1 basis-72 items-center gap-3.5">
                    <span className="dash-tint grid size-14 shrink-0 place-items-center overflow-hidden rounded-[14px]">
                      {i.imageUrl ? (
                        <LogoImg
                          src={i.imageUrl}
                          size={48}
                          lazy
                          className={/\/logo\//.test(i.imageUrl) ? 'bg-white p-0.5' : 'object-cover'}
                        />
                      ) : (
                        <GraduationCap className="size-6" aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-[16.5px] leading-snug font-bold break-words text-ink">{i.name}</h2>
                      <p className="mt-0.5 text-[13.5px] text-muted">
                        {i.district} · {i.programmes} {i.programmes === 1 ? 'programme' : 'programmes'}
                      </p>
                      <p className="mt-1.5 flex flex-wrap gap-1.5">
                        <Badge status={i.status}>{i.status === 'VERIFIED' ? 'Live' : label(i.status)}</Badge>
                        {i.planCode !== 'FREE' && (
                          <Badge tone="purple">
                            {PLAN_NAMES[i.planCode as ListingPlanCode] ?? i.planCode}
                          </Badge>
                        )}
                        {i.hasPendingChanges && (
                          <Badge tone="blue">
                            <Clock className="size-3" aria-hidden /> Changes to check
                          </Badge>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex w-full items-center gap-3 md:w-60">
                    <div className="flex-1">
                      <Meter value={i.profileScore} label={`${i.name}: page complete`} />
                    </div>
                    <span className="text-[13.5px] font-bold text-ink tabular-nums">{i.profileScore}%</span>
                  </div>
                  <div className="flex flex-wrap gap-2 max-md:w-full">
                    <Link
                      href={`${ADMIN_INSTITUTIONS}/${i.id}/profile`}
                      className={cn(buttonVariants(), 'min-h-11 max-md:flex-1')}
                    >
                      <Pencil className="size-4" aria-hidden /> Edit<span className="sr-only"> {i.name}</span>
                    </Link>
                    {i.status === 'VERIFIED' && (
                      <Link
                        href={`/institutions/${i.slug}`}
                        target="_blank"
                        title="View page"
                        className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11')}
                      >
                        <ExternalLink className="size-4" aria-hidden />
                        <span className="sr-only">View {i.name}</span>
                      </Link>
                    )}
                    <PauseListing kind="institutions" listing={i} onChanged={() => void reload()} />
                    <Button
                      variant="outline"
                      size="icon"
                      title="Delete"
                      aria-label={`Delete ${i.name}`}
                      className="shrink-0 text-bad hover:text-bad"
                      onClick={() => setGone(i)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pager page={data.page} total={data.total} size={data.pageSize} onPage={setPage} />
        </>
      )}
      {gone && (
        <DeleteListing
          kind="institution"
          listing={{
            ...gone,
            note: `${gone.programmes} ${gone.programmes === 1 ? 'course' : 'courses'}`,
          }}
          onClose={() => setGone(null)}
          onDeleted={() => {
            setGone(null);
            // The last one on this page: go back a page, which loads the list again by itself.
            if (page > 1 && data?.items.length === 1) setPage(page - 1);
            else void reload();
          }}
        />
      )}
    </>
  );
}
