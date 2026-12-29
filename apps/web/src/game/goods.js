/*
 * What one gathers, makes and trades, to look at. Metres; everything stands on the ground, y = 0,
 * and is about as big as what a child carries in front of it with both arms.
 */
import * as THREE from 'three';
import { bottle } from '../bay.js';
import { ball, band, grid, Kit, limb, plate, ring, slab, sweep, turned } from '../kit.js';
import { thing } from '../voyage/flotsam.js';
import { kite, petal, reel, SMALL, streamer } from './festive.js';
import { bag, FLOWERS, jarred, PETALS, placed, rooted } from './flowers.js';
import { FOOD } from './food.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const WOOD = [
  ['#DDA56A', '#C98A52'],
  ['#D3985C', '#BC7E48'],
  ['#E4B078', '#CD9159'],
];
export const TIMBER = ['#A56B42', '#8A5633'];
export const DARK = ['#6B4226', '#54331D'];
export const BARK = ['#C9A987', '#A58466'];
export const CUT = ['#EBD6B8', '#CDB592'];
export const ROCK = ['#C3C9DF', '#9AA3C6'];
export const LEAF = ['#5DBB78', '#3D9467', 0.2];
export const SUN = ['#FFD24A', '#F0B32C', 0.4];
export const BERRY = ['#E0527B', '#C63E68', 0.3];
export const CREAM = ['#FFF8EC', '#E9DEC9'];
export const TEAL = ['#27BFB0', '#1FA79B', 0.3];
export const STEEL = ['#DCE2EF', '#A9B4CF', 0.6];
export const REED = ['#D9C06A', '#B79A45'];
const STRAW = ['#E8D27E', '#C4A650'];
const CATTAIL = ['#9A6238', '#784828'];
export const ICE = ['#D9F2FF', '#A9D8F0', 0.8];
export const board = (w, h, d, edge = 0.02) => slab(w, h, d, edge * 1.5, edge, 1, 1);
const roll = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/* ------------------------------------------------------------------ the parts they are made of */

/** A branch that has been in the sea for a long time. n: one of three. */
export function branch(kit, n = 0, place = {}) {
  const from = kit.parts.length;
  const [bend, twig] = [
    [0.09, 0.05],
    [-0.05, 0.13],
    [0.12, -0.02],
  ][n % 3];
  kit.add(
    sweep(
      [
        [-0.62, 0.09, 0.04],
        [-0.26, 0.11 + bend * 0.4, -0.05],
        [0.12, 0.1, 0.05],
        [0.42, 0.12 + twig * 0.4, -0.02],
        [0.66, 0.09, 0.08],
      ],
      [0.055, 0.1, 0.105, 0.09, 0.05],
      { rows: 36, seg: 16 },
    ),
    BARK,
  );
  kit.add(
    sweep(
      [
        [0.06, 0.16, 0],
        [0.17, 0.33 + twig, 0.05],
        [0.14, 0.5 + twig, 0.02],
      ],
      [0.06, 0.045, 0.022],
      { rows: 14, seg: 10 },
    ),
    BARK,
  );
  if (n % 3 !== 1)
    kit.add(
      sweep(
        [
          [-0.28, 0.17, 0],
          [-0.42, 0.29, 0.1],
          [-0.52, 0.33, 0.22],
        ],
        [0.05, 0.036, 0.018],
        { rows: 12, seg: 10 },
      ),
      BARK,
    );
  for (const [x, y, z] of [
    [-0.635, 0.09, 0.042],
    [0.68, 0.09, 0.084],
  ])
    kit.add(ball(0.036, 0.036, 0.036, 10), CUT, { p: [x, y, z] });
  kit.add(plate('M0,0 C0.06,-0.08 0.18,-0.09 0.25,0 C0.18,0.08 0.06,0.08 0,0 Z', 0.018, 0.005), LEAF, {
    p: [0.14, 0.5 + twig, 0.03],
    r: [0, 24, 34],
  });
  for (const part of kit.parts.slice(from)) part.applyMatrix4(matrix(place));
}
export const matrix = ({ p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) =>
  new THREE.Matrix4().compose(
    V(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r.map((v) => (v * Math.PI) / 180))),
    V(s, s, s),
  );

/** Stones as the sea makes them, each with a white line around it. */
function pebbles(kit, n = 0) {
  const sets = [
    [
      [0, 0.17, 0, 0.3, 0.19, 0.25, 14],
      [0.33, 0.1, 0.16, 0.16, 0.11, 0.15, -30],
    ],
    [
      [-0.05, 0.14, 0, 0.26, 0.15, 0.22, 60],
      [0.24, 0.11, -0.1, 0.17, 0.12, 0.16, 10],
      [0.12, 0.09, 0.24, 0.12, 0.09, 0.12, 0],
    ],
    [
      [0, 0.21, 0, 0.25, 0.22, 0.24, -20],
      [-0.3, 0.09, 0.14, 0.14, 0.1, 0.13, 40],
    ],
  ][n % 3];
  for (const one of sets) pebble(kit, one);
}
/** One of them. Middle, half sizes, and how it is turned. */
export function pebble(kit, [x, y, z, a, b, c, turn]) {
  kit.add(ball(a, b, c, 22), ROCK, { p: [x, y, z], r: [0, turn, 0] });
  const line = ring(1, 0.05, 40, 6)
    .applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2))
    .applyMatrix4(new THREE.Matrix4().makeScale(a * 0.985, b * 0.62, c * 0.985));
  kit.add(line, ['#F4F1FA', '#D2CFE6'], { p: [x, y + b * 0.16, z], r: [8, turn, -12] });
}

