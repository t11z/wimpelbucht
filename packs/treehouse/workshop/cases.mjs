/*
 * What one sees of Suri's cases: her signs with a number, a trace for everything that can give somebody away, and what has
 * gone. Where the traces lie is in island.mjs, and who has taken what, and why, is in texts.txt.
 *
 *   node packs/treehouse/workshop/cases.mjs && npx biome check --write packs/treehouse
 *
 * A trace reaches half a metre to every side. Any of them may lie on the meadow or on a deck, so whatever grows does so in a
 * pot, and whatever leaves prints does so in sand that Suri has brought along.
 */
import { ball, group, limb, near, out, slab, stake, words } from './shapes.mjs';

const RAD = Math.PI / 180;
const hose = (path, r, tone, more = {}) => ({
  shape: 'sweep',
  path: path.map((p) => p.map((v) => near(v))),
  r,
  fine: 6,
  rows: 10,
  tone,
  ...more,
});
const turned = (profile, tone, at = [0, 0, 0], fine = 18, more = {}) => ({
  shape: 'turned',
  profile: profile.map(([r, y]) => [near(r), near(y)]),
  fine,
  tone,
  at,
  ...more,
});
const ring = (r, thick, tone, at, more = {}) => ({ shape: 'ring', r, thick, fine: 16, sides: 5, tone, at, ...more });
const plate = (path, thick, tone, at, more = {}) => ({ shape: 'plate', path, thick, fine: 6, tone, at, ...more });
/** Something thin that lies along x, or almost. */
const strip = (path, wide, thick, tone, rows = 16) => ({
  shape: 'band',
  path: path.map((p) => p.map((v) => near(v))),
  wide,
  thick,
  across: [0, 0, 1],
  fine: 4,
  rows,
  tone,
});
const around = (turn, far) => [near(Math.sin(turn * RAD) * far), near(Math.cos(turn * RAD) * far)];
const many = (count, one) => Array.from({ length: count }, (_, n) => one(n));
/** An outline that is round where it only has corners: so many steps from each of its points to the next. */
const bent = (profile, steps) =>
  profile.flatMap((to, n) => {
    if (!n) return [to];
    const [before, from, after] = [profile[n - 2] ?? profile[n - 1], profile[n - 1], profile[n + 1] ?? to];
    return many(steps, (k) => {
      const t = (k + 1) / steps;
      return to.map(
        (_, i) =>
          0.5 *
          (2 * from[i] +
            (to[i] - before[i]) * t +
            (2 * before[i] - 5 * from[i] + 4 * to[i] - after[i]) * t ** 2 +
            (3 * from[i] - before[i] - 3 * to[i] + after[i]) * t ** 3),
      );
    });
  });

/* ------------------------------------------------------------------ the signs */

const LEANS = 19;
for (const n of [1, 2, 3])
  out(`case-${n}`, {
    parts: [
      slab([0.24, 0.31, 0.016], 'sign', [0, 0.143, 0.052], { turn: [-LEANS, 0, 0] }),
      slab([0.24, 0.31, 0.016], 'sign', [0, 0.143, -0.052], { turn: [LEANS, 0, 0] }),
      words(String(n), [0.2, 0.25], 0.21, 'ink', [0, 0.145, 0.0625], { turn: [-LEANS, 0, 0] }),
      words(String(n), [0.2, 0.25], 0.21, 'ink', [0, 0.145, -0.0625], { turn: [LEANS, 180, 0] }),
    ],
  });

/* ------------------------------------------------------------------ sand that one can read */

const HEAP = { deep: 0.74, line: [0.45, 0.41, 0.22, 0], high: [-0.05, 0.012, 0.034, 0.04] };
const sand = () =>
  turned(
    HEAP.line.map((r, n) => [r, HEAP.high[n]]),
    'cream',
    [0, 0, 0],
    26,
    { scale: [1, 1, HEAP.deep] },
  );
/** How high the sand is there. */
function heap(x, z) {
  const r = Math.hypot(x, z / HEAP.deep);
  const n = HEAP.line.findIndex((far) => far <= r);
  if (n <= 0) return n ? HEAP.high.at(-1) : HEAP.high[0];
  const k = (HEAP.line[n - 1] - r) / (HEAP.line[n - 1] - HEAP.line[n]);
  return HEAP.high[n - 1] + (HEAP.high[n] - HEAP.high[n - 1]) * k;
}
const upon = (x, z, more = 0.003) => [x, heap(x, z) + more, z];

