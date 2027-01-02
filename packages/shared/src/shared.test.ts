import { describe, expect, it } from 'vitest';
import {
  cleanReview,
  AREAS,
  DISTRICTS,
  areasNear,
  findAreas,
  freeFeaturesAfter,
  isArtsCombination,
  schoolPlan,
  shownSchoolPlan,
  normalizeUgPhone,
  maskPhone,
  phoneHint,
  phoneHints,
  fillSms,
  plainSms,
  smsParts,
  smsTemplates,
  niceName,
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
  instituteOptions,
  STUDY_PROGRAMMES,
  STUDY_FORMATS,
  COURSE_CLASS_OPTIONS,
  COURSE_CATEGORIES,
  FACULTIES,
  fieldOfCategory,
  durationOf,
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
  it('hints', () => expect(phoneHint('+256772123456')).toBe('07•• ••• 456'));
  it('hints show more only when two numbers end the same', () => {
    expect(phoneHints(['+256772123456', '+256701999456', '+256772000111'])).toEqual([
      '07•• ••3 456',
      '07•• ••9 456',
      '07•• ••• 111',
    ]);
    expect(phoneHints(['+256772113456', '+256701993456'])[0]).toBe('07•• •13 456');
  });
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
import {
  COMB_TYPES,
  combTypeOf,
  COUNTRIES,
  CURRICULUM_CHOICES,
  FAITH_OPTIONS,
  OWNERSHIP_OPTIONS,
  RELIGIONS,
  SCHOOL_CATEGORIES,
  SCHOOL_OWNERSHIPS,
  SCHOOL_TYPES,
  VOCATIONAL_STATUSES,
  categoryLabel,
  categoryOf,
  categoryParts,
  curriculaOf,
  curriculumChoice,
  label,
  levelsOfType,
  typeOfLevels,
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
    const r = profileStrength({ photos: 0, hasCover: false }, 'school');
    expect(r.score).toBe(0);
    expect(r.tips.slice(0, 2)).toEqual(['Add your logo', 'Add at least 3 photos']);
    // No licence (owner, 2027-01-02), and the first photo is the cover by itself.
    expect(r.tips.join()).not.toMatch(/licence|cover/);
    expect(profileStrength({ photos: 1, hasCover: false }, 'school').tips).toContain('Choose a cover photo');
    const two = { photos: 2, hasCover: true };
    expect(profileStrength({ ...two, photoLimit: 2 }, 'school').tips.join()).not.toContain('photos');
    expect(profileStrength(two, 'school').tips.join()).toContain('Add at least 3 photos');
    const full = profileStrength(
      {
        address: 'Kira Road',
        religion: 'SDA',
        ownership: 'PRIVATE',
        phone: '1',
        email: 'a',
        website: 'w',
        lat: 0.3,
        photos: 6,
        hasCover: true,
        fees: 4,
        admissions: 1,
        logoKey: 'logo.webp',
      },
      'school',
    );
    expect(full).toMatchObject({ score: 100, tips: [] });
  });
  it('lists every field, and the extra ones never lower the strength', () => {
    const key = (k: string, x: object, kind: 'school' | 'institution' = 'school') =>
      profileStrength({ photos: 0, hasCover: false, ...x }, kind).fields.find((f) => f.key === k);
    const keys = profileStrength({ photos: 0, hasCover: false }, 'school').fields.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(expect.arrayContaining(['logo', 'fees', 'facilities', 'results', 'video', 'name']));
    expect(key('facilities', { otherFacilities: ['Chess room'] })).toEqual({
      key: 'facilities',
      done: true,
      main: false,
    });
    expect(key('facilities', { facilities: 0, otherFacilities: [] })?.done).toBe(false);
    expect(key('campuses', { campuses: 2 }, 'institution')?.done).toBe(true);
    expect(profileStrength({ photos: 0, hasCover: false, unebRanking: 'x' }, 'school').score).toBe(0);
  });
});

describe('what the super admin adds to a school is free', () => {
  it('opens only what was filled in, and photos up to the Premium number', () => {
    const p = shownSchoolPlan('FREE', ['video', 'photos', 'nonsense']);
    expect(p).toMatchObject({ video: true, photos: 20, flier: false, subjects: false });
    expect(p).not.toHaveProperty('nonsense');
    expect(shownSchoolPlan('STANDARD', [])).toEqual(schoolPlan('STANDARD'));
  });
  it('keeps what a paid plan has with the plan, and forgets what was taken away', () => {
    expect(freeFeaturesAfter('FREE', ['map'], { subjects: true, map: false, chat: false })).toEqual([
      'subjects',
    ]);
    expect(freeFeaturesAfter('STANDARD', [], { subjects: true, video: true })).toEqual(['video']);
    expect(freeFeaturesAfter('FREE', ['video'], { video: true })).toEqual(['video']);
  });
});

describe('A-Level combinations', () => {
  it('are sorted into Arts and Sciences by their letters', () => {
    for (const c of ['PCM', 'PCB', 'PEM', 'BCM', 'BAG', 'PCM/ICT', 'Physics, Maths'])
      expect(isArtsCombination(c), c).toBe(false);
    for (const c of ['HEG', 'DAG', 'HED', 'LEG', 'MEG', 'heg ict', 'History, Art'])
      expect(isArtsCombination(c), c).toBe(true);
  });
});

