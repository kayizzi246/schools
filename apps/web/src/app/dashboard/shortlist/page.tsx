'use client';

import Link from 'next/link';
import { CompareButton } from '@/components/listing/compare-button';
import { Empty, Loading, LoadError, PageHeader, Panel, TableBox, Td, Th } from '@/components/dashboard/ui';
import { Button, buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { EMPTY, label, labels, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';

interface Item {
  id: string;
  targetType: 'SCHOOL' | 'INSTITUTION' | 'PROGRAMME' | 'MATERIAL';
  targetId: string;
  school: {
    id: string;
    slug: string;
    name: string;
    minFeeUGX: number | null;
    avgRating: number;
    levels: string[];
    boardingType: string;
    district: { name: string };
  } | null;
  institution: {
    id: string;
    slug: string;
    name: string;
    type: string;
    avgRating: number;
    district: { name: string };
  } | null;
  programme: {
    id: string;
    slug: string;
    name: string;
    awardLevel: string;
    tuitionPerSemesterUGX: number;
    institution: { name: string };
  } | null;
  material: {
    id: string;
    slug: string;
    title: string;
    priceUGX: number;
    type: string;
    avgRating: number;
  } | null;
}

const GROUPS = [
  { type: 'SCHOOL', title: 'Schools', category: 'schools' },
  { type: 'PROGRAMME', title: 'Programmes', category: 'programmes' },
  { type: 'INSTITUTION', title: 'Universities & colleges', category: 'institutions' },
  { type: 'MATERIAL', title: 'Materials', category: 'materials' },
] as const;

export default function Shortlist() {
  const { data, error, loading, reload, setData } = useApi<Item[]>('/shortlist');
  const remove = async (i: Item) => {
    await api('/shortlist/toggle', {
      method: 'POST',
      json: { targetType: i.targetType, targetId: i.targetId },
    });
    setData(data?.filter((x) => x.id !== i.id));
  };
  return (
    <>
      <PageHeader
        title="Shortlist"
        intro="Save schools and courses while you search. Pick up to 3 of the same kind to compare."
        actions={
          <Link href="/compare" className={buttonVariants({ variant: 'navy' })}>
            Open compare
          </Link>
        }
      />
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : data.length === 0 ? (
        <Empty>Nothing saved yet. Press ♡ on any school, course or material.</Empty>
      ) : (
        <div className="space-y-5">
          {GROUPS.map((g) => {
            const rows = data.filter((d) => d.targetType === g.type);
            if (!rows.length) return null;
            return (
              <Panel key={g.type} title={`${g.title} (${rows.length})`}>
                <TableBox minWidth={620}>
                  <thead>
                    <tr>
                      <Th>Name</Th>
                      <Th>Details</Th>
                      <Th>Price</Th>
                      <Th>
                        <span className="sr-only">Actions</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((i) => {
                      const v = i.school
                        ? {
                            href: `/schools/${i.school.slug}`,
                            name: i.school.name,
                            details: `${i.school.district.name} · ${labels(i.school.levels)} · ${label(i.school.boardingType)}`,
                            price: i.school.minFeeUGX ? `from ${ugx(i.school.minFeeUGX)} / term` : EMPTY,
                          }
                        : i.programme
                          ? {
                              href: `/programmes/${i.programme.slug}`,
                              name: i.programme.name,
                              details: `${i.programme.institution.name} · ${label(i.programme.awardLevel)}`,
                              price: `${ugx(i.programme.tuitionPerSemesterUGX)} / semester`,
                            }
                          : i.institution
                            ? {
                                href: `/institutions/${i.institution.slug}`,
                                name: i.institution.name,
                                details: `${label(i.institution.type)} · ${i.institution.district.name}`,
                                price: EMPTY,
                              }
                            : i.material
                              ? {
                                  href: `/materials/${i.material.slug}`,
                                  name: i.material.title,
                                  details: label(i.material.type),
                                  price: i.material.priceUGX ? ugx(i.material.priceUGX) : 'Free',
                                }
                              : null;
                      if (!v) return null;
                      return (
                        <tr key={i.id}>
                          <Td>
                            <Link href={v.href} className="font-semibold text-navy hover:underline">
                              {v.name}
                            </Link>
                          </Td>
                          <Td>{v.details}</Td>
                          <Td className="whitespace-nowrap">{v.price}</Td>
                          <Td className="text-right whitespace-nowrap">
                            <span className="inline-flex gap-2">
                              <CompareButton id={i.targetId} name={v.name} category={g.category} />
                              <Button variant="outline" size="sm" onClick={() => void remove(i)}>
                                Remove
                              </Button>
                            </span>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </TableBox>
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}
