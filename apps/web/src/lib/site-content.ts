import 'server-only';
import { SITE_CONTENT_DEFAULTS, type SiteContent } from '@edu/shared';
import { realEmail } from './contact';
import { serverApi } from './server-api';

/** Words and contacts the super admin edits (Dashboard → Website). A save refreshes the pages at once. */
export async function siteContent(): Promise<SiteContent> {
  const saved = await serverApi<SiteContent>('/site-content', { revalidate: 300, tags: ['site'] }).catch(
    () => null,
  );
  const content = { ...SITE_CONTENT_DEFAULTS, ...saved };
  return { ...content, email: realEmail(content.email) };
}
