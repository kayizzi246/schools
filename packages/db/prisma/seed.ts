/**
 * Demo seed: lists, plans, settings, demo users for every role, 30 schools, 8 institutions / 40 programmes,
 * 60 materials, reviews and enquiries. All names are fictional. Safe to re-run (wipes demo content first).
 */
import 'dotenv/config';
import { hash } from '@node-rs/argon2';
import {
  PrismaClient,
  type Prisma,
  type AwardLevel,
  type BoardingType,
  type Curriculum,
  type Gender,
  type Intake,
  type MaterialLevel,
  type MaterialType,
  type Religion,
  type Role,
  type SchoolLevel,
  type SchoolOwnership,
  type StudyMode,
} from '@prisma/client';
import {
  DEFAULT_SETTINGS,
  PLAN_NAMES,
  schoolPlanFeatureList,
  DISTRICTS,
  DISTRICT_CENTRES,
  FACILITIES,
  FACULTIES,
  SUBJECTS,
  slugify,
  typeOfLevels,
} from '@edu/shared';

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'Demo1234';
const YEAR = 2027;

// Deterministic pseudo-random so the seed is the same every time.
let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)]!;
const int = (min: number, max: number) => Math.floor(min + rnd() * (max - min + 1));
const round = (n: number, step: number) => Math.round(n / step) * step;
const some = <T>(arr: readonly T[], min: number, max: number): T[] =>
  [...arr].sort(() => rnd() - 0.5).slice(0, int(min, max));

// ---------- Bursaries directory (made-up offers; one waits in the verification queue) ----------
const BURSARY_TEMPLATES: {
  title: string;
  cover: 'FULL' | 'PARTIAL';
  percentOff?: number;
  amountUGX?: number;
  eligibility: string;
  howToApply: string;
}[] = [
  {
    title: 'Needy pupils bursary',
    cover: 'PARTIAL',
    percentOff: 50,
    eligibility:
      'Learners from families who cannot pay full fees. Good conduct and a recommendation from a local council chairperson or religious leader.',
    howToApply: 'Write a letter to the head teacher with the last report card and the recommendation letter.',
  },
  {
    title: 'Academic excellence scholarship',
    cover: 'FULL',
    eligibility: 'Top performers in the last national exam (aggregate 4 to 8 in PLE, or first grade in UCE).',
    howToApply: 'Bring the result slip to the admissions office. Shortlisted learners sit an interview.',
  },
  {
    title: 'Orphans support bursary',
    cover: 'PARTIAL',
    percentOff: 70,
    eligibility: 'Learners who have lost one or both parents. A guardian must confirm the family situation.',
    howToApply: 'Fill in the bursary form at the school office; attach a death certificate or LC1 letter.',
  },
  {
    title: 'Sports talent bursary',
    cover: 'PARTIAL',
    amountUGX: 600_000,
    eligibility: 'Learners who have represented their district or region in football, netball or athletics.',
    howToApply: 'Send proof of selection (certificate or letter) to the games teacher before the trials day.',
  },
  {
    title: 'Girl child education bursary',
    cover: 'PARTIAL',
    percentOff: 40,
    eligibility: 'Girls joining from rural areas whose families cannot pay full fees.',
    howToApply: 'Apply in person with a parent or guardian; bring the last report card.',
  },
];

async function bursaries(
  schoolRows: { id: string; name: string; slug: string; status: string; levels: SchoolLevel[] }[],
  instRows: { id: string; name: string; slug: string; status: string }[],
) {
  const level = (l: SchoolLevel) =>
    l === 'KINDERGARTEN' ? 'NURSERY' : l === 'PRIMARY' ? 'PRIMARY' : 'SECONDARY';
  const deadline = () => (rnd() < 0.3 ? null : new Date(Date.UTC(YEAR, int(0, 3), int(5, 28))));
  let n = 0;
  const schoolsWith = schoolRows.filter((s) => s.status === 'VERIFIED').filter((_, i) => i % 3 === 0);
  for (const [i, s] of schoolsWith.entries()) {
    const t = BURSARY_TEMPLATES[i % BURSARY_TEMPLATES.length]!;
    await prisma.bursary.create({
      data: {
        slug: slugify(`${t.title} ${s.name}`),
        title: t.title,
        schoolId: s.id,
        levels: [...new Set(s.levels.map(level))],
        cover: t.cover,
        percentOff: t.percentOff ?? null,
        amountUGX: t.amountUGX ?? null,
        places: int(2, 12),
        deadline: deadline(),
        eligibility: t.eligibility,
        howToApply: t.howToApply,
        // The last one waits for a moderator, so the queue has a bursary to try.
        status: i === schoolsWith.length - 1 ? 'PENDING' : 'PUBLISHED',
        publishedAt: i === schoolsWith.length - 1 ? null : new Date(Date.now() - int(2, 60) * 86400000),
      },
    });
    n++;
  }
  for (const [i, inst] of instRows
    .filter((x) => x.status === 'VERIFIED')
    .slice(0, 4)
    .entries()) {
    const full = i % 2 === 0;
    await prisma.bursary.create({
      data: {
        slug: slugify(`${full ? 'Merit scholarship' : 'Fees support bursary'} ${inst.name}`),
        title: full ? 'Merit scholarship' : 'Fees support bursary',
        institutionId: inst.id,
        levels: ['TERTIARY'],
        cover: full ? 'FULL' : 'PARTIAL',
        percentOff: full ? null : 30,
        places: int(5, 25),
        deadline: deadline(),
        eligibility: full
          ? 'Students admitted to a degree programme with at least 18 points at A-Level.'
          : 'Continuing students with good results whose sponsors can no longer pay full tuition.',
        howToApply: full
          ? 'Apply online through the admissions office after receiving your admission letter.'
          : 'Collect the form from the Dean of Students; attach your last results and a letter from your sponsor.',
        status: 'PUBLISHED',
        publishedAt: new Date(Date.now() - int(2, 60) * 86400000),
      },
    });
    n++;
  }
  return n;
}

