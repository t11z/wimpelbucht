/*
 * What one does something with: the lamp to blink with instead of a bell, a mailbox that could fly, the board with the
 * list, Sputnik's screws, the mast, the telescope and the rocket.
 *
 *   node packs/nightisle/workshop/places.mjs && npx biome check --write packs/nightisle
 */
import { ball, dice, group, joint, limb, near, out, PLANKS, slab, stake, words } from './shapes.mjs';

const TAU = Math.PI * 2;
const spun = (profile, tone, fine = 24, more = {}) => ({ shape: 'turned', profile, fine, tone, ...more });
const ring = (r, thick, tone, at, more = {}) => ({
  shape: 'ring',
  r,
  thick,
  fine: 24,
  sides: 7,
  tone,
  at,
  turn: [90, 0, 0],
  ...more,
});
export const star = (r, inner = 0.46) =>
  `M${Array.from({ length: 10 }, (_, n) => {
    const [a, far] = [(n / 10) * TAU, n % 2 ? r * inner : r];
    return `${near(Math.sin(a) * far, 4)},${near(-Math.cos(a) * far, 4)}`;
  }).join(' L')} Z`;
const starred = (r, tone, at, more = {}) => ({
  shape: 'plate',
  path: star(r),
  thick: near(r * 0.28),
  tone,
  at,
  ...more,
});

/* ------------------------------------------------------------------ one does not ring here, one blinks */

out('signal', {
  parts: [
    stake([0, -0.3, 0], [0, 1.5, 0], [0.09, 0.075], 'post', 10),
    ball([0.13, 0.07, 0.13], 'beam', [0, 1.5, 0], 12),
    // A lamp off a ship, in a fork.
    ...[-1, 1].map((side) => limb([0, 1.52, 0], [side * 0.27, 1.76, 0], [0.028, 0.026], 'gold', 7)),
    ...[-1, 1].map((side) => ball(0.045, 'gold', [side * 0.275, 1.8, 0], 8)),
    group(
      [0, 1.8, 0],
      [
        spun(
          [
            [0, -0.24],
            [0.12, -0.23],
            [0.21, -0.12],
            [0.235, 0.02],
            [0.235, 0.2],
            [0.262, 0.21],
            [0.262, 0.26],
            [0.212, 0.262],
            [0.206, 0.16],
          ],
          'navy',
          26,
        ),
        ball([0.21, 0.035, 0.21], 'star', [0, 0.16, 0], 22),
      ],
      { turn: [82, 0, 0] },
    ),
    // It is shut as long as nobody pulls.
    joint(
      'shutter',
      [0, 1.835, 0.247],
      [
        ...[-0.15, -0.075, 0, 0.075, 0.15].map((y) =>
          slab([near(2 * Math.sqrt(0.215 ** 2 - y * y)), 0.062, 0.016], 'steel', [0, y, 0], {
            round: 0.012,
            edge: 0.005,
            turn: [-22, 0, 0],
          }),
        ),
      ],
    ),
    joint(
      'chain',
      [0.17, 1.62, 0.2],
      [limb([0, 0, 0], [0, -0.44, 0], [0.01, 0.01], 'rope', 4), starred(0.1, 'cap-gold', [0, -0.53, 0])],
    ),
    // What it is for, if somebody should have brought a bell.
    slab([0.86, 0.27, 0.045], 'plank-pale', [0, 0.98, 0.1], { turn: [0, 0, -2] }),
    words('BITTE BLINKEN', [0.78, 0.2], 0.1, 'ink', [0, 0.98, 0.1245], { turn: [0, 0, -2] }),
  ],
  moves: [
    { joint: 'shutter', does: 'swing', slide: [0, 0.36, 0] },
    { joint: 'chain', does: 'swing', turn: [14, 0, 22] },
  ],
  solid: { round: [{ x: 0, z: 0, r: 0.24 }] },
  lamps: [{ at: [0, 1.8, 0.4], r: 6 }],
});

/* ------------------------------------------------------------------ a mailbox that could fly, if it did not have to wait */

