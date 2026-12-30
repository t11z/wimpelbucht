/*
 * What can stand on a plot besides a house: a field, a workshop, or four pegs and a string. The frame
 * of each lies in the middle of the plot, y = 0 is the ground, and its front looks south (+z).
 */
import * as THREE from 'three';
import { ball, band, grid, Kit, limb, plate, ring, slab, sweep, turned } from '../kit.js';
import { BARK, BERRY, board, CREAM, DARK, LEAF, STEEL, SUN, TEAL, TIMBER, WOOD } from './goods.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const EARTH = ['#B98455', '#94643C'];
const DAMP = ['#8E5D3A', '#6E4529'];
const ICE = ['#D9F2FF', '#A9D8F0', 0.8];
const lot = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/* ------------------------------------------------------------------ nothing yet */

/** Four pegs with a string: here is room for something. half: how far it reaches to each side. */
export function pegs(kit, half = 5) {
  const corners = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ];
  corners.forEach(([x, z], i) => {
    kit
      .add(limb([x, -0.3, z], [x, 0.52, z], 0.055, 0.05, 9), WOOD[i % 3])
      .add(ball(0.066, 0.05, 0.066, 10), BERRY, { p: [x, 0.54, z] });
    const [x1, z1] = corners[(i + 1) % 4];
    // The string hangs a little, and leaves a way in at the front.
    const end = i === 2 ? 0.36 : 1;
    const from = [x, 0.44, z];
    const to = [x + (x1 - x) * end, 0.44, z + (z1 - z) * end];
    const string = (a, b) =>
      kit.add(sweep([a, [(a[0] + b[0]) / 2, 0.3, (a[2] + b[2]) / 2], b], 0.014, { rows: 14, seg: 5 }), CREAM);
    string(from, to);
    if (i !== 2) return;
    kit.add(limb([to[0], -0.3, to[2]], [to[0], 0.52, to[2]], 0.045, 0.04, 8), WOOD[1]);
    const gap = [x1 + (x - x1) * 0.36, 0.44, z1];
    kit.add(limb([gap[0], -0.3, gap[2]], [gap[0], 0.52, gap[2]], 0.045, 0.04, 8), WOOD[2]);
    string(gap, [x1, 0.44, z1]);
  });
  // A small pennant at one corner, so that it can be seen from afar.
  kit.add(limb([-half, 0.5, -half], [-half, 1.9, -half], 0.035, 0.028, 8), WOOD[0]);
  kit.add(plate('M0,-0.22 L0.62,0 L0,0.22 Z', 0.02, 0.005), SUN, { p: [-half + 0.03, 1.62, -half] });
  return kit;
}

/* ------------------------------------------------------------------ fields */

/** Width, depth and number of rows. */
export const BED = { wide: 6.6, deep: 4.6, rows: 5 };
const rowAt = (i) => (i - (BED.rows - 1) / 2) * (BED.deep / BED.rows);

/** Two tones of earth: on the ridges, and in the furrows between them. */
const SOIL = { dry: [EARTH, ['#A2703F', '#83562F']], wet: [DAMP, ['#74492E', '#5C3820']] };
const earth =
  ([ridge, furrow]) =>
  (x, y) =>
    y < 0.09 ? furrow : ridge;
/** The ground of a field at this place, with its ridges. */
function groundAt(x, z) {
  const { wide, deep, rows } = BED;
  const ridge = 0.5 + 0.5 * Math.cos(((z / deep) * rows + (rows % 2 ? 0 : 0.5)) * TAU);
  const rim = Math.min(1, Math.min(wide / 2 - Math.abs(x), deep / 2 - Math.abs(z)) / 0.24);
  return V(x, -0.12 + rim * (0.13 + 0.22 * ridge ** 0.7 + 0.012 * Math.sin(x * 9 + z * 3)), z);
}

