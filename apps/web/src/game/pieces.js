/*
 * What can be put up out of doors, as shapes: lanterns, benches, fences, a fountain, and three ways to pave a
 * path. Metres; every piece stands on y = 0 in the middle of the ground it takes and looks south (+z). What
 * connects to its neighbours gets them as sides: { e, w, s, n }.
 *
 *   MAKE[id](kit, { tone, flower, sides, frozen })   the shape. Another kit is kit.green, for what grows
 *   LIVE[id](tone)                                   what moves by itself: { group, move(t, dt, now) }
 */
import * as THREE from 'three';
import { ball, band, blend, grid, Kit, limb, OPEN, plate, ring, slab, sweep, turned, VEIL } from '../kit.js';
import { kite as cloth, KITE, petal, reel, SMALL, streamer } from './festive.js';
import { grow, placed } from './flowers.js';
import { board, CREAM, LEAF, STEEL, SUN, TIMBER, WOOD } from './goods.js';
import { FLAMES } from './hearth.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Numbers that are the same every time. */
const lot = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/** The eight colours of the rules, with the names of the furniture. */
export const TONES = {
  berry: ['Beere', ['#E0527B', '#B93A62', 0.2]],
  petrol: ['Petrol', ['#27BFB0', '#178F86', 0.2]],
  ink: ['Tinte', ['#4F5FCC', '#3A4390', 0.2]],
  sun: ['Sonne', ['#FFD24A', '#E0A52A', 0.2]],
  leaf: ['Blatt', ['#5DBB78', '#3D9467', 0.2]],
  lavender: ['Lavendel', ['#A9B3F4', '#7F8BDC', 0.2]],
  wood: ['Holz', ['#C98A52', '#A0653A', 0.1]],
  cream: ['Creme', ['#FFF8EC', '#DDD3E2', 0.1]],
};
/** What a piece looks like before anybody has painted it. */
export const PLAIN = {
  bench: 'petrol',
  table: 'berry',
  chair: 'ink',
  fence: 'cream',
  tub: 'sun',
  mast: 'berry',
  pinwheel: 'berry',
};
const paintOf = (id, tone) => TONES[tone ?? PLAIN[id] ?? 'wood'][1];

const DRIFT = ['#DCC9AC', '#AE9679'];
const DRIFT2 = ['#CDB592', '#9C8263'];
const GRANITE = [
  ['#C6CBDD', '#9BA3C2'],
  ['#D8D6DC', '#AEABBB'],
  ['#B4BBD2', '#8A93B5'],
];
const STONE = ['#CDD1E0', '#9FA7C4'];
const ROPE = ['#F1E2BE', '#CDB587'];
const IRON = ['#4A4F73', '#31355A', 0.5];
const GLASS = ['#FFF1C4', '#EACB88', 0.8, -1];
/** The same when there is no light behind it. */
const BLIND = ['#B9C3D8', '#8E9ABB', 0.8];
const CLAY = [
  ['#D9764F', '#B4573A'],
  ['#E08A5C', '#BC6844'],
  ['#CB6646', '#A54B34'],
];
const SAND = ['#F3DDAE', '#D2B47C'];
const DAMP = ['#E6CB95', '#C2A06A'];
const WATER = ['#7ED0EE', '#4DA6D8', 1.6];
const ICE = ['#DDF1FB', '#A9CFEA', 1.4];
const SNOW = ['#FFFFFF', '#C6D4F2', 0.1];
const COAL = ['#33304C', '#211F38', 0.4];
const BARK = ['#B58B63', '#876244'];

/** A row of shapes that go around in a circle. */
const around = (n, fn, off = 0) => {
  for (let i = 0; i < n; i += 1) fn(((i + off) / n) * TAU, i);
};
const at = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
/** A few stones that hold something upright. */
function stones(kit, r, many = 5, size = 0.1, seed = 7) {
  const roll = lot(seed);
  around(
    many,
    (a, i) =>
      kit.add(
        ball(size * (0.9 + roll() * 0.5), size * (0.7 + roll() * 0.3), size * (0.8 + roll() * 0.4), 8),
        GRANITE[i % 3],
        { p: at(a + roll() * 0.4, r, size * 0.24), r: [0, roll() * 180, 0] },
      ),
    0.2,
  );
}

/* ------------------------------------------------------------------ fences */

const WAYS = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] };
/** The sides something reaches out to. Whoever stands alone still wants to be a piece of a fence. */
const reach = (sides, alone = true) => {
  const out = Object.keys(WAYS).filter((side) => sides?.[side]);
  return out.length || !alone ? out : ['e', 'w'];
};
/** Turns whatever make adds from the east to one of the sides. */
const facing = (kit, side, make) =>
  placed(kit, make, { turn: { e: 0, n: Math.PI / 2, w: Math.PI, s: -Math.PI / 2 }[side] });

/**
 * Where a path runs through, a fence, a rope or a hedge opens. gate: { along: 'x' or 'z', ends: [bool, bool] },
 * whether it ends at each side or goes on, so that a wide path gets one wide gate.
 */
const opening = (kit, { along, ends }, make) => {
  for (const [n, s] of [
    [0, -1],
    [1, 1],
  ])
    if (ends[n]) placed(kit, () => make(s), { turn: along === 'x' ? 0 : -Math.PI / 2 });
};
const RIM = 0.46;

/** A pale with a point, made of few triangles because there are many of them. */
const pale = (w, h, d) =>
  plate(`M${-w / 2},0 L${-w / 2},${-(h - w * 0.62)} L0,${-h} L${w / 2},${-(h - w * 0.62)} L${w / 2},0 Z`, d, 0, 1);

function fence(kit, { tone, sides, gate }) {
  const paint = paintOf('fence', tone);
  const [a, b] = paint;
  const rail = tone === 'wood' ? ['#A56B42', '#7F4E2E'] : [b, blend(b, '#4A3F63', 0.22)];
  if (gate)
    return opening(kit, gate, (s) => {
      kit.add(board(0.15, 1.5, 0.15, 0.02), [a, b], { p: [s * RIM, 0.45, 0] });
      kit.add(ball(0.1, 0.1, 0.1, 10), [a, b, 0.4], { p: [s * RIM, 1.27, 0] });
      // The wing stands open, and nobody has ever closed it.
      placed(
        kit,
        () => {
          for (const y of [0.3, 0.64])
            kit.add(new THREE.BoxGeometry(0.62, 0.075, 0.045).toNonIndexed().deleteAttribute('uv'), rail, {
              p: [0.36, y, 0],
            });
          kit.add(limb([0.07, 0.3, -0.01], [0.64, 0.64, -0.01], 0.024, 0.024, 5), rail);
          for (const [n, h] of [0.72, 0.8, 0.84, 0.8].entries())
            kit.add(pale(0.12, h, 0.035), [a, b], { p: [0.13 + n * 0.155, 0.09, 0.041] });
        },
        { p: [s * RIM, 0, 0], turn: s > 0 ? Math.PI - 1.95 : 1.95 },
      );
    });
  kit.add(board(0.115, 1.18, 0.115, 0.018), [a, b], { p: [0, 0.35, 0] });
  kit.add(ball(0.078, 0.078, 0.078, 10), [a, b, 0.4], { p: [0, 1.0, 0] });
  for (const side of reach(sides))
    facing(kit, side, () => {
      for (const y of [0.3, 0.64])
        kit.add(new THREE.BoxGeometry(0.5, 0.075, 0.045).toNonIndexed().deleteAttribute('uv'), rail, {
          p: [0.25, y, 0],
        });
      for (const [n, x] of [0.17, 0.39].entries())
        kit.add(pale(0.13, 0.8 + (n ? 0.02 : 0), 0.035), [a, b], { p: [x, 0.09, 0.041] });
    });
}