async function wipe() {
  // Order matters (FKs). Lists (districts, facilities, subjects) are upserted instead.
  await prisma.$transaction([
    prisma.earning.deleteMany(),
    prisma.payout.deleteMany(),
    prisma.libraryItem.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.subscription.deleteMany(),
    prisma.review.deleteMany(),
    prisma.shortlistItem.deleteMany(),
    prisma.compareSet.deleteMany(),
    prisma.enquiryMessage.deleteMany(),
    prisma.enquiry.deleteMany(),
    prisma.material.deleteMany(),
    prisma.providerProfile.deleteMany(),
    prisma.membership.deleteMany(),
    prisma.programme.deleteMany(),
    prisma.faculty.deleteMany(),
    prisma.campus.deleteMany(),
    prisma.photo.deleteMany(),
    prisma.listingDocument.deleteMany(),
    prisma.schoolFee.deleteMany(),
    prisma.schoolAdmissionInfo.deleteMany(),
    prisma.school.deleteMany(),
    prisma.institution.deleteMany(),
    prisma.changeRequest.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.notificationLog.deleteMany(),
    prisma.searchLog.deleteMany(),
    prisma.savedSearch.deleteMany(),
    prisma.dailyStat.deleteMany(),
    prisma.refreshToken.deleteMany(),
    prisma.knownDevice.deleteMany(),
    prisma.otpCode.deleteMany(),
    prisma.user.deleteMany(),
    prisma.plan.deleteMany(),
  ]);
}

async function lists() {
  const regionNames = {
    CENTRAL: 'Central',
    EASTERN: 'Eastern',
    NORTHERN: 'Northern',
    WESTERN: 'Western',
  } as const;
  const regions: Record<string, string> = {};
  for (const [code, name] of Object.entries(regionNames)) {
    const r = await prisma.region.upsert({
      where: { code: code as keyof typeof regionNames },
      update: {},
      create: { code: code as keyof typeof regionNames, name },
    });
    regions[code] = r.id;
  }
  for (const d of DISTRICTS) {
    const c = DISTRICT_CENTRES[d.slug];
    await prisma.district.upsert({
      where: { slug: d.slug },
      update: { lat: c?.[0], lng: c?.[1] },
      create: { name: d.name, slug: d.slug, regionId: regions[d.region]!, lat: c?.[0], lng: c?.[1] },
    });
  }
  for (const f of FACILITIES) {
    await prisma.facility.upsert({ where: { slug: f.slug }, update: { name: f.name }, create: f });
  }
  for (const s of SUBJECTS) {
    await prisma.subject.upsert({
      where: { slug: slugify(s) },
      update: {},
      create: { name: s, slug: slugify(s) },
    });
  }
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }
}

async function plans() {
  await prisma.plan.createMany({
    data: [
      // Owner's subscription model (2026-12-14): Basic / Standard / Premium, per term.
      {
        code: 'FREE',
        name: PLAN_NAMES.FREE,
        priceUGX: 0,
        periodDays: 3650,
        features: schoolPlanFeatureList('FREE'),
      },
      {
        code: 'STANDARD',
        name: PLAN_NAMES.STANDARD,
        priceUGX: 50_000,
        periodDays: 120,
        features: schoolPlanFeatureList('STANDARD'),
      },
      {
        code: 'FEATURED',
        name: PLAN_NAMES.FEATURED,
        priceUGX: 100_000,
        periodDays: 120,
        features: [...schoolPlanFeatureList('FEATURED'), 'Featured placement in matching searches'],
      },
    ],
  });
}

const passwordHash = () => hash(DEMO_PASSWORD);

async function user(phone: string, name: string, role: Role, email?: string) {
  return prisma.user.create({
    data: { phone, name, role, email, passwordHash: await passwordHash(), isPhoneVerified: true },
  });
}

const near = (district: string): [number, number] => {
  const c = DISTRICT_CENTRES[district] ?? [0.3476, 32.5825];
  return [c[0] + (rnd() - 0.5) * 0.12, c[1] + (rnd() - 0.5) * 0.12];
};

const SCHOOL_PLACES: Record<string, string[]> = {
  kampala: [
    'Kololo',
    'Ntinda',
    'Bukoto',
    'Kansanga',
    'Muyenga',
    'Makindye',
    'Naguru',
    'Lubaga',
    'Nakawa',
    'Kawempe',
  ],
  wakiso: [
    'Nsangi',
    'Kira',
    'Namugongo',
    'Gayaza Road',
    'Entebbe Road',
    'Kajjansi',
    'Matugga',
    'Bweyogerere',
  ],
  mukono: ['Seeta', 'Goma', 'Nakisunga', 'Mukono Town', 'Kyampisi'],
  jinja: ['Walukuba', 'Bugembe', 'Mpumudde', 'Masese'],
  mbarara: ['Kakoba', 'Ruti', 'Nyamitanga', 'Kakiika'],
};
const SCHOOL_NAMES = [
  'Lakeview',
  'Hillcrest',
  'Greenfields',
  'Sunrise',
  'Mustard Seed',
  'Victory',
  'Bright Future',
  'St. Agnes',
  'St. Lawrence',
  'Kings Way',
  'Pearl',
  'Crane',
  'Excel',
  'Rainbow',
  'Hope',
  'Galaxy',
  'Cornerstone',
  'Valley View',
  'Heritage',
  'Mount Zion',
  'Riverside',
  'Golden Gate',
  'Unity',
  'Shining Star',
  'Nile View',
  'Emerald',
  'Tower Hill',
  'Faith',
  'Morning Star',
  'Summit',
];

type SchoolKind = { levels: SchoolLevel[]; suffix: string; feeBase: number };
const KINDS: SchoolKind[] = [
  { levels: ['KINDERGARTEN'], suffix: 'Nursery School', feeBase: 450_000 },
  { levels: ['KINDERGARTEN', 'PRIMARY'], suffix: 'Nursery & Primary School', feeBase: 700_000 },
  { levels: ['PRIMARY'], suffix: 'Primary School', feeBase: 650_000 },
  { levels: ['O_LEVEL', 'A_LEVEL'], suffix: 'Secondary School', feeBase: 1_100_000 },
  { levels: ['O_LEVEL'], suffix: 'High School', feeBase: 950_000 },
  { levels: ['O_LEVEL', 'A_LEVEL'], suffix: 'College', feeBase: 1_300_000 },
];
const FEE_BANDS: Record<SchoolLevel, string[]> = {
  KINDERGARTEN: ['Baby Class – Top Class'],
  PRIMARY: ['Primary 1 – Primary 3', 'Primary 4 – Primary 6', 'Primary 7'],
  O_LEVEL: ['Senior 1 – Senior 2', 'Senior 3 – Senior 4'],
  A_LEVEL: ['Senior 5 – Senior 6'],
};
const ADMISSION_CLASSES: Record<SchoolLevel, string> = {
  KINDERGARTEN: 'Baby Class',
  PRIMARY: 'P1',
  O_LEVEL: 'S1',
  A_LEVEL: 'S5',
};