/** Reed as it stands in the mudflat. */
function rushes(kit, n = 0) {
  const lot = roll(77 + n * 13);
  for (let i = 0; i < 9; i += 1) {
    const a = lot() * TAU;
    const r = 0.05 + lot() * 0.2;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    const h = 0.9 + lot() * 0.6;
    const lean = [Math.sin(a) * 0.16 * h, Math.cos(a) * 0.16 * h];
    if (i % 3)
      kit.add(
        band(
          [
            [x, -0.2, z],
            [x + lean[0] * 0.3, h * 0.55, z + lean[1] * 0.3],
            [x + lean[0] * 1.5, h * 0.94, z + lean[1] * 1.5],
          ],
          (t) => 0.034 * (1 - t ** 2.4) + 0.003,
          0.006,
          () => V(Math.cos(a), 0, -Math.sin(a)),
          { rows: 12, seg: 6 },
        ),
        i % 2 ? LEAF : ['#8CC96B', '#5FA24E'],
      );
    else {
      kit.add(limb([x, -0.2, z], [x + lean[0], h + 0.1, z + lean[1]], 0.016, 0.012, 7), REED);
      kit.add(
        sweep(
          [
            [x + lean[0] * 0.82, h * 0.84, z + lean[1] * 0.82],
            [x + lean[0] * 0.98, h * 1.05, z + lean[1] * 0.98],
          ],
          0.046,
          { rows: 8, seg: 12 },
        ),
        CATTAIL,
      );
    }
  }
}

/** A sheaf with a string around it. */
function sheaf(kit, { stalk, top, many = 15, tall = 0.95, string = BERRY }) {
  const lot = roll(311);
  for (let i = 0; i < many; i += 1) {
    const a = (i / many) * TAU * 2.4;
    const r = 0.03 + 0.1 * Math.sqrt(i / many);
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const h = tall * (0.84 + lot() * 0.2);
    const tip = [s * r * 2.5, h, c * r * 2.5];
    kit.add(
      sweep([[s * r * 1.9, 0, c * r * 1.9], [s * r * 0.8, tall * 0.42, c * r * 0.8], tip], 0.018, { rows: 9, seg: 6 }),
      stalk,
    );
    top(kit, tip, a, i);
  }
  kit.add(ring(0.118, 0.028, 26, 8), string, { p: [0, tall * 0.42, 0], r: [90, 0, 0] });
}

function bucket(kit, tone, fill, handle = STEEL) {
  kit.add(
    turned(
      [
        [0, 0.02],
        [0.2, 0.02],
        [0.27, 0.42],
        [0.285, 0.43],
        [0.285, 0.46],
        [0.262, 0.46],
        [0.24, 0.39],
        [0, 0.385],
      ],
      34,
    ),
    tone,
  );
  kit.add(
    turned(
      [
        [0.246, 0.395],
        [0, 0.4],
      ],
      30,
    ),
    fill,
  );
  kit.add(ring(0.226, 0.014, 34, 6), handle, { p: [0, 0.13, 0], r: [90, 0, 0] });
  kit.add(
    sweep(
      Array.from({ length: 9 }, (_, i) => [
        Math.cos((i / 8) * Math.PI) * 0.285,
        0.44 + Math.sin((i / 8) * Math.PI) * 0.26,
        0,
      ]),
      0.015,
      { rows: 26, seg: 8 },
    ),
    handle,
  );
}

/* ------------------------------------------------------------------ what grows wild, and what Bolle bakes of it */

export const RHUBARB = ['#E05A78', '#B93A58', 0.4];
export const BLACK = ['#6A4FA3', '#4A3580', 0.9];
export const HAZEL = ['#B9793F', '#8F5729', 0.5];
export const HIP = ['#E8483A', '#BC2F2C', 0.9];
const CRUST = ['#EDB566', '#CB8A3F', 0.2];
const ICING = ['#FFF6F8', '#EAD4DE', 0.3];
const PLATE = ['#F4F7FF', '#CFD8EE', 0.4];

/** A big leaf with a rib, lying in the plane of its place. */
export function leaf(kit, wide, long, place, tone = LEAF, rib = ['#A7DDA0', '#7BBF84']) {
  const at = matrix(place);
  const from = kit.parts.length;
  kit.add(
    plate(
      `M0,0 C${wide * 0.5},${-long * 0.06} ${wide * 0.62},${-long * 0.55} 0,${-long} C${-wide * 0.62},${-long * 0.55} ${-wide * 0.5},${-long * 0.06} 0,0 Z`,
      0.02,
      0.008,
      9,
    ),
    tone,
  );
  kit.add(limb([0, 0.01, 0.012], [0, long * 0.86, 0.012], 0.011, 0.005, 5), rib);
  for (const part of kit.parts.slice(from)) part.applyMatrix4(at);
}
/** A round bush of a few lumps. */
function bushy(kit, tone, lumps) {
  for (const [x, y, z, r] of lumps) kit.add(ball(r, r * 0.88, r, 14), tone, { p: [x, y, z] });
}
const LUMPS = [
  [0, 0.42, 0, 0.5],
  [0.42, 0.3, 0.08, 0.36],
  [-0.4, 0.32, 0.06, 0.38],
  [0.06, 0.28, 0.4, 0.34],
  [0.02, 0.3, -0.36, 0.36],
];
/** Places on the front of such a bush. */
function onBush(n, seed, high = [0.25, 0.85]) {
  const lot = roll(seed);
  return Array.from({ length: n }, () => {
    const a = lot() * TAU;
    const y = high[0] + lot() * (high[1] - high[0]);
    const r = 0.36 + 0.4 * Math.sqrt(Math.max(0, 1 - ((y - 0.34) / 0.62) ** 2));
    return [Math.sin(a) * r, y, Math.cos(a) * r, a];
  });
}
/** Three small balls that belong together. */
function cluster(kit, tone, r, [x, y, z]) {
  for (const [dx, dy, dz] of [
    [0, 0, 0],
    [r * 1.1, -r * 0.5, r * 0.3],
    [-r * 0.8, -r * 0.9, r * 0.5],
    [r * 0.2, -r * 1.3, r * 0.6],
  ])
    kit.add(ball(r, r, r, 9), tone, { p: [x + dx, y + dy, z + dz] });
}
const plateful = (kit, wide = 0.44) =>
  kit.add(
    turned(
      [
        [0, 0],
        [wide * 0.6, 0],
        [wide, 0.05],
        [wide, 0.075],
        [wide * 0.62, 0.035],
        [0, 0.035],
      ],
      36,
    ),
    PLATE,
  );

