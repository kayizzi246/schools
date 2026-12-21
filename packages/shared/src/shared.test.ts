import { describe, expect, it } from 'vitest';
import {
  normalizeUgPhone,
  maskPhone,
  mobileNetwork,
  splitEarning,
  searchParamsSchema,
  DISTRICTS,
  personnelSchema,
  activitiesSchema,
  resultsSchema,
  bursarySchema,
  SITE_CONTENT_DEFAULTS,
  siteContentSchema,
} from './index';

describe('normalizeUgPhone', () => {
  it.each([
    ['0772123456', '+256772123456'],
    ['+256 772 123 456', '+256772123456'],
    ['256701234567', '+256701234567'],
    ['772-123-456', '+256772123456'],
  ])('%s → %s', (input, out) => expect(normalizeUgPhone(input)).toBe(out));
  it.each(['12345', '0872123456', '+254712345678', 'abc'])('rejects %s', (v) =>
    expect(normalizeUgPhone(v)).toBeNull(),
  );
  it('masks', () => expect(maskPhone('+256772123456')).toBe('+256 772 ••• 456'));
});

describe('mobileNetwork', () => {
  it.each([
    ['0761234567', 'MTN'],
    ['0772123456', 'MTN'],
    ['+256 782 123 456', 'MTN'],
    ['0791234567', 'MTN'],
    ['0701234567', 'AIRTEL'],
    ['0741234567', 'AIRTEL'],
    ['256752123456', 'AIRTEL'],
  ])('%s → %s', (input, out) => expect(mobileNetwork(input)).toBe(out));
  it.each(['0712123456', '0414123456', '0772', ''])('no hint for "%s"', (v) =>
    expect(mobileNetwork(v)).toBeNull(),
  );
});

describe('splitEarning', () => {
  it('provider bears fee', () =>
    expect(splitEarning(10_000, 20, 3.5, 'PROVIDER')).toEqual({
      gross: 10000,
      commission: 2000,
      fee: 350,
      net: 7650,
    }));
  it('platform bears fee', () => expect(splitEarning(10_000, 20, 3.5, 'PLATFORM').net).toBe(8000));
  it('integers only', () => expect(Number.isInteger(splitEarning(3333, 17, 3.5, 'PROVIDER').net)).toBe(true));
});

describe('searchParamsSchema', () => {
  it('defaults and drops invalid values', () => {
    const p = searchParamsSchema.parse({ feesMax: 'abc', level: 'PRIMARY,BAD', sort: 'nope', page: '-3' });
    expect(p.category).toBe('schools');
    expect(p.feesMax).toBeUndefined();
    expect(p.level).toEqual(['PRIMARY']);
    expect(p.sort).toBe('relevance');
    expect(p.page).toBe(1);
  });
  it('accepts repeated keys', () =>
    expect(searchParamsSchema.parse({ curriculum: ['UNEB', 'CAMBRIDGE'] }).curriculum).toEqual([
      'UNEB',
      'CAMBRIDGE',
    ]));
});

it('has districts with unique slugs', () => {
  expect(DISTRICTS.length).toBeGreaterThan(130);
  expect(new Set(DISTRICTS.map((d) => d.slug)).size).toBe(DISTRICTS.length);
});

import {
  SCHOOL_PLAN_FEATURES,
  planFor,
  schoolApplicationSchema,
  schoolPlanFeatureList,
  videoEmbedUrl,
  videoUrlSchema,
} from './index';
import { feesSchema, materialSchema, parseCsv, profileStrength, schoolProfileSchema } from './manage';

