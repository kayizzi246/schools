import { describe, expect, it } from 'vitest';
import { hasFilters, howMany, nameAndPlace, schoolDescription, sentence, shareCard } from './seo';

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

  it('counts in words; no number when we could not count', () => {
    expect(howMany(1135, 'primary school')).toBe('1,135 primary schools');
    expect(howMany(1, 'school')).toBe('1 school');
    expect(sentence(howMany(null, 'school'))).toBe('Schools');
  });

  it('puts the district in the title once', () => {
    expect(nameAndPlace('Hillside School', 'Mubende')).toBe('Hillside School, Mubende');
    expect(nameAndPlace('Mubende Light School', 'Mubende')).toBe('Mubende Light School');
  });

  it('describes a school with what we know and nothing else', () => {
    const s = {
      name: 'Hillside School',
      kind: 'Primary School',
      category: '',
      district: 'Mubende',
      fee: null,
      exam: null,
      reviews: 0,
      rating: 0,
      phone: false,
    };
    expect(schoolDescription(s)).toBe('Hillside School, Mubende: Primary School.');
    expect(
      schoolDescription({
        ...s,
        category: 'Mixed Boarding',
        fee: 'UGX 300,000',
        exam: { code: 'PLE', year: '2025', rank: 3958, of: 15329 },
        reviews: 2,
        rating: 4.5,
        phone: true,
      }),
    ).toBe(
      'Hillside School, Mubende: Mixed Boarding · Primary School. Fees from UGX 300,000 per term. PLE 2025: no. 3,958 of 15,329 schools. Rated 4.5 of 5 by 2 parents. Phone number, admissions and schools close by.',
    );
  });
});
