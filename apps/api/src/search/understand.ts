import { DISTRICTS, type Category } from '@edu/shared';
import { AREAS, type Area } from './areas';

/**
 * Reads a search the way people in Uganda type it ("S1 boarding gulu", "cheap schools in Kira", "biology s4 past
 * papers", "nursing certificate under 800k") and splits it into what we can filter on and the words that are left,
 * which are then looked for in names. Pure: no database, so every phrase has a plain test.
 *
 * `loose` is the second try, only made when the first finds nothing: it repairs spelling ("secondry", "boding",
 * "kampla") and takes the whole level instead of one class.
 */
export interface Understood {
  /** Words that are left: looked for in names, addresses and titles. */
  rest: string;
  /** Schools: each entry must match (any of its levels). Materials: the first entry is used. */
  levels: string[][];
  /** Materials: "S4". */
  classLabel?: string;
  day?: boolean;
  boarding?: boolean;
  gender?: 'GIRLS' | 'BOYS' | 'MIXED';
  religion?: string;
  curricula?: string[];
  /** By type, curriculum or name (see INTERNATIONAL in search.service.ts). */
  international?: boolean;
  district?: { name: string; slug: string };
  area?: Area;
  /** The search without its place (spelling repaired in the second try), for "see schools in other places". */
  withoutPlace?: string;
  maxUGX?: number;
  sort?: 'price_asc' | 'rating';
  awards: string[];
  modes: string[];
  types: string[];
  subject?: string;
  price?: 'FREE' | 'PAID';
  /** What was understood, in plain words for the visitor. */
  readAs: string[];
}

const NUM: Record<string, string> = {
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
};
const DIGIT = '([1-7]|one|two|three|four|five|six|seven)';
const digit = (s: string) => NUM[s] ?? s;

/** Words that say nothing about what is wanted. */
const NOISE =
  /\b(schools?|skuls?|skools?|sch|vacanc(?:y|ies)|places?|20\d\d|fees?|structure|tuition|in|at|near|nearby|around|within|the|of|for|and|with|me|my|a|an|am|i|is|to|uganda|ugandan|find|looking|look|want|need|please|where|which|that|are|price|prices|cost|list|admissions?|apply|based|located|only|area|town|district)\b/g;

const SUBJECTS: [RegExp, string, string][] = [
  [/\b(computer studies|computer|computers|ict)\b/, 'computer-studies', 'Computer Studies'],
  [/\b(social studies|sst)\b/, 'social-studies', 'Social Studies'],
  [/\b(mathematics|maths?|mtc)\b/, 'mathematics', 'Mathematics'],
  [/\b(biology|bio)\b/, 'biology', 'Biology'],
  [/\b(chemistry|chem)\b/, 'chemistry', 'Chemistry'],
  [/\b(physics|phy)\b/, 'physics', 'Physics'],
  [/\b(english|eng)\b/, 'english', 'English'],
  [/\b(agriculture|agric)\b/, 'agriculture', 'Agriculture'],
  [/\b(geography|geog|geo)\b/, 'geography', 'Geography'],
  [/\b(history|hist)\b/, 'history', 'History'],
  [/\b(economics|econ)\b/, 'economics', 'Economics'],
  [/\b(entrepreneurship|entrep|ent)\b/, 'entrepreneurship', 'Entrepreneurship'],
  [/\b(literature|lit)\b/, 'literature', 'Literature'],
  [/\b(kiswahili|swahili)\b/, 'kiswahili', 'Kiswahili'],
  [/\bluganda\b/, 'luganda', 'Luganda'],
  [/\b(cre|christian religious education)\b/, 'cre', 'CRE'],
  [/\b(ire|islamic religious education)\b/, 'ire', 'IRE'],
  [/\b(science|sci)\b/, 'science', 'Science'],
];

