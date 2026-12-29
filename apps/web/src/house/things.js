/*
 * What can stand in a room. Every thing covers whole tiles, looks to the front (+z) and comes in a few
 * colours. Metres; its own middle lies on the floor at the origin.
 */
import * as THREE from 'three';
import { ball, grid, Kit, limb, put, ring, slab, sweep, turned } from '../kit.js';
import { around, CORNERS, keyOf, OPEN, SHUT, TILES, WAY } from './plan.js';
import { R, spot, stairCorner, stairUp, T } from './shape.js';

export const TILE = (R - T) / TILES;
const TAU = Math.PI * 2;

export const TONES = {
  beere: ['Beere', ['#E0527B', '#B93A62']],
  petrol: ['Petrol', ['#27BFB0', '#178F86']],
  tinte: ['Tinte', ['#4F5FCC', '#3A4390']],
  sonne: ['Sonne', ['#FFD24A', '#E0A52A']],
  blatt: ['Blatt', ['#5DBB78', '#3D9467']],
  lavendel: ['Lavendel', ['#A9B3F4', '#7F8BDC']],
  holz: ['Holz', ['#C98A52', '#A0653A']],
  creme: ['Creme', ['#FFF8EC', '#DDD3E2']],
};
const WOOD = ['#C98A52', '#A0653A'];
const PALE = ['#E8B877', '#C48F56'];
const DARK = ['#A56B42', '#7F4E2E'];
const CREAM = ['#FFF8EC', '#DDD3E2'];
const BERRY = TONES.beere[1];
const TEAL = TONES.petrol[1];
const SUN = TONES.sonne[1];
const LEAF = TONES.blatt[1];
const INK = TONES.tinte[1];
const IRON = ['#5B6190', '#424873'];
const GOLD = ['#FFD24A', '#E0A52A', 0.8];
const LIGHT = ['#FFE9A0', '#FFD968', 0, -1];

const LINING = ['#F0A9BE', '#D27F9A'];
const board = (w, h, d, edge = 0.02) => slab(w, h, d, edge * 1.6, edge, 2, 2);
const soft = (w, h, d, r = 0.09) => slab(w, h, d, r, Math.min(r, d / 2 - 0.004) * 0.85, 5, 4);

/* ------------------------------------------------------------------ what moves by itself, drawn around its hinge */

/** The lid of a chest. It is hinged at the back and lies over everything in an arc. */
function lidOf(kit, tone) {
  const arc = (wide, high, deep, x = 0, inner = false) =>
    grid(
      (u, v) => {
        const a = v * Math.PI;
        return new THREE.Vector3(x + (u - 0.5) * wide, Math.sin(a) * high, 0.26 - Math.cos(a) * deep);
      },
      4,
      14,
      { exact: true, inside: !inner },
    );
  kit.add(arc(1.02, 0.2, 0.26), tone).add(arc(0.98, 0.18, 0.24, 0, true), LINING);
  for (const s of [-1, 1])
    for (const [x, turned] of [
      [0.51, s > 0],
      [0.49, s < 0],
    ])
      kit.add(
        grid(
          (u, v) => new THREE.Vector3(s * x, Math.sin(u * Math.PI) * 0.2 * v, 0.26 - Math.cos(u * Math.PI) * 0.26 * v),
          14,
          2,
          { exact: true, inside: turned },
        ),
        DARK,
      );
  for (const z of [0.012, 0.508]) kit.add(board(1.03, 0.026, 0.026, 0.008), DARK, { p: [0, 0.008, z] });
  for (const x of [-0.5, 0.5]) kit.add(board(0.026, 0.026, 0.5, 0.008), DARK, { p: [x, 0.008, 0.26] });
  for (const x of [-0.34, 0.34]) kit.add(arc(0.09, 0.212, 0.272, x), GOLD);
  kit.add(board(0.1, 0.09, 0.03, 0.012), GOLD, { p: [0, -0.01, 0.53] });
}
/** One of the two doors of a wardrobe. way: 1 for the left one, which reaches to the right. */
function leafOf(kit, tone, way) {
  const [x, deep] = [way * 0.247, [tone[1], tone[1]]];
  kit
    .add(board(0.485, 1.68, 0.03, 0.012), tone, { p: [x, 0, 0.004] })
    .add(board(0.42, 1.56, 0.012, 0.004), deep, { p: [x, 0, -0.012] });
  kit
    .add(board(0.4, 0.98, 0.022, 0.01), CREAM, { p: [x, 0.33, 0.018] })
    .add(board(0.32, 0.9, 0.022, 0.009), tone, { p: [x, 0.33, 0.026] });
  kit
    .add(board(0.4, 0.42, 0.022, 0.01), CREAM, { p: [x, -0.61, 0.018] })
    .add(board(0.32, 0.34, 0.022, 0.009), tone, { p: [x, -0.61, 0.026] });
  kit.add(ball(0.035, 0.035, 0.03, 10), GOLD, { p: [way * 0.44, -0.13, 0.045] });
}
/** Clothes on a rail, one beside the other, and shoes under them. */
function wardrobe(kit) {
  kit.add(limb([-0.49, 1.74, 0], [0.49, 1.74, 0], 0.016, 0.016, 8), GOLD);
  const dyes = [BERRY, CREAM, TEAL, SUN, TONES.lavendel[1], LEAF, INK, BERRY];
  for (let n = 0; n < 8; n += 1) {
    const x = -0.385 + n * 0.11;
    const long = [0.78, 0.6, 0.94, 0.7][n % 4];
    kit.add(put(slab(0.36, long, 0.075, 0.09, 0.03, 4, 3), { r: [0, 90, 0] }), dyes[n], {
      p: [x, 1.63 - long / 2, 0],
      r: [0, 4 * (n % 3) - 4, 0],
    });
    kit.add(limb([x, 1.63, 0], [x, 1.74, 0], 0.008, 0.008, 5), IRON);
  }
  for (const [x, t] of [
    [-0.3, DARK],
    [0.02, TEAL],
    [0.32, BERRY],
  ])
    for (const s of [-0.055, 0.055]) kit.add(ball(0.045, 0.05, 0.095, 10), t, { p: [x + s, 0.185, 0.04] });
}
/** at: where it swims, on the line of the water. */
function duck(kit, [x, y, z] = [0, 0, 0]) {
  kit
    .add(ball(0.09, 0.065, 0.075, 12), SUN, { p: [x, y + 0.055, z] })
    .add(ball(0.055, 0.055, 0.055, 12), SUN, { p: [x + 0.045, y + 0.145, z + 0.02] });
  kit.add(ball(0.03, 0.014, 0.022, 8), ['#FF8A3A', '#E06A20'], { p: [x + 0.1, y + 0.14, z + 0.04] });
  for (const s of [-1, 1])
    kit.add(ball(0.009, 0.009, 0.009, 6), INK, { p: [x + 0.079, y + 0.165, z + 0.026 + s * 0.034] });
}
/** The world as one knows it here: mostly water. */
function earth(kit, [px, py, pz] = [0, 0, 0]) {
  kit.add(ball(0.255, 0.255, 0.255, 26), ['#7CC8EE', '#58A6D6', 0.6], { p: [px, py, pz] });
  for (const [x, y, z, s] of LANDS) {
    const turn = (Math.atan2(x, z) * 180) / Math.PI;
    kit.add(put(ball(s, s * 0.78, 0.022, 10), { r: [(-Math.asin(y / 0.26) * 180) / Math.PI, 0, 0] }), LEAF, {
      p: [px + x, py + y, pz + z],
      r: [0, turn, 0],
    });
  }
}
const LANDS = [
  [0.1, 0.1, 0.205, 0.1],
  [-0.13, 0.0, 0.2, 0.085],
  [0.02, -0.14, 0.2, 0.075],
  [-0.21, 0.09, 0.09, 0.08],
  [0.21, -0.03, 0.11, 0.07],
  [0.0, 0.2, -0.13, 0.11],
  [-0.1, -0.05, -0.225, 0.1],
  [0.17, 0.05, -0.17, 0.08],
];
function pendulum(kit, [x, y, z] = [0, 0, 0]) {
  kit.add(limb([x, y, z], [x, y - 0.44, z], 0.01, 0.01, 6), GOLD).add(
    put(
      turned(
        [
          [0, 0],
          [0.065, 0],
          [0.065, 0.015],
          [0, 0.015],
        ],
        18,
      ),
      { r: [90, 0, 0] },
    ),
    GOLD,
    { p: [x, y - 0.48, z - 0.003] },
  );
}
function blossom(kit, [x, y, z], turn) {
  for (let n = 0; n < 5; n += 1) {
    const a = turn + (n / 5) * TAU;
    kit.add(ball(0.034, 0.014, 0.034, 8), ['#FFFFFF', '#E3DDF2'], {
      p: [x + Math.sin(a) * 0.036, y, z + Math.cos(a) * 0.036],
    });
  }
  kit.add(ball(0.02, 0.018, 0.02, 8), GOLD, { p: [x, y + 0.012, z] });
}

