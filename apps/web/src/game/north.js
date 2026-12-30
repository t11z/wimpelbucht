/*
 * Norwegen as a place to walk on. The iceberg with the front door has a wide floe frozen to it. There is
 * the jetty with the list, the mailbox, the mast, a sledge with things to swap, and room for two plots.
 * Whatever people have brought along stays there and can be seen. Metres; places in here are counted
 * from the middle of the iceberg, x to the east and z to the south.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { picture, sheet, smoke, write } from '../bay.js';
import { ball, grid, Kit, limb, plate, ring, SHARED, slab, sweep, turned, VEIL } from '../kit.js';
import { SITES } from '../voyage/chart.js';
import { crag } from '../voyage/flotsam.js';
import { norway } from '../voyage/norway.js';
import { store } from './store.js';
import { Terrain } from './terrain.js';

const { x: X, z: Z, turn: TURN } = SITES.norway;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The snow lies this high above the water. */
export const FLOOR = 0.46;
const ICE = ['#CDEBFA', '#9CCBEA', 0.3];
const EDGE = ['#A9DAF0', '#7DB9DC', 0.2];
const BLUE = ['#BFE4F6', '#93C6E6', 0.7];
const SNOW = ['#FFFFFF', '#D8E8FA', 0.2];
const FLOE = ['#F6FBFF', '#CBE3F5'];
const TRACK = ['#DCEBF8', '#B9D3EA'];
const RED = ['#E2574C', '#C03A38', 0.4];
const CREAM = ['#FFF8EC', '#E0D6C4'];
const WOOD = [
  ['#DDA56A', '#C98A52'],
  ['#D3985C', '#BC7E48'],
  ['#E4B078', '#CD9159'],
];
const TIMBER = ['#A56B42', '#8A5633'];
const NAVY = ['#3A4390', '#2C3370'];
const GOLD = ['#FFD66B', '#E0A52A', 0.9];
const REED = [
  ['#E8C878', '#CDA852'],
  ['#DDB964', '#BF983F'],
];
const STONE = ['#A9ADD0', '#868AB8'];
const GLASS = ['#CFF3FB', '#9BD8EC', 1, 0.12];
const CLOTHS = [
  ['#E2574C', '#BF3E36'],
  ['#4F9FDC', '#3A7DB8'],
  ['#FFD24A', '#E5AE28'],
  ['#5DBB78', '#3D9467'],
];
const board = (w, h, d, edge = 0.02) => slab(w, h, d, edge * 1.5, edge, 1, 1);

/** From the frame of the iceberg, which looks to its own front, to places on the floe. */
export const before = (u, v) => [u * Math.cos(TURN) + v * Math.sin(TURN), -u * Math.sin(TURN) + v * Math.cos(TURN)];

/* ------------------------------------------------------------------ the floe */

/** Its rim, corner by corner. The north of it lies under the iceberg. */
const RIM = [
  [7.4, 4.3],
  [6.6, 1.6],
  [5.4, 0.6],
  [3, -0.5],
  [-2, -1],
  [-7, 0.5],
  [-12.5, 2],
  [-17.2, 6],
  [-19, 11.5],
  [-18.6, 17.5],
  [-16.4, 22.4],
  [-10.5, 24.2],
  [-4.5, 23.6],
  [-2.6, 27.2],
  [2.5, 29.4],
  [8.2, 28.8],
  [12.3, 25.6],
  [13.2, 20],
  [12, 15.2],
  [14.4, 11.2],
  [13.6, 6.6],
  [11.4, 4.5],
];
const MIDDLE = [-1.5, 13];
const SIDES = RIM.map((a, n) => [a, RIM[(n + 1) % RIM.length]]);
/** Metres from a place in the world to the rim, positive on the ice. */
export function inside(x, z) {
  const [px, pz] = [x - X, z - Z];
  let near = 1e9;
  let on = false;
  for (const [[ax, az], [bx, bz]] of SIDES) {
    const [dx, dz] = [bx - ax, bz - az];
    const k = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1);
    near = Math.min(near, Math.hypot(px - ax - dx * k, pz - az - dz * k));
    if (az > pz !== bz > pz && px < ax + ((pz - az) / dz) * dx) on = !on;
  }
  return on ? near : -near;
}
const heightAt = (x, z) => (inside(x, z) > 0 ? FLOOR : -0.6);

