import type { Metadata } from 'next';
import { AdminAddSchool } from '@/components/admin/schools';

export const metadata: Metadata = { title: 'Add a school' };

export default function Page() {
  return <AdminAddSchool />;
}