/** Words whose spelling is repaired in the second try. */
const SPELLING: Record<Category, string[]> = {
  schools: [
    'boarding',
    'primary',
    'secondary',
    'nursery',
    'kindergarten',
    'catholic',
    'islamic',
    'anglican',
    'international',
    'senior',
    'girls',
  ],
  institutions: [
    'university',
    'universities',
    'college',
    'certificate',
    'diploma',
    'degree',
    'bachelor',
    'nursing',
    'education',
    'business',
    'engineering',
    'accounting',
    'medicine',
    'agriculture',
    'evening',
    'weekend',
  ],
  materials: [
    'mathematics',
    'biology',
    'chemistry',
    'physics',
    'english',
    'geography',
    'history',
    'agriculture',
    'economics',
    'literature',
    'entrepreneurship',
    'science',
    'papers',
    'notes',
    'senior',
    'primary',
  ],
};

/** Typing mistakes between two words: letters added, left out, changed or swapped. */
export function typos(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  return d[a.length]![b.length]!;
}

type Place = { text: string; district?: { name: string; slug: string }; area?: Area };
/** Districts and well-known areas by name, longest first ("fort portal" before "portal"). */
const PLACES: Place[] = [
  ...DISTRICTS.map((d) => ({ text: d.name.toLowerCase(), district: { name: d.name, slug: d.slug } })),
  ...AREAS.map((a) => ({ text: a.name.toLowerCase(), area: a })),
].sort((a, b) => b.text.length - a.text.length);

function repair(text: string, category: Category): string {
  return text
    .split(' ')
    .map((w) => {
      if (w.length < 4 || /\d/.test(w)) return w;
      const words =
        category === 'materials' ? SPELLING.materials : [...SPELLING[category], ...PLACES.map((p) => p.text)];
      if (words.includes(w)) return w;
      let best = w;
      let bestD = Infinity;
      for (const c of words) {
        if (c.length < 5 || c.includes(' ') || c[0] !== w[0]) continue;
        const allowed = c.length >= 8 ? 2 : 1;
        const n = typos(w, c);
        if (n <= allowed && n < bestD) [best, bestD] = [c, n];
      }
      return best;
    })
    .join(' ');
}

const ugx = (n: number) => `UGX ${n.toLocaleString('en-US')}`;