/** What can be kept in a wardrobe: two shelves and the floor, and a chest: two rows. */
const RACKS = [
  [-0.33, 1.32],
  [0, 1.32],
  [0.33, 1.32],
  [-0.33, 0.74],
  [0, 0.74],
  [0.33, 0.74],
  [-0.2, 0.16],
  [0.2, 0.16],
].map(([x, y]) => [x, y, 0.01]);
const INSIDE = [-0.1, 0.1].flatMap((z) => [-0.345, -0.115, 0.115, 0.345].map((x) => [x, 0.13, z]));

/**
 * make(kit, tone, state) draws a piece of furniture. state is false for how one usually sees it, true without what moves
 * by itself or can be taken from it, and a word of its own for a lamp that is off or a plant in bloom.
 * parts: what moves by itself, each drawn around its hinge at. spots and room: where goods stand in it or on it, and how
 * big they may be.
 */
export const THINGS = {
  bett: {
    name: 'Bett',
    w: 2,
    d: 4,
    tone: 'petrol',
    make(kit, tone) {
      for (const [z, h] of [
        [-1.05, 1.08],
        [1.05, 0.62],
      ]) {
        kit.add(board(1.06, h, 0.1, 0.035), WOOD, { p: [0, h / 2 + 0.03, z] });
        for (const x of [-0.5, 0.5])
          kit
            .add(
              turned(
                [
                  [0, 0],
                  [0.055, 0],
                  [0.055, h + 0.06],
                  [0, h + 0.06],
                ],
                10,
              ),
              DARK,
              { p: [x, 0, z] },
            )
            .add(ball(0.075, 0.075, 0.075, 10), DARK, { p: [x, h + 0.1, z] });
      }
      kit.add(board(1.0, 0.2, 2.04), DARK, { p: [0, 0.27, 0] });
      kit.add(put(soft(0.98, 2.0, 0.24, 0.1), { r: [-90, 0, 0] }), CREAM, { p: [0, 0.46, 0] });
      kit.add(put(soft(0.78, 0.44, 0.2, 0.09), { r: [-78, 0, 0] }), CREAM, { p: [0, 0.66, -0.72] });
      kit.add(put(soft(1.06, 1.38, 0.2, 0.1), { r: [-90, 0, 0] }), tone, { p: [0, 0.55, 0.32] });
      kit.add(put(soft(1.07, 0.26, 0.21, 0.09), { r: [-90, 0, 0] }), CREAM, { p: [0, 0.565, -0.36] });
      for (const [x, z] of [
        [-0.3, 0.1],
        [0.25, 0.0],
        [0, 0.42],
        [-0.32, 0.72],
        [0.3, 0.68],
      ])
        kit.add(
          turned(
            [
              [0, 0],
              [0.065, 0],
              [0.065, 0.012],
              [0, 0.012],
            ],
            12,
          ),
          CREAM,
          { p: [x, 0.648, z] },
        );
    },
  },
  tisch: {
    name: 'Tisch',
    w: 2,
    d: 2,
    tone: 'beere',
    spots: [[0, 0.737, 0]],
    room: [0.54, 0.56, 0.54],
    make(kit, tone, bare = false) {
      kit.add(
        turned(
          [
            [0, 0],
            [0.26, 0],
            [0.26, 0.05],
            [0.08, 0.12],
            [0.07, 0.66],
            [0, 0.66],
          ],
          20,
        ),
        WOOD,
      );
      kit.add(
        turned(
          [
            [0, 0.66],
            [0.52, 0.66],
            [0.54, 0.69],
            [0.54, 0.72],
            [0, 0.72],
          ],
          36,
        ),
        WOOD,
      );
      // The cloth hangs in soft folds.
      kit.add(
        grid(
          (u, v) => {
            const a = u * TAU;
            const fall = Math.max(0, v - 0.6) / 0.4;
            const r = v < 0.6 ? (v / 0.6) * 0.555 : 0.555 + fall * (0.035 + 0.03 * Math.sin(a * 9));
            return new THREE.Vector3(Math.sin(a) * r, 0.735 - fall * 0.2, Math.cos(a) * r);
          },
          72,
          14,
          { inside: true },
        ),
        tone,
      );
      if (bare) return;
      kit.add(
        turned(
          [
            [0, 0.735],
            [0.07, 0.735],
            [0.095, 0.82],
            [0.05, 0.93],
            [0.06, 0.97],
            [0, 0.97],
          ],
          16,
        ),
        CREAM,
      );
      for (const [x, z, h, t] of [
        [-0.05, 0.02, 1.2, SUN],
        [0.06, 0.03, 1.27, BERRY],
        [0.0, -0.05, 1.15, CREAM],
      ]) {
        kit
          .add(limb([x * 0.3, 0.95, z * 0.3], [x, h, z], 0.01, 0.01, 5), LEAF)
          .add(ball(0.055, 0.05, 0.055, 10), t, { p: [x, h, z] })
          .add(ball(0.022, 0.02, 0.022, 6), GOLD, { p: [x, h + 0.045, z + 0.015] });
      }
    },
  },
  stuhl: {
    name: 'Stuhl',
    w: 1,
    d: 1,
    tone: 'sonne',
    make(kit, tone) {
      for (const x of [-0.19, 0.19])
        kit
          .add(limb([x, 0, 0.18], [x, 0.42, 0.17], 0.028, 0.028, 8), WOOD)
          .add(limb([x, 0, -0.2], [x * 1.04, 1.0, -0.22], 0.028, 0.028, 8), WOOD);
      kit.add(board(0.46, 0.06, 0.45, 0.02), WOOD, { p: [0, 0.43, -0.01] });
      kit.add(put(soft(0.42, 0.4, 0.09, 0.07), { r: [-90, 0, 0] }), tone, { p: [0, 0.49, 0] });
      for (const y of [0.68, 0.9]) kit.add(board(0.42, 0.11, 0.04, 0.015), WOOD, { p: [0, y, -0.215] });
    },
  },
  sofa: {
    name: 'Sofa',
    w: 3,
    d: 2,
    tone: 'beere',
    make(kit, tone) {
      const deep = [tone[1], tone[1]];
      for (const x of [-0.66, 0.66])
        for (const z of [-0.3, 0.34]) kit.add(limb([x, 0, z], [x, 0.14, z], 0.035, 0.045, 8), DARK);
      kit.add(soft(1.52, 0.3, 0.86, 0.09), tone, { p: [0, 0.28, 0.02] });
      kit.add(put(soft(1.5, 0.66, 0.26, 0.13), { r: [-8, 0, 0] }), tone, { p: [0, 0.68, -0.32] });
      for (const x of [-0.69, 0.69]) kit.add(soft(0.24, 0.5, 0.9, 0.11), tone, { p: [x, 0.42, 0.02] });
      for (const x of [-0.29, 0.29])
        kit
          .add(put(soft(0.56, 0.62, 0.17, 0.08), { r: [-90, 0, 0] }), [tone[0], tone[1]], { p: [x, 0.5, 0.1] })
          .add(ball(0.022, 0.022, 0.012, 6), deep, { p: [x, 0.76, -0.165] });
      kit.add(put(soft(0.36, 0.34, 0.15, 0.09), { r: [-16, 16, 10] }), SUN, { p: [-0.42, 0.73, -0.03] });
    },
  },
  herd: {
    name: 'Herd',
    w: 2,
    d: 1,
    tone: 'petrol',
    chimney: true,
    /** bare: without the pot, because somebody is cooking in it. */
    make(kit, tone, bare = false) {
      kit.add(board(1.02, 0.78, 0.5, 0.03), tone, { p: [0, 0.48, 0] });
      for (const x of [-0.43, 0.43])
        for (const z of [-0.18, 0.18]) kit.add(limb([x, 0, z], [x, 0.12, z], 0.03, 0.04, 8), IRON);
      kit.add(board(1.1, 0.07, 0.56, 0.025), IRON, { p: [0, 0.9, 0] });
      kit
        .add(board(0.46, 0.38, 0.04, 0.02), IRON, { p: [-0.2, 0.46, 0.25] })
        .add(board(0.34, 0.22, 0.03, 0.02), ['#FF9E3D', '#FF9E3D', 0, 1], { p: [-0.2, 0.47, 0.268] });
      for (let n = -1; n <= 1; n += 1)
        kit.add(board(0.03, 0.24, 0.02, 0.006), IRON, { p: [-0.2 + n * 0.1, 0.47, 0.285] });
      kit
        .add(board(0.34, 0.24, 0.03, 0.015), CREAM, { p: [0.28, 0.56, 0.252] })
        .add(board(0.34, 0.12, 0.03, 0.015), CREAM, { p: [0.28, 0.32, 0.252] });
      for (const [x, y] of [
        [-0.2, 0.7],
        [0.28, 0.6],
        [0.28, 0.33],
      ])
        kit.add(limb([x - 0.08, y, 0.3], [x + 0.08, y, 0.3], 0.014, 0.014, 6), GOLD);
      // The soup, the kettle, and the pipe that becomes a chimney on the roof.
      if (!bare)
        kit
          .add(
            turned(
              [
                [0, 0.94],
                [0.16, 0.94],
                [0.17, 1.12],
                [0.19, 1.14],
                [0.15, 1.14],
                [0, 1.09],
              ],
              22,
            ),
            BERRY,
            { p: [-0.24, 0, 0.04] },
          )
          .add(
            turned(
              [
                [0, 1.105],
                [0.15, 1.105],
              ],
              18,
            ),
            ['#FFB45E', '#E8913C'],
            { p: [-0.24, 0, 0.04] },
          );
      if (!bare) kit.add(limb([-0.2, 1.1, 0.05], [-0.06, 1.32, 0.1], 0.014, 0.014, 6), WOOD);
      kit
        .add(ball(0.13, 0.12, 0.13, 14), SUN, { p: [0.22, 1.04, 0.08] })
        .add(
          sweep(
            [
              [0.14, 1.12, 0.08],
              [0.22, 1.24, 0.08],
              [0.3, 1.12, 0.08],
            ],
            0.014,
            { rows: 10, seg: 6 },
          ),
          IRON,
        )
        .add(limb([0.32, 1.04, 0.1], [0.42, 1.12, 0.13], 0.03, 0.018, 8), SUN);
      kit.add(
        turned(
          [
            [0, 0.92],
            [0.085, 0.92],
            [0.085, 2.42],
            [0, 2.42],
          ],
          14,
        ),
        IRON,
        { p: [0.4, 0, -0.16] },
      );
      for (const y of [1.3, 1.9])
        kit.add(
          turned(
            [
              [0.085, y],
              [0.105, y + 0.01],
              [0.105, y + 0.05],
              [0.085, y + 0.06],
            ],
            14,
          ),
          ['#7C83AE', '#5B6190'],
          { p: [0.4, 0, -0.16] },
        );
    },
  },
  regal: {
    name: 'Bücherregal',
    w: 2,
    d: 1,
    tone: 'holz',
    spots: [
      [-0.28, 0.53, 0.01],
      [0.29, 0.97, 0.01],
      [-0.27, 1.41, 0.01],
      [0.29, 0.11, 0.01],
    ],
    room: [0.33, 0.35, 0.34],
    /** state: '0101' if something stands in the second and in the fourth place. There the books move up. */
    make(kit, tone, state = false) {
      const row = (n, [y, from, to], [closer, up]) => (state && state[n] === '1' ? [y, closer, up] : [y, from, to]);
      kit.add(board(1.06, 1.9, 0.05, 0.012), [tone[1], tone[1]], { p: [0, 0.97, -0.21] });
      for (const x of [-0.52, 0.52]) kit.add(board(0.06, 1.92, 0.42, 0.015), tone, { p: [x, 0.96, -0.02] });
      for (const y of [0.08, 0.5, 0.94, 1.38, 1.9]) kit.add(board(1.1, 0.055, 0.44, 0.015), tone, { p: [0, y, -0.02] });
      const covers = [BERRY, TEAL, SUN, TONES.lavendel[1], LEAF, INK, CREAM];
      const rows = [
        row(3, [0.11, -0.46, 0.46], [-0.46, 0.05]),
        row(0, [0.53, -0.46, 0.12], [-0.08, 0.12]),
        row(1, [0.97, -0.1, 0.46], [-0.1, 0.05]),
        row(2, [1.41, -0.46, 0.2], [-0.05, 0.18]),
      ];
      for (const [k, [y, from, to]] of rows.entries())
        for (let [x, n] = [from, k * 12]; x < to; n += 1) {
          const w = 0.055 + ((n * 7) % 5) * 0.012;
          const h = 0.25 + ((n * 11) % 6) * 0.018;
          kit.add(board(w, h, 0.26, 0.01), covers[(n * 3) % covers.length], {
            p: [x + w / 2, y + h / 2, 0.02],
            r: [0, 0, x + w + 0.06 > to ? 9 : 0],
          });
          x += w + 0.006;
        }
      kit
        .add(
          turned(
            [
              [0, 0],
              [0.08, 0],
              [0.11, 0.1],
              [0.06, 0.2],
              [0.07, 0.23],
              [0, 0.23],
            ],
            16,
          ),
          TEAL,
          { p: [0.3, 0.53, 0] },
        )
        .add(ball(0.12, 0.12, 0.12, 14), ['#D9F1FA', '#B8DCEC'], { p: [-0.3, 1.1, 0] })
        .add(ball(0.05, 0.03, 0.02, 8), ['#FF9E3D', '#E07A2A'], { p: [-0.29, 1.1, 0.09] });
      kit.add(ball(0.13, 0.1, 0.13, 10), LEAF, { p: [0.32, 1.55, 0] }).add(
        turned(
          [
            [0, 0],
            [0.07, 0],
            [0.09, 0.12],
            [0, 0.12],
          ],
          12,
        ),
        SUN,
        { p: [0.32, 1.41, 0] },
      );
    },
  },
  schrank: {
    name: 'Schrank',
    w: 2,
    d: 1,
    tone: 'lavendel',
    spots: RACKS,
    room: [0.3, 0.5, 0.36],
    parts: {
      left: { at: [-0.5, 1.03, 0.25], make: (kit, tone) => leafOf(kit, tone, 1) },
      right: { at: [0.5, 1.03, 0.25], make: (kit, tone) => leafOf(kit, tone, -1) },
    },
    /** state: true for an open one with shelves, 'dressed' for one full of clothes. */
    make(kit, tone, state = false) {
      const deep = [tone[1], tone[1]];
      if (state) {
        kit.add(board(1.06, 1.86, 0.04, 0.015), PALE, { p: [0, 1.02, -0.23] });
        for (const x of [-0.51, 0.51]) kit.add(board(0.04, 1.86, 0.5, 0.015), tone, { p: [x, 1.02, 0] });
        for (const y of [0.115, 1.925]) kit.add(board(1.06, 0.05, 0.5, 0.015), tone, { p: [0, y, 0] });
        for (const x of [-0.44, 0.44])
          kit
            .add(ball(0.07, 0.07, 0.07, 10), WOOD, { p: [x, 0.07, 0.14] })
            .add(ball(0.07, 0.07, 0.07, 10), WOOD, { p: [x, 0.07, -0.16] });
        kit.add(board(1.14, 0.1, 0.56, 0.035), CREAM, { p: [0, 1.98, 0] });
        if (state === 'dressed') wardrobe(kit);
        else for (const y of [0.715, 1.295]) kit.add(board(0.98, 0.04, 0.42, 0.012), PALE, { p: [0, y, -0.02] });
        return;
      }
      kit.add(board(1.06, 1.86, 0.5, 0.03), tone, { p: [0, 1.02, 0] });
      for (const x of [-0.44, 0.44])
        kit
          .add(ball(0.07, 0.07, 0.07, 10), WOOD, { p: [x, 0.07, 0.14] })
          .add(ball(0.07, 0.07, 0.07, 10), WOOD, { p: [x, 0.07, -0.16] });
      kit
        .add(board(1.14, 0.1, 0.56, 0.035), CREAM, { p: [0, 1.98, 0] })
        .add(board(0.02, 1.62, 0.02, 0.004), deep, { p: [0, 1.06, 0.252] });
      for (const s of [-1, 1]) {
        kit
          .add(board(0.4, 0.98, 0.03, 0.014), CREAM, { p: [s * 0.26, 1.36, 0.25] })
          .add(board(0.32, 0.9, 0.03, 0.012), tone, { p: [s * 0.26, 1.36, 0.258] });
        kit
          .add(board(0.4, 0.42, 0.03, 0.014), CREAM, { p: [s * 0.26, 0.42, 0.25] })
          .add(board(0.32, 0.34, 0.03, 0.012), tone, { p: [s * 0.26, 0.42, 0.258] });
        kit.add(ball(0.035, 0.035, 0.03, 10), GOLD, { p: [s * 0.06, 0.9, 0.28] });
      }
    },
  },
  truhe: {
    name: 'Truhe',
    w: 2,
    d: 1,
    tone: 'holz',
    spots: INSIDE,
    room: [0.21, 0.34, 0.19],
    parts: { lid: { at: [0, 0.45, -0.26], make: lidOf } },
    make(kit, tone, open = false) {
      if (open) {
        for (const z of [-0.225, 0.225]) kit.add(board(1.0, 0.42, 0.05, 0.02), tone, { p: [0, 0.24, z] });
        for (const x of [-0.475, 0.475]) kit.add(board(0.05, 0.42, 0.46, 0.02), tone, { p: [x, 0.24, 0] });
        kit.add(board(0.92, 0.03, 0.42, 0.01), PALE, { p: [0, 0.115, 0] });
        // Lined with cloth, so that one sees what lies in there.
        for (const z of [-1, 1]) kit.add(board(0.9, 0.26, 0.014, 0.004), LINING, { p: [0, 0.27, z * 0.196] });
        for (const x of [-1, 1]) kit.add(board(0.014, 0.26, 0.4, 0.004), LINING, { p: [x * 0.446, 0.27, 0] });
        for (const x of [-0.34, 0.34])
          for (const z of [-0.254, 0.254]) kit.add(board(0.09, 0.43, 0.022, 0.008), GOLD, { p: [x, 0.24, z] });
        kit
          .add(board(0.16, 0.18, 0.05, 0.02), GOLD, { p: [0, 0.35, 0.26] })
          .add(ball(0.025, 0.025, 0.012, 8), DARK, { p: [0, 0.35, 0.29] });
        return;
      }
      kit.add(board(1.0, 0.42, 0.5, 0.025), tone, { p: [0, 0.24, 0] });
      const lid = grid(
        (u, v) => {
          const a = v * Math.PI;
          return new THREE.Vector3((u - 0.5) * 1.02, 0.45 + Math.sin(a) * 0.2, -Math.cos(a) * 0.26);
        },
        4,
        14,
        { exact: true, inside: true },
      );
      kit.add(lid, tone);
      for (const x of [-0.5, 0.5])
        kit.add(
          put(
            turned(
              [
                [0, 0],
                [0.26, 0],
                [0.26, 0.03],
                [0, 0.03],
              ],
              24,
            ),
            { r: [0, 0, 90], s: [1, 1, 1] },
          ),
          DARK,
          { p: [x + 0.015, 0.45, 0], s: [1, 0.77, 1] },
        );
      for (const x of [-0.34, 0.34])
        kit.add(board(0.09, 0.45, 0.53, 0.012), GOLD, { p: [x, 0.24, 0] }).add(
          grid(
            (u, v) =>
              new THREE.Vector3(
                x + (u - 0.5) * 0.09,
                0.45 + Math.sin(v * Math.PI) * 0.212,
                -Math.cos(v * Math.PI) * 0.272,
              ),
            2,
            14,
            { exact: true, inside: true },
          ),
          GOLD,
        );
      kit
        .add(board(0.16, 0.18, 0.05, 0.02), GOLD, { p: [0, 0.4, 0.26] })
        .add(ball(0.025, 0.025, 0.012, 8), DARK, { p: [0, 0.4, 0.29] });
    },
  },
  wanne: {
    name: 'Badewanne',
    w: 3,
    d: 2,
    tone: 'creme',
    parts: { duck: { at: [0.2, 0.6, 0.06], make: (kit) => duck(kit) } },
    make(kit, tone, bare = false) {
      const bowl = (out, y0, y1, inside) =>
        grid(
          (u, v) => {
            const a = u * TAU;
            const k = 0.72 + 0.28 * Math.sin((v * Math.PI) / 2) ** 0.8;
            const e = 0.78;
            const [s, c] = [Math.sin(a), Math.cos(a)];
            return new THREE.Vector3(
              Math.sign(s) * Math.abs(s) ** e * (0.76 + out) * k,
              y0 + (y1 - y0) * v,
              Math.sign(c) * Math.abs(c) ** e * (0.42 + out) * k,
            );
          },
          48,
          12,
          { inside },
        );
      for (const x of [-0.48, 0.48])
        for (const z of [-0.22, 0.22]) kit.add(ball(0.075, 0.075, 0.075, 10), GOLD, { p: [x, 0.075, z] });
      kit.add(bowl(0, 0.12, 0.72, false), tone).add(bowl(-0.05, 0.2, 0.72, true), CREAM);
      kit.add(
        sweep(
          Array.from({ length: 36 }, (_, n) => {
            const a = (n / 36) * TAU;
            const [s, c] = [Math.sin(a), Math.cos(a)];
            return [Math.sign(s) * Math.abs(s) ** 0.78 * 0.745, 0.72, Math.sign(c) * Math.abs(c) ** 0.78 * 0.405];
          }),
          0.045,
          { rows: 72, seg: 8, closed: true, caps: false },
        ),
        CREAM,
      );
      kit.add(
        put(
          turned(
            [
              [0, 0],
              [1, 0],
            ],
            32,
          ),
          { s: [0.68, 1, 0.35] },
        ),
        ['#8FD9EE', '#66BBD8'],
        { p: [0, 0.6, 0] },
      );
      for (const [x, y, z, r] of [
        [-0.45, 0.64, 0.05, 0.14],
        [-0.3, 0.68, -0.1, 0.12],
        [-0.52, 0.72, -0.08, 0.1],
        [-0.25, 0.63, 0.14, 0.1],
        [-0.38, 0.78, 0.02, 0.09],
        [0.1, 0.62, -0.16, 0.08],
        [0.42, 0.62, 0.12, 0.09],
      ])
        kit.add(ball(r, r * 0.85, r, 12), ['#FFFFFF', '#D9E6F6'], { p: [x, y, z] });
      // The duck is not included. It simply came along.
      if (!bare) duck(kit, [0.2, 0.6, 0.06]);
      kit.add(
        sweep(
          [
            [0.62, 0.72, -0.12],
            [0.62, 0.98, -0.12],
            [0.5, 1.04, -0.12],
            [0.44, 0.96, -0.12],
          ],
          0.028,
          { rows: 18, seg: 8 },
        ),
        GOLD,
      );
      for (const z of [-0.26, 0.02]) kit.add(ball(0.045, 0.045, 0.045, 8), GOLD, { p: [0.64, 0.8, z] });
    },
  },
  klavier: {
    name: 'Klavier',
    w: 3,
    d: 1,
    tone: 'tinte',
    make(kit, tone) {
      kit
        .add(board(1.52, 1.12, 0.3, 0.03), tone, { p: [0, 0.6, -0.1] })
        .add(board(1.6, 0.07, 0.4, 0.025), tone, { p: [0, 1.19, -0.08] });
      for (const x of [-0.72, 0.72]) kit.add(board(0.1, 0.62, 0.5, 0.025), tone, { p: [x, 0.36, 0.02] });
      kit
        .add(board(1.5, 0.12, 0.3, 0.02), tone, { p: [0, 0.62, 0.14] })
        .add(board(1.34, 0.03, 0.2, 0.006), ['#FFFFFF', '#D9DDF0'], { p: [0, 0.69, 0.17] });
      for (let n = 0; n < 16; n += 1) {
        const x = -0.63 + n * 0.084;
        kit.add(board(0.006, 0.034, 0.2, 0.002), ['#B9BEDC', '#9297BE'], { p: [x + 0.042, 0.692, 0.17] });
        if (![2, 6].includes(n % 7))
          kit.add(board(0.036, 0.03, 0.12, 0.006), ['#2C3372', '#1E2452'], { p: [x + 0.042, 0.715, 0.13] });
      }
      kit.add(put(board(0.5, 0.3, 0.02, 0.008), { r: [-12, 0, 0] }), CREAM, { p: [0, 0.92, 0.085] });
      for (const [x, y] of [
        [-0.14, 0.9],
        [-0.04, 0.95],
        [0.06, 0.88],
        [0.15, 0.97],
      ])
        kit
          .add(ball(0.022, 0.017, 0.008, 8), INK, { p: [x, y, 0.105] })
          .add(board(0.008, 0.08, 0.008, 0.002), INK, { p: [x + 0.018, y + 0.04, 0.1] });
      kit
        .add(
          turned(
            [
              [0, 1.22],
              [0.05, 1.22],
              [0.05, 1.24],
              [0.02, 1.26],
              [0.02, 1.34],
              [0, 1.34],
            ],
            12,
          ),
          GOLD,
          { p: [-0.6, 0, -0.08] },
        )
        .add(limb([-0.6, 1.34, -0.08], [-0.6, 1.5, -0.08], 0.026, 0.026, 8), CREAM)
        .add(ball(0.022, 0.045, 0.022, 8), LIGHT, { p: [-0.6, 1.58, -0.08] });
    },
  },
  lampe: {
    name: 'Stehlampe',
    w: 1,
    d: 1,
    tone: 'sonne',
    light: [0, 1.5, 0],
    make(kit, tone, state = false) {
      const off = state === 'off';
      const bulb = off ? ['#D9D3DE', '#A9A3BC'] : LIGHT;
      // Without the bulb behind it the shade is as dull as any other cloth.
      const dull = tone
        .slice(0, 2)
        .map((hex) => `#${new THREE.Color(hex).lerp(new THREE.Color('#6B6488'), 0.42).getHexString()}`);
      kit.add(
        turned(
          [
            [0, 0],
            [0.2, 0],
            [0.2, 0.035],
            [0.035, 0.07],
            [0.028, 0.1],
            [0.028, 1.5],
            [0, 1.5],
          ],
          20,
        ),
        INK,
      );
      kit
        .add(
          turned(
            [
              [0.27, 1.36],
              [0.275, 1.38],
              [0.16, 1.72],
              [0.14, 1.72],
              [0, 1.72],
            ],
            28,
          ),
          off ? dull : [tone[0], tone[1], 0, -0.85],
        )
        .add(
          turned(
            [
              [0, 1.38],
              [0.26, 1.37],
            ],
            24,
          ),
          bulb,
        );
      kit.add(ball(0.09, 0.09, 0.09, 12), bulb, { p: [0, 1.4, 0] });
      // Something to pull at.
      kit
        .add(limb([0.17, 1.38, 0.06], [0.17, 1.17, 0.06], 0.006, 0.006, 5), CREAM)
        .add(ball(0.024, 0.024, 0.024, 8), GOLD, { p: [0.17, 1.155, 0.06] });
    },
  },
  pflanze: {
    name: 'Pflanze',
    w: 1,
    d: 1,
    tone: 'beere',
    /** state: 'bloom' after it has been watered. */
    make(kit, tone, state = false) {
      kit.add(
        turned(
          [
            [0, 0],
            [0.15, 0],
            [0.21, 0.3],
            [0.24, 0.3],
            [0.24, 0.38],
            [0.19, 0.38],
            [0, 0.34],
          ],
          22,
        ),
        tone,
      );
      for (let n = 0; n < 11; n += 1) {
        const a = n * 2.4;
        const out = 0.12 + (n % 4) * 0.065;
        const high = 1.28 - (n % 4) * 0.17 - (n % 3) * 0.05;
        const tip = [Math.sin(a) * out * 1.25, high, Math.cos(a) * out * 1.25];
        kit.add(
          sweep(
            [[0, 0.34, 0], [Math.sin(a) * out * 0.4, 0.34 + (high - 0.34) * 0.62, Math.cos(a) * out * 0.4], tip],
            0.014,
            { rows: 10, seg: 5 },
          ),
          LEAF,
        );
        kit.add(put(ball(0.075, 0.018, 0.15, 10), { r: [28, 0, 0] }), n % 3 ? LEAF : ['#7ACB86', '#4BAA6B'], {
          p: tip,
          r: [0, (a * 180) / Math.PI, 0],
        });
        if (state === 'bloom' && n % 2 === 0) blossom(kit, [tip[0] * 1.1, high + 0.05, tip[2] * 1.1], a);
      }
    },
  },
  globus: {
    name: 'Globus',
    w: 1,
    d: 1,
    tone: 'holz',
    parts: { ball: { at: [0, 0.94, 0], lean: -23.4, make: (kit) => earth(kit) } },
    make(kit, tone, bare = false) {
      kit.add(
        turned(
          [
            [0, 0],
            [0.18, 0],
            [0.18, 0.05],
            [0.05, 0.12],
            [0.04, 0.6],
            [0, 0.6],
          ],
          18,
        ),
        tone,
      );
      // The arc runs from pole to pole, and both lean as they should.
      kit.add(put(ring(0.29, 0.02, 32, 8, Math.PI), { r: [0, 0, 66.6] }), GOLD, { p: [0, 0.94, 0] });
      for (const s of [-1, 1])
        kit.add(ball(0.03, 0.03, 0.03, 8), GOLD, {
          p: [s * 0.29 * Math.sin(0.4084), 0.94 + s * 0.29 * Math.cos(0.4084), 0],
        });
      if (!bare) earth(kit, [0, 0.94, 0]);
    },
  },
  uhr: {
    name: 'Standuhr',
    w: 1,
    d: 1,
    tone: 'holz',
    parts: {
      hour: {
        at: [0, 1.7, 0.214],
        make: (kit) => kit.add(board(0.024, 0.115, 0.01, 0.004), INK, { p: [0, 0.045, 0] }),
      },
      minute: {
        at: [0, 1.7, 0.222],
        make: (kit) =>
          kit
            .add(board(0.016, 0.165, 0.008, 0.003), BERRY, { p: [0, 0.066, 0] })
            .add(ball(0.016, 0.016, 0.01, 8), GOLD, { p: [0, 0, 0.004] }),
      },
      bob: { at: [0, 1.3, 0.168], make: (kit) => pendulum(kit) },
    },
    make(kit, tone, bare = false) {
      const deep = [tone[1], tone[1]];
      kit
        .add(board(0.48, 0.42, 0.4, 0.025), tone, { p: [0, 0.23, 0] })
        .add(board(0.36, 1.02, 0.3, 0.02), tone, { p: [0, 0.94, 0] })
        .add(board(0.5, 0.52, 0.38, 0.025), tone, { p: [0, 1.68, 0] });
      kit
        .add(
          turned(
            [
              [0, 0],
              [0.26, 0],
              [0.2, 0.12],
              [0, 0.18],
            ],
            4,
          ),
          deep,
          { p: [0, 1.94, 0], r: [0, 45, 0] },
        )
        .add(ball(0.05, 0.05, 0.05, 10), GOLD, { p: [0, 2.16, 0] });
      kit
        .add(
          put(
            turned(
              [
                [0, 0],
                [0.19, 0],
                [0.19, 0.02],
                [0, 0.02],
              ],
              28,
            ),
            { r: [90, 0, 0] },
          ),
          CREAM,
          { p: [0, 1.7, 0.185] },
        )
        .add(ring(0.19, 0.018, 28, 8), GOLD, { p: [0, 1.7, 0.205] });
      // Twelve marks, and every third one is bigger, so that it can be read.
      for (let n = 0; n < 12; n += 1) {
        const a = (n / 12) * TAU;
        const r = n % 3 ? 0.009 : 0.015;
        kit.add(ball(r, r, 0.006, 8), n % 3 ? DARK : INK, { p: [Math.sin(a) * 0.15, 1.7 + Math.cos(a) * 0.15, 0.206] });
      }
      if (!bare)
        for (const [x, y, a, l] of [
          [0.03, 1.735, -40, 0.1],
          [-0.02, 1.76, 14, 0.14],
        ])
          kit.add(put(board(0.018, l, 0.012, 0.004), { r: [0, 0, a] }), INK, { p: [x, y, 0.215] });
      kit.add(board(0.22, 0.78, 0.02, 0.01), ['#CFEFFF', '#A9D5EE', 0, -0.6], { p: [0, 0.95, 0.15] });
      if (!bare) pendulum(kit, [0, 1.3, 0.168]);
    },
  },
  teppich: {
    name: 'Teppich',
    w: 4,
    d: 3,
    tone: 'lavendel',
    flat: true,
    make(kit, tone) {
      const [w, d] = [4 * TILE - 0.1, 3 * TILE - 0.1];
      kit.add(put(slab(w, d, 0.03, 0.12, 0.012, 4, 1), { r: [-90, 0, 0] }), tone, { p: [0, 0.015, 0] });
      kit
        .add(put(slab(w - 0.24, d - 0.24, 0.03, 0.08, 0.012, 4, 1), { r: [-90, 0, 0] }), CREAM, { p: [0, 0.019, 0] })
        .add(put(slab(w - 0.32, d - 0.32, 0.03, 0.06, 0.012, 4, 1), { r: [-90, 0, 0] }), tone, { p: [0, 0.023, 0] });
      for (const [x, z] of [
        [0, 0],
        [-0.62, 0],
        [0.62, 0],
        [-0.31, 0.32],
        [0.31, 0.32],
        [-0.31, -0.32],
        [0.31, -0.32],
      ])
        kit.add(
          turned(
            [
              [0, 0],
              [0.085, 0],
              [0.085, 0.006],
              [0, 0.006],
            ],
            16,
          ),
          CREAM,
          { p: [x, 0.036, z] },
        );
      for (let n = 0; n < 15; n += 1)
        for (const s of [-1, 1])
          kit.add(
            limb(
              [s * (w / 2 - 0.01), 0.012, -d / 2 + 0.09 + (n * (d - 0.18)) / 14],
              [s * (w / 2 + 0.06), 0.012, -d / 2 + 0.09 + (n * (d - 0.18)) / 14],
              0.012,
              0.012,
              5,
            ),
            CREAM,
          );
    },
  },
};

