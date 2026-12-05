'use client';

import Link from 'next/link';
import { BookOpen, Download } from 'lucide-react';
import { Empty, Loading, LoadError, PageHeader } from '@/components/dashboard/ui';
import { ReviewForm } from '@/components/listing/review-form';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { api } from '@/lib/api';
import { date, label } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { useState } from 'react';

interface LibItem {
  id: string;
  source: string;
  addedAt: string;
  reviewed: boolean;
  material: {
    id: string;
    slug: string;
    title: string;
    type: string;
    level: string;
    classLabel: string | null;
    subject: string;
    provider: string;
    pages: number | null;
    fileMime: string | null;
    coverUrl: string | null;
    available: boolean;
  };
}

export default function Library() {
  const { data, error, loading, reload } = useApi<LibItem[]>('/library');
  const [reviewing, setReviewing] = useState<string | null>(null);
  const download = async (id: string) => {
    const r = await api<{ url: string }>(`/library/${id}/open?download=1`);
    window.location.href = r.url;
  };
  return (
    <>
      <PageHeader
        title="My Library"
        intro="Everything you bought or saved for free. Open it here any time."
      />
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : data.length === 0 ? (
        <Empty>
          Your library is empty.{' '}
          <Link href="/search?category=materials" className="font-semibold text-navy underline">
            Browse notes and past papers
          </Link>
          .
        </Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((i) => (
            <li key={i.id}>
              <Card className="flex h-full flex-col overflow-hidden">
                <div className="h-36">
                  <ImageOrPlaceholder src={i.material.coverUrl} alt={i.material.title} />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="blue">{label(i.material.type)}</Badge>
                    <Badge>{i.source === 'FREE' ? 'Free' : 'Bought'}</Badge>
                  </div>
                  <h2 className="font-bold leading-snug">{i.material.title}</h2>
                  <p className="text-sm text-muted">
                    {label(i.material.level)} {i.material.subject} · {i.material.provider}
                    <br />
                    Added {date(i.addedAt)}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    {i.material.available ? (
                      <>
                        <Link
                          href={`/dashboard/library/${i.material.id}`}
                          className={buttonVariants({ size: 'sm' })}
                        >
                          <BookOpen className="size-4" aria-hidden /> Open
                        </Link>
                        {i.material.fileMime === 'application/pdf' && (
                          <Button variant="outline" size="sm" onClick={() => void download(i.material.id)}>
                            <Download className="size-4" aria-hidden /> Download
                          </Button>
                        )}
                      </>
                    ) : (
                      <span className="text-sm text-muted">File not available yet</span>
                    )}
                    {!i.reviewed && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setReviewing(reviewing === i.material.id ? null : i.material.id)}
                        aria-expanded={reviewing === i.material.id}
                      >
                        Rate it
                      </Button>
                    )}
                  </div>
                  {reviewing === i.material.id && (
                    <ReviewForm targetType="MATERIAL" targetId={i.material.id} />
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
