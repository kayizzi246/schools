import type { Metadata } from 'next';
import { NewMaterialPage } from '@/components/provider/material-editor';

export const metadata: Metadata = { title: 'Upload a material' };

export default function Page() {
  return <NewMaterialPage />;
}