/** Somebody has come across on foot. */
out('trace-walks', {
  parts: [
    sand(),
    strip(
      many(17, (n) => {
        const x = (n / 16 - 0.5) * 0.82;
        return upon(x, 0.075 * Math.sin(x * 13 + 0.6), 0.001);
      }),
      0.024,
      0.006,
      'earth',
      34,
    ),
  ],
});

/** Nobody has: it is as smooth as the rake has left it. */
out('trace-flies', {
  parts: [
    sand(),
    ...many(7, (n) => {
      const z = (n - 3) * 0.078;
      const far = 0.4 * Math.sqrt(1 - (z / (0.41 * HEAP.deep)) ** 2);
      return hose(
        [-1, -0.5, 0, 0.5, 1].map((k) => upon(k * far, z, -0.001)),
        0.0075,
        'cream-deep',
        { fine: 4, rows: 6, open: true },
      );
    }),
    group(
      [0.27, 0.05, 0.33],
      [
        stake([-0.2, 0.005, 0], [0.12, 0.03, 0], [0.012, 0.012], 'fox', 6),
        slab([0.024, 0.024, 0.2], 'fox-deep', [-0.2, 0.005, 0]),
        ...many(5, (n) =>
          stake([-0.2, 0.01, (n - 2) * 0.042], [-0.21, -0.045, (n - 2) * 0.042], [0.007, 0.005], 'fox-deep', 4),
        ),
      ],
      { turn: [0, 38, 0] },
    ),
  ],
});

/* ------------------------------------------------------------------ what is open when */

/** A plant in a pot. One flower of it has been bent, and that one is open. stem: from the pot up to the flower. */
const potted = ({ stem, flower, buds, leaves }) => [
  turned(
    [
      [0.085, -0.03],
      [0.095, 0],
      [0.125, 0.15],
      [0.143, 0.155],
      [0.143, 0.195],
      [0.12, 0.195],
      [0.118, 0.17],
    ],
    'tile',
    [0, 0, 0],
    16,
  ),
  turned(
    [
      [0.12, 0.168],
      [0, 0.18],
    ],
    'nut-deep',
    [0, 0, 0],
    12,
  ),
  hose(stem, 0.012, 'leaf-deep', { fine: 5, rows: 16, open: true }),
  ...flower,
  ...buds.flatMap(([foot, head, r, bud]) => [
    hose(
      [foot, [(foot[0] + head[0]) / 2 + 0.01, (foot[1] + head[1]) / 2, (foot[2] + head[2]) / 2], head],
      0.009,
      'leaf-deep',
      {
        fine: 4,
        rows: 6,
        open: true,
      },
    ),
    ball(r, bud, [head[0], near(head[1] + r[1] * 0.6), head[2]], 8),
    ball(
      [near(r[0] * 1.05), near(r[1] * 0.55), near(r[2] * 1.05)],
      'leaf',
      [head[0], near(head[1] + r[1] * 0.1), head[2]],
      7,
    ),
  ]),
  ...leaves.map(([at, turn]) => ({ ...ball([0.075, 0.009, 0.028], 'leaf', at, 7), turn })),
];
/** The evening primrose only opens in the evening. */
out('trace-night', {
  parts: potted({
    stem: [
      [0.01, 0.16, 0.01],
      [0.02, 0.36, 0.02],
      [0.03, 0.47, 0.04],
      [0.09, 0.45, 0.09],
      [0.15, 0.36, 0.14],
    ],
    flower: [
      group(
        [0.16, 0.335, 0.155],
        [
          ...[45, 135, 225, 315].map((turn) => {
            const [x, y] = around(turn, 0.062);
            return { ...ball([0.068, 0.058, 0.012], 'primrose', [x, y, 0], 9), turn: [0, 0, -turn] };
          }),
          ball([0.024, 0.024, 0.02], 'soup', [0, 0, 0.014], 8),
        ],
        { turn: [22, 24, -14] },
      ),
    ],
    buds: [
      [[-0.03, 0.16, -0.02], [-0.07, 0.56, -0.05], [0.022, 0.055, 0.022], 'primrose'],
      [[-0.02, 0.16, 0.02], [-0.11, 0.42, 0.03], [0.02, 0.05, 0.02], 'primrose'],
    ],
    leaves: [
      [
        [-0.09, 0.27, 0.03],
        [0, 10, 28],
      ],
      [
        [0.08, 0.25, 0.05],
        [0, -30, -26],
      ],
      [
        [-0.1, 0.38, -0.05],
        [0, 40, 30],
      ],
      [
        [0.07, 0.36, -0.01],
        [0, 20, -30],
      ],
    ],
  }),
});
/** And daisies shut as soon as it gets dark. */
out('trace-day', {
  parts: potted({
    stem: [
      [0.01, 0.16, 0.01],
      [0.0, 0.32, 0.02],
      [0.02, 0.43, 0.04],
      [0.08, 0.42, 0.1],
      [0.13, 0.35, 0.15],
    ],
    flower: [
      group(
        [0.14, 0.33, 0.165],
        [
          ...many(12, (n) => {
            const [x, y] = around(n * 30, 0.075);
            return { ...ball([0.0165, 0.052, 0.007], 'white', [x, y, 0], 6), turn: [0, 0, -n * 30] };
          }),
          ball([0.034, 0.034, 0.022], 'brass', [0, 0, 0.006], 12),
        ],
        { turn: [26, 22, 0] },
      ),
    ],
    buds: [
      [[-0.03, 0.16, -0.02], [-0.07, 0.5, -0.04], [0.026, 0.045, 0.026], 'white'],
      [[-0.02, 0.16, 0.02], [-0.12, 0.38, 0.04], [0.024, 0.04, 0.024], 'white'],
    ],
    leaves: [
      [
        [-0.08, 0.2, 0.06],
        [0, 30, 16],
      ],
      [
        [0.08, 0.205, 0.05],
        [0, -30, -14],
      ],
      [
        [-0.07, 0.2, -0.06],
        [0, -30, 18],
      ],
      [
        [0.03, 0.205, 0.1],
        [0, 80, -12],
      ],
    ],
  }),
});

