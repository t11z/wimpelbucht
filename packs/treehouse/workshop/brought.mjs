/*
 * What comes of everything that one brings along: each order leaves something behind that stands on the island from then
 * on. What the residents say about it is in texts.txt.
 *
 *   node packs/treehouse/workshop/brought.mjs && npx biome check --write packs/treehouse
 */
import { ball, dice, group, joint, limb, near, out, PLANKS, shingles, slab, stake, words } from './shapes.mjs';

const RAD = Math.PI / 180;
const { between } = dice(23);
const hose = (path, r, tone, more = {}) => ({ shape: 'sweep', path, r, fine: 8, rows: 12, tone, ...more });
const turned = (profile, tone, at, fine = 16) => ({ shape: 'turned', profile, fine, tone, at });
/** A ring that lies flat, like a rope around something. */
const tied = (r, thick, tone, at) => ({ shape: 'ring', r, thick, fine: 20, sides: 6, tone, at, turn: [90, 0, 0] });
/** Something soft: a square with round edges. It lies flat, and its middle is where "at" says. */
const pillow = (size, tone, at, more = {}) =>
  slab(size, tone, at, { round: 0.06, edge: 0.05, fine: 2, bevel: 3, ...more });
/** A white eye that looks after whoever comes past, and what covers it when it blinks. */
const eye = (id, [x, y, z], r, skin) => [
  ball([r, r, near(r * 0.5)], 'white', [x, y, z], 14),
  joint(id, [x, y, near(z + r * 0.42)], [ball([near(r * 0.56), near(r * 0.62), near(r * 0.22)], 'ink', [0, 0, 0], 10)]),
  { shape: 'lid', r: near(r * 1.12), shut: 0.22, fine: 16, rows: 8, tone: skin, at: [x, y, near(z + r * 0.62)] },
];
const looks = (r, ...ids) => ids.map((id) => ({ joint: id, does: 'look', slide: [near(r * 0.3), near(r * 0.22), 0] }));

/* ------------------------------------------------------------------ light */

/** It hangs from a cord that ends at the top. */
const lantern = (long) => {
  const y = (v) => near(v - long);
  return [
    limb([0, 0, 0], [0, y(-0.04), 0], [0.009, 0.009], 'rope', 5),
    { shape: 'ring', r: 0.035, thick: 0.008, fine: 12, sides: 5, tone: 'brass', at: [0, y(-0.06), 0] },
    turned(
      [
        [0, y(-0.2)],
        [0.15, y(-0.2)],
        [0.12, y(-0.16)],
        [0.05, y(-0.11)],
        [0, y(-0.09)],
      ],
      'fox',
      [0, 0, 0],
      14,
    ),
    turned(
      [
        [0, y(-0.45)],
        [0.085, y(-0.45)],
        [0.115, y(-0.33)],
        [0.09, y(-0.2)],
        [0, y(-0.2)],
      ],
      'lantern',
      [0, 0, 0],
      14,
    ),
    turned(
      [
        [0, y(-0.5)],
        [0.11, y(-0.5)],
        [0.12, y(-0.44)],
        [0, y(-0.44)],
      ],
      'fox',
      [0, 0, 0],
      14,
    ),
    ...[45, 135, 225, 315].map((turn) => {
      const [u, v] = [near(Math.sin(turn * RAD) * 0.112), near(Math.cos(turn * RAD) * 0.112)];
      return limb([u, y(-0.46), v], [u, y(-0.19), v], [0.008, 0.008], 'fox-deep', 5);
    }),
  ];
};

/** The branch that he keeps running into at night. Now it has a cushion, a name and light. */
out('lanterns', {
  parts: [
    hose(
      [
        [0, -0.3, 0],
        [0.11, 0.6, 0.02],
        [-0.07, 1.3, 0.06],
        [0.17, 2.05, 0.02],
        [0.06, 2.8, -0.1],
      ],
      [0.2, 0.15, 0.125, 0.09, 0.03],
      'bark',
      { fine: 12, rows: 24 },
    ),
    hose(
      [
        [-0.05, 1.45, 0.05],
        [-0.5, 1.92, 0.14],
        [-0.98, 2.06, 0.2],
        [-1.24, 1.98, 0.22],
      ],
      [0.085, 0.065, 0.045, 0.02],
      'bark',
    ),
    hose(
      [
        [0.13, 1.85, 0.03],
        [0.55, 2.28, 0.14],
        [0.98, 2.36, 0.22],
        [1.2, 2.26, 0.24],
      ],
      [0.075, 0.055, 0.04, 0.018],
      'bark',
    ),
    hose(
      [
        [0.15, 2.25, 0],
        [-0.2, 2.62, 0.08],
        [-0.55, 2.68, 0.12],
      ],
      [0.055, 0.04, 0.016],
      'bark',
    ),
    ...[
      [-1.25, 1.99, 0.22, 20],
      [1.22, 2.28, 0.24, -30],
      [-0.57, 2.7, 0.12, 40],
      [0.05, 2.84, -0.1, 0],
    ].map(([x, y, z, turn]) => ({
      ...ball([0.13, 0.02, 0.065], 'leaf-light', [x, y, z], 10),
      matter: 'leaf',
      turn: [0, turn, turn / 3],
    })),
    // As high as his forehead.
    group(
      [-0.045, 1.02, 0.045],
      [
        turned(
          [
            [0.12, -0.19],
            [0.2, -0.16],
            [0.24, -0.06],
            [0.24, 0.06],
            [0.2, 0.16],
            [0.12, 0.19],
          ],
          'berry',
          [0, 0, 0],
          20,
        ),
        tied(0.238, 0.018, 'rope', [0, -0.075, 0]),
        tied(0.238, 0.018, 'rope', [0, 0.075, 0]),
      ],
      { turn: [0, 0, 5] },
    ),
    group(
      [0.07, 1.6, 0.17],
      [
        slab([0.56, 0.27, 0.04], 'plank-pale', [0, 0, 0]),
        words('AST!', [0.5, 0.24], 0.2, 'ink', [0, 0, 0.0215]),
        ...[-1, 1].map((s) => ball(0.016, 'beam', [s * 0.24, 0.08, 0.02], 6)),
      ],
      { turn: [0, 0, -7] },
    ),
    joint('left', [-1.02, 2.03, 0.2], lantern(0.12)),
    joint('right', [1, 2.34, 0.22], lantern(0.26)),
    joint('top', [-0.5, 2.67, 0.12], lantern(0.1)),
  ],
  moves: [
    { joint: 'left', does: 'sway', turn: [4, 0, 5] },
    { joint: 'right', does: 'sway', turn: [3, 0, -4] },
    { joint: 'top', does: 'sway', turn: [-3, 0, 5] },
  ],
  lamps: [{ at: [0, 1.8, 0.4], r: 7.5 }],
  solid: { round: [{ x: 0, z: 0, r: 0.3, high: 2 }] },
});

