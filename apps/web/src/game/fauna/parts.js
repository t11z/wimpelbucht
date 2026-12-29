/*
 * What small creatures are made of: hulls that lie along z, domes over any outline, eyes, mouths, legs and
 * wings. Metres; a creature looks towards +z and is drawn as big as a loaf of bread, whatever it is.
 */
import * as THREE from 'three';
import { Body, ball, grid, Kit, limb, plate, put, sweep } from '../../kit.js';

export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const WHITE = ['#FFFFFF', '#DCE3F4', 0.4];
export const INK = ['#2B2742', '#1D1930', 0.9];
export const GLINT = ['#FFFFFF', '#FFFFFF', 0, 0.8];
export const MOUTH = ['#7C3550', '#5E2440'];

/** A creature under construction: a body, and parts that move on their own. */
export class Making {
  group = new THREE.Group();
  joints = [];
  kit = new Kit();
  /** A part that turns around a point. parent: another part. Its shapes are drawn around that point. */
  part([x, y, z], parent = null) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    (parent?.pivot ?? this.group).add(pivot);
    const made = { pivot, kit: new Kit() };
    this.joints.push(made);
    return made;
  }
  done() {
    if (this.kit.parts.length) this.group.add(this.kit.mesh());
    for (const { pivot, kit } of this.joints) if (kit.parts.length) pivot.add(kit.mesh());
    return this.group;
  }
}

/** A body along z with its nose to the front. rings: [z, half width, half height, y], from the tail to the nose. */
export class Hull {
  constructor(rings, square = 2) {
    this.body = new Body(
      rings.map(([z, w, h, y = 0]) => [z, w, h, 0, -y]),
      { square },
    );
  }
  skin(seg = 26, rows = 24) {
    return this.body.skin(seg, rows).rotateX(Math.PI / 2);
  }
  /** A layer on it, from z0 to z1 and between two angles: 0 is the back, a quarter turn the side at +x, half a turn the belly. */
  layer({ z0, z1, a0, a1, out = 0.0015, seg = 20, rows = 18 }) {
    const at = (a, v) => (typeof a === 'function' ? a(v) : a);
    return this.body
      .cloth({ y0: z0, y1: z1, a0: (v) => Math.PI - at(a1, v), a1: (v) => Math.PI - at(a0, v), out, seg, rows })
      .rotateX(Math.PI / 2);
  }
  /** A point on it. */
  at(z, a, out = 0) {
    const p = this.body.point(this.body.at(z), Math.PI - a, out);
    return V(p.x, -p.z, p.y);
  }
  /** A line drawn on it through [z, a] points. */
  line(points, r, { rows = 14, seg = 6, out = 0 } = {}) {
    return sweep(
      points.map(([z, a]) => this.at(z, a, out)),
      r,
      { rows, seg },
    );
  }
}

/** A dome over any outline. outline(a): how far it reaches; a = 0 is the front, a quarter turn +x. */
export const mound = (outline, high, { seg = 40, rows = 8 } = {}) =>
  grid(
    (u, v) => {
      const a = u * TAU;
      const r = outline(a) * Math.cos((v * Math.PI) / 2);
      return V(Math.sin(a) * r, high * Math.sin((v * Math.PI) / 2), Math.cos(a) * r);
    },
    seg,
    rows,
  );

const turnTo = (from, to) => new THREE.Quaternion().setFromUnitVectors(from, to);
/** The part of a ball around its upper pole, as far as "open" radians. */
const dome = (r, open, seg = 14, rows = 5) =>
  grid(
    (u, v) => {
      const p = open * (1 - v);
      return V(Math.sin(u * TAU) * Math.sin(p) * r, Math.cos(p) * r, Math.cos(u * TAU) * Math.sin(p) * r);
    },
    seg,
    rows,
  );

/**
 * An eye that looks along a direction. lid: the tone of an upper lid, shut: how far it is down, 0 to 1.
 * ring: the tone of a ring around the pupil. big: the size of the pupil.
 */
export function eye(kit, [x, y, z], r, look = [0, 0, 1], { lid = null, shut = 0.5, ring = null, big = 0.62 } = {}) {
  const d = V(...look).normalize();
  const side = V(0, 1, 0).cross(d);
  if (side.length() < 0.1) side.set(1, 0, 0);
  side.normalize();
  const up = d.clone().cross(side).normalize();
  const c = V(x, y, z);
  kit.add(ball(r, r, r, 14).translate(x, y, z), WHITE);
  if (ring)
    kit.add(
      ball(r * 0.8, r * 0.8, r * 0.8, 12).translate(
        ...c
          .clone()
          .addScaledVector(d, r * 0.27)
          .toArray(),
      ),
      ring,
    );
  const p = c.clone().addScaledVector(d, r * (1.13 - big));
  kit.add(ball(r * big, r * big, r * big, 12).translate(p.x, p.y, p.z), INK);
  const g = d.clone().addScaledVector(up, 0.62).addScaledVector(side, -0.42).normalize();
  const q = p.clone().addScaledVector(g, r * big * 0.94);
  kit.add(ball(r * 0.19, r * 0.19, r * 0.19, 7).translate(q.x, q.y, q.z), GLINT);
  if (lid) {
    const axis = up
      .clone()
      .multiplyScalar(Math.cos((1 - shut) * 1.1))
      .addScaledVector(d, -Math.sin((1 - shut) * 1.1))
      .normalize();
    kit.add(
      dome(r * 1.14, Math.PI * 0.5)
        .applyQuaternion(turnTo(V(0, 1, 0), axis))
        .translate(x, y, z),
      lid,
    );
  }
}
/** Both eyes, mirrored at x = 0. */
export const eyes = (kit, [x, y, z], r, [lx, ly, lz] = [0, 0, 1], opts) => {
  for (const s of [-1, 1]) eye(kit, [s * x, y, z], r, [s * lx, ly, lz], opts);
};

