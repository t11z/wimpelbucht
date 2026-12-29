/*
 * The head of the player's figure: its shape, what bulges out of the face, and noses, beaks and
 * trunks. Everything that sits on a head asks the skull where its skin is.
 */
import * as THREE from 'three';
import { KIND, Pieces } from './dye.js';
import { ball, grid, outlineOf, ring, sweep, turned } from './kit.js';

const RAD = Math.PI / 180;
export const SLOT = { fur: 0, light: 1, mark: 2, hair: 3, horn: 4, claw: 5, inner: 6, nose: 7 };

/** A direction from the middle of the head: 0 looks forward, positive to the viewer's right. */
export const towardsSky = (az, el) => [
  Math.cos(el * RAD) * Math.sin(az * RAD),
  Math.sin(el * RAD),
  Math.cos(el * RAD) * Math.cos(az * RAD),
];

/** Where along a line a place lies, 0 to 1. */
export function along(points, from = 0, to = 1) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  const marks = Array.from({ length: 41 }, (_, i) => curve.getPointAt(i / 40));
  return (x, y, z) => {
    let best = 1e9;
    let t = 0;
    marks.forEach((m, i) => {
      const d = (m.x - x) ** 2 + (m.y - y) ** 2 + (m.z - z) ** 2;
      if (d < best) [best, t] = [d, i / 40];
    });
    return from + (to - from) * t;
  };
}

/* ------------------------------------------------------------------ head */

const SKULLS = {
  rund: { w: 99, h: 80, n: 2.2, taper: 0, front: 82, back: 80 },
  breit: { w: 115, h: 70, n: 2.35, taper: -0.05, front: 82, back: 80 },
  ei: { w: 85, h: 91, n: 2.15, taper: -0.07, front: 78, back: 78 },
  eckig: { w: 97, h: 80, n: 4.4, taper: 0, front: 80, back: 78 },
  birne: { w: 101, h: 84, n: 2.25, taper: -0.24, front: 82, back: 80 },
  herz: { w: 101, h: 82, n: 2.2, taper: 0.2, front: 80, back: 80 },
  /* children: a high forehead, round cheeks low down */
  kind: { w: 92, h: 84, n: 2.22, taper: -0.07, front: 81, back: 84 },
  'kind-breit': { w: 99, h: 78, n: 2.3, taper: -0.06, front: 81, back: 82 },
  'kind-lang': { w: 85, h: 92, n: 2.25, taper: -0.03, front: 79, back: 82 },
  'kind-herz': { w: 93, h: 86, n: 2.2, taper: 0.13, front: 80, back: 83 },
  'kind-eckig': { w: 90, h: 84, n: 2.95, taper: -0.05, front: 80, back: 82 },
  'kind-pausbacke': { w: 91, h: 84, n: 2.3, taper: -0.2, front: 82, back: 83 },
};
export const NECK = 234;

export class Skull {
  constructor(kind) {
    Object.assign(this, SKULLS[kind] ?? SKULLS.rund);
    this.cy = NECK - 3 + this.h;
    this.top = this.cy + this.h;
    const right = Array.from({ length: 49 }, (_, i) => {
      const y = Math.cos((i / 48) * Math.PI) * this.h;
      return [this.half(y), y];
    });
    const all = [
      ...right,
      ...right
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ];
    this.outline = outlineOf(`M${all.map(([x, y]) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join(' L')} Z`, [0, 0]);
  }
  /** Half the width at a height above the middle. */
  half(y) {
    const v = Math.min(1, Math.abs(y) / this.h);
    return this.w * (1 - v ** this.n) ** (1 / this.n) * (1 + this.taper * (y / this.h));
  }
  /** The point of the skin in a direction, pushed out a little. */
  onto([dx, dy, dz], out = 0) {
    const flat = Math.hypot(dx, dy);
    const o = this.outline(Math.atan2(dy, dx));
    const depth = dz > 0 ? this.front : this.back;
    const f = Math.atan2(flat * depth, Math.abs(dz) * o);
    const [s, c] = [Math.sin(f) * o, Math.cos(f) * depth * Math.sign(dz || 1)];
    const k = flat || 1;
    return new THREE.Vector3((dx / k) * s + dx * out, this.cy + (dy / k) * s + dy * out, c + dz * out);
  }
  /** How far forward the face reaches at a place. */
  z(x, y) {
    const share = Math.min(1, Math.hypot(x, y - this.cy) / this.outline(Math.atan2(y - this.cy, x)));
    const depth = Math.sqrt(1 - share * share);
    return depth * this.front + (this.bump?.(x, y) ?? 0) * Math.min(1, depth * 5);
  }
  /** Hair, a hood, a cap: a shell from the crown down to a line that may run anywhere. */
  shell(line, thick, { seg = 72, rows = 20, crown = 90 } = {}) {
    return grid(
      (u, v) => {
        const az = u * 360 - 180;
        const el = crown + (line(az) - crown) * v;
        const swell = typeof thick === 'function' ? thick(az, v) : thick;
        const lip = v > 0.9 ? Math.sqrt(Math.max(0, 1 - ((v - 0.9) / 0.1) ** 2)) : 1;
        return this.onto(towardsSky(az, el), swell * lip - 2.5 * (1 - lip));
      },
      seg,
      rows,
      { inside: true },
    );
  }
}

