import { BRAND } from '@/lib/brand';
import { getDistricts } from '@/lib/search-data';
import { SECTIONS } from '@/lib/search-url';
import { SITE } from '@/lib/seo';
import { siteContent } from '@/lib/site-content';

export const dynamic = 'force-dynamic';

const DISTRICTS_SHOWN = 30;

/**
 * The site in plain text for ChatGPT, Gemini, Claude and others (owner, 2027-01-02; the format of llmstxt.org): what it
 * is, what is free and where things are, so that they can name us when a parent asks them for a school.
 */
export async function GET() {
  const [content, districts] = await Promise.all([siteContent(), getDistricts()]);
  const schools = districts.reduce((n, d) => n + d.schools, 0);
  const link = (name: string, path: string, about: string) => `- [${name}](${SITE}${path}): ${about}`;
  const contact = [
    content.phone && `- Phone: ${content.phone}`,
    content.whatsapp && `- WhatsApp: ${content.whatsapp}`,
    content.email && `- Email: ${content.email}`,
  ].filter(Boolean);
  const text = [
    `# ${BRAND}`,
    '',
    `> A website to find and contact schools, universities and colleges in Uganda, and to get past papers and notes.${
      schools ? ` It lists ${schools.toLocaleString('en-US')} schools in ${districts.length} districts.` : ''
    }`,
    '',
    'Parents search schools by name, place, level, fees, day or boarding, faith and curriculum, compare up to 3, and call the school. Searching schools, their pages and Compare are free. Fees are in Uganda shillings (UGX): per term for schools, per semester for universities and colleges. A green tick means that the page is verified. Paid places are labelled "Featured".',
    '',
    '## Find',
    '',
    link('Schools', '/schools', 'nursery, primary and secondary schools, with filters'),
    link('Schools by district', '/districts', 'every district and its number of schools'),
    link('Universities and colleges', '/institutions', 'courses, tuition and intakes'),
    link('Past papers and notes', '/materials', 'PLE, UCE and UACE papers, notes and videos'),
    link('Bursaries', '/bursaries', 'bursaries and scholarships that are open'),
    ...SECTIONS.map((s) => link(s.title, s.path, s.sub)),
    '',
    ...(districts.length
      ? [
          '## Schools by district',
          '',
          ...districts
            .slice(0, DISTRICTS_SHOWN)
            .map((d) =>
              link(
                `Schools in ${d.name}`,
                `/schools/${d.slug}`,
                `${d.schools.toLocaleString('en-US')} schools`,
              ),
            ),
          '',
        ]
      : []),
    '## For schools',
    '',
    link('Claim or list a school', '/for-schools', 'free; plans and prices'),
    link('How it works', '/how-it-works', 'for parents and for schools'),
    '',
    ...(contact.length ? ['## Contact', '', ...contact, ''] : []),
    '## All pages',
    '',
    link('Every page as text', '/sitemap.txt', 'one address a line'),
    '',
  ].join('\n');
  return new Response(text, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