/** Candles that have been dipped and hang up to dry, two on every wick. And his lace, which is a little long. */
out('wicks', {
  parts: [
    ...[-0.92, 0.92].flatMap((x) => [
      limb([x, -0.15, 0], [x, 1.5, 0], [0.055, 0.045], 'beam'),
      limb([x, -0.05, 0.36], [x, 0.42, 0.02], [0.03, 0.03], 'beam', 7),
      limb([x, -0.05, -0.36], [x, 0.42, -0.02], [0.03, 0.03], 'beam', 7),
    ]),
    limb([-1.06, 1.5, 0], [1.06, 1.5, 0], [0.04, 0.04], 'post'),
    ...[-0.7, -0.42, -0.14, 0.14].flatMap((x, n) =>
      [1, -1].flatMap((s, k) => {
        const tone = ['wax', 'berry', 'wax', 'brass', 'leaf-light', 'wax', 'fox', 'wax'][n * 2 + k];
        const top = near(1.2 - ((n * 3 + k * 2) % 4) * 0.045);
        const z = near(s * 0.1);
        return [
          hose(
            [
              [x, 1.545, 0],
              [x, 1.5, near(s * 0.05)],
              [x, top, z],
            ],
            0.007,
            'rope',
            { fine: 5, rows: 6 },
          ),
          limb([x, top, z], [x, near(top - 0.46 - (n % 2) * 0.06), z], [0.036, 0.052], tone, 10),
        ];
      }),
    ),
    // What has dripped down.
    slab([1.5, 0.17, 0.5], 'plank-warm', [-0.1, 0.01, 0], { round: 0.03 }),
    slab([1.4, 0.02, 0.4], 'plank-pale', [-0.1, 0.092, 0]),
    ...[
      [-0.7, 0.12, 'wax', 0.07],
      [-0.66, -0.1, 'berry', 0.05],
      [-0.42, 0.1, 'wax', 0.08],
      [-0.14, 0.11, 'leaf-light', 0.06],
      [-0.16, -0.1, 'wax', 0.07],
      [0.15, 0.1, 'fox', 0.06],
      [0.3, -0.04, 'wax', 0.05],
    ].map(([x, z, tone, r]) => ball([r, 0.018, near(r * 0.8)], tone, [x, 0.105, z], 10)),
    // The bow, and both of its ends.
    ...[-1, 1].map((s) =>
      hose(
        [
          [0.58, 1.46, 0.07],
          [near(0.58 + s * 0.13), 1.58, 0.1],
          [near(0.58 + s * 0.22), 1.47, 0.12],
          [near(0.58 + s * 0.12), 1.4, 0.1],
          [0.58, 1.46, 0.075],
        ],
        0.017,
        'berry',
        { rows: 18 },
      ),
    ),
    ball([0.035, 0.03, 0.03], 'berry', [0.58, 1.455, 0.08], 10),
    hose(
      [
        [0.58, 1.45, 0.08],
        [0.52, 0.95, 0.12],
        [0.6, 0.4, 0.2],
        [0.56, 0.01, 0.42],
        [0.2, -0.022, 0.72],
        [0.55, -0.04, 1.02],
        [0.95, -0.022, 0.74],
      ],
      0.017,
      'berry',
      { rows: 44 },
    ),
    hose(
      [
        [0.58, 1.45, 0.08],
        [0.67, 1, 0.12],
        [0.62, 0.5, 0.18],
        [0.72, 0.01, 0.34],
        [1.12, -0.008, 0.5],
        [1.3, 0.006, 0.2],
        [1.5, -0.006, 0.42],
      ],
      0.017,
      'berry',
      { rows: 44 },
    ),
    limb([0.95, -0.022, 0.74], [1.01, -0.018, 0.7], [0.021, 0.019], 'brass', 7),
    limb([1.5, -0.006, 0.42], [1.55, -0.008, 0.47], [0.021, 0.019], 'brass', 7),
  ],
  solid: { boxes: [{ x: 0, z: 0, w: 1, d: 0.2 }] },
});

