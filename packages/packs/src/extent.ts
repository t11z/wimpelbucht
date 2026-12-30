import type { Part, Tones } from './art.ts';
import { type Drawn, draw, type Kit, type Place } from './build.ts';
import { outlineOf, slicesOf } from './outline.ts';
import { type Rock, rockOf, through } from './rock.ts';

/*
 * How far a drawing reaches, counted from its numbers alone. Nothing is built for it: a shape is taken as a few round spots,
 * and whatever lies between them belongs to it as well. That is exact for everything without a dent. So the check knows
 * whether feet stand on the ground and eyes lie on a head, although it has never seen either of them.
 */

export type Vec = readonly [number, number, number];
/** A round spot: its middle, and how far it reaches from there along up to three axes. A corner has none of them. */
export interface Blob {
  at: Vec;
  axes: readonly Vec[];
  /** From wherever that is, it goes on by each of these: to both sides of one axis, or as far around as a spot with several. */
  on?: readonly (readonly Vec[])[];
}
/** A piece without a dent: these spots, and whatever lies between them. */
export type Piece = Blob[];
/** One shape of a drawing, in its place. Something long or round is made of many pieces, each of which goes on where one ends. */
export type Skin = Piece[];

const TAU = Math.PI * 2;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const plus = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec): Vec => times(a, 1 / (Math.hypot(...a) || 1));

const corner = (at: Vec): Blob => ({ at, axes: [] });
const ball = (at: Vec, rx: number, ry = rx, rz = rx): Blob => ({
  at,
  axes: [
    [rx, 0, 0],
    [0, ry, 0],
    [0, 0, rz],
  ],
});

/* ------------------------------------------------------------------ lines */

/** Places on the way from one point of a line to the next. */
const FINE = 14;
/** A place on a soft line: how much of the way lies behind it, where the way leads there, and what is beside it. */
interface Station {
  at: Vec;
  t: number;
  along: Vec;
  side: Vec;
  over: Vec;
}
/** The soft line through these points that the game lays a hose or a ribbon along. */
function lineOf(path: readonly Vec[], closed: boolean): Station[] {
  const count = path.length;
  const point = (n: number): Vec => {
    if (closed) return path[((n % count) + count) % count] as Vec;
    if (n >= 0 && n < count) return path[n] as Vec;
    // Before the beginning and behind the end it goes on straight ahead.
    const [end, inner] = (n < 0 ? [path[0], path[1]] : [path[count - 1], path[count - 2]]) as [Vec, Vec];
    return plus(times(end, 2), inner, -1);
  };
  const line: Vec[] = [];
  let begins: Vec = [0, 0, 0];
  const legs = closed ? count : count - 1;
  for (let n = 0; n < legs; n += 1) {
    const [a, b, c, d] = [point(n - 1), point(n), point(n + 1), point(n + 2)];
    const pace = (p: Vec, q: Vec) => Math.hypot(...plus(p, q, -1)) ** 0.5;
    const two = pace(b, c) < 1e-4 ? 1 : pace(b, c);
    const one = pace(a, b) < 1e-4 ? two : pace(a, b);
    const three = pace(c, d) < 1e-4 ? two : pace(c, d);
    const slope = (p: Vec, q: Vec, r: Vec, first: number, second: number, axis: 0 | 1 | 2) =>
      ((q[axis] - p[axis]) / first - (r[axis] - p[axis]) / (first + second) + (r[axis] - q[axis]) / second) * two;
    const at = (t: number, axis: 0 | 1 | 2) => {
      const [from, to] = [slope(a, b, c, one, two, axis), slope(b, c, d, two, three, axis)];
      const [p, q] = [b[axis], c[axis]];
      return p + from * t + (3 * (q - p) - 2 * from - to) * t ** 2 + (2 * (p - q) + from + to) * t ** 3;
    };
    const place = (t: number): Vec => [at(t, 0), at(t, 1), at(t, 2)];
    for (let i = n ? 1 : 0; i <= FINE; i += 1) line.push(place(i / FINE));
    if (!n) begins = unit(plus(place(0.0001 * legs), place(0), -1));
  }
  const far = [0];
  for (let n = 1; n < line.length; n += 1)
    far.push((far[n - 1] as number) + Math.hypot(...plus(line[n] as Vec, line[n - 1] as Vec, -1)));
  const long = far.at(-1) || 1;
  const last = line.length - 1;
  let side: Vec | null = null;
  return line.map((at, n) => {
    const along = n ? unit(plus(line[Math.min(last, n + 1)] as Vec, line[n - 1] as Vec, -1)) : begins;
    if (!side) {
      // The game begins with the axis that the line has least of.
      const least = along.map(Math.abs).reduce((best, v, i, all) => (v <= (all[best] as number) ? i : best), 0);
      const axis: Vec = [Number(least === 0), Number(least === 1), Number(least === 2)];
      side = cross(along, unit(cross(along, axis)));
    }
    side = unit(plus(side, along, -dot(side, along)));
    return { at, t: (far[n] as number) / long, along, side, over: cross(along, side) };
  });
}