/** What a child's nose may look like. */
export const HUMAN_NOSES = ['flach', 'himmel', 'knubbel', 'breit', 'spitz', 'hoecker'];

/** Muzzles, beaks and trunks. m is the height of the mouth's middle. */
export function snoutOf(kind, skull) {
  const m = skull.cy - skull.h * 0.41;
  // A dome that leaves the face without an edge, otherwise its border flickers between the tones.
  const dome = (v, h, k) => (v > 0 ? h * v ** k * Math.min(1, v / 0.42) ** 2 * (3 - 2 * Math.min(1, v / 0.42)) : 0);
  const oval = (rx, ry, dy, h, k) => (x, y) => dome(1 - (x / rx) ** 2 - ((y - m - dy) / ry) ** 2, h, k);
  const kinds = {
    keine: { mouth: { my: m, mouth: 25 }, nostrils: [7, m + 17, 3, 2.4], muzzle: [0, m - 4, 60, 27] },
    flach: { mouth: { my: m - 2, mouth: 21 }, muzzle: [0, m - 2, 40, 24] },
    stups: {
      bump: (x, y) => {
        const cheek = dome(1 - ((Math.abs(x) - 11) / 27) ** 2 - ((y - m - 1) / 24) ** 2, 16, 0.6);
        const chin = dome(1 - (x / 21) ** 2 - ((y - m + 14) / 18) ** 2, 9, 0.6);
        return Math.hypot(cheek, chin);
      },
      mouth: { my: m - 1, mouth: 15, bows: true },
      muzzle: [0, m - 2, 35, 25],
    },
    baer: { bump: oval(50, 39, 0, 34, 0.7), mouth: { my: m - 1, mouth: 17, bows: true }, muzzle: [0, m, 43, 32] },
    fuchs: { bump: oval(47, 33, 1, 52, 0.7), mouth: { my: m - 5, mouth: 15, bows: true }, muzzle: [0, m - 4, 42, 26] },
    maul: {
      bump: oval(70, 41, -3, 33, 0.5),
      mouth: { my: m - 8, mouth: 27 },
      muzzle: [0, m - 3, 62, 34],
      nostrils: [21, m + 13, 4.6, 3.8],
    },
    schwein: { bump: oval(48, 34, 2, 12, 0.6), mouth: { my: m - 15, mouth: 20 }, muzzle: [0, m - 4, 46, 30] },
    ruessel: { mouth: { my: m - 12, mouth: 30 }, muzzle: [0, m - 6, 48, 26] },
    schnabel: { mouth: { my: m, mouth: 10, hidden: true }, muzzle: [0, m + 4, 44, 32] },
    ente: { mouth: { my: m, mouth: 10, hidden: true }, muzzle: [0, m + 2, 48, 30] },
  };
  // A human nose sits on a flat face, whatever its shape.
  for (const nose of HUMAN_NOSES) kinds[nose] ??= kinds.flach;
  return { m, ...(kinds[kind] ?? kinds.keine) };
}