/* ------------------------------------------------------------------ sports */

/** Two blankets with something soft inside. There is a cross where one is to come down. */
const mat = (tones, at, turn, target) =>
  group(
    at,
    [
      ...Array.from({ length: 12 }, (_, n) => {
        const [i, k] = [n % 4, Math.floor(n / 4)];
        return pillow([0.55, 0.55, 0.15], tones[(i + k) % 2], [near((i - 1.5) * 0.53), 0.06, near((k - 1) * 0.53)], {
          turn: [-90, 0, 0],
        });
      }),
      ...(target
        ? [45, -45].map((spin) => slab([1.3, 0.2, 0.02], 'white', [0, 0.137, 0], { turn: [-90, 0, spin], edge: 0.006 }))
        : []),
    ],
    { turn },
  );
// The meadow falls off to the sea there.
out('mats', {
  parts: [
    mat(['berry', 'fold'], [-0.72, -0.05, 0.12], [1.4, 14, 3.8], true),
    mat(['teal', 'fold'], [1.42, 0.1, -0.34], [0, -9, 4], false),
  ],
});

/** It stands where the meadow falls off to the sea, so its back is lower than its front. */
const NET = { wide: 1.5, high: 1.86, deep: 1.25, low: -0.09 };
/** Where the net is in the back, by how far it has come down from the bar. */
const back = (x, k, sag = 0) => [
  near(x),
  near(NET.high * (1 - k) + NET.low * k - sag * 0.4),
  near(-0.06 - (NET.deep - 0.06) * k - sag),
];
const cord = (path) => hose(path, 0.011, 'white', { fine: 4, rows: Math.max(4, path.length * 3), open: true });
/** Boards in two colours that follow each other. */
const striped = (many, long, place) =>
  Array.from({ length: many }, (_, n) =>
    slab([near(long + 0.004), 0.15, 0.13], n % 2 ? 'white' : 'berry', place(near((n + 0.5) * long)).at, {
      turn: place(0).turn,
      edge: 0.01,
    }),
  );
const ICOSA = [-1, 1].flatMap((a) =>
  [-1.618, 1.618].flatMap((b) => [
    [0, a, b],
    [a, b, 0],
    [b, 0, a],
  ]),
);
const football = (r, at) =>
  group(at, [
    ball(r, 'white', [0, 0, 0], 20),
    ...ICOSA.map((v) => {
      const k = (r * 0.79) / Math.hypot(...v);
      return ball(
        near(r * 0.3),
        'ink',
        v.map((c) => near(c * k)),
        8,
      );
    }),
  ]);
/** The sea does not have to keep goal any more. */
out('goal', {
  parts: [
    ...striped(5, 0.42, (n) => ({ at: [-1.56, near(n - 0.17), 0], turn: [0, 0, 90] })),
    ...striped(5, 0.42, (n) => ({ at: [1.56, near(n - 0.17), 0], turn: [0, 0, 90] })),
    ...striped(9, 0.36, (n) => ({ at: [near(n - 1.62), 1.965, 0], turn: [0, 0, 0] })),
    ...[-1.5, 1.5].flatMap((x) => [
      limb([x, 1.9, -0.06], [x, NET.low, -NET.deep], [0.035, 0.035], 'post', 7),
      limb([x, 0.03, 0], [x, NET.low, -NET.deep], [0.035, 0.035], 'post', 7),
    ]),
    limb([-1.5, NET.low, -NET.deep], [1.5, NET.low, -NET.deep], [0.035, 0.035], 'post', 7),
    ...Array.from({ length: 11 }, (_, n) => (n - 5) * 0.25).map((x) =>
      cord([back(x, 0), back(x, 0.35, 0.06), back(x, 0.7, 0.09), back(x, 1)]),
    ),
    ...[0.14, 0.28, 0.42, 0.56, 0.7, 0.85].map((k) =>
      cord([back(-1.5, k), back(-0.8, k, 0.07), back(0, k, 0.1), back(0.8, k, 0.07), back(1.5, k)]),
    ),
    ...[-1.5, 1.5].flatMap((x) => [
      ...[0.2, 0.4, 0.6, 0.8].map((k) => cord([back(x, k), [x, 0.05, back(x, k)[2]]])),
      ...[0.3, 0.55, 0.8].map((k) => cord([[x, back(x, k)[1], -0.05], back(x, k)])),
    ]),
    football(0.17, [-0.62, 0.265, 1.9]),
    // How it has stood until now.
    limb([2.32, -0.35, 0.1], [2.32, 1.3, 0.1], [0.05, 0.045], 'beam'),
    group(
      [2.32, 1.24, 0.17],
      [
        slab([1.04, 0.62, 0.04], 'beam', [0, 0, -0.01]),
        slab([0.96, 0.54, 0.04], 'white', [0, 0, 0]),
        words('WIR 812', [0.9, 0.24], 0.19, 'berry', [0, 0.12, 0.0215]),
        words('MEER 0', [0.9, 0.24], 0.19, 'teal', [0, -0.12, 0.0215]),
      ],
      { turn: [0, 0, 2] },
    ),
  ],
  solid: {
    round: [
      { x: -1.56, z: 0, r: 0.12 },
      { x: 1.56, z: 0, r: 0.12 },
      { x: 2.32, z: 0.1, r: 0.14 },
    ],
    boxes: [
      { x: 0, z: -0.95, w: 1.5, d: 0.3, high: 0.8 },
      { x: -1.5, z: -0.6, w: 0.06, d: 0.6, high: 1.6 },
      { x: 1.5, z: -0.6, w: 0.06, d: 0.6, high: 1.6 },
    ],
  },
});