out('mailbox', {
  parts: [
    stake([0, -0.3, 0], [0, 1.04, 0], [0.075, 0.06], 'steel', 10),
    ring(0.1, 0.022, 'gold', [0, 1.0, 0]),
    group(
      [0, 1.24, 0],
      [
        spun(
          [
            [0, -0.36],
            [0.19, -0.355],
            [0.22, -0.32],
            [0.24, -0.1],
            [0.24, 0.12],
            [0.21, 0.28],
          ],
          'helmet',
          26,
        ),
        spun(
          [
            [0.213, 0.27],
            [0.218, 0.285],
            [0.16, 0.42],
            [0.07, 0.53],
            [0, 0.56],
          ],
          'red',
          26,
        ),
        ring(0.236, 0.016, 'gold', [0, 0.2, 0], { turn: [90, 0, 0] }),
      ],
      { turn: [-90, 0, 0] },
    ),
    // Its engine is where the letters go in.
    ball([0.17, 0.17, 0.012], 'navy', [0, 1.24, 0.36], 22),
    slab([0.24, 0.035, 0.014], 'ink', [0, 1.28, 0.374], { round: 0.012, edge: 0.004 }),
    ball(0.026, 'gold', [0, 1.17, 0.376], 8),
    ...[-1, 1].map((side) =>
      words('POST', [0.3, 0.13], 0.12, 'red', [near(side * 0.246), 1.25, 0.05], { turn: [0, side * 90, 0] }),
    ),
    // Two of its fins are fins.
    ...[-1, 1].map((side) =>
      group(
        [side * 0.2, 1.12, 0.22],
        [slab([0.2, 0.03, 0.24], 'red', [side * 0.07, 0, 0], { round: 0.05, edge: 0.008, turn: [0, 0, side * -32] })],
      ),
    ),
    // The third one is up as soon as there is something in it.
    joint(
      'fin',
      [0, 1.46, 0.2],
      [
        slab([0.032, 0.26, 0.2], 'red', [0, 0.11, 0.02], { round: 0.02, edge: 0.01, turn: [-14, 0, 0] }),
        starred(0.075, 'cap-gold', [0.024, 0.15, 0], { turn: [0, 90, 0] }),
      ],
    ),
  ],
  moves: [{ joint: 'fin', does: 'raise', turn: [78, 0, 0] }],
  solid: { round: [{ x: 0, z: 0, r: 0.28 }] },
});

/* ------------------------------------------------------------------ the board with the list, and a mushroom to read it by */

{
  const cap = (k) => {
    const a = (k * Math.PI) / 2;
    return [near(1.02 * Math.cos(a) ** 0.82), near(0.46 * Math.sin(a) ** 1.08)];
  };
  out('list', {
    parts: [
      stake([-0.6, -0.3, -0.03], [-0.6, 2.02, -0.03], [0.075, 0.065], 'beam', 9),
      stake([0.6, -0.3, -0.03], [0.6, 2.02, -0.03], [0.075, 0.065], 'beam', 9),
      ...[0.66, 0.9, 1.14, 1.38, 1.62].map((y, n) => slab([1.36, 0.225, 0.05], PLANKS[n % 3], [0, y, 0.03])),
      limb([-0.72, 1.9, -0.03], [0.72, 1.9, -0.03], [0.05, 0.05], 'beam', 9),
      // The mushroom grew over it by itself, and only then did it get a roof.
      group(
        [0.05, 2.04, 0.02],
        [
          spun(
            [[0.95, -0.03], [1.02, -0.015], ...[0.08, 0.2, 0.36, 0.54, 0.72, 0.88].map(cap), [0, 0.46]],
            {
              along: 'y',
              tones: ['cap-gold-hem', 'cap-gold'],
              at: [0.08],
            },
            34,
          ),
          spun(
            [
              [0, 0.02],
              [0.5, 0.01],
              [0.95, -0.03],
            ],
            'gill',
            34,
          ),
          ...[
            [0.3, 0.62, 0.13],
            [1.4, 0.5, 0.1],
            [2.5, 0.66, 0.12],
            [3.7, 0.56, 0.11],
            [4.9, 0.62, 0.13],
            [5.7, 0.3, 0.09],
          ].map(([a, k, r]) => {
            const [far, y] = cap(k);
            return {
              ...ball([r, near(r * 0.3), r], 'spot', [near(Math.sin(a) * far), near(y), near(Math.cos(a) * far)], 8),
              turn: [near(Math.cos(a) * 46 * (1 - k * 0.5), 1), 0, near(-Math.sin(a) * 46 * (1 - k * 0.5), 1)],
            };
          }),
        ],
        { turn: [6, 0, -4], scale: [1, 1, 0.6] },
      ),
    ],
    solid: { boxes: [{ x: 0, z: 0, w: 0.7, d: 0.12 }] },
    lamps: [{ at: [0, 1.9, 0.5], r: 6.5 }],
  });
}