describe('manage schemas', () => {
  it('parses CSV with quotes and semicolons', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\n\n1;2')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['1', '2'],
    ]);
  });
  it('rejects decimals in money', () => {
    expect(
      feesSchema.safeParse({
        year: 2027,
        fees: [{ classLabel: 'P1', boardingType: 'DAY', tuitionUGX: 100.5 }],
      }).success,
    ).toBe(false);
    expect(
      feesSchema.safeParse({
        year: 2027,
        fees: [{ classLabel: 'P1', boardingType: 'DAY', tuitionUGX: '450000', requirementsUGX: '' }],
      }).success,
    ).toBe(true);
  });
  it('normalises phone and website, keeps lat/lng inside Uganda', () => {
    const base = {
      name: 'Test School',
      districtSlug: 'kampala',
      levels: ['PRIMARY'],
      boardingType: 'DAY',
      gender: 'MIXED',
      curricula: ['UNEB'],
    };
    const ok = schoolProfileSchema.parse({
      ...base,
      phone: '0772 123456',
      website: 'example.ug',
      lat: '0.3',
      lng: '32.5',
    });
    expect(ok.phone).toBe('+256772123456');
    expect(ok.website).toBe('https://example.ug');
    expect(schoolProfileSchema.safeParse({ ...base, lat: 51.5, lng: 0 }).success).toBe(false);
  });
  it('paid materials cost at least UGX 500', () => {
    const m = {
      title: 'S4 Chemistry notes',
      type: 'NOTES',
      level: 'O_LEVEL',
      subjectSlug: 'chemistry',
      curriculum: 'UNEB',
      description: 'All topics for the S4 syllabus with worked examples.',
    };
    expect(materialSchema.safeParse({ ...m, priceUGX: 100 }).success).toBe(false);
    expect(materialSchema.safeParse({ ...m, priceUGX: 0 }).success).toBe(true);
  });
  it('profile strength gives tips for what is missing', () => {
    const r = profileStrength({ photos: 0, hasCover: false, documents: 0 }, 'school');
    expect(r.score).toBe(0);
    expect(r.tips).toContain('Add at least 3 photos');
    const full = profileStrength(
      {
        description: 'x'.repeat(200),
        phone: '1',
        email: 'a',
        website: 'w',
        lat: 0.3,
        photos: 6,
        hasCover: true,
        fees: 4,
        admissions: 1,
        facilities: 5,
        documents: 1,
        foundedYear: 1990,
      },
      'school',
    );
    expect(full).toEqual({ score: 100, tips: [] });
  });
});

describe('safeNextPath and homeFor', () => {
  it('only allows same-site paths', async () => {
    const { safeNextPath } = await import('./constants');
    expect(safeNextPath('/dashboard')).toBe('/dashboard');
    expect(safeNextPath('//evil.com')).toBeNull();
    expect(safeNextPath('/\\evil.com')).toBeNull();
    expect(safeNextPath('https://evil.com')).toBeNull();
    expect(safeNextPath(null)).toBeNull();
  });
  it('sends each role to its dashboard', async () => {
    const { homeFor } = await import('./constants');
    expect(homeFor('LEARNER')).toBe('/'); // learners have no dashboard (DECISIONS 2026-12: passes)
    expect(homeFor('SCHOOL_STAFF')).toBe('/dashboard/school');
    expect(homeFor('SUPER_ADMIN')).toBe('/dashboard/admin');
  });
});

describe('school page sections', () => {
  it('personnel needs name and title', () => {
    expect(
      personnelSchema.safeParse({ items: [{ name: 'A. Okello', title: 'Head teacher', caption: '' }] })
        .success,
    ).toBe(true);
    expect(
      personnelSchema.safeParse({ items: [{ name: '', title: 'Head teacher', caption: '' }] }).success,
    ).toBe(false);
  });
  it('activity fee 0 or empty means free', () => {
    const r = activitiesSchema.parse({
      items: [
        { kind: 'ACTIVITY', name: 'Music', feeUGX: 0 },
        { kind: 'ACTIVITY', name: 'Swimming', feeUGX: 50000 },
        { kind: 'GAME', name: 'Football', feeUGX: '' },
      ],
    });
    expect(r.items.map((i) => i.feeUGX)).toEqual([null, 50000, null]);
  });
  it('results: first grades not more than candidates, each exam/year once', () => {
    const row = { exam: 'UCE', year: 2025, candidates: 100, firstGrades: 40 };
    expect(resultsSchema.safeParse({ items: [row] }).success).toBe(true);
    expect(resultsSchema.safeParse({ items: [{ ...row, firstGrades: 120 }] }).success).toBe(false);
    expect(resultsSchema.safeParse({ items: [row, { ...row, firstGrades: 30 }] }).success).toBe(false);
    expect(resultsSchema.safeParse({ items: [row, { ...row, year: 2024 }] }).success).toBe(true);
  });
});

