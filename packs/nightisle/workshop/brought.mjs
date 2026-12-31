/*
 * What comes of everything that one brings along. It is all for one breakfast, so it all stands in one place, and every
 * drawing is counted from the middle of the table. What the two say about it is in texts.txt and on the lists.
 *
 *   node packs/nightisle/workshop/brought.mjs && npx biome check --write packs/nightisle
 */
import { ball, dice, group, joint, limb, near, out, slab, stake, words } from './shapes.mjs';
import { shroom } from './things.mjs';

const spun = (profile, tone, fine = 20, more = {}) => ({ shape: 'turned', profile, fine, tone, ...more });
const { between } = dice(19);
/** The top of the table is as high as this, and with the cloth on it a bit higher. */
const TOP = 0.76;
const CLOTH = 0.778;

/* ------------------------------------------------------------------ first stage: a table */

out('table', {
  parts: [
    // Five boards. One of them has not been told how long the others are.
    ...[-0.42, -0.21, 0, 0.21, 0.42].map((z, n) =>
      slab([[2.9, 2.96, 3.16, 2.9, 2.94][n], 0.05, 0.2], ['plank', 'plank-pale', 'plank-warm'][n % 3], [
        [0, 0.02, 0.1, -0.02, 0][n],
        TOP - 0.025,
        z,
      ]),
    ),
    ...[-1.12, 1.12].flatMap((x) => [
      limb([x, -0.12, 0.46], [x, TOP - 0.05, -0.3], [0.045, 0.04], 'beam', 8),
      limb([x, -0.12, -0.46], [x, TOP - 0.05, 0.3], [0.045, 0.04], 'beam', 8),
      slab([0.09, 0.05, 0.9], 'beam', [x, TOP - 0.075, 0]),
    ]),
    limb([-1.12, 0.32, 0], [1.12, 0.32, 0], [0.032, 0.032], 'beam', 7),
  ],
  solid: { boxes: [{ x: 0, z: 0, w: 1.5, d: 0.52, high: 1 }] },
});

/** Logs that the sea has brought, flat enough to sit on. */
const log = (z, turn) =>
  group(
    [0, 0, z],
    [
      ...[-0.82, 0.8].map((x) => stake([x, -0.12, 0], [x, 0.26, 0], [0.13, 0.12], 'drift-deep', 10)),
      limb([-1.34, 0.3, 0.02], [1.32, 0.31, -0.01], [0.12, 0.105], 'drift', 12),
      slab([2.5, 0.04, 0.23], 'drift-pale', [0, 0.4, 0], { round: 0.05 }),
      limb([1.0, 0.3, 0.02], [1.2, 0.36, 0.21], [0.045, 0.03], 'drift', 7),
    ],
    { turn: [0, turn, 0] },
  );
const SEATS = [-0.84, 0, 0.84];
out('benches', {
  parts: [log(1.02, 0), log(-1.02, 180)],
  solid: {
    boxes: [
      { x: 0, z: 1.02, w: 1.36, d: 0.16, high: 0.42 },
      { x: 0, z: -1.02, w: 1.36, d: 0.16, high: 0.42 },
    ],
  },
  seats: [
    ...SEATS.map((x) => ({ at: [x, 0.42, 1.02], turn: 180 })),
    ...SEATS.map((x) => ({ at: [x, 0.42, -1.02], turn: 0 })),
  ],
});

/* ------------------------------------------------------------------ tucked in, a table sleeps better too */

const cushion = (size, tone, at, more = {}) =>
  slab(size, tone, at, { round: 0.08, edge: 0.05, fine: 3, bevel: 3, ...more });
const starry = (many, wide, deep) =>
  Array.from({ length: many }, (_, n) =>
    ball(
      [0.035, 0.006, 0.035],
      n % 3 ? 'star' : 'cap-gold',
      [near(-wide / 2 + (wide * (n + 0.5)) / many), 0.009, near(between(-deep / 2, deep / 2))],
      7,
    ),
  );