/* ------------------------------------------------------------------ lamps */

/** One that is on, whatever time it is. */
const lamp = (at, turn, tone, deep) =>
  group(
    at,
    [
      turned(
        [
          [0.098, 0],
          [0.11, 0.02],
          [0.1, 0.05],
          [0, 0.05],
        ],
        tone,
        [0, 0, 0],
        14,
      ),
      turned(
        [
          [0.07, 0.05],
          [0.092, 0.13],
          [0.07, 0.225],
          [0, 0.23],
        ],
        'firefly',
        [0, 0, 0],
        14,
      ),
      turned(
        [
          [0.075, 0.222],
          [0.12, 0.222],
          [0.05, 0.29],
          [0.02, 0.32],
          [0, 0.322],
        ],
        tone,
        [0, 0, 0],
        14,
      ),
      ...[45, 135, 225, 315].map((degrees) => {
        const [x, z] = around(degrees, 0.098);
        return stake([x, 0.04, z], [x, 0.23, z], [0.008, 0.008], deep, 4);
      }),
      ring(0.034, 0.008, 'brass', [0, 0.35, 0], { fine: 12, sides: 4 }),
    ],
    { turn: [0, turn, 0] },
  );
out('trace-light', {
  parts: [lamp([-0.13, 0, -0.03], 10, 'fox', 'fox-deep'), lamp([0.16, 0, 0.09], 35, 'teal', 'teal-deep')],
});

