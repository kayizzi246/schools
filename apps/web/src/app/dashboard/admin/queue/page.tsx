import type { Metadata } from 'next';
import { AdminQueue } from '@/components/admin/queue';

export const metadata: Metadata = { title: 'Review queue' };

export default function Page() {
  return <AdminQueue />;
}