/* ------------------------------------------------------------------ what is left over whenever he has put something together */

const screw = (at, turn, size = 1) =>
  group(
    at,
    [
      spun(
        [
          [0, 0],
          [near(0.014 * size), near(0.03 * size)],
          [near(0.017 * size), near(0.13 * size)],
        ],
        'steel',
        7,
      ),
      spun(
        [
          [near(0.018 * size), near(0.128 * size)],
          [near(0.04 * size), near(0.134 * size)],
          [near(0.036 * size), near(0.156 * size)],
          [0, near(0.162 * size)],
        ],
        'gold',
        8,
      ),
    ],
    { turn },
  );
const nut = (at, turn, size = 1) => ({
  shape: 'ring',
  r: near(0.032 * size),
  thick: near(0.014 * size),
  fine: 6,
  sides: 4,
  tone: 'seam',
  at,
  turn,
});
{
  const { roll, between } = dice(77);
  /** A box full of them. */
  const crate = (x, z, label, turn, many) =>
    group(
      [x, 0.8, z],
      [
        slab([0.46, 0.03, 0.38], 'plank', [0, 0.015, 0]),
        ...[-1, 1].map((s) => slab([0.03, 0.19, 0.38], 'plank-warm', [near(s * 0.225), 0.11, 0])),
        ...[-1, 1].map((s) => slab([0.46, 0.19, 0.03], s > 0 ? 'plank-pale' : 'plank', [0, 0.11, near(s * 0.185)])),
        words(label, [0.4, 0.13], 0.085, 'ink', [0, 0.11, 0.202]),
        slab([0.4, 0.06, 0.32], 'steel', [0, 0.13, 0], { round: 0.05, edge: 0.02 }),
        ...Array.from({ length: many }, (_, n) => {
          const at = [between(-0.16, 0.16), between(0.15, 0.2), between(-0.12, 0.12)];
          return n % 3 === 2
            ? nut(at, [between(-60, 60), between(0, 180), 0], 1.3)
            : screw(at, [near((roll() < 0.5 ? 1 : -1) * between(58, 88), 1), between(0, 360), 0], 1.25);
        }),
      ],
      { turn },
    );
  out('workbench', {
    parts: [
      ...[-0.86, 0.86].flatMap((x) => [
        stake([x, -0.25, -0.34], [near(x * 0.94), 0.76, -0.16], [0.05, 0.045], 'post'),
        stake([x, -0.25, 0.34], [near(x * 0.94), 0.76, 0.16], [0.05, 0.045], 'post'),
        slab([0.08, 0.07, 0.62], 'beam', [near(x * 0.94), 0.73, 0]),
      ]),
      ...[-0.29, 0, 0.29].map((z, n) => slab([2.2, 0.055, 0.27], PLANKS[n], [0, 0.79, z])),
      crate(-0.72, 0.02, 'GROSS', [0, 7, 0], 9),
      crate(-0.12, -0.04, 'KLEIN', [0, -4, 0], 9),
      crate(0.5, 0.03, 'ÜBRIG', [0, 5, 0], 12),
      // These did not fit in, and that is a good sign.
      screw([0.94, 0.84, 0.18], [84, 40, 0], 1.25),
      screw([0.98, 0.84, -0.06], [86, 130, 0], 1.25),
      nut([0.86, 0.83, -0.2], [90, 0, 0], 1.5),
      nut([-0.42, 0.83, 0.3], [90, 0, 0], 1.5),
      // A spanner.
      slab([0.34, 0.02, 0.055], 'seam', [0.14, 0.835, 0.31], { turn: [0, 12, 0], edge: 0.006 }),
      ring(0.05, 0.018, 'seam', [0.32, 0.835, 0.272], { fine: 12, sides: 5 }),
      // A small mushroom that he has screwed on to see something.
      limb([1.0, 0.8, -0.3], [1.02, 1.32, -0.28], [0.035, 0.03], 'stem', 8),
      spun(
        [
          [0.17, 1.3],
          [0.19, 1.31],
          [0.165, 1.37],
          [0.1, 1.43],
          [0, 1.45],
        ],
        'cap-mint',
        16,
        { at: [1.02, 0, -0.28] },
      ),
      spun(
        [
          [0, 1.32],
          [0.17, 1.3],
        ],
        'gill',
        16,
        { at: [1.02, 0, -0.28] },
      ),
    ],
    solid: { boxes: [{ x: 0, z: 0, w: 1.1, d: 0.45 }] },
    lamps: [{ at: [0.9, 1.25, 0.1], r: 5 }],
  });
}

