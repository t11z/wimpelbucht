/*
 * Builds a house from its plan. A border, a floor or a roof is one piece made of drawn parts; which parts
 * these are follows from the state of the border and from what lies behind it. The same plan always gives
 * the same house, down to the last flower box.
 */
import * as THREE from 'three';
import { Body, ball, grid, limb, mend, put, quality, ring, slab, sweep, turned } from '../kit.js';
import { Pile, WEAVE as W } from './cloth.js';
import { floorOf, paperOf, windowsOf } from './defaults.js';
import { COVERS, DOORS, FIXED, FLOORS, PAPERS, TILES, TRIMS, WALLS } from './looks.js';
import { around, BORDERS, field, keyOf, LEVELS, N, OPEN, parse, roomKey, SHUT, sidesOf, WAY } from './plan.js';
import { coverOf, EAVES, H, R, roofsOf, SIDES, spot, stairCorner, stairUp, T, VERGE } from './shape.js';
import { placeOf, THINGS } from './things.js';

const TAU = Math.PI * 2;
const HALF = R / 2;
/** Outer and inner face of a wall. */
const OUT = T / 2;

/* ------------------------------------------------------------------ shapes, each made only once */

/** A house far away follows the same rules, but it is put together from fewer and plainer shapes. */
let far = false;
const made = { near: new Map(), far: new Map() };
const once = (key, make) => {
  const shelf = far ? made.far : made.near;
  let value = shelf.get(key);
  if (value === undefined) shelf.set(key, (value = make()));
  return value;
};
const block = (w, h, d) => new THREE.BoxGeometry(w, h, d).deleteAttribute('uv');
const board = (w, h, d, p = [0, 0, 0], r = [0, 0, 0], edge = 0.018) =>
  put(far ? block(w, h, d) : slab(w, h, d, edge * 1.5, edge, 1, 1), { p, r });
/** A round bar between two places. */
const bar = (a, b, r) => {
  if (!far) return limb(a, b, r, r, 8);
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const rod = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 6, 1).deleteAttribute('uv');
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
  return rod.applyQuaternion(turn).translate(...p.add(q).multiplyScalar(0.5));
};
const bud = (rx, ry, rz, seg) => ball(rx, ry, rz, far ? 5 : seg);

/** The outline of an opening: a rectangle, an arch or a circle. x is its middle, y its lower edge. */
function trace(o, grow = 0, path = new THREE.Shape()) {
  const w = o.w / 2 + grow;
  const low = o.y - grow;
  if (o.form === 'round') {
    path.absarc(o.x, o.y + o.h / 2, o.h / 2 + grow, 0, TAU, false);
    return path;
  }
  path.moveTo(o.x - w, low);
  path.lineTo(o.x + w, low);
  if (o.form === 'arch') {
    const rise = o.rise ?? o.w / 2;
    path.absellipse(o.x, o.y + o.h - rise, w, rise + grow, 0, Math.PI, false, 0);
  } else {
    const high = o.y + o.h + grow;
    const r = 0.04 + grow * 0.6;
    path.lineTo(o.x + w, high - r);
    path.quadraticCurveTo(o.x + w, high, o.x + w - r, high);
    path.lineTo(o.x - w + r, high);
    path.quadraticCurveTo(o.x - w, high, o.x - w, high - r);
  }
  path.closePath();
  return path;
}
const hole = (o, grow = 0) => trace(o, grow, new THREE.Path());
/**
 * A wall opens a little wider than the frame that sits in it. With the same outline both would lie in one
 * plane there, and for every pixel it would be chance which of them is in front: that flickers.
 */
const GAP = 0.03;
/** At the foot of a door the threshold covers the wall, so the opening does not get lower. */
const opening = (o) => hole(o.y > 0.1 ? o : { ...o, y: o.y + GAP, h: o.h - GAP }, GAP);

/** A flat shape made thick, from z0 to z1. */
function solid(shape, z0, z1, bevel = 0, seg = 9) {
  if (far) [bevel, seg] = [0, Math.min(seg, 4)];
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, z1 - z0 - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: seg,
  });
  geometry.deleteAttribute('uv');
  geometry.translate(0, 0, z0 + bevel);
  return mend(geometry);
}
const polygon = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const signOf = (list) => list.map((o) => `${o.form}${o.x},${o.y},${o.w},${o.h},${o.rise ?? ''}`).join(';');

/** A sheet of wall with its openings. */
function panel(holes, z0, z1, y0, y1 = H, x0 = -HALF, x1 = HALF) {
  return once(`panel${[z0, z1, y0, y1, x0, x1].join()}|${signOf(holes)}`, () => {
    const shape = polygon([
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ]);
    for (const o of holes) shape.holes.push(opening(o));
    return openEnds(solid(shape, z0, z1), x0, x1);
  });
}
/** Drops the faces nobody may see: where a wall meets the next one, and between its two sheets. */
function openEnds(geometry, x0, x1) {
  const p = geometry.attributes.position.array;
  const n = geometry.attributes.normal.array;
  const keep = [];
  for (let i = 0; i < p.length; i += 9) {
    const ends = [x0, x1].some((x) => [0, 3, 6].every((o) => Math.abs(p[i + o] - x) < 1e-5));
    const middle = [2, 5, 8].every((o) => Math.abs(p[i + o]) < 1e-5);
    if (!ends && !middle) keep.push(i);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, from] of [
    ['position', p],
    ['normal', n],
  ]) {
    const array = new Float32Array(keep.length * 9);
    keep.forEach((i, m) => array.set(from.subarray(i, i + 9), m * 9));
    out.setAttribute(name, new THREE.BufferAttribute(array, 3));
  }
  return out;
}

/* ------------------------------------------------------------------ parts: lists of [shape, role] */

function windowParts(o, { bars = [1, 1], shutters = false, flowers = false, sill = true, frame = 0.1 } = {}) {
  return once(`window${signOf([o])}|${bars}|${shutters}|${flowers}|${sill}|${frame}`, () => {
    const parts = [];
    const rim = trace(o, frame);
    rim.holes.push(hole(o));
    parts.push([solid(rim, -OUT - 0.04, OUT + 0.05, 0.016), 'trim']);
    parts.push([solid(trace(o, 0.02), -0.03, 0.03), 'glass']);
    for (let n = 1; n <= bars[0]; n += 1)
      parts.push([
        board(0.05, o.h + 0.02, 0.12, [o.x - o.w / 2 + (o.w * n) / (bars[0] + 1), o.y + o.h / 2, 0], [0, 0, 0], 0.01),
        'trim',
      ]);
    const cross = o.form === 'arch' ? o.y + o.h - (o.rise ?? o.w / 2) : o.y + o.h / 2;
    if (bars[1]) parts.push([board(o.w + 0.02, 0.05, 0.12, [o.x, cross, 0], [0, 0, 0], 0.01), 'trim']);
    // The slanting light of a drawn pane.
    const pane = o.w / (bars[0] + 1);
    const s = Math.min(1, pane / 0.55);
    for (const [dx, l] of [
      [-0.05, 0.3],
      [0.05, 0.17],
    ])
      parts.push([
        board(
          0.045 * s,
          l * s,
          0.008,
          [o.x - o.w / 2 + pane * 0.5 + dx * s, o.y + o.h * 0.68, 0.036],
          [0, 0, -32],
          0.003,
        ),
        'shine',
      ]);
    if (sill && o.form !== 'round')
      parts.push([board(o.w + frame * 2 + 0.16, 0.08, 0.2, [o.x, o.y - frame - 0.01, OUT + 0.07]), 'trim']);
    if (shutters) {
      const w = Math.min(0.5, o.w / 2);
      for (const side of [-1, 1]) {
        const x = o.x + side * (o.w / 2 + frame + 0.02 + w / 2);
        const leaf = trace({ form: 'rect', x, y: o.y - 0.04, w, h: o.h + 0.08 });
        const [hx, hy, a] = [x, o.y + o.h * 0.74, 0.075];
        const heart = new THREE.Path();
        heart.moveTo(hx, hy - a * 1.15);
        heart.bezierCurveTo(hx + a * 1.9, hy + a * 0.35, hx + a * 0.9, hy + a * 1.5, hx, hy + a * 0.55);
        heart.bezierCurveTo(hx - a * 0.9, hy + a * 1.5, hx - a * 1.9, hy + a * 0.35, hx, hy - a * 1.15);
        leaf.holes.push(heart);
        parts.push([solid(leaf, OUT, OUT + 0.055, 0.012, 6), 'shutter']);
        parts.push([board(w * 0.9, 0.055, 0.03, [x, o.y + 0.12, OUT + 0.06], [0, 0, 0], 0.008), 'shutter']);
        parts.push([board(w * 0.9, 0.055, 0.03, [x, o.y + o.h * 0.5, OUT + 0.06], [0, 0, 0], 0.008), 'shutter']);
      }
    }
    if (flowers) {
      const w = o.w + 0.12;
      const y = o.y - frame - 0.16;
      parts.push([board(w, 0.19, 0.22, [o.x, y, OUT + 0.15], [0, 0, 0], 0.025), 'box']);
      const n = Math.max(3, Math.round(w / (far ? 0.3 : 0.17)));
      for (let i = 0; i < n; i += 1) {
        const x = o.x - w / 2 + (w / n) * (i + 0.5);
        const up = ((i * 37) % 11) / 11;
        parts.push([put(bud(far ? 0.16 : 0.1, 0.085, 0.095, 8), { p: [x, y + 0.12, OUT + 0.16] }), 'leaf']);
        parts.push([
          put(bud(0.058, 0.055, 0.058, 8), { p: [x + 0.015, y + 0.19 + up * 0.07, OUT + 0.2 - up * 0.05] }),
          ['bloom1', 'bloom2', 'bloom3'][i % 3],
        ]);
        parts.push([
          put(bud(0.045, 0.042, 0.045, 8), { p: [x - 0.05, y + 0.12 + up * 0.05, OUT + 0.25] }),
          ['bloom3', 'bloom1', 'bloom2'][i % 3],
        ]);
      }
    }
    return parts;
  });
}