describe('bursarySchema', () => {
  const base = {
    title: 'Needy pupils bursary',
    levels: ['PRIMARY'],
    cover: 'PARTIAL',
    percentOff: 50,
    amountUGX: '',
    places: 5,
    deadline: '2027-01-31',
    eligibility: 'Pupils from families who cannot pay full fees, P4 to P7.',
    howToApply: 'Write a letter to the head teacher.',
  };
  it('accepts a partial bursary with a percentage', () => {
    const r = bursarySchema.parse(base);
    expect(r.percentOff).toBe(50);
    expect(r.amountUGX).toBeNull();
  });
  it('a partial bursary needs a % or an amount', () => {
    expect(bursarySchema.safeParse({ ...base, percentOff: '' }).success).toBe(false);
  });
  it('a full bursary drops % and amount', () => {
    const r = bursarySchema.parse({ ...base, cover: 'FULL', amountUGX: 900000 });
    expect([r.percentOff, r.amountUGX]).toEqual([null, null]);
  });
  it('empty deadline means open all year; at least one level', () => {
    expect(bursarySchema.parse({ ...base, deadline: '' }).deadline).toBeNull();
    expect(bursarySchema.safeParse({ ...base, levels: [] }).success).toBe(false);
  });
});

describe('school plans (owner subscription model, 2026-12-14)', () => {
  it('photo limits and paid features', () => {
    expect([
      SCHOOL_PLAN_FEATURES.FREE.photos,
      SCHOOL_PLAN_FEATURES.STANDARD.photos,
      SCHOOL_PLAN_FEATURES.FEATURED.photos,
    ]).toEqual([2, 5, 20]);
    expect(planFor('results')).toBe('STANDARD');
    expect(planFor('applications')).toBe('STANDARD');
    expect(planFor('video')).toBe('FEATURED');
    expect(planFor('map')).toBe('FEATURED');
    expect(planFor('fees')).toBe('FREE');
    expect(schoolPlanFeatureList('FREE')).toEqual([
      'Contact info',
      'Fees structure',
      'School facilities',
      'Up to 2 photos',
    ]);
  });
  it('video links: YouTube, Vimeo and Facebook embed; anything else is refused', () => {
    expect(videoEmbedUrl('https://www.youtube.com/watch?v=abcdefghijk&t=3')).toBe(
      'https://www.youtube-nocookie.com/embed/abcdefghijk',
    );
    expect(videoEmbedUrl('https://youtu.be/abcdefghijk')).toBe(
      'https://www.youtube-nocookie.com/embed/abcdefghijk',
    );
    expect(videoEmbedUrl('https://www.youtube.com/shorts/abcdefghijk')).toContain('/embed/abcdefghijk');
    expect(videoEmbedUrl('https://vimeo.com/123456')).toBe('https://player.vimeo.com/video/123456');
    expect(videoEmbedUrl('https://www.facebook.com/school/videos/123')).toContain(
      'facebook.com/plugins/video.php',
    );
    expect(videoEmbedUrl('http://youtu.be/abcdefghijk')).toBeNull();
    expect(videoEmbedUrl('https://evil.example/watch?v=abcdefghijk')).toBeNull();
    expect(videoEmbedUrl('https://youtube.com.evil.example/watch?v=abcdefghijk')).toBeNull();
    expect(videoUrlSchema.safeParse({ url: null }).success).toBe(true);
    expect(videoUrlSchema.safeParse({ url: 'https://example.com/a.mp4' }).success).toBe(false);
  });
  it('website content: the defaults are valid; numbers are tidied; only real social links', () => {
    const d = SITE_CONTENT_DEFAULTS;
    expect(siteContentSchema.parse(d)).toEqual(d);
    expect(siteContentSchema.parse({ ...d, phone: '0772 123456' }).phone).toBe('+256772123456');
    const ok = (patch: object) => siteContentSchema.safeParse({ ...d, ...patch }).success;
    expect(ok({ facebook: 'https://www.facebook.com/schoolsportal' })).toBe(true);
    expect(ok({ facebook: 'javascript:alert(1)' })).toBe(false);
    expect(ok({ facebook: 'https://facebook.com.evil.example/x' })).toBe(false);
    expect(ok({ email: 'nope' })).toBe(false);
    expect(ok({ heroHighlight: ' ' })).toBe(false);
  });
  it('application form', () => {
    const base = { schoolId: 's1', childName: 'Amina Nakato', classLabel: 'P1', parentName: 'Grace' };
    expect(schoolApplicationSchema.parse({ ...base, childDob: '' }).childDob).toBeNull();
    expect(schoolApplicationSchema.safeParse({ ...base, childDob: '2999-01-01' }).success).toBe(false);
    expect(schoolApplicationSchema.safeParse({ ...base, childName: 'A' }).success).toBe(false);
  });
});