// ---------- School page template sections (personnel, subjects, UNEB results, co-curricular) ----------
// Made-up names and titles; no photos (the page shows a placeholder), never pictures of real people.
const FIRST = [
  'Sarah',
  'John',
  'Grace',
  'Peter',
  'Ruth',
  'Moses',
  'Esther',
  'Joseph',
  'Agnes',
  'David',
  'Florence',
  'Isaac',
];
const LAST = [
  'Nakato',
  'Okello',
  'Atim',
  'Mugisha',
  'Namubiru',
  'Ssempala',
  'Akello',
  'Tumusiime',
  'Nabirye',
  'Wasswa',
  'Achieng',
  'Byaruhanga',
];
const O_LEVEL_SUBJECTS = [
  'English',
  'Mathematics',
  'Biology',
  'Chemistry',
  'Physics',
  'Geography',
  'History & Political Education',
  'CRE',
  'IRE',
  'Agriculture',
  'Entrepreneurship',
  'ICT',
  'Kiswahili',
  'Literature in English',
  'French',
  'Art & Design',
];
const A_LEVEL_COMBINATIONS = [
  'PCM/ICT',
  'PCB/ICT',
  'BCM/ICT',
  'BCG/SubMath',
  'MEG/ICT',
  'HEG/SubMath',
  'HEL/SubICT',
  'DEL/SubICT',
  'LEG/SubICT',
  'AKR/SubICT',
];
const VOCATIONAL = ['Tailoring', 'Carpentry', 'Bakery', 'Hairdressing', 'Brick laying'];
const ACTIVITIES: [string, number | null][] = [
  ['Music, dance and drama', null],
  ['Debate club', null],
  ['Scouts and girl guides', 20_000],
  ['Swimming', 50_000],
  ['Computer club', 30_000],
  ['Wildlife club', null],
  ['Journalism club', null],
  ['Taekwondo', 40_000],
  ['Chess', null],
];
const GAMES = [
  'Football',
  'Netball',
  'Volleyball',
  'Basketball',
  'Athletics',
  'Rugby',
  'Handball',
  'Table tennis',
];

function schoolSections(levels: SchoolLevel[], boarding: BoardingType) {
  const person = () => `${pick(FIRST)} ${pick(LAST)}`;
  const primaryOnly = !levels.includes('O_LEVEL');
  const titles = [
    'Head teacher',
    'Deputy head teacher',
    'Director of studies',
    ...(boarding !== 'DAY' ? ['Matron'] : []),
    primaryOnly ? 'Nursery section head' : 'Head of sciences',
  ];
  const personnel = titles.slice(0, int(3, titles.length)).map((title, i) => ({
    name: `${pick(['Mr.', 'Ms.', 'Mrs.', 'Dr.'])} ${person()}`,
    title,
    caption: i === 0 ? `Leads the school since ${int(2008, 2022)}` : null,
    sortOrder: i,
  }));
  const activities = [
    ...some(ACTIVITIES, 3, 5).map(([name, fee], i) => ({
      kind: 'ACTIVITY' as const,
      name,
      feeUGX: fee,
      sortOrder: i,
    })),
    ...some(GAMES, 3, 5).map((name, i) => ({
      kind: 'GAME' as const,
      name,
      feeUGX: null,
      sortOrder: 100 + i,
    })),
  ];
  // UNEB first grades for the last two exam years (2024, 2025); only the levels the school teaches.
  const results: { exam: 'PLE' | 'UCE' | 'UACE'; year: number; candidates: number; firstGrades: number }[] =
    [];
  const exams = [
    ...(levels.includes('PRIMARY') ? (['PLE'] as const) : []),
    ...(levels.includes('O_LEVEL') ? (['UCE'] as const) : []),
    ...(levels.includes('A_LEVEL') ? (['UACE'] as const) : []),
  ];
  for (const exam of exams) {
    const share = 0.15 + rnd() * 0.45;
    for (const year of [2024, 2025]) {
      const candidates = int(40, 260);
      results.push({
        exam,
        year,
        candidates,
        firstGrades: Math.min(candidates, Math.round(candidates * (share + (rnd() - 0.5) * 0.1))),
      });
    }
  }
  return {
    personnel,
    activities,
    results,
    subjectsOLevel: levels.includes('O_LEVEL') ? some(O_LEVEL_SUBJECTS, 10, 14) : [],
    combinationsALevel: levels.includes('A_LEVEL') ? some(A_LEVEL_COMBINATIONS, 4, 7) : [],
    vocationalSubjects: levels.includes('O_LEVEL') && rnd() < 0.5 ? some(VOCATIONAL, 1, 3) : [],
  };
}

function profileScore(s: {
  description?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  facilities: number;
  fees: number;
  photos: number;
}) {
  let score = 30;
  if (s.description && s.description.length > 80) score += 15;
  if (s.phone) score += 10;
  if (s.email) score += 5;
  if (s.website) score += 5;
  score += Math.min(15, s.facilities * 3);
  if (s.fees > 0) score += 15;
  score += Math.min(5, s.photos);
  return Math.min(100, score);
}