const DOOR = { form: 'arch', x: 0, y: 0, w: 1.16, h: 2.14, rise: 0.46 };
const SMALL = [-1, 1].map((s) => ({ form: 'arch', x: s * 1.24, y: 1.02, w: 0.46, h: 0.86, rise: 0.23 }));
const FRENCH = { form: 'rect', x: 0, y: 0, w: 1.34, h: 2.12 };
const TALL = [-1, 1].map((s) => ({ form: 'rect', x: s * 1.26, y: 0.86, w: 0.44, h: 1.24 }));
const ARCH = { form: 'arch', x: 0, y: 0, w: 1.56, h: 2.24, rise: 0.78 };
const BAY = { form: 'rect', x: 0, y: 0.5, w: 1.84, h: 1.6 };

/** The frame of an opening that stands on the floor: its lower bar is the threshold. */
function casing(o, wide, z0, z1) {
  const rim = trace({ ...o, y: o.y - 0.05, h: o.h + 0.05 }, 0);
  const outer = new THREE.Shape();
  const w = o.w / 2 + wide;
  outer.moveTo(-w, -0.05);
  outer.lineTo(w, -0.05);
  if (o.form === 'arch') outer.absellipse(0, o.h - o.rise, w, o.rise + wide, 0, Math.PI, false, 0);
  else {
    outer.lineTo(w, o.h + wide);
    outer.lineTo(-w, o.h + wide);
  }
  outer.closePath();
  rim.curves.length = 0;
  outer.holes.push(hole({ ...o, y: 0.012, h: o.h - 0.012 }));
  return solid(outer, z0, z1, 0.016);
}

/** What stays where it is: the frame, and the lamp over the door. */
const doorParts = () =>
  once('door', () => [
    [casing(DOOR, 0.14, -OUT - 0.04, OUT + 0.06), 'trim'],
    [limb([0, 2.5, OUT], [0, 2.5, OUT + 0.24], 0.018, 0.018, 6), 'iron'],
    [put(ball(0.085, 0.1, 0.085, 12), { p: [0, 2.37, OUT + 0.24] }), 'lamp'],
    [
      put(
        turned(
          [
            [0, 0],
            [0.115, 0],
            [0.04, 0.075],
            [0, 0.08],
          ],
          12,
        ),
        { p: [0, 2.43, OUT + 0.24] },
      ),
      'iron',
    ],
  ]);
/** The leaf, which turns around its left edge. */
const leafParts = () =>
  once('leaf', () => {
    const parts = [[solid(trace(DOOR), -0.035, 0.045, 0.01), 'door']];
    for (const z of [0.05, -0.04]) {
      const back = z < 0;
      const eye = new THREE.Shape().absarc(0, 1.52, 0.235, 0, TAU, false);
      eye.holes.push(new THREE.Path().absarc(0, 1.52, 0.17, 0, TAU, false));
      parts.push([solid(eye, back ? z - 0.035 : z, back ? z : z + 0.035, 0.008, 14), 'trim']);
      parts.push([
        solid(
          new THREE.Shape().absarc(0, 1.52, 0.18, 0, TAU, false),
          back ? z - 0.016 : z,
          back ? z : z + 0.016,
          0,
          14,
        ),
        'glass',
      ]);
      for (const y of [0.34, 0.98])
        parts.push([
          board(DOOR.w - 0.08, 0.1, 0.03, [0, y, back ? z - 0.014 : z + 0.014], [0, 0, 0], 0.008),
          'doorDark',
        ]);
      parts.push([put(ball(0.052, 0.052, 0.045, 10), { p: [0.42, 1.12, back ? z - 0.05 : z + 0.05] }), 'knob']);
    }
    return parts;
  });

const frenchParts = () => once('french', () => [[casing(FRENCH, 0.12, -OUT - 0.04, OUT + 0.05), 'trim']]);
/** One of the two wings of a glass door. side -1 hangs left, 1 right. */
const wingParts = (side) =>
  once(`wing${side}`, () => {
    const w = FRENCH.w / 2 - 0.004;
    const x = side * (w / 2 + 0.004);
    const parts = [[board(w, FRENCH.h - 0.02, 0.05, [x, FRENCH.h / 2, 0], [0, 0, 0], 0.004), 'glass']];
    parts.push(
      [board(0.065, FRENCH.h, 0.1, [side * 0.0365, FRENCH.h / 2, 0], [0, 0, 0], 0.012), 'trim'],
      [board(0.045, FRENCH.h, 0.09, [side * (w - 0.02), FRENCH.h / 2, 0], [0, 0, 0], 0.01), 'trim'],
    );
    for (const y of [0.16, 0.82, 1.48])
      parts.push([board(w - 0.05, y < 0.3 ? 0.32 : 0.05, 0.095, [x, y, 0], [0, 0, 0], 0.01), 'trim']);
    parts.push([board(0.05, 0.34, 0.008, [side < 0 ? -0.36 : 0.3, 1.76, 0.03], [0, 0, -32], 0.003), 'shine']);
    for (const z of [-0.07, 0.07])
      parts.push([put(ball(0.035, 0.035, 0.035, 8), { p: [side * 0.07, 1.05, z] }), 'knob']);
    return parts;
  });

const archParts = () => once('arch', () => [[casing(ARCH, 0.13, -OUT - 0.035, OUT + 0.035), 'trim']]);

/** A curved brace in the corner under a beam. side -1 sits left, 1 right. */
const brace = (side, x, y, size, z, thick = 0.12) => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-side * size, 0);
  shape.quadraticCurveTo(-side * size * 0.16, -size * 0.16, 0, -size);
  shape.closePath();
  return put(solid(shape, -thick / 2, thick / 2, 0.014, 8), { p: [x, y, z] });
};
const openParts = (size) =>
  once(`open${size}`, () => {
    const parts = [[board(R - 0.2, 0.2, T + 0.05, [0, H - 0.12, 0], [0, 0, 0], 0.025), 'trim']];
    for (const s of [-1, 1]) parts.push([brace(s, s * (HALF - 0.12), H - 0.2, size, 0), 'trim']);
    return parts;
  });