const made = new Map();
function build(key, draw) {
  if (!made.has(key)) {
    const kit = new Kit();
    draw(kit);
    made.set(key, kit.geometry());
  }
  return made.get(key);
}
const dyeOf = (what, tone) => (TONES[tone] ?? TONES[THINGS[what].tone])[1];
/** The shape of a thing in one colour, built once. state: see THINGS. */
export const shapeOf = (what, tone = THINGS[what].tone, state = false) =>
  build(`${what}|${tone}|${state}`, (kit) => THINGS[what].make(kit, dyeOf(what, tone), state));
/** The shape of a part that moves by itself, with its hinge at the origin. */
export const partOf = (what, name, tone = THINGS[what].tone) =>
  build(`${what}/${name}|${tone}`, (kit) => THINGS[what].parts[name].make(kit, dyeOf(what, tone)));

/* ------------------------------------------------------------------ where things may stand */

/** Width and depth in tiles as the thing stands. */
export const sizeOf = ({ what, turn = 0 }) =>
  turn % 2 ? [THINGS[what].d, THINGS[what].w] : [THINGS[what].w, THINGS[what].d];
/** The middle of a thing in the frame of the house. */
export function placeOf(thing) {
  const [x, z] = spot(thing.i, thing.k);
  const [w, d] = sizeOf(thing);
  return [x + (thing.x + w / 2 - TILES / 2) * TILE, z + (thing.z + d / 2 - TILES / 2) * TILE];
}