/** A place on the rim, going round, and so many metres towards the middle. */
function rim(u, inwards = 0) {
  const n = (1 - u) * RIM.length;
  const i = Math.floor(n) % RIM.length;
  const f = n - Math.floor(n);
  const [a, b] = SIDES[i];
  const [x, z] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const [dx, dz] = [x - MIDDLE[0], z - MIDDLE[1]];
  const l = Math.hypot(dx, dz);
  return [x - (dx / l) * inwards, z - (dz / l) * inwards];
}
/** The ground is a fine net, because everything out here lies on a round world. */
function ground(kit) {
  const cols = RIM.length * 7;
  const hem = (u) => 0.62 + 0.2 * Math.sin(u * Math.PI * 34) + 0.14 * Math.sin(u * Math.PI * 58 + 1);
  const ringOf = (rows) =>
    grid(
      (u, v) => {
        const at = v * (rows.length - 1);
        const n = Math.min(rows.length - 2, Math.floor(at));
        const f = at - n;
        const [a, b] = [rows[n](u), rows[n + 1](u)];
        return V(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
      },
      cols,
      rows.length - 1,
      { exact: true },
    );
  const on = (inwards, y) => (u) => {
    const [x, z] = rim(u, typeof inwards === 'function' ? inwards(u) : inwards);
    return [x, y, z];
  };
  // Snow from the middle to its own soft hem, then bare ice, then down into the water.
  kit.add(
    grid(
      (u, v) => {
        const [x, z] = rim(u, hem(u) + 0.05);
        const k = 0.02 + 0.98 * v;
        return V(MIDDLE[0] + (x - MIDDLE[0]) * k, FLOOR, MIDDLE[1] + (z - MIDDLE[1]) * k);
      },
      cols,
      17,
      { exact: true },
    ),
    FLOE,
  );
  kit.add(
    ringOf([on((u) => hem(u) + 0.05, FLOOR), on((u) => hem(u) + 0.012, FLOOR - 0.018), on(hem, FLOOR - 0.075)]),
    SNOW,
  );
  kit.add(ringOf([on((u) => hem(u) + 0.03, FLOOR - 0.06), on(0.13, FLOOR - 0.06)]), ICE);
  kit.add(ringOf([on(0.13, FLOOR - 0.06), on(0.03, FLOOR - 0.1), on(0, FLOOR - 0.18)]), BLUE);
  kit.add(ringOf([on(0, FLOOR - 0.18), on(-0.05, 0.08), on(-0.12, -0.7)]), EDGE);
}
/** Something flat on the snow, as a net of its own: a patch of bare ice, for instance. */
const patch = (x, z, rx, rz, seed, y = 0.012, turn = 0) =>
  grid(
    (u, v) => {
      const a = -u * Math.PI * 2;
      const r = v * (1 + 0.13 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 + seed * 2.1));
      const [px, pz] = [Math.sin(a) * rx * r, Math.cos(a) * rz * r];
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return V(x + px * c + pz * s, FLOOR + y, z - px * s + pz * c);
    },
    34,
    4,
    { exact: true },
  );

/* ------------------------------------------------------------------ what always stands there */

/** Where the herring hops when it brings the post: its tail leaves prints. */
const HOPS = [
  [-2.05, 5.35],
  [-2.34, 5.52],
  [-2.66, 5.52],
  [-2.94, 5.32],
].map(([u, v]) => before(u, v));

export const SPOTS = {
  icicles: [before(-5.3, 3.4), [-8.4, 3.9], [12, 12.9], [-16.4, 9.6]],
};
const PLOTS = [
  { x: -11, z: 15, r: 6.1 },
  { x: 4.5, z: 20, r: 6.1 },
];
const BOX = [...before(-3.15, 4.4), TURN + 0.14];
const LIST = [11.9, 6.9, 0.2];
const SLEDGE = [-3.4, 9.2, 0.42];
const MAST = before(3, 5);
const POST = before(-1.9, 4.9);

/** Things that stand turned on the floe: a kit of their own, added to another one. */
function standing(kit, [x, z, turn], make) {
  const own = new Kit();
  make(own);
  const geometry = own.geometry();
  geometry.rotateY(turn);
  geometry.translate(x, FLOOR, z);
  kit.parts.push(geometry);
}
/** Boxes of snow on top of posts and roofs. */
const cap = (kit, w, d, p, r = [0, 0, 0]) => kit.add(slab(w, 0.1, d, 0.05, 0.04, 4), SNOW, { p, r });

