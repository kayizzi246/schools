'use client';

import { SchoolAdmissions } from '@/components/portal/admissions';
import { AnalyticsPage } from '@/components/portal/analytics';
import { SchoolApplications } from '@/components/portal/applications';
import { PortalBursaries } from '@/components/portal/bursaries';
import { SchoolFees } from '@/components/portal/fees';
import { PortalInbox } from '@/components/portal/inbox';
import { PortalOverview } from '@/components/portal/overview';
import { PortalProfile } from '@/components/portal/pages';
import { PortalPhotos } from '@/components/portal/photos';
import { PlansPage } from '@/components/portal/plans';
import { SchoolActivities, SchoolPersonnel, SchoolResults } from '@/components/portal/school-sections';
import { StaffPage } from '@/components/portal/staff';
import { EnquiryThread } from '@/components/dashboard/enquiry-thread';
import { ADMIN_SCHOOLS } from '@/lib/acting';
import { OwnerForm } from './queue';
import type { SchoolSectionKey } from './school-sections-list';

/** One page of the school's dashboard, for the super admin. The same parts, so both always have the same fields. */
export function SchoolSection({ id, name, item }: { id: string; name: SchoolSectionKey; item?: string }) {
  switch (name) {
    case '':
      return <PortalOverview kind="school" />;
    case 'profile':
      return <PortalProfile kind="school" />;
    case 'photos':
      return <PortalPhotos kind="school" />;
    case 'fees':
      return <SchoolFees />;
    case 'admissions':
      return <SchoolAdmissions />;
    case 'results':
      return <SchoolResults />;
    case 'activities':
      return <SchoolActivities />;
    case 'personnel':
      return <SchoolPersonnel />;
    case 'bursaries':
      return <PortalBursaries kind="school" />;
    case 'enquiries':
      return item ? (
        <EnquiryThread id={item} back={`${ADMIN_SCHOOLS}/${id}/enquiries`} />
      ) : (
        <PortalInbox kind="school" />
      );
    case 'applications':
      return <SchoolApplications />;
    case 'staff':
      return (
        <div className="space-y-4">
          <StaffPage kind="school" />
          <OwnerForm kind="school" id={id} />
        </div>
      );
    case 'plans':
      return <PlansPage kind="school" />;
    case 'analytics':
      return <AnalyticsPage kind="school" />;
  }
}