out('cloth', {
  parts: [
    group(
      [0.22, TOP + 0.009, 0],
      [slab([2.46, 0.018, 1.1], 'quilt', [0, 0, 0], { round: 0.03, edge: 0.006 }), ...starry(12, 2.2, 0.9)],
    ),
    // It hangs down on all sides that have one.
    ...[-1, 1].map((s) =>
      slab([2.46, 0.3, 0.02], 'quilt', [0.22, near(TOP - 0.13), near(s * 0.55)], {
        round: 0.05,
        edge: 0.006,
        turn: [s * -4, 0, 0],
      }),
    ),
    // Turned back at the top, as it should be.
    slab([0.26, 0.028, 1.12], 'sheet', [-0.88, near(TOP + 0.022), 0], { round: 0.03, edge: 0.008 }),
    ...[-1, 1].map((s) =>
      slab([0.26, 0.24, 0.024], 'sheet', [-0.88, near(TOP - 0.1), near(s * 0.562)], {
        round: 0.03,
        edge: 0.008,
        turn: [s * -4, 0, 0],
      }),
    ),
    cushion([0.34, 0.13, 0.62], 'pillow', [-1.24, near(TOP + 0.06), 0.02], { turn: [0, 4, 3] }),
  ],
});
out('cloth-folded', {
  parts: [
    cushion([0.7, 0.1, 0.5], 'quilt', [0, 0.05, 0]),
    cushion([0.68, 0.09, 0.48], 'sheet', [0.01, 0.13, 0], { turn: [0, 3, 0] }),
    cushion([0.66, 0.09, 0.47], 'quilt', [0, 0.21, 0.01]),
    cushion([0.46, 0.13, 0.34], 'pillow', [0, 0.31, 0], { turn: [0, -9, 0] }),
  ],
});

/* ------------------------------------------------------------------ whoever wants to shine along gets a glass */

const jar = ([x, y, z], seed, high = 0.3) =>
  group(
    [x, y, z],
    [
      spun(
        [
          [0, 0],
          [0.088, 0.002],
          [0.1, 0.02],
          [0.1, 0.05],
          [0.09, 0.055],
          [0, 0.055],
        ],
        'moss',
        16,
      ),
      ...shroom({ high, wide: 0.1, tone: 'cap-glow', seed, spots: 4, skirt: false, fine: 12, foot: -0.03 }),
      // Only the rim of the glass: one looks through the rest.
      {
        shape: 'ring',
        r: 0.098,
        thick: 0.008,
        fine: 18,
        sides: 5,
        tone: 'glass',
        at: [0, near(high + 0.12), 0],
        turn: [90, 0, 0],
      },
      ...[20, 110, 200, 290].map((turn) => {
        const [s, c] = [Math.sin((turn * Math.PI) / 180) * 0.099, Math.cos((turn * Math.PI) / 180) * 0.099];
        return limb([near(s), 0.03, near(c)], [near(s), near(high + 0.12), near(c)], [0.0065, 0.0065], 'glass', 4);
      }),
    ],
  );
/** There is room for one between the pot and the doughnuts, for one before the pans, and for one behind them. */
const JARS = [
  [-0.62, 0.02],
  [0.1, -0.04],
  [1.28, 0.03],
];
out('lamps', {
  parts: JARS.map(([x, z], n) => jar([x, CLOTH, z], 41 + n, 0.24 + 0.03 * n)),
  lamps: [{ at: [0.3, 1.2, 0], r: 6 }],
});
out('lamps-waiting', {
  parts: [
    [-0.3, 0.05],
    [0, -0.08],
    [0.28, 0.06],
  ].map(([x, z], n) => jar([x, -0.01, z], 41 + n, 0.24 + 0.03 * n)),
  lamps: [{ at: [0, 0.4, 0.1], r: 4 }],
});

/* ------------------------------------------------------------------ second stage: something to eat */