async function schools(schoolAdminId: string, schoolStaffId: string) {
  const districts = await prisma.district.findMany({ where: { slug: { in: Object.keys(SCHOOL_PLACES) } } });
  const facilities = await prisma.facility.findMany();
  const plan = Object.entries(SCHOOL_PLACES).flatMap(([d]) => {
    const n = d === 'kampala' ? 9 : d === 'wakiso' ? 8 : d === 'mukono' ? 5 : 4;
    return Array.from({ length: n }, () => d);
  });
  const created = [];
  for (let i = 0; i < 30; i++) {
    const dSlug = plan[i]!;
    const district = districts.find((d) => d.slug === dSlug)!;
    const kind = KINDS[i % KINDS.length]!;
    const place = pick(SCHOOL_PLACES[dSlug]!);
    const name = `${SCHOOL_NAMES[i]} ${kind.suffix}`;
    const [lat, lng] = near(dSlug);
    const boarding: BoardingType =
      kind.levels.includes('KINDERGARTEN') && kind.levels.length === 1
        ? 'DAY'
        : pick(['DAY', 'BOARDING', 'BOTH', 'BOTH'] as const);
    const gender: Gender = kind.levels.includes('O_LEVEL')
      ? pick(['MIXED', 'MIXED', 'GIRLS', 'BOYS'] as const)
      : 'MIXED';
    const curricula: Curriculum[] =
      i % 7 === 0 ? ['UNEB', 'CAMBRIDGE'] : i % 11 === 0 ? ['CAMBRIDGE'] : ['UNEB'];
    const cityFactor = dSlug === 'kampala' ? 1.4 : dSlug === 'wakiso' ? 1.15 : 0.9;
    const intlFactor = curricula.includes('CAMBRIDGE') ? 2.2 : 1;
    const facs = some(facilities, 3, 7);
    const status = i === 28 ? 'PENDING' : i === 29 ? 'REJECTED' : 'VERIFIED';
    const description = `${name} is a ${boarding === 'BOARDING' ? 'boarding' : boarding === 'DAY' ? 'day' : 'day and boarding'} ${gender === 'MIXED' ? 'mixed' : gender.toLowerCase()} school in ${place}, ${district.name}. We offer the ${curricula.join(' and ')} curriculum with small classes, caring teachers, strong co-curricular activities and a safe learning environment.`;
    const fees: {
      classLabel: string;
      boardingType: BoardingType;
      tuitionUGX: number;
      requirementsUGX: number;
      year: number;
      sortOrder: number;
    }[] = [];
    const types: BoardingType[] = boarding === 'BOTH' ? ['DAY', 'BOARDING'] : [boarding];
    let order = 0;
    for (const lvl of kind.levels) {
      for (const band of FEE_BANDS[lvl]) {
        for (const t of types) {
          const base =
            kind.feeBase * cityFactor * intlFactor * (t === 'BOARDING' ? 1.6 : 1) * (1 + order * 0.04);
          fees.push({
            classLabel: band,
            boardingType: t,
            tuitionUGX: round(base * (0.85 + rnd() * 0.3), 10_000),
            requirementsUGX: round(60_000 + rnd() * 120_000, 5_000),
            year: YEAR,
            sortOrder: order,
          });
        }
        order++;
      }
    }
    const minFee = Math.min(...fees.map((f) => f.tuitionUGX));
    const phone = `+25641${String(4200000 + i * 137).padStart(7, '0')}`;
    const featured = status === 'VERIFIED' && [0, 2, 3, 9, 17].includes(i);
    const sec = schoolSections(kind.levels, boarding);
    const ownership: SchoolOwnership = pick([
      'PRIVATE',
      'PRIVATE',
      'PRIVATE',
      'GOVERNMENT_AIDED',
      'GOVERNMENT',
      'COMMUNITY',
    ]);
    const school = await prisma.school.create({
      data: {
        name,
        slug: slugify(`${name} ${district.name}`),
        levels: kind.levels,
        type: typeOfLevels(kind.levels),
        boardingType: boarding,
        gender,
        curricula,
        religion: pick([
          'CATHOLIC',
          'ANGLICAN',
          'ISLAMIC',
          'SDA',
          'PENTECOSTAL',
          'NON_DENOMINATIONAL',
        ] as Religion[]),
        foundedYear: int(1965, 2018),
        description,
        address: `${place}, ${district.name}`,
        districtId: district.id,
        lat,
        lng,
        phone,
        email: `info@${slugify(SCHOOL_NAMES[i]!)}.example.ug`,
        website: i % 3 === 0 ? `https://${slugify(SCHOOL_NAMES[i]!)}.example.ug` : null,
        whatsapp: i % 2 === 0 ? phone : null,
        studentsCount: int(150, 1800),
        registrationNo: `ME/P/${10000 + i * 31}`,
        ownership,
        subjectsOLevel: sec.subjectsOLevel,
        combinationsALevel: sec.combinationsALevel,
        vocationalSubjects: sec.vocationalSubjects,
        personnel: { create: sec.personnel },
        activities: { create: sec.activities },
        results: { create: sec.results },
        status,
        rejectionReason:
          status === 'REJECTED'
            ? 'Registration certificate is not readable. Please upload a clear scan.'
            : null,
        verifiedAt: status === 'VERIFIED' ? new Date(Date.now() - int(10, 400) * 86400000) : null,
        isFeatured: featured,
        featuredUntil: featured ? new Date(Date.now() + 60 * 86400000) : null,
        planCode: featured ? 'FEATURED' : i % 4 === 0 ? 'STANDARD' : 'FREE',
        responseTimeMins: int(20, 60 * 48),
        minFeeUGX: minFee,
        popularity30d: int(5, 400),
        profileScore: profileScore({
          description,
          phone,
          email: 'x',
          website: i % 3 === 0 ? 'x' : null,
          facilities: facs.length,
          fees: fees.length,
          photos: 0,
        }),
        facilities: { connect: facs.map((f) => ({ id: f.id })) },
        fees: { create: fees },
        admissions: {
          create: kind.levels.map((lvl) => ({
            classLabel: ADMISSION_CLASSES[lvl],
            requirements:
              'Birth certificate or previous report card, 2 passport photos, immunisation card (nursery/primary).',
            interviewDate: new Date(Date.UTC(YEAR, 0, int(8, 20))),
            reportingDate: new Date(Date.UTC(YEAR, 1, int(2, 9))),
            placesLeft: int(0, 40),
            year: YEAR,
          })),
        },
      },
    });
    created.push(school);
  }
  // The demo school admin owns the first school; staff member works there too.
  await prisma.membership.createMany({
    data: [
      { userId: schoolAdminId, schoolId: created[0]!.id, role: 'OWNER' },
      { userId: schoolStaffId, schoolId: created[0]!.id, role: 'STAFF' },
    ],
  });
  return created;
}

