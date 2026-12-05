import type { Metadata } from 'next';
import { ProgrammesManager } from '@/components/portal/programmes';

export const metadata: Metadata = { title: 'Programmes' };

export default function Page() {
  return <ProgrammesManager />;
}
