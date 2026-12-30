/*
 * Everything small that stands around on the island. Boards and posts repeat themselves, so they are counted out here.
 *
 *   node packs/treehouse/workshop/things.mjs && npx biome check --write packs/treehouse
 */
import { ball, dice, limb, near, out, rafters, shingles, slab } from './shapes.mjs';

/* ------------------------------------------------------------------ the bell at the foot of the stairs */

const BELL_ROOF = { long: 2.1, deep: 0.62, high: 0.5, at: [0, 2.5, 0], many: 6 };
out('bell', {
  parts: [
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.62, -0.15, 0], [s * 0.575, 2.88, 0], [0.1, 0.082], 'beam', 10),
      ...rafters(BELL_ROOF, s * 0.8),
    ]),
    limb([-0.95, 2.44, 0], [0.95, 2.44, 0], [0.09, 0.09], 'post', 10),
    limb([-0.56, 1.98, 0], [-0.24, 2.4, 0], [0.045, 0.045], 'post', 7),
    limb([0.56, 1.98, 0], [0.24, 2.4, 0], [0.045, 0.045], 'post', 7),
    ...shingles(BELL_ROOF),
    limb([-1.08, 3.02, 0], [1.08, 3.02, 0], [0.045, 0.045], 'beam', 7),
    {
      shape: 'joint',
      id: 'bell',
      at: [0, 2.34, 0],
      parts: [
        limb([0, 0.06, 0], [0, -0.08, 0], [0.03, 0.03], 'beam', 6),
        {
          shape: 'turned',
          profile: [
            [0, -0.2],
            [0.14, -0.3],
            [0.21, -0.45],
            [0.25, -0.46],
            [0.23, -0.42],
            [0.17, -0.3],
            [0.15, -0.12],
            [0.1, -0.04],
            [0, -0.02],
          ],
          fine: 22,
          tone: 'brass',
        },
        ball(0.055, 'beam', [0, -0.46, 0], 10),
        limb([0, -0.48, 0], [0.02, -1.16, 0.02], [0.014, 0.014], 'rope', 5),
        ball(0.05, 'berry', [0.02, -1.2, 0.02], 10),
      ],
    },
  ],
  moves: [{ joint: 'bell', does: 'swing', turn: [0, 0, 16] }],
  solid: {
    round: [
      { x: -0.6, z: 0, r: 0.16 },
      { x: 0.6, z: 0, r: 0.16 },
    ],
  },
});

/* ------------------------------------------------------------------ the board with the list */

out('list', {
  parts: [
    // The roof lies on them.
    limb([-0.6, -0.15, -0.03], [-0.6, 2.15, -0.03], [0.07, 0.06], 'beam'),
    limb([0.6, -0.15, -0.03], [0.6, 2.15, -0.03], [0.07, 0.06], 'beam'),
    ...[0.66, 0.9, 1.14, 1.38, 1.62].map((y, n) =>
      slab([1.36, 0.225, 0.05], ['plank', 'plank-warm', 'plank-pale'][n % 3], [0, y, 0.03]),
    ),
    ...shingles({ long: 1.7, deep: 0.36, high: 0.28, at: [0, 1.96, 0], many: 5, rows: 2 }),
    limb([-0.88, 2.27, 0], [0.88, 2.27, 0], [0.035, 0.035], 'beam', 7),
  ],
  solid: { boxes: [{ x: 0, z: 0, w: 0.7, d: 0.12 }] },
});

/* ------------------------------------------------------------------ where boughs become beams */

const horse = (x) => [
  limb([x, -0.05, -0.42], [x, 0.98, 0.3], [0.05, 0.045], 'post'),
  limb([x, -0.05, 0.42], [x, 0.98, -0.3], [0.05, 0.045], 'post'),
];
out('saw', {
  parts: [
    ...horse(-0.55),
    ...horse(0.55),
    limb([-0.55, 0.48, 0], [0.55, 0.48, 0], [0.04, 0.04], 'beam', 7),
    limb([-1.15, 0.86, 0], [1.1, 0.88, 0], [0.15, 0.13], 'bark', 14),
    { ...ball([0.012, 0.148, 0.148], 'cut', [-1.152, 0.86, 0], 14) },
    { ...ball([0.012, 0.128, 0.128], 'cut', [1.102, 0.88, 0], 14) },
    // The finished ones wait beside it.
    ...[
      [0, 0],
      [0.3, 0],
      [0.6, 0],
      [0.15, 1],
      [0.45, 1],
      [0.3, 2],
    ].map(([x, n], k) =>
      slab(
        [0.26, 0.24, 2.1],
        ['plank', 'plank-pale', 'plank-warm'][k % 3],
        [near(1.75 + x), near(0.14 + n * 0.25), near(-0.1 + (k % 2) * 0.07)],
        {
          round: 0.03,
          edge: 0.02,
        },
      ),
    ),
    slab([0.12, 0.08, 0.12], 'beam', [1.7, 0.02, 0.7]),
    slab([0.12, 0.08, 0.12], 'beam', [2.4, 0.02, -0.8]),
  ],
  solid: {
    boxes: [
      { x: 0, z: 0, w: 0.75, d: 0.4 },
      { x: 2.05, z: -0.05, w: 0.45, d: 1.05 },
    ],
  },
});