/** A drawn line of a mouth, in the plane that looks to the front. deep: how far it hangs, below zero it is a frown. */
export const smile = (kit, [x, y, z], wide, deep, r = 0.004, tone = MOUTH, bulge = 0) =>
  kit.add(
    sweep(
      [
        [x - wide, y, z - bulge],
        [x - wide * 0.55, y - deep * 0.76, z - bulge * 0.3],
        [x, y - deep, z],
        [x + wide * 0.55, y - deep * 0.76, z - bulge * 0.3],
        [x + wide, y, z - bulge],
      ],
      r,
      { rows: 12, seg: 6 },
    ),
    tone,
  );
/** An open laughing mouth with a tongue. */
export function laugh(kit, [x, y, z], wide, deep, tip = 0) {
  const w = wide;
  const d = deep;
  kit.add(
    plate(
      `M${-w},0 Q0,${-d * 0.25} ${w},0 C${w},${d * 0.8} ${w * 0.5},${d} 0,${d} C${-w * 0.5},${d} ${-w},${d * 0.8} ${-w},0 Z`,
      0.008,
      0.002,
      8,
    ),
    MOUTH,
    { p: [x, y, z], r: [tip, 0, 0] },
  );
  kit.add(ball(w * 0.5, d * 0.26, 0.004, 10), ['#F28FA5', '#D9708A'], {
    p: [x, y - d * 0.74, z + 0.003],
    r: [tip, 0, 0],
  });
}

/** A flat fin that stands along the middle. path: x to the front, y down as in every drawing. */
export function fin(kit, path, [x, y, z], tone, { thick = 0.009, rays = [], ray = null, r = [0, 0, 0] } = {}) {
  const parts = [plate(path, thick, thick * 0.32, 6).rotateY(-Math.PI / 2)];
  for (const [x0, y0, x1, y1] of rays) parts.push(limb([0, -y0, x0], [0, -y1, x1], thick * 0.62, thick * 0.5, 5));
  parts.forEach((g, i) => kit.add(g, i && ray ? ray : tone, { p: [x, y, z], r }));
}
/** The same flat fin at both sides. It stands off to +x and lies along z. */
export function flippers(kit, path, [x, y, z], tone, [rx, ry, rz], thick = 0.008) {
  for (const s of [-1, 1]) {
    const g = plate(path, thick, thick * 0.3, 6);
    put(g, { r: [rx, ry, rz] });
    put(g, { s: [s, 1, 1] });
    kit.add(g, tone, { p: [s * x, y, z] });
  }
}
/** A leg with bends, at both sides. */
export const legs = (kit, points, r, tone, seg = 6, rows = 10) => {
  for (const s of [-1, 1])
    kit.add(
      sweep(
        points.map(([x, y, z]) => [s * x, y, z]),
        r,
        { seg, rows },
      ),
      tone,
    );
};
/** A small cone, from a point outwards. */
export const spike = (from, way, long, r, seg = 5) => {
  const d = V(...way).normalize();
  const g = grid(
    (u, v) => V(Math.sin(u * TAU) * r * (1 - v * 0.96), v * long, Math.cos(u * TAU) * r * (1 - v * 0.96)),
    seg,
    2,
    { exact: true },
  );
  return g.applyQuaternion(turnTo(V(0, 1, 0), d)).translate(...from);
};
/** Fur: a ball whose skin rises in many small bumps. */
export const fluff = (rx, ry, rz, { around = 9, up = 6, much = 0.05, seg = 40, rows = 26 } = {}) =>
  grid(
    (u, v) => {
      const a = u * TAU;
      const p = (v - 0.5) * Math.PI;
      const k =
        1 +
        much *
          (Math.sin(a * around + Math.floor(v * up) * 1.6) * 0.5 + 0.5) *
          Math.abs(Math.sin(v * up * Math.PI)) *
          Math.cos(p) ** 0.5;
      return V(Math.sin(a) * Math.cos(p) * rx * k, Math.sin(p) * ry * k, Math.cos(a) * Math.cos(p) * rz * k);
    },
    seg,
    rows,
  );
/** An uneven round spot that lies on a surface(a, t, out). wide and high are given in a and t. */
export const blot = (surface, a0, t0, wide, high, turn = 0, out = 0.002) =>
  grid(
    (u, v) => {
      const a = u * TAU;
      const k = 1 - v;
      const rim = 1 + 0.11 * Math.cos(5 * a + turn) + 0.08 * Math.sin(2 * a + turn * 3);
      return surface(a0 + Math.cos(a) * rim * k * wide, t0 + Math.sin(a) * rim * k * high, k > 0.92 ? -0.0015 : out);
    },
    16,
    5,
  );
/** Directions that are spread evenly over a ball. */
export const spread = (n) =>
  Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    return [Math.sin(i * 2.39996) * r, y, Math.cos(i * 2.39996) * r];
  });