/** Six of them have a plate each. The first one sits a bit askew, because the blanket is turned back there. */
const PLATES = [-0.6, 0.1, 0.84];
const plate = ([x, z], tone, rim) =>
  group(
    [x, CLOTH, z],
    [
      spun(
        [
          [0.052, 0],
          [0.08, 0.004],
          [0.13, 0.022],
          [0.133, 0.029],
          [0.09, 0.017],
          [0, 0.015],
        ],
        tone,
        18,
      ),
      ...[
        [0.131, 0.007],
        [0.086, 0.004],
      ].map(([r, thick], n) => ({
        shape: 'ring',
        r,
        thick,
        fine: 18,
        sides: 4,
        tone: rim,
        at: [0, n ? 0.017 : 0.027, 0],
        turn: [90, 0, 0],
      })),
    ],
  );
out('plates', {
  parts: [
    ...PLATES.flatMap((x, n) => [
      plate([x, 0.33], ...(n % 2 ? ['clay-pale', 'clay'] : ['clay', 'clay-pale'])),
      plate([x, -0.33], ...(n % 2 ? ['clay', 'clay-pale'] : ['clay-pale', 'clay'])),
    ]),
    // One of them has lain on a roof before, and fallen off it before.
    ...[
      [0.045, 0.36, 24],
      [0.075, 0.31, -38],
      [0.12, 0.28, 20],
    ].map(([x, z, turn]) =>
      slab([0.052, 0.003, 0.007], 'clay-dark', [x, near(CLOTH + 0.019), z], { turn: [0, turn, 0] }),
    ),
    // And one is for somebody who could not sit down on the bench.
    group(
      [2.24, 0, 0.2],
      [
        spun(
          [
            [0.3, -0.02],
            [0.45, 0.02],
            [0.49, 0.2],
            [0.47, 0.27],
            [0.43, 0.265],
            [0.37, 0.1],
            [0, 0.08],
          ],
          'clay',
          26,
        ),
        slab([0.54, 0.17, 0.1], 'clay-pale', [0, 0.145, 0.468], { round: 0.04, edge: 0.014, fine: 2 }),
        words('NACHT', [0.46, 0.12], 0.115, 'clay-dark', [0, 0.145, 0.522]),
      ],
      { turn: [0, 14, 0] },
    ),
  ],
  solid: { round: [{ x: 2.24, z: 0.2, r: 0.5, high: 0.28 }] },
});

const krapfen = ([x, y, z], turn) =>
  group(
    [x, y, z],
    [
      ball([0.088, 0.062, 0.088], 'dough', [0, 0.06, 0], 14),
      {
        shape: 'ring',
        r: 0.082,
        thick: 0.013,
        fine: 16,
        sides: 5,
        tone: 'dough-pale',
        at: [0, 0.06, 0],
        turn: [90, 0, 0],
      },
      ball([0.066, 0.024, 0.066], 'sugar', [0, 0.103, 0], 11),
      ball([0.02, 0.02, 0.012], 'jam', [0, 0.078, 0.084], 7),
    ],
    { turn: [0, turn, 0] },
  );
out('doughnuts', {
  parts: [
    spun(
      [
        [0.2, 0],
        [0.2, 0.026],
        [0, 0.026],
      ],
      'plank-warm',
      20,
      { at: [-0.27, CLOTH, 0] },
    ),
    // They lie like moons in the sky: one is always the highest.
    ...[30, 150, 270].map((turn) => {
      const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
      return krapfen([near(-0.27 + s * 0.098), near(CLOTH + 0.026), near(c * 0.098)], turn);
    }),
    krapfen([-0.27, near(CLOTH + 0.127), 0], 12),
  ],
});

