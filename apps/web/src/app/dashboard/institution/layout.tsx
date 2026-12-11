import { PortalTabs } from '@/components/portal/section-tabs';

/** Tabs that join related institution pages under one menu item (Details · Photos · …). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PortalTabs kind="institution" />
      {children}
    </>
  );
}