describe('A-Level combination type', () => {
  it('follows the combinations; the choice counts only while there are none', () => {
    expect(combTypeOf(3, 4, 'ARTS_ONLY')).toBe('ARTS_SCIENCES');
    expect(combTypeOf(1, 0, 'ARTS_ONLY')).toBe('SCIENCES_ONLY');
    expect(combTypeOf(0, 2, null)).toBe('ARTS_ONLY');
    expect(combTypeOf(0, 0, 'NOT_APPLICABLE')).toBe('NOT_APPLICABLE');
  });
});

describe('school form (the lists of the Access form)', () => {
  const base = { name: 'Test School', districtSlug: 'kampala' };
  it('needs a type and a category; older requests may give levels and boarding instead', () => {
    const paths = (x: object) =>
      schoolProfileSchema.safeParse(x).error?.issues.map((i) => i.path.join('.')) ?? [];
    expect(paths(base)).toEqual(['type', 'category']);
    expect(paths({ ...base, type: 'PRIMARY_SCHOOL', category: 'MIXED_DAY' })).toEqual([]);
    expect(paths({ ...base, levels: ['PRIMARY'], boardingType: 'DAY' })).toEqual([]);
    expect(paths({ ...base, type: 'Primary School', category: 'MIXED_DAY' })).toContain('type');
  });
  it('leaves out what the form no longer asks, so it stays as saved', () => {
    const r = schoolProfileSchema.parse({ ...base, type: 'PRIMARY_SCHOOL', category: 'MIXED_DAY' });
    for (const k of [
      'description',
      'foundedYear',
      'studentsCount',
      'registrationNo',
      'facilities',
      'otherFacilities',
    ])
      expect(r).not.toHaveProperty(k);
    expect(r).toMatchObject({ country: 'UGANDA', bursarPhone: null });
  });
  it('takes phones of the four countries', () => {
    const phone = (bursarPhone: string) =>
      schoolProfileSchema.safeParse({ ...base, type: 'PRIMARY_SCHOOL', category: 'MIXED_DAY', bursarPhone })
        .data?.bursarPhone;
    expect(phone('772 869343')).toBe('+256772869343');
    expect(phone('+254 712 345678')).toBe('+254712345678');
    expect(phone('12345')).toBeUndefined();
  });
  it('every type gives levels, and levels give the type back', () => {
    for (const t of SCHOOL_TYPES)
      expect(levelsOfType(t, { levels: ['PRIMARY'] }).length, t).toBeGreaterThan(0);
    expect(levelsOfType('SECONDARY_SCHOOL')).toEqual(['O_LEVEL']);
    expect(levelsOfType('SECONDARY_SCHOOL', { combinations: ['PCM'] })).toEqual(['O_LEVEL', 'A_LEVEL']);
    expect(levelsOfType('PRIMARY_SCHOOL', { combinations: ['PCM'] })).toEqual(['PRIMARY']);
    for (const t of ['NURSERY_SCHOOL', 'NURSERY_PRIMARY', 'PRIMARY_SCHOOL', 'SECONDARY_O_A_LEVEL'] as const)
      expect(typeOfLevels(levelsOfType(t))).toBe(t);
    expect(typeOfLevels(['PRIMARY', 'O_LEVEL'])).toBeNull();
  });
  it('category and curriculum go there and back', () => {
    for (const c of SCHOOL_CATEGORIES) {
      const p = categoryParts(c);
      expect(categoryOf(p.gender, p.boardingType)).toBe(c);
    }
    for (const c of CURRICULUM_CHOICES) expect(curriculumChoice(curriculaOf(c))).toBe(c);
    expect(categoryOf('MIXED', 'BOARDING')).toBeNull();
    expect(categoryLabel('MIXED', 'BOARDING')).toBe('Mixed Boarding');
    expect(curriculumChoice(['IB'])).toBeNull();
  });
  it('every option has its own words', () => {
    for (const v of [...SCHOOL_TYPES, ...COUNTRIES, ...COMB_TYPES, ...VOCATIONAL_STATUSES])
      expect(label(v)).not.toBe(v);
    expect(FAITH_OPTIONS.map((o) => o.value).sort()).toEqual([...RELIGIONS].sort());
    expect(OWNERSHIP_OPTIONS.map((o) => o.value).sort()).toEqual([...SCHOOL_OWNERSHIPS].sort());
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
    expect(schoolPlanFeatureList('FREE')).toEqual(['Contact info', 'Fees structure', 'Up to 2 photos']);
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

describe("institute lists (the owner's Access file)", () => {
  it('has every entry of each drop-down', () => {
    const n = (l: Parameters<typeof instituteOptions>[0]) => instituteOptions(l).length;
    expect([n('type'), n('category'), n('course'), n('award'), n('duration')]).toEqual([28, 3, 16, 6, 13]);
    expect([STUDY_PROGRAMMES.length, STUDY_FORMATS.length, COURSE_CLASS_OPTIONS.length]).toEqual([6, 3, 4]);
  });
  it('every course category has a field of study the search knows', () => {
    const fields = FACULTIES.map((f) => f.slug) as string[];
    for (const c of COURSE_CATEGORIES) expect(fields).toContain(fieldOfCategory(c));
  });
  it('reads a length from months, never as weeks', () => {
    expect(durationOf(36)).toBe('YEARS_3');
    expect(durationOf(1)).toBeNull();
    expect(durationOf(18)).toBeNull();
  });
});

describe('news by SMS', () => {
  it('counts the paid parts', () => {
    expect(smsParts('a'.repeat(160)).parts).toBe(1);
    expect(smsParts('a'.repeat(161)).parts).toBe(2);
    expect(smsParts('a'.repeat(306)).parts).toBe(2);
    expect(smsParts('Hello 🎉').special).toBe(true);
    expect(smsParts(`${'a'.repeat(70)}🎉`).parts).toBe(2);
    expect(smsParts(plainSms('“Parents’ day” – come…')).special).toBe(false);
  });
  it('every ready message fits in one SMS, with the stop link and a usual name', () => {
    const link = 'schoolsportalug.com/join';
    for (const t of smsTemplates(link, { standard: '50,000', premium: '100,000' })) {
      const text = `${fillSms(t.text, { school: 'Hilltop Primary School', district: 'Wakiso' })}\nStop: schoolsportalug.com/s/AbC4xYz`;
      expect(smsParts(text), t.key).toMatchObject({ parts: 1, special: false });
    }
  });
});

describe('niceName', () => {
  it.each([
    ['SANDMART SECONDARY SCHOOL', 'Sandmart Secondary School'],
    ['sandmart secondary school', 'Sandmart Secondary School'],
    ["ST. JOSEPH'S S.S NAGGALAMA", "St. Joseph's S.S Naggalama"],
    ['KIBULI SS', 'Kibuli SS'],
    ['OUR LADY OF AFRICA SDA PRIMARY SCHOOL', 'Our Lady of Africa SDA Primary School'],
    ['UMEA (KAWEMPE) DAY-CARE', 'UMEA (Kawempe) Day-Care'],
    ['Gayaza High School', 'Gayaza High School'],
    ['iLearn Academy', 'iLearn Academy'],
    ['MUBS', 'MUBS'],
  ])('%s', (typed, shown) => expect(niceName(typed)).toBe(shown));
});

describe('areas', () => {
  const names = (t: string) => findAreas(t).map((a) => a.name);
  it('every area is in a real district and stands once', () => {
    for (const a of AREAS)
      expect(
        DISTRICTS.some((d) => d.slug === a.district),
        a.name,
      ).toBe(true);
    expect(new Set(AREAS.map((a) => a.name)).size).toBe(AREAS.length);
  });
  it('found from two letters, in any spelling', () => {
    expect(names('nt')).toEqual(['Ntinda']);
    expect(names('kisa')).toEqual(['Kisaasi']);
    expect(names('Lubaga')).toEqual(['Rubaga']);
    expect(names('natete')).toEqual(['Nateete']);
    expect(names('ntida')).toEqual(['Ntinda']);
    expect(names('ntinda kampala')).toEqual(['Ntinda']);
    expect(names('old kampala')).toEqual(['Old Kampala']);
    expect(names('x')).toEqual([]);
    expect(names('gulu')).toEqual([]);
  });
  it('a district gives its areas', () => {
    expect(names('kampala').length).toBeGreaterThan(50);
    expect(names('kampa')).toEqual(names('kampala'));
    expect(names('kampala')).not.toContain('Entebbe');
  });
  it('the areas close by, nearest first', () => {
    const ntinda = findAreas('ntinda')[0]!;
    const near = areasNear(ntinda).map((a) => a.name);
    expect(near).not.toContain('Ntinda');
    expect(near.slice(0, 5)).toContain('Bukoto');
  });
});

describe('cleanReview', () => {
  it.each([
    ['The head is an IDIOT and stupid.', 'The head is an *** and ***.'],
    ['What a sh1t school, f*ck it, FUCKING bad', 'What a *** school, *** it, *** bad'],
    ['I will kill you', 'I will *** you'],
    ['Omusiru oyo', '*** oyo'],
    ['Call 0772 123 456 or www.spam.com or me@spam.com', 'Call *** or *** or ***'],
  ])('takes out: %s', (typed, shown) => expect(cleanReview(typed)).toBe(shown));
  it('leaves normal words, names and numbers alone', () => {
    for (const t of [
      'Good skills in class, my son passed with 4 in 2025. Fees 1,200,000.',
      'Teachers beat children here',
      'Mrs. Dickens assists the children in Scunthorpe',
      'Kabasa, Nabbanja and Kiruddu are close by',
    ])
      expect(cleanReview(t)).toBe(t);
  });
  it('nothing left: only the stars are shown', () => {
    expect(cleanReview('stupid idiot!')).toBeNull();
    expect(cleanReview('')).toBeNull();
    expect(cleanReview(undefined)).toBeNull();
  });
});
