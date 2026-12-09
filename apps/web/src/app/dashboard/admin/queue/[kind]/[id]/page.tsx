'use client';

import { useParams } from 'next/navigation';
import { QueueDetail } from '@/components/admin/queue';

const KINDS = ['school', 'institution', 'material', 'review', 'change', 'bursary'] as const;

export default function Page() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const k = KINDS.find((x) => x === kind);
  if (!k) return <p>Unknown item type.</p>;
  return <QueueDetail kind={k} id={id} />;
}
