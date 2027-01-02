import sitemap from '../sitemap';

export const dynamic = 'force-dynamic';

/** Every public page, one address a line (owner, 2027-01-02): the same list as sitemap.xml. */
export async function GET() {
  const pages = await sitemap();
  return new Response(`${pages.map((p) => p.url).join('\n')}\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
