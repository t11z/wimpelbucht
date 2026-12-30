/*
 * Where the boats of the others are drawn. The own boat always lies right beside the jetty, so theirs lie at other places
 * here than on their own pages. They leave from where they lie here and come round into their own way little by little, and
 * nobody sees a boat jump. The boats of guests hang on a rope behind the one that they travel in.
 */
import * as THREE from 'three';
import { clamp, wrap } from '../actors.js';
import { limb, paint, SHARED } from '../kit.js';

/** Metres of rope between two boats. */
const ROPE = 2.9;
/** Half as wide as a boat is, with a little water beside it. */
const BEAM = 1.42;
/** Whatever is further away than this has not sailed there. Metres. */
const LEAP = 60;
/** Out of the harbour one goes straight ahead for so many metres, and is on one's own way after so many. */
const [STRAIGHT, JOINED] = [5, 26];
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const between = (a, b, k) => ({
  x: a.x + (b.x - a.x) * k,
  z: a.z + (b.z - a.z) * k,
  turn: a.turn + wrap(b.turn - a.turn) * k,
});
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Where one boat is drawn, as { x, z, turn }. */
export class Keel {
  at = null;
  /** What it does: lie, lead or hang. */
  #does = null;
  /** The way from where it was to where it belongs now. */
  #way = null;
  #berth = null;