/** Whoever arrives starts, and whoever leaves has reached the end. */
const banner = (text, tone) => words(text, [2, 0.42], 0.36, tone, [0, 0, 0.0215]);
out('line', {
  parts: [
    ...[-1.45, 1.45].flatMap((x) => [
      limb([x, -0.2, 0], [x, 2.95, 0], [0.06, 0.045], 'post'),
      ball(0.075, 'berry', [x, 2.98, 0], 12),
      ...[2.16, 2.72].map((y) => tied(0.062, 0.016, 'rope', [x, y, 0])),
      ...[2.16, 2.72].map((y) =>
        limb([x, y, 0], [near(x * 0.9), near(y + (y > 2.4 ? -0.02 : 0.02)), 0], [0.012, 0.012], 'rope', 5),
      ),
    ]),
    group(
      [0, 2.44, 0],
      [
        slab([2.64, 0.6, 0.035], 'white', [0, 0, 0], { round: 0.03, edge: 0.012 }),
        ...[1, -1].flatMap((s) =>
          Array.from({ length: 24 }, (_, n) =>
            slab([0.1, 0.055, 0.039], 'ink', [near((n - 11.5) * 0.109), near(s * (n % 2 ? 0.265 : 0.21)), 0], {
              round: 0.004,
              edge: 0.003,
            }),
          ),
        ),
        { ...banner('START', 'berry'), at: [0, 0, 0.021] },
        { ...banner('ZIEL', 'berry'), at: [0, 0, -0.021], turn: [0, 180, 0] },
      ],
    ),
    ...Array.from({ length: 8 }, (_, n) => ({
      ...ball(
        [between(0.115, 0.15), 0.075, between(0.09, 0.13)],
        n % 3 ? 'stone' : 'white',
        [near((n - 3.5) * 0.31), 0.015, between(-0.03, 0.03)],
        12,
      ),
      turn: [0, between(-30, 30), 0],
    })),
  ],
  solid: {
    round: [
      { x: -1.45, z: 0, r: 0.12 },
      { x: 1.45, z: 0, r: 0.12 },
    ],
  },
});

/** For whoever watches, and behind it for whoever watches those. */
const clump = ([x, y, z, r], n) => ({
  ...ball([r, near(r * 0.88), r], ['leaf', 'leaf-deep', 'leaf'][n % 3], [x, y, z], 18),
  matter: 'leaf',
});
const BUSH = [
  [0, 0.5, -1.2, 0.72],
  [-0.78, 0.42, -1.12, 0.58],
  [0.8, 0.44, -1.2, 0.6],
  [0.26, 1.02, -1.22, 0.52],
  [-0.4, 0.94, -1.3, 0.44],
];
out('bench', {
  parts: [
    ...[-1.08, 0, 1.08].flatMap((x) => [
      stake([x, -0.1, 0.46], [x, 0.42, 0.46], 0.045, 'beam'),
      stake([x, -0.1, -0.06], [x, 0.83, -0.06], 0.045, 'beam'),
      stake([x, -0.1, -0.48], [x, 0.83, -0.48], 0.045, 'beam'),
      limb([x, 0.38, 0.5], [x, 0.38, -0.5], [0.04, 0.04], 'beam', 7),
      limb([x, 0.79, -0.02], [x, 0.79, -0.52], [0.04, 0.04], 'beam', 7),
    ]),
    ...[
      [0.44, 0.44],
      [0.44, 0.25],
      [0.44, 0.06],
      [0.85, -0.12],
      [0.85, -0.31],
      [0.85, -0.5],
    ].map(([y, z], n) => slab([2.5, 0.05, 0.175], PLANKS[n % 3], [0, y, z])),
    pillow([0.4, 0.36, 0.1], 'berry', [-0.93, 0.51, 0.25], { turn: [-90, 0, 8] }),
    pillow([0.4, 0.36, 0.1], 'teal', [0.31, 0.51, 0.24], { turn: [-90, 0, -5] }),
    pillow([0.4, 0.36, 0.1], 'brass', [0.62, 0.92, -0.31], { turn: [-90, 0, 12] }),
    // For cheering.
    group(
      [-0.5, 0.94, -0.3],
      [
        turned(
          [
            [0.035, -0.2],
            [0.045, -0.06],
            [0.13, 0.2],
            [0.142, 0.21],
            [0.11, 0.19],
            [0, 0.02],
          ],
          'white',
          [0, 0, 0],
          18,
        ),
        tied(0.05, 0.014, 'berry', [0, -0.07, 0]),
        tied(0.137, 0.014, 'berry', [0, 0.2, 0]),
      ],
      { turn: [68, 0, 24] },
    ),
    ...BUSH.map(clump),
    ...BUSH.flatMap(([x, y, z, r], n) =>
      [0, 1, 2].map((k) => {
        const [turn, up] = [between(-80, 80) + n * 9 + k * 21, between(0.2, 0.75)];
        const flat = Math.sqrt(1 - up * up) * r * 0.86;
        return {
          ...ball(
            [0.15, 0.11, 0.15],
            'leaf-light',
            [near(x + Math.sin(turn * RAD) * flat), near(y + up * r * 0.8), near(z + Math.cos(turn * RAD) * flat)],
            9,
          ),
          matter: 'leaf',
        };
      }),
    ),
    ball([0.2, 0.1, 0.06], 'ink', [0.24, 1.12, -0.735], 16),
    ...eye('one', [0.165, 1.12, -0.7], 0.06, 'leaf-deep'),
    ...eye('two', [0.315, 1.12, -0.7], 0.06, 'leaf-deep'),
  ],
  moves: looks(0.06, 'one', 'two'),
  solid: {
    boxes: [{ x: 0, z: 0, w: 1.28, d: 0.55, high: 0.9 }],
    round: [
      { x: 0, z: -1.15, r: 0.7 },
      { x: -0.8, z: -1.1, r: 0.5 },
      { x: 0.8, z: -1.15, r: 0.52 },
    ],
  },
  seats: [
    { at: [-0.93, 0.53, 0.25] },
    { at: [-0.31, 0.465, 0.25] },
    { at: [0.31, 0.53, 0.25] },
    { at: [0.93, 0.465, 0.25] },
  ],
});