/** Any place on such a line, between two of those that have been counted out. */
function placeOn(line: readonly Station[], t: number): Station {
  const n = Math.max(
    1,
    line.findIndex((one) => one.t >= t),
  );
  const [a, b] = [line[n - 1], line[n]] as [Station, Station];
  const k = (t - a.t) / (b.t - a.t || 1);
  const mix = (of: 'at' | 'along' | 'side' | 'over') => plus(times(a[of], 1 - k), b[of], k);
  return { t, at: mix('at'), along: unit(mix('along')), side: unit(mix('side')), over: unit(mix('over')) };
}
/** The places where the game cuts a hose or a ribbon, which is straight between them. Where those are very many, a few less. */
function cutsOf(line: readonly Station[], { rows = 24, from = 0, to = 1 }: Hose): Station[] {
  if (rows < line.length)
    return Array.from({ length: rows + 1 }, (_, n) => placeOn(line, from + ((to - from) * n) / rows));
  return [placeOn(line, from), ...line.filter(({ t }) => t > from && t < to), placeOn(line, to)];
}

/**
 * Whether a ribbon runs the way it is wide somewhere. It turns over there from one place to the next, and has no width in
 * between.
 */
export function turnsOver(path: readonly Vec[], across: Vec, closed = false): boolean {
  const sides = lineOf(path, closed).map(({ along }) => plus(across, along, -dot(across, along)));
  const least = Math.hypot(...across) * 0.02;
  return sides.some((side, n) => Math.hypot(...side) < least || (n > 0 && dot(side, sides[n - 1] as Vec) < 0));
}

/* ------------------------------------------------------------------ the shapes of the game */

/** Something that goes on from one of these to the next. */
const chain = (all: readonly Piece[]): Skin =>
  all.length < 2 ? [...all] : all.slice(1).map((one, n) => [...(all[n] as Piece), ...one]);