export function understand(q: string | undefined, category: Category, loose = false): Understood {
  const u: Understood = { rest: '', levels: [], awards: [], modes: [], types: [], readAs: [] };
  if (!q) return u;
  let t = ` ${q.toLowerCase()} `
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9.\s-]/g, ' ')
    .replace(/\b([ps])\.(?=\s?\d)/g, '$1')
    .replace(/\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (loose) t = repair(t, category);
  const whole = t;

  /** Take the phrase out of the text when it is there. */
  const take = (re: RegExp, use: (m: RegExpMatchArray) => void | false): boolean => {
    const m = t.match(re);
    if (!m || use(m) === false) return false;
    t = t.replace(re, ' ').replace(/\s+/g, ' ').trim();
    return true;
  };
  const say = (s: string) => void (u.readAs.includes(s) || u.readAs.push(s));

  // ── money ──
  take(
    /\b(?:under|below|less than|not more than|not above|up ?to|max|maximum)\s+(?:ugx|ush|shs?)?\s*(\d+(?:\.\d+)?)\s*(k|m|million|thousand)?\b/,
    (m) => {
      let n = Number(m[1]);
      if (m[2]) n *= m[2] === 'k' || m[2] === 'thousand' ? 1_000 : 1_000_000;
      else if (n < 10 && category !== 'materials') n *= 1_000_000;
      else if (n < 1_000 && category !== 'materials') n *= 1_000;
      if (!(n > 0)) return false;
      u.maxUGX = Math.round(n);
      say(`Up to ${ugx(u.maxUGX)}`);
    },
  );
  take(/\b(cheap(er|est)?|affordable|low[- ]cost|low fees|lowest fees|lowest price)\b/, () => {
    u.sort = 'price_asc';
    say('Lowest price first');
  });

  if (category === 'materials') {
    materials();
  } else {
    if (category === 'schools') schools();
    else institutions();
    // "Top schools": ranked by reviews. Not "Top Care School": the name is still found by its own words.
    take(
      /\b(best|top)\b(?= (schools?|universit|colleges?|primary|secondary|nursery|boarding|day|girls|boys|in\b|$))/,
      () => {
        u.sort ??= 'rating';
        say('Best reviews first');
      },
    );
    place();
  }
  u.rest = t.replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
  return u;

  function schools() {
    const level = (re: RegExp, levels: string[], text: string) =>
      take(re, () => {
        u.levels.push(levels);
        say(text);
      });
    level(
      /\b(baby class|middle class|top class|nursery|kindergarten|day ?care|pre[- ]?primary|pre[- ]?school|ecd|kg)\b/,
      ['KINDERGARTEN'],
      'Nursery',
    );
    level(new RegExp(`\\b(p[- ]?[1-7]|primary ${DIGIT}|ple)\\b`), ['PRIMARY'], 'Primary');
    level(/\b(s[- ]?[1-4]|senior ([1-4]|one|two|three|four)|o[- ]?levels?|uce)\b/, ['O_LEVEL'], 'O-Level');
    level(/\b(s[- ]?[56]|senior ([56]|five|six)|a[- ]?levels?|uace|hsc)\b/, ['A_LEVEL'], 'A-Level');
    level(/\b(primary|primaries)\b/, ['PRIMARY'], 'Primary');
    level(/\b(secondary|secondaries|high schools|senior)\b/, ['O_LEVEL', 'A_LEVEL'], 'Secondary');
    take(/\b(full )?boarding\b/, () => {
      u.boarding = true;
      say('Boarding');
    });
    take(/\bday\b/, () => {
      u.day = true;
      say('Day');
    });
    const gender = (re: RegExp, value: 'MIXED' | 'GIRLS' | 'BOYS', text: string) =>
      !u.gender &&
      take(re, () => {
        u.gender = value;
        say(text);
      });
    gender(/\b(girls?|boys?)( and)? (girls?|boys?)\b|\bmixed\b/, 'MIXED', 'Boys and girls');
    gender(/\bgirls?\b/, 'GIRLS', 'Girls only');
    gender(/\bboys?\b/, 'BOYS', 'Boys only');
    const religion = (re: RegExp, value: string, text: string) =>
      !u.religion &&
      take(re, () => {
        u.religion = value;
        say(text);
      });
    religion(/\bcatholic\b/, 'CATHOLIC', 'Catholic');
    religion(/\b(islamic|muslim|moslem)\b/, 'ISLAMIC', 'Islamic');
    religion(/\b(anglican|church of uganda|protestant)\b/, 'ANGLICAN', 'Anglican');
    religion(/\b(sda|adventist|seventh day adventist)\b/, 'SDA', 'SDA');
    religion(/\b(pentecostal|born again)\b/, 'PENTECOSTAL', 'Pentecostal');
    take(/\bcambridge\b/, () => {
      u.curricula = ['CAMBRIDGE'];
      say('Cambridge');
    });
    take(/\binternational\b/, () => {
      u.international = true;
      say('International');
    });
  }

  function institutions() {
    const award = (re: RegExp, value: string, text: string) =>
      take(re, () => {
        u.awards.push(value);
        say(text);
      });
    award(/\b(certificates?|cert)\b/, 'CERTIFICATE', 'Certificate');
    award(/\bdiplomas?\b/, 'DIPLOMA', 'Diploma');
    award(/\b(post ?graduates?|masters?|phd|doctorate|mba)\b/, 'POSTGRAD', 'Postgraduate');
    award(/\b(degrees?|bachelors?|undergraduate)\b/, 'DEGREE', 'Degree');
    const mode = (re: RegExp, value: string, text: string) =>
      take(re, () => {
        u.modes.push(value);
        say(text);
      });
    mode(/\bevenings?\b/, 'EVENING', 'Evening');
    mode(/\bweekends?\b/, 'WEEKEND', 'Weekend');
    mode(/\b(online|distance( learning)?|e-?learning)\b/, 'ONLINE', 'Online');
    const type = (re: RegExp, value: string, text: string) =>
      take(re, () => {
        u.types.push(value);
        say(text);
      });
    type(/\b(university|universities|varsity)\b/, 'UNIVERSITY', 'Universities');
    type(/\bcolleges?\b/, 'COLLEGE', 'Colleges');
    type(/\b(vocational|technical)( institutes?| schools?)?\b|\binstitutes\b/, 'TECHNICAL', 'Vocational');
    t = t
      .replace(/\b(courses?|programmes?|programs?|bsc|study)\b/g, ' ')
      .replace(/\b(teaching|teachers?)\b/g, 'education')
      .replace(/\baccounts\b/g, 'accounting')
      .replace(/(^| )it(?= |$)/g, '$1information technology')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function materials() {
    const level = (value: string, text: string) => {
      if (!u.levels.length) u.levels.push([value]);
      say(text);
    };
    const cls = (letter: 'P' | 'S', n: string) => {
      const value = letter === 'P' ? 'PRIMARY' : Number(n) > 4 ? 'A_LEVEL' : 'O_LEVEL';
      if (loose)
        return level(value, value === 'PRIMARY' ? 'Primary' : value === 'O_LEVEL' ? 'O-Level' : 'A-Level');
      u.levels.push([value]);
      u.classLabel = `${letter}${n}`;
      say(u.classLabel);
    };
    const primary = take(new RegExp(`\\b(?:p[- ]?([1-7])|primary ${DIGIT})\\b`), (m) =>
      cls('P', digit((m[1] ?? m[2])!)),
    );
    if (!primary)
      take(/\b(?:s[- ]?([1-6])|(?:senior|form) ([1-6]|one|two|three|four|five|six))\b/, (m) =>
        cls('S', digit((m[1] ?? m[2])!)),
      );
    take(/\bple\b/, () => level('PRIMARY', 'Primary'));
    take(/\b(uce|o[- ]?levels?)\b/, () => level('O_LEVEL', 'O-Level'));
    take(/\b(uace|a[- ]?levels?)\b/, () => level('A_LEVEL', 'A-Level'));
    take(/\bprimary\b/, () => level('PRIMARY', 'Primary'));
    const type = (re: RegExp, value: string, text: string) =>
      !u.types.length &&
      take(re, () => {
        u.types.push(value);
        say(text);
      });
    type(/\b(past ?)?(exam )?(papers?|pastpapers?)\b|\bpast exams?\b/, 'PAST_PAPER', 'Past papers');
    type(/\bnotes?\b/, 'NOTES', 'Notes');
    type(/\brevision( guides?| books?)?\b/, 'REVISION_GUIDE', 'Revision guides');
    type(/\b(e-?books?|text ?books?|books?)\b/, 'EBOOK', 'E-books');
    type(/\b(videos?|video lessons?|lessons?)\b/, 'VIDEO', 'Video lessons');
    take(/\bfree\b/, () => {
      u.price = 'FREE';
      say('Free');
    });
    for (const [re, slug, name] of SUBJECTS)
      if (
        take(re, () => {
          u.subject = slug;
          say(name);
        })
      )
        break;
    t = t.replace(/\b(uneb|exams?|examinations?|questions?|answers?|materials?|download|pdf|term)\b/g, ' ');
  }

  function place() {
    for (const p of PLACES) {
      const re = new RegExp(`(^| )(?:(?:in|at|near|around) )?${p.text.replace(/-/g, '[- ]')}(?= |$)`);
      if (
        take(re, () => {
          u.withoutPlace = whole.replace(re, ' ').replace(/\s+/g, ' ').trim();
          if (p.district) u.district = p.district;
          else u.area = p.area;
          say(`in ${p.district?.name ?? p.area!.name}`);
        })
      )
        return;
    }
  }
}

/** Which of the three directories a search from the header most likely means. */
export function guessCategory(q: string): Category {
  const t = q.toLowerCase();
  if (/\bschools?\b/.test(t) && !/\bpapers?\b|\bnotes\b/.test(t)) return 'schools';
  const m = understand(q, 'materials');
  if (m.types.length || m.subject || /\b(ple|uce|uace|uneb)\b/.test(t)) return 'materials';
  const i = understand(q, 'institutions');
  if (
    i.awards.length ||
    i.types.some((x) => x !== 'COLLEGE') ||
    /\b(course|programme|nursing|degree)/.test(t)
  )
    return 'institutions';
  return 'schools';
}