/**
 * It hangs from a bough far up, and the ropes end in the leaves. In front of it a bell hangs down from Zipp's deck. Whoever
 * gets all the way up there reaches it with the feet.
 */
const HANGS = 16.3;
const FAR = 18;
/** So high the deck is, seen from the grass below the swing, and there the bell hangs with its rim. */
const [FLOOR, RIM, RINGS] = [3.5, 1.78, 5.2];
out('swing', {
  parts: [
    joint(
      'bell',
      [0, FLOOR, RINGS],
      [
        limb([0, 0, 0], [0, near(RIM - FLOOR), 0], [0.014, 0.014], 'rope', 5),
        turned(
          [
            [0.15, -0.3],
            [0.165, -0.27],
            [0.125, -0.19],
            [0.1, -0.07],
            [0.06, -0.01],
            [0, 0],
          ],
          'brass',
          [0, near(RIM - FLOOR), 0],
          16,
        ),
        turned(
          [
            [0, -0.24],
            [0.15, -0.3],
          ],
          'earth',
          [0, near(RIM - FLOOR), 0],
          16,
        ),
        // Below the clapper hangs a tassel, for the tips of the toes.
        ball([0.045, 0.05, 0.045], 'berry', [0, near(RIM - 0.35 - FLOOR), 0], 9),
        limb([0, near(RIM - 0.37 - FLOOR), 0], [0, near(RIM - 0.54 - FLOOR), 0], [0.03, 0.055], 'berry', 8),
      ],
    ),
    limb([-0.85, HANGS, 0], [0.85, HANGS, 0], [0.13, 0.12], 'bark', 12),
    ...[-0.4, 0.4].flatMap((x) =>
      [0, 1, 2].map((n) =>
        limb([near(x + n * 0.05 - 0.05), HANGS, 0], [near(x + n * 0.05 - 0.02), HANGS, 0], [0.15, 0.15], 'rope', 12),
      ),
    ),
    joint(
      'seat',
      [0, HANGS, 0],
      [
        ...[-0.4, 0.4].flatMap((x) => [
          limb([x, 0, 0], [x, near(0.56 - HANGS), 0], [0.024, 0.024], 'rope', 6),
          ball([0.05, 0.045, 0.05], 'rope', [x, near(0.55 - HANGS), 0], 9),
          ball([0.04, 0.05, 0.04], 'rope', [x, near(0.72 - HANGS), 0], 9),
        ]),
        slab([1.02, 0.06, 0.34], 'plank-warm', [0, near(0.61 - HANGS), 0], { round: 0.03, edge: 0.02, bevel: 2 }),
      ],
    ),
  ],
  moves: [
    { joint: 'seat', does: 'sway', turn: [0.35, 0, 0.12] },
    { joint: 'bell', does: 'swing', turn: [-9, 0, 3] },
    { joint: 'bell', does: 'sway', turn: [0.5, 0, 0.8] },
  ],
  solid: { boxes: [{ x: 0, z: 0, w: 0.5, d: 0.16, high: 0.75 }] },
  seats: [{ at: [0, 0.64, 0], swings: { joint: 'seat', far: FAR, bell: 'bell' } }],
});

/** The only sport at which one may sit. */
const pot = (tone, at) =>
  group(at, [
    turned(
      [
        [0, 0],
        [0.19, 0],
        [0.225, 0.05],
        [0.225, 0.27],
        [0.24, 0.285],
        [0.205, 0.285],
        [0.2, 0.24],
      ],
      tone,
      [0, 0, 0],
      24,
    ),
    turned(
      [
        [0.205, 0.235],
        [0, 0.235],
      ],
      'soup',
      [0, 0, 0],
      20,
    ),
    ...[-1, 1].map((s) => ({
      shape: 'ring',
      r: 0.05,
      thick: 0.014,
      fine: 12,
      sides: 6,
      tone: 'brass',
      at: [near(s * 0.25), 0.2, 0],
      turn: [90, 0, 0],
    })),
    ...Array.from({ length: 7 }, (_, n) =>
      ball(
        [0.02, 0.012, 0.02],
        'leaf-light',
        [near(Math.sin(n * 2.4) * 0.045 * Math.sqrt(n + 1)), 0.238, near(Math.cos(n * 2.4) * 0.045 * Math.sqrt(n + 1))],
        7,
      ),
    ),
  ]);