/** Slices, and how brown each of them has become. */
const pan = ([x, z], turn, seed) => {
  const { roll, between: some } = dice(seed);
  return group(
    [x, CLOTH, z],
    [
      spun(
        [
          [0.13, 0],
          [0.166, 0.048],
          [0.174, 0.05],
          [0.152, 0.02],
          [0, 0.016],
        ],
        'iron',
        20,
      ),
      limb([0, 0.046, 0.165], [0, 0.082, 0.4], [0.014, 0.019], 'beam', 6),
      ...Array.from({ length: 11 }, (_, n) => {
        const [far, way] = [n ? 0.05 + 0.055 * (n % 3 ? 1 : 0.6) : 0, n * 2.4];
        return group(
          [near(Math.sin(way) * far), near(0.028 + 0.012 * (n % 3)), near(Math.cos(way) * far)],
          [ball([0.04, 0.012, 0.034], roll() < 0.4 ? 'potato-brown' : 'potato', [0, 0, 0], 8)],
          { turn: [near(some(-16, 16), 0), near(some(0, 180), 0), near(some(-16, 16), 0)] },
        );
      }),
      ...Array.from({ length: 5 }, (_, n) =>
        slab([0.018, 0.005, 0.005], 'chive', [near(some(-0.08, 0.08)), 0.066, near(some(-0.08, 0.08))], {
          turn: [0, 50 * n, 0],
        }),
      ),
    ],
    { turn: [0, turn, 0] },
  );
};
out('potatoes', {
  parts: [pan([0.45, 0.01], 8, 5), pan([0.86, 0], 128, 6)],
  smoke: [
    { at: [0.45, 0.94, 0], size: 0.16 },
    { at: [0.86, 0.94, 0], size: 0.14 },
  ],
});

/** Moss tea shines a bit, so nobody has to look for the cup. */
const cup = ([x, z], tone) =>
  group(
    [x, CLOTH, z],
    [
      spun(
        [
          [0.028, 0],
          [0.044, 0.056],
          [0.039, 0.057],
          [0.036, 0.04],
        ],
        tone,
        12,
      ),
      spun(
        [
          [0.04, 0.044],
          [0, 0.044],
        ],
        'tea',
        12,
      ),
    ],
  );
out('tea', {
  parts: [
    group(
      [-0.93, CLOTH, 0.02],
      [
        ball([0.122, 0.105, 0.122], 'enamel', [0, 0.112, 0], 18),
        spun(
          [
            [0.07, 0],
            [0.078, 0.03],
          ],
          'enamel',
          14,
        ),
        {
          shape: 'sweep',
          path: [
            [0.08, 0.07, 0],
            [0.15, 0.1, 0],
            [0.18, 0.17, 0],
            [0.215, 0.195, 0],
          ],
          r: [0.026, 0.016],
          fine: 8,
          rows: 7,
          open: true,
          tone: 'enamel',
        },
        { shape: 'ring', r: 0.066, thick: 0.013, fine: 14, sides: 6, tone: 'enamel-pale', at: [-0.13, 0.12, 0] },
        ball([0.07, 0.022, 0.07], 'enamel-pale', [0, 0.208, 0], 12),
        ball(0.02, 'gold', [0, 0.24, 0], 8),
        // A few stars, because she has painted it herself.
        ...[-34, 12, 52].map((turn, n) => {
          const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
          return ball(0.011, 'star', [near(s * 0.118), near(0.1 + 0.03 * (n % 2)), near(c * 0.118)], 5);
        }),
      ],
      { turn: [0, -58, 0] },
    ),
    ...PLATES.flatMap((x, n) => [
      cup([near(x + 0.195), 0.4], n % 2 ? 'enamel' : 'enamel-pale'),
      cup([near(x + 0.195), -0.4], n % 2 ? 'enamel-pale' : 'enamel'),
    ]),
  ],
  smoke: [{ at: [-0.82, 1.02, 0.15], size: 0.16 }],
});

/* ------------------------------------------------------------------ third stage: a morning */

/**
 * The mast has its arm to the left. The rope runs over the end of it and down again beside whoever pulls. What hangs on it
 * goes up by "rise": nine tenths of the rope are up there then.
 */