function rope(kit, { sides, gate }) {
  if (gate)
    return opening(kit, gate, (s) => {
      kit.add(
        sweep(
          [
            [s * RIM, -0.25, 0],
            [s * RIM + 0.012, 0.5, 0.01],
            [s * RIM, 1.04, 0],
          ],
          [0.09, 0.08, 0.072],
          { rows: 6, seg: 9 },
        ),
        DRIFT,
      );
      kit.add(ball(0.072, 0.034, 0.072, 9), ['#EADCC4', '#BCA688'], { p: [s * RIM, 1.04, 0] });
      for (const [n, y] of [0.62, 0.675, 0.73, 0.785].entries())
        kit.add(ring(0.092, 0.03, 16, 6), n % 2 ? ['#E6D3A8', '#BFA675'] : ROPE, { p: [s * RIM, y, 0], r: [90, 0, 0] });
      kit.add(ball(0.12, 0.12, 0.12, 12), (x, y) => (Math.abs(y) < 0.045 ? CREAM : ['#E0527B', '#B93A62', 0.6]), {
        p: [s * (RIM - 0.02), 0.44, 0.13],
      });
    });
  const ways = reach(sides, false);
  kit.add(
    sweep(
      [
        [0.015, -0.25, 0],
        [-0.012, 0.35, 0.01],
        [0.012, 0.86, 0],
      ],
      [0.082, 0.072, 0.066],
      { rows: 6, seg: 9 },
    ),
    DRIFT,
  );
  kit.add(ball(0.066, 0.03, 0.066, 9), ['#EADCC4', '#BCA688'], { p: [0.012, 0.86, 0] });
  for (const [n, y] of [0.6, 0.655, 0.71].entries())
    kit.add(ring(0.083, 0.03, 16, 6), n % 2 ? ['#E6D3A8', '#BFA675'] : ROPE, { p: [0.004, y, 0], r: [90, 0, 0] });
  // The loose end hangs down where there is nobody to pass it on to.
  if (!ways.length)
    kit.add(
      sweep(
        [
          [0.08, 0.66, 0.03],
          [0.13, 0.5, 0.05],
          [0.1, 0.3, 0.06],
          [0.16, 0.06, 0.1],
        ],
        0.027,
        { rows: 10, seg: 6 },
      ),
      ROPE,
    );
  for (const side of ways)
    facing(kit, side, () => {
      const y = (x) => 0.66 - 0.2 * 4 * x * (1 - x);
      kit.add(
        sweep(
          [0.05, 0.16, 0.28, 0.4, 0.5].map((x) => [x, y(x), 0]),
          0.028,
          { rows: 8, seg: 6, caps: false },
        ),
        ROPE,
      );
    });
}

function hedge(kit, { sides, gate }) {
  const { green } = kit;
  const light = ['#76CC8C', '#4FAE6E'];
  if (gate) {
    const [from, to] = gate.ends.map((end) => (end ? RIM + 0.02 : 0.5));
    // An arch of leaves, high enough for a giraffe that bows.
    placed(
      green,
      () => {
        const high = (x) => 2.32 + 0.2 * Math.cos(x * 2.6);
        for (const [n, x] of [-from, -0.25, 0.02, 0.27, to].entries())
          green.add(ball(0.25, 0.2, 0.27, 10), n % 2 ? light : LEAF, { p: [x, high(x), n % 2 ? 0.05 : 0] });
        for (const [n, s] of [
          [0, -1],
          [1, 1],
        ])
          if (gate.ends[n])
            for (let i = 0; i < 6; i += 1)
              green.add(ball(0.24 - i * 0.005, 0.27, 0.25, 10), i % 2 ? light : LEAF, {
                p: [s * (RIM + 0.06 - (i % 2) * 0.05), 0.2 + i * 0.4, i % 2 ? 0.05 : -0.02],
              });
      },
      { turn: gate.along === 'x' ? 0 : -Math.PI / 2 },
    );
    opening(kit, gate, (s) => {
      for (const y of [0.62, 1.5])
        kit.add(ball(0.052, 0.056, 0.052, 8), ['#C98A52', '#96602F', 0.5], { p: [s * RIM - s * 0.14, y, 0.2] });
    });
    return;
  }
  const roll = lot(23);
  green.add(ball(0.47, 0.5, 0.47, 14), LEAF, { p: [0, 0.42, 0] });
  // Only two sides draw what lies between, so nothing is there twice.
  for (const side of ['e', 's'])
    if (sides?.[side])
      facing(green, side, () => {
        green.add(ball(0.42, 0.46, 0.43, 12), LEAF, { p: [0.5, 0.4, 0] });
        green.add(ball(0.17, 0.13, 0.17, 8), light, { p: [0.46, 0.79, 0.12] });
      });
  for (const [x, y, z, s] of [
    [0.14, 0.82, 0.1, 0.19],
    [-0.2, 0.78, -0.12, 0.17],
    [0.24, 0.56, 0.32, 0.17],
    [-0.26, 0.5, 0.3, 0.18],
    [0.05, 0.6, -0.4, 0.17],
  ])
    green.add(ball(s, s * 0.86, s, 9), light, { p: [x, y, z] });
  // Hazelnuts in their ruffs, by which one tells the hedge from any other.
  for (let i = 0; i < 6; i += 1) {
    const a = roll() * TAU;
    const [x, y, z] = [Math.sin(a) * 0.46, 0.34 + roll() * 0.34, Math.cos(a) * 0.46];
    kit.add(ball(0.052, 0.056, 0.052, 8), ['#C98A52', '#96602F', 0.5], { p: [x, y, z] });
    kit.add(ball(0.06, 0.034, 0.06, 7), ['#A9D98C', '#74B25F'], { p: [x * 0.985, y + 0.034, z * 0.985] });
  }
  kit.add(limb([0, -0.2, 0], [0, 0.2, 0], 0.09, 0.08, 7), TIMBER);
}

/* ------------------------------------------------------------------ to sit on */

function stump(kit) {
  const profile = [
    [0.36, -0.2],
    [0.355, 0.02],
    [0.315, 0.1],
    [0.295, 0.3],
    [0.305, 0.4],
    [0.29, 0.425],
  ];
  kit.add(turned(profile, 22), (x, y, z) => (Math.sin(Math.atan2(x, z) * 11) > 0.1 ? BARK : ['#A67C56', '#79563B']));
  around(
    5,
    (a, i) =>
      kit.add(
        sweep([at(a, 0.24, 0.2), at(a + 0.08, 0.36, 0.06), at(a + 0.02, 0.5, -0.05)], [0.085, 0.072, 0.03], {
          rows: 7,
          seg: 8,
        }),
        i % 2 ? BARK : ['#A67C56', '#79563B'],
      ),
    0.3,
  );
  kit.add(
    turned(
      [
        [0.29, 0.422],
        [0.276, 0.438],
        [0, 0.438],
      ],
      22,
    ),
    ['#F0CF9B', '#D0A56D'],
  );
  for (const r of [0.215, 0.14, 0.066])
    kit.add(ring(r, 0.008, 24, 5), ['#D9AE74', '#B98B55'], { p: [0.012, 0.437, -0.008], r: [90, 0, 0] });
  // Somebody else has moved in on the shady side.
  for (const [x, z, s] of [
    [-0.26, 0.22, 1],
    [-0.34, 0.11, 0.7],
  ]) {
    kit.add(limb([x, 0.1, z], [x - 0.02, 0.1 + 0.13 * s, z + 0.03], 0.026 * s, 0.02 * s, 7), CREAM);
    kit.add(
      turned(
        [
          [0.001, 0.075],
          [0.05, 0.055],
          [0.078, 0.01],
          [0.07, 0],
          [0.001, 0.012],
        ],
        14,
      ),
      ['#E0527B', '#B93A62', 0.6],
      { p: [x - 0.02, 0.09 + 0.13 * s, z + 0.03], s },
    );
  }
  kit.green.add(ball(0.075, 0.012, 0.05, 7), LEAF, { p: [0.27, 0.3, 0.2], r: [20, 40, -40] });
}