/** A railing of slats between two places along the wall. */
function rail(x0, x1, z = 0, y = 0) {
  const w = x1 - x0;
  const n = Math.max(1, Math.round(w / 0.235));
  const parts = [
    [board(w, 0.07, 0.12, [(x0 + x1) / 2, y + 0.94, z], [0, 0, 0], 0.018), 'trim'],
    [board(w, 0.05, 0.06, [(x0 + x1) / 2, y + 0.13, z], [0, 0, 0], 0.012), 'trim'],
  ];
  for (let i = 0; i < n; i += 1)
    parts.push([board(0.13, 0.8, 0.036, [x0 + (w / n) * (i + 0.5), y + 0.52, z], [0, 0, 0], 0.012), 'trim']);
  return parts;
}
const railParts = (kind) =>
  once(`rail${kind}`, () => {
    if (kind === 'full') return rail(-HALF + 0.13, HALF - 0.13);
    if (kind === 'way') return rail(-ARCH.w / 2, ARCH.w / 2);
    const parts = [];
    for (const s of [-1, 1]) {
      parts.push(...rail(s < 0 ? -HALF + 0.13 : 0.84, s < 0 ? -0.84 : HALF - 0.13));
      parts.push(
        [board(0.14, 1.08, 0.14, [s * 0.8, 0.54, 0], [0, 0, 0], 0.02), 'trim'],
        [put(ball(0.085, 0.085, 0.085, 10), { p: [s * 0.8, 1.13, 0] }), 'trim'],
      );
    }
    return parts;
  });

const balconyParts = (narrow) =>
  once(`balcony${narrow}`, () => {
    const w = narrow ? 1.5 : 2.6;
    const deep = 1.02;
    const parts = [
      [board(w, 0.13, deep, [0, -0.075, OUT + deep / 2], [0, 0, 0], 0.025), 'deck'],
      [board(w + 0.06, 0.1, 0.07, [0, -0.1, OUT + deep], [0, 0, 0], 0.02), 'trim'],
    ];
    parts.push(...rail(-w / 2 + 0.04, w / 2 - 0.04, OUT + deep - 0.07, -0.02));
    for (const s of [-1, 1]) {
      const side = rail(0.02, deep - 0.1, 0, -0.02).map(([g, role]) => [
        put(g, { r: [0, -90, 0], p: [s * (w / 2 - 0.06), 0, OUT] }),
        role,
      ]);
      parts.push(...side, [
        board(0.13, 1.06, 0.13, [s * (w / 2 - 0.06), 0.5, OUT + deep - 0.07], [0, 0, 0], 0.02),
        'trim',
      ]);
      parts.push([put(ball(0.08, 0.08, 0.08, 10), { p: [s * (w / 2 - 0.06), 1.08, OUT + deep - 0.07] }), 'trim']);
      parts.push([put(brace(-1, 0, 0, 0.62, 0), { r: [0, -90, 0], p: [s * (w / 2 - 0.35), -0.13, OUT] }), 'trim']);
    }
    return parts;
  });

/** A bay window: a small glass room with a seat, hung on the wall. */
const bayParts = (flowers) =>
  once(`bay${flowers}`, () => {
    const deep = 0.66;
    const [w, y, h] = [BAY.w, BAY.y, BAY.h];
    const front = OUT + deep;
    const parts = [];
    const rim = trace(BAY, 0.09);
    rim.holes.push(hole(BAY));
    parts.push([solid(rim, -OUT - 0.04, OUT + 0.03, 0.012), 'trim']);
    const face = (width, count) => {
      const list = [];
      const pane = (width - 0.12 * (count + 1)) / count;
      const shape = polygon([
        [-width / 2, 0],
        [width / 2, 0],
        [width / 2, h - 0.02],
        [-width / 2, h - 0.02],
      ]);
      for (let n = 0; n < count; n += 1) {
        const o = {
          form: 'arch',
          x: -width / 2 + 0.12 + pane / 2 + n * (pane + 0.12),
          y: 0.46,
          w: pane,
          h: h - 0.62,
          rise: Math.min(0.2, pane / 2),
        };
        shape.holes.push(hole(o));
        list.push(
          [solid(trace(o, 0.02), -0.05, -0.02), 'glass'],
          [board(pane, 0.04, 0.07, [o.x, 0.46 + (h - 0.62) * 0.55, -0.02], [0, 0, 0], 0.01), 'trim'],
        );
        list.push([board(0.04, 0.24, 0.008, [o.x - 0.04, h - 0.42, -0.012], [0, 0, -32], 0.003), 'shine']);
      }
      list.push([solid(shape, -0.09, 0, 0.012), 'trim']);
      return list;
    };
    parts.push(...face(w, 3).map(([g, role]) => [put(g, { p: [0, y, front] }), role]));
    for (const s of [-1, 1])
      parts.push(
        ...face(deep, 1).map(([g, role]) => [put(g, { r: [0, s * 90, 0], p: [s * (w / 2), y, OUT + deep / 2] }), role]),
      );
    parts.push([board(w + 0.1, 0.12, deep + 0.1, [0, y - 0.03, OUT + deep / 2], [0, 0, 0], 0.03), 'trim']);
    // A small roof of its own and two brackets.
    const slope = Math.atan2(0.42, deep + 0.24);
    parts.push([
      board(
        w + 0.36,
        0.1,
        Math.hypot(0.42, deep + 0.24),
        [0, y + h + 0.17, OUT + (deep + 0.2) / 2],
        [(slope * 180) / Math.PI, 0, 0],
        0.035,
      ),
      'tile',
    ]);
    for (const s of [-1, 1]) {
      const cheek = polygon([
        [0, 0],
        [deep, 0],
        [0, 0.36],
      ]);
      parts.push([
        put(solid(cheek, -0.03, 0.03), { r: [0, -90, 0], p: [s * (w / 2 - 0.04), y + h - 0.02, OUT] }),
        'trim',
      ]);
      parts.push([put(brace(-1, 0, 0, 0.42, 0), { r: [0, -90, 0], p: [s * (w / 2 - 0.3), y - 0.09, OUT] }), 'trim']);
    }
    // The seat.
    parts.push([board(w - 0.1, 0.1, deep + 0.06, [0, y + 0.07, OUT + deep / 2 - 0.07], [0, 0, 0], 0.03), 'wood']);
    parts.push([
      put(slab(w - 0.18, deep - 0.08, 0.15, 0.09, 0.06, 4, 3), {
        r: [-90, 0, 0],
        p: [0, y + 0.19, OUT + deep / 2 - 0.04],
      }),
      'shutter',
    ]);
    for (const s of [-1, 1])
      parts.push([
        put(slab(0.42, 0.36, 0.17, 0.1, 0.075, 4, 3), {
          r: [-14, s * 28, s * 6],
          p: [s * (w / 2 - 0.32), y + 0.44, OUT + deep / 2 - 0.02],
        }),
        s < 0 ? 'bloom2' : 'bloom3',
      ]);
    if (flowers)
      for (let i = 0; i < 9; i += 1) {
        const x = -w / 2 + 0.12 + (i / 8) * (w - 0.24);
        parts.push(
          [put(bud(0.09, 0.07, 0.08, 8), { p: [x, y + 0.06, front + 0.1] }), 'leaf'],
          [
            put(bud(0.05, 0.05, 0.05, 8), { p: [x + 0.02, y + 0.12 + ((i * 5) % 3) * 0.015, front + 0.13] }),
            ['bloom1', 'bloom2', 'bloom3'][i % 3],
          ],
        );
      }
    if (flowers) parts.push([board(w, 0.13, 0.15, [0, y - 0.0, front + 0.1], [0, 0, 0], 0.02), 'box']);
    return parts;
  });