/* ------------------------------------------------------------------ Flora's mailbox */

const { roll, between } = dice(11);
/** A letter: it stands upright and shows its seal. turn as everywhere: first z, then y, then x. */
const letter = (at, turn, [w, h] = [0.3, 0.2]) => ({
  shape: 'group',
  at,
  turn,
  parts: [
    slab([w, h, 0.014], 'white', [0, 0, 0], { round: 0.014, edge: 0.004 }),
    ...[-1, 1].map((s) =>
      limb([s * (w / 2 - 0.012), h / 2 - 0.012, 0.007], [0, -0.012, 0.009], [0.004, 0.004], 'fold', 4),
    ),
    ball([0.024, 0.024, 0.008], 'berry', [0, -0.012, 0.012], 6),
  ],
});

out('mailbox', {
  parts: [
    limb([0, -0.15, 0], [0, 1.08, 0], [0.075, 0.06], 'post', 10),
    limb([0, 0.7, 0], [0, 1.06, 0.22], [0.035, 0.035], 'beam', 7),
    slab([0.5, 0.05, 0.66], 'beam', [0, 1.1, 0]),
    slab([0.46, 0.24, 0.62], 'fox', [0, 1.24, 0], { round: 0.02, edge: 0.012 }),
    limb([0, 1.35, -0.31], [0, 1.35, 0.31], [0.23, 0.23], 'fox', 22),
    // Its lid, and what one opens it with.
    slab([0.4, 0.2, 0.02], 'fox-deep', [0, 1.25, 0.315]),
    ball([0.2, 0.2, 0.014], 'fox-deep', [0, 1.35, 0.316], 18),
    ball(0.028, 'brass', [0, 1.45, 0.335], 8),
    {
      shape: 'words',
      size: [0.4, 0.13],
      text: { de: 'FLORA' },
      high: 0.105,
      tone: 'white',
      at: [0.234, 1.25, 0],
      turn: [0, 90, 0],
    },
    {
      shape: 'words',
      size: [0.4, 0.13],
      text: { de: 'FLORA' },
      high: 0.105,
      tone: 'white',
      at: [-0.234, 1.25, 0],
      turn: [0, -90, 0],
    },
    {
      shape: 'joint',
      id: 'flag',
      at: [0.255, 1.3, -0.12],
      parts: [
        limb([0, 0, 0], [0, 0, -0.3], [0.014, 0.014], 'beam', 6),
        slab([0.02, 0.13, 0.17], 'brass', [0, 0.05, -0.26]),
      ],
    },
  ],
  moves: [{ joint: 'flag', does: 'raise', turn: [90, 0, 0] }],
  solid: { round: [{ x: 0, z: 0, r: 0.3 }] },
});