/** From a ship that did not give way: hewn square, with the paint of its hull at one end and the bolts still in it. */
export function hewn(kit, oak, hull, place) {
  const from = kit.parts.length;
  kit.add(slab(1.3, 0.21, 0.21, 0.034, 0.022, 3, 2), oak);
  kit.add(slab(0.34, 0.216, 0.216, 0.034, 0.022, 3, 2), hull, { p: [-0.36, 0, 0] });
  for (const s of [-1, 1]) {
    kit.add(slab(0.158, 0.158, 0.012, 0.026, 0.004, 3, 1), CUT, { p: [s * 0.648, 0, 0], r: [0, 90, 0] });
    for (const r of [0.052, 0.026])
      kit.add(ring(r, 0.0055, 20, 6), TIMBER, { p: [s * 0.655, 0.01, 0.008], r: [0, 90, 0] });
  }
  for (const x of [0.12, 0.44])
    kit.add(
      turned(
        [
          [0.045, 0],
          [0.045, 0.016],
          [0.026, 0.034],
          [0, 0.036],
        ],
        16,
      ),
      STEEL,
      { p: [x, 0.1, 0.01] },
    );
  // It has been in the sun for a long time.
  for (const [x, z, l] of [
    [-0.05, 0.05, 0.2],
    [0.29, -0.04, 0.24],
  ])
    kit.add(
      sweep(
        [
          [x - l / 2, 0.106, z],
          [x, 0.107, z + 0.012],
          [x + l / 2, 0.106, z - 0.004],
        ],
        [0.002, 0.007, 0.002],
        { rows: 10, seg: 5 },
      ),
      BARK,
    );
  for (const part of kit.parts.slice(from)) part.applyMatrix4(matrix(place));
}
/** A screw as long as an arm, standing on its tip. */
export function bolt(kit, place) {
  const from = kit.parts.length;
  kit.add(
    turned(
      [
        [0, 0],
        [0.012, 0.03],
        [0.05, 0.17],
        [0.054, 0.24],
        [0.054, 0.56],
        [0.075, 0.6],
        [0.15, 0.655],
        [0.158, 0.68],
        [0.15, 0.702],
        [0.05, 0.716],
        [0.044, 0.68],
        [0, 0.68],
      ],
      30,
    ),
    STEEL,
  );
  const TURNS = 6.5;
  const thread = Array.from({ length: 66 }, (_, i) => {
    const t = i / 65;
    const [a, y] = [t * TURNS * TAU, 0.06 + t * 0.46];
    const r = Math.min(0.056, 0.012 + (y - 0.03) * 0.31);
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  });
  kit.add(
    sweep(thread, (t) => 0.004 + 0.014 * Math.min(1, t * 5, (1 - t) * 9), { rows: 190, seg: 6 }),
    ['#F2F6FA', '#A9B7C6', 1],
  );
  for (const part of kit.parts.slice(from)) part.applyMatrix4(matrix(place));
}

/* ------------------------------------------------------------------ one of each */