/** Steps from the floor down to the ground, every lower one larger. */
const stepParts = (n, drop, w) =>
  once(`steps${n}|${drop}|${w}`, () => {
    const parts = [];
    const rise = drop / Math.max(1, n);
    for (let m = 0; m < n; m += 1) {
      const top = -0.05 - m * rise;
      const deep = 0.5 + m * 0.33;
      const bottom = -drop - 0.35;
      parts.push([
        board(w + m * 0.22, top - bottom, deep, [0, (top + bottom) / 2, OUT + deep / 2 - 0.02], [0, 0, 0], 0.03),
        'step',
      ]);
    }
    return parts;
  });

/** The spiral staircase for one storey, around its own middle. It begins and ends towards +z. */
const stairParts = () =>
  once('stair', () => {
    const steps = 13;
    const turn = 334;
    const parts = [
      [
        put(
          turned(
            [
              [0, 0],
              [0.07, 0],
              [0.07, H + 0.9],
              [0, H + 0.9],
            ],
            10,
          ),
          {},
        ),
        'trim',
      ],
      [put(ball(0.11, 0.11, 0.11, 12), { p: [0, H + 0.95, 0] }), 'knob'],
    ];
    const line = [];
    for (let n = 0; n < steps; n += 1) {
      const y = ((n + 1) * H) / steps;
      const from = 13 + (n * turn) / steps;
      const wedge = new THREE.Shape();
      wedge.moveTo(0, 0);
      // Without this line three.js forgets the corner at the pole, and only the rim of the step is left.
      wedge.lineTo(0.7, 0);
      wedge.absarc(0, 0, 0.7, 0, ((turn / steps + 7) * Math.PI) / 180, false);
      wedge.closePath();
      const tread = put(solid(wedge, -0.035, 0.035, 0.01, 4), { r: [-90, 0, 0] });
      // Angles run from +z over +x, as seen from above.
      parts.push([put(tread, { r: [0, from - 90, 0], p: [0, y - 0.04, 0] }), 'wood']);
      const a = ((from + turn / steps / 2) * Math.PI) / 180;
      parts.push([
        limb(
          [Math.sin(a) * 0.66, y - 0.02, Math.cos(a) * 0.66],
          [Math.sin(a) * 0.66, y + 0.84, Math.cos(a) * 0.66],
          0.016,
          0.016,
          5,
        ),
        'trim',
      ]);
    }
    for (let n = 0; n <= 16; n += 1) {
      const a = ((13 + (n / 16) * turn) * Math.PI) / 180;
      line.push([Math.sin(a) * 0.66, (n / 16) * H + 0.96, Math.cos(a) * 0.66]);
    }
    parts.push([sweep(line, 0.032, { rows: 44, seg: 7 }), 'trim']);
    return parts;
  });
/** A railing around the hole in the floor above, open towards +z. */
const hatchParts = () =>
  once('hatch', () => {
    const parts = [];
    const line = [];
    for (let n = 0; n <= 18; n += 1) {
      const a = ((40 + (n / 18) * 292) * Math.PI) / 180;
      const p = [Math.sin(a) * 0.79, 0, Math.cos(a) * 0.79];
      line.push([p[0], 0.9, p[2]]);
      if (n % 2 === 0) parts.push([limb([p[0], 0, p[2]], [p[0], 0.9, p[2]], 0.02, 0.02, 6), 'trim']);
    }
    parts.push(
      [sweep(line, 0.036, { rows: 40, seg: 7 }), 'trim'],
      [put(ring(0.79, 0.035, 32, 6), { r: [90, 0, 0], p: [0, 0.01, 0] }), 'trim'],
    );
    return parts;
  });

const STAIR = 0.88;
/** Where the staircase of a field stands, measured from the middle of the room, and the side it opens to. */
export const stairSpot = (corner) =>
  [
    [-STAIR, -STAIR],
    [STAIR, -STAIR],
    [STAIR, STAIR],
    [-STAIR, STAIR],
  ][corner];

/* ------------------------------------------------------------------ the house */

const pick = (set, id, fallback) => set[id] ?? set[fallback];

/**
 * Draws the plan. "ground" gives the height of the ground in the frame of the house, whose floor lies at 0.
 * Returns the joined shape and the list of pieces, each with what is needed to point at it, to open the
 * house and to let new pieces grow.
 */