const ARM = { x: -1.25, y: 4.9 };
const SUN = { y: 0.72, top: 1.45 };
/** Where the other end of it hangs down. */
const LOW = { x: 0.03, y: 2.16, z: 0.46 };
const HANGS = near(ARM.y - SUN.top);
const RISE = near(HANGS * 0.9);
/** Three turns of a rope around two posts at once. */
const lashing = (y) =>
  group(
    [0.06, y, 0],
    [-0.05, 0, 0.05].map((up) => ({
      shape: 'ring',
      r: 0.108,
      thick: 0.024,
      fine: 14,
      sides: 5,
      tone: 'rope',
      at: [0, up, 0],
      turn: [90, 0, 0],
    })),
    { scale: [1.62, 1, 1.05] },
  );
/** A wheel for the rope, between two cheeks. */
const pulley = (at, turn = 0) =>
  group(
    at,
    [
      { shape: 'ring', r: 0.062, thick: 0.024, fine: 14, sides: 6, tone: 'steel' },
      ...[-0.035, 0.035].map((z) => slab([0.07, 0.2, 0.012], 'beam', [0, 0.045, z], { round: 0.03 })),
    ],
    { turn: [0, turn, 0] },
  );
out('pole', {
  parts: [
    stake([0, -0.5, 0], [0.01, 3.1, 0], [0.105, 0.09], 'beam', 9),
    limb([0.01, 3.08, 0], [0.01, 3.13, 0], [0.09, 0.07], 'beam', 9),
    limb([0.13, 2.25, 0], [0.07, 5.5, 0], [0.088, 0.07], 'post', 9),
    lashing(2.45),
    lashing(2.95),
    limb([0.34, 5.14, 0], [-1.36, 5.14, 0], [0.056, 0.05], 'beam', 8),
    limb([0.06, 4.42, 0], [-0.72, 5.1, 0], [0.04, 0.04], 'post', 7),
    group([0.05, 5.14, 0], [lashing(0)], { scale: [0.8, 1, 0.8] }),
    pulley([ARM.x, near(ARM.y + 0.07), 0]),
    pulley([-0.12, near(ARM.y + 0.07), 0.1], 90),
    // It stands between stones, and the smallest one is the one that holds it.
    ball([0.24, 0.17, 0.2], 'stone', [0.24, 0.03, 0.05], 9),
    ball([0.2, 0.14, 0.22], 'stone-pale', [-0.2, 0.02, 0.1], 9),
    ball([0.22, 0.15, 0.17], 'stone', [0.02, 0.02, -0.24], 9),
    ball([0.09, 0.07, 0.08], 'stone-pale', [0.05, 0.03, 0.22], 7),
    // Down here the rope runs over one more wheel, so that whoever pulls does not stand on the stones.
    limb([0.03, 2.04, 0.05], [0.03, 2.13, 0.42], [0.036, 0.028], 'beam', 7),
    limb([0.03, 1.76, 0.06], [0.03, 2.08, 0.28], [0.022, 0.022], 'post', 6),
    pulley([0.03, near(LOW.y - 0.02), near(LOW.z - 0.062)], 90),
  ],
  solid: { round: [{ x: 0.02, z: 0, r: 0.3, high: 3 }] },
});