/** Somebody did not want it to be on. What still gets out does so at the bottom. */
out('trace-dark', {
  parts: [
    turned(
      [
        [0.098, 0],
        [0.11, 0.02],
        [0.1, 0.05],
        [0, 0.05],
      ],
      'fox',
      [0, 0, 0],
      14,
    ),
    turned(
      [
        [0.085, 0.05],
        [0.095, 0.13],
        [0, 0.14],
      ],
      'firefly',
      [0, 0, 0],
      14,
    ),
    // It has to go somewhere.
    turned(
      [
        [0.23, -0.02],
        [0.2, 0.006],
        [0, 0.01],
      ],
      'firefly',
      [0.01, 0, 0],
      16,
    ),
    group(
      [0.01, 0.1, 0],
      [
        turned(
          [
            [0.15, 0.03],
            [0.165, 0],
            [0.175, 0.008],
            [0.17, 0.03],
            [0.16, 0.034],
            [0.127, 0.27],
            [0.118, 0.285],
            [0.112, 0.27],
            [0, 0.268],
          ],
          'tile-blue',
          [0, 0, 0],
          20,
        ),
        ...[0.1, 0.2].map((y) =>
          ring(near(0.163 - (y - 0.03) * 0.14), 0.006, 'teal', [0, y, 0], { fine: 20, sides: 4, turn: [90, 0, 0] }),
        ),
        // Its handle has fallen to the front.
        ring(0.168, 0.008, 'nut', [0, 0.012, 0.02], { fine: 16, sides: 4, arc: 180, turn: [70, 0, 0] }),
      ],
      { turn: [0, 0, 7] },
    ),
  ],
});

/* ------------------------------------------------------------------ what everybody has who lives there */

/** The song that nobody gets out of their head, on a stand. */
out('trace-song', {
  parts: [
    ...[0, 120, 240].map((turn) => {
      const [x, z] = around(turn, 0.21);
      return stake([0, 0.17, -0.03], [x, -0.02, near(z - 0.03)], [0.012, 0.01], 'nut-deep', 5);
    }),
    stake([0, 0.15, -0.03], [0, 0.5, -0.03], [0.014, 0.012], 'nut-deep', 6),
    group(
      [0, 0.52, 0],
      [
        slab([0.5, 0.36, 0.014], 'nut', [0, 0, -0.012]),
        slab([0.46, 0.32, 0.006], 'white', [0, 0, 0], { edge: 0.002 }),
        slab([0.52, 0.03, 0.05], 'nut', [0, -0.18, 0.012]),
        ...many(5, (n) =>
          stake(
            [-0.2, near(0.064 - n * 0.032), 0.004],
            [0.2, near(0.064 - n * 0.032), 0.004],
            [0.0022, 0.0022],
            'ink',
            3,
          ),
        ),
        // Cuckoo, cuckoo.
        ...[
          [-0.145, 0.048],
          [-0.07, -0.016],
          [0.03, 0.048],
          [0.105, -0.016],
          [0.18, 0.016],
        ].flatMap(([x, y]) => [
          { ...ball([0.019, 0.0135, 0.005], 'ink', [x, y, 0.005], 8), turn: [0, 0, 24] },
          stake([near(x + 0.016), y, 0.006], [near(x + 0.016), near(y + 0.09), 0.006], [0.0028, 0.0028], 'ink', 3),
        ]),
      ],
      { turn: [-24, 0, 0] },
    ),
  ],
});

/** A scarf that somebody has had for supper. Its stripes hang from a rail. */
const HOLES = [
  [[-0.05, 0.02, 0.034]],
  [
    [0.055, -0.01, 0.03],
    [-0.07, 0.03, 0.02],
  ],
  [[-0.01, 0, 0.042]],
  [
    [0.07, 0.02, 0.022],
    [-0.055, -0.02, 0.028],
  ],
];
/** A stripe with holes in it. An outline is one line, so the stripe is cut through the middle of every hole. */
const STRIPE = [0.13, 0.06];
function pieces(holes) {
  const [wide, high] = STRIPE;
  const cuts = [[-wide], ...[...holes].sort(([a], [b]) => a - b), [wide]];
  return cuts.slice(1).map(([right, y, r], n) => {
    const [left, v, q] = cuts[n];
    const bite = r ? `L${right} ${near(y - r)}A${r} ${r} 0 0 0 ${right} ${near(y + r)}` : '';
    const other = q ? `L${left} ${near(v + q)}A${q} ${q} 0 0 0 ${left} ${near(v - q)}` : '';
    return `M${left} ${-high}L${right} ${-high}${bite}L${right} ${high}L${left} ${high}${other}Z`;
  });
}
out('trace-holes', {
  parts: [
    ...[-0.2, 0.2].flatMap((x) => [
      stake([x, -0.06, 0], [x, 0.66, 0], [0.018, 0.016], 'post', 6),
      stake([x, 0.02, -0.12], [x, 0.02, 0.12], [0.014, 0.014], 'post', 5),
    ]),
    stake([-0.27, 0.62, 0], [0.27, 0.62, 0], [0.014, 0.014], 'post', 6),
    // Over the rail, and down behind it.
    slab([0.27, 0.05, 0.05], 'berry', [0, 0.625, 0], { round: 0.02, edge: 0.02 }),
    slab([0.26, 0.09, 0.014], 'berry', [0, 0.585, -0.024], { round: 0.004, edge: 0.005 }),
    ...HOLES.flatMap((all, n) =>
      pieces(all).map((path) =>
        plate(path, 0.014, n % 2 ? 'berry' : 'cream', [near((n % 2 ? 1 : -1) * 0.002), near(0.55 - n * 0.118), 0.026], {
          fine: 5,
        }),
      ),
    ),
    ...many(7, (n) =>
      stake([near((n - 3) * 0.04), 0.14, 0.026], [near((n - 3) * 0.043), 0.075, 0.03], [0.007, 0.005], 'cream', 4),
    ),
  ],
});

