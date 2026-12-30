/**
 * Draws the "Claim / List my school" animation (src/assets/claim-school.json, Lottie): a school rises, its flag waves
 * and a green tick pops up. Our own drawing, so no licence is needed. Run: node scripts/make-claim-lottie.mjs
 * Frames 0-30 are the entrance, 30-150 the loop (claim-animation.tsx plays them so).
 */
import { writeFileSync } from 'node:fs';

const END = 150;
const rgb = (h) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).concat(1);
const still = (k) => ({ a: 0, k });
const ease = { i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } };
/** [[frame, value], …] */
const move = (keys) => ({
  a: 1,
  k: keys.map(([t, v], n) => ({ t, s: Array.isArray(v) ? v : [v], ...(n < keys.length - 1 && ease) })),
});
const fill = (c, o = 100) => ({ ty: 'fl', c: still(rgb(c)), o: still(o), r: 1 });
const line = (c, w) => ({ ty: 'st', c: still(rgb(c)), o: still(100), w: still(w), lc: 2, lj: 2 });
const group = (...it) => ({
  ty: 'gr',
  it: [
    ...it,
    { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) },
  ],
});
const rect = (x, y, w, h, r = 0) => ({
  ty: 'rc',
  p: still([x + w / 2, y + h / 2]),
  s: still([w, h]),
  r: still(r),
});
const oval = (x, y, w, h = w) => ({ ty: 'el', p: still([x, y]), s: still([w, h]) });
const poly = (pts, c = true) => ({ i: pts.map(() => [0, 0]), o: pts.map(() => [0, 0]), v: pts, c });
const path = (pts, c) => ({ ty: 'sh', ks: still(poly(pts, c)) });

let ind = 0;
/** One layer; everything turns and grows round `at`. */
const layer = (nm, at, shapes, { s, r, o, p } = {}) => ({
  ddd: 0,
  ind: ++ind,
  ty: 4,
  nm,
  sr: 1,
  ks: {
    a: still(at),
    p: p ?? still(at),
    s: s ?? still([100, 100]),
    r: r ?? still(0),
    o: o ?? still(100),
  },
  shapes,
  ip: 0,
  op: END,
  st: 0,
  bm: 0,
});
const pop = (from) =>
  move([
    [from, [0, 0]],
    [from + 9, [114, 114]],
    [from + 14, [100, 100]],
    [END, [100, 100]],
  ]);

/** The flag as a ribbon: both long edges bend the same way, back at the start on the last frame. */
const flag = (b) => ({
  v: [
    [161, 20],
    [177, 20 + b],
    [193, 20],
    [193, 36],
    [177, 36 + b],
    [161, 36],
  ],
  i: [
    [0, 0],
    [-5, -b / 2],
    [-5, b / 2],
    [0, 0],
    [5, b / 2],
    [5, -b / 2],
  ],
  o: [
    [5, b / 2],
    [5, b / 2],
    [0, 0],
    [-5, b / 2],
    [-5, -b / 2],
    [0, 0],
  ],
  c: true,
});
const wave = [30, 45, 60, 75, 90, 105, 120, 135, 150];
const flagPath = {
  ty: 'sh',
  ks: { a: 1, k: [0, ...wave].map((t, n) => ({ t, s: [flag(n % 2 ? 4 : -4)], ...ease })) },
};