export function draw(plan, { ground = () => -0.3, distant = false } = {}) {
  const { detail } = quality;
  far = distant;
  if (far) quality.detail = 0.5;
  try {
    return drawn(plan, ground);
  } finally {
    far = false;
    quality.detail = detail;
  }
}
function drawn(plan, ground) {
  const pile = new Pile();
  const pieces = [];
  const lamps = [];
  const roofs = roofsOf(plan);
  const trim = pick(TRIMS, plan.wish('rahmen'), 'creme')[1];
  const shutter = pick(DOORS, plan.wish('laden'), 'petrol')[1];
  const flowers = plan.wish('blumen') !== 0;
  const base = { ...FIXED, trim: [trim, W.none], shutter: [shutter, W.none], box: [FIXED.wood[0], W.none] };

  const start = (key, kind, sign, pivot, more) => {
    pile.slot = pieces.length;
    const piece = { key, kind, sign: `${kind}|${sign}`, pivot, slot: pieces.length, boxes: [], ...more };
    pieces.push(piece);
    return piece;
  };
  const lay = (parts, at, look = base) => {
    for (const [geometry, role] of parts) pile.add(geometry, look[role][0], at, look[role][1]);
  };
  const outer = (room) => [
    pick(WALLS, plan.wish('wand', roomKey(...room)), 'creme')[1],
    pick(COVERS, plan.wish('stoff', roomKey(...room)), 'putz')[1],
  ];
  const inner = (room) => {
    if (plan.isYard(...room)) return outer(room);
    const [, tone, weave] = pick(PAPERS, paperOf(plan, ...room), 'creme');
    return [tone, weave];
  };
  const tileOf = (i, k, h) => pick(TILES, plan.wish('ziegel', roomKey(i, k, h - 1)), 'beere');
  /** Can one look into this room without going in? In a house far away the others stay empty. */
  const open = (room) => !far || plan.isYard(...room) || around(...room).some(([key]) => plan.of(key) === OPEN);

  /* Floors, with the base under the ground floor. */
  for (const [i, k, j] of plan.rooms()) {
    const [x, z] = spot(i, k);
    const y = j * H;
    const key = j ? keyOf('y', i, k, j - 1) : `f${i}${k}`;
    if (!plan.floorless(i, k, j) && open([i, k, j])) {
      const hatch = j > 0 && plan.of(keyOf('y', i, k, j - 1)) === WAY;
      const corner = hatch ? stairCorner(plan, i, k) : 0;
      const piece = start(key, 'floor', hatch ? `hatch${corner}` : 'slab', [x, y, z], { level: j, room: [i, k, j] });
      piece.boxes.push({ min: [x - HALF, y - 0.2, z - HALF], max: [x + HALF, y, z + HALF] });
      const [, tone, weave] = pick(FLOORS, floorOf(plan, i, k, j), 'dielen');
      if (hatch) {
        const [sx, sz] = stairSpot(corner);
        const plateWithHole = (h) =>
          once(`hole${corner}|${h}`, () => {
            const shape = polygon([
              [-HALF, -HALF],
              [HALF, -HALF],
              [HALF, HALF],
              [-HALF, HALF],
            ]);
            shape.holes.push(new THREE.Path().absarc(sx, -sz, 0.76, 0, TAU, false));
            return put(solid(shape, 0, h, 0, 14), { r: [-90, 0, 0] });
          });
        pile.add(plateWithHole(0.13), tone, [x, y - 0.13, z], weave);
        pile.add(plateWithHole(0.06), FIXED.ceiling[0], [x, y - 0.19, z]);
        lay(hatchParts(), [x + sx, y, z + sz, corner < 2 ? 2 : 0]);
      } else {
        pile.add(
          once('slab', () => board(R, 0.13, R, [0, -0.065, 0], [0, 0, 0], 0.003)),
          tone,
          [x, y, z],
          weave,
        );
        pile.add(
          once('under', () => board(R, 0.06, R, [0, -0.16, 0], [0, 0, 0], 0.003)),
          FIXED.ceiling[0],
          [x, y, z],
        );
      }
    }
    if (!far && stairUp(plan, i, k, j)) {
      const corner = stairCorner(plan, i, k);
      const [sx, sz] = stairSpot(corner);
      const low = plan.base(i, k, j);
      start(`s${i}${k}${j}`, 'stair', `${corner}|${low}`, [x + sx, low * H, z + sz], { level: low, room: [i, k, j] });
      for (let n = low; n <= j; n += 1) lay(stairParts(), [x + sx, n * H, z + sz, corner < 2 ? 2 : 0]);
    }
    if (!j) {
      // The base goes down to the lowest ground under the room, and a bit into it.
      let low = 0;
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) low = Math.min(low, ground(x + a * HALF, z + b * HALF));
      const deep = Math.ceil((0.35 - low) * 10) / 10;
      const grow = SIDES.map(([di, dk]) => (plan.isRoom(i + di, k + dk, 0) ? 0 : OUT + 0.09));
      const [w, d] = [R + grow[1] + grow[3], R + grow[0] + grow[2]];
      start(`b${i}${k}`, 'base', String(deep), [x, -deep, z], { level: -1, room: [i, k, 0] });
      pile.add(
        once(`base${w}|${d}|${deep}`, () => board(w, deep - 0.09, d, [0, 0, 0], [0, 0, 0], 0.045)),
        FIXED.stone[0],
        [x + (grow[1] - grow[3]) / 2, -0.09 - (deep - 0.09) / 2, z + (grow[2] - grow[0]) / 2],
        W.stone,
      );
    }
  }

  /* Walls: every upright border that has a room on at least one side. */
  const walls = new Map();
  for (const key of BORDERS) {
    const { axis, i, k, j } = parse(key);
    if (axis === 'y') continue;
    const context = plan.context(key);
    if (!context) continue;
    const state = plan.of(key);
    let [a, b] = sidesOf(key).map((side) => (plan.isRoom(...side) ? side : null));
    let side = axis === 'x' ? 1 : 2;
    // The front of a wall looks outside. Between two rooms it looks east or south, or into the courtyard.
    const yard = a && b && plan.isYard(...a) !== plan.isYard(...b);
    if (!a || (yard && plan.isYard(...a))) {
      [a, b] = [b, a];
      side = (side + 2) % 4;
    }
    const x = axis === 'x' ? (i - N / 2) * R : (i - 1) * R;
    const z = axis === 'z' ? (k - N / 2) * R : (k - 1) * R;
    const at = [x, j * H, z, side];
    const [ox, oz] = SIDES[side];
    const outside = !b || yard;
    const look = { ...base, out: b && !yard ? inner(b) : outer(yard ? b : a), in: inner(a) };
    const door = pick(DOORS, plan.wish('tuer', key), 'beere')[1];
    look.door = [door, W.plank];
    look.doorDark = [[door[1], door[1]], W.none];
    if (outside) {
      const [, tile, weave = W.shingle] = tileOf(a[0], a[1], plan.high[field(a[0], a[1])]);
      look.tile = [tile, weave];
    }
    const pattern = windowsOf(plan, key);
    const voids = [a, b].filter((room) => room && plan.floorless(...room)).length;
    const cover = context === 'roof' ? coverOf(roofs, a[0], a[1], side) : 0;
    const deck = context === 'terrace';
    // A balcony makes itself small where another one meets it in an inner corner.
    let narrow = false;
    if (context === 'air' && state === WAY) {
      const [ri, rk] = [a[0] + ox, a[1] + oz];
      for (const s of [(side + 1) % 4, (side + 3) % 4])
        if (plan.isRoom(ri + SIDES[s][0], rk + SIDES[s][1], j)) narrow = true;
    }
    let drop = 0;
    let steps = 0;
    if (context === 'ground' && state !== SHUT) {
      drop = Math.max(0.1, -ground(x + ox * 0.9, z + oz * 0.9));
      steps = Math.max(1, Math.round(drop / 0.2));
      drop = Math.max(
        0.1,
        Math.round(-ground(x + ox * (0.35 + steps * 0.33), z + oz * (0.35 + steps * 0.33)) * 20) / 20,
      );
    }
    const sign = [
      context === 'room' ? (yard ? 'yard' : 'room') : context,
      state,
      state === SHUT && outside ? pattern : '',
      voids,
      cover > 0,
      narrow,
      steps,
    ].join();
    const piece = start(key, 'wall', sign, [x, j * H, z], {
      level: j,
      side,
      a,
      b,
      context,
      state,
      solid: state !== OPEN,
      inside: !outside,
    });
    const [hx, hz] = axis === 'x' ? [OUT + 0.06, HALF] : [HALF, OUT + 0.06];
    piece.boxes.push({ min: [x - hx, j * H, z - hz], max: [x + hx, (j + 1) * H, z + hz] });
    walls.set(key, piece);

    /** A leaf of a door is a piece of its own, because it turns around its hinge. hinge: how far to the right that is. */
    const hang = (parts, hinge) => {
      if (far) return lay(parts, at, look);
      const { slot } = pile;
      const [cos, sin] = [
        [-1, 0],
        [0, 1],
        [1, 0],
        [0, -1],
      ][side];
      start(`l${key}${hinge < 0 ? '' : '+'}`, 'leaf', sign, [x + hinge * cos, j * H, z - hinge * sin], {
        level: j,
        walls: [piece],
        of: key,
        turns: hinge < 0 ? -1 : 1,
      });
      lay(parts, at, look);
      pile.slot = slot;
    };
    const sheets = (holes) => {
      if (outside || open(b)) pile.add(panel(holes, 0, OUT, outside ? -0.1 : -0.03), look.out[0], at, look.out[1]);
      if (open(a)) pile.add(panel(holes, -OUT, 0, -0.03), look.in[0], at, look.in[1]);
    };
    if (state === SHUT) {
      if (!outside) sheets([]);
      else if (context === 'roof') {
        // Over a leaning roof there is room for a porthole, never for more.
        const o = { form: 'round', x: 0, y: 1.93, w: 0.5, h: 0.5 };
        if (pattern === 'keins') sheets([]);
        else {
          sheets([o]);
          lay(windowParts(o, { frame: 0.075 }), at, look);
        }
      } else if (pattern === 'keins') sheets([]);
      else if (pattern === 'eins') {
        const o = { form: 'rect', x: 0, y: 0.88, w: 1.06, h: 1.16 };
        sheets([o]);
        lay(windowParts(o, { shutters: true, flowers }), at, look);
      } else if (pattern === 'zwei') {
        const both = [-0.86, 0.86].map((dx) => ({ form: 'arch', x: dx, y: 0.86, w: 0.84, h: 1.24, rise: 0.26 }));
        sheets(both);
        for (const o of both) lay(windowParts(o, { flowers }), at, look);
      } else if (pattern === 'breit') {
        const o = { form: 'rect', x: 0, y: 0.94, w: 2.5, h: 1.08 };
        sheets([o]);
        lay(windowParts(o, { bars: [3, 0], flowers }), at, look);
      } else if (pattern === 'rund') {
        const o = { form: 'round', x: 0, y: 0.98, w: 1.06, h: 1.06 };
        sheets([o]);
        lay(windowParts(o, { frame: 0.12 }), at, look);
      } else if (pattern === 'erker') {
        sheets([BAY]);
        lay(bayParts(flowers), at, look);
      }
    } else if (state === WAY) {
      if (!outside) {
        if (!open(a) && !open(b)) continue;
        sheets([{ ...ARCH, y: 0.002, h: ARCH.h - 0.002 }]);
        lay(archParts(), at, look);
        if (voids === 1) lay(railParts('way'), at, look);
      } else if (context === 'ground' || yard) {
        sheets([{ ...DOOR, y: 0.002, h: DOOR.h - 0.002 }, ...SMALL]);
        lay(doorParts(), at, look);
        hang(leafParts(), -DOOR.w / 2);
        for (const o of SMALL) lay(windowParts(o, { bars: [0, 1], frame: 0.07 }), at, look);
        if (steps) lay(stepParts(steps, drop, 1.7), at, look);
        lamps.push([x + ox * 0.5, j * H + 2.3, z + oz * 0.5, 4.2]);
      } else {
        sheets([{ ...FRENCH, y: 0.002, h: FRENCH.h - 0.002 }, ...TALL]);
        lay(frenchParts(), at, look);
        for (const s of [-1, 1]) hang(wingParts(s), (s * FRENCH.w) / 2);
        for (const o of TALL) lay(windowParts(o, { bars: [0, 1], frame: 0.07 }), at, look);
        if (!deck) lay(balconyParts(narrow), at, look);
      }
    } else {
      lay(openParts(outside ? 0.62 : 0.42), at, look);
      pile.add(
        once('sill', () => board(R - 0.24, 0.05, T + 0.02, [0, -0.012, 0], [0, 0, 0], 0.012)),
        trim,
        at,
      );
      if (context === 'ground') {
        lay(railParts('porch'), at, look);
        lay(stepParts(steps, drop, 1.7), at, look);
      } else if (context === 'air' || voids === 1) lay(railParts('full'), at, look);
    }
    // A belt runs around the house between two storeys.
    if (outside && !yard && j)
      pile.add(
        once('belt', () => board(R + 0.02, 0.17, 0.1, [0, 0, OUT + 0.02], [0, 0, 0], 0.025)),
        trim,
        at,
      );
  }

  /* Posts where walls turn or end. */
  for (let j = 0; j < LEVELS; j += 1)
    for (let b = 0; b <= N; b += 1)
      for (let a = 0; a <= N; a += 1) {
        const near = [keyOf('z', a - 1, b, j), keyOf('z', a, b, j), keyOf('x', a, b - 1, j), keyOf('x', a, b, j)].map(
          (key) => walls.get(key),
        );
        const real = near.filter(Boolean);
        if (!real.length) continue;
        const cells = [
          [a - 1, b - 1],
          [a, b - 1],
          [a - 1, b],
          [a, b],
        ].filter(([i, k]) => plan.isRoom(i, k, j)).length;
        const corner = cells === 1 || (cells === 2 && real.length === 4);
        if (!corner && !real.some((w) => !w.solid)) continue;
        const wide = corner ? 0.34 : 0.27;
        const [x, z] = [(a - N / 2) * R, (b - N / 2) * R];
        const under = j ? 0 : 0.1;
        start(`p${a}${b}${j}`, 'post', String(wide), [x, j * H, z], { level: j, walls: real });
        pile.add(
          once(`post${wide}|${under}`, () => board(wide, H + under, wide, [0, (H - under) / 2, 0], [0, 0, 0], 0.035)),
          trim,
          [x, j * H, z],
        );
      }

  /* Tops: roofs, terraces and open courtyards. */
  let highest = null;
  for (const roof of roofs) {
    const piece = start(
      `d${roof.key}`,
      'roof',
      `${roof.form}|${roof.h}|${roof.along ?? roof.low ?? ''}|${roof.pitch}`,
      [0, roof.h * H, 0],
      { level: roof.h, roof },
    );
    const mid = roof.cells
      .map(([i, k]) => spot(i, k))
      .reduce(([p, q], [x, z]) => [p + x / roof.cells.length, q + z / roof.cells.length], [0, 0]);
    piece.pivot = [mid[0], roof.h * H, mid[1]];
    const tip = drawRoof(pile, roof, { base, trim, outer, tileOf });
    for (const [i, k] of roof.cells) {
      const [x, z] = spot(i, k);
      piece.boxes.push({
        min: [x - HALF, roof.h * H - 0.05, z - HALF],
        max: [x + HALF, roof.h * H + Math.max(0.5, (roof.middle?.(i, k) ?? 1) * 0.8), z + HALF],
        key: keyOf('y', i, k, roof.h - 1),
      });
      if (open([i, k, roof.h - 1]))
        pile.add(
          once('ceiling', () => board(R, 0.12, R, [0, -0.1, 0], [0, 0, 0], 0.003)),
          FIXED.ceiling[0],
          [x, roof.h * H, z],
        );
    }
    if (!highest || tip[1] > highest[1] + 0.01 || (Math.abs(tip[1] - highest[1]) < 0.011 && tip[2] > highest[2] + 0.01))
      highest = tip;
  }
  for (let k = 0; k < N; k += 1)
    for (let i = 0; i < N; i += 1) {
      const h = plan.high[field(i, k)];
      if (!h) continue;
      const key = keyOf('y', i, k, h - 1);
      const state = plan.of(key);
      if (state === SHUT) continue;
      const [x, z] = spot(i, k);
      const near = SIDES.map(([di, dk]) => {
        const [a, b] = [i + di, k + dk];
        const other = a < 0 || b < 0 || a >= N || b >= N ? 0 : plan.high[field(a, b)];
        return { other, top: other ? plan.of(keyOf('y', a, b, other - 1)) : null };
      });
      const piece = start(
        key,
        state === WAY ? 'terrace' : 'yard',
        near.map((n) => `${n.other > h}${n.other === h ? n.top : ''}`).join(),
        [x, h * H, z],
        { level: h, room: [i, k, h - 1] },
      );
      if (state === WAY) {
        piece.boxes.push({ min: [x - HALF, h * H - 0.1, z - HALF], max: [x + HALF, h * H + 0.12, z + HALF] });
        const stair = stairUp(plan, i, k, h - 1);
        const corner = stairCorner(plan, i, k);
        const [sx, sz] = stairSpot(corner);
        const top = stair
          ? once(`deckhole${corner}`, () => {
              const shape = polygon([
                [-HALF, -HALF],
                [HALF, -HALF],
                [HALF, HALF],
                [-HALF, HALF],
              ]);
              shape.holes.push(new THREE.Path().absarc(sx, -sz, 0.76, 0, TAU, false));
              return put(solid(shape, -0.14, 0.02, 0, 14), { r: [-90, 0, 0] });
            })
          : once('decktop', () => board(R, 0.16, R, [0, -0.06, 0], [0, 0, 0], 0.003));
        pile.add(top, FIXED.deck[0], [x, h * H, z], W.deck);
        if (stair && !far) lay(hatchParts(), [x + sx, h * H + 0.02, z + sz, corner < 2 ? 2 : 0]);
      } else
        piece.boxes.push({
          min: [x - HALF, h * H - 0.3, z - HALF],
          max: [x + HALF, h * H + 0.05, z + HALF],
          hollow: true,
        });
      near.forEach((n, s) => {
        const [ox, oz] = SIDES[s];
        const at = [x + ox * HALF, h * H, z + oz * HALF, s];
        if (n.other > h || (n.other === h && n.top !== SHUT && state === WAY && n.top === WAY)) return;
        if (state === WAY) {
          lay(railParts('full'), at, base);
          for (const e of [-1, 1])
            pile.add(
              once('railpost', () => board(0.16, 1.12, 0.16, [0, 0.54, 0], [0, 0, 0], 0.02)),
              trim,
              [at[0] + (ox ? 0 : e * (HALF - 0.05)), at[1], at[2] + (oz ? 0 : e * (HALF - 0.05))],
            );
        }
        if (n.other < h)
          pile.add(
            once('cornice', () => board(R + 0.3, 0.2, 0.16, [0, -0.06, OUT + 0.04], [0, 0, 0], 0.03)),
            trim,
            at,
          );
        if (state === OPEN && n.other < h)
          pile.add(
            once('coping', () => board(R + 0.3, 0.09, T + 0.2, [0, 0.04, 0.02], [0, 0, 0], 0.03)),
            trim,
            at,
          );
      });
      if (!highest || h * H + 1.1 > highest[1])
        highest = [x + (HALF - 0.05) * (i === 0 ? -1 : 1), h * H + (state === WAY ? 1.05 : 0), z + (HALF - 0.05)];
    }

  /* Whoever has a stove gets a chimney: through every storey above and out of the roof. */
  const smokes = [];
  for (const [n, thing] of plan.things.entries()) {
    if (!THINGS[thing.what].chimney || plan.isYard(thing.i, thing.k, thing.j)) continue;
    const [mx, mz] = placeOf(thing);
    const [c, q] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ][thing.turn ?? 0];
    const [x, z] = [mx + 0.4 * c - 0.16 * q, mz - 0.4 * q - 0.16 * c];
    const h = plan.high[field(thing.i, thing.k)];
    const roof = roofs.find((r) => r.isIn(thing.i, thing.k));
    let over = 1.15;
    if (roof?.steps && roof.form !== 'kuppel' && roof.form !== 'zipfel') {
      const [px, pz] = [(x / R + N / 2) * 4, (z / R + N / 2) * 4];
      over =
        Math.max(
          ...[Math.floor(px), Math.ceil(px)].flatMap((a) =>
            [Math.floor(pz), Math.ceil(pz)].map((b) => roof.rise(a, b)),
          ),
        ) + 0.95;
    } else if (roof) over = 2.1;
    for (let j = thing.j + 1; j <= h; j += 1) {
      const from = j * H - 0.12;
      const to = j === h ? h * H + over : (j + 1) * H - 0.12;
      start(`c${n}${j}`, 'chimney', [x, z, to].map((v) => v.toFixed(2)).join(), [x, from, z], { level: j });
      pile.add(
        once(`flue${(to - from).toFixed(2)}`, () =>
          board(0.44, to - from, 0.44, [0, (to - from) / 2, 0], [0, 0, 0], 0.03),
        ),
        FIXED.brick[0],
        [x, from, z],
        W.brick,
      );
      if (j < h) continue;
      pile.add(
        once('fluetop', () => board(0.58, 0.13, 0.58, [0, 0, 0], [0, 0, 0], 0.035)),
        trim,
        [x, to, z],
      );
      pile.add(
        once('fluepot', () =>
          turned(
            [
              [0.13, 0],
              [0.11, 0.26],
              [0.14, 0.28],
              [0.14, 0.32],
              [0.08, 0.32],
              [0.08, 0.2],
              [0, 0.2],
            ],
            14,
          ),
        ),
        ['#E9835A', '#C25F3C'],
        [x, to + 0.06, z],
      );
      smokes.push([x, to + 0.4, z]);
    }
  }
  return { geometry: pile.geometry(), pieces, roofs, lamps, smokes, tip: highest };
}

