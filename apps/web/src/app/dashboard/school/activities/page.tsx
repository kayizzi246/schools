import type { Metadata } from 'next';
import { SchoolActivities } from '@/components/portal/school-sections';

export const metadata: Metadata = { title: 'Co-curricular activities' };

export default function Page() {
  return <SchoolActivities />;
}
