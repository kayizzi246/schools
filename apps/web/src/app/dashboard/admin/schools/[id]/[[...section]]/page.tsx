import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListingSection } from '@/components/admin/school-section';
import { isSection } from '@/components/admin/school-sections-list';

export const metadata: Metadata = { title: 'Edit school' };

export default async function Page({ params }: { params: Promise<{ id: string; section?: string[] }> }) {
  const { id, section = [] } = await params;
  const [name = '', item] = section;
  if (!isSection('school', name) || section.length > 2) notFound();
  if (item && name !== 'enquiries') notFound();
  return <ListingSection kind="school" id={id} name={name} item={item} />;
}