const star = (x, y, from) => {
  const d = 6;
  const pts = Array.from({ length: 8 }, (_, n) => {
    const q = n % 2 ? d * 0.36 : d;
    return [x + q * Math.sin((n * Math.PI) / 4), y - q * Math.cos((n * Math.PI) / 4)];
  });
  const z = [0, 0];
  const f = [100, 100];
  return layer('star', [x, y], [group(path(pts, true), fill('#f39c32'))], {
    s: move([
      [30, z],
      [from, z],
      [from + 12, f],
      [from + 24, z],
      [from + 48, z],
      [from + 60, f],
      [from + 72, z],
      [END, z],
    ]),
  });
};
const tree = (x, base, k) => {
  const w = 22 * k;
  return layer(
    'tree',
    [x, base],
    [
      group(oval(x, base - 30 * k, w, 34 * k), fill('#2a7a4f')),
      group(oval(x - 3 * k, base - 34 * k, w * 0.5, 18 * k), fill('#43a06e')),
      group(rect(x - 1.5, base - 16 * k, 3, 16 * k, 1), fill('#7a5230')),
    ].map((g, n, all) => all[[1, 0, 2][n]]),
    {
      s: pop(8),
      r: move([
        [30, -2],
        [60, 2],
        [90, -2],
        [120, 2],
        [150, -2],
      ]),
    },
  );
};
const cloud = (x, y, k, drift) =>
  layer(
    'cloud',
    [x, y],
    [
      group(
        oval(x - 12 * k, y, 22 * k, 14 * k),
        oval(x, y - 5 * k, 24 * k, 20 * k),
        oval(x + 13 * k, y, 24 * k, 14 * k),
        fill('#ffffff'),
      ),
    ],
    {
      p: move([
        [0, [x, y]],
        [30, [x, y]],
        [90, [x + drift, y]],
        [150, [x, y]],
      ]),
    },
  );
const windows = [106, 120, 188, 202].map((x) => rect(x, 104, 10, 13, 2));
const lower = [106, 120, 188, 202].map((x) => rect(x, 125, 10, 13, 2));
const rise = move([
  [0, [100, 0]],
  [12, [100, 110]],
  [18, [100, 97]],
  [24, [100, 100]],
  [END, [100, 100]],
]);

const layers = [
  star(250, 34, 40),
  star(206, 40, 52),
  star(256, 78, 64),
  layer(
    'tick',
    [230, 56],
    [
      {
        ...group(
          path(
            [
              [221.5, 56.5],
              [227.5, 62.5],
              [239, 50.5],
            ],
            false,
          ),
          line('#ffffff', 4.5),
        ),
        it: [
          path(
            [
              [221.5, 56.5],
              [227.5, 62.5],
              [239, 50.5],
            ],
            false,
          ),
          {
            ty: 'tm',
            s: still(0),
            e: move([
              [26, 0],
              [34, 100],
              [END, 100],
            ]),
            o: still(0),
            m: 1,
          },
          line('#ffffff', 4.5),
          group().it[0],
        ],
      },
      group(oval(230, 56, 34), fill('#1d8a4a')),
      group(oval(230, 56, 42), fill('#ffffff')),
    ],
    { s: pop(18) },
  ),
  layer('ring', [230, 56], [group(oval(230, 56, 42), line('#1d8a4a', 2.5))], {
    s: move([
      [34, [100, 100]],
      [64, [165, 165]],
      [94, [100, 100]],
      [124, [165, 165]],
      [END, [165, 165]],
    ]),
    o: move([
      [33, 0],
      [34, 70],
      [64, 0],
      [93, 0],
      [94, 70],
      [124, 0],
      [END, 0],
    ]),
  }),
  layer(
    'flag',
    [160, 52],
    [group(flagPath, fill('#f39c32')), group(rect(158.8, 17, 2.4, 40, 1), fill('#0f3f22'))],
    {
      s: move([
        [14, [100, 0]],
        [26, [100, 100]],
        [END, [100, 100]],
      ]),
    },
  ),
  layer(
    'school',
    [160, 150],
    [
      group(rect(151, 124, 18, 26, 3), fill('#f39c32')),
      group(oval(165, 138, 2.4), fill('#ffffff')),
      group(
        path(
          [
            [160, 91],
            [160, 96],
            [164, 98],
          ],
          false,
        ),
        line('#14532d', 1.8),
      ),
      group(oval(160, 95, 17), fill('#ffffff'), line('#14532d', 2)),
      group(
        path(
          [
            [132, 82],
            [160, 55],
            [188, 82],
          ],
          true,
        ),
        fill('#14532d'),
      ),
      group(rect(137, 80, 46, 70), fill('#fffdf7')),
      group(...windows, ...lower, fill('#9fd0ee')),
      group(
        path(
          [
            [94, 97],
            [101, 83],
            [219, 83],
            [226, 97],
          ],
          true,
        ),
        fill('#1f6b3f'),
      ),
      group(rect(99, 95, 122, 55), fill('#f3e7cf')),
    ],
    { s: rise },
  ),
  tree(80, 152, 1),
  tree(244, 153, 1.15),
  tree(62, 154, 0.75),
  layer(
    'path',
    [160, 160],
    [
      group(
        path(
          [
            [153, 150],
            [167, 150],
            [178, 180],
            [142, 180],
          ],
          true,
        ),
        fill('#f7ecd6'),
      ),
    ],
  ),
  layer('hill', [160, 200], [group(oval(160, 200, 420, 104), fill('#8fcfa6'))]),
  cloud(52, 44, 1, 10),
  cloud(278, 92, 0.8, -8),
  layer(
    'sun',
    [104, 38],
    [group(oval(104, 38, 24), fill('#ffc46e')), group(oval(104, 38, 38), fill('#ffc46e', 35))],
    {
      s: move([
        [30, [100, 100]],
        [90, [112, 112]],
        [150, [100, 100]],
      ]),
    },
  ),
];