/** A ribbon is so much of an oval, and the rest of a square. */
const OVAL = 0.64;
const KIT: Kit<Skin, Vec> = {
  vector: (x, y, z) => [x, y, z],
  through,
  ball: (rx, ry, rz) => [[ball([0, 0, 0], rx, ry, rz)]],
  slab(w, h, d, round, edge) {
    // Its edges are as round as they should be, or as it has room for, and so are its corners.
    const half = Math.min(w, h) / 2;
    const soft = Math.min(edge, d / 2, half);
    const out = Math.min(Math.max(round, soft + 0.01), half) - soft;
    const [x, y, z] = [w / 2 - soft - out, h / 2 - soft - out, d / 2 - soft];
    const corners: Vec[] = [
      [out, 0, 0],
      [0, out, 0],
    ];
    return [[{ ...ball([0, 0, 0], soft), on: [[[x, 0, 0]], [[0, y, 0]], [[0, 0, z]], corners] }]];
  },
  turned: (profile) =>
    chain(
      profile.map(([r, y]) => [
        {
          at: [0, y, 0],
          axes: [
            [r, 0, 0],
            [0, 0, r],
          ],
        },
      ]),
    ),
  limb: (a, b, ra, rb) => [[ball(a, ra), ball(b, rb)]],
  sweep(path, r, more) {
    const { caps = true, flat = 1, closed = false } = more as Hose;
    const thick =
      typeof r === 'number'
        ? () => r
        : through(
            r.map((_, n) => n / (r.length - 1)),
            r,
          );
    const cuts = cutsOf(lineOf(path, closed), more as Hose);
    return chain(
      cuts.map(({ at, t, side, over, along }, n) => {
        const wide = thick(t);
        const round = caps && (!n || n === cuts.length - 1);
        return [{ at, axes: [times(side, wide * flat), times(over, wide), ...(round ? [times(along, wide)] : [])] }];
      }),
    );
  },
  band(path, wide, thick, across, more) {
    const { closed = false } = more as Hose;
    const [w, d] = [wide, thick].map((one) => (typeof one === 'number' ? () => one : one)) as [Way, Way];
    return chain(
      cutsOf(lineOf(path, closed), more as Hose).map(({ at, t, along }) => {
        const side = unit(plus(across(), along, -dot(across(), along)));
        const [a, b] = [times(side, w(t)), times(cross(side, along), d(t))];
        // Halfway between round and square.
        return [{ at, axes: [times(a, OVAL), times(b, OVAL)], on: [[times(a, 1 - OVAL)], [times(b, 1 - OVAL)]] }];
      }),
    );
  },
  ring(r, thick, seg, _sides, arc) {
    const count = Math.min(24, seg);
    return chain(
      Array.from({ length: count + 1 }, (_, n) => {
        const [x, y] = [Math.cos((arc * n) / count), Math.sin((arc * n) / count)];
        const round: Vec[] = [
          [x * thick, y * thick, 0],
          [0, 0, thick],
        ];
        return [{ at: [x * r, y * r, 0], axes: round }];
      }),
    );
  },
  plate: (path, thick, _edge, fine) =>
    slicesOf(outlineOf(path, fine)).map((slice) =>
      slice.flatMap(([x, y]) => [corner([x, -y, thick / 2]), corner([x, -y, -thick / 2])]),
    ),
  crag(rock) {
    const { sides = 7, fine = 8, rows = 24 } = rock as Net;
    const surface = rockOf(rock as Net);
    // Its corners lie where the game puts them. Of very many the check takes only some.
    const [around, high] = [sides * Math.min(fine, 4), Math.min(rows, 24)];
    return chain(
      Array.from({ length: high + 1 }, (_, n) =>
        Array.from({ length: around }, (_, i) => corner(surface(i / around, n / high))),
      ),
    );
  },
  grid(surface, columns) {
    // What is straight from its beginning to its end has no places in between. Everything else is round there.
    const [first, middle, last] = [0, 0.5, 1].map((v) => surface(0.3, v)) as [Vec, Vec, Vec];
    const straight = Math.hypot(...plus(plus(first, last), middle, -2)) < 1e-6;
    const places = straight ? [0, 1] : Array.from({ length: 9 }, (_, n) => (1 - Math.cos((n / 8) * Math.PI)) / 2);
    return chain(Array.from({ length: columns + 1 }, (_, i) => places.map((v) => corner(surface(i / columns, v)))));
  },
  put(shape, place) {
    const go = placing(place);
    for (const piece of shape) for (const [n, one] of piece.entries()) piece[n] = go(one);
    return shape;
  },
  paint: (shape) => shape,
  tile: (shape) => shape,
};
type Way = (t: number) => number;
interface Net extends Rock {
  fine?: number;
  rows?: number;
}
interface Hose {
  from?: number;
  to?: number;
  rows?: number;
  caps?: boolean;
  flat?: number;
  closed?: boolean;
}

/** Brings all that is part of a shape to its place. It is turned around z first, then around y, then around x, as in the game. */
export function placing({ p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] }: Place): (one: Blob) => Blob {
  const [a, b, c] = r.map(radians) as [number, number, number];
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  const [cc, sc] = [Math.cos(c), Math.sin(c)];
  const go = (at: Vec): Vec => {
    const [x, y, z] = [at[0] * s[0], at[1] * s[1], at[2] * s[2]];
    const [u, v] = [x * cc - y * sc, x * sc + y * cc];
    const w = z * cb - u * sb;
    return [u * cb + z * sb, v * ca - w * sa, v * sa + w * ca];
  };
  return ({ at, axes, on }) => ({
    at: plus(go(at), p),
    axes: axes.map(go),
    ...(on && { on: on.map((some) => some.map(go)) }),
  });
}

