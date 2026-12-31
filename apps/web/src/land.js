/*
 * The lie of the land: coastline, heights, ground, sea and sky. Metres; x points east, z south.
 * The sea is in the west, the cape with the lighthouse in the north.
 */
import * as THREE from 'three';
import { BEND_GLSL, grid, ink, paint, toon, world } from './kit.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);

/** Where the sea ends in the west, by z: the cape with the lighthouse, the beach with the jetty, and Fluffi's point. */
function coast(z) {
  const cape = smooth(-20, -33, z) * (1 - smooth(-42, -54, z));
  return -2.6 - 14.5 * cape - 21 * smooth(12, 31, z) + 0.5 * Math.sin(z * 0.45) + 0.22 * Math.sin(z * 1.1 + 1);
}
/** The other sides of the island, as a rounded box around its middle. The bay itself is cut out of its western side. */
export const ISLAND = { x: 28, z: 2.2, rx: 56, rz: 76.2 };
function around(x, z) {
  const [dx, dz] = [x - ISLAND.x, z - ISLAND.z];
  const far = Math.hypot(dx, dz);
  if (far < 1) return ISLAND.rx;
  const a = Math.atan2(dz, dx);
  const ragged = 1 + 0.022 * Math.sin(a * 5 + 0.7) + 0.013 * Math.sin(a * 11 + 2);
  const k = (Math.abs(dx / ISLAND.rx) ** 2.7 + Math.abs(dz / ISLAND.rz) ** 2.7) ** (1 / 2.7);
  return Math.min(ISLAND.rx, far * (ragged / k - 1));
}
/** Distance to the water's edge, positive on land. */
export function fromShore(x, z) {
  const slope = (coast(z + 0.2) - coast(z - 0.2)) / 0.4;
  const west = (x - coast(z)) / Math.sqrt(1 + slope * slope);
  const rest = around(x, z);
  // Where the two coasts meet, the corner is rounded.
  const k = Math.max(0, 6 - Math.abs(west - rest)) / 6;
  return Math.min(west, rest) - k * k * 1.5;
}

/**
 * Where the houses of the players stand: four yards around a green, in the order in which people arrive. Each has
 * room for a house of three fields and for a garden in front of it, and the lanes run around all of that.
 */
export const YARDS = [
  { x: 15, z: 23 },
  { x: 43, z: 23 },
  { x: 15, z: 52.5 },
  { x: 43, z: 52.5 },
];
/** From the middle of a house to the middle of its garden. */
const PLOUGHED = { x: 0.8, z: 12.2 };
/** The garden in front of a house: its middle, half its width and half its depth, and how high it lies. */
export const gardenAt = ({ x, z }) => ({ x: x + PLOUGHED.x, z: z + PLOUGHED.z, wide: 4.9, deep: 2.25, level: 0.5 });

export const PLACES = {
  oven: { x: 10.4, z: -13.4, turn: -0.62 },
  /** Gigi's stand, looking at the way that comes from the jetty. */
  stall: { x: 5.7, z: -13.3, turn: -0.9 },
  gate: { x: 2.6, z: -17.2, width: 7.4 },
  jetty: { x: -1.6, z: -8.6, length: 10.5, ramp: 2.3 },
  tower: { x: -13.2, z: -37.5 },
  bottle: { x: -2.15, z: 0.6 },
  /** The signpost where one comes from the jetty. */
  sign: { x: 5.6, z: -6.2 },
  board: { x: 7, z: -20.4 },
  /** Fluffi's sewing deck. */
  deck: { x: -3.6, z: 5.6 },
  /** Flora sleeps here until her own island is on the chart. */
  tent: { x: 1.7, z: -28.9, turn: -0.35 },
  /** The old lime tree in the middle of the green, with a bench around it. */
  lime: { x: 29.2, z: 41.6 },
};

/** A bench on the beach, looking over the jetty to where the sun goes down. face: the way one looks from it. */
export const BENCH = { x: 0.5, z: -3.1, face: -2.2 };

/** How far a house of three fields reaches from its middle, with a step in front of every door. */
export const LOT = 6.1;
/** The six plots that belong to everybody. r: how far the ground is level. */
export const PLOTS = [
  { x: 14.8, z: 0.4, turn: 0, r: LOT },
  { x: 36.2, z: -0.2, turn: 0, r: LOT },
  { x: 13.6, z: -39, turn: 0, r: LOT },
  { x: 34, z: -41.6, turn: 0, r: LOT },
  { x: 54.6, z: -38.4, turn: 0, r: LOT },
  { x: 24, z: -57.8, turn: 0, r: LOT },
];
/** The houses of those who have always lived here. They take no plot. */
export const HOMES = {
  fluffi: { x: -9.6, z: 33.6, turn: 0, r: 4.7 },
  bodo: { x: 67.4, z: 23.4, turn: 0, r: 5.7 },
  funki: { x: 63, z: 49.6, turn: 0, r: 3.7 },
  bolle: { x: 25.4, z: -17.6, turn: 0, r: 4.7 },
  hugo: { x: 43.8, z: -18.4, turn: 0, r: 4.7 },
  pixel: { x: 62.4, z: -16.8, turn: 0, r: 3.7 },
};