/* ------------------------------------------------------------------ the mast */

out('mast', {
  parts: [
    stake([0, -0.5, 0], [0, 6.1, 0], [0.12, 0.06], 'post', 12),
    ...[0.32, 0.5].map((y) => ring(near(0.126 - y * 0.01), 0.02, 'gold', [0, y, 0])),
    ball([0.09, 0.06, 0.09], 'gold', [0, 6.1, 0], 12),
    starred(0.3, 'star', [0, 6.27, 0]),
    // Stones that keep it upright.
    ...Array.from({ length: 7 }, (_, n) => {
      const a = (n / 7) * TAU + 0.2;
      const r = 0.2 + 0.05 * (n % 3);
      return ball(
        [r, near(r * 0.7), near(r * 0.85)],
        n % 2 ? 'stone' : 'stone-pale',
        [near(Math.sin(a) * 0.42), 0.03, near(Math.cos(a) * 0.42)],
        9,
      );
    }),
    limb([0.1, 1.05, 0.04], [0.1, 5.95, 0.02], [0.012, 0.012], 'rope', 4),
    limb([-0.02, 1.05, 0.11], [0.1, 1.05, 0.06], [0.02, 0.02], 'gold', 5),
  ],
  solid: {
    round: [
      { x: 0, z: 0, r: 0.5, high: 0.5 },
      { x: 0, z: 0, r: 0.16 },
    ],
  },
  lamps: [{ at: [0, 6.3, 0], r: 6 }],
});

/* ------------------------------------------------------------------ Luna's telescope */

out('telescope', {
  parts: [
    ...[20, 140, 260].flatMap((turn) => {
      const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
      return [
        limb([near(s * 0.62), -0.08, near(c * 0.62)], [near(s * 0.07), 1.3, near(c * 0.07)], [0.04, 0.036], 'beam', 8),
        ball([0.06, 0.05, 0.06], 'navy', [near(s * 0.62), 0, near(c * 0.62)], 8),
      ];
    }),
    ring(0.34, 0.016, 'post', [0, 0.55, 0], { sides: 5 }),
    ball(0.1, 'beam', [0, 1.34, 0], 12),
    // It looks to the south, where the bay is, and far up.
    group(
      [0, 1.5, 0],
      [
        limb([0, 0, -0.78], [0, 0, -0.5], [0.055, 0.06], 'navy', 12),
        limb([0, 0, -0.52], [0, 0, 0.12], [0.1, 0.11], 'gold', 18),
        limb([0, 0, 0.1], [0, 0, 0.82], [0.14, 0.155], 'cap-gold', 20),
        ...[
          [-0.5, 0.108],
          [0.1, 0.15],
          [0.8, 0.168],
        ].map(([z, r]) => ring(r, 0.022, 'gold', [0, 0, z], { turn: [0, 0, 0], fine: 22 })),
        ball([0.135, 0.135, 0.03], 'glass', [0, 0, 0.86], 18),
        limb([0, 0.15, -0.36], [0, 0.17, 0.05], [0.03, 0.034], 'navy', 8),
        starred(0.075, 'red', [0.152, 0.02, 0.45], { turn: [0, 90, 0] }),
        starred(0.075, 'red', [-0.152, 0.02, 0.45], { turn: [0, -90, 0] }),
      ],
      { turn: [-36, 0, 0] },
    ),
  ],
  solid: { round: [{ x: 0, z: 0, r: 0.55 }] },
});