/** Somebody has bitten into a board. */
const curl = (x, z, turn, r) =>
  group(
    [x, near(r + 0.004), z],
    [
      {
        shape: 'band',
        path: many(8, (n) => [
          near(Math.cos(n * 0.95) * r * (1 - n * 0.06)),
          near(Math.sin(n * 0.95) * r * (1 - n * 0.06)),
          0,
        ]),
        wide: 0.016,
        thick: 0.0025,
        across: [0, 0, 1],
        fine: 3,
        rows: 12,
        tone: 'plank-pale',
      },
    ],
    { turn: [0, turn, 0] },
  );
out('trace-sawdust', {
  parts: [
    turned(
      [
        [0.3, -0.04],
        [0.26, 0.012],
        [0.14, 0.075],
        [0.05, 0.12],
        [0, 0.125],
      ],
      'cut',
      [-0.1, 0, 0.02],
      18,
      { scale: [1, 1, 0.8] },
    ),
    turned(
      [
        [0.15, -0.04],
        [0.12, 0.012],
        [0.05, 0.05],
        [0, 0.055],
      ],
      'cut',
      [0.24, 0, 0.16],
      14,
    ),
    // Whoever bites like that has only one tooth, and a good one.
    group(
      [0.03, 0.12, -0.04],
      [
        plate(
          'M-0.26 0.075L-0.26 -0.075L-0.1 -0.075A0.05 0.05 0 0 0 0 -0.075A0.045 0.045 0 0 0 0.09 -0.075L0.13 -0.075A0.062 0.062 0 0 0 0.2 -0.02A0.075 0.075 0 0 0 0.16 0.075Z',
          0.03,
          'plank',
          [0, 0, 0],
          { edge: 0.004, fine: 5 },
        ),
      ],
      { turn: [-38, 6, -10] },
    ),
    curl(-0.33, 0.2, 30, 0.034),
    curl(0.08, 0.27, -50, 0.04),
    curl(0.35, 0.02, 80, 0.03),
    curl(-0.02, 0.34, 10, 0.026),
    ...[
      [-0.38, 0.06],
      [-0.2, 0.31],
      [0.2, 0.33],
      [0.38, 0.18],
      [0.3, -0.12],
      [-0.33, -0.18],
    ].map(([x, z], n) => ball([0.017, 0.012, 0.014], n % 2 ? 'plank-pale' : 'cut', [x, 0.008, z], 5)),
  ],
});

/** It has been like this since last night. */
out('trace-upside', {
  parts: [
    stake([0, -0.12, -0.02], [0, 0.66, -0.02], [0.03, 0.026], 'post', 8),
    group(
      [0, 0.44, 0.02],
      [
        slab([0.58, 0.32, 0.035], 'plank-pale', [0, 0, 0]),
        words('HIER IST', [0.52, 0.12], 0.095, 'ink', [0, 0.08, 0.019]),
        words('OBEN', [0.3, 0.12], 0.11, 'ink', [-0.1, -0.055, 0.019]),
        // It shows up, or it has done so.
        plate(
          'M0 -0.075L0.05 -0.01L0.02 -0.01L0.02 0.07L-0.02 0.07L-0.02 -0.01L-0.05 -0.01Z',
          0.006,
          'berry',
          [0.17, -0.055, 0.02],
        ),
        ball([0.012, 0.012, 0.008], 'brass', [0, 0.135, 0.019], 7),
      ],
      { turn: [0, 0, 176] },
    ),
  ],
});