function furniture(kit) {
  // Blocks of ice where the floe has been pushed together. The high ones stand in the north.
  for (const [x, z, r, h, seed] of [
    [-16.9, 5.9, 1.5, 2.3, 3],
    [-18.1, 8.6, 0.9, 1.15, 8],
    [-14.1, 3.3, 1.15, 1.6, 5],
    [-11.6, 2.5, 0.8, 0.95, 11],
    [13.4, 11.1, 0.75, 0.9, 9],
    [-17.7, 18.6, 0.8, 0.8, 4],
    [12.2, 24.1, 0.8, 0.75, 14],
  ]) {
    const shape = { rx: r, rz: r * 0.92, h, seed, sides: 6, profile: [1.1, 1, 0.72, 0.4, 0.02], fine: 5, rows: 12 };
    kit.add(crag(shape), ICE, { p: [x, FLOOR - 0.08, z] });
    kit.add(crag({ ...shape, from: (a) => 0.6 + 0.05 * Math.sin(a * 4 + seed), grow: 0.06, rows: 9 }), SNOW, {
      p: [x, FLOOR - 0.08, z],
    });
  }
  // Drifts of snow, and places where the wind has swept the ice bare.
  for (const [x, z, rx, ry, rz] of [
    [-8.2, 6.4, 1.7, 0.34, 0.9],
    [-18, 13.4, 0.8, 0.3, 1.9],
    [-3.4, 21.9, 1.5, 0.26, 0.8],
    [12.6, 17.4, 0.6, 0.28, 1.5],
  ])
    kit.add(ball(rx, ry, rz, 24), SNOW, { p: [x, FLOOR - 0.03, z] });
  for (const [x, z, rx, rz, seed, turn] of [
    [-2.2, 13.6, 2.1, 0.95, 1, 0.5],
    [9.6, 11.6, 1.5, 0.7, 4, -0.4],
    [-5.2, 18.6, 0.9, 1.7, 2, 0.2],
    [-14.6, 8, 1.2, 0.6, 6, 0.9],
    [0.6, 26.4, 1.6, 0.6, 5, 0.1],
  ]) {
    kit.add(patch(x, z, rx, rz, seed, 0.012, turn), BLUE);
    // Cracks run through the bare ice.
    kit.add(plate('M-0.7,0 L-0.2,0.1 L0.1,-0.06 L0.62,0.05 L0.1,0.0 L-0.18,0.16 Z', 0.012, 0), ['#8FC6E4', '#6FA9CE'], {
      p: [x, FLOOR + 0.024, z],
      r: [-90, 0, seed * 50],
    });
  }
  // The way from the boat to the door has been walked before, by somebody with very small shoes.
  for (let n = 0; n < 13; n += 1) {
    const k = n / 12;
    const [x, z] = [8.7 - 5.2 * k + 0.5 * Math.sin(k * 3), 5.9 + 0.5 * Math.sin(k * 5)];
    kit.add(patch(x, z + (n % 2 ? 0.13 : -0.13), 0.17, 0.085, n, 0.01, 0.1), TRACK);
  }
  for (const [n, [x, z]] of HOPS.entries())
    kit.add(plate('M0,-0.02 L0.13,-0.12 L0.08,0 L0.13,0.12 L0,0.02 Z', 0.012, 0), TRACK, {
      p: [x, FLOOR + 0.012, z],
      r: [-90, 0, n * 9 - 20],
    });

  // The mailbox. On Tuesdays the herring is the post.
  standing(kit, BOX, (own) => {
    own.add(
      turned(
        [
          [0.001, 0],
          [0.05, 0],
          [0.05, 1.02],
          [0.001, 1.02],
        ],
        10,
      ),
      TIMBER,
    );
    own.add(ball(0.34, 0.14, 0.3, 18), SNOW, { p: [0, 0, 0] });
    own.add(slab(0.5, 0.42, 0.34, 0.09, 0.03, 4), RED, { p: [0, 1.2, 0] });
    own.add(slab(0.36, 0.035, 0.03, 0.012, 0.006, 2), ['#4B1D22', '#391318'], { p: [0, 1.28, 0.172] });
    cap(own, 0.56, 0.4, [0, 1.45, 0]);
  });
  // The board with the list of what is missing.
  standing(kit, LIST, (own) => {
    for (const s of [-1, 1]) own.add(limb([s * 0.52, -0.1, -0.02], [s * 0.52, 1.72, -0.02], 0.055, 0.05, 9), TIMBER);
    own.add(board(1.24, 0.98, 0.06, 0.02), WOOD[0], { p: [0, 1.16, 0.03] });
    cap(own, 1.34, 0.26, [0, 1.72, 0.02]);
    for (const s of [-1, 1]) own.add(ball(0.28, 0.1, 0.24, 14), SNOW, { p: [s * 0.52, 0, 0] });
  });
  // The sledge with what there is to swap: panes of ice, water in buckets, and what was left of a flag.
  standing(kit, SLEDGE, (own) => {
    for (const s of [-1, 1]) {
      own.add(
        sweep(
          [
            [-0.95, 0.05, s * 0.34],
            [0.6, 0.05, s * 0.34],
            [0.95, 0.12, s * 0.34],
            [1.12, 0.42, s * 0.34],
            [0.98, 0.56, s * 0.34],
          ],
          0.035,
          { rows: 26, seg: 8, caps: true },
        ),
        RED,
      );
      for (const x of [-0.7, 0.05, 0.7]) own.add(limb([x, 0.05, s * 0.34], [x, 0.3, s * 0.3], 0.03, 0.03, 7), TIMBER);
    }
    for (const [n, z] of [-0.27, -0.09, 0.09, 0.27].entries())
      own.add(board(2, 0.045, 0.165, 0.012), WOOD[n % 3], { p: [0, 0.32, z] });
    own.add(board(0.08, 0.4, 0.62, 0.015), TIMBER, { p: [-0.92, 0.54, 0] });
    for (const [n, x] of [-0.76, -0.67, -0.58].entries())
      own.add(slab(0.05, 0.62 - n * 0.05, 0.56, 0.03, 0.012, 2), GLASS, { p: [x, 0.66 - n * 0.02, 0], r: [0, 0, 7] });
    const bucket = (x, z, tone, inside_) => {
      own.add(
        turned(
          [
            [0.001, 0],
            [0.13, 0],
            [0.17, 0.3],
            [0.185, 0.31],
            [0.165, 0.315],
            [0.15, 0.27],
            [0.001, 0.27],
          ],
          20,
        ),
        tone,
        { p: [x, 0.345, z] },
      );
      own.add(
        turned(
          [
            [0.001, 0.272],
            [0.148, 0.272],
          ].reverse(),
          20,
        ),
        inside_,
        { p: [x, 0.346, z] },
      );
    };
    bucket(-0.2, 0.12, ['#A9ADD0', '#868AB8'], ['#8FD3F4', '#5FAFD8', 1]);
    bucket(0.2, -0.12, ['#A9ADD0', '#868AB8'], ['#8FD3F4', '#5FAFD8', 1]);
    bucket(0.62, 0.1, CREAM, ['#F4F7FF', '#D5DEF3', 0.5]);
    own.add(limb([0.66, 0.4, 0.12], [0.86, 0.94, 0.02], 0.018, 0.018, 6), WOOD[1]);
  });
}

