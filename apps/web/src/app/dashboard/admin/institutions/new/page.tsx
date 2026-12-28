import type { Metadata } from 'next';
import { AdminAddInstitution } from '@/components/admin/schools';

export const metadata: Metadata = { title: 'Add an institution' };

export default function Page() {
  return <AdminAddInstitution />;
}