const INSTITUTIONS: {
  name: string;
  short: string;
  type: 'UNIVERSITY' | 'COLLEGE' | 'TECHNICAL';
  district: string;
  hostels: boolean;
}[] = [
  { name: 'Lakeside University', short: 'LSU', type: 'UNIVERSITY', district: 'kampala', hostels: true },
  {
    name: 'Great Lakes University of Science & Technology',
    short: 'GLUST',
    type: 'UNIVERSITY',
    district: 'mbarara',
    hostels: true,
  },
  { name: 'Eastern Nile University', short: 'ENU', type: 'UNIVERSITY', district: 'jinja', hostels: true },
  {
    name: 'Kampala Institute of Business',
    short: 'KIB',
    type: 'COLLEGE',
    district: 'kampala',
    hostels: false,
  },
  {
    name: 'Mukono College of Health Sciences',
    short: 'MCHS',
    type: 'COLLEGE',
    district: 'mukono',
    hostels: true,
  },
  { name: 'Wakiso Teachers College', short: 'WTC', type: 'COLLEGE', district: 'wakiso', hostels: true },
  {
    name: 'Uganda Technical & Vocational Institute',
    short: 'UTVI',
    type: 'TECHNICAL',
    district: 'wakiso',
    hostels: true,
  },
  { name: 'Pearl Institute of ICT', short: 'PIICT', type: 'TECHNICAL', district: 'kampala', hostels: false },
];

const PROGRAMMES: { name: string; field: string; award: AwardLevel; months: number; fee: number }[] = [
  { name: 'Bachelor of Science in Nursing', field: 'health', award: 'DEGREE', months: 48, fee: 2_400_000 },
  { name: 'Diploma in Clinical Medicine', field: 'health', award: 'DIPLOMA', months: 36, fee: 1_600_000 },
  { name: 'Certificate in Nursing', field: 'health', award: 'CERTIFICATE', months: 30, fee: 1_100_000 },
  { name: 'Bachelor of Pharmacy', field: 'health', award: 'DEGREE', months: 48, fee: 3_000_000 },
  {
    name: 'Bachelor of Business Administration',
    field: 'business',
    award: 'DEGREE',
    months: 36,
    fee: 1_500_000,
  },
  {
    name: 'Bachelor of Commerce (Accounting)',
    field: 'business',
    award: 'DEGREE',
    months: 36,
    fee: 1_600_000,
  },
  {
    name: 'Diploma in Procurement & Logistics',
    field: 'business',
    award: 'DIPLOMA',
    months: 24,
    fee: 1_000_000,
  },
  {
    name: 'Certificate in Human Resource Management',
    field: 'business',
    award: 'CERTIFICATE',
    months: 12,
    fee: 700_000,
  },
  {
    name: 'Master of Business Administration',
    field: 'business',
    award: 'POSTGRAD',
    months: 24,
    fee: 3_200_000,
  },
  {
    name: 'Bachelor of Education (Secondary)',
    field: 'education',
    award: 'DEGREE',
    months: 36,
    fee: 1_300_000,
  },
  { name: 'Diploma in Primary Education', field: 'education', award: 'DIPLOMA', months: 24, fee: 900_000 },
  {
    name: 'Bachelor of Science in Civil Engineering',
    field: 'engineering',
    award: 'DEGREE',
    months: 48,
    fee: 2_800_000,
  },
  {
    name: 'Diploma in Electrical Engineering',
    field: 'engineering',
    award: 'DIPLOMA',
    months: 24,
    fee: 1_200_000,
  },
  {
    name: 'Certificate in Motor Vehicle Mechanics',
    field: 'engineering',
    award: 'CERTIFICATE',
    months: 12,
    fee: 650_000,
  },
  {
    name: 'Certificate in Welding & Fabrication',
    field: 'engineering',
    award: 'CERTIFICATE',
    months: 6,
    fee: 500_000,
  },
  {
    name: 'Bachelor of Science in Computer Science',
    field: 'ict',
    award: 'DEGREE',
    months: 36,
    fee: 2_000_000,
  },
  { name: 'Bachelor of Information Technology', field: 'ict', award: 'DEGREE', months: 36, fee: 1_800_000 },
  { name: 'Diploma in Software Engineering', field: 'ict', award: 'DIPLOMA', months: 24, fee: 1_300_000 },
  {
    name: 'Certificate in Computer Applications',
    field: 'ict',
    award: 'CERTIFICATE',
    months: 6,
    fee: 400_000,
  },
  { name: 'Bachelor of Laws', field: 'law', award: 'DEGREE', months: 48, fee: 2_600_000 },
  { name: 'Bachelor of Agriculture', field: 'agriculture', award: 'DEGREE', months: 48, fee: 1_700_000 },
  { name: 'Diploma in Animal Production', field: 'agriculture', award: 'DIPLOMA', months: 24, fee: 950_000 },
  {
    name: 'Bachelor of Arts in Mass Communication',
    field: 'arts',
    award: 'DEGREE',
    months: 36,
    fee: 1_500_000,
  },
  {
    name: 'Bachelor of Social Work & Social Administration',
    field: 'arts',
    award: 'DEGREE',
    months: 36,
    fee: 1_400_000,
  },
  { name: 'Master of Public Health', field: 'health', award: 'POSTGRAD', months: 24, fee: 3_500_000 },
];

const ALLOWED_FIELDS: Record<string, string[]> = {
  UNIVERSITY: FACULTIES.map((f) => f.slug),
  COLLEGE: ['business', 'health', 'education', 'ict'],
  TECHNICAL: ['engineering', 'ict', 'agriculture'],
};