/* ------------------------------------------------------------------ what people have brought along */

const blanket = (kit, p, tone, r = [0, 0, 0]) => {
  kit.add(slab(0.72, 0.1, 0.5, 0.04, 0.035, 4), tone, { p, r });
  kit.add(slab(0.722, 0.03, 0.502, 0.012, 0.01, 2), CREAM, { p: [p[0], p[1] + 0.001, p[2]], r });
};
const bundle = (kit, x, z, h, n) => {
  for (let i = 0; i < 7; i += 1) {
    const a = i * 0.9 + n;
    kit.add(
      limb(
        [x + 0.05 * Math.sin(a), 0, z + 0.05 * Math.cos(a)],
        [x + 0.11 * Math.sin(a), h * (0.88 + 0.12 * Math.sin(i * 2.3 + n)), z + 0.11 * Math.cos(a)],
        0.024,
        0.02,
        6,
      ),
      REED[i % 2],
    );
  }
  kit.add(ring(0.085, 0.016, 14, 6), TIMBER, { p: [x, h * 0.42, z], r: [90, 0, 0] });
};
/** For every order on a list what one can see of it later: where it stands, and what it is made of. */
const GIFTS = {
  // The first three blankets are curtains now.
  warm: {
    at: [...before(0, 3.62), TURN],
    r: 0,
    make(kit) {
      for (const s of [-1, 1])
        for (let n = 0; n < 3; n += 1)
          kit.add(slab(0.2, 1.5, 0.07, 0.05, 0.03, 3), n % 2 ? CREAM : CLOTHS[1], {
            p: [s * (1.62 + n * 0.17), 1.5, 0.1 - n * 0.02],
            r: [-5, 0, s * 2],
          });
      for (const s of [-1, 1]) kit.add(limb([s * 1.44, 2.32, 0.02], [s * 2.16, 2.32, -0.02], 0.03, 0.03, 8), GOLD);
    },
  },
  // A border one can step over.
  border: {
    at: [11, 8.9, 0.12],
    boxes: [[0, 1.3, 0.12, 1.75]],
    make(kit) {
      for (const [n, z] of [-0.35, 0.75, 1.85, 2.95].entries()) {
        kit.add(board(0.09, 0.62, 0.09, 0.015), n % 2 ? RED : CREAM, { p: [0, 0.3, z] });
        kit.add(ball(0.09, 0.05, 0.09, 10), SNOW, { p: [0, 0.63, z] });
      }
      for (const [y, tone] of [
        [0.24, CREAM],
        [0.44, RED],
      ])
        for (let n = 0; n < 3; n += 1)
          kit.add(board(0.035, 0.12, 1.08, 0.01), n % 2 ? tone : tone === RED ? CREAM : RED, {
            p: [0.065, y, 0.2 + n * 1.1],
          });
    },
  },
  // Six stones, so that it does not drift so much at night.
  drift: {
    at: [-16.6, 14.6, 0],
    r: 0.75,
    make(kit) {
      for (const [x, y, z, r] of [
        [0, 0.2, 0, 0.3],
        [0.44, 0.17, 0.12, 0.25],
        [-0.38, 0.18, 0.2, 0.26],
        [0.1, 0.17, 0.48, 0.25],
        [0.16, 0.5, 0.16, 0.24],
        [-0.16, 0.48, 0.24, 0.2],
      ])
        kit.add(ball(r, r * 0.8, r * 0.92, 12), STONE, { p: [x, y, z] });
      kit.add(ring(0.6, 0.03, 26, 7), CREAM, { p: [0.03, 0.3, 0.18], r: [84, 0, 0] });
      kit.add(
        sweep(
          [
            [-0.5, 0.3, 0.1],
            [-1, 0.06, 0.02],
            [-1.9, 0.03, 0.1],
            [-2.5, -0.5, 0.15],
          ],
          0.03,
          { rows: 24, seg: 7 },
        ),
        CREAM,
      );
    },
  },
  // Something to stand behind.
  screen: {
    at: [...before(-1.75, 5.8), TURN],
    boxes: [[0, 0, 0.62, 0.06]],
    make(kit) {
      for (let n = 0; n < 15; n += 1)
        kit.add(
          limb(
            [-0.58 + n * 0.083, 0, 0.02 * (n % 2)],
            [-0.58 + n * 0.083, 0.98 + 0.07 * Math.sin(n * 2.1), 0.02 * (n % 2)],
            0.034,
            0.028,
            7,
          ),
          REED[n % 2],
        );
      for (const y of [0.3, 0.74]) kit.add(limb([-0.64, y, 0.05], [0.66, y, 0.05], 0.018, 0.018, 6), TIMBER);
    },
  },
  // The next three lie next to the herring, and it does not let anybody have them.
  curtains: {
    at: [...before(-4.35, 4.0), TURN + 0.1],
    r: 0.42,
    make: (kit) => [0, 1, 2].forEach((n) => blanket(kit, [0, 0.06 + n * 0.11, 0], CLOTHS[n], [0, n * 5 - 4, 0])),
  },

  // The border has got a door, because it felt so strict.
  door: {
    at: [10.75, 12.6, 0.2],
    boxes: [[0, 0, 0.5, 0.09]],
    make(kit) {
      for (const s of [-1, 1]) kit.add(board(0.1, 1.24, 0.1, 0.015), CREAM, { p: [s * 0.45, 0.6, 0] });
      kit.add(board(1.06, 0.1, 0.12, 0.015), CREAM, { p: [0, 1.25, 0] });
      cap(kit, 1.1, 0.18, [0, 1.34, 0]);
      kit
        .add(board(0.76, 1.1, 0.05, 0.012), RED, { p: [0.08, 0.6, 0.12], r: [0, -24, 0] })
        .add(ball(0.035, 0.035, 0.035, 10), GOLD, { p: [0.34, 0.6, 0.27] });
    },
  },
  // Six pieces of driftwood, to look at. There have never been trees here.
  view: {
    at: [-13.6, 6.2, 0.4],
    r: 0.5,
    make(kit) {
      kit.add(
        sweep(
          [
            [0, -0.1, 0],
            [0.05, 0.9, 0.03],
            [-0.06, 1.8, 0],
            [0.04, 2.6, 0],
          ],
          [0.17, 0.13, 0.1, 0.05],
          { rows: 18, seg: 10, caps: true },
        ),
        WOOD[1],
      );
      for (const [y, a, l] of [
        [0.95, 0.6, 1.0],
        [1.3, 3.4, 0.95],
        [1.7, 5.2, 0.8],
        [2.05, 1.9, 0.62],
        [2.3, 4.2, 0.45],
      ])
        kit.add(
          sweep(
            [
              [0, y, 0],
              [Math.sin(a) * l * 0.6, y + 0.22, Math.cos(a) * l * 0.6],
              [Math.sin(a) * l, y + 0.6, Math.cos(a) * l],
            ],
            [0.07, 0.055, 0.03],
            { rows: 12, seg: 8, caps: true },
          ),
          WOOD[0],
        );
      kit.add(ball(0.5, 0.16, 0.45, 16), SNOW);
      kit.add(plate('M-0.13,-0.09 L0.13,-0.09 L0.13,0.09 L-0.13,0.09 Z', 0.02, 0.004), CREAM, {
        p: [0.02, 0.75, 0.16],
      });
    },
  },
  // Scarves for the icicles over its eyes, because there is a draught.
  draught: {
    at: [...before(0, 0), TURN],
    r: 0,
    high: -FLOOR,
    make: (kit) =>
      [
        [-1.34, 0],
        [-1.02, 1],
        [0.74, 2],
        [1.34, 3],
      ].forEach(([x, n]) => {
        kit.add(ring(0.06, 0.032, 16, 8), CLOTHS[n], { p: [x, 5.38, 3.08], r: [90, 0, 0] });
        kit.add(slab(0.055, 0.2, 0.025, 0.02, 0.008, 2), CLOTHS[n], { p: [x + 0.04, 5.26, 3.15], r: [0, 0, 8] });
      }),
  },
  // Eight tiles. The country under them has been there for a long time.
  roof: {
    at: [...before(4.1, 0.9), TURN + 0.2],
    r: 0,
    high: 3.55 - FLOOR,
    make(kit) {
      for (const s of [-1, 1])
        for (let n = 0; n < 4; n += 1)
          kit.add(slab(0.62, 0.07, 0.42, 0.03, 0.02, 3), n % 2 ? ['#D9683F', '#B24A28'] : ['#E07A4E', '#BC5631'], {
            p: [s * 0.25, 0.42, -0.6 + n * 0.4],
            r: [0, 0, s * -38],
          });
      kit.add(limb([0, 0.62, -0.82], [0, 0.62, 0.82], 0.05, 0.05, 8), ['#B24A28', '#8E3719']);
      for (const s of [-1, 1])
        for (const z of [-0.6, 0.6]) kit.add(limb([s * 0.38, -0.9, z], [s * 0.36, 0.36, z], 0.04, 0.04, 7), TIMBER);
    },
  },
  // Flax is no joke.
  flax: {
    at: [...before(-0.98, 4.35), TURN],
    r: 0.24,
    make(kit) {
      kit.add(
        turned(
          [
            [0.001, 0],
            [0.13, 0],
            [0.18, 0.2],
            [0.14, 0.4],
            [0.16, 0.44],
            [0.12, 0.43],
            [0.001, 0.36],
          ],
          18,
        ),
        NAVY,
      );
      for (let n = 0; n < 9; n += 1) {
        const a = n * 0.7;
        const top = [0.17 * Math.sin(a), 0.86 + 0.09 * Math.sin(n * 2.4), 0.17 * Math.cos(a)];
        kit
          .add(limb([0.04 * Math.sin(a), 0.36, 0.04 * Math.cos(a)], top, 0.009, 0.007, 5), ['#5DBB78', '#3D9467'])
          .add(ball(0.045, 0.032, 0.045, 10), ['#6F8FF0', '#4F66CC'], { p: top });
      }
    },
  },

  // One mountain for every stone.
  mountains: {
    at: [-6.3, 9.1, 0.3],
    boxes: [[0, 0, 1.25, 0.24]],
    make: (kit) =>
      [0.3, 0.42, 0.34, 0.52, 0.38, 0.46, 0.3, 0.36].forEach((h, n) => {
        const x = -1.12 + n * 0.32;
        kit.add(
          turned(
            [
              [0.2, -0.02],
              [0.16, h * 0.3],
              [0.08, h * 0.72],
              [0.001, h],
            ],
            7,
          ),
          STONE,
          { p: [x, 0, 0.05 * (n % 2)], r: [0, n * 31, 0] },
        );
        kit.add(
          turned(
            [
              [0.085, h * 0.72],
              [0.001, h + 0.02],
            ],
            7,
          ),
          SNOW,
          { p: [x, 0, 0.05 * (n % 2)], r: [0, n * 31, 0] },
        );
      }),
  },
  // A forest for somebody who has never seen one.
  forest: {
    at: [-10.9, 6.2, -0.2],
    r: 0.9,
    make: (kit) =>
      [
        [0, 0],
        [0.5, 0.15],
        [-0.5, 0.1],
        [0.24, -0.42],
        [-0.28, -0.4],
        [0.72, -0.35],
        [-0.78, -0.32],
        [0, 0.5],
      ].forEach(([x, z], n) => bundle(kit, x, z, 1.05 + 0.2 * Math.sin(n * 2.2), n)),
  },
  // Four blankets, and pegs there are plenty of.
  tent: {
    at: [-7.6, 21.6, 0.5],
    boxes: [[0, 0, 0.75, 0.85]],
    make(kit) {
      const [w, h, l] = [0.85, 1.2, 1.7];
      const tilt = (Math.atan2(h, w) * 180) / Math.PI;
      for (const s of [-1, 1])
        for (const n of [0, 1])
          kit.add(slab(Math.hypot(w, h) + 0.05, 0.04, l / 2, 0.012, 0.01, 1), CLOTHS[(n + (s > 0 ? 2 : 0)) % 4], {
            p: [s * (w / 2), h / 2 + 0.02, (n - 0.5) * (l / 2)],
            r: [0, 0, -s * tilt],
          });
      for (const z of [-l / 2, l / 2])
        for (const s of [-1, 1])
          kit.add(limb([s * (w + 0.02), -0.04, z], [-s * 0.08, h + 0.14, z], 0.03, 0.026, 7), TIMBER);
    },
  },
  // The kind for sitting on. There is no money here.
  bench: {
    at: [12.1, 13.9, Math.PI / 2 - 0.3],
    boxes: [[0, 0, 0.72, 0.24]],
    make(kit) {
      for (const [n, z] of [-0.14, 0.02, 0.18].entries())
        kit.add(board(1.4, 0.05, 0.145, 0.012), WOOD[n % 3], { p: [0, 0.44, z] });
      for (const [n, y] of [0.66, 0.84].entries())
        kit.add(board(1.4, 0.145, 0.045, 0.012), WOOD[(n + 1) % 3], { p: [0, y, -0.25 - n * 0.03], r: [-9, 0, 0] });
      for (const s of [-1, 1])
        for (const z of [-0.2, 0.18])
          kit.add(
            limb([s * 0.6, 0, z], [s * 0.6, z < 0 ? 0.92 : 0.42, z - (z < 0 ? 0.09 : 0)], 0.035, 0.03, 7),
            TIMBER,
          );
    },
  },
};

