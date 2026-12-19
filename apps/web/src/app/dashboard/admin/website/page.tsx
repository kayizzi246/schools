import type { Metadata } from 'next';
import { AdminWebsite } from '@/components/admin/website';

export const metadata: Metadata = { title: 'Website' };

export default function Page() {
  return <AdminWebsite />;
}