async function institutions(instAdminId: string, instStaffId: string) {
  const districts = await prisma.district.findMany({
    where: { slug: { in: INSTITUTIONS.map((i) => i.district) } },
  });
  const created = [];
  let programmeCount = 0;
  for (let i = 0; i < INSTITUTIONS.length; i++) {
    const def = INSTITUTIONS[i]!;
    const district = districts.find((d) => d.slug === def.district)!;
    const [lat, lng] = near(def.district);
    const featured = i === 0 || i === 4;
    const inst = await prisma.institution.create({
      data: {
        name: def.name,
        shortName: def.short,
        slug: slugify(def.name),
        type: def.type,
        accreditationNo: `NCHE/${def.type.slice(0, 3)}/${200 + i * 7}`,
        isAccredited: i !== 7,
        hostels: def.hostels,
        description: `${def.name} (${def.short}) is a ${def.type.toLowerCase()} in ${district.name} offering practical, market-oriented programmes with day, evening and weekend options.`,
        address: `Main campus, ${district.name}`,
        districtId: district.id,
        lat,
        lng,
        phone: `+25639${String(3100000 + i * 211).padStart(7, '0')}`,
        email: `admissions@${def.short.toLowerCase()}.example.ac.ug`,
        website: `https://${def.short.toLowerCase()}.example.ac.ug`,
        whatsapp: `+25677${String(4100000 + i * 173).padStart(7, '0')}`,
        foundedYear: int(1985, 2015),
        studentsCount: int(800, 15000),
        status: 'VERIFIED',
        verifiedAt: new Date(Date.now() - int(10, 300) * 86400000),
        isFeatured: featured,
        featuredUntil: featured ? new Date(Date.now() + 45 * 86400000) : null,
        planCode: featured ? 'FEATURED' : 'FREE',
        responseTimeMins: int(30, 60 * 36),
        popularity30d: int(20, 600),
        profileScore: int(60, 95),
        campuses: { create: [{ name: 'Main campus', districtId: district.id, lat, lng, isMain: true }] },
      },
    });
    const fields = ALLOWED_FIELDS[def.type]!;
    const progs = PROGRAMMES.filter(
      (p) =>
        fields.includes(p.field) &&
        !(def.type !== 'UNIVERSITY' && (p.award === 'DEGREE' || p.award === 'POSTGRAD')),
    );
    const chosen = [...progs].sort(() => rnd() - 0.5).slice(0, 5);
    const faculties: Record<string, string> = {};
    for (const p of chosen) {
      if (!faculties[p.field]) {
        const fdef = FACULTIES.find((f) => f.slug === p.field)!;
        const f = await prisma.faculty.create({
          data: { institutionId: inst.id, name: `Faculty of ${fdef.name}`, field: p.field },
        });
        faculties[p.field] = f.id;
      }
      const modes: StudyMode[] = some(['DAY', 'EVENING', 'WEEKEND', 'ONLINE'] as const, 1, 3);
      if (!modes.includes('DAY')) modes.unshift('DAY');
      const intakes: Intake[] =
        def.type === 'UNIVERSITY'
          ? ['AUG', ...(rnd() > 0.5 ? (['JAN'] as Intake[]) : [])]
          : some(['JAN', 'MAY', 'AUG'] as const, 2, 3);
      await prisma.programme.create({
        data: {
          institutionId: inst.id,
          facultyId: faculties[p.field],
          name: p.name,
          slug: slugify(`${p.name} ${def.short}`),
          code: `${def.short}-${p.name
            .split(' ')
            .map((w) => w[0])
            .join('')
            .toUpperCase()
            .slice(0, 4)}`,
          awardLevel: p.award,
          durationMonths: p.months,
          studyModes: modes,
          intakes,
          tuitionPerSemesterUGX: round(p.fee * (0.85 + rnd() * 0.35), 50_000),
          entryRequirements:
            p.award === 'DEGREE'
              ? 'UACE with at least two principal passes, or a relevant diploma.'
              : p.award === 'DIPLOMA'
                ? 'UCE with at least 5 passes and UACE with 1 principal pass, or a relevant certificate.'
                : p.award === 'POSTGRAD'
                  ? 'A recognised bachelor’s degree (second class or above).'
                  : 'UCE certificate with at least 3 passes.',
          description: `${p.name} at ${def.name}. Practical training with internships and industry visits.`,
          careers: 'Graduates work in the public and private sector, NGOs and as entrepreneurs.',
          status: 'PUBLISHED',
          popularity30d: int(0, 200),
        },
      });
      programmeCount++;
    }
    created.push(inst);
  }
  await prisma.membership.createMany({
    data: [
      { userId: instAdminId, institutionId: created[0]!.id, role: 'OWNER' },
      { userId: instStaffId, institutionId: created[0]!.id, role: 'STAFF' },
    ],
  });
  return { created, programmeCount };
}

const MATERIAL_TEMPLATES: {
  type: MaterialType;
  level: MaterialLevel;
  classLabel: string;
  subjects: string[];
  title: (s: string, y?: number) => string;
}[] = [
  {
    type: 'PAST_PAPER',
    level: 'PRIMARY',
    classLabel: 'P7',
    subjects: ['Mathematics', 'English', 'Science', 'Social Studies'],
    title: (s, y) => `PLE ${s} Past Paper ${y} with Marking Guide`,
  },
  {
    type: 'PAST_PAPER',
    level: 'O_LEVEL',
    classLabel: 'S4',
    subjects: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Geography'],
    title: (s, y) => `UCE ${s} Paper 1 (${y}) — Questions & Answers`,
  },
  {
    type: 'PAST_PAPER',
    level: 'A_LEVEL',
    classLabel: 'S6',
    subjects: ['Mathematics', 'Physics', 'Chemistry', 'Economics', 'History'],
    title: (s, y) => `UACE ${s} Past Paper ${y}`,
  },
  {
    type: 'NOTES',
    level: 'O_LEVEL',
    classLabel: 'S3',
    subjects: ['Chemistry', 'Biology', 'Physics', 'History', 'Agriculture'],
    title: (s) => `S3 ${s} Notes — New Lower Secondary Curriculum`,
  },
  {
    type: 'NOTES',
    level: 'PRIMARY',
    classLabel: 'P5',
    subjects: ['Science', 'Social Studies', 'English'],
    title: (s) => `P5 ${s} Term Notes`,
  },
  {
    type: 'REVISION_GUIDE',
    level: 'O_LEVEL',
    classLabel: 'S4',
    subjects: ['Mathematics', 'Chemistry', 'Biology', 'Computer Studies'],
    title: (s) => `UCE ${s} Revision Guide — Topic by Topic`,
  },
  {
    type: 'EBOOK',
    level: 'A_LEVEL',
    classLabel: 'S5',
    subjects: ['Economics', 'Literature', 'Entrepreneurship'],
    title: (s) => `A-Level ${s} Made Simple (e-book)`,
  },
  {
    type: 'VIDEO',
    level: 'O_LEVEL',
    classLabel: 'S2',
    subjects: ['Mathematics', 'Physics', 'Kiswahili'],
    title: (s) => `S2 ${s} Video Lessons — Term 1`,
  },
  {
    type: 'COURSE',
    level: 'TERTIARY',
    classLabel: 'Year 1',
    subjects: ['Computer Studies', 'Entrepreneurship'],
    title: (s) => `${s} Short Course for Beginners`,
  },
];