const save = (name, layers) =>
  writeFileSync(
    new URL(`../src/assets/${name}.json`, import.meta.url),
    JSON.stringify({
      v: '5.7.0',
      fr: 30,
      ip: 0,
      op: END,
      w: 320,
      h: 180,
      nm: name,
      ddd: 0,
      assets: [],
      layers,
    }) + '\n',
  );
save('claim-school', layers);

/** "Is this your school?": a page, the hand taps CLAIM, the button turns green with a tick. */
const seen = (from, to) =>
  move([
    [0, 0],
    [from, 0],
    [from + 5, 100],
    [to, 100],
    [to + 6, 0],
    [END, 0],
  ]);
const TAP = 64;
const DONE = 134;
const btn = [160, 131];
const press = move([
  [30, [100, 100]],
  [TAP - 4, [100, 100]],
  [TAP, [92, 92]],
  [TAP + 7, [106, 106]],
  [TAP + 12, [100, 100]],
  [END, [100, 100]],
]);
/** CLAIM, drawn: no font has to load. */
const word = [
  [
    [8, 2],
    [6, 0],
    [2, 0],
    [0, 2],
    [0, 8],
    [2, 10],
    [6, 10],
    [8, 8],
  ],
  [
    [13, 0],
    [13, 10],
    [19, 10],
  ],
  [
    [22, 10],
    [26, 0],
    [30, 10],
  ],
  [
    [23.6, 6.6],
    [28.4, 6.6],
  ],
  [
    [34.5, 0],
    [34.5, 10],
  ],
  [
    [39, 10],
    [39, 0],
    [43.5, 6],
    [48, 0],
    [48, 10],
  ],
].map((l) =>
  path(
    l.map(([x, y]) => [x + btn[0] - 24, y + btn[1] - 5]),
    false,
  ),
);
const bit = (dx, dy, c, n) =>
  layer('bit', btn, [group(rect(btn[0] - 3, btn[1] - 3, 6, 6, n % 2 ? 3 : 1), fill(c))], {
    p: move([
      [TAP, btn],
      [TAP + 22, [btn[0] + dx, btn[1] + dy]],
      [END, [btn[0] + dx, btn[1] + dy + 10]],
    ]),
    r: move([
      [TAP, 0],
      [TAP + 30, 160],
    ]),
    o: move([
      [TAP, 0],
      [TAP + 2, 100],
      [TAP + 18, 100],
      [TAP + 32, 0],
      [END, 0],
    ]),
  });