/* ------------------------------------------------------------------ roofs */

const LIFT = 0.2;
const THICK = 0.16;

/** Draws a roof and returns its highest point. */
function drawRoof(pile, roof, { base, trim, outer, tileOf }) {
  const { h } = roof;
  const y0 = h * H;
  const [i0, k0] = roof.cells[0];
  const [, tile, weave = W.shingle] = tileOf(i0, k0, h);
  const dark = [tile[1], tile[1]];
  if (roof.form === 'kuppel' || roof.form === 'zipfel') {
    const [x, z] = spot(i0, k0);
    const out = Math.min(...[0, 1, 2, 3].map((s) => (roof.free(i0, k0, s) === 'slope' ? 0.24 : 0.02)));
    const r = HALF + out;
    if (roof.form === 'kuppel') {
      const dome = once(`dome${out}`, () => {
        const rings = [
          [0.02, r, r],
          [0.16, r, r],
          [0.5, r * 0.97, r * 0.97],
          [1.0, r * 0.84, r * 0.84],
          [1.5, r * 0.6, r * 0.6],
          [1.86, r * 0.28, r * 0.28],
          [1.97, 0.05, 0.05],
        ];
        const body = new Body(rings, { square: 3.4 });
        const ribs = [];
        for (let n = 0; n < 8; n += 1) {
          const a = (n / 8) * TAU;
          ribs.push(
            sweep(
              Array.from({ length: 9 }, (_, m) => body.point(0.03 + (m / 8) * 0.95, a, 0.02)),
              0.05,
              { rows: 20, seg: 7 },
            ),
          );
        }
        return {
          skin: body.skin(48, 18),
          ribs,
          rim: sweep(
            Array.from({ length: 40 }, (_, n) => body.point(0.02, (n / 40) * TAU, 0.02)),
            0.08,
            { rows: 80, seg: 8, closed: true, caps: false },
          ),
        };
      });
      pile.add(dome.skin, [tile[0], tile[1], 0.7], [x, y0, z]);
      for (const g of dome.ribs) pile.add(g, dark, [x, y0, z]);
      pile.add(dome.rim, trim, [x, y0, z]);
      pile.add(
        once('domeball', () =>
          put(
            turned(
              [
                [0.28, 0],
                [0.3, 0.05],
                [0.12, 0.12],
                [0.1, 0.3],
                [0, 0.3],
              ],
              16,
            ),
            { p: [0, 1.93, 0] },
          ),
        ),
        trim,
        [x, y0, z],
      );
      pile.add(
        once('domegold', () => put(ball(0.17, 0.17, 0.17, 16), { p: [0, 2.32, 0] })),
        FIXED.knob[0],
        [x, y0, z],
      );
      roof.middle = () => 1.9;
      return [x, y0 + 2.45, z];
    }
    // A knitted cap whose tip has fallen over.
    const cap = once(`cap${out}`, () => {
      const line = new THREE.CatmullRomCurve3(
        [
          [0, 0, 0],
          [0, 0.9, 0],
          [0.1, 1.8, 0.02],
          [0.42, 2.6, 0.06],
          [1.05, 2.95, 0.12],
          [1.55, 2.6, 0.16],
          [1.72, 2.12, 0.18],
        ].map((p) => new THREE.Vector3(...p)),
        false,
        'centripetal',
      );
      const surface = (u, v) => {
        const t = v * 0.985;
        const c = line.getPointAt(t);
        const along = line.getTangentAt(t);
        const a = u * TAU;
        const e = 2 / (2 + 1.7 * Math.max(0, 1 - v * 3));
        const [s, o] = [Math.sin(a), Math.cos(a)];
        const wide = r * (1 - v) ** 1.12 * (1 - 0.1 * Math.sin(v * Math.PI)) + 0.05;
        // Rings stand across the line, which bends in the plane of x and y.
        const right = new THREE.Vector3(along.y, -along.x, 0).normalize();
        return c
          .addScaledVector(right, Math.sign(s) * Math.abs(s) ** e * wide)
          .add(new THREE.Vector3(0, 0, Math.sign(o) * Math.abs(o) ** e * wide));
      };
      const rim = sweep(
        Array.from({ length: 40 }, (_, n) => surface(n / 40, 0.004)),
        0.15,
        { rows: 80, seg: 9, closed: true, caps: false },
      );
      return { skin: grid(surface, 44, 40), rim, tip: surface(0, 1).toArray() };
    });
    pile.add(cap.skin, tile, [x, y0 + 0.02, z], W.knit);
    pile.add(cap.rim, [...FIXED.bloom3[0]], [x, y0 + 0.08, z]);
    pile.add(
      once(`pompon${out}`, () =>
        put(ball(0.3, 0.3, 0.3, 16), { p: [cap.tip[0] + 0.02, cap.tip[1] - 0.12, cap.tip[2]] }),
      ),
      FIXED.bloom3[0],
      [x, y0, z],
    );
    roof.middle = () => 2;
    return [x + 0.3, y0 + 2.8, z];
  }

  // Roofs of straight faces, over a net of half rooms.
  const fall = roof.pitch / (R / 4);
  const reach = (i, k, s) => {
    const free = roof.free(i, k, s);
    if (free !== 'slope') return 0;
    return roof.edge(i, k, s) === 'gable' ? VERGE : EAVES;
  };
  /** A point of the net as this room sees it, moved outwards where the roof stands out. */
  const point = (i, k, a, b) => {
    const [px, pz] = [i * 2 + a, k * 2 + b];
    let [ox, oz, down] = [0, 0, 0];
    const sx = a === 0 ? 3 : a === 2 ? 1 : -1;
    const sz = b === 0 ? 0 : b === 2 ? 2 : -1;
    const push = (ci, ck, s) => {
      const o = reach(ci, ck, s);
      ox += SIDES[s][0] * o;
      oz += SIDES[s][1] * o;
      if (o && roof.edge(ci, ck, s) !== 'gable') down = Math.max(down, o * fall);
    };
    const inX = sx < 0 || roof.edge(i, k, sx) === 'in';
    const inZ = sz < 0 || roof.edge(i, k, sz) === 'in';
    if (!inX) push(i, k, sx);
    if (!inZ) push(i, k, sz);
    if (sx >= 0 && sz >= 0 && (inX || inZ)) {
      const [di, dk] = [SIDES[sx][0], SIDES[sz][1]];
      const across = roof.isIn(i + di, k + dk);
      if (inX && inZ && !across) {
        push(i, k + dk, sx);
        push(i + di, k, sz);
      } else if (across && !inX) push(i + di, k + dk, (sz + 2) % 4);
      else if (across && !inZ) push(i + di, k + dk, (sx + 2) % 4);
    }
    return [(px - N) * HALF + ox, y0 + roof.rise(px * 2, pz * 2) - down + LIFT, (pz - N) * HALF + oz];
  };

  const glass = roof.form === 'glas';
  const top = [];
  const under = [];
  const rim = [];
  const lines = [];
  let peak = [0, -1, 0];
  const face = (list, p, q, r, drop = 0) => {
    const [u, v] = [
      [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      [r[0] - p[0], r[1] - p[1], r[2] - p[2]],
    ];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) return;
    n = n.map((c) => c / l);
    for (const at of [p, q, r]) list.push([at[0], at[1] - drop, at[2], ...n]);
  };
  for (const [i, k] of roof.cells) {
    for (let b = 0; b < 2; b += 1)
      for (let a = 0; a < 2; a += 1) {
        const [p, q, r, s] = [
          point(i, k, a, b),
          point(i, k, a + 1, b),
          point(i, k, a, b + 1),
          point(i, k, a + 1, b + 1),
        ];
        const [x, z] = [(i * 2 + a) * 2, (k * 2 + b) * 2];
        const [hp, hq, hr, hs, hm] = [
          roof.steps(x, z),
          roof.steps(x + 2, z),
          roof.steps(x, z + 2),
          roof.steps(x + 2, z + 2),
          roof.steps(x + 1, z + 1),
        ];
        const main = hm === (hp + hs) / 2;
        for (const [list, drop, flipped] of [
          [top, 0, false],
          [under, THICK, true],
        ]) {
          const tri = (o, m, n) => (flipped ? face(list, o, m, n, drop) : face(list, o, n, m, drop));
          if (main) {
            tri(p, q, s);
            tri(p, s, r);
          } else {
            tri(p, q, r);
            tri(q, s, r);
          }
        }
        const other = main ? (hq + hr) / 2 : (hp + hs) / 2;
        if (hm > other) lines.push(main ? [p, s] : [q, r]);
      }
    // Ridges that run along the net.
    const crease = (x, z, dx, dz) => 2 * roof.steps(x, z) > roof.steps(x - dx, z - dz) + roof.steps(x + dx, z + dz);
    for (let n = 0; n < 2; n += 1) {
      if (crease(i * 4 + 2, k * 4 + n * 2 + 1, 1, 0)) lines.push([point(i, k, 1, n), point(i, k, 1, n + 1)]);
      if (crease(i * 4 + n * 2 + 1, k * 4 + 2, 0, 1)) lines.push([point(i, k, n, 1), point(i, k, n + 1, 1)]);
      if (roof.edge(i, k, 1) === 'in' && crease(i * 4 + 4, k * 4 + n * 2 + 1, 1, 0))
        lines.push([point(i, k, 2, n), point(i, k, 2, n + 1)]);
      if (roof.edge(i, k, 2) === 'in' && crease(i * 4 + n * 2 + 1, k * 4 + 4, 0, 1))
        lines.push([point(i, k, n, 2), point(i, k, n + 1, 2)]);
    }
    for (let b = 0; b <= 2; b += 1)
      for (let a = 0; a <= 2; a += 1) {
        const p = point(i, k, a, b);
        if (p[1] > peak[1] + 0.01 || (p[1] > peak[1] - 0.01 && p[2] > peak[2] + 0.01)) peak = p;
      }
    SIDES.forEach(([di, dk], s) => {
      const kind = roof.edge(i, k, s);
      if (kind === 'in') return;
      for (let n = 0; n < 2; n += 1) {
        const from = di ? point(i, k, di > 0 ? 2 : 0, n) : point(i, k, n, dk > 0 ? 2 : 0);
        const to = di ? point(i, k, di > 0 ? 2 : 0, n + 1) : point(i, k, n + 1, dk > 0 ? 2 : 0);
        const low = (p) => [p[0], p[1] - THICK, p[2]];
        const outwards = di > 0 || dk < 0 ? [to, from] : [from, to];
        face(rim, outwards[0], low(outwards[1]), outwards[1]);
        face(rim, outwards[0], low(outwards[0]), low(outwards[1]));
        if (reach(i, k, s)) {
          const m = (p) => [p[0], p[1] - THICK * 0.45, p[2]];
          pile.add(bar(m(from), m(to), 0.082), glass ? base.trim[0] : trim, [0, 0, 0]);
        }
      }
      // The wall under a gable, with a small window if there is room for it.
      if (kind !== 'gable') return;
      const rise = (t) => roof.rise(i * 4 + (di ? (di > 0 ? 4 : 0) : t), k * 4 + (dk ? (dk > 0 ? 4 : 0) : t));
      // Seen from outside, x runs to the right.
      const along = [0, 1, 2, 3, 4].map((t) => rise(s === 2 || s === 3 ? t : 4 - t));
      if (Math.max(...along) <= 0) return;
      const eye = along[2] >= 1.4;
      const geometry = once(`gable${along.join()}|${eye}`, () => {
        const shape = polygon([
          [-HALF, -0.02],
          [HALF, -0.02],
          ...[4, 3, 2, 1, 0].map((t) => [-HALF + (t * R) / 4, along[t] + 0.06]),
        ]);
        if (eye) shape.holes.push(opening({ form: 'round', x: 0, y: 0.4, w: 0.5, h: 0.5 }));
        return solid(shape, -OUT, OUT);
      });
      const at = [(i - 1) * R + di * HALF, y0, (k - 1) * R + dk * HALF, s];
      const [tone, cover] = outer([i, k, h - 1]);
      pile.add(geometry, tone, at, cover);
      if (eye)
        for (const [g, role] of windowParts({ form: 'round', x: 0, y: 0.4, w: 0.5, h: 0.5 }, { frame: 0.075 }))
          pile.add(g, base[role][0], at, base[role][1]);
    });
  }
  const mesh = (list) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        list.flatMap((v) => v.slice(0, 3)),
        3,
      ),
    );
    g.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        list.flatMap((v) => v.slice(3)),
        3,
      ),
    );
    return g;
  };
  pile.add(mesh(top), glass ? FIXED.glass[0] : tile, [0, 0, 0], glass ? W.none : weave);
  pile.add(mesh(under), FIXED.ceiling[0], [0, 0, 0]);
  if (rim.length) pile.add(mesh(rim), trim, [0, 0, 0]);
  for (const [p, q] of lines)
    pile.add(
      bar([p[0], p[1] + 0.02, p[2]], [q[0], q[1] + 0.02, q[2]], glass ? 0.05 : 0.085),
      glass ? trim : dark,
      [0, 0, 0],
    );
  roof.middle = (i, k) => roof.rise(i * 4 + 2, k * 4 + 2) + LIFT;
  return peak;
}