async function materials(providers: { id: string }[]) {
  const subjects = await prisma.subject.findMany();
  const bySlug = Object.fromEntries(subjects.map((s) => [s.name, s.id]));
  const out = [];
  let i = 0;
  while (out.length < 60) {
    const t = MATERIAL_TEMPLATES[i % MATERIAL_TEMPLATES.length]!;
    const subject = t.subjects[Math.floor(i / MATERIAL_TEMPLATES.length) % t.subjects.length]!;
    const year = t.type === 'PAST_PAPER' ? 2018 + (i % 7) : undefined;
    const title = t.title(subject, year);
    const free = i % 4 === 0;
    const price = free
      ? 0
      : t.type === 'COURSE'
        ? 45_000
        : t.type === 'VIDEO'
          ? 15_000
          : t.type === 'EBOOK'
            ? 12_000
            : round(2_000 + rnd() * 8_000, 500);
    const status = i === 58 ? 'IN_REVIEW' : i === 59 ? 'REJECTED' : 'PUBLISHED';
    const m = await prisma.material.create({
      data: {
        providerId: providers[i % providers.length]!.id,
        title,
        slug: slugify(`${title} ${i}`),
        type: t.type,
        level: t.level,
        classLabel: t.classLabel,
        subjectId: bySlug[subject]!,
        curriculum: 'UNEB',
        year,
        description: `${title}. Clear, well-organised material prepared by an experienced teacher, aligned to the current syllabus.`,
        priceUGX: price,
        pages: t.type === 'VIDEO' || t.type === 'COURSE' ? null : int(8, 120),
        videoDurationSec: t.type === 'VIDEO' || t.type === 'COURSE' ? int(20, 240) * 60 : null,
        // Only a name: a material without a file cannot be bought. Upload one to open it.
        fileKey: `demo/${slugify(`${title} ${i}`)}`,
        fileMime: t.type === 'VIDEO' || t.type === 'COURSE' ? 'video/mp4' : 'application/pdf',
        status,
        publishedAt: status === 'PUBLISHED' ? new Date(Date.now() - int(1, 300) * 86400000) : null,
        rejectionReason:
          status === 'REJECTED' ? 'The file appears to be a copy of a copyrighted textbook.' : null,
        salesCount: free ? 0 : int(0, 120),
        downloadCount: int(0, 600),
        popularity30d: int(0, 300),
      },
    });
    out.push(m);
    i++;
  }
  return out;
}

const COMMENTS = [
  'Very caring teachers and good results.',
  'Fees are fair for the quality. Communication with parents is good.',
  'Clean environment and my child is happy here.',
  'Good discipline but the canteen could be better.',
  'Responded to my enquiry within a day. Recommended.',
  'Great facilities, especially the library and labs.',
];

async function reviews(learnerIds: string[]) {
  const schoolsList = await prisma.school.findMany({ where: { status: 'VERIFIED' } });
  const insts = await prisma.institution.findMany();
  const mats = await prisma.material.findMany({ where: { status: 'PUBLISHED' } });
  const rows: Prisma.ReviewCreateManyInput[] = [];
  const add = (targetType: 'SCHOOL' | 'INSTITUTION' | 'MATERIAL', id: string, extra: object) => {
    const n = int(0, learnerIds.length);
    for (let k = 0; k < n; k++) {
      rows.push({
        userId: learnerIds[k]!,
        targetType,
        targetId: id,
        rating: Math.min(5, Math.max(2, Math.round(3.4 + rnd() * 1.9))),
        comment: pick(COMMENTS),
        status: k === 0 && rnd() > 0.85 ? 'PENDING' : 'PUBLISHED',
        ...extra,
      });
    }
  };
  schoolsList.forEach((s) => add('SCHOOL', s.id, { schoolId: s.id }));
  insts.forEach((s) => add('INSTITUTION', s.id, { institutionId: s.id }));
  mats.slice(0, 30).forEach((m) => add('MATERIAL', m.id, { materialId: m.id }));
  await prisma.review.createMany({ data: rows });
  // Recompute rating aggregates from published reviews.
  await prisma.$executeRawUnsafe(`
    UPDATE "School" s SET "avgRating" = COALESCE(r.avg, 0), "reviewCount" = COALESCE(r.cnt, 0)
    FROM (SELECT "schoolId", AVG(rating)::float avg, COUNT(*)::int cnt FROM "Review" WHERE status='PUBLISHED' AND "schoolId" IS NOT NULL GROUP BY "schoolId") r
    WHERE r."schoolId" = s.id`);
  await prisma.$executeRawUnsafe(`
    UPDATE "Institution" s SET "avgRating" = COALESCE(r.avg, 0), "reviewCount" = COALESCE(r.cnt, 0)
    FROM (SELECT "institutionId", AVG(rating)::float avg, COUNT(*)::int cnt FROM "Review" WHERE status='PUBLISHED' AND "institutionId" IS NOT NULL GROUP BY "institutionId") r
    WHERE r."institutionId" = s.id`);
  await prisma.$executeRawUnsafe(`
    UPDATE "Material" s SET "avgRating" = COALESCE(r.avg, 0), "reviewCount" = COALESCE(r.cnt, 0)
    FROM (SELECT "materialId", AVG(rating)::float avg, COUNT(*)::int cnt FROM "Review" WHERE status='PUBLISHED' AND "materialId" IS NOT NULL GROUP BY "materialId") r
    WHERE r."materialId" = s.id`);
  return rows.length;
}