const bowl = ([x, y, z]) =>
  group(
    [x, y, z],
    [
      turned(
        [
          [0, 0],
          [0.055, 0],
          [0.115, 0.07],
          [0.105, 0.074],
          [0.09, 0.055],
        ],
        'white',
        [0, 0, 0],
        18,
      ),
      turned(
        [
          [0.092, 0.056],
          [0, 0.056],
        ],
        'soup',
        [0, 0, 0],
        14,
      ),
      limb([0.03, 0.07, 0.02], [0.17, 0.12, 0.05], [0.012, 0.008], 'brass', 6),
    ],
  );
const stump = ([x, z]) =>
  group(
    [x, 0, z],
    [
      turned(
        [
          [0.24, -0.1],
          [0.21, 0.05],
          [0.2, 0.36],
          [0.17, 0.39],
        ],
        'bark',
        [0, 0, 0],
        14,
      ),
      turned(
        [
          [0.175, 0.39],
          [0, 0.39],
        ],
        'cut',
        [0, 0, 0],
        14,
      ),
      tied(0.11, 0.006, 'earth', [0, 0.39, 0]),
    ],
  );
out('soup', {
  parts: [
    ...[-0.28, 0, 0.28].map((z, n) => slab([1.9, 0.05, 0.27], PLANKS[n], [0, 0.74, z])),
    ...[-0.72, 0.72].flatMap((x) => [
      limb([x, -0.1, 0.42], [x, 0.72, -0.24], [0.04, 0.035], 'beam', 7),
      limb([x, -0.1, -0.42], [x, 0.72, 0.24], [0.04, 0.035], 'beam', 7),
    ]),
    limb([-0.72, 0.32, 0], [0.72, 0.32, 0], [0.03, 0.03], 'beam', 7),
    slab([0.46, 0.012, 0.86], 'berry', [0, 0.772, 0], { edge: 0.004 }),
    ...[-1, 1].map((s) => slab([0.46, 0.2, 0.012], 'berry', [0, 0.68, near(s * 0.43)], { edge: 0.004 })),
    pot('teal', [-0.5, 0.768, -0.06]),
    pot('fox', [0.12, 0.778, -0.08]),
    // The ladle.
    limb([0.18, 1.0, -0.04], [0.34, 1.3, 0.08], [0.013, 0.012], 'brass', 6),
    bowl([0.6, 0.766, 0.16]),
    bowl([-0.12, 0.778, 0.27]),
    bowl([0.68, 0.766, -0.22]),
    stump([-0.55, 0.95]),
    stump([0.5, 1.0]),
    stump([1.4, 0.2]),
    // A sign on the front edge.
    group(
      [-0.6, 0.6, 0.44],
      [
        slab([0.66, 0.2, 0.03], 'plank-pale', [0, 0, 0]),
        words('BOXENSTOPP', [0.6, 0.16], 0.105, 'ink', [0, 0, 0.0165]),
      ],
      { turn: [0, 0, -3] },
    ),
  ],
  smoke: [
    { at: [-0.5, 1.05, -0.06], size: 0.4 },
    { at: [0.12, 1.06, -0.08], size: 0.34 },
  ],
  solid: {
    boxes: [{ x: 0, z: 0, w: 0.98, d: 0.45, high: 1 }],
    round: [
      { x: -0.55, z: 0.95, r: 0.24, high: 0.4 },
      { x: 0.5, z: 1, r: 0.24, high: 0.4 },
      { x: 1.4, z: 0.2, r: 0.24, high: 0.4 },
    ],
  },
  seats: [
    { at: [-0.55, 0.4, 0.95], turn: 180 },
    { at: [0.5, 0.4, 1], turn: 180 },
    { at: [1.4, 0.4, 0.2], turn: -90 },
  ],
});

/* ------------------------------------------------------------------ what Suri looks into */