const MAKE = {
  driftwood: (kit, n) => branch(kit, n),
  stone: (kit, n) => pebbles(kit, n),
  reed(kit) {
    sheaf(kit, {
      stalk: REED,
      tall: 1.05,
      top(k, [x, y, z], a, i) {
        if (i % 3 === 0)
          k.add(
            sweep(
              [
                [x, y - 0.03, z],
                [x * 1.12, y + 0.17, z * 1.12],
              ],
              0.04,
              { rows: 6, seg: 10 },
            ),
            CATTAIL,
          );
        else
          k.add(
            band(
              [
                [x, y - 0.05, z],
                [x * 1.4, y + 0.1, z * 1.4],
              ],
              (t) => 0.02 * (1 - t) + 0.003,
              0.005,
              () => V(Math.cos(a), 0, -Math.sin(a)),
              { rows: 5, seg: 5 },
            ),
            LEAF,
          );
      },
    });
  },
  flax(kit) {
    sheaf(kit, {
      stalk: STRAW,
      tall: 0.86,
      many: 17,
      string: TEAL,
      top(k, [x, y, z], a, i) {
        const tone = i % 4 === 3 ? ['#FFF8EC', '#DDD6EE'] : ['#8FA8F4', '#6C82DA'];
        for (let p = 0; p < 5; p += 1)
          k.add(ball(0.034, 0.014, 0.026, 7), tone, {
            p: [x + Math.sin((p / 5) * TAU) * 0.036, y + 0.02, z + Math.cos((p / 5) * TAU) * 0.036],
            r: [0, (p / 5) * 360 + 90, 0],
          });
        k.add(ball(0.018, 0.016, 0.018, 7), SUN, { p: [x, y + 0.034, z] });
      },
    });
  },
  plank(kit) {
    for (const [i, [y, turn, dx]] of [
      [0.045, 2, 0],
      [0.135, -5, 0.04],
      [0.225, 3, -0.03],
    ].entries()) {
      kit.add(board(1.24, 0.08, 0.3, 0.014), WOOD[i], { p: [dx, y, 0], r: [0, turn, 0] });
      for (const s of [-1, 1])
        kit.add(ball(0.018, 0.01, 0.018, 8), DARK, {
          p: [dx + s * 0.54, y + 0.041, s * turn * -0.009 + 0.08],
          r: [0, turn, 0],
        });
    }
    kit.add(
      sweep(
        [
          [-0.2, 0.268, 0.06],
          [0, 0.268, 0.02],
          [0.24, 0.268, 0.05],
        ],
        0.006,
        { rows: 14, seg: 5 },
      ),
      TIMBER,
    );
  },
  beam(kit) {
    hewn(kit, ['#C98F58', '#9A6A3E'], TEAL, { p: [0, 0.105, 0.05], r: [0, 7, 0] });
    hewn(kit, ['#BD8350', '#8C5E38'], BERRY, { p: [0.03, 0.312, -0.02], r: [0, -14, 0] });
  },
  // Left over from a cupboard, with the key that belongs to it. The cupboard stands all the same.
  screw(kit) {
    bolt(kit, { p: [0.44, 0.045, 0.14], r: [0, -14, 74] });
    bolt(kit, { p: [-0.16, 0.716, -0.16], r: [180, 0, 0] });
    kit.add(
      sweep(
        [
          [-0.5, 0.034, 0.3],
          [-0.12, 0.034, 0.37],
          [0.2, 0.034, 0.43],
          [0.275, 0.036, 0.43],
          [0.31, 0.04, 0.37],
          [0.33, 0.045, 0.26],
        ],
        0.034,
        { rows: 30, seg: 6 },
      ),
      ['#5B6472', '#3E4654', 0.8],
    );
  },
  blanket(kit) {
    const TONES = [BERRY, CREAM, ['#F28AAA', '#D9648B']];
    for (let i = 0; i < 3; i += 1)
      kit.add(slab(0.8 - i * 0.03, 0.125, 0.56, 0.055, 0.05, 6, 4), TONES[i % 3], {
        p: [i * 0.012, 0.066 + i * 0.128, 0],
      });
    for (const x of [-0.2, 0, 0.2])
      kit.add(slab(0.055, 0.012, 0.545, 0.01, 0.005, 2, 1), SUN, { p: [x + 0.02, 0.388, 0] });
    for (let i = 0; i < 9; i += 1)
      kit.add(limb([-0.31 + i * 0.08, 0.3, 0.27], [-0.31 + i * 0.08, 0.215, 0.3], 0.013, 0.01, 6), SUN);
  },
  glass(kit) {
    kit.add(slab(0.72, 0.88, 0.05, 0.02, 0.015, 2, 1), ICE, { p: [0, 0.47, 0], r: [-9, 0, 0] });
    for (const [w, h, x, y] of [
      [0.8, 0.07, 0, 0.04],
      [0.8, 0.07, 0, 0.9],
    ])
      kit.add(board(w, h, 0.09, 0.014), WOOD[0], { p: [x, y, -Math.tan(0.157) * (y - 0.47)], r: [-9, 0, 0] });
    for (const x of [-0.37, 0.37]) kit.add(board(0.07, 0.86, 0.09, 0.014), WOOD[2], { p: [x, 0.47, 0], r: [-9, 0, 0] });
    for (const [x, l] of [
      [-0.12, 0.42],
      [0.02, 0.26],
    ])
      kit.add(
        limb(
          [x - l * 0.28, 0.44 - l / 2, 0.036 + l * 0.08],
          [x + l * 0.28, 0.44 + l / 2, 0.036 - l * 0.08],
          0.016,
          0.016,
          6,
        ),
        ['#FFFFFF', '#F2FBFF'],
      );
  },
  tile(kit) {
    const curved = () => grid((u, v) => V((u - 0.5) * 0.44, 0.075 * Math.sin(Math.PI * u), (v - 0.5) * 0.6), 12, 2);
    const under = () =>
      grid((u, v) => V((0.5 - u) * 0.44, 0.075 * Math.sin(Math.PI * u) - 0.035, (v - 0.5) * 0.6), 12, 2);
    const TONES = [
      ['#E9854F', '#C9623A'],
      ['#E2764A', '#BE5834'],
      ['#EE9560', '#CF6E44'],
    ];
    for (let i = 0; i < 4; i += 1) {
      const place = { p: [(i % 2) * 0.05 - 0.02, 0.04 + i * 0.075, (i % 2) * 0.04 - 0.02], r: [0, i * 4 - 6, 0] };
      kit.add(curved(), TONES[i % 3], place).add(under(), ['#B9532F', '#9A4326'], place);
      const rim = sweep(
        Array.from({ length: 9 }, (_, k) => [(k / 8 - 0.5) * 0.44, 0.075 * Math.sin((Math.PI * k) / 8) - 0.017, 0.3]),
        0.02,
        { rows: 18, seg: 8 },
      );
      kit.add(rim, TONES[(i + 1) % 3], place);
    }
  },
  meltwater(kit) {
    bucket(kit, STEEL, ['#9BE0EC', '#7CC8DC', 0.6], ['#A9B4CF', '#8893B4']);
    kit.add(ball(0.07, 0.055, 0.065, 10), ['#FFFFFF', '#CFE9F6', 0.5], { p: [0.07, 0.42, 0.03], r: [0, 30, 14] });
    kit.add(slab(0.11, 0.08, 0.1, 0.02, 0.016, 2, 1), ICE, { p: [-0.09, 0.42, -0.04], r: [12, 40, 8] });
  },
  paint(kit) {
    bucket(kit, CREAM, ['#F28AAA', '#D9648B', 0.5]);
    for (const [a, l] of [
      [0.2, 0.2],
      [0.55, 0.12],
      [-0.25, 0.14],
      [1.1, 0.17],
    ])
      kit.add(
        sweep(
          [
            [Math.sin(a) * 0.29, 0.45, Math.cos(a) * 0.29],
            [Math.sin(a) * 0.278, 0.4, Math.cos(a) * 0.278],
            [Math.sin(a) * 0.262, 0.42 - l, Math.cos(a) * 0.262],
          ],
          [0.026, 0.024, 0.03],
          { rows: 10, seg: 8 },
        ),
        ['#F28AAA', '#D9648B', 0.5],
      );
    kit.add(limb([0.05, 0.4, -0.06], [0.3, 0.78, -0.16], 0.016, 0.016, 8), WOOD[1]);
  },
  frostseed(kit) {
    kit.add(slab(0.44, 0.56, 0.2, 0.05, 0.05, 4, 3), ['#F3E4C4', '#D6C095'], { p: [0, 0.29, 0] });
    kit.add(slab(0.46, 0.1, 0.16, 0.03, 0.03, 3, 2), ['#E8D4A8', '#C9B07F'], { p: [0, 0.59, 0], r: [-8, 0, 0] });
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      kit.add(limb([0, 0.3, 0.106], [s * 0.13, 0.3 + c * 0.13, 0.106], 0.013, 0.012, 6), ['#6FB6E8', '#4F97CE']);
      kit.add(ball(0.022, 0.022, 0.012, 8), ['#6FB6E8', '#4F97CE'], { p: [s * 0.15, 0.3 + c * 0.15, 0.108] });
    }
  },
  rhubarb(kit) {
    for (let i = 0; i < 5; i += 1) {
      const [x, z, lean] = [
        [-0.13, 0, 9],
        [0, 0.07, 1],
        [0.13, 0, -10],
        [-0.06, -0.08, 5],
        [0.07, -0.08, -6],
      ][i];
      const top = [x - Math.sin((lean * Math.PI) / 180) * 0.62, 0.62, z];
      kit.add(
        sweep([[x, 0, z], [(x + top[0]) / 2 + 0.008, 0.3, z], top], [0.05, 0.046, 0.032], { rows: 8, seg: 10 }),
        RHUBARB,
      );
      leaf(kit, 0.34, 0.44, { p: [top[0], 0.58, z + 0.005 * i], r: [i % 2 ? -12 : 14, (i - 2) * 22, lean * 2.6] });
    }
    kit.add(ring(0.185, 0.02, 26, 8), CREAM, { p: [0, 0.27, 0], r: [90, 0, 0] });
  },
  berry(kit) {
    kit.add(
      turned(
        [
          [0, 0],
          [0.24, 0],
          [0.33, 0.26],
          [0.35, 0.27],
          [0.35, 0.31],
          [0.315, 0.31],
          [0.3, 0.22],
          [0, 0.2],
        ],
        30,
      ),
      WOOD[0],
    );
    for (const y of [0.08, 0.17])
      kit.add(ring(0.262 + y * 0.31, 0.017, 30, 6), WOOD[1], { p: [0, y, 0], r: [90, 0, 0] });
    const lot = roll(53);
    for (let i = 0; i < 26; i += 1) {
      const a = i * 2.4;
      const r = 0.056 * Math.sqrt(i);
      kit.add(ball(0.066, 0.066, 0.066, 9), i % 5 === 2 ? HIP : BLACK, {
        p: [Math.sin(a) * r, 0.36 - r * r * 1.1 + lot() * 0.02, Math.cos(a) * r],
      });
    }
    leaf(kit, 0.13, 0.19, { p: [0.12, 0.38, 0.1], r: [-60, 30, 0] });
    leaf(kit, 0.12, 0.17, { p: [-0.1, 0.39, 0.12], r: [-64, -50, 0] });
  },
  nut(kit) {
    for (const [x, y, z, turn, lean] of [
      [-0.17, 0.13, 0.02, 0, 12],
      [0.15, 0.13, 0.06, 40, -10],
      [0, 0.13, 0.25, 100, 8],
      [0.01, 0.13, -0.19, 10, 14],
      [0.01, 0.34, 0.04, 60, -4],
    ]) {
      const place = matrix({ p: [x, y, z], r: [lean, turn, lean] });
      const from = kit.parts.length;
      kit
        .add(ball(0.135, 0.148, 0.135, 18), HAZEL)
        .add(ball(0.112, 0.05, 0.112, 14), ['#E3C08B', '#BE9560'], { p: [0, -0.105, 0] })
        .add(ball(0.022, 0.03, 0.022, 8), ['#8F5729', '#6D3F1C'], { p: [0, 0.148, 0] });
      for (const part of kit.parts.slice(from)) part.applyMatrix4(place);
    }
    leaf(kit, 0.24, 0.28, { p: [0.16, 0.03, 0.24], r: [-78, 40, 0] }, ['#A9CF62', '#7FA645']);
  },
  rosehip(kit) {
    kit.add(
      sweep(
        [
          [-0.05, 0, 0],
          [0.03, 0.3, 0.02],
          [-0.03, 0.62, 0],
          [0.05, 0.86, 0.01],
        ],
        [0.03, 0.026, 0.02, 0.01],
        { rows: 18, seg: 8 },
      ),
      TIMBER,
    );
    for (const [y, dx, dy, dz] of [
      [0.24, 0.24, 0.14, 0.05],
      [0.4, -0.25, 0.14, 0.04],
      [0.55, 0.22, 0.13, -0.03],
      [0.7, -0.17, 0.12, 0.02],
      [0.85, 0.08, 0.11, 0],
    ]) {
      kit.add(
        sweep(
          [
            [0, y, 0],
            [dx * 0.6, y + dy * 0.9, dz],
            [dx, y + dy * 0.75, dz],
          ],
          [0.015, 0.012, 0.009],
          { rows: 8, seg: 6 },
        ),
        TIMBER,
      );
      const p = [dx * 1.02, y + dy * 0.75 - 0.075, dz];
      kit
        .add(ball(0.066, 0.088, 0.066, 14), HIP, { p })
        .add(ball(0.022, 0.026, 0.022, 7), DARK, { p: [p[0], p[1] - 0.088, p[2]] });
    }
    leaf(kit, 0.11, 0.17, { p: [0.05, 0.36, 0.03], r: [0, 10, -62] });
    leaf(kit, 0.1, 0.16, { p: [-0.03, 0.5, 0.03], r: [0, -10, 58] });
  },
  rhubarbcake(kit) {
    plateful(kit);
    const at = { p: [0, 0, 0], r: [0, -24, 0] };
    for (const [y, h, tone, grow] of [
      [0.095, 0.11, CRUST, 0],
      [0.18, 0.07, ['#F2849C', '#D25C78', 0.5], -0.01],
      [0.255, 0.08, ['#FFF1D2', '#E8CF9F'], 0],
    ])
      kit.add(put2(slab(0.5 + grow, h, 0.36 + grow, 0.03, 0.02, 3, 2), [0, y, 0]), tone, at);
    for (const [x, z, r] of [
      [-0.15, 0.06, 20],
      [0.02, -0.07, -30],
      [0.16, 0.05, 50],
    ])
      kit.add(put2(slab(0.13, 0.055, 0.055, 0.02, 0.018, 2, 2), [x, 0.31, z], [0, r, 0]), RHUBARB, at);
  },
  berrytart(kit) {
    plateful(kit, 0.4);
    kit.add(
      turned(
        [
          [0, 0.05],
          [0.2, 0.05],
          [0.29, 0.2],
          [0.305, 0.215],
          [0.29, 0.235],
          [0.25, 0.225],
          [0.22, 0.16],
          [0, 0.16],
        ],
        34,
      ),
      CRUST,
    );
    for (let i = 0; i < 16; i += 1)
      kit.add(ball(0.036, 0.03, 0.036, 8), CRUST, {
        p: [Math.sin((i / 16) * TAU) * 0.288, 0.232, Math.cos((i / 16) * TAU) * 0.288],
      });
    for (let i = 0; i < 15; i += 1) {
      const [a, r] = [i * 2.4, 0.058 * Math.sqrt(i)];
      kit.add(ball(0.062, 0.062, 0.062, 10), i % 4 === 1 ? ['#8A5CC0', '#643E96', 0.9] : BLACK, {
        p: [Math.sin(a) * r, 0.265 - r * r * 0.6, Math.cos(a) * r],
      });
    }
    kit
      .add(ball(0.09, 0.055, 0.09, 14), ICING, { p: [0, 0.325, 0] })
      .add(ball(0.03, 0.04, 0.03, 10), ICING, { p: [0, 0.38, 0] });
  },
  nutring(kit) {
    plateful(kit, 0.46);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      kit.add(ball(0.15, 0.115, 0.086, 14), i % 2 ? CRUST : ['#E3A24F', '#BE7A33', 0.2], {
        p: [Math.sin(a) * 0.255, 0.145, Math.cos(a) * 0.255],
        r: [0, (a * 180) / Math.PI + 38, 0],
      });
      kit.add(ball(0.09, 0.03, 0.045, 10), ICING, {
        p: [Math.sin(a) * 0.25, 0.248, Math.cos(a) * 0.25],
        r: [0, (a * 180) / Math.PI + 38, 0],
      });
      if (i % 2)
        kit.add(ball(0.034, 0.03, 0.03, 8), HAZEL, {
          p: [Math.sin(a + 0.24) * 0.262, 0.262, Math.cos(a + 0.24) * 0.262],
        });
    }
  },
  doughnut(kit) {
    plateful(kit, 0.4);
    kit.add(ball(0.285, 0.17, 0.285, 32), ['#E2A04C', '#BB7430', 0.3], { p: [0, 0.2, 0] });
    kit.add(ring(0.276, 0.024, 36, 8), ['#F8DDA4', '#DDB56F'], { p: [0, 0.2, 0], r: [90, 0, 0] });
    kit.add(put2(ball(0.225, 0.075, 0.225, 24), [0, 0.305, 0]), ICING);
    for (const [a, l] of [
      [0.3, 0.05],
      [1.6, 0.03],
      [2.7, 0.055],
      [4.1, 0.035],
      [5.2, 0.05],
    ])
      kit.add(ball(0.05, 0.03 + l * 0.4, 0.05, 10), ICING, {
        p: [Math.sin(a) * 0.212, 0.297 - l * 0.4, Math.cos(a) * 0.212],
      });
    kit.add(ball(0.052, 0.036, 0.052, 12), HIP, { p: [0.02, 0.386, 0.03] });
    kit.add(
      sweep(
        [
          [0.05, 0.375, 0.07],
          [0.12, 0.345, 0.17],
          [0.15, 0.27, 0.245],
        ],
        [0.03, 0.026, 0.034],
        { rows: 10, seg: 8 },
      ),
      HIP,
    );
  },
  // Presents that are bought in no shop
  bottle: () => {
    const g = bottle();
    g.position.set(0, 0.16, 0);
    g.scale.setScalar(1.15);
    return g;
  },
  boot: () => lying('stiefel', { y: 0.16, s: 0.72, r: [0, 0, 0] }),
  box: () => lying('kiste', { y: 0.31, s: 0.82, r: [0, 0.2, 0] }),
  umbrella: () => lying('schirm', { y: 0.5, s: 0.7, r: [2.45, 0, 0.2] }),
  coconut: () => lying('nuss', { y: 0.26, s: 1, r: [-0.2, 0.3, 0.12] }),
};
/** The same shape at another place, before a kit takes it. */
function put2(geometry, p, r = [0, 0, 0]) {
  return geometry.applyMatrix4(matrix({ p, r }));
}
function lying(id, { y, s, r }) {
  const g = thing(id);
  g.position.set(0, y, 0);
  g.scale.setScalar(s);
  g.rotation.set(...r);
  return g;
}
/** What comes out of the garden stands in a jar. What goes into it comes in a bag, or with its root in a piece of sacking. */
for (const plant of FLOWERS)
  for (const colour of Object.keys(PETALS)) MAKE[`${plant}-${colour}`] = (kit) => jarred(kit, plant, colour);
