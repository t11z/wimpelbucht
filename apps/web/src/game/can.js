/*
 * The watering can. Whoever waters takes it into the right hand, and it stays there as long as something close by is
 * still thirsty: meanwhile every plant one comes past gets its share. A row of a field gets it in one swing from one
 * side to the other. The can never runs empty, and nobody has asked yet how it does that.
 */
import * as THREE from 'three';
import { towards, wrap } from '../actors.js';
import { ball, Kit, limb, ring, sweep, turned } from '../kit.js';
import { BERRY, CREAM, STEEL, SUN } from './goods.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
/** Where the hand takes hold of it, and where the water comes out. Metres, seen from the middle of its bottom. */
const GRIP = 0.262;
const ROSE = V(0, 0.205, 0.292);
/** How long a plant gets water if somebody has asked for it, if one only comes past, and how long the swing over a row takes. */
const [CARE, PASS, SWING] = [0.85, 0.3, 0.42];
/** When the water has got there, as a part of that time. */
const SOAKED = 0.42;
/** How far a plant may be away that gets something in passing, and how near something thirsty has to be for the can to stay. */
const [REACH, NEAR] = [1.02, 6];
/** So far beside a plant one stands to water it. */
const BESIDE = 0.68;
/** It is put away so many seconds after the last plant has drunk. */
const STAYS = 1.5;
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

export class Can {
  /** How much of it is there, from 0 to 1, and for how many seconds more. */
  there = 0;
  left = 0;
  /** Who gets water right now: { one, s, long, given }. */
  pour = null;
  /** What somebody has asked for, before all that one only comes past. */
  asked = null;
  tilt = 0;
  way = 0;
  side = 1;
  /** So many have drunk since it was taken. */
  many = 0;
  held = false;

  /**
   * dry(): all that is thirsty here, one after the other: { id, x, y, z, far, wide?, give() }. far: how far the child is away from
   * it. wide: [x, z] from its middle to one end, for a row that gets its water in one swing. give() lets it drink and says if it did.
   */
  constructor(game, { walk, dry, flurry }) {
    Object.assign(this, { game, walk, dry, flurry });
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.visible = false;
    game.scene.add(this.root);
  }
  get you() {
    return this.game.actors.you;
  }
  /** Is it in the hand? */
  get out() {
    return this.left > 0;
  }
  take() {
    this.held = true;
    if (!this.made) {
      this.made = canMade();
      this.root.add(this.made);
    }
    if (!this.left) {
      this.game.noise.lid();
      this.many = 0;
      this.way = this.you.turn;
    }
    this.left = STAYS;
  }
  /** Waters this one, by its id. Resolves once it has drunk, or if nothing comes of it. */
  async water(id) {
    this.take();
    this.asked?.done();
    this.asked = null;
    const one = [...this.dry()].find((next) => next.id === id);
    if (!one) return;
    // Whoever stands in front of it hides it from whoever looks on, and takes a step to the side.
    const { walk, game } = this;
    if (Math.abs(wrap(towards(walk.at, one) - game.eye.now.yaw)) > 2.3) {
      const { x, z } = this.spot(one);
      if (!(await walk.to(x, z))) return;
    }
    await new Promise((done) => {
      this.asked = { id, done };
    });
  }
  /** Has one plant drunk, and are there more that could? */
  get more() {
    return this.out && !this.pour && this.many > 0 && [...this.dry()].some(({ wide, far }) => !wide && far < NEAR);
  }
  /** Where one stands to water it: to the right of it, as the camera sees it, because the can is in the nearer hand then. */
  spot({ x, z }) {
    const { yaw } = this.game.eye.now;
    return { x: x + Math.cos(yaw) * BESIDE, z: z - Math.sin(yaw) * BESIDE };
  }

  /** Who is next. What one has asked for goes first, then whatever is close enough while one walks past. */
  next(all) {
    const { walk, asked } = this;
    const meant = asked && all.find(({ id }) => id === asked.id);
    if (asked && !meant) {
      asked.done();
      this.asked = null;
    }
    if (meant && meant.far < REACH + 0.5) return meant;
    if (walk.speed < 0.5) return null;
    return all.filter(({ far, wide }) => far < (wide ? 0.55 : REACH)).sort((a, b) => a.far - b.far)[0] ?? null;
  }
  begin(one) {
    const { walk } = this;
    const mine = this.asked?.id === one.id;
    this.pour = { one, s: 0, long: one.wide ? SWING : mine && walk.speed < 0.5 ? CARE : PASS, given: false, mine };
    this.side = -this.side;
    if (one.wide) this.game.noise.toss();
  }
  /** The rose of the can, in the world. */
  get rose() {
    this.root.updateWorldMatrix(true, false);
    return this.root.localToWorld(V(0, ROSE.y - GRIP, ROSE.z));
  }

  move(dt) {
    const { you, walk, game } = this;
    // Whoever needs the hand for something else puts the can down.
    const free =
      !walk.away &&
      !game.chapter?.jobs?.on &&
      !you.load &&
      you.held < 0.1 &&
      you.aimed < 0.1 &&
      you.over < 0.1 &&
      !you.seat &&
      !you.lie &&
      !you.leap &&
      !['talk', 'night', 'play', 'panel'].includes(game.chapter?.busy);
    if (!free) this.drop();
    if (this.left) {
      const all = [...this.dry()];
      if (!this.pour) {
        const one = this.next(all);
        if (one) this.begin(one);
      }
      if (this.pour || all.some(({ far }) => far < NEAR)) this.left = STAYS;
      else this.left = Math.max(0, this.left - dt);
      if (!this.left) this.drop();
    }
    // Whoever waters wants to see that, and no signs in front of it.
    if (this.pour) game.chapter.hush?.();
    walk.gait = this.pour ? (this.pour.one.wide ? 0.42 : 0.5) : 1;
    this.there = clamp(this.there + dt * (this.left ? 6 : -6));
    this.root.visible = this.there > 0;
    if (!this.there) return;
    if (this.pour) this.flow(dt);
    else {
      this.tilt += (0 - this.tilt) * Math.min(1, dt * 9);
      this.way += wrap(you.turn - this.way) * Math.min(1, dt * 10);
      you.twist += (0 - you.twist) * Math.min(1, dt * 10);
    }
    if (this.left)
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
    this.root.scale.setScalar(Math.max(0.01, this.left ? back(this.there) : this.there));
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
    if (k > SOAKED && !pour.given) {
      pour.given = true;
      if (one.give(pour.mine)) this.many += 1;
      if (!pour.mine && !one.wide) this.game.lessons.knows('can');
      if (pour.mine) {
        this.asked?.done();
        this.asked = null;
      }
    }
    if (k < 1) return;
    this.pour = null;
    if (one.last?.()) {
      you.hop(1);
      you.feel('happy', 2);
    }
  }
  /** Out of the hand, wherever one was with it. */
  drop() {
    if (!this.held) return;
    this.held = false;
    this.left = 0;
    this.pour = null;
    this.asked?.done();
    this.asked = null;
    this.you.arms[1] = null;
    this.you.twist = 0;
    this.walk.gait = 1;
  }
  gone() {
    this.drop();
    this.there = 0;
    this.root.visible = false;
  }
}
