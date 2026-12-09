import type { Metadata } from 'next';
import { SchoolPersonnel } from '@/components/portal/school-sections';

export const metadata: Metadata = { title: 'School personnel' };

export default function Page() {
  return <SchoolPersonnel />;
}