  lose() {
    this.at = null;
    this.#does = null;
    this.#way = null;
    this.#berth = null;
  }
  shift(dx, dz) {
    for (const p of [this.at, this.#way?.from, this.#way?.last, this.#berth])
      if (p) {
        p.x += dx;
        p.z += dz;
      }
  }

  /** Lies at the quay: { x, z, turn, lane }. lane: which way the open sea is, if one gets there only along a straight line. */
  lie(berth, dt) {
    const known = this.at && apart(this.at, berth) < LEAP;
    const same = this.#berth && apart(this.#berth, berth) < 0.01;
    const from = this.#does;
    this.#does = 'lie';
    this.#berth = { x: berth.x, z: berth.z };
    if (!known) {
      this.#way = null;
      this.at = between(berth, berth, 0);
      return;
    }
    if (!same || from !== 'lie') {
      const far = apart(this.at, berth);
      // Whoever only moves up along the quay takes their time, and goes straight there.
      const up = from === 'lie';
      const seconds = up ? 3.2 : clamp(far / 2.3, 0.6, 7);
      this.#way = far > 0.05 ? { from: { ...this.at }, k: 0, seconds, up } : null;
    }
    const way = this.#way;
    if (!way) {
      this.at = between(berth, berth, 0);
      return;
    }
    way.k = Math.min(1, way.k + dt / way.seconds);
    const { k } = way;
    this.at = between(way.from, berth, smooth(0, 1, k));
    if (berth.lane !== undefined && !way.up) {
      // First to its lane, and then along it.
      const [s, c] = [Math.sin(berth.lane), Math.cos(berth.lane)];
      const [dx, dz] = [way.from.x - berth.x, way.from.z - berth.z];
      const [out, side] = [dx * s + dz * c, dx * c - dz * s];
      const across = side * (1 - smooth(0, 0.6, k));
      const clear = Math.abs(side) > 1.5 ? 7.5 * smooth(0, 0.3, k) : 0;
      const along = Math.max(out * (1 - smooth(0.4, 1, k)), clear * (1 - smooth(0.55, 1, k)));
      Object.assign(this.at, { x: berth.x + s * along + c * across, z: berth.z + c * along - s * across });
    }
    if (k === 1) this.#way = null;
  }

  /** Sails to where it is said to be. does: lead, or hang on a rope. lane as above, for whoever leaves. */
  sail(to, does, lane) {
    if (!this.at || apart(this.at, to) > LEAP) this.#way = null;
    else if (this.#does !== does) {
      const leaves = this.#does === 'lie' || (this.#way && this.#way.gone < STRAIGHT);
      this.#way = {
        from: { ...this.at },
        last: { x: to.x, z: to.z },
        gone: 0,
        waits: leaves && lane !== undefined,
        lane: leaves ? lane : undefined,
        range: leaves ? [STRAIGHT, JOINED] : [0, 9],
      };
    }
    this.#does = does;
    this.#berth = null;
    const way = this.#way;
    if (!way) {
      this.at = between(to, to, 0);
      return;
    }
    const [dx, dz] = [to.x - way.last.x, to.z - way.last.z];
    way.last = { x: to.x, z: to.z };
    if (way.lane === undefined) {
      way.from.x += dx;
      way.from.z += dz;
    } else {
      // Straight out, but never ahead of where it belongs: a boat that is towed waits until it is pulled.
      const [s, c] = [Math.sin(way.lane), Math.cos(way.lane)];
      const on = Math.max(0, (to.x - way.from.x) * s + (to.z - way.from.z) * c);
      if (on) way.waits = false;
      way.from.x += s * on;
      way.from.z += c * on;
    }
    if (!way.waits) way.gone += Math.hypot(dx, dz);
    const k = smooth(...way.range, way.gone);
    this.at = between(way.from, to, k);
    if (k === 1) this.#way = null;
  }
}

/** How far a boat has to go so that it does not lie in another one: { x, z }. Both are { x, z, turn, length }. */
function aside(one, other) {
  const [s, c] = [Math.sin(other.turn), Math.cos(other.turn)];
  const half = other.length / 2 - BEAM;
  const push = { x: 0, z: 0 };
  let most = 0;
  for (const k of [-1, 0, 1]) {
    const on = k * (one.length / 2 - BEAM);
    const [x, z] = [one.x + Math.sin(one.turn) * on - other.x, one.z + Math.cos(one.turn) * on - other.z];
    const along = clamp(x * s + z * c, -half, half);
    const [dx, dz] = [x - s * along, z - c * along];
    const far = Math.hypot(dx, dz);
    if (2 * BEAM - far <= most) continue;
    most = 2 * BEAM - far;
    Object.assign(push, far > 0.01 ? { x: (dx / far) * most, z: (dz / far) * most } : { x: c * most, z: -s * most });
  }
  return push;
}

/**
 * Where a boat of this length hangs behind another one, { x, z, turn, length }. hang is where it was, and it only moves
 * when the rope pulls: like a trailer, its bow points at whatever pulls it.
 */
export function pulled(hang, before, length, dt) {
  const [s, c] = [Math.sin(before.turn), Math.cos(before.turn)];
  const hook = { x: before.x - (s * before.length) / 2, z: before.z - (c * before.length) / 2 };
  const reach = ROPE + length / 2;
  if (!hang || apart(hang, hook) > LEAP / 2) return { x: hook.x - s * reach, z: hook.z - c * reach, turn: before.turn };
  const [dx, dz] = [hook.x - hang.x, hook.z - hang.z];
  const far = Math.hypot(dx, dz) || 1;
  // The rope does not push. Only when the other one comes too close it moves out of the way.
  const go = far > reach ? far - reach : far < length / 2 + 0.7 ? far - length / 2 - 0.7 : 0;
  const next = {
    x: hang.x + (dx / far) * go,
    z: hang.z + (dz / far) * go,
    turn: hang.turn + wrap(Math.atan2(dx, dz) - hang.turn) * (1 - Math.exp(-2.4 * dt)),
  };
  // Whoever turns round on the spot has it beside them for a while.
  const push = aside({ ...next, length }, before);
  next.x += push.x;
  next.z += push.z;
  return next;
}

const HEMP = ['#D9BC8A', '#B08F5E'];
/** A rope between two boats. It hangs down a little, and more so when they are close together. */
export class Rope {
  constructor() {
    this.shape = paint(limb([0, 0, 0], [0, 0, 1], 0.028, 0.028, 7), HEMP);
    this.shape.computeBoundingSphere();
    this.rest = this.shape.attributes.position.array.slice();
    this.mesh = new THREE.Mesh(this.shape, SHARED);
    this.mesh.frustumCulled = false;
  }
  /** from the stern of one to the bow of the other */
  tie(from, to) {
    const { mesh, shape, rest } = this;
    const { position } = shape.attributes;
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const long = Math.max(0.1, Math.hypot(dx, dz));
    // Nobody has tied it yet, as long as they have not come together.
    mesh.visible = long < ROPE * 2;
    if (!mesh.visible) return;
    const sag = clamp(0.14 + (ROPE + 0.3 - long) * 0.45, 0.14, 0.75);
    for (let n = 0; n < position.count; n += 1) {
      const [y, z] = [rest[n * 3 + 1], clamp(rest[n * 3 + 2], 0, 1)];
      // Below the water nobody sees it, and it would only shine through.
      position.array[n * 3 + 1] = Math.max(-0.12 - from.y, y + dy * z - 4 * sag * z * (1 - z));
    }
    position.needsUpdate = true;
    mesh.position.set(from.x, from.y, from.z);
    mesh.rotation.y = Math.atan2(dx, dz);
    mesh.scale.set(1, 1, long);
  }
}
