/* A house that stands in the scene: it redraws itself from a plan, lets new pieces grow and opens for a look inside. */
import * as THREE from 'three';
import { draw } from './build.js';
import { cloth, Table } from './cloth.js';
import { LEVELS } from './plan.js';
import { H, SIDES } from './shape.js';

const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
/** How far a door opens, and how many times a second it could do so: it falls shut a little slower. */
const WIDE = 1.72;
const SWING = [3.6, 2.4];
const smooth = (t) => t * t * (3 - 2 * t);
/** Far above every roof. */
const SKY = LEVELS * H + 9;

export class House {
  /** distant: a house one only sees from afar. It is drawn from plainer shapes and has nothing inside. */
  constructor({ ground, distant = false } = {}) {
    this.ground = ground;
    this.distant = distant;
    this.table = new Table();
    const { material, shadow, shut, home } = cloth(this.table);
    /** 1 while snow may lie on it, 0 while one looks inside or builds. */
    this.shut = shut;
    /** 1 while there is light behind the windows after dusk. */
    this.home = home;
    this.bare = false;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.customDepthMaterial = shadow;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.mesh);
    this.pieces = [];
    this.byKey = new Map();
    /** The storey one looks into, or null from outside. */
    this.level = null;
    this.cut = new Map();
    this.growing = new Map();
    this.glow = new Map();
    /** The doors that are not shut: key -> { side: 1 outwards or -1 inwards, k: 0…1, held: seconds it still stays open }. */
    this.doors = new Map();
  }

  /** Draws the plan. Pieces that look different from before grow anew. */
  show(plan, { still = false } = {}) {
    const next = draw(plan, { ground: this.ground, distant: this.distant });
    const old = new Map(this.pieces.map((p) => [p.key, p]));
    this.mesh.geometry.dispose();
    this.mesh.geometry = next.geometry;
    if (this.distant) {
      // The world bends downwards far away, so there has to be some room around the house.
      next.geometry.computeBoundingSphere();
      next.geometry.boundingSphere.radius += 6;
      this.mesh.frustumCulled = true;
    }
    this.plan = plan;
    this.pieces = next.pieces;
    this.roofs = next.roofs;
    this.lamps = next.lamps;
    this.smokes = next.smokes;
    this.tip = next.tip;
    this.byKey = new Map(this.pieces.map((p) => [p.key, p]));
    const growing = new Map();
    let order = 0;
    for (const piece of this.pieces) {
      const same = old.get(piece.key)?.sign === piece.sign;
      const running = this.growing.get(piece.key);
      if (!still && !same) growing.set(piece.key, { t: -0.012 * Math.min(12, order++), kind: piece.kind });
      else if (running) growing.set(piece.key, running);
      if (!this.cut.has(piece.key)) this.cut.set(piece.key, this.level === null ? SKY : this.plane(piece));
    }
    this.growing = growing;
    this.fresh = [...growing.keys()].filter((key) => old.get(key)?.sign !== this.byKey.get(key).sign);
    this.pose();
    return this;
  }

  /** The height above which a piece is cut away. */
  plane(piece, eye = this.eye) {
    if (this.level === null) return SKY;
    const floor = this.level * H;
    const top = floor + H - 0.42;
    // What belongs to a higher storey goes entirely, with its eaves and brackets.
    if (piece.level > this.level) return floor + 1.4;
    if (piece.level < this.level || (piece.kind !== 'wall' && !piece.walls)) return top;
    if (piece.walls) return Math.max(...piece.walls.map((w) => this.plane(w, eye)));
    return this.hides(piece, eye) ? floor + 0.38 : top;
  }
  /** Does this wall stand between the eye and the room one looks at? */
  hides(piece, eye) {
    if (!eye) return false;
    const [x, , z] = piece.pivot;
    if (!piece.inside) {
      const [ox, oz] = SIDES[piece.side];
      return ox * (eye.x - x) + oz * (eye.z - z) > 0;
    }
    if (!this.focus) return true;
    // Walls in front of the middle of the room are in the way, those behind it are its background.
    const [dx, dz] = [eye.x - this.focus.x, eye.z - this.focus.z];
    return dx * (x - this.focus.x) + dz * (z - this.focus.z) > -0.2 * Math.hypot(dx, dz);
  }

  /** Looks into a storey, or closes the house with null. */
  open(level, focus = null) {
    this.level = level;
    this.focus = focus;
  }

  /**
   * Somebody comes to a door. It opens away from them and stays open as long as this is called again and again.
   * at: { x, z } in the frame of the house. Tells whether the door has just begun to open.
   */
  usher(key, at) {
    const wall = this.byKey.get(key);
    // A porch has nothing that could open.
    if (!this.byKey.has(`l${key}`)) return false;
    const now = this.doors.get(key);
    if (now) {
      const shut = now.held < 0;
      now.held = 0.2;
      return shut && now.k < 0.3;
    }
    const [ox, oz] = SIDES[wall.side];
    this.doors.set(key, {
      side: ox * (at.x - wall.pivot[0]) + oz * (at.z - wall.pivot[2]) > 0 ? -1 : 1,
      k: 0,
      held: 0.2,
    });
    return true;
  }
  /** Is any door open? */
  get ajar() {
    return this.doors.size > 0;
  }

  /** eye: where the camera stands, in the frame of the house. Tells whether a shape has changed. */
  live(dt, eye) {
    this.eye = eye;
    const closed = this.level === null && !this.bare ? 1 : 0;
    this.shut.value += Math.max(-dt * 5, Math.min(dt * 1.6, closed - this.shut.value));
    let moving = false;
    for (const piece of this.pieces) {
      const want = this.plane(piece);
      const now = Math.min(this.cut.get(piece.key), SKY);
      const step = (want < now ? -1 : 1) * dt * (Math.abs(want - now) > 3 ? 26 : 11);
      const at = Math.abs(want - now) <= Math.abs(step) ? want : now + step;
      if (at !== now) moving = true;
      this.cut.set(piece.key, at);
    }
    for (const [key, g] of this.growing) {
      g.t += dt * 2.6;
      moving = true;
      if (g.t >= 1) this.growing.delete(key);
    }
    let turning = false;
    for (const [key, door] of this.doors) {
      door.held -= dt;
      door.k = Math.min(1, Math.max(0, door.k + (door.held > 0 ? SWING[0] : -SWING[1]) * dt));
      if (door.held < 0 && !door.k) this.doors.delete(key);
      turning = true;
    }
    let glowing = false;
    for (const [key, v] of this.glow) {
      const want = this.lit === key ? this.strength : 0;
      if (v === want && want) continue;
      const at = v + (want - v) * Math.min(1, dt * 14);
      if (!want && at < 0.01) this.glow.delete(key);
      else this.glow.set(key, Math.abs(want - at) < 0.01 ? want : at);
      glowing = true;
    }
    if (moving || glowing || turning) this.pose();
    return moving;
  }
  /** Lights up one piece, for pointing at it. */
  light(key, strength = 1) {
    this.lit = key;
    this.strength = strength;
    if (key && !this.glow.has(key)) this.glow.set(key, 0);
  }

  pose() {
    for (const piece of this.pieces) {
      const g = this.growing.get(piece.key);
      const t = g ? Math.max(0, g.t) : 1;
      const tall = g ? Math.max(0.02, back(t)) : 1;
      this.table.set(piece.slot, {
        cut: this.cut.get(piece.key) ?? SKY,
        tall,
        wide: g
          ? piece.kind === 'roof' || piece.kind === 'terrace'
            ? 0.86 + 0.14 * back(t)
            : 0.94 + 0.06 * back(t)
          : 1,
        glow: this.glow.get(piece.of ?? piece.key) ?? 0,
        pivot: piece.pivot,
        swing: piece.turns ? this.swung(piece) : 0,
      });
    }
  }

  /** How far the leaf of a door has turned around its hinge. */
  swung({ of, turns }) {
    const door = this.doors.get(of);
    return door ? turns * door.side * WIDE * smooth(door.k) : 0;
  }

  /** What a ray meets first: { piece, key, at }. Ray in the frame of the house. eye: whose view decides what is cut away. */
  hit(ray, { wide = 0, eye = this.eye } = {}) {
    let best = null;
    const { origin: o, direction: d } = ray;
    for (const piece of this.pieces) {
      const cut = this.plane(piece, eye);
      for (const box of piece.boxes) {
        const min = [...box.min];
        const max = [...box.max];
        if (min[1] > cut) continue;
        max[1] = Math.min(max[1], cut + (cut < max[1] && piece.kind === 'wall' ? wide * 2 : 0));
        if (wide && piece.kind === 'wall')
          for (const n of [0, 2])
            if (max[n] - min[n] < 1) {
              min[n] -= wide;
              max[n] += wide;
            }
        let near = 0;
        let far = 1e9;
        for (const [n, axis] of ['x', 'y', 'z'].entries()) {
          const inv = 1 / (d[axis] || 1e-9);
          let [a, b] = [(min[n] - o[axis]) * inv, (max[n] - o[axis]) * inv];
          if (a > b) [a, b] = [b, a];
          near = Math.max(near, a);
          far = Math.min(far, b);
        }
        if (near > far || (best && near >= best.far)) continue;
        best = { piece, key: box.key ?? piece.key, far: near, at: o.clone().addScaledVector(d, near) };
      }
    }
    return best;
  }
}