const tilesOf = (thing) => {
  const [w, d] = sizeOf(thing);
  const out = [];
  for (let b = 0; b < d; b += 1) for (let a = 0; a < w; a += 1) out.push([thing.x + a, thing.z + b]);
  return out;
};
const sameRoom = (a, b) => a.i === b.i && a.k === b.k && a.j === b.j;

/** The tiles a staircase takes: three by three in its corner, except the one towards the middle of the room. */
function stairTiles(plan, i, k, j) {
  const here =
    stairUp(plan, i, k, j) || (j > 0 && !plan.floorless(i, k, j) && plan.of(keyOf('y', i, k, j - 1)) === WAY);
  // A staircase may also begin here and pass through the hall above.
  let up = j;
  let through = here;
  while (!through && plan.floorless(i, k, up + 1)) through = stairUp(plan, i, k, (up += 1));
  if (!through) return [];
  const [cx, cz] = CORNERS[stairCorner(plan, i, k)];
  const out = [];
  for (let b = 0; b < 3; b += 1) for (let a = 0; a < 3; a += 1) out.push([cx ? 5 - a : a, cz ? 5 - b : b]);
  return out;
}

/** Why a thing cannot stand where it is: "outside", "taken", "stair", "way", or null if it can. */
export function trouble(plan, thing, others = plan.things) {
  const { i, k, j } = thing;
  if (!plan.isRoom(i, k, j) || plan.floorless(i, k, j)) return 'outside';
  const tiles = tilesOf(thing);
  if (tiles.some(([a, b]) => a < 0 || b < 0 || a >= TILES || b >= TILES)) return 'outside';
  const flat = THINGS[thing.what].flat;
  const taken = new Set();
  const at = (a, b) => b * TILES + a;
  for (const other of others) {
    if (other === thing || !sameRoom(other, thing) || Boolean(THINGS[other.what].flat) !== Boolean(flat)) continue;
    for (const [a, b] of tilesOf(other)) taken.add(at(a, b));
  }
  if (tiles.some(([a, b]) => taken.has(at(a, b)))) return 'taken';
  const stairs = stairTiles(plan, i, k, j);
  const solid = new Set(taken);
  for (const [a, b] of stairs) solid.add(at(a, b));
  if (stairs.some(([a, b]) => tiles.some(([c, d]) => a === c && b === d))) return 'stair';
  if (flat) return null;
  for (const [a, b] of tiles) solid.add(at(a, b));
  // Everybody must still get from every door to every other one, and to the stairs.
  const gates = [];
  around(i, k, j).forEach(([key, to], n) => {
    const state = plan.of(key);
    if (state === SHUT || (plan.isRoom(...to) && plan.floorless(...to))) return;
    const line = state === OPEN ? [0, 1, 2, 3, 4, 5] : [2, 3];
    gates.push(
      line.map(
        (t) =>
          [
            [t, 5],
            [0, t],
            [5, t],
            [t, 0],
          ][n],
      ),
    );
  });
  if (stairs.length) {
    const inner = stairs[stairs.length - 1];
    const [dx, dz] = [inner[0] > 2 ? -1 : 1, inner[1] > 2 ? -1 : 1];
    gates.push([
      [inner[0], inner[1] + dz],
      [inner[0] + dx, inner[1]],
      [inner[0] - dx, inner[1] + dz],
      [inner[0] + dx, inner[1] - dz],
    ]);
  }
  const free = gates.map((gate) =>
    gate.filter(([a, b]) => a >= 0 && b >= 0 && a < TILES && b < TILES && !solid.has(at(a, b))),
  );
  if (free.some((gate) => !gate.length)) return 'way';
  if (!free.length) return null;
  const seen = new Set(free[0].slice(0, 1).map(([a, b]) => at(a, b)));
  const queue = [free[0][0]];
  while (queue.length) {
    const [a, b] = queue.pop();
    for (const [c, d] of [
      [a + 1, b],
      [a - 1, b],
      [a, b + 1],
      [a, b - 1],
    ]) {
      if (c < 0 || d < 0 || c >= TILES || d >= TILES || solid.has(at(c, d)) || seen.has(at(c, d))) continue;
      seen.add(at(c, d));
      queue.push([c, d]);
    }
  }
  return free.every((gate) => gate.some(([a, b]) => seen.has(at(a, b)))) ? null : 'way';
}

