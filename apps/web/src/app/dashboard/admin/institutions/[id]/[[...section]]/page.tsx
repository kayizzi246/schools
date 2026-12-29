import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListingSection } from '@/components/admin/school-section';
import { isSection } from '@/components/admin/school-sections-list';

export const metadata: Metadata = { title: 'Edit institution' };

export default async function Page({ params }: { params: Promise<{ id: string; section?: string[] }> }) {
  const { id, section = [] } = await params;
  const [name = '', item] = section;
  if (!isSection('institution', name) || section.length > 2) notFound();
  if (item && name !== 'enquiries' && !(name === 'programmes' && item === 'import')) notFound();
  return <ListingSection kind="institution" id={id} name={name} item={item} />;
}