/** The middle of a row, from the middle of the field. */
export { rowAt };
/** One row of it after somebody has watered it. It lies just above the dry one. */
export function wetRow(kit, row) {
  const { wide, deep, rows } = BED;
  kit.add(
    grid((u, v) => groundAt((u - 0.5) * wide, rowAt(row) + (0.5 - v) * (deep / rows)).add(LIFT), 44, 18),
    earth(SOIL.wet),
  );
  return kit;
}
const LIFT = V(0, 0.006, 0);

/** The dug earth with its ridges, with a border of stones and branches. */
export function bed(kit) {
  const { wide, deep } = BED;
  kit.add(
    grid((u, v) => groundAt((u - 0.5) * wide, (0.5 - v) * deep), 44, 80),
    earth(SOIL.dry),
  );
  const roll = lot(19);
  for (const s of [-1, 1]) {
    kit.add(
      limb(
        [-wide / 2 - 0.06, 0.06, s * (deep / 2 + 0.02)],
        [wide / 2 + 0.06, 0.07, s * (deep / 2 + 0.05)],
        0.085,
        0.075,
        10,
      ),
      BARK,
    );
    kit.add(
      limb(
        [s * (wide / 2 + 0.03), 0.05, -deep / 2 - 0.05],
        [s * (wide / 2 + 0.05), 0.06, deep / 2 + 0.05],
        0.08,
        0.08,
        10,
      ),
      BARK,
    );
  }
  for (let i = 0; i < 5; i += 1)
    kit.add(ball(0.06 + roll() * 0.03, 0.03, 0.05, 8), ['#CB9969', '#A9774B'], {
      p: [(roll() - 0.5) * wide * 0.86, 0.1, (roll() - 0.5) * deep * 0.8],
    });
  return kit;
}
/** In so many sizes the plants of a field come. */
const LOOKS = 5;
/** Where the plants of a bed stand, and how big each of them gets. */
const places = (each) => {
  const roll = lot(5);
  const all = [];
  for (let r = 0; r < BED.rows; r += 1)
    for (let i = 0; i < each; i += 1)
      all.push([
        ((i + 0.5) / each - 0.5) * (BED.wide - 0.5) + (roll() - 0.5) * 0.16,
        rowAt(r) + (roll() - 0.5) * 0.1,
        (Math.floor(roll() * LOOKS) + 0.5) / LOOKS,
      ]);
  return all;
};

