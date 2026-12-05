import type { Metadata } from 'next';
import { StaffPage } from '@/components/portal/staff';

export const metadata: Metadata = { title: 'Staff' };

export default function Page() {
  return <StaffPage kind={'institution'} />;
}