/* ------------------------------------------------------------------ a whole drawing */

/** A sheet that stands upright and looks to the front. */
export const sheetOf = (wide: number, high: number): Skin => [
  [-wide / 2, wide / 2].flatMap((x) => [-high / 2, high / 2].map((y) => corner([x, y, 0]))),
];

/** Whoever wants to know how large something is does not care what it is painted with. */
const BLANK: Tones = new Proxy({}, { get: () => ({ light: '#000000', shade: '#000000' }) });

/** All shapes of a drawing where they are as long as nothing moves. */
export function skinsOf(parts: readonly Part[]): Skin[] {
  const still = ({ places, shapes, words, lids, joints }: Drawn<Skin>): Skin[] => {
    const all = [...shapes.values()].flat();
    for (const { words: sheet, places: where } of words) {
      const one = sheetOf(...sheet.size);
      for (const place of where) KIT.put(one, place);
      all.push(one);
    }
    for (const { shape, places: where } of lids) {
      for (const place of where) KIT.put(shape, place);
      all.push(shape);
    }
    all.push(...joints.flatMap(still));
    for (const one of all) for (const place of places) KIT.put(one, place);
    return all;
  };
  return still(draw(KIT, { parts: [...parts] }, BLANK));
}

/** How far a round spot goes in this direction. */
export function farOf({ at, axes, on }: Blob, way: Vec): number {
  let wide = 0;
  for (const axis of axes) wide += dot(axis, way) ** 2;
  let far = dot(at, way) + Math.sqrt(wide);
  if (on)
    for (const some of on) {
      wide = 0;
      for (const axis of some) wide += dot(axis, way) ** 2;
      far += Math.sqrt(wide);
    }
  return far;
}
/** How far a piece goes in this direction, which is as long as 1. */
function far(piece: Piece, way: Vec): number {
  let most = Number.NEGATIVE_INFINITY;
  for (const one of piece) most = Math.max(most, farOf(one, way));
  return most;
}

export interface Extent {
  low: Vec;
  high: Vec;
}
/** The box around all of it. */
export function extentOf(skins: readonly Skin[]): Extent {
  const most = (way: Vec) => Math.max(...skins.map((skin) => Math.max(...skin.map((piece) => far(piece, way)))));
  return {
    low: [-most([-1, 0, 0]), -most([0, -1, 0]), -most([0, 0, -1])],
    high: [most([1, 0, 0]), most([0, 1, 0]), most([0, 0, 1])],
  };
}

/** Whether something is at a place, as far as one can tell from these sides. */
function within(skins: readonly Skin[], sides: readonly Vec[]): (at: Vec) => boolean {
  const hulls = skins.flat().map((piece) => sides.map((side) => far(piece, side)));
  return (at) => {
    const here = sides.map((side) => dot(at, side));
    return hulls.some((hull) => hull.every((most, n) => (here[n] as number) <= most));
  };
}
/** All sides of a picture, and all sides of a thing: first those that boards have, and then as many as fit in between. */
const FLAT = Array.from({ length: 48 }, (_, n): Vec => [Math.cos((n / 48) * TAU), Math.sin((n / 48) * TAU), 0]);
const ROUND = [
  ...[-1, 1].flatMap((s): Vec[] => [
    [s, 0, 0],
    [0, s, 0],
    [0, 0, s],
  ]),
  ...Array.from({ length: 120 }, (_, n): Vec => {
    const y = 1 - (2 * n + 1) / 120;
    const a = n * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)];
  }),
];
/** Whether there is something at this place for whoever looks from the front. */
export function seenFrom(skins: readonly Skin[]): (x: number, y: number) => boolean {
  const there = within(skins, FLAT);
  return (x, y) => there([x, y, 0]);
}
/** Whether this place lies inside of one of the shapes. */
export const fills = (skins: readonly Skin[]): ((at: Vec) => boolean) => within(skins, ROUND);