/** Crumbs, one like the other, and Suri has laid a ruler beside them. */
out('trace-queue', {
  parts: [
    ...many(11, (n) =>
      ball([0.02, 0.015, 0.018], n % 3 === 1 ? 'cookie' : 'nut', [near((n - 5) * 0.082), 0.012, -0.05], 6),
    ),
    slab([0.88, 0.012, 0.07], 'sign', [0, 0.008, 0.07], { round: 0.004, edge: 0.003 }),
    ...many(11, (n) =>
      stake(
        [near((n - 5) * 0.082), 0.0155, 0.038],
        [near((n - 5) * 0.082), 0.0155, n % 5 ? 0.058 : 0.074],
        [0.0035, 0.0035],
        'ink',
        3,
      ),
    ),
  ],
});

/** Somebody has had a rest here who shines. */
out('trace-glow', {
  parts: [
    ball([0.27, 0.2, 0.22], 'stone', [0, 0.1, 0], 16),
    ball([0.13, 0.09, 0.12], 'stone', [0.27, 0.05, 0.12], 11),
    ball([0.08, 0.06, 0.07], 'stone', [-0.29, 0.03, 0.12], 9),
    ...[-1, 1].map((s) => ({
      ...ball([0.062, 0.022, 0.082], 'firefly', [near(s * 0.064), 0.286, 0.06], 12),
      turn: [20, 0, near(s * -13)],
    })),
    // And that is how somebody gets up again.
    { ...ball([0.03, 0.012, 0.036], 'firefly', [0.29, 0.135, 0.15], 8), turn: [14, 0, -8] },
    ball([0.018, 0.006, 0.018], 'firefly', [0.1, 0.004, 0.34], 7),
    ball([0.014, 0.006, 0.014], 'firefly', [0.2, 0.004, 0.38], 7),
  ],
});

/** Suri has put up a flag for every hour. */
const flag = (x, text) =>
  group(
    [x, 0, -0.075],
    [
      stake([0, -0.04, 0], [0, 0.26, 0], [0.007, 0.006], 'nut-deep', 5),
      slab([0.17, 0.095, 0.008], 'white', [0.085, 0.21, 0], { edge: 0.002, round: 0.004 }),
      words(text, [0.15, 0.08], 0.055, 'ink', [0.086, 0.21, 0.0052]),
    ],
    { turn: [0, 0, near(x * -8)] },
  );
out('trace-slime', {
  parts: [
    strip(
      many(9, (n) => [(n / 8 - 0.5) * 0.96, 0.008, 0.045]),
      [0.03, 0.058, 0.062, 0.055, 0.064, 0.06, 0.066],
      0.007,
      'slime',
      28,
    ),
    flag(-0.32, '9 Uhr'),
    flag(-0.08, '10 Uhr'),
    flag(0.16, '11 Uhr'),
  ],
});

/* ------------------------------------------------------------------ what has gone */

