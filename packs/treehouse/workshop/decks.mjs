/*
 * What those who live up there have put on their decks. Zipp has a lane with hurdles, a finish with a ribbon, and a podium
 * on which every step is the first place. Suri keeps what is left of her third case, and Flora has a signpost to everything
 * that she has found already, her own house among it. Where all of it stands is in island.mjs.
 *
 *   node packs/treehouse/workshop/decks.mjs && npx biome check --write packs/treehouse
 */
import { ball, group, joint, near, out, slab, words } from './shapes.mjs';

const RAD = Math.PI / 180;
const turned = (profile, tone, at = [0, 0, 0], fine = 6, more = {}) => ({
  shape: 'turned',
  profile: profile.map(([r, y]) => [near(r), near(y)]),
  fine,
  tone,
  at,
  ...more,
});
/** A post with a top that one may see from above. */
const post = ([x, y, z], high, r, tone, fine = 6) =>
  turned(
    [
      [r, 0],
      [r * 0.94, high - r * 0.5],
      [0, high],
    ],
    tone,
    [x, y, z],
    fine,
  );
/** Something flat and round that looks to the front. */
const disc = (r, tone, at, fine = 20) =>
  turned(
    [
      [r, 0],
      [0, 0.004],
    ],
    tone,
    at,
    fine,
    { turn: [90, 0, 0] },
  );
const plate = (corners, thick, tone, at, more = {}) => ({
  shape: 'plate',
  path: `M${corners.map(([x, y]) => `${near(x)},${near(-y)}`).join(' L')} Z`,
  thick,
  fine: 1,
  tone,
  at,
  ...more,
});
const many = (count, one) => Array.from({ length: count }, (_, n) => one(n));

/* ------------------------------------------------------------------ what Zipp leaps over */

const [LANE, LOW] = [1.4, 0.34];
out('hurdle', {
  parts: [
    ...[-1, 1].flatMap((s) => [
      slab([0.055, 0.385, 0.055], 'teal', [near((s * LANE) / 2), 0.19, 0]),
      slab([0.075, 0.03, 0.44], 'teal', [near((s * LANE) / 2), 0.016, 0]),
    ]),
    slab([LANE - 0.03, 0.11, 0.034], 'white', [0, LOW - 0.056, 0]),
    ...[-0.36, 0.36].map((x) => slab([0.24, 0.116, 0.042], 'berry', [x, LOW - 0.056, 0])),
  ],
  hurdle: { wide: LANE, high: LOW },
  solid: { round: [-1, 1].map((s) => ({ x: near((s * LANE) / 2), z: 0, r: 0.07 })) },
});

/* ------------------------------------------------------------------ the finish, or the start, for whoever comes back */

const [GATE, CHEST] = [1.9, 0.88];
/** The posts are as far apart as the ribbon is wide. */
const SIDE = near(GATE / 2);
const STRIPES = 5;
const TALL = 2.6;
/** One half of the ribbon: from its post to the middle, and a little lower there. */
const half = (s) =>
  joint(
    s < 0 ? 'left' : 'right',
    [s * SIDE, CHEST, 0],
    [
      {
        shape: 'band',
        path: [
          [0, 0, 0.02],
          [near(-s * SIDE * 0.5), -0.03, 0.045],
          [near(-s * SIDE), -0.045, 0],
        ],
        wide: 0.1,
        thick: 0.012,
        across: [0, 1, 0],
        fine: 4,
        rows: 6,
        tone: 'berry',
      },
      ball([0.075, 0.075, 0.075], 'berry', [0, 0, 0], 7),
    ],
  );
out('finish', {
  parts: [
    ...[-1, 1].flatMap((s) => [
      ...many(STRIPES, (n) => {
        const high = TALL / STRIPES;
        const r = 0.062;
        const last = n === STRIPES - 1;
        return turned(
          [[r, 0], [r, last ? high - 0.03 : high], ...(last ? [[0, high]] : [])],
          n % 2 ? 'berry' : 'white',
          [s * SIDE, near(n * high), 0],
          8,
        );
      }),
      slab([0.16, 0.04, 0.5], 'teal', [s * SIDE, 0.021, 0]),
      ball(0.095, 'brass', [s * SIDE, TALL + 0.06, 0], 9),
    ]),
    slab([GATE + 0.02, 0.44, 0.05], 'white', [0, 2.24, 0]),
    slab([GATE + 0.03, 0.05, 0.075], 'teal', [0, 2.475, 0]),
    slab([GATE + 0.03, 0.05, 0.075], 'teal', [0, 2.005, 0]),
    words('ZIEL', [1.5, 0.4], 0.34, 'berry', [0, 2.24, 0.0265]),
    words('START', [1.5, 0.4], 0.34, 'ink', [0, 2.24, -0.0265], { turn: [0, 180, 0] }),
    // Little pennants below it.
    ...many(6, (n) =>
      plate(
        [
          [-0.13, 0],
          [0.13, 0],
          [0, -0.24],
        ],
        0.012,
        ['berry', 'sign', 'teal'][n % 3],
        [near((n - 2.5) * 0.3), 1.985, 0],
      ),
    ),
    half(-1),
    half(1),
  ],
  // Both ends fall down along their posts and trail after whoever has run through.
  moves: [
    { joint: 'left', does: 'part', turn: [0, -24, -78] },
    { joint: 'right', does: 'part', turn: [0, 24, 78] },
  ],
  tape: { wide: GATE, high: CHEST },
  solid: { round: [-1, 1].map((s) => ({ x: s * SIDE, z: 0, r: 0.08 })) },
});