function bench(kit, { tone }) {
  const paint = paintOf('bench', tone);
  const [a, b] = paint;
  const other = [blend(a, '#FFFFFF', 0.16), blend(b, '#FFFFFF', 0.1), 0.2];
  const leg = ['#A56B42', '#7E4C2A'];
  for (const x of [-0.7, 0.7]) {
    kit.add(
      sweep(
        [
          [x, -0.2, 0.25],
          [x, 0.2, 0.2],
          [x, 0.44, 0.2],
        ],
        [0.052, 0.046, 0.05],
        { rows: 6, seg: 8 },
      ),
      leg,
    );
    kit.add(
      sweep(
        [
          [x, -0.2, -0.3],
          [x, 0.42, -0.2],
          [x, 0.78, -0.26],
          [x, 1.0, -0.33],
        ],
        [0.052, 0.052, 0.046, 0.036],
        { rows: 10, seg: 8 },
      ),
      leg,
    );
    kit.add(limb([x, 0.4, -0.22], [x, 0.4, 0.24], 0.042, 0.042, 7), leg);
    // The arm rest ends in a round nose.
    kit
      .add(
        sweep(
          [
            [x, 0.66, -0.24],
            [x, 0.7, 0.02],
            [x, 0.69, 0.24],
          ],
          0.04,
          { rows: 8, seg: 8 },
        ),
        leg,
      )
      .add(limb([x, 0.42, 0.19], [x, 0.68, 0.2], 0.032, 0.032, 7), leg);
  }
  for (const [n, z] of [0.2, 0.045, -0.11].entries())
    kit.add(slab(1.68, 0.055, 0.14, 0.024, 0.016, 2, 2), n % 2 ? other : paint, {
      p: [0, 0.465, z],
      r: [n === 2 ? 4 : 0, 0, 0],
    });
  for (const [n, [y, z]] of [
    [0.62, -0.215],
    [0.78, -0.245],
    [0.94, -0.292],
  ].entries())
    kit.add(slab(1.6 + (n === 2 ? 0.06 : 0), 0.13, 0.045, 0.04, 0.015, 3, 2), n % 2 ? other : paint, {
      p: [0, y, z],
      r: [-13, 0, 0],
    });
  // A heart in the topmost board: whoever sits here is supposed to stay a while.
  kit.add(
    plate(
      'M0,0.05 C-0.11,-0.02 -0.075,-0.09 -0.032,-0.075 C-0.012,-0.068 0,-0.045 0,-0.045 C0,-0.045 0.012,-0.068 0.032,-0.075 C0.075,-0.09 0.11,-0.02 0,0.05 Z',
      0.02,
      0.004,
      8,
    ),
    tone === 'cream' ? ['#E0527B', '#B93A62'] : CREAM,
    { p: [0, 0.94, -0.262], r: [-13, 0, 0] },
  );
}

/** Everything about it is round, so that nobody has to sit at the lower end. */
function table(kit, { tone }) {
  const paint = paintOf('table', tone);
  const [a, b] = paint;
  const seat = [
    [-0.79, 0.12, 0.2],
    [0.79, -0.1, 1.1],
  ];
  for (const [x, z, turn] of seat)
    placed(
      kit,
      () => {
        around(3, (w) => kit.add(limb(at(w, 0.17, -0.2), at(w, 0.12, 0.38), 0.034, 0.03, 7), WOOD[1]));
        kit.add(
          turned(
            [
              [0.001, 0.36],
              [0.17, 0.36],
              [0.19, 0.385],
              [0.185, 0.42],
              [0.16, 0.435],
              [0.001, 0.435],
            ],
            20,
          ),
          WOOD[2],
        );
        kit.add(
          turned(
            [
              [0.15, 0.43],
              [0.168, 0.45],
              [0.15, 0.478],
              [0.001, 0.486],
            ],
            18,
          ),
          [a, b],
        );
      },
      { p: [x, 0, z], turn },
    );
  kit.add(
    turned(
      [
        [0.26, -0.2],
        [0.26, 0.03],
        [0.075, 0.1],
        [0.06, 0.62],
        [0.12, 0.7],
      ],
      16,
    ),
    WOOD[1],
  );
  // The cloth falls in folds, and its hem has a border.
  const folds = 9;
  const cloth = (u, v) => {
    const w = -u * TAU;
    const top = 0.52;
    if (v < 0.5) return V(Math.sin(w) * top * v * 2, 0.735, Math.cos(w) * top * v * 2);
    const k = (v - 0.5) * 2;
    const r = top + 0.018 + k * (0.045 + 0.04 * Math.cos(w * folds));
    return V(
      Math.sin(w) * r,
      0.735 - 0.022 * Math.min(1, k * 3) - k * (0.27 + 0.015 * Math.cos(w * folds + 1)),
      Math.cos(w) * r,
    );
  };
  const pale = tone === 'cream' ? ['#E0527B', '#B93A62'] : CREAM;
  kit.add(grid(cloth, 54, 12), (x, y) => (y < 0.5 ? pale : [a, b, 0]));
  // Tea for two, and something from Bolle.
  kit.add(
    turned(
      [
        [0.001, 0],
        [0.065, 0.005],
        [0.105, 0.06],
        [0.1, 0.12],
        [0.05, 0.155],
        [0.045, 0.165],
        [0.001, 0.175],
      ],
      18,
    ),
    CREAM,
    { p: [0.02, 0.737, -0.13] },
  );
  kit.add(ball(0.02, 0.02, 0.02, 7), ['#E0527B', '#B93A62', 0.5], { p: [0.02, 0.92, -0.13] });
  kit.add(
    sweep(
      [
        [0.11, 0.8, -0.13],
        [0.17, 0.82, -0.12],
        [0.2, 0.88, -0.115],
      ],
      [0.024, 0.018, 0.013],
      { rows: 6, seg: 7 },
    ),
    CREAM,
  );
  kit.add(ring(0.05, 0.012, 14, 6, Math.PI * 1.2), CREAM, { p: [-0.09, 0.815, -0.13], r: [0, 0, 70] });
  for (const [x, z] of [
    [-0.29, 0.1],
    [0.3, 0.06],
  ]) {
    kit.add(
      turned(
        [
          [0.001, 0],
          [0.075, 0.004],
          [0.08, 0.012],
          [0.03, 0.014],
          [0.045, 0.03],
          [0.052, 0.075],
          [0.046, 0.075],
          [0.001, 0.06],
        ],
        16,
      ),
      CREAM,
      { p: [x, 0.737, z] },
    );
    kit.add(
      turned(
        [
          [0.001, 0.066],
          [0.046, 0.066],
        ],
        12,
      ),
      ['#C9783C', '#9C5628', 0.6],
      { p: [x, 0.737, z] },
    );
  }
  kit.add(
    turned(
      [
        [0.001, 0],
        [0.11, 0.004],
        [0.13, 0.018],
        [0.001, 0.014],
      ],
      18,
    ),
    ['#A9DCF2', '#7DB9DC', 0.4],
    { p: [0.03, 0.737, 0.19] },
  );
  for (const [x, z, y] of [
    [-0.02, 0.16, 0],
    [0.08, 0.17, 0],
    [0.03, 0.24, 0],
    [0.03, 0.19, 0.05],
  ])
    kit
      .add(ball(0.045, 0.034, 0.045, 10), ['#E6A35A', '#BE7836', 0.3], { p: [x, 0.785 + y, z] })
      .add(ball(0.03, 0.014, 0.03, 8), ['#FFFFFF', '#EADFEA'], { p: [x, 0.808 + y, z] });
}

