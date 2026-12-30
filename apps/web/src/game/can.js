/*
 * The watering can, in the right hand. How one goes round with it is in tending.js: every marked plant gets its share, and a
 * row of a field gets it in one swing from one side to the other. The can never runs empty, and nobody has asked yet how it
 * does that.
 */
import * as THREE from 'three';
import { towards, wrap } from '../actors.js';
import { ball, Kit, limb, ring, sweep, turned } from '../kit.js';
import { BERRY, CREAM, STEEL, SUN } from './goods.js';
import { Tending } from './tending.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
/** Where the hand takes hold of it, and where the water comes out. Metres, seen from the middle of its bottom. */
const GRIP = 0.262;
const ROSE = V(0, 0.205, 0.292);
/** How long a plant gets water if it is the last one, if more are waiting, and how long the swing over a row takes. */
const [CARE, PASS, SWING] = [0.85, 0.3, 0.42];
/** When the water has got there, as a part of that time. */
const SOAKED = 0.42;
const WATER = ['#D6F2FC', '#8FCDEE', 1];

function shape(kit) {
  // The body, with a rim at the top and at the bottom, half covered at the front.
  kit.add(
    turned(
      [
        [0, 0],
        [0.104, 0],
        [0.112, 0.012],
        [0.104, 0.024],
        [0.098, 0.15],
        [0.106, 0.162],
        [0.098, 0.174],
        [0.088, 0.168],
        [0.084, 0.14],
        [0, 0.138],
      ],
      34,
    ),
    SUN,
  );
  for (const [r, y] of [
    [0.108, 0.013],
    [0.102, 0.162],
  ])
    kit.add(ring(r, 0.0095, 34, 7), BERRY, { p: [0, y, 0], r: [90, 0, 0] });
  kit.add(ball(0.083, 0.012, 0.083, 24), ['#8FD3F4', '#58B8E0', 0.6], { p: [0, 0.142, 0] });
  // The spout, and the rose with its holes.
  kit.add(
    sweep(
      [
        [0, 0.045, 0.092],
        [0, 0.085, 0.165],
        [0, 0.165, 0.252],
      ],
      [0.03, 0.022, 0.017],
      { rows: 16, seg: 12 },
    ),
    SUN,
  );
  kit.add(limb([0, 0.158, 0.246], [0, 0.19, 0.276], 0.018, 0.045, 18), BERRY);
  kit.add(ball(0.046, 0.046, 0.014, 20), CREAM, { p: [0, 0.196, 0.282], r: [-47, 0, 0] });
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const [u, v] = [Math.sin(a) * 0.025, Math.cos(a) * 0.025];
    kit.add(ball(0.005, 0.005, 0.005, 6), STEEL, { p: [u, 0.196 + v * 0.73 + 0.0095, 0.282 - v * 0.68 + 0.0095] });
  }
  kit.add(limb([0, 0.135, 0.09], [0, 0.128, 0.205], 0.008, 0.008, 7), BERRY);
  // One handle over the top, and one at the back to tip it with.
  kit.add(
    sweep(
      [
        [0, 0.158, 0.088],
        [0, 0.25, 0.062],
        [0, GRIP, -0.01],
        [0, 0.236, -0.078],
        [0, 0.16, -0.1],
      ],
      0.0125,
      { rows: 30, seg: 9 },
    ),
    BERRY,
  );
  kit.add(
    sweep(
      [
        [0, 0.142, -0.1],
        [0, 0.128, -0.165],
        [0, 0.07, -0.168],
        [0, 0.03, -0.106],
      ],
      0.0125,
      { rows: 24, seg: 9 },
    ),
    BERRY,
  );
  // Somebody has painted a flower on each side.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      kit.add(ball(0.008, 0.017, 0.017, 9), CREAM, { p: [s * 0.1, 0.084 + Math.cos(a) * 0.023, Math.sin(a) * 0.023] });
    }
    kit.add(ball(0.009, 0.013, 0.013, 9), BERRY, { p: [s * 0.104, 0.084, 0] });
  }
}

/** One of them, with the hand at its origin. */
export function canMade() {
  const kit = new Kit();
  shape(kit);
  return kit.mesh([0, GRIP, 0]);
}

export class Can extends Tending {
  /** What the button in the corner says and shows. */
  name = 'Kanne';
  icon = 'can';
  /** What the others see of it. */
  get shows() {
    return this.pour ? 'water' : undefined;
  }
  /** Who gets water right now: { one, s, long, done }. */
  pour = null;
  tilt = 0;
  way = 0;
  side = 1;

