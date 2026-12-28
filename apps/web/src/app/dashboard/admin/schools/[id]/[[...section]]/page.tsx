import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SchoolSection } from '@/components/admin/school-section';
import { isSchoolSection } from '@/components/admin/school-sections-list';

export const metadata: Metadata = { title: 'Edit school' };

export default async function Page({ params }: { params: Promise<{ id: string; section?: string[] }> }) {
  const { id, section = [] } = await params;
  const [name = '', item] = section;
  if (!isSchoolSection(name) || section.length > 2 || (item && name !== 'enquiries')) notFound();
  return <SchoolSection id={id} name={name} item={item} />;
}