Object.assign(MAKE, {
  tulipbulb: (kit) => bag(kit, 'tulip'),
  sunflowerseed: (kit) => bag(kit, 'sunflower'),
  dahliatuber: (kit) => bag(kit, 'dahlia'),
  helleboreseed: (kit) => bag(kit, 'hellebore'),
  rhubarbroot: (kit) =>
    rooted(kit, () => {
      for (const [x, z, h, a] of [
        [-0.05, 0, 0.2, -14],
        [0.05, 0.02, 0.26, 10],
        [0, -0.05, 0.17, 0],
      ]) {
        const top = [x - Math.sin((a * Math.PI) / 180) * -h, 0.34 + h, z];
        kit.add(limb([x * 0.6, 0.28, z], top, 0.034, 0.024, 9), RHUBARB);
        leaf(kit, 0.2, 0.22, { p: [top[0], top[1] - 0.02, top[2]], r: [10, a * 1.4, -a * 1.6] });
      }
    }),
  brambleroot: (kit) =>
    rooted(kit, () => {
      kit.add(
        sweep(
          [
            [0, 0.28, 0],
            [0.03, 0.5, 0.02],
            [0.18, 0.68, 0.03],
          ],
          [0.022, 0.018, 0.01],
          { rows: 10, seg: 7 },
        ),
        ['#B5607A', '#8E4159'],
      );
      for (const [y, turn, tip] of [
        [0.42, -40, 54],
        [0.52, 40, -50],
        [0.62, -20, 30],
      ])
        leaf(kit, 0.17, 0.18, { p: [0.02 + (y - 0.42) * 0.5, y, 0.02], r: [6, turn, tip] });
      cluster(kit, BLACK, 0.045, [0.2, 0.68, 0.05]);
    }),
  hazelrod: (kit) =>
    rooted(kit, () => {
      kit.add(
        sweep(
          [
            [0, 0.28, 0],
            [-0.02, 0.56, 0],
            [0.03, 0.86, 0.01],
          ],
          [0.028, 0.022, 0.014],
          { rows: 9, seg: 8 },
        ),
        TIMBER,
      );
      for (const [y, turn, tip] of [
        [0.5, 30, -58],
        [0.66, -30, 56],
        [0.86, 10, -14],
      ])
        leaf(kit, 0.2, 0.2, { p: [0, y, 0.01], r: [6, turn, tip] }, ['#A9CF62', '#7FA645'], ['#CDE59A', '#A2C268']);
      kit
        .add(ball(0.066, 0.074, 0.066, 11), HAZEL, { p: [0.09, 0.46, 0.09] })
        .add(ball(0.072, 0.036, 0.072, 9), ['#A9CF62', '#7FA645'], { p: [0.09, 0.505, 0.09] });
    }),
  rosestock: (kit) =>
    rooted(kit, () => {
      for (const [x, h] of [
        [-0.05, 0.32],
        [0.05, 0.46],
      ]) {
        kit.add(
          sweep(
            [
              [x * 0.6, 0.28, 0],
              [x * 1.6, 0.28 + h * 0.6, 0.01],
              [x * 3.2, 0.28 + h, 0.02],
            ],
            [0.024, 0.018, 0.01],
            { rows: 9, seg: 7 },
          ),
          ['#9A7258', '#74523E'],
        );
        kit
          .add(ball(0.052, 0.068, 0.052, 11), HIP, { p: [x * 3.3, 0.26 + h, 0.02] })
          .add(ball(0.018, 0.02, 0.018, 6), DARK, { p: [x * 3.3, 0.19 + h, 0.02] });
        leaf(kit, 0.1, 0.14, { p: [x * 1.5, 0.28 + h * 0.5, 0.02], r: [4, 0, x > 0 ? 58 : -58] });
      }
    }),
});
Object.assign(MAKE, FOOD);
/** What is left of a feast, small enough to be carried home. */
Object.assign(MAKE, {
  maypole: (kit) => placed(kit, () => SMALL.maypole(kit), { s: 0.74 }),
  lampion: (kit) => placed(kit, () => SMALL.lampion(kit), { p: [-0.12, 0, 0], s: 0.8 }),
  startree: (kit) => placed(kit, () => SMALL.startree(kit), { p: [0, 0.06, 0], s: 0.72 }),
  // Leaning on its own reel, with the tail around it.
  kite(kit) {
    const [tone, other] = [petal('red'), petal('yellow')];
    placed(kit, () => kite(kit, tone), { p: [0, 0.68, -0.05], tip: -14, s: 0.92 });
    placed(kit, () => streamer(kit, [other, CREAM, tone], { long: 1.1 }), {
      p: [0.02, 0.03, 0.12],
      tip: -88,
      turn: 0.75,
      s: 0.72,
    });
    placed(kit, () => reel(kit, { stake: false }), { p: [-0.32, -0.16, 0.26], s: 0.9 });
  },
});