/** What sticks out of the face: a nose, a beak, a trunk. Returns pieces for the face and the jaw. */
export function noseOf(kind, skull, snout) {
  const nose = new Pieces();
  const jaw = new Pieces();
  const { m } = snout;
  const at = (dy) => skull.z(0, m + dy);
  const dark = { shine: 0 };
  if (kind === 'flach') nose.add(ball(8.4, 6.8, 7.6, 18), SLOT.fur, {}, { p: [0, m + 19, at(19) + 2] });
  if (kind === 'himmel')
    nose.add(ball(7.4, 6, 9.4, 18), SLOT.fur, {}, { p: [0, m + 19.5, at(19) + 2.5], r: [-26, 0, 0] });
  if (kind === 'knubbel') nose.add(ball(12.4, 10, 11, 20), SLOT.fur, {}, { p: [0, m + 20, at(19) + 2] });
  if (kind === 'breit') {
    nose.add(ball(9.4, 7.2, 8.8, 18), SLOT.fur, {}, { p: [0, m + 19, at(19) + 2.5] });
    for (const s of [-1, 1]) nose.add(ball(6.4, 5.2, 6, 14), SLOT.fur, {}, { p: [s * 9.4, m + 16.8, at(17) + 0.5] });
  }
  if (kind === 'spitz')
    nose.add(
      sweep(
        [
          [0, m + 36, at(36) - 3],
          [0, m + 27, at(27) + 3.5],
          [0, m + 18.5, at(19) + 9],
        ],
        [2.4, 4.4, 5.8],
        { rows: 14, seg: 14 },
      ),
      SLOT.fur,
    );
  if (kind === 'hoecker')
    nose.add(
      sweep(
        [
          [0, m + 45, at(45) - 3],
          [0, m + 34, at(34) + 5],
          [0, m + 24, at(24) + 7],
          [0, m + 16, at(16) + 5],
        ],
        [3, 6, 7.2, 7],
        { rows: 18, seg: 16 },
      ),
      SLOT.fur,
    );
  if (kind === 'stups') {
    nose.add(ball(8.2, 5.4, 5.6, 16), SLOT.nose, {}, { p: [0, m + 15, at(13) + 1.5] });
    nose.add(ball(4.6, 4.6, 4.6, 12), SLOT.nose, dark, { p: [0, m + 11.5, at(11) + 1] });
  }
  if (kind === 'baer') {
    nose.add(ball(18, 11.5, 11, 20), SLOT.nose, dark, { p: [0, m + 20, at(17) + 1] });
    nose.add(ball(11, 8, 8, 16), SLOT.nose, dark, { p: [0, m + 13, at(13) + 1] });
    nose.add(ball(5, 2.2, 1.8, 10), SLOT.claw, dark, { p: [-6, m + 25, at(17) + 10] });
  }
  if (kind === 'fuchs') {
    nose.add(ball(12.5, 9, 8.6, 18), SLOT.nose, dark, { p: [0, m + 12, at(8) + 2] });
    nose.add(ball(3.8, 2, 1.6, 10), SLOT.claw, dark, { p: [-4, m + 16.5, at(8) + 8.6] });
  }
  if (kind === 'schwein') {
    const z = at(4) + 8;
    nose.add(
      turned(
        [
          [0, -8],
          [23, -8],
          [27, -4],
          [27, 5],
          [24, 9],
          [0, 10],
        ],
        32,
      ),
      SLOT.inner,
      {},
      { r: [90, 0, 0], s: [1.12, 0.92, 1] },
    );
    nose.parts.at(-1).translate(0, m + 6, z);
    for (const s of [-1, 1]) nose.add(ball(5, 7.4, 3, 14), SLOT.nose, dark, { p: [s * 10, m + 6, z + 9.2] });
  }
  if (kind === 'ruessel') {
    const line = [
      [0, m + 16, skull.z(0, m + 16) - 10],
      [0, m + 12, skull.z(0, m + 12) + 16],
      [0, m - 14, skull.z(0, m) + 34],
      [0, m - 44, skull.z(0, m) + 34],
      [0, m - 58, skull.z(0, m) + 52],
      [0, m - 46, skull.z(0, m) + 68],
    ];
    nose.add(sweep(line, [23, 21, 17.5, 14.5, 12.5, 12], { rows: 40, seg: 20 }), SLOT.fur, {
      kind: KIND.limb,
      along: along(line, 0, 0.6),
    });
    const curve = new THREE.CatmullRomCurve3(
      line.map((p) => new THREE.Vector3(...p)),
      false,
      'centripetal',
    );
    for (let i = 0; i < 6; i += 1) {
      const t = 0.34 + i * 0.1;
      const p = curve.getPointAt(t);
      const g = ring(18.6 - t * 6.5, 1.5, 26, 6, Math.PI);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(t));
      g.applyQuaternion(q);
      g.translate(p.x, p.y, p.z);
      nose.add(g, SLOT.claw, dark);
    }
  }
  if (kind === 'schnabel' || kind === 'ente') {
    // The upper side slopes towards the viewer, otherwise a beak seen from the front is a line.
    const wide = kind === 'ente';
    const [w, high, long] = wide ? [33, 21, 50] : [21, 24, 40];
    const y0 = m + (wide ? 3 : 6);
    const z0 = skull.z(0, y0 + 8) - 12;
    const fall = (t) => (wide ? -27 * t + 11 * t ** 3 : -13 * t - 9 * t * t);
    const half = (top, k = 1) =>
      grid(
        (u, v) => {
          const a = u * Math.PI;
          const end = wide ? Math.sqrt(Math.max(0, 1 - v ** 7)) : (1 - v) ** 0.62;
          const across = wide ? (0.94 + 0.2 * v * v) * end : end;
          const tall = top
            ? (wide ? high * (1 - 0.72 * v ** 0.8) : high * (1 - v) ** 0.8) * end
            : -(wide ? 8 : 9) * end;
          return new THREE.Vector3(
            Math.cos(a) * w * across * k,
            y0 + Math.sin(a) ** (top ? 0.8 : 1) * tall + fall(v) + 3 * Math.cos(a) ** 2 * (wide ? 1 : 0),
            z0 + long * v * k,
          );
        },
        30,
        20,
        { inside: !top },
      );
    nose.add(half(true), SLOT.horn, { shine: 0.5 });
    nose.add(half(false, 0.9), SLOT.claw, dark);
    jaw.add(half(false, 0.93), SLOT.horn, dark);
    for (const s of [-1, 1])
      nose.add(ball(2.6, 1.8, 1.8, 10), SLOT.claw, dark, {
        p: [s * w * 0.26, y0 + high * (wide ? 0.72 : 0.66), z0 + long * (wide ? 0.27 : 0.3)],
      });
    return { nose, jaw, hinge: [0, y0, z0 + 6] };
  }
  return { nose, jaw };
}