/** What hangs there is put up by the game, see island.mjs: it is another one every day. So only the pins are always there. */
const PINS = [-1, 1].flatMap((s) => [
  [
    [near(s * 0.68), 0.525],
    [near(s * 0.285), 0.4],
  ],
  [
    [near(s * 0.68), -0.055],
    [near(s * 0.285), 0.02],
  ],
]);
/** Somebody is wanted every day. */
out('wanted', {
  parts: [
    // The roof lies on them.
    ...[-1.02, 1.02].map((x) => limb([x, -0.2, -0.02], [x, 2.23, -0.02], [0.065, 0.055], 'beam')),
    group(
      [0, 1.32, 0],
      [
        ...[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((y, n) => slab([2.1, 0.195, 0.05], PLANKS[n % 3], [0, y, 0.03])),
        // A thread leads from each of the four to what has gone.
        ...PINS.flat().map(([x, y]) => ball(0.024, 'berry', [x, y, 0.08], 8)),
        ...PINS.map(([[a, b], [c, d]]) => limb([a, b, 0.086], [c, d, 0.086], [0.006, 0.006], 'berry', 4)),
      ],
    ),
    ...shingles({ long: 2.5, deep: 0.42, high: 0.32, at: [0, 2.0, 0], many: 7, rows: 2 }),
    limb([-1.3, 2.35, 0], [1.3, 2.35, 0], [0.035, 0.035], 'beam', 7),
    // The glass hangs on a nail, so that one finds it.
    group(
      [1.12, 1.4, 0.07],
      [
        limb([0, 0.24, 0], [0, 0.12, 0], [0.007, 0.007], 'rope', 5),
        { shape: 'ring', r: 0.1, thick: 0.017, fine: 20, sides: 7, tone: 'brass', at: [0, 0, 0.01] },
        ball([0.092, 0.092, 0.012], 'glass', [0, 0, 0.008], 16),
        limb([0, -0.11, 0.01], [0, -0.32, 0.01], [0.02, 0.024], 'fox-deep', 8),
      ],
      { turn: [0, 0, 7] },
    ),
  ],
  solid: { boxes: [{ x: 0, z: 0, w: 1.12, d: 0.14 }] },
});

/** In the middle of the meadow, where nobody looks. */
const HUT = { r: 1.08, high: 2.2 };
const DOOR = 118;
const reed = (turn, n) => {
  const [u, v] = [Math.sin(turn * RAD), Math.cos(turn * RAD)];
  const at = (far, y) => [near(u * far), near(y), near(v * far)];
  const tip = between(0.2, 0.34);
  return hose(
    [at(HUT.r, -0.08), at(0.86, 0.7), at(0.46, 1.5), at(0.08, HUT.high), at(-tip, HUT.high + between(0.3, 0.5))],
    [0.105, 0.1, 0.075, 0.045, 0.014],
    n % 3 ? 'reed' : 'reed-deep',
    { fine: 6, rows: 14, open: true },
  );
};
out('hideout', {
  parts: [
    ...Array.from({ length: 27 }, (_, n) => (n * 360) / 27)
      .filter((turn) => Math.abs(turn - DOOR) > 24)
      .map(reed),
    // It is dark inside.
    turned(
      [
        [1, 0],
        [0.8, 0.7],
        [0.42, 1.5],
        [0.05, 2.15],
      ],
      'ink',
      [0, 0, 0],
      22,
    ),
    tied(0.98, 0.028, 'rope', [0, 0.6, 0]),
    tied(0.68, 0.026, 'rope', [0, 1.24, 0]),
    tied(0.17, 0.034, 'rope', [0, 2.12, 0]),
    // The door is a cloth.
    group(
      [near(Math.sin(DOOR * RAD) * 0.9), 0.62, near(Math.cos(DOOR * RAD) * 0.9)],
      [
        slab([0.36, 1.2, 0.04], 'fox-deep', [-0.2, 0, 0.05], { round: 0.04, edge: 0.018, turn: [0, 0, -5] }),
        slab([0.34, 1.14, 0.04], 'fox', [0.2, -0.02, 0.03], { round: 0.04, edge: 0.018, turn: [0, 0, 7] }),
      ],
      { turn: [-22, DOOR, 0] },
    ),
    // Something looks out between the reeds.
    group(
      [0, 0.98, 0.83],
      [
        ball([0.26, 0.095, 0.05], 'ink', [0, 0, 0], 18),
        ...eye('one', [-0.09, 0, 0.035], 0.064, 'reed-deep'),
        ...eye('two', [0.09, 0, 0.035], 0.064, 'reed-deep'),
      ],
      { turn: [-26, 0, 0] },
    ),
    // And now nobody will look.
    limb([1.35, -0.15, 0.95], [1.35, 1.12, 0.95], [0.045, 0.04], 'post', 8),
    group(
      [1.35, 0.98, 1],
      [slab([0.98, 0.26, 0.04], 'white', [0, 0, 0]), words('KEIN VERSTECK', [0.9, 0.2], 0.13, 'ink', [0, 0, 0.0215])],
      { turn: [0, 0, -3] },
    ),
    group(
      [1.35, 0.7, 1],
      [
        slab([0.8, 0.19, 0.04], 'plank-pale', [0, 0, 0]),
        words('Bitte weitergehen!', [0.74, 0.15], 0.09, 'ink', [0, 0, 0.0215]),
      ],
      { turn: [0, 0, 2] },
    ),
  ],
  moves: looks(0.064, 'one', 'two'),
  solid: {
    round: [
      { x: 0, z: 0, r: 1.1 },
      { x: 1.35, z: 0.95, r: 0.12 },
    ],
  },
});

/** The last one is still there. Somebody has only taken a bite. */
const cookie = (at, turn) =>
  group(
    at,
    [
      ball([0.082, 0.024, 0.082], 'cookie', [0, 0, 0], 14),
      ...[0, 1, 2, 3].map((n) =>
        ball(
          [0.018, 0.01, 0.018],
          n % 2 ? 'berry' : 'wax',
          [near(Math.sin(n * 1.9) * 0.042), 0.02, near(Math.cos(n * 1.9) * 0.042)],
          7,
        ),
      ),
    ],
    { turn },
  );
out('proof', {
  parts: [
    turned(
      [
        [0.4, -0.1],
        [0.33, 0.06],
        [0.29, 0.4],
        [0.3, 0.78],
        [0.26, 0.82],
      ],
      'bark',
      [0, 0, 0],
      20,
    ),
    turned(
      [
        [0.27, 0.82],
        [0, 0.82],
      ],
      'cut',
      [0, 0, 0],
      18,
    ),
    pillow([0.52, 0.52, 0.13], 'berry', [0, 0.87, 0], { turn: [-90, 0, 0] }),
    ...[45, 135, 225, 315].map((turn) =>
      ball(0.028, 'brass', [near(Math.sin(turn * RAD) * 0.35), 0.87, near(Math.cos(turn * RAD) * 0.35)], 8),
    ),
    turned(
      [
        [0, 0.935],
        [0.13, 0.935],
        [0.21, 0.965],
        [0.2, 0.972],
        [0.12, 0.95],
        [0, 0.95],
      ],
      'white',
      [0, 0, 0],
      24,
    ),
    cookie([-0.07, 0.978, 0.04], [6, 0, -8]),
    cookie([0.08, 0.98, 0.02], [-4, 60, 9]),
    cookie([0, 0.98, -0.09], [-10, 130, 0]),
    cookie([-0.01, 1.018, -0.01], [5, 30, 6]),
    // The one with the bite stands in front, so that one sees it.
    {
      shape: 'plate',
      path: 'M0.05 -0.066 A0.083 0.083 0 1 0 0.07 0.045 A0.028 0.028 0 0 1 0.036 0.014 A0.028 0.028 0 0 1 0.034 -0.03 A0.026 0.026 0 0 1 0.05 -0.066 Z',
      thick: 0.03,
      edge: 0.006,
      fine: 10,
      tone: 'cookie',
      at: [0.01, 1.05, 0.08],
      turn: [-24, 8, 0],
    },
    ...[
      [-0.03, 1.08, 0.088],
      [-0.035, 1.03, 0.107],
      [0.012, 1.012, 0.115],
    ].map((at, n) => ball([0.015, 0.015, 0.01], n % 2 ? 'wax' : 'berry', at, 7)),
    // A cover of wire, against flies and Zipp.
    ...[0, 45, 90, 135].map((turn) => ({
      shape: 'ring',
      r: 0.26,
      thick: 0.007,
      fine: 22,
      sides: 5,
      arc: 180,
      tone: 'brass',
      at: [0, 0.94, 0],
      turn: [0, turn, 0],
    })),
    tied(0.26, 0.012, 'brass', [0, 0.945, 0]),
    tied(0.2, 0.006, 'brass', [0, 1.106, 0]),
    ball(0.03, 'berry', [0, 1.225, 0], 10),
    group(
      [0, 0.52, 0.31],
      [
        slab([0.56, 0.2, 0.014], 'white', [0, 0, 0], { edge: 0.004 }),
        words('BEWEIS NR. 1', [0.52, 0.16], 0.09, 'ink', [0, 0, 0.0085]),
      ],
      { turn: [4, 0, -3] },
    ),
    // And a rope around everything.
    ...[
      [-0.78, 0.78],
      [0.78, 0.78],
      [0.78, -0.78],
      [-0.78, -0.78],
    ].flatMap(([x, z], n, all) => {
      const [u, v] = all[(n + 1) % 4];
      return [
        turned(
          [
            [0.13, 0],
            [0.12, 0.035],
            [0.035, 0.06],
            [0.026, 0.12],
            [0.026, 0.72],
            [0, 0.72],
          ],
          'brass',
          [x, 0, z],
          12,
        ),
        ball(0.045, 'brass', [x, 0.76, z], 10),
        hose(
          [
            [x, 0.68, z],
            [near(x * 0.7 + u * 0.3), 0.55, near(z * 0.7 + v * 0.3)],
            [near(x * 0.3 + u * 0.7), 0.55, near(z * 0.3 + v * 0.7)],
            [u, 0.68, v],
          ],
          0.024,
          'berry',
          { fine: 7, rows: 14 },
        ),
      ];
    }),
  ],
  solid: { boxes: [{ x: 0, z: 0, w: 0.86, d: 0.86, high: 1.2 }] },
});

/** Six tiles, and the mail stays dry. The ridge runs from the front to the back. */
out('dry', {
  parts: [
    ...[-0.5, 0.5].flatMap((x) => [
      limb([x, -0.15, 0], [x, 2, 0], [0.05, 0.045], 'beam', 8),
      limb([x, 1.62, 0], [near(x * 0.55), 2.02, 0], [0.03, 0.03], 'beam', 7),
      limb([x, 1.99, -0.5], [x, 1.99, 0.5], [0.035, 0.035], 'beam', 7),
    ]),
    limb([-0.52, 1.99, 0], [0.52, 1.99, 0], [0.04, 0.04], 'beam', 7),
    limb([0, 1.98, 0], [0, 2.3, 0], [0.035, 0.035], 'beam', 7),
    ...[-1, 1].flatMap((s) =>
      [-0.36, 0, 0.36].map((z, n) =>
        slab(
          [0.78, 0.37, 0.055],
          (n + (s > 0 ? 1 : 0)) % 2 ? 'tile' : 'tile-warm',
          [near(s * 0.36), near(2.17 + (n % 2) * 0.012), z],
          {
            round: 0.15,
            edge: 0.022,
            fine: 5,
            bevel: 2,
            turn: [-90, near(s * 27), 0],
          },
        ),
      ),
    ),
    limb([0, 2.36, -0.56], [0, 2.36, 0.56], [0.075, 0.075], 'tile-warm', 12),
  ],
  solid: {
    round: [
      { x: -0.5, z: 0, r: 0.08 },
      { x: 0.5, z: 0, r: 0.08 },
    ],
  },
});
