import type { Metadata } from 'next';
import { AdminSchools } from '@/components/admin/school-list';

export const metadata: Metadata = { title: 'Schools' };

export default function Page() {
  return <AdminSchools />;
}