/** many(grown): how many stand in a row, one(kit, [x, z, k], grown): one of them. grown: 0 just sown, 1 ripe. */
const PLANTS = {
  flax: {
    many: (grown) => (grown < 0.2 ? 9 : 10),
    one(kit, [x, z, k], grown) {
      if (grown < 0.2) {
        for (const s of [-1, 1])
          kit.add(ball(0.09, 0.02, 0.045, 7), LEAF, { p: [x + s * 0.07, 0.27, z], r: [0, k * 40 - 20, s * 28] });
        return;
      }
      const ripe = grown > 0.95;
      const h = (0.3 + 0.62 * grown) * (0.86 + 0.28 * k);
      for (const [dx, dz, lean] of [
        [-0.09, 0.05, -0.2],
        [0.09, 0.06, 0.18],
        [0, -0.08, 0.02],
      ]) {
        const top = [x + dx + lean * h * 0.8, 0.18 + h * (1 - Math.abs(dx)), z + dz];
        kit.add(
          sweep([[x + dx, 0.12, z + dz], [x + dx + lean * h * 0.3, 0.16 + h * 0.5, z + dz], top], 0.021, {
            rows: 5,
            seg: 5,
          }),
          ripe ? ['#C9D27A', '#9DAF55'] : LEAF,
        );
        for (const [t, s] of [
          [0.4, 1],
          [0.66, -1],
        ])
          kit.add(ball(0.085, 0.018, 0.034, 6), ripe ? ['#B6CC74', '#8CA650'] : LEAF, {
            p: [x + dx + lean * h * t * 0.8 + s * 0.07, 0.16 + h * t, z + dz],
            r: [0, 20 * s, s * 26],
          });
        if (!ripe) continue;
        for (let p = 0; p < 5; p += 1)
          kit.add(ball(0.085, 0.024, 0.062, 6), ['#8FA8F4', '#6C82DA'], {
            p: [top[0] + Math.sin((p / 5) * TAU) * 0.08, top[1] + 0.03, top[2] + Math.cos((p / 5) * TAU) * 0.08],
            r: [0, (p / 5) * 360 + 90, 0],
          });
        kit.add(ball(0.04, 0.034, 0.04, 7), SUN, { p: [top[0], top[1] + 0.06, top[2]] });
      }
    },
  },
  frostflower: {
    many: () => 5,
    one(kit, [x, z, k], grown) {
      if (grown < 0.2) {
        kit.add(
          sweep(
            [
              [x, 0.1, z],
              [x, 0.42, z],
            ],
            [0.06, 0.006],
            { rows: 4, seg: 7 },
          ),
          ICE,
        );
        return;
      }
      const h = (0.36 + 0.5 * grown) * (0.9 + 0.2 * k);
      kit.add(
        sweep(
          [
            [x, 0.1, z],
            [x + 0.02, 0.1 + h * 0.5, z],
            [x, 0.1 + h, z],
          ],
          0.03,
          { rows: 6, seg: 6 },
        ),
        ['#9BD8C9', '#6CB9A8'],
      );
      const size = grown > 0.95 ? 0.34 : 0.17;
      const tone = [
        ['#F28AAA', '#D9648B', 0.5],
        ['#8FD3F4', '#66B4DC', 0.5],
        ['#C9A7F2', '#A583D6', 0.5],
      ][Math.floor(k * 3)];
      for (let p = 0; p < 6; p += 1) {
        const a = (p / 6) * TAU + k;
        kit.add(
          sweep(
            [
              [x, 0.1 + h, z],
              [x + Math.sin(a) * size * 0.6, 0.13 + h, z + Math.cos(a) * size * 0.6],
              [x + Math.sin(a) * size, 0.12 + h + size * 0.3, z + Math.cos(a) * size],
            ],
            [0.03, 0.075 * (size / 0.34), 0.008],
            { rows: 6, seg: 6 },
          ),
          tone,
        );
      }
      kit.add(ball(0.05, 0.05, 0.05, 8), CREAM, { p: [x, 0.14 + h, z] });
    },
  },
};
/** All of them, or those of a single row. */
export function plants(kit, crop, grown, row = null) {
  const { many, one } = PLANTS[crop];
  const each = many(grown);
  places(each).forEach((at, i) => {
    if (row === null || Math.floor(i / each) === row) one(kit, at, grown);
  });
  return kit;
}
/** The ripe plants of a field one by one: where each of them stands, in which row, and which of the LOOKS it has. */
export const standing = (crop) => {
  const each = PLANTS[crop].many(1);
  return places(each).map(([x, z, k], i) => ({ x, z, row: Math.floor(i / each), look: Math.floor(k * LOOKS) }));
};
/** One of them alone, in the middle of its own frame. */
export function sprig(crop, look) {
  const kit = new Kit();
  PLANTS[crop].one(kit, [0, 0, (look + 0.5) / LOOKS], 1);
  return kit.geometry();
}
/** A handful of meltwater on the bed: it glitters. */
export function fed(kit) {
  for (const [x, z, k] of places(4))
    kit.add(ball(0.06 + 0.03 * k, 0.014, 0.05, 8), ICE, { p: [x + 0.3, 0.09, z + 0.32] });
  return kit;
}

/* ------------------------------------------------------------------ workshops */