async function main() {
  console.log('Seeding…');
  await wipe();
  await lists();
  await plans();

  const U = {
    learner: await user('+256700000001', 'Grace Namuli', 'LEARNER', 'parent@demo.ug'),
    student: await user('+256700000002', 'Brian Okello', 'LEARNER', 'student@demo.ug'),
    schoolAdmin: await user(
      '+256700000003',
      'Sarah Nakato (Lakeview Admin)',
      'SCHOOL_ADMIN',
      'school@demo.ug',
    ),
    schoolStaff: await user('+256700000004', 'Joseph Mukasa (Lakeview Staff)', 'SCHOOL_STAFF'),
    instAdmin: await user(
      '+256700000005',
      'Dr. Ruth Achieng (LSU Admissions)',
      'INSTITUTION_ADMIN',
      'uni@demo.ug',
    ),
    instStaff: await user('+256700000006', 'Paul Ssemanda (LSU Staff)', 'INSTITUTION_STAFF'),
    teacher: await user('+256700000007', 'Mr. Daniel Kato', 'PROVIDER', 'teacher@demo.ug'),
    publisher: await user('+256700000008', 'Pearl Learning Publishers', 'PROVIDER', 'publisher@demo.ug'),
    moderator: await user('+256700000009', 'Moses Tumusiime (Moderator)', 'MODERATOR', 'moderator@demo.ug'),
    superAdmin: await user('+256700000010', 'Platform Admin', 'SUPER_ADMIN', 'admin@demo.ug'),
  };
  const extraLearners = [];
  for (let k = 0; k < 8; k++)
    extraLearners.push(await user(`+2567011000${String(k).padStart(2, '0')}`, `Parent ${k + 1}`, 'LEARNER'));

  const schoolRows = await schools(U.schoolAdmin.id, U.schoolStaff.id);
  const { created: instRows, programmeCount } = await institutions(U.instAdmin.id, U.instStaff.id);

  const bursaryCount = await bursaries(schoolRows, instRows);

  const providers = [
    await prisma.providerProfile.create({
      data: {
        userId: U.teacher.id,
        type: 'TEACHER',
        displayName: 'Mr. Daniel Kato',
        bio: 'Chemistry & Biology teacher, 12 years experience.',
        payoutMethod: 'MTN_MOMO',
        payoutAccountName: 'Daniel Kato',
        payoutNumber: '+256772000007',
      },
    }),
    await prisma.providerProfile.create({
      data: {
        userId: U.publisher.id,
        type: 'PUBLISHER',
        displayName: 'Pearl Learning Publishers',
        bio: 'Revision guides and past papers for UNEB exams.',
        payoutMethod: 'AIRTEL_MONEY',
        payoutAccountName: 'Pearl Learning Ltd',
        payoutNumber: '+256752000008',
      },
    }),
    await prisma.providerProfile.create({
      data: {
        userId: U.schoolAdmin.id,
        type: 'SCHOOL',
        displayName: schoolRows[0]!.name,
        schoolId: schoolRows[0]!.id,
      },
    }),
  ];
  const materialRows = await materials(providers);
  const reviewCount = await reviews([U.learner.id, U.student.id, ...extraLearners.map((l) => l.id)]);

  // A few enquiries for the demo school and university.
  const e1 = await prisma.enquiry.create({
    data: {
      senderId: U.learner.id,
      schoolId: schoolRows[0]!.id,
      classLabel: 'P1',
      contactName: U.learner.name,
      contactPhone: U.learner.phone,
      message: 'Hello, do you still have places in P1 for 2027 and is there a school bus to Kajjansi?',
      status: 'NEW',
      messages: {
        create: {
          authorId: U.learner.id,
          fromTarget: false,
          body: 'Hello, do you still have places in P1 for 2027 and is there a school bus to Kajjansi?',
        },
      },
    },
  });
  await prisma.enquiry.create({
    data: {
      senderId: extraLearners[0]!.id,
      schoolId: schoolRows[0]!.id,
      classLabel: 'P4',
      contactName: extraLearners[0]!.name,
      contactPhone: extraLearners[0]!.phone,
      message: 'What are the boarding fees for P4?',
      status: 'REPLIED',
      unreadForTarget: false,
      unreadForSender: true,
      firstResponseAt: new Date(),
      messages: {
        create: [
          { authorId: extraLearners[0]!.id, fromTarget: false, body: 'What are the boarding fees for P4?' },
          {
            authorId: U.schoolAdmin.id,
            fromTarget: true,
            body: 'Thank you for your interest. P4 boarding is shown on our profile; you are welcome to visit on Saturday.',
          },
        ],
      },
    },
  });
  const prog = await prisma.programme.findFirst({ where: { institutionId: instRows[0]!.id } });
  await prisma.enquiry.create({
    data: {
      senderId: U.student.id,
      institutionId: instRows[0]!.id,
      programmeId: prog?.id,
      contactName: U.student.name,
      contactPhone: U.student.phone,
      message: 'Can I join with a diploma? Which intake is next?',
      status: 'NEW',
      messages: {
        create: {
          authorId: U.student.id,
          fromTarget: false,
          body: 'Can I join with a diploma? Which intake is next?',
        },
      },
    },
  });
  await prisma.shortlistItem.create({
    data: {
      userId: U.learner.id,
      targetType: 'SCHOOL',
      targetId: schoolRows[1]!.id,
      schoolId: schoolRows[1]!.id,
    },
  });
  await prisma.libraryItem.create({
    data: {
      userId: U.learner.id,
      materialId: materialRows.find((m) => m.priceUGX === 0)!.id,
      source: 'FREE',
    },
  });
  void e1;

  console.log(
    `\n✔ ${schoolRows.length} schools, ${instRows.length} institutions, ${programmeCount} programmes, ${materialRows.length} materials, ${reviewCount} reviews, ${bursaryCount} bursaries`,
  );
  console.log(`\nDemo logins (password for all: ${DEMO_PASSWORD})`);
  console.table(
    Object.entries(U).map(([k, u]) => ({ account: k, role: u.role, phone: u.phone, email: u.email ?? '' })),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
