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

writeFileSync(
  new URL('../src/assets/claim-school.json', import.meta.url),
  JSON.stringify({
    v: '5.7.0',
    fr: 30,
    ip: 0,
    op: END,
    w: 320,
    h: 180,
    nm: 'claim-school',
    ddd: 0,
    assets: [],
    layers,
  }) + '\n',
);