  constructor(game, { walk, flurry }) {
    super(game, { walk });
    this.flurry = flurry;
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.visible = false;
    game.scene.add(this.root);
  }
  /** Both hands are on the way to it. */
  get free() {
    const { you, walk, game } = this;
    return super.free && !walk.away && !game.chapter?.jobs?.on && you.held < 0.1 && you.aimed < 0.1 && you.over < 0.1;
  }
  get busy() {
    return Boolean(this.pour);
  }
  /** How fast one gets along meanwhile. */
  get gait() {
    return this.pour?.one.wide ? 0.42 : 0.5;
  }
  take() {
    if (!this.made) {
      this.made = canMade();
      this.root.add(this.made);
    }
    if (!this.held) {
      this.game.noise.lid();
      this.way = this.you.turn;
    }
    super.take();
  }
  /** Waters this one. more: others are waiting, so nobody stops for it. done(ok): it has drunk. */
  serve(one, { more, done }) {
    this.pour = { one, s: 0, long: one.wide ? SWING : more ? PASS : CARE, done };
    this.side = -this.side;
    if (one.wide) this.game.noise.toss();
  }
  /** The rose of the can, in the world. */
  get rose() {
    this.root.updateWorldMatrix(true, false);
    return this.root.localToWorld(V(0, ROSE.y - GRIP, ROSE.z));
  }

  move(dt) {
    const { you } = this;
    // Whoever needs the hand for something else puts the can down.
    if (this.held && !this.free) this.drop();
    this.there = clamp(this.there + dt * (this.held ? 6 : -6));
    this.root.visible = this.there > 0;
    if (!this.there) return;
    if (this.pour) this.flow(dt);
    else {
      this.tilt += (0 - this.tilt) * Math.min(1, dt * 9);
      this.way += wrap(you.turn - this.way) * Math.min(1, dt * 10);
      you.twist += (0 - you.twist) * Math.min(1, dt * 10);
    }
    if (this.held)
      you.arms[1] = this.pour
        ? this.pour.one.wide
          ? { x: -1.32, z: 0.5, out: [0, 4, 16] }
          : { x: -1.02, z: 0.42, out: [0, 0, 14] }
        : { x: -0.1 + 0.12 * Math.sin(you.phase) * you.stride, z: 0.74 };
    const { x, y, z } = you.palm();
    this.root.position.set(x, y + 0.01, z);
    this.root.rotation.set(
      this.tilt + 0.12 * you.stride * Math.sin(you.phase + 0.7) * (1 - this.tilt),
      this.way + you.twist,
      0,
    );
    this.root.scale.setScalar(Math.max(0.01, this.held ? back(this.there) : this.there));
  }
  /** One plant, or one row, gets its water. */
  flow(dt) {
    const { pour, you, walk, flurry } = this;
    const { one } = pour;
    pour.s += dt;
    const k = clamp(pour.s / pour.long);
    // It takes a moment to tip the can, and as long to lift it again.
    const open = k > (pour.long > 0.5 ? 0.2 : 0.06) && k < 0.92;
    this.tilt += (0.78 - this.tilt) * Math.min(1, dt * 12);
    if (one.wide) {
      // The whole child swings along, from one end of the row to the other.
      you.twist = this.side * 1.15 * Math.sin((k - 0.5) * Math.PI);
      this.way += wrap(you.turn - this.way) * Math.min(1, dt * 10);
    } else {
      const face = towards(you.at, one);
      if (walk.speed < 0.5) walk.turnTo = face;
      this.way += wrap(towards(this.rose, one) - this.way) * Math.min(1, dt * 14);
      you.twist += (0 - you.twist) * Math.min(1, dt * 10);
    }
    if (open) {
      const from = this.rose;
      this.wet = (this.wet ?? 0) + dt * (one.wide ? 150 : 80);
      while (this.wet > 1) {
        this.wet -= 1;
        let to = { x: one.x + (Math.random() - 0.5) * 0.5, y: one.y, z: one.z + (Math.random() - 0.5) * 0.36 };
        let seconds = 0.26 + Math.random() * 0.06;
        if (one.wide) {
          // On which side of the child the can is right now, and how far along the row the water gets from there.
          const [wx, wz] = one.wide;
          const long = Math.hypot(wx, wz);
          const [ux, uz] = [wx / long, wz / long];
          const mid = (you.at.x - one.x) * ux + (you.at.z - one.z) * uz;
          const look = you.turn + you.twist;
          const swing = Math.sin(look) * ux + Math.cos(look) * uz;
          const along = clamp(
            mid + Math.sign(swing || 1) * (0.25 + Math.random() ** 0.7 * (0.6 + Math.abs(swing)) * long),
            -long,
            long,
          );
          const over = (Math.random() - 0.5) * 0.62;
          to = { x: one.x + ux * along - uz * over, y: one.y, z: one.z + uz * along + ux * over };
          seconds = 0.24 + 0.075 * Math.abs(along - mid) + Math.random() * 0.06;
        }
        flurry.send('drop', from, to, { tone: WATER, seconds, size: one.wide ? 1.15 : 0.95, stays: 0.12 });
      }
    }
    if (k > SOAKED && pour.done) {
      const { done } = pour;
      pour.done = null;
      done(one.give());
    }
    if (k < 1 || !this.pour) return;
    this.pour = null;
    if (one.last?.()) {
      you.hop(1);
      you.feel('happy', 2);
    }
  }
  drop() {
    if (!super.drop()) return false;
    this.pour = null;
    this.you.arms[1] = null;
    this.you.twist = 0;
    return true;
  }
  gone() {
    this.drop();
    this.there = 0;
    this.root.visible = false;
  }
}