/** Zipp's stopwatch, which is red so that it goes faster. */
out('gone-watch', {
  parts: [
    group(
      [0, 0.24, 0],
      [
        turned(
          [
            [0, -0.045],
            [0.2, -0.045],
            [0.235, -0.02],
            [0.235, 0.02],
            [0.2, 0.045],
            [0.19, 0.03],
            [0, 0.03],
          ],
          'berry',
          [0, 0, 0],
          30,
          { turn: [90, 0, 0] },
        ),
        ball([0.19, 0.19, 0.012], 'white', [0, 0, 0.03], 24),
        ...many(12, (n) => {
          const [[a, b], [c, d]] = [around(n * 30, n % 3 ? 0.155 : 0.135), around(n * 30, 0.172)];
          return stake([a, b, 0.04], [c, d, 0.038], [0.006, 0.006], 'ink', 4);
        }),
        stake([0, 0, 0.046], [0.075, 0.085, 0.046], [0.011, 0.007], 'ink', 5),
        stake([0.02, -0.035, 0.05], [-0.075, 0.13, 0.05], [0.007, 0.005], 'fox', 5),
        ball([0.02, 0.02, 0.012], 'ink', [0, 0, 0.046], 9),
        // What one presses, and what one presses to do it again.
        stake([0, 0.22, 0], [0, 0.29, 0], [0.028, 0.028], 'brass', 9),
        ball([0.044, 0.026, 0.044], 'brass', [0, 0.3, 0], 12),
        stake([0.15, 0.16, 0], [0.19, 0.2, 0], [0.018, 0.018], 'brass', 7),
        ball([0.026, 0.026, 0.026], 'brass', [0.197, 0.207, 0], 9),
      ],
      { turn: [0, 0, -5] },
    ),
  ],
});

/** The left one, which brings luck. The right one only comes along. */
out('gone-sock', {
  parts: [
    hose(
      [
        [-0.06, 0.6, 0],
        [-0.065, 0.42, 0],
        [-0.055, 0.22, 0],
        [-0.03, 0.115, 0],
        [0.07, 0.085, 0],
        [0.2, 0.085, 0],
      ],
      [0.088, 0.086, 0.084, 0.094, 0.082, 0.082],
      { along: 'y', tones: ['white', 'teal', 'white', 'teal', 'white'], at: [0.21, 0.27, 0.44, 0.5] },
      { fine: 16, rows: 34, open: true },
    ),
    ball([0.075, 0.08, 0.082], 'teal', [0.225, 0.085, 0], 14),
    ball([0.075, 0.08, 0.088], 'teal', [-0.045, 0.09, 0], 14),
    ring(0.088, 0.02, 'teal', [-0.06, 0.59, 0], { fine: 18, sides: 7, turn: [90, 0, 0] }),
    ball([0.088, 0.006, 0.088], 'teal-deep', [-0.06, 0.6, 0], 14),
    // It says 1, and it has only one mend.
    plate(
      'M-0.012 0.05L-0.012 -0.025L-0.03 -0.012L-0.03 -0.034L0.002 -0.055L0.012 -0.055L0.012 0.05Z',
      0.012,
      'berry',
      [-0.062, 0.36, 0.087],
    ),
  ],
});

/** Without it the soup is always in a hurry. It leans, so that one sees all of it. */
out('gone-lid', {
  parts: [
    group(
      [0, 0.255, 0],
      [
        turned(
          [
            [0, -0.006],
            [0.24, -0.006],
            [0.255, 0.006],
            [0.24, 0.03],
            [0.21, 0.05],
            [0.1, 0.085],
            [0, 0.095],
          ],
          'fox',
          [0, 0, 0],
          30,
        ),
        ring(0.232, 0.013, 'fox-deep', [0, 0.018, 0], { fine: 30, sides: 6, turn: [90, 0, 0] }),
        stake([0, 0.08, 0], [0, 0.13, 0], [0.018, 0.018], 'brass', 8),
        ball([0.05, 0.03, 0.05], 'brass', [0, 0.145, 0], 14),
      ],
      { turn: [68, 0, 12] },
    ),
  ],
});

/** The flag from the corner of the pitch, on which there is only one corner. */
out('gone-flag', {
  parts: [
    ball([0.13, 0.05, 0.12], 'leaf', [0, 0.012, 0], 14),
    stake([0, 0.02, 0], [0.02, 0.9, 0], [0.018, 0.016], 'plank-pale', 9),
    ball(0.028, 'brass', [0.02, 0.915, 0], 10),
    ...many(3, (row) =>
      many(4, (n) =>
        slab(
          [0.105, 0.088, 0.012],
          (row + n) % 2 ? 'white' : 'berry',
          [
            near(0.082 + n * 0.103),
            near(0.83 - row * 0.086 + Math.sin(n * 1.5) * 0.013),
            near(Math.sin(n * 1.4) * 0.024),
          ],
          {
            round: 0.002,
            edge: 0.002,
            turn: [0, near(Math.cos(n * 1.4) * -16, 1), 0],
          },
        ),
      ),
    ).flat(),
  ],
});

