import 'server-only';
import { SITE_CONTENT_DEFAULTS, type SiteContent } from '@edu/shared';
import { serverApi } from './server-api';

/** Words and contacts the super admin edits (Dashboard → Website). A save refreshes the pages at once. */
export async function siteContent(): Promise<SiteContent> {
  const saved = await serverApi<SiteContent>('/site-content', { revalidate: 300, tags: ['site'] }).catch(
    () => null,
  );
  return { ...SITE_CONTENT_DEFAULTS, ...saved };
}
