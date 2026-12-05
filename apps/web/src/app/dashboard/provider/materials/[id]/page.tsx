'use client';

import { useParams } from 'next/navigation';
import { EditMaterialPage } from '@/components/provider/material-editor';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <EditMaterialPage id={id} />;
}