/** Has this order been filled, now or on an earlier list? */
function filled(state, about, list, order) {
  const n = about.lists.indexOf(list);
  return state.list > n || (state.list === n && rules.missingOf(state, order) <= 0);
}

/* ------------------------------------------------------------------ all of it */

export function northLand(scene) {
  const group = new THREE.Group();
  group.position.set(X, 0, Z);
  const berg = norway();
  berg.group.rotation.y = TURN;
  // The ground never turns to glass, however close it is to the camera.
  const floe = new Kit();
  ground(floe);
  const kit = new Kit();
  furniture(kit);
  group.add(berg.group, floe.mesh(), kit.mesh([0, 0, 0], VEIL));

  // What is written on the board: a line for every order, and a tick when it is there.
  const paper = { sign: null, sheet: null };
  const holder = new THREE.Group();
  holder.position.set(LIST[0], FLOOR + 1.16, LIST[1]);
  holder.rotation.y = LIST[2];
  group.add(holder);
  function list(ticks) {
    const text = ticks.join();
    if (paper.sign === text) return;
    paper.sign = text;
    paper.sheet?.geometry.dispose();
    paper.sheet?.material.map?.dispose();
    paper.sheet?.removeFromParent();
    paper.sheet = sheet(
      0.86,
      0.8,
      picture(
        0.86,
        0.8,
        (ctx, w, h) => {
          ctx.fillStyle = '#FFFDF4';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#C03A38';
          write(ctx, 'MIR FEHLT', w / 2, 0.16, 0.13, { most: w - 0.1, align: 'center' });
          ticks.forEach((done, n) => {
            const y = 0.27 + n * 0.107;
            ctx.strokeStyle = '#3A4390';
            ctx.lineWidth = 0.014;
            ctx.strokeRect(0.09, y - 0.03, 0.06, 0.06);
            ctx.beginPath();
            for (let x = 0; x <= 0.5; x += 0.02)
              ctx.lineTo(0.22 + x, y + 0.014 * Math.sin(x * 60 + n * 2) + 0.004 * Math.sin(x * 23));
            ctx.stroke();
            if (!done) return;
            ctx.strokeStyle = '#27A05B';
            ctx.lineWidth = 0.026;
            ctx.beginPath();
            ctx.moveTo(0.085, y);
            ctx.lineTo(0.12, y + 0.036);
            ctx.lineTo(0.18, y - 0.05);
            ctx.stroke();
          });
        },
        { scale: 260 },
      ),
      { transparent: false, shade: '#D8D0E6', veil: true },
    );
    paper.sheet.position.z = 0.072;
    holder.add(paper.sheet);
  }

  // The little flag at the mailbox stands up as long as there is something in it.
  const flag = new THREE.Group();
  const cloth = new Kit();
  cloth
    .add(board(0.03, 0.26, 0.02, 0.005), CREAM, { p: [0, 0.13, 0] })
    .add(board(0.13, 0.1, 0.02, 0.005), GOLD, { p: [0.07, 0.22, 0] });
  flag.add(cloth.mesh([0, 0, 0], VEIL));
  const [bx, bz, turn] = BOX;
  flag.position.set(bx + 0.27 * Math.cos(turn), FLOOR + 1.2, bz - 0.27 * Math.sin(turn));
  flag.rotation.order = 'YZX';
  flag.rotation.y = turn;
  group.add(flag);

  scene.add(group);
  group.updateMatrixWorld(true);
  berg.group.traverse((o) => {
    if (o.material === SHARED) o.material = VEIL;
  });
  const steam = smoke(berg.group.localToWorld(V(4.5, 5.9, -1.2)));
  scene.add(steam.group);

  /* ---------------------------------------------------------------- the ground under the feet */

  const at = ([x, z, turned_ = 0]) => ({ x: X + x, z: Z + z, turn: turned_ });
  const terrain = new Terrain({ height: heightAt, inside, rim: 0.7 });
  const front = { x: X, z: Z, turn: TURN };
  terrain.put('ice', {
    boxes: [
      { place: front, x: 0, z: -0.7, w: 4.3, d: 4.05, high: 9.5 },
      { place: front, x: -4.4, z: -1, w: 2.9, d: 2.7, high: 5.6 },
      { place: front, x: 4.5, z: -1.2, w: 2.5, d: 2.4, high: 3.6 },
      { place: at(LIST), x: 0, z: 0, w: 0.62, d: 0.1 },
      { place: at(SLEDGE), x: 0, z: 0, w: 1.05, d: 0.42 },
    ],
    circles: [
      ...[
        [-16.9, 5.9, 1.4],
        [-18.1, 8.6, 0.8],
        [-14.1, 3.3, 1.05],
        [-11.6, 2.5, 0.75],
        [13.4, 11.1, 0.7],
        [-17.7, 18.6, 0.75],
        [12.2, 24.1, 0.75],
        [-8.6, 6.4, 0.8],
        [-7.6, 6.4, 0.8],
        [-18, 13.4, 0.8],
        [-3.4, 21.9, 1],
        [12.6, 17.4, 0.6],
        [...MAST, 0.3],
        [...POST, 0.34],
        [BOX[0], BOX[1], 0.26],
      ].map(([x, z, r]) => ({ x: X + x, z: Z + z, r })),
    ],
  });

  /** What people have brought, by order. */
  const gifts = new Map();
  let shown = '';
  const near = { t: 0, up: 1 };

  return {
    group,
    berg,
    terrain,
    steam,
    boat: SITES.norway.berth,
    /** The sea foams around these: x, z and radius. */
    rounds: [
      [-11, 14.5, 9.2],
      [4.5, 20.5, 8.9],
      [-10, 5.5, 5.6],
      [-14.6, 8, 4.4],
      [9.6, 9.6, 4.9],
      [1, 1, 6.2],
    ].map(([x, z, r]) => ({ x: X + x, z: Z + z, r })),
    /** Looks at the world again: what is on the list, and what has been brought. */
    refresh(state, about, { mail = false } = {}) {
      list(rules.listAt(state, about).orders.map((order) => rules.missingOf(state, order) <= 0));
      near.mail = mail;
      const there = about.lists.flatMap((list) =>
        list.orders.filter((order) => GIFTS[order.id] && filled(state, about, list, order)).map(({ id }) => id),
      );
      const sign = there.join();
      if (sign === shown) return;
      const fresh = shown !== '' || store.world.day > 1;
      shown = sign;
      for (const id of there) {
        if (gifts.has(id)) continue;
        const { at: place, make, high = 0 } = GIFTS[id];
        const own = new Kit();
        make(own);
        const mesh = own.mesh([0, 0, 0], VEIL);
        mesh.position.set(place[0], FLOOR + high, place[1]);
        mesh.rotation.y = place[2];
        group.add(mesh);
        gifts.set(id, { mesh, grow: fresh ? 0 : 1 });
      }
      for (const [id, { mesh }] of gifts)
        if (!there.includes(id)) {
          mesh.removeFromParent();
          mesh.geometry.dispose();
          gifts.delete(id);
        }
      terrain.put('gifts', {
        circles: there.flatMap((id) =>
          GIFTS[id].r ? [{ x: X + GIFTS[id].at[0], z: Z + GIFTS[id].at[1], r: GIFTS[id].r }] : [],
        ),
        boxes: there.flatMap((id) =>
          (GIFTS[id].boxes ?? []).map(([x, z, w, d]) => ({ place: at(GIFTS[id].at), x, z, w, d })),
        ),
      });
    },
    /** look: whom the iceberg looks at. */
    move(t, dt, look, wind) {
      berg.move(dt, look, wind);
      steam.move(t, wind);
      near.up += ((near.mail ? 1 : 0) - near.up) * Math.min(1, dt * 6);
      flag.rotation.x = 0;
      flag.rotation.z = -1.6 * (1 - near.up);
      for (const one of gifts.values()) {
        if (one.grow >= 1) continue;
        one.grow = Math.min(1, one.grow + dt * 2.2);
        const k = one.grow - 1;
        one.mesh.scale.setScalar(Math.max(0.01, 1 + 2.6 * k ** 3 + 1.6 * k ** 2));
      }
    },
    set visible(on) {
      group.visible = on;
      steam.group.visible = on;
    },
    get visible() {
      return group.visible;
    },
  };
}