const POSTS = [
  [-2, -1.35],
  [2, -1.35],
  [-2, 1.35],
  [2, 1.35],
];
/** A roof on four posts, open to the front, with a board at the back to hang things on. */
function shed(kit, tone) {
  for (const [x, z] of POSTS) {
    const h = z < 0 ? 2.32 : 2.86;
    kit.add(limb([x, -0.4, z], [x, h, z], 0.1, 0.085, 12), TIMBER);
    kit.add(limb([x, h - 0.62, z], [x * 0.72, h - 0.06, z], 0.05, 0.045, 8), TIMBER);
  }
  for (const [y, z] of [
    [2.36, -1.35],
    [2.9, 1.35],
  ])
    kit.add(board(4.5, 0.15, 0.15, 0.02), WOOD[1], { p: [0, y, z] });
  // Boards from the front down to the back, in two colours.
  const pitch = (Math.atan2(0.54, 2.7) * 180) / Math.PI;
  for (let i = 0; i < 12; i += 1)
    kit.add(board(0.4, 0.07, 3.7, 0.014), i % 2 ? CREAM : tone, {
      p: [(i - 5.5) * 0.41, 2.74 + (i % 2) * 0.012, 0],
      r: [-pitch, 0, 0],
    });
  for (let i = 0; i < 5; i += 1) kit.add(board(3.9, 0.3, 0.05, 0.012), WOOD[i % 3], { p: [0, 0.42 + i * 0.31, -1.36] });
  return kit;
}

/** What one works at has to be low enough for somebody as tall as a child. */
function low(kit, s, make) {
  const inner = new Kit();
  make(inner);
  for (const part of inner.parts) part.scale(s, s, s);
  kit.parts.push(...inner.parts);
}
/** How much smaller the bench of each workshop is than it was drawn. */
const LOW = { saw: 0.72, loom: 0.86, icesaw: 0.74 };

/** The part of each that moves while somebody works there, in the frame of the plot: the big saws and the shuttle. */
const MOVES = {
  saw(kit) {
    low(kit, LOW.saw, (at) => {
      at.add(
        plate(
          'M-0.86,-0.02 L0.86,-0.02 L0.86,0.1 L0.8,0.15 L0.72,0.1 L0.64,0.16 L0.56,0.1 L0.48,0.16 L0.4,0.1 L0.32,0.16 L0.24,0.1 L0.16,0.16 L0.08,0.1 L0,0.16 L-0.08,0.1 L-0.16,0.16 L-0.24,0.1 L-0.32,0.16 L-0.4,0.1 L-0.48,0.16 L-0.56,0.1 L-0.64,0.16 L-0.72,0.1 L-0.8,0.15 L-0.86,0.1 Z',
          0.018,
          0.004,
        ),
        STEEL,
        { p: [0.3, 1.12, 0], r: [0, 90, 0] },
      );
      for (const s of [-1, 1]) at.add(limb([0.3, 1.05, s * 0.88], [0.3, 1.38, s * 0.9], 0.036, 0.036, 9), BERRY);
    });
  },
  loom(kit) {
    low(kit, LOW.loom, (at) =>
      at
        .add(
          sweep(
            [
              [-0.18, 0, 0],
              [0, 0, 0.03],
              [0.18, 0, 0],
            ],
            [0.012, 0.042, 0.012],
            { rows: 14, seg: 10 },
          ),
          BERRY,
          { p: [0, 1.06, -0.08] },
        )
        .add(ball(0.06, 0.02, 0.022, 10), CREAM, { p: [0, 1.06, -0.03] }),
    );
  },
  icesaw(kit) {
    low(kit, LOW.icesaw, (at) => {
      at.add(
        plate(
          'M-0.7,-0.02 L0.7,-0.02 L0.7,0.09 L0.6,0.15 L0.5,0.09 L0.4,0.15 L0.3,0.09 L0.2,0.15 L0.1,0.09 L0,0.15 L-0.1,0.09 L-0.2,0.15 L-0.3,0.09 L-0.4,0.15 L-0.5,0.09 L-0.6,0.15 L-0.7,0.09 Z',
          0.018,
          0.004,
        ),
        STEEL,
        { p: [0.12, 0.98, 0.1], r: [0, 90, -14] },
      );
      at.add(limb([0.13, 1, 0.78], [0.16, 1.3, 0.84], 0.036, 0.036, 9), BERRY);
    });
  },
};
export function moving(kit, craft) {
  MOVES[craft](kit);
  return kit;
}
/**
 * How one works there, in the frame of the plot. stand: where one stands, at: what one looks at and where the chips fly, both [x, z] or
 * [x, y, z]. way: in which direction the moving part goes, and how far to each side.
 */