const twine = (a, b, r = 0.017) => ({ shape: 'sweep', path: [a, b], r, fine: 5, rows: 2, open: true, tone: 'rope' });
/** So much smaller than it gets is the heap of rope beside whoever pulls. */
const HEAP = 0.25;
out('hoist', {
  parts: [
    joint('line', [ARM.x, ARM.y, 0], [twine([0, 0.06, 0], [0, -HANGS, 0])]),
    twine([ARM.x, near(ARM.y + 0.14), 0], [-0.12, near(ARM.y + 0.14), 0.1]),
    twine([-0.1, near(ARM.y + 0.1), 0.17], [LOW.x, near(LOW.y + 0.045), near(LOW.z - 0.08)]),
    // The end to pull at. It is thicker than the rest, because somebody has meant well.
    twine([LOW.x, near(LOW.y + 0.03), near(LOW.z - 0.02)], [LOW.x, near(LOW.y - 0.02), LOW.z], 0.024),
    twine([LOW.x, near(LOW.y - 0.02), LOW.z], [LOW.x, 0.3, LOW.z], 0.024),
    ball([0.058, 0.07, 0.058], 'rope', [LOW.x, 0.3, LOW.z], 9),
    { shape: 'limb', a: [LOW.x, 0.26, LOW.z], b: [LOW.x, 0.12, LOW.z], r: [0.03, 0.062], tone: 'red', fine: 8 },
    // What comes down ends up in a heap.
    joint(
      'heap',
      [near(LOW.x + 0.24), 0.01, near(LOW.z + 0.06)],
      [0.23, 0.2, 0.21, 0.17].map((r, n) => ({
        shape: 'ring',
        r: near(r * HEAP),
        thick: near(0.05 * HEAP),
        fine: 14,
        sides: 5,
        tone: 'rope',
        at: [near(0.03 * HEAP * (n % 2)), near((0.03 + 0.045 * n) * HEAP), near(-0.02 * HEAP * (n % 3))],
        turn: [near(88 + 4 * (n % 2)), 0, 0],
      })),
    ),
    // So that nobody takes it for a bell rope.
    group(
      [near(LOW.x - 0.01), 1.42, 0.115],
      [
        slab([0.44, 0.2, 0.024], 'post', [0, 0, 0], { round: 0.03, edge: 0.006 }),
        words('MORGEN', [0.38, 0.13], 0.1, 'cream', [0, 0, 0.0135]),
      ],
      { turn: [0, 0, 4] },
    ),
  ],
  moves: [
    { joint: 'line', does: 'rise', swell: [0, -0.9, 0] },
    { joint: 'heap', does: 'rise', swell: [3, 3, 3] },
  ],
});
out('rope-coil', {
  parts: [
    ...Array.from({ length: 4 }, (_, n) => ({
      shape: 'ring',
      r: near(0.27 - 0.012 * n),
      thick: 0.034,
      fine: 18,
      sides: 5,
      tone: 'rope',
      at: [near(0.012 * (n % 2)), near(0.03 + 0.055 * n), near(0.01 * (n % 3))],
      turn: [90, 0, 0],
    })),
    limb([0.24, 0.03, 0.08], [0.5, 0.02, 0.2], [0.024, 0.02], 'rope', 5),
  ],
});