const hand = [
  [0, 0],
  [0, 19],
  [4.6, 15],
  [7.8, 22.4],
  [11.4, 20.8],
  [8.3, 13.6],
  [14.4, 13],
].map(([x, y]) => [x + 160, y + 130]);
const card = move([
  [0, [0, 0]],
  [12, [106, 106]],
  [18, [98, 98]],
  [24, [100, 100]],
  [END, [100, 100]],
]);
const tickPts = [
  [150, 131],
  [157, 138],
  [170, 124.5],
];
save('claim-page', [
  layer('hand', [160, 130], [group(path(hand, true), fill('#1c2733'), line('#ffffff', 2.5))], {
    p: move([
      [0, [262, 196]],
      [30, [262, 170]],
      [TAP - 8, [178, 134]],
      [TAP + 20, [178, 134]],
      [TAP + 44, [262, 170]],
      [END, [262, 170]],
    ]),
    s: move([
      [TAP - 6, [100, 100]],
      [TAP, [84, 84]],
      [TAP + 7, [100, 100]],
      [END, [100, 100]],
    ]),
  }),
  ...[
    [-78, -34, '#f39c32'],
    [-52, -58, '#1d8a4a'],
    [-18, -46, '#22488f'],
    [24, -60, '#f39c32'],
    [56, -44, '#d9564a'],
    [82, -26, '#1d8a4a'],
  ].map(([x, y, c], n) => bit(x, y, c, n)),
  layer('tick', btn, [group(path(tickPts, false), line('#ffffff', 4.5))], {
    s: press,
    o: seen(TAP + 4, DONE),
  }),
  layer('green', btn, [group(rect(108, 118, 104, 26, 13), fill('#1d8a4a'))], {
    s: press,
    o: seen(TAP, DONE),
  }),
  layer('ring', btn, [group(rect(108, 118, 104, 26, 13), line('#1d8a4a', 2.5))], {
    s: move([
      [TAP, [100, 100]],
      [TAP + 26, [128, 170]],
      [END, [128, 170]],
    ]),
    o: move([
      [TAP - 1, 0],
      [TAP, 80],
      [TAP + 26, 0],
      [END, 0],
    ]),
  }),
  layer(
    'claim',
    btn,
    [group(...word, line('#094a0b', 2.3)), group(rect(108, 118, 104, 26, 13), fill('#f39c32'))],
    {
      s: move([
        [12, [0, 0]],
        [22, [110, 110]],
        [28, [100, 100]],
        [TAP - 4, [100, 100]],
        [TAP, [92, 92]],
        [TAP + 7, [106, 106]],
        [TAP + 12, [100, 100]],
        [END, [100, 100]],
      ]),
    },
  ),
  layer(
    'page',
    [160, 90],
    [
      group(rect(115, 57, 7, 9, 1), fill('#ffffff')),
      group(
        path(
          [
            [104, 52],
            [118.5, 41],
            [133, 52],
          ],
          true,
        ),
        rect(107, 52, 23, 14, 1),
        fill('#ffffff'),
      ),
      group(rect(94, 32, 49, 42, 10), fill('#14532d')),
      group(rect(152, 38, 70, 9, 4.5), fill('#1c2733')),
      group(rect(152, 54, 48, 7, 3.5), fill('#c5d0db')),
      ...[0, 1, 2, 3, 4].map((n) => group(oval(156 + n * 11, 69, 7), fill(n < 4 ? '#f39c32' : '#e3e8ee'))),
      group(rect(94, 84, 132, 7, 3.5), fill('#e3e8ee')),
      group(rect(94, 97, 92, 7, 3.5), fill('#e3e8ee')),
      group(rect(80, 20, 160, 136, 14), fill('#ffffff')),
      group(rect(80, 24, 160, 136, 14), fill('#14532d', 12)),
    ],
    { s: card },
  ),
  cloud(42, 52, 1, 9),
  cloud(284, 60, 0.85, -8),
  layer('hill', [160, 200], [group(oval(160, 200, 440, 84), fill('#8fcfa6'))]),
]);