/* ------------------------------------------------------------------ the rocket */

{
  const FEET = [0, 120, 240];
  const body = [
    [0.52, 0.72],
    [0.7, 0.98],
    [0.86, 1.45],
    [0.93, 2],
    [0.9, 2.55],
    [0.79, 3.05],
    [0.62, 3.5],
  ];
  const fin = 'M0.5,-1.95 C0.95,-1.8 1.45,-1.2 1.52,0 L1.18,0 C1.1,-0.42 0.85,-0.66 0.46,-0.78 Z';
  out('rocket', {
    parts: [
      spun([[0, 0.72], ...body], 'suit', 40),
      // Below the hatch it is painted in squares, as one knows it from rockets.
      spun(
        [
          [0.714, 0.98],
          [0.874, 1.45],
        ].map(([r, y]) => [r, y]),
        { checks: ['suit', 'red'], size: 0.235 },
        40,
      ),
      spun(
        [
          [0.636, 3.48],
          [0.632, 3.54],
          [0.42, 3.98],
          [0.19, 4.34],
          [0.06, 4.5],
          [0, 4.52],
        ],
        'red',
        36,
      ),
      ring(0.63, 0.032, 'gold', [0, 3.5, 0], { fine: 32 }),
      // On top is what used to be a funnel.
      spun(
        [
          [0.085, 4.46],
          [0.05, 4.62],
          [0.03, 4.86],
          [0, 4.87],
        ],
        'gold',
        12,
      ),
      ball(0.055, 'red-lamp', [0, 4.9, 0], 10),
      // The engine.
      spun(
        [
          [0.3, 0.36],
          [0.36, 0.3],
          [0.44, 0.31],
          [0.38, 0.5],
          [0.3, 0.74],
        ],
        'steel',
        26,
      ),
      spun(
        [
          [0, 0.42],
          [0.3, 0.36],
        ],
        'ink',
        20,
      ),
      ...FEET.map((turn) =>
        group([0, 0, 0], [{ shape: 'plate', path: fin, thick: 0.14, tone: 'red', at: [0, 0.03, 0] }], {
          turn: [0, turn - 30, 0],
        }),
      ),
      // One looks out here, and gets in below.
      group(
        [0, 2.52, 0.9],
        [
          ring(0.27, 0.05, 'gold', [0, 0, 0], { turn: [0, 0, 0], fine: 28 }),
          ball([0.25, 0.25, 0.05], 'glass', [0, 0, 0.01], 22),
        ],
        { turn: [-7, 0, 0] },
      ),
      group(
        [0, 1.72, 0.9],
        [
          slab([0.62, 0.78, 0.07], 'helmet', [0, 0, 0], { round: 0.2, edge: 0.03, fine: 6, bevel: 2 }),
          slab([0.5, 0.66, 0.02], 'seam', [0, 0, 0.042], { round: 0.16, edge: 0.008, fine: 5 }),
          ring(0.075, 0.018, 'gold', [0.13, 0, 0.08], { turn: [0, 0, 0], fine: 14, sides: 6 }),
        ],
        { turn: [4, 0, 0] },
      ),
      // Its name, so that it knows where it belongs.
      group(
        [0, 3.02, 0.84],
        [
          slab([0.94, 0.2, 0.035], 'plank-pale', [0, 0, 0]),
          words('HEIMWEH', [0.86, 0.17], 0.13, 'ink', [0, 0, 0.0195]),
        ],
        { turn: [-13, 0, 0] },
      ),
      // The ladder leans on it.
      ...[-0.24, 0.24].map((x) => limb([x, 0, 1.72], [x, 1.42, 1.0], [0.035, 0.035], 'gold', 7)),
      ...[0.2, 0.46, 0.72, 0.98, 1.24].map((y) => {
        const z = near(1.72 - (y / 1.42) * 0.72);
        return limb([-0.24, y, z], [0.24, y, z], [0.026, 0.026], 'gold', 6);
      }),
    ],
    solid: { round: [{ x: 0, z: 0, r: 1.05 }], boxes: [{ x: 0, z: 1.35, w: 0.3, d: 0.45, high: 1.2 }] },
    lamps: [{ at: [0, 2.5, 1.3], r: 7 }],
  });
}