export const KINDS = Object.keys(MAKE);
/** Adds a good to a kit that holds more than this one thing. */
export const lay = (kit, id) => MAKE[id](kit);

/** One of a kind, as something that can stand in the scene. n: which of the looks. */
export function good(id, n = 0) {
  const kit = new Kit();
  const made = MAKE[id](kit, n);
  const group = new THREE.Group();
  group.add(made?.isObject3D ? made : kit.mesh());
  return group;
}

/** What stands where something can be gathered, one geometry for each look. */
export const SOURCES = {
  driftwood: { looks: 3, make: (kit, n) => branch(kit, n), reach: 1.15 },
  stones: { looks: 3, make: (kit, n) => pebbles(kit, n), reach: 1.05 },
  reeds: { looks: 3, make: (kit, n) => rushes(kit, n), reach: 1.7, sways: true },
  bottles: {
    looks: 1,
    reach: 1.15,
    make(kit) {
      const glass = ['#7FD8B4', '#4FB08C', 0.9];
      const from = kit.parts.length;
      kit.add(
        turned(
          [
            [0, 0],
            [0.13, 0],
            [0.145, 0.03],
            [0.145, 0.34],
            [0.11, 0.44],
            [0.05, 0.5],
            [0.046, 0.62],
            [0.062, 0.63],
            [0.062, 0.67],
            [0.03, 0.67],
            [0, 0.66],
          ],
          28,
        ),
        glass,
      );
      kit.add(
        turned(
          [
            [0.147, 0.12],
            [0.148, 0.27],
          ],
          24,
        ),
        CREAM,
      );
      kit.add(limb([-0.09, 0.16, 0.11], [-0.07, 0.4, 0.1], 0.012, 0.01, 6), ['#FFFFFF', '#E8FFF6']);
      for (const part of kit.parts.slice(from)) part.applyMatrix4(matrix({ p: [0, 0.05, 0], r: [0, 0, 62] }));
      kit.add(ball(0.13, 0.05, 0.1, 12), ['#F0DAA6', '#D2B47D'], { p: [-0.42, 0.02, 0.05] });
    },
  },
  // stay: the bush that is left when somebody has picked what hangs on it.
  rhubarb: {
    looks: 2,
    reach: 1.5,
    sways: true,
    stay: (kit) => kit.add(ball(0.34, 0.07, 0.3, 14), ['#C99A6A', '#A57A50'], { p: [0, 0, 0] }),
    make(kit, n) {
      const many = 7 + n;
      for (let i = 0; i < many; i += 1) {
        const a = (i / many) * TAU + n;
        const lean = 0.2 + (i % 3) * 0.07;
        const h = 0.42 + (i % 2) * 0.12;
        const top = [Math.sin(a) * lean * 1.3, h, Math.cos(a) * lean * 1.3];
        kit.add(
          sweep(
            [
              [Math.sin(a) * 0.05, 0, Math.cos(a) * 0.05],
              [Math.sin(a) * lean * 0.7, h * 0.6, Math.cos(a) * lean * 0.7],
              top,
            ],
            [0.05, 0.042, 0.03],
            { rows: 7, seg: 9 },
          ),
          RHUBARB,
        );
        leaf(
          kit,
          0.52,
          0.6,
          { p: [top[0], top[1] - 0.03, top[2]], r: [52 - (i % 3) * 9, (a * 180) / Math.PI, 0] },
          i % 2 ? LEAF : ['#6CC986', '#469E6E', 0.2],
        );
      }
    },
  },
  berries: {
    looks: 2,
    reach: 1.6,
    stay: (kit) => bushy(kit, ['#4FAE6E', '#358A5D', 0.1], LUMPS),
    make: (kit, n) =>
      onBush(15, 91 + n * 7).forEach(([x, y, z], i) =>
        cluster(kit, i % 4 === 3 ? ['#C8476B', '#9C2F50', 0.9] : BLACK, 0.052, [x, y, z]),
      ),
  },
  nuts: {
    looks: 2,
    reach: 1.6,
    stay(kit, green = false) {
      for (const [x, z, h] of [
        [-0.12, 0, 0.9],
        [0.1, 0.06, 1.05],
        [0.02, -0.12, 0.8],
      ])
        kit.add(
          sweep(
            [
              [x, 0, z],
              [x * 1.8, h * 0.5, z * 1.8],
              [x * 3.4, h, z * 3],
            ],
            [0.04, 0.032, 0.02],
            { rows: 9, seg: 8 },
          ),
          TIMBER,
        );
      bushy(kit, green === true ? ['#7CC268', '#559A55', 0.1] : ['#D7A63E', '#AE7F2A', 0.1], [
        [0, 0.98, 0, 0.42],
        [0.34, 0.86, 0.1, 0.32],
        [-0.36, 0.84, 0.02, 0.34],
        [0.04, 0.8, 0.32, 0.28],
      ]);
    },
    make(kit, n) {
      const lot = roll(17 + n * 5);
      for (let i = 0; i < 9; i += 1) {
        const [a, r] = [lot() * TAU, 0.32 + lot() * 0.42];
        kit
          .add(ball(0.085, 0.09, 0.085, 11), HAZEL, { p: [Math.sin(a) * r, 0.07, Math.cos(a) * r] })
          .add(ball(0.068, 0.03, 0.068, 8), ['#E3C08B', '#BE9560'], { p: [Math.sin(a) * r, 0.02, Math.cos(a) * r] });
      }
      for (const [x, y, z] of onBush(6, 33 + n, [0.7, 1.05]))
        kit
          .add(ball(0.08, 0.09, 0.08, 10), HAZEL, { p: [x * 0.86, y, z * 0.86] })
          .add(ball(0.09, 0.045, 0.09, 8), ['#A9CF62', '#7FA645'], { p: [x * 0.86, y + 0.055, z * 0.86] });
    },
  },
  rosehips: {
    looks: 2,
    reach: 1.6,
    stay(kit, green = false) {
      const lot = roll(29);
      for (let i = 0; i < 13; i += 1) {
        const a = (i / 13) * TAU;
        const [r, h] = [0.42 + lot() * 0.3, 0.55 + lot() * 0.45];
        if (green === true)
          kit
            .add(ball(0.13, 0.1, 0.13, 8), i % 2 ? LEAF : ['#6CC986', '#469E6E', 0.2], {
              p: [Math.sin(a) * r * 0.86, h * 0.94, Math.cos(a) * r * 0.86],
            })
            .add(ball(0.11, 0.09, 0.11, 8), ['#4FAE6E', '#358A5D', 0.1], {
              p: [Math.sin(a + 0.2) * r * 0.5, h * 0.72, Math.cos(a + 0.2) * r * 0.5],
            });
        kit.add(
          sweep(
            [
              [Math.sin(a) * 0.06, 0, Math.cos(a) * 0.06],
              [Math.sin(a) * r * 0.5, h * 0.8, Math.cos(a) * r * 0.5],
              [Math.sin(a) * r, h, Math.cos(a) * r],
              [Math.sin(a) * r * 1.35, h * 0.72, Math.cos(a) * r * 1.35],
            ],
            [0.03, 0.024, 0.017, 0.008],
            { rows: 12, seg: 6 },
          ),
          ['#9A7258', '#74523E'],
        );
      }
    },
    make(kit, n) {
      const lot = roll(29);
      for (let i = 0; i < 13; i += 1) {
        const a = (i / 13) * TAU;
        const [r, h] = [0.42 + lot() * 0.3, 0.55 + lot() * 0.45];
        for (const [k, y] of [
          [1, h],
          [1.32, h * 0.76],
        ])
          if ((i + n) % 3 || k > 1)
            kit
              .add(ball(0.06, 0.08, 0.06, 11), HIP, { p: [Math.sin(a) * r * k, y - 0.06, Math.cos(a) * r * k] })
              .add(ball(0.02, 0.022, 0.02, 6), DARK, { p: [Math.sin(a) * r * k, y - 0.14, Math.cos(a) * r * k] });
      }
    },
  },
  icicles: {
    looks: 1,
    reach: 1.4,
    make(kit) {
      for (const [x, h, z] of [
        [0, 0.95, 0],
        [-0.22, 0.62, 0.06],
        [0.24, 0.7, -0.05],
        [0.08, 0.46, 0.18],
      ])
        kit.add(
          sweep(
            [
              [x, -0.1, z],
              [x * 0.9, h * 0.5, z],
              [x * 0.84, h, z],
            ],
            [0.12, 0.07, 0.008],
            { rows: 14, seg: 9 },
          ),
          ICE,
        );
      kit.add(ball(0.42, 0.09, 0.34, 18), ['#FFFFFF', '#D3E9F6'], { p: [0, 0, 0.02] });
    },
  },
};