/** A beach chair of wicker, with its hood up. */
function chair(kit, { tone }) {
  const [a, b] = paintOf('chair', tone);
  const pale = tone === 'cream' ? ['#A9DCF2', '#7DB9DC'] : CREAM;
  const WICKER = [
    ['#EBCB92', '#C9A265'],
    ['#DDB878', '#B78F52'],
  ];
  const wide = 0.8;
  // The hood is high enough for a head with a lot of hair on it.
  const up = (y) => (y < 0.6 ? y : 0.6 + (y - 0.6) * 1.24);
  // The basket: rods laid one on top of the other.
  for (let n = 0; n < 5; n += 1)
    kit.add(slab(wide * 2 + 0.04, 0.09, 0.74, 0.04, 0.03, 2, 2), WICKER[n % 2], { p: [0, 0.02 + n * 0.083, -0.04] });
  const back = [
    [-0.33, 0.3],
    [-0.41, 0.62],
    [-0.43, 0.94],
    [-0.36, 1.24],
    [-0.19, 1.45],
    [0.06, 1.52],
    [0.28, 1.44],
  ];
  const outer = new THREE.CatmullRomCurve3(
    back.map(([z, y]) => V(0, up(y), z)),
    false,
    'centripetal',
  );
  const many = 13;
  for (let n = 0; n < many; n += 1) {
    const [p, q] = [outer.getPointAt(n / many), outer.getPointAt((n + 1) / many)];
    const tilt = (Math.atan2(q.z - p.z, q.y - p.y) * 180) / Math.PI;
    kit.add(slab(wide * 2 + 0.06, p.distanceTo(q) + 0.03, 0.055, 0.025, 0.02, 2, 1), WICKER[n % 2], {
      p: [0, (p.y + q.y) / 2, (p.z + q.z) / 2],
      r: [tilt, 0, 0],
    });
  }
  // The cheeks at both sides, and arm rests with a small table each.
  for (const s of [-1, 1]) {
    kit.add(
      plate(
        'M0.36,-0.36 L0.34,-0.724 C0.3,-0.873 0.02,-0.848 -0.06,-1.046 C-0.1,-1.22 0.02,-1.394 0.27,-1.617 L0.05,-1.716 L-0.2,-1.629 L-0.36,-1.369 L-0.42,-1.022 L-0.4,-0.6 L-0.32,-0.3 Z',
        0.06,
        0.012,
        6,
      ),
      WICKER[0],
      { p: [s * wide, 0, 0], r: [0, -90, 0] },
    );
    kit.add(slab(0.15, 0.045, 0.46, 0.035, 0.016, 3, 2), WOOD[0], { p: [s * (wide - 0.02), 0.72, 0.13], r: [0, 0, 0] });
  }
  // One cloth from the foot over the seat up into the hood, in stripes.
  const inside = [
    [0.31, 0.4],
    [0.33, 0.47],
    [0.22, 0.5],
    [-0.22, 0.49],
    [-0.31, 0.6],
    [-0.36, 0.94],
    [-0.3, 1.2],
    [-0.15, 1.38],
    [0.05, 1.44],
    [0.26, 1.37],
  ];
  const stripes = 9;
  for (let n = 0; n < stripes; n += 1) {
    const x = ((n + 0.5) / stripes - 0.5) * (wide * 2 - 0.08);
    kit.add(
      band(
        inside.map(([z, y]) => [x, up(y), z]),
        (wide - 0.04) / stripes,
        0.024,
        () => V(1, 0, 0),
        { seg: 6, rows: 18 },
      ),
      n % 2 ? pale : [a, b],
    );
  }
  for (const s of [-1, 1]) {
    kit.add(
      sweep(
        [
          [s * 0.2, 0.62, -0.25],
          [s * 0.6, 0.62, -0.25],
        ],
        [0.08, 0.1, 0.08],
        { rows: 6, seg: 10 },
      ),
      s > 0 ? pale : [a, b],
    );
    kit.add(slab(0.5, 0.07, 0.24, 0.03, 0.02, 2, 2), WICKER[1], { p: [s * 0.38, 0.12, 0.43] });
  }
}

/* ------------------------------------------------------------------ light and fire */

function lantern(kit, { off = false } = {}) {
  stones(kit, 0.15, 5, 0.085, 11);
  kit.add(
    sweep(
      [
        [0.02, -0.25, 0],
        [-0.035, 0.6, 0.012],
        [0.02, 1.25, -0.01],
        [0, 1.78, 0],
      ],
      [0.072, 0.062, 0.052, 0.042],
      { rows: 12, seg: 9 },
    ),
    DRIFT,
  );
  kit.add(ball(0.046, 0.04, 0.046, 9), DRIFT2, { p: [0, 1.79, 0] });
  kit.add(
    sweep(
      [
        [-0.01, 1.5, 0],
        [0.13, 1.68, 0.004],
        [0.36, 1.71, 0],
      ],
      [0.036, 0.034, 0.026],
      { rows: 9, seg: 8 },
    ),
    DRIFT2,
  );
  for (const [y, r] of [
    [1.5, 0.056],
    [1.54, 0.055],
  ])
    kit.add(ring(r, 0.018, 16, 6), ROPE, { p: [0.005, y, 0], r: [90, 0, 0] });
  // The lantern itself, on its hook.
  const [x, y] = [0.33, 1.32];
  kit.add(ring(0.034, 0.009, 14, 6), IRON, { p: [x, y + 0.325, 0] });
  kit.add(
    turned(
      [
        [0.001, 0.3],
        [0.03, 0.295],
        [0.045, 0.255],
        [0.13, 0.185],
        [0.135, 0.165],
        [0.001, 0.165],
      ],
      18,
    ),
    ['#27BFB0', '#178F86', 0.7],
    { p: [x, y, 0] },
  );
  kit.add(
    turned(
      [
        [0.075, -0.09],
        [0.108, -0.03],
        [0.108, 0.11],
        [0.08, 0.17],
      ],
      18,
    ),
    off ? BLIND : GLASS,
    { p: [x, y, 0] },
  );
  around(
    4,
    (a) =>
      kit.add(
        sweep(
          [at(a, 0.084, -0.095), at(a, 0.118, -0.03), at(a, 0.118, 0.11), at(a, 0.09, 0.172)].map(([u, v, w]) => [
            x + u,
            y + v,
            w,
          ]),
          0.0085,
          { rows: 8, seg: 5 },
        ),
        ['#178F86', '#0F6B66', 0.4],
      ),
    0.5,
  );
  kit.add(
    turned(
      [
        [0.001, -0.125],
        [0.07, -0.125],
        [0.1, -0.105],
        [0.095, -0.08],
        [0.001, -0.08],
      ],
      18,
    ),
    ['#27BFB0', '#178F86', 0.7],
    { p: [x, y, 0] },
  );
}
/** Where the light of a piece sits in its own frame, and how far it reaches. */
export const LIGHTS = {
  lantern: { at: [0.33, 1.32, 0], reach: 3.6 },
  firebowl: { at: [0, 0.8, 0], reach: 3.4, burns: true },
};

function firebowl(kit) {
  around(
    3,
    (a) =>
      kit.add(
        sweep([at(a, 0.3, -0.12), at(a, 0.26, 0.1), at(a, 0.17, 0.24)], [0.055, 0.05, 0.045], { rows: 6, seg: 8 }),
        IRON,
      ),
    0.17,
  );
  kit.add(
    turned(
      [
        [0.001, 0.16],
        [0.2, 0.18],
        [0.34, 0.28],
        [0.41, 0.42],
        [0.435, 0.44],
        [0.425, 0.465],
        [0.385, 0.45],
        [0.31, 0.34],
        [0.001, 0.31],
      ],
      28,
    ),
    GRANITE[2],
  );
  around(9, (a, i) =>
    kit.add(ball(0.052, 0.04, 0.075, 7), GRANITE[i % 2], {
      p: at(a, 0.405, 0.462),
      r: [0, (a * 180) / Math.PI + 90, 0],
    }),
  );
  for (const [n, a] of [18, 78, 138].entries())
    kit.add(
      limb([-0.27, 0.38 + n * 0.012, 0], [0.27, 0.46 + n * 0.012, 0], 0.052, 0.045, 8),
      n % 2 ? ['#8A5633', '#64391C'] : ['#A56B42', '#7E4C2A'],
      { r: [0, a, 0] },
    );
}

/* ------------------------------------------------------------------ flowers, wind and water */

function tub(kit, { tone, flower }) {
  const paint = paintOf('tub', tone);
  const [a, b] = paint;
  const dark = [blend(a, b, 0.45), blend(b, '#3A3358', 0.14), 0.1];
  const staves = 14;
  kit.add(
    turned(
      [
        [0.26, -0.12],
        [0.27, 0.0],
        [0.33, 0.22],
        [0.345, 0.43],
        [0.33, 0.445],
        [0.3, 0.44],
        [0.29, 0.36],
        [0.001, 0.36],
      ],
      staves * 2,
    ),
    (x, y, z) =>
      y > 0.352 && Math.hypot(x, z) < 0.295
        ? ['#8E5D3A', '#6E4529']
        : Math.floor(((Math.atan2(x, z) / TAU + 1) % 1) * staves + 0.02) % 2
          ? dark
          : paint,
  );
  for (const [y, r] of [
    [0.1, 0.303],
    [0.33, 0.344],
  ])
    kit.add(ring(r, 0.016, 30, 6), STEEL, { p: [0, y, 0], r: [90, 0, 0] });
  if (!flower) return;
  const s = { tulip: 1.12, sunflower: 0.78, dahlia: 0.96, hellebore: 1.3 }[flower.plant];
  const places =
    flower.plant === 'sunflower'
      ? [
          [0.1, 0.05, 0.3],
          [-0.12, -0.08, 2.1],
          [-0.02, 0.15, 4],
        ]
      : [
          [0.13, 0.1, 0.3],
          [-0.14, 0.08, 1.7],
          [0.02, -0.14, 3.1],
          [0, 0.02, 4.6],
        ];
  for (const [n, [x, z, turn]] of places.entries())
    placed(kit, () => grow(kit, flower.plant, flower.colour, 4), { p: [x, 0.35, z], turn, s: s * (1 - n * 0.05) });
}