export const AT_WORK = {
  saw: { stand: [0.216, 1.0], at: [0.216, 0.74, 0], way: [0, 0, 0.15] },
  loom: { stand: [0, 1.02], at: [0, 0.9, -0.1], way: [0.42, 0, 0] },
  icesaw: { stand: [0.09, 1.02], at: [0.09, 0.68, 0.07], way: [0, 0, 0.13] },
};

const CRAFTS = {
  saw(kit) {
    shed(kit, ['#E98A3A', '#CC6F25']);
    // Two trestles with a log between them. The big saw is stuck in the middle of its work, see MOVES.
    low(kit, LOW.saw, (at) => {
      for (const x of [-0.72, 0.72])
        for (const s of [-1, 1])
          at.add(limb([x - 0.05, 0, s * 0.36], [x + 0.05, 0.92, -s * 0.24], 0.05, 0.045, 8), WOOD[1]);
      at.add(limb([-0.72, 0.42, 0], [0.72, 0.42, 0], 0.04, 0.04, 8), WOOD[2]);
      at.add(limb([-1.12, 0.82, 0], [1.1, 0.82, 0], 0.2, 0.19, 20), BARK);
      for (const s of [-1, 1])
        for (const r of [0.15, 0.09])
          at.add(ring(r, 0.012, 24, 5), ['#B98A5E', '#9A6E45'], {
            p: [s * (s < 0 ? 1.125 : 1.105), 0.82, 0],
            r: [0, 90, 0],
          });
      for (const s of [-1, 1])
        at.add(ball(0.02, 0.185, 0.185, 20), ['#EBD6B8', '#CDB592'], { p: [s * (s < 0 ? 1.12 : 1.1), 0.82, 0] });
    });
    // Planks that are done, and sawdust
    for (let i = 0; i < 5; i += 1)
      kit.add(board(1.7, 0.07, 0.28, 0.012), WOOD[i % 3], {
        p: [-0.9 + (i % 2) * 0.05, 0.05 + i * 0.08, -0.98],
        r: [0, (i % 3) - 1, 0],
      });
    kit.add(ball(0.42, 0.07, 0.3, 14), ['#F2D9A6', '#D8B878'], { p: [0.32, 0.01, 0.12] });
    kit
      .add(ring(0.17, 0.02, 24, 6), STEEL, { p: [1.3, 1.36, -1.31] })
      .add(ball(0.03, 0.03, 0.03, 8), DARK, { p: [1.3, 1.54, -1.31] });
  },
  loom(kit) {
    shed(kit, ['#27BFB0', '#1FA79B']);
    // The frame, the warp, and a cloth that grows from below
    low(kit, LOW.loom, (at) => {
      for (const x of [-0.95, 0.95]) {
        at.add(board(0.12, 1.95, 0.14, 0.02), WOOD[0], { p: [x, 0.98, -0.3] });
        at.add(board(0.12, 0.12, 1.2, 0.02), WOOD[1], { p: [x, 0.06, 0.05] });
        at.add(limb([x, 0.1, 0.55], [x, 1, -0.24], 0.04, 0.04, 8), WOOD[2]);
      }
      for (const y of [0.42, 1.86]) at.add(limb([-1.12, y, -0.22], [1.12, y, -0.22], 0.075, 0.075, 14), TIMBER);
      for (let i = 0; i < 27; i += 1)
        at.add(limb([-0.8 + i * 0.0615, 0.44, -0.14], [-0.8 + i * 0.0615, 1.84, -0.15], 0.006, 0.006, 4), CREAM);
      const bands = [BERRY, CREAM, BERRY, SUN, BERRY];
      bands.forEach((tone, i) => at.add(board(1.66, 0.095, 0.035, 0.008), tone, { p: [0, 0.5 + i * 0.098, -0.142] }));
      at.add(board(1.8, 0.05, 0.07, 0.012), WOOD[2], { p: [0, 1.13, -0.12] });
    });
    // A stool, balls of yarn, and a finished blanket over the rail
    kit.add(
      turned(
        [
          [0, 0.36],
          [0.22, 0.36],
          [0.23, 0.41],
          [0, 0.42],
        ],
        24,
      ),
      WOOD[0],
      { p: [-1.45, 0, 0.35] },
    );
    for (let i = 0; i < 3; i += 1)
      kit.add(
        limb(
          [-1.45 + Math.sin(i * 2.1) * 0.18, 0, 0.35 + Math.cos(i * 2.1) * 0.18],
          [-1.45 + Math.sin(i * 2.1) * 0.12, 0.37, 0.35 + Math.cos(i * 2.1) * 0.12],
          0.03,
          0.03,
          7,
        ),
        TIMBER,
      );
    for (const [x, z, r, tone] of [
      [1.36, 0.42, 0.17, BERRY],
      [1.58, 0.12, 0.14, TEAL],
      [1.2, 0.08, 0.13, SUN],
    ]) {
      kit.add(ball(r, r, r, 16), tone, { p: [x, r, z] });
      for (const a of [20, 70, 130]) kit.add(ring(r * 0.98, 0.01, 26, 5), tone, { p: [x, r, z], r: [a, a * 1.7, 0] });
    }
    kit.add(
      band(
        [
          [-1.5, 1.38, -1.18],
          [-1.5, 1.5, -1.3],
          [-1.5, 1.36, -1.29],
        ],
        0.36,
        0.03,
        () => V(1, 0, 0),
        { rows: 10, seg: 4 },
      ),
      TEAL,
    );
    kit.add(slab(0.72, 0.6, 0.04, 0.03, 0.015, 3, 1), TEAL, { p: [-1.5, 1.08, -1.2] });
    for (const y of [0.94, 1.2]) kit.add(board(0.72, 0.05, 0.012, 0.003), CREAM, { p: [-1.5, y, -1.176] });
  },
  icesaw(kit) {
    shed(kit, ['#8FD3F4', '#66B4DC']);
    low(kit, LOW.icesaw, (at) => {
      at.add(slab(1.3, 0.62, 0.8, 0.05, 0.05, 3, 2), ICE, { p: [-0.1, 0.6, 0] });
      at.add(slab(0.5, 0.5, 0.7, 0.05, 0.05, 3, 2), ICE, { p: [-1.3, 0.25, 0.3], r: [0, 24, 0] });
      for (const z of [-0.3, 0.3])
        at.add(
          sweep(
            [
              [-1, 0.12, z],
              [0.7, 0.12, z],
              [0.95, 0.3, z],
            ],
            0.045,
            { rows: 16, seg: 8 },
          ),
          TIMBER,
        );
      for (const x of [-0.6, 0.4]) at.add(board(0.12, 0.16, 0.8, 0.02), WOOD[1], { p: [x, 0.21, 0] });
    });
    // Panes that are done lean at the back
    for (let i = 0; i < 4; i += 1)
      kit.add(slab(0.66, 0.84, 0.03, 0.02, 0.01, 2, 1), ICE, {
        p: [1.1 + i * 0.05, 0.44, -1.12 + i * 0.09],
        r: [-12, 0, 0],
      });
  },
};
export function workshop(kit, craft) {
  CRAFTS[craft](kit);
  return kit;
}
/** What one bumps into: circles in the frame of the plot. */
export const SOLID = {
  workshop: [
    [-2, -1.35, 0.2],
    [2, -1.35, 0.2],
    [-2, 1.35, 0.2],
    [2, 1.35, 0.2],
    [0, -0.3, 0.7],
    [-0.9, -0.8, 0.6],
    [0.9, -0.8, 0.6],
    [-0.7, 0, 0.5],
    [0.7, 0, 0.5],
  ],
};
