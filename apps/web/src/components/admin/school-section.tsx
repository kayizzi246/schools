'use client';

import { EnquiryThread } from '@/components/dashboard/enquiry-thread';
import { AnalyticsPage } from '@/components/portal/analytics';
import { SchoolApplications } from '@/components/portal/applications';
import { ProgrammeImport } from '@/components/portal/import';
import { PortalInbox } from '@/components/portal/inbox';
import { PortalOverview } from '@/components/portal/overview';
import { PlansPage } from '@/components/portal/plans';
import { StaffPage } from '@/components/portal/staff';
import { ADMIN_BASE } from '@/lib/acting';
import { ListingAll } from './listing-all';
import { OwnerForm } from './queue';
import { isInfo, type ListingKind, type SectionKey } from './school-sections-list';

/** One tab of a school or institution for the super admin. The same parts as its own team has, so nothing differs. */
export function ListingSection({
  kind,
  id,
  name,
  item,
}: {
  kind: ListingKind;
  id: string;
  name: SectionKey;
  item?: string;
}) {
  if (name === 'programmes' && item) return <ProgrammeImport />;
  if (isInfo(kind, name)) return <ListingAll kind={kind} focus={name} />;
  switch (name) {
    case '':
      return <PortalOverview kind={kind} />;
    case 'enquiries':
      return item ? (
        <EnquiryThread id={item} back={`${ADMIN_BASE[kind]}/${id}/enquiries`} />
      ) : (
        <PortalInbox kind={kind} />
      );
    case 'applications':
      return <SchoolApplications />;
    case 'staff':
      return (
        <div className="space-y-4">
          <StaffPage kind={kind} />
          <OwnerForm kind={kind} id={id} />
        </div>
      );
    case 'plans':
      return <PlansPage kind={kind} />;
    case 'analytics':
      return <AnalyticsPage kind={kind} />;
    default:
      return null;
  }
}
