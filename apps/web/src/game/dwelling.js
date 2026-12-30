/*
 * A house that somebody lives in. From afar it is drawn from plainer shapes, nearby with everything,
 * and it can be opened for a look inside. A pennant beside the door is up as long as somebody is in.
 */
import * as THREE from 'three';
import { House } from '../house/house.js';
import { BORDERS, field, N, OPEN, parse, SHUT, sidesOf } from '../house/plan.js';
import { H, R, RISE, spot } from '../house/shape.js';
import { unpack } from '../house/share.js';
import { placeOf } from '../house/things.js';
import { ball, Kit, limb, plate, VEIL } from '../kit.js';
import { CREAM, WOOD } from './goods.js';
import { exitsOf } from './storey.js';

/** How far the ground floor lies above the highest ground under the house. */
const SILL = 0.24;
/** From here on the plainer shapes do. The two distances differ, so that nothing flickers between them. */
const NEAR = [24, 28];

/**
 * Where a plan stands on its lot: the middle of its rooms lies in the middle of the lot. On a lot with room for
 * all nine fields (whole) every field has its place, so that a house can grow there without ever moving.
 */
export function standing(plan, { x, z, turn = 0, whole = false }, height) {
  const rooms = [];
  for (let k = 0; k < N; k += 1)
    for (let i = 0; i < N; i += 1) if (plan.high[field(i, k)]) rooms.push([...spot(i, k), plan.high[field(i, k)]]);
  const middle = whole
    ? [0, 0]
    : [0, 1].map((n) => (Math.min(...rooms.map((r) => r[n])) + Math.max(...rooms.map((r) => r[n]))) / 2);
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  /** From the frame of the house into the world, without the height. */
  const out = (u, v) => [
    x + (u - middle[0]) * cos + (v - middle[1]) * sin,
    z - (u - middle[0]) * sin + (v - middle[1]) * cos,
  ];
  let top = -9;
  const under = whole ? [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a * R, b * R])) : rooms;
  const wide = whole ? R : R + 0.6;
  for (const [u, v] of under)
    for (let a = -4; a <= 4; a += 1)
      for (let b = -4; b <= 4; b += 1) top = Math.max(top, height(...out(u + (a / 8) * wide, v + (b / 8) * wide)));
  const [ox, oz] = out(0, 0);
  return { at: new THREE.Vector3(ox, top + SILL, oz), out, rooms };
}

/** The front door in the frame of the house: the middle of its threshold and the way out. */
export function doorOf(plan) {
  let best = null;
  for (const key of BORDERS) {
    if (plan.of(key) === SHUT || plan.context(key) !== 'ground') continue;
    const { axis, i, k } = parse(key);
    const [first, second] = sidesOf(key);
    const side = plan.isRoom(...first) ? 1 : -1;
    const out = axis === 'z' ? [0, side] : [side, 0];
    const at = axis === 'z' ? [(i - 1) * R, (k - 1.5) * R] : [(i - 1.5) * R, (k - 1) * R];
    const cost = (out[1] > 0 ? 0 : out[0] ? 4 : 8) + (plan.of(key) === OPEN ? 2 : 0) + Math.abs(i - 1) * 0.5 - k * 0.6;
    if (!best || cost < best.cost) best = { key, at, out, cost, room: side > 0 ? first : second };
  }
  return best;
}

export class Dwelling {
  open = false;
  /** Furniture and presents, once somebody has been inside. */
  inside = null;
  presents = null;
  /** Does the pennant fly? */
  home = false;
  up = 0;
  /** Is somebody in and awake? Then there is light behind the windows after dusk. */
  awake = true;
  light = null;

  /** lot: { x, z, turn }. height(x, z): the ground. tone: of the pennant, none without it. */
  constructor({ lot, height, parent, tone = null }) {
    Object.assign(this, { lot, height });
    this.group = new THREE.Group();
    parent.add(this.group);
    if (tone) this.raise(tone);
  }