const MAST = 3.3;
/** Where the lines are tied. */
export const TOP = MAST - 0.08;
/** part: only the pole, or only the flag, for when somebody pulls the rope. */
function mast(kit, { tone, alone = true, part = null }) {
  const paint = paintOf('mast', tone);
  if (part !== 'flag') pole(kit, paint);
  if (!alone || part === 'pole') return;
  // Without a neighbour it flies a flag of its own.
  kit.add(limb([0, MAST - 0.16, 0], [0.62, MAST - 0.2, 0], 0.018, 0.014, 6), CREAM);
  kit.add(plate('M0,0 L0.56,0.03 L0.28,0.66 Z', 0.02, 0.005, 1), paint, { p: [0.03, MAST - 0.2, 0] });
}
function pole(kit, paint) {
  stones(kit, 0.17, 6, 0.09, 5);
  kit.add(
    turned(
      [
        [0.001, -0.3],
        [0.075, -0.3],
        [0.052, MAST],
        [0.001, MAST],
      ],
      12,
    ),
    CREAM,
  );
  for (const y of [0.42, 0.98, 1.54])
    kit.add(
      turned(
        [
          [0.074, y],
          [0.0785 - y * 0.007, y + 0.012],
          [0.0765 - y * 0.007, y + 0.27],
          [0.066, y + 0.282],
        ],
        12,
      ),
      paint,
    );
  kit.add(ball(0.105, 0.105, 0.105, 12), [...paint.slice(0, 2), 0.9], { p: [0, MAST + 0.06, 0] });
}

function pinwheel(kit, { tone }) {
  const paint = paintOf('pinwheel', tone);
  kit.add(
    sweep(
      [
        [0, -0.2, 0],
        [0.012, 0.6, 0],
        [0, 1.24, 0],
      ],
      [0.036, 0.032, 0.028],
      { rows: 6, seg: 8 },
    ),
    CREAM,
  );
  kit.add(ball(0.04, 0.036, 0.04, 9), paint, { p: [0, 1.25, 0] });
  kit.add(limb([0, 1.12, -0.03], [0, 1.12, 0.085], 0.02, 0.018, 8), ['#A56B42', '#7E4C2A']);
  stones(kit, 0.1, 4, 0.06, 13);
}

function birdbath(kit, { frozen }) {
  kit.add(
    turned(
      [
        [0.001, -0.15],
        [0.27, -0.15],
        [0.27, 0.05],
        [0.24, 0.085],
        [0.12, 0.13],
        [0.085, 0.24],
        [0.1, 0.46],
        [0.15, 0.58],
        [0.36, 0.67],
        [0.43, 0.74],
        [0.42, 0.775],
        [0.385, 0.775],
        [0.32, 0.715],
        [0.001, 0.69],
      ],
      28,
    ),
    STONE,
  );
  kit.add(ring(0.1, 0.03, 20, 7), GRANITE[1], { p: [0, 0.35, 0], r: [90, 0, 0] });
  kit.add(
    turned(
      [
        [0.372, 0.748],
        [0.001, 0.75],
      ],
      28,
    ),
    frozen ? ICE : WATER,
  );
  kit
    .add(ball(0.06, 0.03, 0.045, 8), GRANITE[2], { p: [-0.2, 0.75, 0.1] })
    .add(ball(0.04, 0.022, 0.034, 8), GRANITE[1], { p: [-0.12, 0.752, 0.17] });
  stones(kit, 0.3, 4, 0.07, 17);
}

/** How far the water of the fountain is thrown: from the back of the whale into the basin. */
export const SPRAY = { from: 1.5, up: 0.5, out: 0.86, down: 0.3 };
function fountain(kit, { frozen }) {
  // The basin, with a wreath of tiles along its rim.
  kit.add(
    turned(
      [
        [1.42, -0.5],
        [1.4, 0.02],
        [1.33, 0.06],
        [1.3, 0.34],
        [1.4, 0.39],
        [1.42, 0.45],
        [1.38, 0.475],
        [1.14, 0.475],
        [1.1, 0.45],
        [1.1, 0.12],
        [0.001, 0.12],
      ],
      48,
    ),
    STONE,
  );
  around(10, (a) =>
    kit.add(slab(0.2, 0.34, 0.07, 0.03, 0.018, 2, 2), GRANITE[1], {
      p: at(a, 1.325, 0.19),
      r: [0, (a * 180) / Math.PI, 0],
    }),
  );
  const tiles = 28;
  around(tiles, (a, i) =>
    kit.add(
      slab(0.2, 0.03, 0.17, 0.012, 0.01, 1, 1),
      i % 4 === 0 ? ['#FFD24A', '#E0A52A', 0.8] : i % 2 ? ['#27BFB0', '#178F86', 0.8] : ['#FFF8EC', '#DDD3E2', 0.8],
      { p: at(a, 1.262, 0.486), r: [0, (a * 180) / Math.PI, 0] },
    ),
  );
  kit.add(
    turned(
      [
        [1.11, 0.33],
        [0.001, 0.335],
      ],
      40,
    ),
    frozen ? ICE : WATER,
  );
  // The foot, a bowl, and on it a small whale of stone.
  kit.add(
    turned(
      [
        [0.3, 0.1],
        [0.27, 0.36],
        [0.15, 0.44],
        [0.12, 0.66],
        [0.17, 0.78],
        [0.47, 0.88],
        [0.55, 0.96],
        [0.53, 0.99],
        [0.48, 0.985],
        [0.42, 0.93],
        [0.001, 0.92],
      ],
      32,
    ),
    GRANITE[1],
  );
  kit.add(
    turned(
      [
        [0.475, 0.955],
        [0.001, 0.958],
      ],
      28,
    ),
    frozen ? ICE : WATER,
  );
  const whale = ['#A9B4D4', '#7C88B2', 0.4];
  kit.add(ball(0.23, 0.2, 0.31, 18), (x, y, z) => (y < -0.05 ? ['#E7E4EC', '#BCB9CC', 0.3] : whale), {
    p: [0, 1.12, 0.04],
  });
  kit.add(
    sweep(
      [
        [0, 1.1, -0.18],
        [0, 1.17, -0.32],
        [0, 1.32, -0.38],
      ],
      [0.13, 0.075, 0.045],
      { rows: 8, seg: 10 },
    ),
    whale,
  );
  for (const s of [-1, 1]) {
    kit.add(ball(0.12, 0.028, 0.065, 10), whale, { p: [s * 0.1, 1.36, -0.4], r: [20, s * 28, s * 16] });
    kit.add(ball(0.1, 0.026, 0.06, 9), whale, { p: [s * 0.25, 1.05, 0.12], r: [0, s * 24, -s * 24] });
    kit.add(ball(0.024, 0.028, 0.018, 8), COAL, { p: [s * 0.15, 1.14, 0.278] });
  }
  kit.add(
    sweep(
      [
        [-0.09, 1.075, 0.314],
        [0, 1.05, 0.343],
        [0.09, 1.075, 0.314],
      ],
      0.0095,
      { rows: 8, seg: 5 },
    ),
    ['#5D678F', '#444D74'],
  );
  kit.add(ring(0.032, 0.013, 14, 6), whale, { p: [0, 1.325, 0.03], r: [90, 0, 0] });
}

/* ------------------------------------------------------------------ what is left of a feast */

/** Nobody has painted it yet, so it has the colours it was made in. */
const painted = (tone) => (tone ? TONES[tone][1] : undefined);
const maypole = (kit, { tone }) => SMALL.maypole(kit, painted(tone));
const lampion = (kit, { tone, part }) => SMALL.lampion(kit, painted(tone), part);
const startree = (kit, { tone }) => SMALL.startree(kit, painted(tone));
/** Only what stays on the ground. The rest is up in the air. */
const kite = (kit) => reel(kit);

/* ------------------------------------------------------------------ things that do not last */

