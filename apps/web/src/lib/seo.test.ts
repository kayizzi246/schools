import { describe, expect, it } from 'vitest';
import { hasFilters, shareCard } from './seo';

describe('seo', () => {
  it('counts search filters but not the codes Facebook and campaigns add to links', () => {
    expect(hasFilters({})).toBe(false);
    expect(hasFilters({ fbclid: 'x', utm_source: 'whatsapp' })).toBe(false);
    expect(hasFilters({ level: '' })).toBe(false);
    expect(hasFilters({ level: 'PRIMARY', utm_source: 'whatsapp' })).toBe(true);
  });

  it('shares the listing photo, or the site picture when there is none', () => {
    expect(shareCard('A', 'b', '/p.webp')).toMatchObject({ title: 'A', images: [{ url: '/p.webp' }] });
    expect(shareCard('A', 'b', null)).toMatchObject({ images: [{ url: '/images/share.jpg' }] });
  });
});
