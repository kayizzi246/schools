import { ListingEditor } from '@/components/admin/school-editor';

/** The super admin edits one school with its team's own pages (owner, 2026-12-28). */
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ListingEditor key={id} kind="school" id={id}>
      {children}
    </ListingEditor>
  );
}