/** The nearest place in this room where the thing can stand, with its back to a wall if there is a choice. */
export function findPlace(plan, what, [i, k, j], { near = [3, 3], tone, turn = null } = {}) {
  let best = null;
  for (const t of turn === null ? [0, 1, 2, 3] : [turn])
    for (let z = 0; z < TILES; z += 1)
      for (let x = 0; x < TILES; x += 1) {
        const thing = { what, i, k, j, x, z, turn: t, tone };
        const [w, d] = sizeOf(thing);
        if (x + w > TILES || z + d > TILES) continue;
        const back = [z === 0, x === 0, z + d === TILES, x + w === TILES][t];
        const behind =
          plan.of([keyOf('z', i, k, j), keyOf('x', i, k, j), keyOf('z', i, k + 1, j), keyOf('x', i + 1, k, j)][t]) ===
          SHUT;
        const cost =
          Math.hypot(x + w / 2 - near[0], z + d / 2 - near[1]) +
          (THINGS[what].flat || what === 'tisch' || what === 'stuhl' ? t * 0.1 : back && behind ? 0 : 9);
        if ((!best || cost < best.cost) && !trouble(plan, thing)) best = { cost, thing };
      }
  return best?.thing ?? null;
}

/** After a change of the walls: what is in the way moves aside in its room. Returns what found no place. */
export function tidy(plan) {
  const all = plan.things;
  const lost = [];
  plan.things = [];
  for (const thing of all) {
    if (!trouble(plan, thing)) {
      plan.things.push(thing);
      continue;
    }
    const room = [thing.i, thing.k, thing.j];
    const [w, d] = sizeOf(thing);
    const near = [thing.x + w / 2, thing.z + d / 2];
    const moved =
      findPlace(plan, thing.what, room, { near, tone: thing.tone, turn: thing.turn }) ??
      findPlace(plan, thing.what, room, { near, tone: thing.tone });
    if (moved) plan.things.push({ ...thing, ...moved });
    else lost.push(thing);
  }
  return lost;
}

/** What a room is for follows from what stands in it. */
export function purposeOf(plan, i, k, j) {
  const has = (what) => plan.things.filter((t) => t.what === what && t.i === i && t.k === k && t.j === j).length;
  if (has('herd')) return has('bett') ? 'Wohnküche mit Bett' : 'Küche';
  if (has('wanne')) return 'Bad';
  if (has('bett') > 1) return 'Schlafsaal';
  if (has('bett')) return 'Schlafzimmer';
  if (has('klavier')) return 'Musikzimmer';
  if (has('regal') > 1) return 'Bibliothek';
  if (has('sofa')) return 'Wohnzimmer';
  if (has('pflanze') > 2) return 'Wintergarten';
  if (has('truhe') > 1) return 'Schatzkammer';
  if (has('tisch')) return 'Esszimmer';
  if (has('regal')) return 'Lesezimmer';
  if (has('schrank') || has('truhe')) return 'Kammer';
  return null;
}