/** Something small and flat on her: turn is around her, and up is above her middle, in degrees. */
const upon = (turn, up, part, far = 1) => {
  const [a, b] = [(turn * Math.PI) / 180, (up * Math.PI) / 180];
  const at = [Math.sin(a) * Math.cos(b) * 0.66, Math.sin(b) * 0.62, Math.cos(a) * Math.cos(b) * 0.64];
  return group(
    at.map((v) => near(v * far)),
    part,
    { turn: [near(-up), near(turn), 0] },
  );
};
out('sun', {
  parts: [
    // The tub in which she has been dyed. It is still wet around it.
    spun(
      [
        [0.58, -0.02],
        [0.66, 0.37],
        [0.62, 0.37],
        [0.57, 0.26],
      ],
      'plank-warm',
      26,
    ),
    spun(
      [
        [0.6, 0.27],
        [0, 0.27],
      ],
      'sun-warm',
      22,
    ),
    ...[0.1, 0.29].map((y, n) => ({
      shape: 'ring',
      r: near(0.606 + 0.036 * n),
      thick: 0.014,
      fine: 26,
      sides: 4,
      tone: 'steel',
      at: [0, y, 0],
      turn: [90, 0, 0],
    })),
    ball([0.2, 0.012, 0.13], 'sun-warm', [0.72, 0.008, 0.28], 10),
    ball([0.1, 0.012, 0.08], 'sun-warm', [0.98, 0.006, 0.1], 8),
    ball([0.08, 0.012, 0.09], 'sun-warm', [-0.66, 0.008, 0.5], 8),
    joint(
      'sun',
      [0, SUN.y, 0],
      [
        ball([0.66, 0.62, 0.64], 'sun', [0, 0, 0], 26),
        // Three blankets, and one can see where one of them ends.
        ...[0, 62, 121].map((turn) => ({
          shape: 'ring',
          r: 0.654,
          thick: 0.0085,
          fine: 30,
          sides: 4,
          tone: 'sun-seam',
          turn: [0, near(turn + 31), 0],
          scale: [1, 0.945, 1],
        })),
        upon(-52, 34, [slab([0.3, 0.26, 0.035], 'sun-pale', [0, 0, 0], { round: 0.03, fine: 2 })], 0.985),
        upon(66, -12, [slab([0.24, 0.3, 0.035], 'sun-warm', [0, 0, 0], { round: 0.03, fine: 2 })], 0.985),
        upon(150, 18, [slab([0.32, 0.24, 0.035], 'sun-pale', [0, 0, 0], { round: 0.03, fine: 2 })], 0.985),
        // Her face has been painted by hand, and it was a small hand.
        upon(-19, 12, [ball([0.052, 0.074, 0.02], 'sun-face', [0, 0, 0], 11)]),
        upon(20, 14, [ball([0.05, 0.068, 0.02], 'sun-face', [0, 0, 0], 11)]),
        upon(-21, 15, [ball([0.016, 0.02, 0.01], 'sugar', [0.012, 0, 0.02], 6)]),
        upon(18.5, 17, [ball([0.015, 0.019, 0.01], 'sugar', [0.012, 0, 0.02], 6)]),
        upon(-37, -8, [ball([0.075, 0.05, 0.02], 'sun-ray', [0, 0, 0], 10)]),
        upon(38, -6, [ball([0.078, 0.052, 0.02], 'sun-ray', [0, 0, 0], 10)]),
        {
          shape: 'sweep',
          path: [-20, -12, -4, 5, 13, 21].map((turn) => {
            const [a, b] = [(turn * Math.PI) / 180, ((-22 + (turn / 21) ** 2 * 10) * Math.PI) / 180];
            return [
              near(Math.sin(a) * Math.cos(b) * 0.668),
              near(Math.sin(b) * 0.628),
              near(Math.cos(a) * Math.cos(b) * 0.648),
            ];
          }),
          r: 0.0165,
          fine: 6,
          rows: 14,
          tone: 'sun-face',
        },
        // Rays, from whatever was left over.
        ...Array.from({ length: 13 }, (_, n) => {
          const turn = 90 + (n * 360) / 13;
          const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
          return group(
            [near(c * 0.6), near(s * 0.565), 0],
            [
              {
                shape: 'plate',
                path: `M-0.11 0.02L0.11 0.02L${near(0.02 * ((n % 3) - 1))} ${near(-0.27 - 0.05 * (n % 2))}Z`,
                thick: 0.032,
                edge: 0.008,
                tone: n % 2 ? 'sun-ray' : 'sun-warm',
              },
            ],
            { turn: [0, 0, near(turn - 90 + 4 * ((n % 3) - 1), 1)] },
          );
        }),
        {
          shape: 'ring',
          r: 0.045,
          thick: 0.013,
          fine: 12,
          sides: 5,
          tone: 'steel',
          at: [0, near(SUN.top - SUN.y - 0.04), 0],
        },
        // She drips.
        joint('drop', [0.04, -0.6, 0], [ball([0.024, 0.036, 0.024], 'sun-warm', [0, 0, 0], 7)]),
      ],
    ),
  ],
  moves: [
    { joint: 'sun', does: 'rise', slide: [0, RISE, 0] },
    { joint: 'sun', does: 'sway', turn: [0.6, 5, 1.2] },
    { joint: 'drop', does: 'drip', slide: [0, near(-RISE - 0.2), 0] },
  ],
  solid: { round: [{ x: 0, z: 0, r: 0.72, high: 0.5 }] },
  lamps: [{ at: [0, 0.9, 0.4], r: 4.5 }],
});