/** Suri's pot. The tea was still in there. */
out('gone-pot', {
  parts: [
    turned(
      [
        [0, 0],
        ...bent(
          [
            [0.115, 0],
            [0.19, 0.075],
            [0.205, 0.15],
            [0.165, 0.24],
            [0.105, 0.288],
          ],
          4,
        ),
        [0.1, 0.3],
        [0, 0.3],
      ],
      'dusk',
      [0, 0, 0],
      26,
    ),
    turned(
      [
        [0.115, 0.29],
        [0.115, 0.305],
        [0.08, 0.335],
        [0, 0.35],
      ],
      'dusk-deep',
      [0, 0, 0],
      20,
    ),
    ball([0.032, 0.03, 0.032], 'brass', [0, 0.37, 0], 12),
    hose(
      [
        [0.16, 0.1, 0],
        [0.26, 0.14, 0],
        [0.3, 0.23, 0],
        [0.345, 0.28, 0],
      ],
      [0.048, 0.036, 0.027, 0.023],
      'dusk',
      { fine: 12, rows: 12 },
    ),
    hose(
      [
        [-0.16, 0.24, 0],
        [-0.27, 0.27, 0],
        [-0.32, 0.18, 0],
        [-0.27, 0.09, 0],
        [-0.18, 0.08, 0],
      ],
      0.02,
      'dusk-deep',
      { fine: 9, rows: 18 },
    ),
    // It is hers.
    ball([0.042, 0.035, 0.012], 'cream', [0, 0.125, 0.202], 12),
    ...[
      [-0.05, 0.175],
      [-0.018, 0.19],
      [0.018, 0.19],
      [0.05, 0.175],
    ].map(([x, y]) => ball([0.014, 0.018, 0.01], 'cream', [x, y, near(0.2 - Math.abs(x) * 0.1)], 9)),
  ],
});

/** Her second hat. It used to hang where one could see it, so that everybody thought she was below it. */
out('gone-hat', {
  parts: [
    turned(
      [
        [0, 0.05],
        ...bent(
          [
            [0.2, 0.05],
            [0.212, 0.12],
            [0.18, 0.215],
            [0.11, 0.28],
            [0, 0.3],
          ],
          3,
        ),
      ],
      { checks: ['tweed', 'tweed-deep'], size: 0.055 },
      [0, 0, 0],
      36,
      { scale: [1, 1, 1.08] },
    ),
    ...[1, -1].map((s) => ({
      ...ball([0.17, 0.02, 0.14], 'tweed-deep', [0, 0.045, near(s * 0.205)], 18),
      turn: [near(s * 14), 0, 0],
    })),
    // The flaps are up, and a ribbon holds them.
    ...[-1, 1].map((s) => ({
      ...ball([0.03, 0.105, 0.09], 'tweed', [near(s * 0.19), 0.165, 0], 14),
      turn: [0, 0, near(s * 20)],
    })),
    ...[-1, 1].map((s) => ({
      ...ball([0.052, 0.026, 0.02], 'berry', [near(s * 0.048), 0.318, 0.02], 10),
      turn: [0, 0, near(s * 18)],
    })),
    ball(0.02, 'berry', [0, 0.312, 0.026], 8),
  ],
});

/** The spare one. With the other one she has been looking for it everywhere. */
out('gone-lens', {
  parts: [
    group(
      [0.09, 0.42, 0],
      [
        ring(0.17, 0.022, 'brass', [0, 0, 0], { fine: 32, sides: 9 }),
        ball([0.162, 0.162, 0.016], 'glass', [0, 0, 0], 26),
        { ...ball([0.022, 0.06, 0.006], 'spark', [-0.075, 0.06, 0.016], 9), turn: [0, 0, -42] },
        ball([0.014, 0.018, 0.006], 'spark', [-0.1, -0.012, 0.015], 7),
        stake([0, -0.18, 0], [0, -0.25, 0], [0.024, 0.026], 'brass', 10),
        limb([0, -0.25, 0], [0, -0.44, 0], [0.03, 0.036], 'dusk', 12),
      ],
      { turn: [0, 0, -20] },
    ),
  ],
});