/** A place on the floe as one in the world. */
export const north = ([x, z]) => ({ x: X + x, z: Z + z });
/** Where one stands to do something, and what it is about. */
export const PLACES = {
  door: north(before(1.3, 4.9)),
  face: { ...north(before(0, 2.6)), r: 3.6, tall: 9 },
  box: north([BOX[0] + 0.95 * Math.sin(BOX[2]), BOX[1] + 0.95 * Math.cos(BOX[2])]),
  mail: { ...north(BOX), r: 0.6, tall: 1.8 },
  list: north([LIST[0] + 1.05 * Math.sin(LIST[2]), LIST[1] + 1.05 * Math.cos(LIST[2])]),
  board: { ...north(LIST), r: 0.9, tall: 1.9 },
  sledge: north([SLEDGE[0] + 1.15 * Math.sin(SLEDGE[2]), SLEDGE[1] + 1.15 * Math.cos(SLEDGE[2])]),
  goods: { ...north(SLEDGE), r: 1.2, tall: 1.3 },
  stand: north(before(2.35, 6.5)),
  mast: { ...north(MAST), r: 0.5, tall: 7 },
  quay: north([9, 5.7]),
  post: north(POST),
  beside: north([9.2, 7.9]),
  guests: north(before(0.8, 7)),
  mate: north(before(-6.3, 6.7)),
  away: north(before(13.5, 13)),
  book: north(before(3.3, 6.7)),
  pages: { ...north(before(3.72, 5.85)), r: 0.5, tall: 1.4 },
};
export const LAND = {
  plots: PLOTS.map(({ x, z, r }) => ({ x: X + x, z: Z + z, r })),
  icicles: SPOTS.icicles.map(north),
  height: heightAt,
};
