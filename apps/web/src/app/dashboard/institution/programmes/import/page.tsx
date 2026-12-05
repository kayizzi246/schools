import type { Metadata } from 'next';
import { ProgrammeImport } from '@/components/portal/import';

export const metadata: Metadata = { title: 'Import programmes' };

export default function Page() {
  return <ProgrammeImport />;
}