/** It stands on its tip, and its head is up there. */
const screw = (at, turn, long, tone = 'screw') =>
  group(
    at,
    [
      spun(
        [
          [0.003, 0],
          [0.017, 0.045],
          [0.011, 0.058],
          [0.019, 0.085],
          [0.012, 0.098],
          [0.019, 0.125],
          [0.012, 0.138],
          [0.019, 0.165],
          [0.013, 0.178],
          [0.013, near(long - 0.028)],
          [0.038, near(long - 0.026)],
          [0.038, long],
          [0, near(long + 0.006)],
        ],
        tone,
        6,
      ),
    ],
    { turn },
  );
/** Eight screws: five are his tail, two are his legs, and one is what he crows with. */
const rooster = (at) =>
  joint('rooster', at, [
    ball([0.21, 0.17, 0.13], 'red', [0, 0.36, 0], 16),
    ball([0.12, 0.12, 0.1], 'gold', [0.09, 0.33, 0], 12),
    ...[-0.055, 0.055].flatMap((z) => [
      screw([0.02, 0, z], [0, 0, 0], 0.24, 'screw-dark'),
      ball([0.05, 0.018, 0.03], 'screw-dark', [0.035, 0.01, z], 7),
    ]),
    ...[62, 86, 110, 134, 158].map((turn, n) => {
      const a = (turn * Math.PI) / 180;
      return screw(
        [near(-0.12 + 0.05 * Math.cos(a)), near(0.4 + 0.05 * Math.sin(a)), near(0.018 * ((n % 3) - 1))],
        [0, 0, near(turn - 90)],
        [0.26, 0.32, 0.36, 0.34, 0.28][n],
        n % 2 ? 'screw' : 'screw-dark',
      );
    }),
    // Whoever wants to hear him has to wind him up.
    limb([-0.02, 0.36, 0.1], [-0.02, 0.36, 0.2], [0.012, 0.012], 'gold', 6),
    ...[-0.034, 0.034].map((x) => ({
      shape: 'ring',
      r: 0.03,
      thick: 0.009,
      fine: 10,
      sides: 4,
      tone: 'gold',
      at: [near(-0.02 + x), 0.36, 0.205],
    })),
    joint(
      'crow',
      [0.11, 0.42, 0],
      [
        limb([0, 0, 0], [0.09, 0.2, 0], [0.095, 0.066], 'red', 10),
        ball(0.078, 'red', [0.095, 0.235, 0], 12),
        ...[
          [0.03, 0.31, 0.03],
          [0.08, 0.335, 0.036],
          [0.13, 0.318, 0.028],
        ].map(([x, y, r]) => ball([r, near(r * 1.25), 0.018], 'red-lamp', [x, y, 0], 7)),
        ball([0.022, 0.036, 0.018], 'red-lamp', [0.15, 0.165, 0], 7),
        ...[-1, 1].flatMap((s) => [
          ball([0.022, 0.024, 0.01], 'cream', [0.12, 0.25, near(s * 0.069)], 8),
          ball([0.01, 0.012, 0.006], 'ink', [0.126, 0.25, near(s * 0.078)], 6),
        ]),
        screw([0.27, 0.225, 0], [0, 0, 90], 0.13, 'gold'),
      ],
    ),
  ]);
const CROWS = [
  { joint: 'rooster', does: 'sway', turn: [0, 26, 0] },
  { joint: 'crow', does: 'rise', turn: [0, 0, 30] },
];
out('rooster', { parts: [rooster([0.07, 5.48, 0])], moves: CROWS });
out('rooster-waits', { parts: [rooster([0, 0, 0])], moves: CROWS });
