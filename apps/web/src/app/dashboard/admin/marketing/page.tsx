import type { Metadata } from 'next';
import { AdminMarketing } from '@/components/admin/marketing';

export const metadata: Metadata = { title: 'Marketing' };

export default function Page() {
  return <AdminMarketing />;
}