/** What has come in the meantime. It does not fit in any more, so it lies around the post, so high at such a distance. */
const heapAt = (far) => 0.34 * Math.max(0, 1 - far / 1.02) ** 1.2;
const heap = Array.from({ length: 58 }, (_, n) => {
  const [turn, far] = [n * 137.5, 0.16 + 0.92 * Math.sqrt((n + 0.5) / 58)];
  const top = heapAt(far);
  const steep = far > 0.9 ? 4 : 16;
  return letter(
    [
      near(Math.sin((turn * Math.PI) / 180) * far),
      near(0.022 + top + roll() * 0.035),
      near(Math.cos((turn * Math.PI) / 180) * far),
    ],
    [near(-90 + between(-steep, steep), 1), between(-steep, steep), between(0, 360)],
    roll() < 0.25 ? [0.24, 0.17] : [0.3, 0.2],
  );
});
/** A bundle with a string around it. */
const bundle = ([x, y, z], turn, many) => ({
  shape: 'group',
  at: [x, y, z],
  turn: [0, turn, 0],
  parts: [
    ...Array.from({ length: many }, (_, n) =>
      slab(
        [0.3, 0.026, 0.2],
        n % 2 ? 'white' : 'fold',
        [between(-0.012, 0.012), near(0.015 + n * 0.028), between(-0.01, 0.01)],
        { turn: [0, between(-5, 5), 0], edge: 0.004, round: 0.012 },
      ),
    ),
    slab([0.022, near(many * 0.028 + 0.008), 0.216], 'berry', [0, near(many * 0.014), 0], {
      edge: 0.003,
      round: 0.004,
    }),
    slab([0.316, near(many * 0.028 + 0.008), 0.022], 'berry', [0, near(many * 0.014), 0], {
      edge: 0.003,
      round: 0.004,
    }),
  ],
});
out('letters', {
  parts: [
    ...heap,
    // Whatever lies below those.
    {
      shape: 'turned',
      profile: [1.02, 0.8, 0.55, 0.3, 0].map((far) => [far, near(heapAt(far))]),
      fine: 18,
      tone: 'fold',
    },
    bundle([0.78, 0.02, 0.5], 24, 7),
    bundle([-0.84, 0.02, 0.36], -38, 5),
    // On top of the box.
    bundle([0, 1.574, -0.05], 12, 0 + 3),
    // The lid does not shut any more.
    ...[
      [-0.13, 1.4, 0.36, 8, 12],
      [0.1, 1.42, 0.37, -14, -9],
      [0, 1.3, 0.38, 4, 2],
      [-0.12, 1.22, 0.4, 24, 15],
      [0.13, 1.24, 0.41, -21, -12],
      [0.02, 1.16, 0.43, 7, 28],
      [-0.05, 1.47, 0.35, -28, 5],
    ].map(([x, y, z, spin, side]) => letter([x, y, z], [near(-24 + spin * 0.3, 1), side, spin])),
  ],
  solid: { round: [{ x: 0, z: 0, r: 0.72, high: 0.4 }] },
});

/* ------------------------------------------------------------------ what Suri writes on the tree */

const board = (y, wide, high, tone, turn, words, size, more = []) => ({
  shape: 'group',
  at: [0, y, 0.05],
  turn: [0, 0, turn],
  parts: [
    slab([wide, high, 0.045], tone, [0, 0, 0]),
    ...[-1, 1].map((s) => ball(0.016, 'beam', [near(s * (wide / 2 - 0.06)), 0, 0.026], 6)),
    {
      shape: 'words',
      size: [near(wide - 0.16), near(high - 0.03)],
      text: { de: words },
      high: size,
      tone: 'ink',
      at: [0, 0, 0.0245],
    },
    ...more,
  ],
});
out('address', {
  parts: [
    limb([0, -0.15, 0], [0, 1.78, 0], [0.075, 0.06], 'post', 10),
    ball([0.09, 0.05, 0.09], 'beam', [0, 1.79, 0], 10),
    board(1.52, 1.12, 0.32, 'plank-pale', -2, 'FLORA', 0.22),
    board(1.16, 1, 0.25, 'plank', 1.5, 'ganz oben', 0.15),
    // Her own note says left.
    board(0.86, 0.86, 0.22, 'plank-warm', -1, 'links', 0.14, [
      slab([0.56, 0.026, 0.01], 'berry', [0, 0.005, 0.03], { turn: [0, 0, 7], edge: 0.003, round: 0.004 }),
    ]),
    board(0.57, 0.92, 0.24, 'plank-pale', 3, 'rechts', 0.15),
  ],
  solid: { round: [{ x: 0, z: 0, r: 0.3 }] },
});

/* ------------------------------------------------------------------ on her deck */

out('telescope', {
  parts: [
    ...[0, 120, 240].map((turn) => {
      const [u, v] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
      return limb(
        [near(u * 0.44), 0, near(v * 0.44)],
        [near(u * 0.05), 1.08, near(v * 0.05)],
        [0.03, 0.028],
        'beam',
        7,
      );
    }),
    { shape: 'ring', r: 0.26, thick: 0.014, tone: 'brass', at: [0, 0.42, 0], turn: [90, 0, 0] },
    ball(0.075, 'brass', [0, 1.12, 0], 12),
    {
      shape: 'group',
      at: [0, 1.22, 0],
      turn: [-9, 0, 0],
      parts: [
        limb([0, 0, -0.46], [0, 0, 0.12], [0.06, 0.075], 'post', 14),
        limb([0, 0, 0.12], [0, 0, 0.62], [0.09, 0.105], 'fox', 16),
        ...[-0.44, 0.12, 0.6].map((z, n) =>
          limb([0, 0, z], [0, 0, z + 0.05], [0.074 + n * 0.02, 0.074 + n * 0.02], 'brass', 16),
        ),
        ball([0.09, 0.09, 0.02], 'glass', [0, 0, 0.64], 14),
      ],
    },
  ],
  solid: { round: [{ x: 0, z: 0, r: 0.42 }] },
});