/* ------------------------------------------------------------------ where everybody has won */

const STEP = { wide: 0.88, deep: 0.82 };
const STEPS = [
  { x: -STEP.wide, high: 0.46, tone: 'teal' },
  { x: 0, high: 0.68, tone: 'brass' },
  { x: STEP.wide, high: 0.32, tone: 'berry' },
];
out('podium', {
  parts: STEPS.flatMap(({ x, high, tone }) => {
    const size = Math.min(0.17, high * 0.38);
    const [y, front] = [near((high - 0.04) / 2), STEP.deep / 2 - 0.03];
    return [
      slab([STEP.wide - 0.03, high - 0.03, STEP.deep - 0.06], tone, [x, near((high - 0.03) / 2), 0], {
        round: 0.03,
        edge: 0.012,
      }),
      slab([STEP.wide - 0.004, 0.045, STEP.deep], 'plank-pale', [x, near(high - 0.0225), 0], { round: 0.03 }),
      disc(size, 'white', [x, y, near(front + 0.003)]),
      words('1', [near(size * 1.7), near(size * 1.8)], near(size * 1.35), 'ink', [x, y, near(front + 0.012)]),
    ];
  }),
  seats: STEPS.map(({ x, high }) => ({ at: [x, high, 0], podium: true })),
  solid: {
    boxes: STEPS.map(({ x, high }) => ({ x, z: 0, w: STEP.wide / 2, d: STEP.deep / 2, high })),
  },
});

/* ------------------------------------------------------------------ Suri's third case */

const YARD = 0.74;
/** So far around something, 0 degrees is in front of it and 90 to the right. */
const around = (turn, far) => [Math.sin(turn * RAD) * far, Math.cos(turn * RAD) * far];
/**
 * Around a biscuit that somebody has bitten into: most of a circle, and three times the shape of a tooth, whose middles
 * lie almost on that circle. The bite looks to her front door.
 */
const biscuit = { r: 0.47, bite: -98, tooth: { r: 0.14, far: 0.445, apart: 29 } };
const line = (list, rows) => ({
  shape: 'band',
  path: list.map(([x, z]) => [near(x), 0.007, near(z)]),
  wide: 0.012,
  thick: 0.032,
  across: [0, 1, 0],
  fine: 4,
  rows,
  tone: 'white',
});
const chalk = (() => {
  const { r, bite, tooth } = biscuit;
  /** Where the outermost tooth meets the edge of the biscuit, seen from the middle of it. */
  const edge = Math.acos((r ** 2 + tooth.far ** 2 - tooth.r ** 2) / (2 * r * tooth.far)) / RAD;
  const half = tooth.apart / 2;
  /** Where two teeth meet, so far from the middle. */
  const cusp = tooth.far * Math.cos(half * RAD) - Math.sqrt(tooth.r ** 2 - (tooth.far * Math.sin(half * RAD)) ** 2);
  const [from, to] = [bite + tooth.apart + edge, bite + 360 - tooth.apart - edge];
  const teeth = [-1, 0, 1].map((n) => {
    const turn = bite + n * tooth.apart;
    const middle = around(turn, tooth.far);
    const ends = [-1, 1].map((s) => (n === s ? around(turn + s * edge, r) : around(turn + s * half, cusp)));
    // Seen from the middle of the tooth, counted from where it has got deepest.
    const [a, b] = ends.map(([x, z]) => {
      const seen = Math.atan2(x - middle[0], z - middle[1]) / RAD - (turn + 180);
      return ((((seen + 180) % 360) + 360) % 360) - 180;
    });
    return many(7, (k) => {
      const [u, v] = around(turn + 180 + a + ((b - a) * k) / 6, tooth.r);
      return [middle[0] + u, middle[1] + v];
    });
  });
  return [
    line(
      many(18, (n) => around(from + ((to - from) * n) / 17, r)),
      26,
    ),
    ...teeth.map((one) => line(one, 6)),
  ];
})();
/** What there is left of it. It leads to somebody's front door, which is hers. */
const crumbs = [
  [-0.42, 0.06, 0.034, 'nut-deep'],
  [-0.52, -0.14, 0.024, 'cocoa'],
  [-0.6, 0.12, 0.028, 'cocoa'],
  [-0.92, 0.02, 0.036, 'nut-deep'],
  [-1.24, 0.16, 0.026, 'cocoa'],
  [-1.6, 0.02, 0.03, 'nut-deep'],
  [-1.98, 0.1, 0.036, 'cocoa'],
  [-2.38, -0.04, 0.026, 'nut-deep'],
  [-2.8, 0.02, 0.034, 'cocoa'],
  [-3.2, -0.12, 0.028, 'nut-deep'],
  [-3.62, -0.16, 0.034, 'cocoa'],
].map(([x, z, r, tone]) => ball([near(r * 1.3), near(r * 0.9), near(r * 1.3)], tone, [x, near(r * 0.7), z], 4));
/** A barrier that sags a little between two posts, and says so. */
const barrier = (turn) =>
  group(
    [0, 0, 0],
    [
      {
        shape: 'band',
        path: [
          [-YARD, 0.72, YARD],
          [0, 0.695, YARD],
          [YARD, 0.72, YARD],
        ],
        wide: 0.115,
        thick: 0.01,
        across: [0, 1, 0],
        fine: 4,
        rows: 4,
        tone: 'sign',
      },
      words('HALT! KRÜMEL! HALT! KRÜMEL!', [1.4, 0.1], 0.078, 'ink', [0, 0.702, near(YARD + 0.012)]),
    ],
    { turn: [0, turn, 0] },
  );