  /** text: the plan as a text. Only what has changed grows anew. */
  show(text, { still = false } = {}) {
    if (text === this.text) return this;
    this.text = text;
    this.plan = typeof text === 'string' ? unpack(text) : text;
    const { at, out, rooms } = standing(this.plan, this.lot, this.height);
    Object.assign(this, { at, out, rooms });
    this.group.position.copy(at);
    this.group.rotation.y = this.lot.turn ?? 0;
    this.group.updateMatrixWorld(true);
    this.ground = (u, v) => this.height(...this.out(u, v)) - this.at.y;
    if (this.near) {
      this.near.ground = this.ground;
      this.near.show(this.plan, { still });
      this.bound();
    }
    if (this.far) {
      this.far.ground = this.ground;
      this.far.show(this.plan, { still: true });
    }
    const door = doorOf(this.plan);
    const onGround = (u, v) => {
      const [x, z] = this.out(u, v);
      return new THREE.Vector3(x, this.height(x, z), z);
    };
    const place = (far, aside = 0) =>
      onGround(
        door.at[0] + door.out[0] * far - door.out[1] * aside,
        door.at[1] + door.out[1] * far + door.out[0] * aside,
      );
    /** In front of the door, and the way one looks from there into the house. mid: the middle of its threshold in the frame of the house. */
    this.door = {
      ...door,
      mid: door.at,
      at: place(1.35),
      face: Math.atan2(-door.out[0], -door.out[1]) + (this.lot.turn ?? 0),
    };
    /** All doors on the ground, the front door first: some houses have parts that one gets into only from outside. */
    this.ways = exitsOf(this.plan)
      .map((way) => ({
        ...way,
        at: onGround(...way.out),
        leads: way.turn + (this.lot.turn ?? 0),
        sill: onGround(...way.mid),
      }))
      .sort((a, b) => (b.key === door.key) - (a.key === door.key));
    this.top = Math.max(...rooms.map(([, , n]) => n)) * H + RISE * 2;
    if (this.mast) this.mast.group.position.copy(place(0.55, 1.62));
    return this;
  }
  /** From the world into the frame of the house. */
  inHouse({ x, z }) {
    const { x: u, z: v } = this.group.worldToLocal(new THREE.Vector3(x, this.at.y, z));
    return { x: u, z: v };
  }
  /** Opens a door for whoever stands at this place in the world, as long as it is called. See House.usher. */
  usher(key, place) {
    return this.detail().usher(key, this.inHouse(place));
  }
  /** Where a ray in the world meets a wall or a piece of furniture on this storey, if it does so before it has come that far. */
  stops(ray, level, far) {
    const own = ray.clone().applyMatrix4(this.group.matrixWorld.clone().invert());
    const met = Math.min(far, this.near?.hit(own)?.far ?? far, this.inside?.hit(own, level)?.far ?? far);
    return met < far ? ray.at(met, new THREE.Vector3()) : null;
  }
  /** How high one stands on the way through a door: on the floor, on the steps, on the ground. far: metres from the wall, outwards. */
  doorstep({ x, z }, far) {
    return Math.max(this.height(x, z), this.at.y - Math.max(0, far - 0.3) * 0.62);
  }
  /** The middle of a piece of furniture in the frame of the house. */
  centre = placeOf;
  /** What one bumps into. */
  get solid() {
    const place = { x: this.at.x, z: this.at.z, turn: this.lot.turn ?? 0 };
    const boxes = this.rooms.map(([u, v, n]) => ({
      place,
      x: u,
      z: v,
      w: R / 2 + 0.1,
      d: R / 2 + 0.1,
      high: this.at.y + n * H + 1,
    }));
    const circles = this.mast ? [{ x: this.mast.group.position.x, z: this.mast.group.position.z, r: 0.12 }] : [];
    return { boxes, circles };
  }

  raise(tone) {
    const kit = new Kit();
    kit
      .add(limb([0, -0.4, 0], [0, 2.7, 0], 0.05, 0.036, 10), WOOD[0])
      .add(ball(0.066, 0.066, 0.066, 12), CREAM, { p: [0, 2.74, 0] });
    const group = new THREE.Group();
    const flag = this.cloth(tone);
    group.add(kit.mesh([0, 0, 0], VEIL), flag);
    this.group.parent.add(group);
    this.mast = { group, flag, tone };
  }
  cloth(tone) {
    const kit = new Kit();
    kit
      .add(plate('M0.03,-0.27 L0.86,0 L0.03,0.27 Z', 0.022, 0.006), tone)
      .add(plate('M0.03,-0.27 L0.17,-0.225 L0.17,0.225 L0.03,0.27 Z', 0.03, 0.006), CREAM);
    return kit.mesh([0, 0, 0], VEIL);
  }
  /** Another pennant at the same pole, for whoever moves in. */
  dye(tone) {
    if (this.mast.tone === tone) return;
    this.mast.flag.geometry.dispose();
    this.mast.flag.geometry = this.cloth(tone).geometry;
    this.mast.tone = tone;
  }

  bound() {
    const { mesh } = this.near;
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere.radius += 6;
    mesh.frustumCulled = true;
  }
  /** Draws the house with everything there is. */
  detail() {
    if (this.near) return this.near;
    this.near = new House({ ground: this.ground }).show(this.plan, { still: true });
    this.bound();
    this.group.add(this.near.group);
    return this.near;
  }

  /** at: where one is looking. eye: the camera. */
  live(t, dt, at, eye, wind = 1) {
    const away = Math.hypot(at.x - this.at.x, at.z - this.at.z);
    const near = this.open || away < NEAR[this.near?.group.visible ? 1 : 0];
    if (near) {
      this.detail();
      this.near.live(dt, this.group.worldToLocal(eye.clone()));
    } else if (!this.far) {
      this.far = new House({ distant: true, ground: this.ground }).show(this.plan, { still: true });
      this.group.add(this.far.group);
    }
    if (this.near) this.near.group.visible = near;
    if (this.far) this.far.group.visible = !near;
    this.light =
      this.light === null ? Number(this.awake) : Math.min(1, Math.max(0, this.light + (this.awake ? dt : -dt) * 1.4));
    for (const house of [this.near, this.far]) if (house) house.home.value = this.light;
    // The walls take a moment to close, and so long one still sees what is behind them.
    this.shown = this.open || this.near?.ajar ? 0.5 : Math.max(0, (this.shown ?? 0) - dt);
    for (const inner of [this.inside, this.presents]) if (inner) inner.group.visible = this.shown > 0;
    if (!this.mast) return;
    const { group, flag } = this.mast;
    group.visible = !this.open;
    const want = this.home ? 1 : 0;
    this.up += Math.max(-dt * 0.7, Math.min(dt * 0.7, want - this.up));
    // Whoever goes out takes the pennant along: a bare pole means that nobody is in.
    const full = Math.min(1, this.up * 2.5);
    flag.visible = full > 0.01;
    flag.scale.setScalar(Math.max(0.01, full * (2 - full)));
    flag.position.y = 1.5 + 0.84 * this.up;
    flag.rotation.set(
      0,
      0.35 * this.up + Math.sin(t * 2.6 + this.at.x) * 0.13 * wind,
      -(1 - this.up) * 1.1 + Math.sin(t * 5.2 + this.at.x) * 0.05 * wind,
    );
  }
  remove() {
    this.group.removeFromParent();
    this.mast?.group.removeFromParent();
    for (const house of [this.near, this.far]) house?.mesh.geometry.dispose();
  }
}