function castle(kit) {
  const pail = (x, z, s, y = 0) => {
    kit.add(
      turned(
        [
          [0.001, -0.06],
          [0.155, -0.06],
          [0.14, 0.27],
          [0.13, 0.285],
          [0.001, 0.285],
        ],
        16,
      ),
      SAND,
      { p: [x, y, z], s },
    );
    around(5, (a) =>
      kit.add(new THREE.BoxGeometry(0.055, 0.055, 0.04).toNonIndexed().deleteAttribute('uv'), SAND, {
        p: [x + Math.sin(a) * 0.112 * s, y + 0.305 * s, z + Math.cos(a) * 0.112 * s],
        r: [0, (a * 180) / Math.PI, 0],
        s,
      }),
    );
  };
  kit.add(
    turned(
      [
        [0.47, -0.05],
        [0.43, 0.03],
        [0.36, 0.05],
        [0.001, 0.06],
      ],
      24,
    ),
    DAMP,
  );
  pail(0, -0.03, 1.18, 0.05);
  for (const [x, z, s] of [
    [-0.27, 0.17, 0.72],
    [0.27, 0.17, 0.72],
    [-0.25, -0.24, 0.66],
    [0.26, -0.22, 0.66],
  ])
    pail(x, z, s, 0.03);
  for (const [x, z, w, turn] of [
    [0.17, 0.2, 0.16, 0],
    [-0.17, 0.2, 0.16, 0],
    [-0.265, -0.03, 0.26, 90],
    [0.27, -0.02, 0.26, 90],
    [0, -0.26, 0.34, 0],
  ])
    kit.add(board(w, 0.13, 0.07, 0.012), SAND, { p: [x, 0.1, z], r: [0, turn, 0] });
  kit.add(
    plate('M-0.055,0 L-0.055,-0.09 A0.055,0.055 0 0 1 0.055,-0.09 L0.055,0 Z', 0.03, 0.002, 6),
    ['#A9814C', '#8A6637'],
    { p: [0, 0.055, 0.152] },
  );
  kit
    .add(limb([0, 0.36, -0.03], [0, 0.72, -0.03], 0.01, 0.008, 6), CREAM)
    .add(plate('M0,0 L0.2,0.055 L0,0.12 Z', 0.012, 0.002, 1), ['#E0527B', '#B93A62'], { p: [0.004, 0.71, -0.03] });
  // A shell over the gate, and two more that were left over.
  for (const [x, y, z, r, s, tone] of [
    [0, 0.24, 0.13, 70, 0.8, ['#F9C7D5', '#E39DB3']],
    [0.24, 0.055, 0.33, 10, 1, CREAM],
    [-0.27, 0.05, 0.34, 10, 0.8, ['#F9C7D5', '#E39DB3']],
  ])
    placed(
      kit,
      () => {
        for (let k = -2; k <= 2; k += 1)
          kit.add(
            limb([0, 0, 0], [Math.sin(k * 0.34) * 0.075, 0.012, Math.cos(k * 0.34) * 0.075], 0.009, 0.019, 5),
            tone,
          );
      },
      { p: [x, y, z], tip: r - 90 > -40 ? -r : 0, s },
    );
}

/** part: everything but the pail, or only the pail, for when he greets. */
function snowman(kit, { part = null } = {}) {
  if (part !== 'body')
    kit.add(
      turned(
        [
          [0.001, 0.21],
          [0.115, 0.21],
          [0.15, 0.01],
          [0.164, 0],
          [0.15, -0.008],
          [0.001, 0],
        ],
        18,
      ),
      ['#4F5FCC', '#3A4390', 0.6],
      { p: [0.015, 1.215, -0.01], r: [-7, 0, -9] },
    );
  if (part === 'pail') return;
  kit
    .add(ball(0.36, 0.33, 0.36, 22), SNOW, { p: [0, 0.27, 0] })
    .add(ball(0.265, 0.25, 0.265, 20), SNOW, { p: [0, 0.72, 0] })
    .add(ball(0.2, 0.19, 0.2, 18), SNOW, { p: [0, 1.07, 0.01] });
  for (const [x, y] of [
    [-0.075, 1.115],
    [0.075, 1.115],
  ])
    kit.add(ball(0.024, 0.028, 0.018, 8), COAL, { p: [x, y, 0.188] });
  for (const k of [-2, -1, 0, 1, 2])
    kit.add(ball(0.013, 0.013, 0.01, 6), COAL, { p: [k * 0.034, 1.0 + k * k * 0.0065, 0.198 - Math.abs(k) * 0.005] });
  kit.add(
    turned(
      [
        [0.001, 0.21],
        [0.018, 0.14],
        [0.034, 0.03],
        [0.028, 0],
        [0.001, 0],
      ],
      10,
    ),
    ['#F2873A', '#CB6420', 0.3],
    { p: [0, 1.065, 0.185], r: [84, 0, 0] },
  );
  for (const y of [0.63, 0.75, 0.86])
    kit.add(ball(0.022, 0.022, 0.014, 7), COAL, { p: [0, y, 0.258 - Math.abs(y - 0.74) * 0.24] });
  // Somebody has lent a scarf and a pail.
  kit.add(ring(0.165, 0.047, 26, 9), ['#E0527B', '#B93A62'], { p: [0, 0.925, 0.005], r: [84, 0, 0] });
  kit
    .add(slab(0.09, 0.26, 0.035, 0.03, 0.012, 3, 2), ['#E0527B', '#B93A62'], {
      p: [0.11, 0.79, 0.215],
      r: [-14, 14, -8],
    })
    .add(slab(0.092, 0.035, 0.038, 0.01, 0.008, 1, 1), CREAM, { p: [0.122, 0.71, 0.238], r: [-14, 14, -8] });
  for (const s of [-1, 1]) {
    kit.add(
      sweep(
        [
          [s * 0.2, 0.76, 0],
          [s * 0.4, 0.86, 0.03],
          [s * 0.52, 1.0, 0.04],
        ],
        [0.021, 0.017, 0.012],
        { rows: 6, seg: 6 },
      ),
      TIMBER,
    );
    kit.add(limb([s * 0.44, 0.91, 0.034], [s * 0.55, 0.9, 0.05], 0.012, 0.008, 5), TIMBER);
  }
}

export const MAKE = {
  lantern,
  stump,
  bench,
  table,
  chair,
  fence,
  rope,
  hedge,
  tub,
  mast,
  pinwheel,
  birdbath,
  firebowl,
  fountain,
  castle,
  snowman,
  maypole,
  lampion,
  kite,
  startree,
};
/** These reach out to neighbours of their own kind. */
export const LINKS = new Set(['fence', 'rope', 'hedge']);

/* ------------------------------------------------------------------ paths */

/** A flat stone with a bevelled rim: few triangles, because a path has many of them. */
function flag(kit, [x, z], [rx, rz], turn, high, tone, roll) {
  const n = 9;
  const outline = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + roll() * 0.3;
    const r = 0.9 + roll() * 0.18;
    const [u, v] = [Math.sin(a) * rx * r, Math.cos(a) * rz * r];
    return [x + u * Math.cos(turn) + v * Math.sin(turn), z - u * Math.sin(turn) + v * Math.cos(turn)];
  });
  const at3 = (k, y) => outline.map(([a, b]) => V(x + (a - x) * k, y, z + (b - z) * k));
  const [low, rim, top] = [at3(1.02, -0.05), at3(1, high * 0.45), at3(0.86, high)];
  const position = [];
  const face = (...points) => position.push(...points.flatMap((p) => [p.x, p.y, p.z]));
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    face(
      low[i],
      low[j],
      rim[j],
      low[i],
      rim[j],
      rim[i],
      rim[i],
      rim[j],
      top[j],
      rim[i],
      top[j],
      top[i],
      V(x, high, z),
      top[i],
      top[j],
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  kit.add(geometry, tone);
}
/** A brick or a plank: its top and its four sides, because nobody ever sees it from below. */
function block(kit, [x, z], [w, d], high, tone, { turn = 0, edge = 0.016, low = -0.05 } = {}) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const p = (u, y, v) => V(x + u * c + v * s, y, z - u * s + v * c);
  const loop = (u, v, y) => [p(-u, y, v), p(u, y, v), p(u, y, -v), p(-u, y, -v)];
  const [a, b, t] = [loop(w / 2, d / 2, low), loop(w / 2, d / 2, high - edge), loop(w / 2 - edge, d / 2 - edge, high)];
  const position = [];
  const face = (...points) => position.push(...points.flatMap((q) => [q.x, q.y, q.z]));
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    face(a[i], a[j], b[j], a[i], b[j], b[i], b[i], b[j], t[j], b[i], t[j], t[i]);
  }
  face(t[0], t[1], t[2], t[0], t[2], t[3]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  kit.add(geometry, tone);
}