out('biscuit', {
  parts: [
    ...chalk,
    // Where the chocolate has been.
    ...[
      [0.05, -0.27],
      [0.26, -0.04],
      [-0.02, 0.05],
      [0.1, 0.28],
    ].map(([x, z]) =>
      turned(
        [
          [0.045, 0.008],
          [0, 0.011],
        ],
        'white',
        [x, 0, z],
        8,
      ),
    ),
    ...crumbs,
    ...[-1, 1].flatMap((u) =>
      [-1, 1].map((v) => post([u * YARD, 0, v * YARD], 0.84, 0.035, v * u > 0 ? 'berry' : 'white')),
    ),
    ...[0, 90, 180, 270].map(barrier),
    // Her sign stands behind it.
    group(
      [0.34, 0, -0.46],
      [
        post([0, 0, -0.03], 1, 0.022, 'post'),
        slab([0.72, 0.36, 0.03], 'white', [0, 1.08, 0]),
        words('FALL DREI', [0.66, 0.09], 0.075, 'berry', [0, 1.185, 0.0165]),
        words('Hier lag ein Keks.', [0.68, 0.1], 0.085, 'ink', [0, 1.08, 0.0165]),
        words('(stark vergrößert)', [0.66, 0.08], 0.06, 'ink', [0, 0.98, 0.0165]),
      ],
      { turn: [-8, 0, 0] },
    ),
  ],
  solid: { boxes: [{ x: 0, z: 0, w: YARD + 0.03, d: YARD + 0.03, high: 0.84 }] },
});

/* ------------------------------------------------------------------ Flora's signpost */

/** What is written there, and where that is, from the deck: 0 is south and 90 east. */
const WAYS = [
  { says: 'Nach Hause', to: -25, high: 1.72, tone: 'fox' },
  { says: 'Milch', to: 135, high: 2.0, tone: 'white' },
  { says: 'Norwegen. Kalt.', to: -155, high: 2.28, tone: 'glass' },
  { says: 'Da war ich noch nie', to: -84, high: 2.56, tone: 'sign' },
];
const LETTERS = 0.13;
out('signpost', {
  parts: [
    turned(
      [
        [0.26, 0],
        [0.24, 0.05],
        [0.06, 0.1],
      ],
      'beam',
      [0, 0, 0],
      10,
    ),
    post([0, 0, 0], 2.86, 0.05, 'post', 8),
    ball(0.075, 'brass', [0, 2.88, 0], 9),
    ...WAYS.map(({ says, to, high, tone }) => {
      const long = 0.3 + says.length * LETTERS * 0.56;
      const [from, up] = [-0.16, 0.105];
      const middle = near(from + long / 2 + 0.02);
      const written = (side) =>
        words(says, [near(long - 0.06), 0.18], LETTERS, 'ink', [middle, 0, near(side * 0.0185 + 0.055)], {
          turn: [0, side > 0 ? 0 : 180, 0],
        });
      return group(
        [0, high, 0],
        [
          plate(
            [
              [from, -up],
              [from + long, -up],
              [from + long + 0.13, 0],
              [from + long, up],
              [from, up],
            ],
            0.034,
            tone,
            [0, 0, 0.055],
          ),
          written(1),
          written(-1),
        ],
        { turn: [0, to - 90, 0] },
      );
    }),
  ],
  solid: { round: [{ x: 0, z: 0, r: 0.22 }] },
});