/** The ways, corner by corner. The ground draws them as bends, see bends(). */
const WAYS = [
  // from Fluffi's point along the beach and up to the lighthouse
  [
    [-9.4, 38.6],
    [-3.6, 38.4],
    [0.6, 34.6],
    [2.9, 27.6],
    [2.2, 19.4],
    [1.7, 11.6],
    [2.3, 5.6],
    [2.8, 0],
    [2.7, -6],
    [2.5, -11],
    [2.3, -14],
    [2.6, -17.4],
    [1.6, -22],
    [-2, -27.5],
    [-7.6, -32],
    [-11.4, -35.4],
  ],
  // the plots behind the beach
  [
    [1.7, 11.6],
    [8, 11.8],
    [15, 10.6],
    [28.6, 11.4],
    [36, 9.8],
    [47, 10.8],
    [56.4, 11],
  ],
  // from there over the green to the southern beach. It splits around the old tree.
  [
    [28.6, 11.4],
    [30, 20],
    [29, 30.4],
    [29.4, 35.2],
    [26.2, 38.2],
    [25.4, 41.8],
    [26.4, 45.2],
    [29.2, 48.6],
    [28.6, 58],
    [30.2, 67.6],
    [29.8, 72.2],
  ],
  [
    [29.4, 35.2],
    [32.2, 38.2],
    [33, 41.6],
    [32.2, 45.2],
    [29.2, 48.6],
  ],
  // across the green, from Fluffi's point to the houses in the east
  [
    [-3.6, 38.4],
    [3, 42],
    [13, 41.8],
    [25.4, 41.8],
  ],
  [
    [33, 41.6],
    [44, 41.8],
    [57.4, 41.4],
  ],
  // up to the front of each of the four houses
  [
    [2.9, 27.6],
    [8.6, 31],
    [15.6, 31.2],
  ],
  [
    [29, 30.4],
    [36, 31.4],
    [43.4, 31.2],
  ],
  [
    [28.6, 58],
    [22, 60.6],
    [15, 60.8],
  ],
  [
    [28.6, 58],
    [36, 60.8],
    [43.4, 60.8],
  ],
  // in the east from north to south, with a way to Bodo and one to Funki
  [
    [54.6, -11.6],
    [55.6, 0],
    [56.4, 11],
    [57.6, 21],
    [56.8, 31],
    [57.4, 41.4],
    [56.2, 48],
    [56.4, 54],
  ],
  [
    [56.8, 31],
    [61.6, 31.6],
    [67.4, 30.8],
  ],
  [
    [56.4, 54],
    [59.4, 55.4],
    [63, 55],
  ],
  // the street of the bakery, around its table
  [
    [2.6, -8.8],
    [5.6, -9],
    [9.6, -8.3],
    [13.8, -7.8],
    [18.4, -8.8],
    [25.4, -11.6],
    [35, -11.4],
    [43.8, -12.4],
    [54.6, -11.6],
    [62.4, -12.2],
  ],
  // the hill
  [
    [2.5, -19.6],
    [6, -24.4],
    [13.6, -30],
    [23.4, -32.2],
    [34, -33.2],
    [44.6, -31.4],
    [54.6, -30],
  ],
  [
    [54.6, -30],
    [55.4, -20],
    [54.6, -11.6],
  ],
  [
    [23.4, -32.2],
    [23, -42],
    [24, -50],
  ],
];
/** A line through all corners, without any corner. */
export function bends(corners) {
  const at = (n) => corners[Math.min(corners.length - 1, Math.max(0, n))];
  const out = [corners[0]];
  for (let n = 0; n < corners.length - 1; n += 1) {
    const [a, b, c, d] = [at(n - 1), at(n), at(n + 1), at(n + 2)];
    const parts = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2.4));
    for (let i = 1; i <= parts; i += 1) {
      const t = i / parts;
      out.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3),
        ),
      );
    }
  }
  return out;
}
export const PATHS = WAYS.map(bends);
/** How far it is to the middle of the nearest path. */
export function toPaths(x, z) {
  let best = 99;
  for (const line of PATHS)
    for (let i = 0; i < line.length - 1; i += 1) {
      const [x0, z0] = line[i];
      const [x1, z1] = line[i + 1];
      const t = clamp(((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2));
      best = Math.min(best, Math.hypot(x - x0 - (x1 - x0) * t, z - z0 - (z1 - z0) * t));
    }
  return best;
}

/** A place on the beach, so far from the water: at the western side by its z, at the others by the direction one looks in. */
export function beachAt({ z, look }, off) {
  const [from, step] =
    z === undefined
      ? [
          [ISLAND.x, ISLAND.z],
          [Math.sin(look), Math.cos(look)],
        ]
      : [
          [ISLAND.x - 9, z],
          [-1, 0],
        ];
  let [near, far] = [0, 100];
  for (let n = 0; n < 24; n += 1) {
    const at = (near + far) / 2;
    if (fromShore(from[0] + step[0] * at, from[1] + step[1] * at) > off) near = at;
    else far = at;
  }
  return { x: from[0] + step[0] * near, z: from[1] + step[1] * near };
}
const strands = new Map();
/**
 * The beach as a line around the whole island, so far from the water. at(s): the place after so many metres, counted
 * from the jetty: first south to Fluffi's point, then east, north, and past the lighthouse back again.
 */
export function strand(off) {
  if (strands.has(off)) return strands.get(off);
  const start = Math.atan2(PLACES.jetty.x - ISLAND.x, PLACES.jetty.z - ISLAND.z);
  const points = Array.from({ length: 721 }, (_, n) => beachAt({ look: start + (n / 720) * Math.PI * 2 }, off));
  const far = [0];
  for (let n = 1; n < points.length; n += 1)
    far.push(far[n - 1] + Math.hypot(points[n].x - points[n - 1].x, points[n].z - points[n - 1].z));
  const length = far.at(-1);
  const at = (s) => {
    const goal = ((s % length) + length) % length;
    let n = 1;
    while (far[n] < goal) n += 1;
    const t = (goal - far[n - 1]) / (far[n] - far[n - 1] || 1);
    const [a, b] = [points[n - 1], points[n]];
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  };
  const line = { length, at };
  strands.set(off, line);
  return line;
}

/** The land before anybody has built on it. */
function wild(x, z) {
  const d = fromShore(x, z);
  if (d < 0) return Math.max(-2.4, d * 0.24);
  let h = 0.4 * smooth(0, 6, d) + 0.05 * Math.min(d, 1);
  h += smooth(6, 18, d) * (0.35 + 0.35 * Math.sin(x * 0.23 + 1.1) * Math.cos(z * 0.19));
  h +=
    (4.2 * bump(x, z, 33, -47, 25, 14) +
      2.2 * bump(x, z, 46, -17, 17, 12) +
      2 * bump(x, z, 6, -57, 12, 9) +
      1.5 * bump(x, z, 66, 16, 13, 16)) *
    smooth(0, 9, around(x, z));
  return h + 1.5 * bump(x, z, PLACES.tower.x, PLACES.tower.z, 6.5, 6.5) * smooth(0.5, 4, d);
}

/** Level ground under what is built: x, z, radius, height, and how far the slope beside it reaches. */
const PADS = [
  ...YARDS.map(({ x, z }) => [x, z, 7.6, 0.5, 13]),
  ...YARDS.map(gardenAt).flatMap(({ x, z, level }) => [-2.7, 2.7].map((off) => [x + off, z + 0.7, 3.8, level, 7])),
  [PLACES.oven.x, PLACES.oven.z, 3.22, 0.62, 6.21],
  [PLACES.gate.x, PLACES.gate.z, 3.5, 0.5, 6.75],
  ...PLOTS.map(({ x, z, r }, n) => [x, z, r, n ? wild(x, z) : 0.5, r + 4.4]),
  ...Object.values(HOMES).map(({ x, z, r }) => [x, z, r, wild(x, z), r + 4.6]),
  [PLACES.lime.x, PLACES.lime.z, 4.4, 0.6, 9],
];
function rise(x, z) {
  let h = wild(x, z);
  for (const [px, pz, r, level, end] of PADS) h += (level - h) * (1 - smooth(r, end, Math.hypot(x - px, z - pz)));
  return h;
}

/** The net the ground is drawn with covers the island and a little of the shallow water, with meshes of nine tenths of a metre. */
const NET = (() => {
  const [wide, deep] = [ISLAND.rx * 2 + 8, ISLAND.rz * 2 + 8];
  const [columns, rows] = [Math.round(wide / 0.9), Math.round(deep / 0.9)];
  return { wide, deep, columns, rows, x: ISLAND.x - wide / 2, z: ISLAND.z - deep / 2 };
})();
let knots = null;
/**
 * How high the ground is, exactly as it is drawn: between the knots of the net it is flat. Whatever stands on it would
 * otherwise sink in or hang in the air by some centimetres wherever the slope bends.
 */
export function heightAt(x, z) {
  const { wide, deep, columns, rows } = NET;
  const [u, v] = [((x - NET.x) / wide) * columns, ((z - NET.z) / deep) * rows];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  if (i < 0 || j < 0 || i >= columns || j >= rows) return rise(x, z);
  knots ??= Float32Array.from({ length: (columns + 1) * (rows + 1) }, (_, n) =>
    rise(NET.x + ((n % (columns + 1)) / columns) * wide, NET.z + (Math.floor(n / (columns + 1)) / rows) * deep),
  );
  const at = j * (columns + 1) + i;
  const [s, t] = [u - i, v - j];
  const [b, c] = [knots[at + 1], knots[at + columns + 1]];
  // Each mesh is cut in two from the one corner to the other.
  if (s + t <= 1) return knots[at] + s * (b - knots[at]) + t * (c - knots[at]);
  const e = knots[at + columns + 2];
  return e + (1 - s) * (c - e) + (1 - t) * (b - e);
}
/**
 * Lets a shape follow the ground around the place it stands at: every corner goes up or down as much as the ground does
 * beneath it. What was flat lies on the slope then, and what was upright stays upright.
 */
export function drape(geometry, { x, z, turn = 0 }) {
  const base = heightAt(x, z);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const p = geometry.attributes.position;
  for (let n = 0; n < p.count; n += 1) {
    const [u, v] = [p.getX(n), p.getZ(n)];
    p.setY(n, p.getY(n) + heightAt(x + u * c + v * s, z - u * s + v * c) - base);
  }
  return geometry;
}
/** Lays a thing that is as long as this down on a slope. Its own turn stays free: thing.rotation.y. */
export function lean(thing, height, { x, z, turn = 0 }, long = 0.8) {
  const off = long / 2;
  const [ax, az] = [(height(x + off, z) - height(x - off, z)) / long, (height(x, z + off) - height(x, z - off)) / long];
  thing.rotation.set(-Math.atan(az), turn, Math.atan(ax), 'XZY');
}

/* ------------------------------------------------------------------ the map the ground is painted from */

const SIZE = 208;
const FROM = [ISLAND.x - SIZE / 2, ISLAND.z - SIZE / 2];
const CELLS = 768;
let field = null;

const RAGGED = [
  [1.1, 0, 0.42, 0.6],
  [0.6, 0.6, 1.3, 0],
  [0.35, 1.7, -0.8, 0],
];
/** How far the meadow reaches towards the beach, in and out along its edge. */
export const rim = (x, z) => 5.6 + RAGGED.reduce((sum, [much, a, b, c]) => sum + much * Math.sin(a * x + b * z + c), 0);

/** r: distance to the shore, g: distance to a path, b: distance into the meadow. */
function map() {
  if (field) return field;
  const cell = SIZE / CELLS;
  // The shore is smooth: every third cell is enough, the others lie in between.
  const wide = CELLS / 3 + 2;
  const shore = new Float32Array(wide * wide);
  for (let j = 0; j < wide; j += 1)
    for (let i = 0; i < wide; i += 1)
      shore[j * wide + i] = fromShore(FROM[0] + (i * 3 + 0.5) * cell, FROM[1] + (j * 3 + 0.5) * cell);
  // Only what is close to a path has to know how close.
  const paths = new Float32Array(CELLS * CELLS).fill(20);
  const reach = 3;
  const cellOf = (v, axis) => clamp(Math.round((v - FROM[axis]) / cell - 0.5), 0, CELLS - 1);
  for (const line of PATHS)
    for (let n = 0; n < line.length - 1; n += 1) {
      const [[x0, z0], [x1, z1]] = [line[n], line[n + 1]];
      const [dx, dz] = [x1 - x0, z1 - z0];
      const long = dx * dx + dz * dz || 1;
      for (let j = cellOf(Math.min(z0, z1) - reach, 1); j <= cellOf(Math.max(z0, z1) + reach, 1); j += 1)
        for (let i = cellOf(Math.min(x0, x1) - reach, 0); i <= cellOf(Math.max(x0, x1) + reach, 0); i += 1) {
          const [x, z] = [FROM[0] + (i + 0.5) * cell - x0, FROM[1] + (j + 0.5) * cell - z0];
          const t = clamp((x * dx + z * dz) / long);
          const far = Math.hypot(x - dx * t, z - dz * t);
          const k = j * CELLS + i;
          if (far < paths[k]) paths[k] = far;
        }
    }
  // sin(a + b) from the sines and cosines of its parts, so that no cell needs a sine of its own.
  const waves = RAGGED.map(([much, a, b, c]) => {
    const along = (from, k, off) =>
      Float32Array.from({ length: CELLS * 2 }, (_, n) => {
        const v = (from + ((n >> 1) + 0.5) * cell) * k + off;
        return n % 2 ? Math.cos(v) : Math.sin(v);
      });
    return { much, x: along(FROM[0], a, 0), z: along(FROM[1], b, c) };
  });
  const half = THREE.DataUtils.toHalfFloat;
  const one = half(1);
  const data = new Uint16Array(CELLS * CELLS * 4);
  for (let j = 0; j < CELLS; j += 1)
    for (let i = 0; i < CELLS; i += 1) {
      const at = Math.floor(j / 3) * wide + Math.floor(i / 3);
      const [u, v] = [(i % 3) / 3, (j % 3) / 3];
      const d =
        (shore[at] * (1 - u) + shore[at + 1] * u) * (1 - v) +
        (shore[at + wide] * (1 - u) + shore[at + wide + 1] * u) * v;
      let edge = 5.6;
      for (const { much, x, z } of waves) edge += much * (x[i * 2] * z[j * 2 + 1] + x[i * 2 + 1] * z[j * 2]);
      const k = (j * CELLS + i) * 4;
      data[k] = half(clamp(d, -60, 60));
      data[k + 1] = half(paths[k / 4]);
      data[k + 2] = half(clamp(d - edge, -60, 60));
      data[k + 3] = one;
    }
  field = fieldOf(data, CELLS);
  return field;
}
function fieldOf(data, cells) {
  const texture = new THREE.DataTexture(data, cells, cells, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
/** A field for a small island: zone(x, z) says all three numbers of a place. */
export function charted(zone, [x, z], size, cells = 256) {
  const half = THREE.DataUtils.toHalfFloat;
  const data = new Uint16Array(cells * cells * 4);
  for (let j = 0; j < cells; j += 1)
    for (let i = 0; i < cells; i += 1) {
      const all = zone(x + ((i + 0.5) / cells) * size, z + ((j + 0.5) / cells) * size);
      data.set([...all.map((v) => half(clamp(v, -60, 60))), half(1)], (j * cells + i) * 4);
    }
  return fieldOf(data, cells);
}
/** Is there grass here? For everything that grows. */
export const isMeadow = (x, z, margin = 0.6) => {
  return fromShore(x, z) - rim(x, z) > margin && toPaths(x, z) > 1.2 + margin;
};

const vec = (hex) => {
  const c = ink(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};
/** The colours of the ground, and what lies on it. season.js changes them in the course of the year. */
export const soil = {
  uGreen: { value: new THREE.Color('#93D98F') },
  uGreen2: { value: new THREE.Color('#84D088') },
  uGreenDark: { value: new THREE.Color('#5DBB78') },
  uGreenDark2: { value: new THREE.Color('#54B06F') },
  uHem: { value: new THREE.Color('#5DBB78') },
  uHemDark: { value: new THREE.Color('#3D9467') },
  uPath: { value: new THREE.Color('#F1DAA8') },
  uPathDark: { value: new THREE.Color('#D6BA84') },
  /** Fallen leaves or petals: how many, and their colours. */
  uLitter: { value: 0 },
  uLitterA: { value: new THREE.Color('#EA8A35') },
  uLitterB: { value: new THREE.Color('#F2B632') },
};
/** The colours of a beach: dry sand, the ripples drawn on it, and the wet sand along the water. They stay as they are. */
const beach = {
  uSand: { value: new THREE.Color('#F8E6BE') },
  uSandDark: { value: new THREE.Color('#E0C693') },
  uRipple: { value: new THREE.Color('#E9D09B') },
  uRippleDark: { value: new THREE.Color('#CDAF7B') },
  uWet: { value: new THREE.Color('#E2C690') },
  uWetDark: { value: new THREE.Color('#C8A973') },
  /** Something in the grass that glows by itself: how much of it, and its colour. */
  uGlimmer: { value: 0 },
  uGlim: { value: new THREE.Color('#FFFFFF') },
};
export const HASH = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float edge(float at, float v) { float w = fwidth(v) + 0.004; return smoothstep(at - w, at + w, v); }
`;

const MEADOW = /* glsl */ `
    vec2 at = vWorld.xz;
    vec3 zone = texture2D(uField, (at - uFieldAt.xy) / uFieldAt.z).rgb;
    // Dry sand, with a few drawn ripples.
    lightTone = uSand; darkTone = uSandDark;
    vec2 cell = floor(at * vec2(0.55, 0.9)); vec2 in1 = fract(at * vec2(0.55, 0.9)) - 0.5;
    float r1 = hash(cell);
    float ripple = step(0.72, r1) * (1.0 - edge(0.030, abs(in1.y + 0.10 * sin(in1.x * 7.0 + r1 * 9.0)))) * (1.0 - edge(0.26, abs(in1.x)));
    lightTone = mix(lightTone, uRipple, ripple); darkTone = mix(darkTone, uRippleDark, ripple);
    // Wet sand along the water. Its border breathes with the waves.
    float wash = 0.28 * sin(uTime * 0.8 + at.y * 0.35) + 0.12 * sin(at.y * 1.9);
    float wet = 1.0 - edge(1.25 + wash, zone.r);
    lightTone = mix(lightTone, uWet, wet); darkTone = mix(darkTone, uWetDark, wet);
    // The foam runs up the sand. It also hides the line where the nets of land and sea meet.
    float foam = 1.0 - edge(0.66 + 0.4 * wash, zone.r);
    lightTone = mix(lightTone, vec3(1.0), foam); darkTone = mix(darkTone, ${vec('#D9DDF0')}, foam);
    // The meadow, edged with a darker line like a cut sheet of paper.
    float grass = edge(0.0, zone.b); float inner = edge(0.20, zone.b);
    vec2 big = floor(at * 0.19); float patchy = sin(at.x * 0.42 + 1.7 * sin(at.y * 0.23)) * sin(at.y * 0.37 + 1.3 * sin(at.x * 0.19));
    vec3 green = mix(uGreen, uGreen2, edge(0.28, patchy));
    vec3 greenDark = mix(uGreenDark, uGreenDark2, edge(0.28, patchy));
    lightTone = mix(lightTone, mix(uHem, green, inner), grass);
    darkTone = mix(darkTone, mix(uHemDark, greenDark, inner), grass);
    // Paths through the meadow.
    float path = (1.0 - edge(0.95 + 0.14 * sin(at.y * 1.3) + 0.10 * sin(at.x * 2.1 + at.y), zone.g)) * grass;
    float hem = (1.0 - edge(1.12 + 0.14 * sin(at.y * 1.3) + 0.10 * sin(at.x * 2.1 + at.y), zone.g)) * grass;
    lightTone = mix(lightTone, uHem, hem); darkTone = mix(darkTone, uHemDark, hem);
    lightTone = mix(lightTone, uPath, path); darkTone = mix(darkTone, uPathDark, path);
    // Leaves that have fallen, one to a cell of a loose net.
    if (uLitter > 0.0) {
      for (int n = 0; n < 2; n++) {
        vec2 net = at * (n == 0 ? 1.25 : 1.05) + float(n) * 7.3; vec2 c = floor(net); vec2 q = fract(net) - 0.5; float r = hash(c + 31.0);
        q -= (vec2(hash(c + 5.0), hash(c + 9.0)) - 0.5) * 0.55; float a = r * 43.0; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
        float leaf = (1.0 - edge(1.0, length(q / vec2(0.135, 0.075 * (1.2 + 1.4 * q.x))))) * step(1.0 - uLitter, fract(r * 17.0)) * edge(-1.5, zone.b);
        vec3 tint = mix(uLitterA, uLitterB, step(0.5, fract(r * 5.0)));
        lightTone = mix(lightTone, tint, leaf); darkTone = mix(darkTone, tint * vec3(0.70, 0.66, 0.74), leaf);
      }
    }
    // Small lights in the grass, one to a cell of a loose net at most. Each has its own time to breathe.
    if (uGlimmer > 0.0) {
      vec2 net = at * 1.3; vec2 c = floor(net); vec2 q = fract(net) - 0.5; float r = hash(c + 17.0);
      q -= (vec2(hash(c + 3.0), hash(c + 8.0)) - 0.5) * 0.66;
      float light = (1.0 - edge(0.035 + 0.035 * fract(r * 9.0), length(q))) * step(1.0 - 0.4 * uGlimmer, r) * edge(0.7, zone.b) * edge(1.4, zone.g);
      lightTone = mix(lightTone, uGlim, light); darkTone = mix(darkTone, uGlim, light);
      glow = max(glow, light * (0.62 + 0.38 * sin(uTime * (0.5 + fract(r * 23.0)) + r * 40.0)));
    }
    // Snow comes in patches, stays longest on the meadow, and is trodden down on the paths. The sea licks it off the beach.
    if (uSnow > 0.0) {
      float heap = 0.5 + 0.34 * patchy + 0.10 * sin(at.x * 1.7 + 2.0 * sin(at.y * 0.9)) * sin(at.y * 2.1 + sin(at.x)) + 0.03 * sin(at.x * 5.1) * sin(at.y * 4.7);
      float trodden = (1.0 - smoothstep(0.25, 1.5, zone.g + 0.22 * sin(at.x * 1.1 + 1.3 * sin(at.y * 0.8)))) * smoothstep(-1.2, 0.6, zone.b);
      float bar = 1.12 - 1.18 * uSnow + 0.30 * (1.0 - smoothstep(-1.0, 0.6, zone.b)) + 0.74 * trodden;
      float white = edge(bar, heap) * edge(2.5 + wash, zone.r); float rim = edge(bar + 0.028, heap) * edge(2.7 + wash, zone.r);
      vec3 snow = mix(${vec('#FBFCFF')}, ${vec('#EEF4FE')}, edge(0.2, sin(at.x * 0.33 + 1.1 * sin(at.y * 0.4)) * sin(at.y * 0.29 + 2.0)));
      lightTone = mix(lightTone, mix(${vec('#D3E0F7')}, snow, rim), white); darkTone = mix(darkTone, mix(${vec('#AFC0E6')}, ${vec('#C3D2F2')}, rim), white);
    }
`;
/**
 * What a meadow by the sea is painted with. field: a texture that says for every place how far it is to the shore (r) and to
 * a path (g), and how far one is in the meadow (b). from, size: the square it covers, in metres. own: whatever of "soil" and
 * "beach" is different there.
 */
export const meadow = (field, [x, z], size, own = {}) =>
  toon({
    uniforms: {
      uField: { value: field },
      uFieldAt: { value: new THREE.Vector3(x, z, size) },
      ...beach,
      ...soil,
      ...own,
    },
    tones: {
      key: 'ground',
      head: `uniform sampler2D uField; uniform vec3 uFieldAt; uniform vec3 uGreen; uniform vec3 uGreen2; uniform vec3 uGreenDark; uniform vec3 uGreenDark2; uniform vec3 uHem; uniform vec3 uHemDark;
        uniform vec3 uPath; uniform vec3 uPathDark; uniform float uLitter; uniform vec3 uLitterA; uniform vec3 uLitterB;
        uniform vec3 uSand; uniform vec3 uSandDark; uniform vec3 uRipple; uniform vec3 uRippleDark; uniform vec3 uWet; uniform vec3 uWetDark; uniform float uGlimmer; uniform vec3 uGlim; ${HASH}`,
      body: MEADOW,
    },
  });
export function ground() {
  const geometry = grid(
    (u, v) => {
      const [x, z] = [NET.x + u * NET.wide, NET.z + v * NET.deep];
      return new THREE.Vector3(x, rise(x, z), z);
    },
    NET.columns,
    NET.rows,
    { inside: true, exact: true },
  );
  paint(geometry, ['#FFFFFF']);
  const material = meadow(map(), FROM, SIZE);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ sea */

export const sky = {
  uTop: { value: new THREE.Color('#6FBFFF') },
  uBottom: { value: new THREE.Color('#D6EFFF') },
  uSun: { value: new THREE.Color('#FFD24A') },
  uSunAt: { value: new THREE.Vector3(-0.62, 0.24, -0.75).normalize() },
  uSea: { value: new THREE.Color('#58B8E0') },
  uDeep: { value: new THREE.Color('#3F9FD0') },
  uShallow: { value: new THREE.Color('#9BE0EC') },
  uStars: { value: 0 },
  /** How much there is of the sun, or of the moon. */
  uDisc: { value: 1 },
  /** Clouds hide the sun and the stars, fog hides everything, and rain draws rings on the water. */
  uCover: { value: 0 },
  uFog: { value: 0 },
  uRain: { value: 0 },
};

/** Round islands that lie out at sea: x, z and radius. The water gets shallow and foams around them. */
export const isles = { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 9999, 0)) };

/** How far the boat has been carried from one edge of the world to the other. The waves must not notice. */
export const slip = { value: new THREE.Vector2(0, 0) };

export function sea() {
  const geometry = new THREE.PlaneGeometry(260, 260, 84, 84).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...world, ...sky, uField: { value: map() }, uIsles: isles, uSlip: slip },
    vertexShader: /* glsl */ `
      ${BEND_GLSL}
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(bend(w.xyz), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uField; uniform float uTime; uniform vec3 uSea; uniform vec3 uDeep; uniform vec3 uShallow;
      uniform vec3 uAir; uniform vec3 uFocus; uniform float uAirFrom; uniform float uAirTo; uniform vec3 uLit; uniform float uWind;
      uniform vec3 uIsles[8]; uniform vec2 uSlip; uniform float uRain; uniform float uFog;
      varying vec3 vWorld;
      ${HASH}
      // One short wave as it is drawn in the harbour: two small arcs with round ends.
      float stroke(vec2 p, float size, float seed, float much) {
        vec2 c = floor(p / size); vec2 q = fract(p / size) - 0.5;
        float r = hash(c + seed);
        q += (vec2(hash(c + seed + 3.1), hash(c + seed + 7.7)) - 0.5) * 0.35;
        float shown = smoothstep(0.15, 0.6, sin(uTime * (0.5 + r * 0.5) + r * 40.0)) * much;
        float y = q.y - 0.018 * sin(q.x * 34.0);
        float line = (1.0 - edge(0.011, abs(y))) * (1.0 - edge(0.17 * shown, abs(q.x)));
        return step(0.45, r) * line * step(0.02, shown);
      }
      void main() {
        vec2 at = vWorld.xz;
        // The same place, counted on over the edges of the chart. All patterns follow it, so that they go on there.
        vec2 on = at + uSlip;
        vec2 uv = (at - vec2(${FROM[0].toFixed(1)}, ${FROM[1].toFixed(1)})) / ${SIZE.toFixed(1)};
        float off = -texture2D(uField, clamp(uv, 0.002, 0.998)).r;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) off = 40.0;
        for (int i = 0; i < 8; i++) {
          vec2 to = at - uIsles[i].xy;
          off = min(off, length(to) - uIsles[i].z + 0.22 * sin(atan(to.y, to.x) * 5.0 + float(i) * 2.0));
        }
        float swell = 0.28 * sin(uTime * 0.8 + on.y * 0.35) + 0.12 * sin(on.y * 1.9 + uTime * 0.5) + 0.06 * sin(on.y * 4.7 - uTime);
        vec3 color = uShallow;
        color = mix(color, uSea, edge(1.9 + swell * 1.6, off));
        color = mix(color, uDeep, edge(9.5 + 1.6 * sin(on.y * 0.24 + uTime * 0.13) + 0.8 * sin(on.y * 0.6 + on.x * 0.3), off));
        // Waves lie across the view, wherever one looks from. Lengthwise they would be zigzags.
        vec2 away = abs(normalize(at - cameraPosition.xz));
        float across = smoothstep(0.55, 0.84, away.y); float along = smoothstep(0.55, 0.84, away.x);
        vec2 drift = uTime * vec2(0.10, 0.03) * uWind; float white = 0.0;
        if (across > 0.0) white = max(stroke(on + drift, 3.4, 0.0, across), stroke(on * vec2(1.0, 0.9) + 20.0, 5.2, 11.0, across));
        if (along > 0.0) white = max(white, max(stroke(on.yx + drift, 3.4, 5.0, along), stroke(on.yx * vec2(1.0, 0.9) + 20.0, 5.2, 17.0, along)));
        color = mix(color, vec3(1.0), white * 0.72);
        if (uRain > 0.02) {
          float close = 1.0 - smoothstep(16.0, 34.0, distance(at, cameraPosition.xz));
          for (int n = 0; n < 2; n++) {
            vec2 net = on * (n == 0 ? 1.3 : 0.9) + float(n) * 5.7; vec2 c = floor(net); float r = hash(c + 3.0 + float(n)); float age = fract(uTime * (0.8 + 0.5 * r) + r * 9.0);
            vec2 q = fract(net) - 0.5 - (vec2(hash(c + 2.0), hash(c + 4.0)) - 0.5) * 0.4;
            color = mix(color, vec3(1.0), (1.0 - edge(0.016, abs(length(q) - 0.03 - age * 0.25))) * (1.0 - age) * step(1.0 - uRain, fract(r * 13.0)) * close * 0.75);
          }
        }
        // Foam: a broad hem at the edge and a thin line that runs ahead of it.
        float hem = 0.42 + swell;
        float foam = 1.0 - edge(hem, off);
        float line = edge(hem + 0.40, off) * (1.0 - edge(hem + 0.50 + 0.05 * sin(on.y * 3.1), off));
        color = mix(color, vec3(1.0), max(foam, line * 0.85));
        color *= uLit;
        float air = smoothstep(uAirFrom * mix(1.0, 0.25, uFog), uAirTo * mix(1.5, 0.32, uFog), distance(at, uFocus.xz));
        gl_FragColor = vec4(mix(color, uAir, air * mix(0.75, 1.0, uFog)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0.02;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ sky */

/** What one sees above the horizon in a direction. Whoever uses it needs the uniforms of the sky, uTime and uAir. */
export const HEAVEN = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uSun; uniform vec3 uSunAt; uniform float uStars; uniform float uTime;
  uniform float uDisc; uniform float uCover; uniform float uFog; uniform vec3 uAir;
  ${HASH}
  vec3 heaven(vec3 d) {
    vec3 color = mix(uBottom, uTop, smoothstep(-0.16, 0.40, d.y));
    float a = acos(clamp(dot(d, uSunAt), -1.0, 1.0));
    float thin = fwidth(a);
    color = mix(color, mix(color, mix(uSun, vec3(1.0), 0.55), 0.42), (1.0 - smoothstep(-thin, thin, a - 0.092)) * uDisc * (1.0 - uCover));
    color = mix(color, uSun, (1.0 - smoothstep(-thin, thin, a - 0.062)) * uDisc * (1.0 - uCover));
    // Stars sit on a rough net of directions.
    vec2 net = vec2(atan(d.x, d.z) * 25.0, d.y * 32.0); vec2 c = floor(net); vec2 q = fract(net) - 0.5;
    float r = hash(c); q += (vec2(hash(c + 5.0), hash(c + 9.0)) - 0.5) * 0.7;
    float star = step(0.76, r) * (1.0 - smoothstep(0.7, 1.0, length(q * vec2(1.0, 0.8)) / (0.03 + 0.06 * fract(r * 7.0)))) * (0.6 + 0.4 * sin(uTime * 1.6 + r * 50.0));
    color = mix(color, vec3(1.0), star * uStars * (1.0 - uCover) * smoothstep(0.03, 0.22, d.y));
    return mix(color, uAir, uFog * (1.0 - 0.4 * smoothstep(0.2, 0.9, d.y)));
  }`;

export function heaven() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { ...sky, uTime: world.uTime, uAir: world.uAir },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${HEAVEN}
      void main() {
        gl_FragColor = vec4(heaven(normalize(vDir)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return mesh;
}