/** One metre of a path, from 0 to 1 in both directions. sides: where it goes on. along: the way it runs, 'x' or 'z'. seed: which metre it is. */
export const PAVE = {
  stepping(kit, { seed }) {
    const roll = lot(seed);
    const big = roll() > 0.5;
    const spots = big
      ? [
          [0.36, 0.34, 0.27, 0.23],
          [0.72, 0.72, 0.22, 0.2],
          [0.24, 0.8, 0.14, 0.12],
          [0.8, 0.22, 0.13, 0.12],
        ]
      : [
          [0.64, 0.33, 0.26, 0.22],
          [0.27, 0.67, 0.22, 0.22],
          [0.74, 0.79, 0.15, 0.13],
          [0.2, 0.2, 0.13, 0.11],
        ];
    for (const [x, z, rx, rz] of spots)
      flag(
        kit,
        [x + (roll() - 0.5) * 0.06, z + (roll() - 0.5) * 0.06],
        [rx, rz],
        roll() * 1.2 - 0.6,
        0.05 + roll() * 0.012,
        GRANITE[Math.floor(roll() * 3)],
        roll,
      );
  },
  boards(kit, { along, seed }) {
    const roll = lot(seed);
    const many = 5;
    const lies = along === 'x';
    for (let n = 0; n < many; n += 1) {
      const u = (n + 0.5) / many;
      const [slip, long] = [(roll() - 0.5) * 0.05, 0.99 + (roll() - 0.5) * 0.07];
      const tone = [WOOD[0], WOOD[1], WOOD[2], DRIFT2][Math.floor(roll() * 3.4)];
      const place = lies ? [u, 0.5 + slip] : [0.5 + slip, u];
      block(kit, place, [long, 0.172], 0.052 + roll() * 0.012, tone, {
        turn: (lies ? Math.PI / 2 : 0) + (roll() - 0.5) * 0.045,
      });
    }
  },
  bricks(kit, { sides, seed }) {
    const roll = lot(seed);
    // The mortar shows between them, and reaches a little further where the path ends.
    const [l, r, t, b] = ['w', 'e', 'n', 's'].map((side) => (sides[side] ? 0 : 0.03));
    block(kit, [(1 + r - l) / 2, (1 + b - t) / 2], [1 + l + r, 1 + t + b], 0.028, ['#E7CFA6', '#C4A878'], {
      edge: 0.008,
    });
    for (const [i, k] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      for (const n of [0, 1]) {
        const lies = (i + k) % 2;
        const [u, v] = [(i + 0.5) / 2, (k + 0.5) / 2];
        const off = (n - 0.5) * 0.25;
        block(
          kit,
          lies ? [u, v + off] : [u + off, v],
          lies ? [0.47, 0.222] : [0.222, 0.47],
          0.052 + roll() * 0.01,
          CLAY[Math.floor(roll() * 3)],
        );
      }
  },
};

/* ------------------------------------------------------------------ what moves by itself */

const mesh = (kit, material = VEIL, shadow = true) => {
  const one = kit.mesh([0, 0, 0], material);
  one.castShadow = shadow;
  return one;
};

/** Eight sails of paper. They turn as fast as the wind blows. */
function wheel(tone) {
  const [a, b] = paintOf('pinwheel', tone);
  const kit = new Kit();
  const pale = tone === 'cream' ? SUN : CREAM;
  around(8, (w, i) => {
    kit.add(
      grid(
        (u, v) => {
          const r = 0.03 + 0.42 * v;
          const open = (u - 0.08) * (0.62 * v + 0.12);
          return V(Math.cos(open) * r, Math.sin(open) * r, 0.014 + 0.085 * Math.sin(u * Math.PI * 0.5) * v);
        },
        5,
        5,
        { inside: true },
      ),
      i % 2 ? pale : [a, b],
      { r: [0, 0, (w * 180) / Math.PI] },
    );
    kit.add(
      grid(
        (u, v) => {
          const r = 0.03 + 0.42 * v;
          const open = (1 - u - 0.08) * (0.62 * v + 0.12);
          return V(Math.cos(open) * r, Math.sin(open) * r, 0.012 + 0.085 * Math.sin((1 - u) * Math.PI * 0.5) * v);
        },
        5,
        5,
        { inside: true },
      ),
      i % 2 ? [pale[1], blend(pale[1], '#6B6F92', 0.2)] : [b, blend(b, '#3A3358', 0.2)],
      { r: [0, 0, (w * 180) / Math.PI] },
    );
  });
  kit.add(ball(0.05, 0.05, 0.035, 12), SUN, { p: [0, 0, 0.03] });
  const group = new THREE.Group();
  const sails = mesh(kit, OPEN);
  sails.position.set(0, 1.12, 0.085);
  group.add(sails);
  let speed = 0;
  return {
    group,
    /** Somebody blows at it. */
    blow() {
      speed = Math.min(46, speed + 8.5);
    },
    move(t, dt, { wind }) {
      const gust = wind * (0.7 + 0.3 * Math.sin(t * 0.7) + 0.25 * Math.sin(t * 1.9 + 1));
      // What has been blown at runs on for a while.
      speed += (Math.max(0, gust) * 4.2 - speed) * Math.min(1, dt * (speed > 9 ? 0.5 : 0.9));
      sails.rotation.z -= speed * dt;
    },
  };
}

/** Flames that rise when it gets dark. */
function flames() {
  const group = new THREE.Group();
  const tongues = [
    [0, 0, 0.13, 0.5, 0],
    [0.1, 0.05, 0.09, 0.36, 0],
    [-0.1, 0.03, 0.095, 0.38, 0],
    [0.03, 0.09, 0.085, 0.32, 1],
    [-0.03, -0.08, 0.085, 0.32, 1],
    [0, 0.09, 0.05, 0.2, 2],
  ].map(([x, z, r, h, tone], n) => {
    const kit = new Kit();
    kit.add(
      turned(
        [
          [0.001, 0],
          [r * 0.82, h * 0.1],
          [r, h * 0.27],
          [r * 0.62, h * 0.6],
          [r * 0.2, h * 0.88],
          [0.001, h],
        ],
        11,
      ),
      FLAMES[tone],
    );
    const one = mesh(kit, VEIL, false);
    one.position.set(x, 0.4, z);
    group.add(one);
    return one;
  });
  let power = 0;
  return {
    group,
    get power() {
      return power;
    },
    move(t, dt, { dusk, wet, wind }) {
      const want = dusk > 0.42 && !wet ? 1 : 0;
      power += Math.max(-dt * 0.6, Math.min(dt * 0.5, want - power));
      group.visible = power > 0.02;
      if (!group.visible) return;
      for (const [n, one] of tongues.entries()) {
        const lick = 0.5 + 0.27 * Math.sin(t * (7.1 + n * 1.3) + n * 2) + 0.23 * Math.sin(t * (11.7 - n) + n);
        one.scale.set(power * (0.86 + 0.16 * lick), power * (0.66 + 0.62 * lick), power * (0.86 + 0.16 * lick));
        one.rotation.set(0.1 * Math.sin(t * 5.3 + n), n + t * 0.4, -0.05 * wind + 0.13 * Math.sin(t * 6.1 + n * 1.7));
      }
    },
  };
}

/** A robin that takes a bath by day, looks around, and is gone as soon as somebody comes too close. */
function robin() {
  const body = new Kit();
  const BACK = ['#A98566', '#7F5F47'];
  const BREAST = ['#F0834A', '#CB5E2C'];
  body.add(
    ball(0.072, 0.066, 0.09, 14),
    (x, y, z) => (z > 0.018 && y < 0.03 ? BREAST : y < -0.03 ? ['#F6EBDD', '#CFC0B4'] : BACK),
    { r: [-18, 0, 0] },
  );
  body.add(slab(0.05, 0.016, 0.1, 0.012, 0.006, 2, 1), ['#8A694F', '#65493A'], {
    p: [0, -0.004, -0.115],
    r: [14, 0, 0],
  });
  for (const s of [-1, 1]) {
    body.add(ball(0.02, 0.042, 0.066, 9), ['#96745A', '#6C5040'], {
      p: [s * 0.066, 0.008, -0.022],
      r: [-24, 0, s * 8],
    });
    body.add(limb([s * 0.022, -0.055, 0], [s * 0.026, -0.1, 0.008], 0.006, 0.005, 5), ['#7C5140', '#593628']);
  }
  const head = new Kit();
  head.add(ball(0.054, 0.052, 0.053, 14), (x, y, z) => (z > 0.012 && y < 0.024 ? BREAST : BACK));
  for (const s of [-1, 1]) head.add(ball(0.0105, 0.012, 0.008, 7), COAL, { p: [s * 0.032, 0.012, 0.041] });
  head.add(
    turned(
      [
        [0.001, 0.036],
        [0.009, 0.008],
        [0.001, 0],
      ],
      7,
    ),
    ['#5D4A44', '#40312E'],
    { p: [0, 0.0, 0.048], r: [90, 0, 0] },
  );
  const group = new THREE.Group();
  const bird = new THREE.Group();
  const top = mesh(head);
  top.position.set(0, 0.078, 0.05);
  bird.add(mesh(body), top);
  group.add(bird);
  // Where it sits: on the rim, in the water, on the rim again.
  const SPOTS = [
    [0.38, 0.88, 0.05, -1.4],
    [0.1, 0.81, -0.06, 0.6],
    [-0.05, 0.88, -0.385, 0.2],
    [0.27, 0.88, 0.27, 2.6],
  ];
  let away = 1;
  let place = 0;
  let next = 3;
  let from = SPOTS[0];
  let k = 1;
  /** Whoever holds still decides where it goes: lead(bird, head, dt). */
  let lead = null;
  return {
    group,
    follow(fn) {
      lead = fn;
      // Afterwards it is somewhere else, and comes back by itself.
      away = 1;
      bird.scale.setScalar(1);
    },
    move(t, dt, { dusk, wet, frozen, near }) {
      if (lead) {
        bird.visible = true;
        lead(bird, top, dt, t);
        return;
      }
      const gone = dusk > 0.3 || wet || near < 1.7;
      away += Math.max(-dt * 0.35, Math.min(dt * 2.2, (gone ? 1 : 0) - away));
      bird.visible = away < 0.98;
      if (!bird.visible) return;
      if (t > next) {
        from = SPOTS[place];
        place = (place + 1) % SPOTS.length;
        // Nobody bathes on ice.
        if (frozen && place === 1) place = 2;
        next = t + 3 + ((place * 1.7 + t) % 4);
        k = 0;
      }
      k = Math.min(1, k + dt * 2.6);
      const to = SPOTS[place];
      const mix = (n) => from[n] + (to[n] - from[n]) * k;
      const hop = Math.sin(k * Math.PI) * 0.13;
      const bath = place === 1 && k === 1 ? 1 : 0;
      const flight = away * away;
      bird.position.set(
        mix(0) + flight * 2.6,
        mix(1) + hop - bath * 0.03 + flight * 3.4 + bath * 0.014 * Math.sin(t * 21),
        mix(2) - flight * 1.8,
      );
      bird.rotation.set(
        0,
        mix(3) + (flight ? 0.9 : 0) + bath * 0.16 * Math.sin(t * 17),
        bath * 0.14 * Math.sin(t * 23),
      );
      top.rotation.set(
        0.1 * Math.sin(t * 1.3),
        0.7 * Math.sin(Math.floor(t * 1.1) * 2.3),
        0.16 * Math.sin(Math.floor(t * 0.8) * 1.7),
      );
    },
  };
}

const DROPS = 54;
/** Water that comes out of the whale and falls back into the basin. It rests in winter. */
function spray() {
  const one = new Kit().add(ball(0.03, 0.03, 0.03, 6), ['#D6F2FC', '#9BD3EE', 1]).geometry();
  const drops = new THREE.InstancedMesh(one, VEIL, DROPS);
  drops.frustumCulled = false;
  drops.castShadow = false;
  const rings = [0, 1, 2].map(() => {
    const kit = new Kit().add(ring(0.5, 0.012, 30, 5), ['#C9ECF8', '#9BD3EE', 0, 0.3], { r: [90, 0, 0] });
    return mesh(kit, VEIL, false);
  });
  const group = new THREE.Group();
  group.add(drops, ...rings);
  const o = new THREE.Object3D();
  let surge = 0;
  return {
    group,
    /** The whale takes a deep breath. */
    surge() {
      surge = 1;
    },
    move(t, dt, { frozen }) {
      group.visible = !frozen;
      if (frozen) return;
      surge = Math.max(0, surge - dt * 0.42);
      const more = 1 + 1.5 * Math.sin(Math.min(1, surge * 1.3) * Math.PI);
      for (let n = 0; n < DROPS; n += 1) {
        const k = (t * 0.72 + n * 0.7549) % 1;
        const a = n * 2.39996;
        const out = SPRAY.out * (0.55 + 0.45 * ((n * 0.5698) % 1)) * k;
        // Up and down again, as anything does that is thrown.
        const y =
          SPRAY.from - 0.14 + SPRAY.up * more * 4 * k * (1 - k) * 0.9 - (SPRAY.from - 0.14 - SPRAY.down) * k * k;
        o.position.set(Math.sin(a) * out, y, 0.03 + Math.cos(a) * out);
        o.scale.setScalar(0.75 + 0.5 * Math.sin(k * Math.PI));
        o.updateMatrix();
        drops.setMatrixAt(n, o.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;
      rings.forEach((one_, n) => {
        const k = (t * 0.4 + n / 3) % 1;
        one_.position.y = 0.338;
        one_.scale.set(1 + k * 1.05, Math.max(0.01, 1 - k), 1 + k * 1.05);
      });
    },
  };
}

/** A kite on its string. With little wind it hangs lower, and it never comes down. */
function flight(tone) {
  const [a, b] = [painted(tone) ?? petal('red'), tone ? CREAM : petal('yellow')];
  const group = new THREE.Group();
  const line = new THREE.Group();
  line.position.y = 0.26;
  const long = 2.15;
  const string = new Kit().add(
    sweep(
      [
        [0, 0, 0],
        [0.05, long * 0.5, 0],
        [0, long, 0],
      ],
      0.007,
      { rows: 8, seg: 5 },
    ),
    ROPE,
  );
  const [body, tail] = [
    mesh(cloth(new Kit(), a, { s: 0.92 }), OPEN),
    mesh(streamer(new Kit(), [b, CREAM, a], { long: 0.95, s: 0.92 }), OPEN),
  ];
  body.position.y = long;
  tail.position.y = -KITE.down * 0.92;
  body.add(tail);
  line.add(mesh(string, OPEN), body);
  group.add(line);
  let lean = 0.6;
  let loop = 1;
  return {
    group,
    /** Somebody has pulled at the string. */
    loop() {
      if (loop === 1) loop = 0;
    },
    move(t, dt, { wind }) {
      loop = Math.min(1, loop + dt / 1.7);
      const turns = loop * loop * (3 - 2 * loop) * TAU;
      const dip = Math.sin(loop * Math.PI);
      const want =
        0.62 - 0.3 * Math.min(1.4, Math.max(0, wind)) + 0.07 * Math.sin(t * 0.8) + 0.05 * Math.sin(t * 1.9 + 1);
      lean += (want - lean) * Math.min(1, dt * 1.4);
      line.rotation.set(0.12 * Math.sin(t * 0.63) + 0.34 * Math.sin(turns), 0, -lean - 0.42 * dip);
      // It looks at whoever holds it, a little from above.
      body.rotation.set(0.26 + 0.08 * Math.sin(t * 1.3), 0, lean * 0.75 + 0.09 * Math.sin(t * 1.1 + 2) + turns);
      tail.rotation.set(0.14 * Math.sin(t * 2.3), 0, -0.3 * wind + 0.2 * Math.sin(t * 1.7) + 0.08 * Math.sin(t * 4.1));
    },
  };
}
export const LIVE = { pinwheel: wheel, firebowl: flames, birdbath: robin, fountain: spray, kite: flight };
