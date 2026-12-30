/*
 * What one does with one's hands. One turns to it, the tool for it is in the hand, and what it is good for happens with
 * the last stroke. Nobody has to wait for that: whoever goes on with something else has got it done at once.
 */
import * as THREE from 'three';
import { towards, wrap } from '../actors.js';
import { ball, Kit, limb, ring, slab, turned } from '../kit.js';
import { paperBag } from './flowers.js';
import { BERRY, CREAM, DARK, STEEL, SUN, TEAL, TIMBER, WOOD } from './goods.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** How soon the arms are where they are meant to be. Whoever swings a hammer does not hesitate. */
const QUICK = 34;
/** When within one stroke it hits, from 0 to 1. */
const HIT = 0.64;
/** One turns round before the first stroke, and stands there for a moment after the last one. Seconds. */
const [FACES, RESTS] = [0.16, 0.2];

const EARTH = ['#A2703F', '#83562F'];
const CHIP = ['#EBCB98', '#C99F68'];
const WATER = ['#C9F1FF', '#74C8F0', 1];
const FROST = ['#E6F7FF', '#A9DCF5', 1];

/** The arm is always a little late, so it sets out down before it has to be there. */
const [TOP, LOW] = [0.34, 0.5];
/** Up, and down at once: 1 is as high as it goes, and 0 is where it hits. */
function swing(p) {
  if (p < TOP) return smooth(p / TOP);
  if (p < LOW) return 1 - ((p - TOP) / (LOW - TOP)) ** 2;
  return 0.1 * Math.sin(clamp((p - HIT) / (1 - HIT)) * Math.PI);
}

/* ------------------------------------------------------------------ the tools */

/** Each of them is held at the origin, points upwards, and works towards +z. */
export const TOOLS = {
  hoe: (kit) =>
    kit
      .add(limb([0, -0.24, 0], [0, 0.5, 0], 0.017, 0.019, 9), WOOD[0])
      .add(limb([0, 0.44, 0], [0, 0.53, 0], 0.028, 0.03, 10), DARK)
      .add(slab(0.17, 0.14, 0.018, 0.02, 0.007, 3, 1), STEEL, { p: [0, 0.5, 0.085], r: [74, 0, 0] }),
  spade: (kit) =>
    kit
      .add(limb([0, -0.2, 0], [0, 0.36, 0], 0.017, 0.019, 9), WOOD[0])
      .add(ring(0.05, 0.014, 18, 7), WOOD[1], { p: [0, -0.245, 0] })
      .add(slab(0.16, 0.2, 0.02, 0.05, 0.008, 4, 1), STEEL, { p: [0, 0.44, 0.006] })
      .add(limb([0, 0.3, 0], [0, 0.39, 0], 0.026, 0.026, 10), DARK),
  trowel: (kit) =>
    kit
      .add(limb([0, -0.06, 0], [0, 0.05, 0], 0.021, 0.019, 10), BERRY)
      .add(limb([0, 0.05, 0], [0, 0.11, 0], 0.009, 0.009, 7), DARK)
      .add(ball(0.05, 0.082, 0.014, 14), STEEL, { p: [0, 0.17, 0] }),
  hammer: (kit) =>
    kit
      .add(limb([0, -0.07, 0], [0, 0.25, 0], 0.017, 0.019, 9), WOOD[0])
      .add(limb([0, 0.25, -0.075], [0, 0.25, 0.085], 0.047, 0.05, 16), STEEL)
      .add(limb([0, 0.25, 0.06], [0, 0.25, 0.094], 0.055, 0.055, 16), DARK),
  /** It hangs from its handle, and is as good as full. */
  bucket: (kit) =>
    kit
      .add(
        turned(
          [
            [0, -0.36],
            [0.098, -0.36],
            [0.108, -0.35],
            [0.142, -0.13],
            [0.128, -0.13],
            [0.096, -0.32],
            [0, -0.33],
          ],
          26,
        ),
        TEAL,
      )
      .add(ring(0.137, 0.012, 28, 7), CREAM, { p: [0, -0.13, 0], r: [90, 0, 0] })
      .add(ring(0.121, 0.009, 28, 6), CREAM, { p: [0, -0.24, 0], r: [90, 0, 0] })
      .add(ring(0.133, 0.008, 22, 6, 180), DARK, { p: [0, -0.13, 0] })
      .add(ball(0.128, 0.02, 0.128, 20), WATER, { p: [0, -0.165, 0] }),
  /** A bag of seeds, in the other hand. */
  bag(kit) {
    paperBag(kit, SUN);
    for (const part of kit.parts) part.scale(0.62, 0.62, 0.62).translate(0, -0.13, 0.03);
  },
  /** Its top is where the hammer meets it first. */
  peg: (kit) =>
    kit
      .add(limb([0, -0.3, 0], [0, 0.5, 0], 0.034, 0.041, 10), WOOD[2])
      .add(limb([0, 0.49, 0], [0, 0.52, 0], 0.05, 0.05, 12), TIMBER),
};

/* ------------------------------------------------------------------ the ways */

const arm = (x, z = 0.05, out = [0, 0, 0]) => ({ x: -x, z, out, quick: QUICK });
/** Both hands at one handle. */
const both = (x, z = -0.6, out = [-15, 0, 5]) => [arm(x, z, out), arm(x, z, out)];

/**
 * beats: so many strokes of so many seconds. pose(p, job): how one stands within a stroke, with p from 0 to 1: the arms, first
 * the left one; pitch: how far the tool is tipped to the front; lean and twist: what the body does. hit(n, job, on): what every
 * stroke does. still: it does not go up and down but to and fro, so that the last stroke lasts until its end. after: so many
 * seconds after the last one it has happened.
 */
const WAYS = {
  /** Breaks up the ground. */
  dig: {
    tool: 'hoe',
    two: true,
    beats: 3,
    beat: 0.36,
    pose(p) {
      const q = swing(p);
      return { arms: both(mix(0.72, 2.2, q)), pitch: mix(2.16, -0.35, q), lean: 1 - q };
    },
    hit(n, job, on) {
      on.noise.hoe(n);
      on.flurry.burst('crumb', on.front(0.84), {
        tone: EARTH,
        many: 13,
        wide: 0.16,
        tall: 0.04,
        up: 2.7,
        out: 1.3,
        floor: on.floor,
        size: 1.5,
      });
    },
  },
  /** Drives a peg into the ground. With the last stroke stands what belongs there. */
  nail: {
    tool: 'hammer',
    beats: 3,
    beat: 0.32,
    pose(p, { n }) {
      const q = swing(p);
      return {
        arms: [arm(0.62, -0.1), arm(mix(0.92 - 0.14 * n, 2.5, q), -0.2)],
        pitch: mix(1.62, 0.1, q),
        lean: 0.3 + 0.5 * (1 - q),
      };
    },
    /** It gets shorter with every stroke. */
    prop: (p, n, group) => {
      const down = n + smooth(clamp((p - HIT) / 0.08));
      group.position.y -= 0.07 * down;
    },
    hit(n, job, on) {
      on.noise.nail(n);
      const at = on.front(...PEG, 0.5 - n * 0.07);
      on.flurry.burst('crumb', at, {
        tone: CHIP,
        many: 7,
        wide: 0.05,
        tall: 0.02,
        up: 1.8,
        out: 1.1,
        floor: on.floor,
        size: 1.1,
      });
      on.flurry.burst('spark', at, { many: 4, wide: 0.05, tall: 0.02, up: 1, out: 0.9, size: 1.2 });
    },
  },
  /** Leans against it until it gives way. */
  shove: {
    beats: 3,
    beat: 0.36,
    pose(p) {
      const push = Math.sin(clamp(p / 0.86) * Math.PI) ** 2;
      return { arms: both(mix(1.25, 1.5, push), -0.02, [0, 0, 22 * push]), lean: 0.25 + 0.75 * push };
    },
    each(p, n, { more }) {
      const push = Math.sin(clamp(p / 0.86) * Math.PI) ** 2;
      more.rock?.((0.012 + 0.016 * n) * push);
    },
    hit(n, job, on) {
      on.noise.shove(n);
      on.flurry.burst('crumb', on.front(0.5, 0, 0.9), {
        tone: CHIP,
        many: 5,
        wide: 0.3,
        tall: 0.5,
        up: 0.4,
        out: 0.5,
        floor: on.floor,
        size: 1,
      });
    },
  },
  /** Throws a handful of seeds in a wide arc, three times. */
  sow: {
    other: 'bag',
    beats: 3,
    beat: 0.34,
    pose(p, { n }) {
      const q = smooth(clamp(p / HIT));
      const home = smooth(clamp((p - HIT) / (1 - HIT)));
      const out = n % 2 ? 1 - 0.25 * q : q;
      return {
        arms: [arm(0.95, -0.12), arm(1.15 + 0.35 * Math.sin(p * Math.PI), mix(-0.75, 1.25, mix(out, 0.15, home)))],
        twist: mix(0.42, -0.5, mix(out, 0.4, home)),
        pitch: 0,
        lean: 0.12,
      };
    },
    hit(n, { more }, on) {
      on.noise.scatter(n);
      const from = on.palm();
      for (const to of more.spots(n)) {
        const far = Math.hypot(to.x - from.x, to.z - from.z);
        on.flurry.send('crumb', from, to, {
          tone: more.tone,
          seconds: 0.3 + 0.06 * far + 0.08 * Math.random(),
          size: 1.25,
          stays: 0.5,
        });
      }
    },
  },
  /** One gush out of the bucket. */
  pour: {
    tool: 'bucket',
    beats: 1,
    beat: 0.78,
    after: 0.32,
    pose(p) {
      const wind = smooth(clamp(p / 0.4));
      const go = smooth(clamp((p - 0.4) / 0.26));
      const down = smooth(clamp((p - 0.74) / 0.26));
      const x = mix(mix(0.1, -0.75, wind), 1.75, go) - 1.3 * down;
      // It is thrown to the front and not turned over, so it tips only once the arm is up.
      return {
        arms: [arm(0.35 * go, 0.5), arm(x, 0.12)],
        pitch: mix(mix(0, 0.55, wind), -1.5, go) * (1 - down),
        lean: 0.55 * wind * (1 - down),
        twist: mix(mix(0, -0.3, wind), 0.28, go) * (1 - down),
      };
    },
    hit(n, { more }, on) {
      on.noise.splash();
      const from = on.palm();
      from.y += 0.05;
      for (const to of more.spots(n)) {
        const far = Math.hypot(to.x - from.x, to.z - from.z);
        on.flurry.send('drop', from, to, {
          tone: more.tone ?? WATER,
          seconds: 0.26 + 0.075 * far + 0.1 * Math.random(),
          size: 1.7,
          stays: 0.2,
          over: 0.09 * Math.random(),
        });
      }
    },
  },
  /** Opens the ground, puts something in, and pats it down. */
  plant: {
    tool: 'trowel',
    beats: 3,
    beat: 0.27,
    pose(p, { n }) {
      const q = swing(p);
      return n
        ? { arms: [arm(0.45, -0.25), arm(mix(0.3, 0.8, q), -0.15)], pitch: mix(2.2, 1.6, q), lean: 1, crouch: 1 }
        : {
            arms: [arm(0.7, -0.05), arm(mix(0.25, 1.3, q), -0.15)],
            pitch: mix(2.8, 1.8, q),
            lean: mix(1, 0.7, q),
            crouch: 1,
          };
    },
    hit(n, { more }, on) {
      on.noise.pat(n);
      on.flurry.burst('crumb', on.front(0.46), {
        tone: EARTH,
        many: n ? 4 : 9,
        wide: 0.1,
        tall: 0.03,
        up: n ? 1 : 2,
        out: 0.7,
        floor: on.floor,
        size: 1.1,
      });
      if (n === 0 && more.tone)
        on.flurry.send('crumb', on.palm(true), on.front(0.46), { tone: more.tone, seconds: 0.2, size: 2, stays: 0.05 });
    },
  },
  /** What has just been put there is patted down. */
  pat: {
    tool: 'trowel',
    beats: 2,
    beat: 0.27,
    pose: (p, { n }) => WAYS.plant.pose(p, { n: n + 1 }),
    hit: (n, job, on) => WAYS.plant.hit(n + 1, job, on),
  },
  /** Bends down, and has it. */
  pick: {
    beats: 1,
    beat: 0.46,
    pose(p) {
      const down = Math.sin(clamp(p / 0.95) * Math.PI) ** 0.8;
      return { arms: [null, arm(mix(0.1, 0.78, down), -0.12)], lean: down, crouch: 0.55 * down };
    },
    each: (p, n, { more }) => more.rock?.(0.6 * clamp((p - 0.3) / 0.3)),
    hit: () => {},
  },
  /** In with the spade, and up with it. */
  lift: {
    tool: 'spade',
    two: true,
    beats: 2,
    beat: 0.36,
    /** What grows there comes loose. */
    each: (p, n, { more }) => more.rock?.(n ? smooth(clamp(p / HIT)) : 0.3 * clamp((p - HIT) / 0.2)),
    pose(p, { n }) {
      const q = swing(p);
      if (!n) return { arms: both(mix(0.62, 1.5, q)), pitch: mix(2.75, 2.4, q), lean: 1 - 0.7 * q };
      // The second one lifts what the first one has loosened.
      const up = smooth(clamp(p / HIT));
      return { arms: both(mix(0.62, 1.3, up)), pitch: mix(2.75, 1.75, up), lean: mix(1, 0.1, up) };
    },
    hit(n, job, on) {
      on.noise.hoe(n);
      on.flurry.burst('crumb', on.front(0.5), {
        tone: EARTH,
        many: n ? 15 : 7,
        wide: 0.14,
        tall: 0.05,
        up: n ? 3.2 : 1.6,
        out: 1,
        floor: on.floor,
        size: 1.4,
      });
    },
  },
  /** The big saw goes to and fro with the hand, and the dust falls below it. */
  saw: {
    beats: 4,
    beat: 0.27,
    still: true,
    pose(p, { n }) {
      const go = pull(n + p);
      return {
        arms: [arm(1.05 + 0.12 * go, -0.2), arm(1.22 + 0.34 * go, -0.14, [0, 8, 14 * go])],
        lean: 0.4 + 0.45 * go,
        along: go,
      };
    },
    hit(n, { more }, on) {
      on.noise.sawing(n);
      on.flurry.burst('crumb', more.chips, {
        tone: CHIP,
        many: 9,
        wide: 0.06,
        tall: 0.03,
        up: 0.5,
        out: 0.45,
        floor: on.floor,
        size: 0.95,
      });
    },
  },
  icesaw: {
    beats: 4,
    beat: 0.27,
    still: true,
    pose: (p, job) => WAYS.saw.pose(p, job),
    hit(n, { more }, on) {
      on.noise.chisel(n);
      on.flurry.burst('snow', more.chips, {
        tone: FROST,
        many: 8,
        wide: 0.08,
        tall: 0.03,
        up: 0.8,
        out: 0.6,
        floor: on.floor,
        size: 0.7,
      });
    },
  },
  /** The shuttle flies through from one side to the other. */
  loom: {
    beats: 4,
    beat: 0.27,
    still: true,
    pose(p, { n }) {
      const go = pull(n + p);
      return { arms: [arm(1.35, 0.1 - 0.35 * go), arm(1.35, 0.1 + 0.35 * go)], lean: 0.3, twist: 0.2 * go, along: go };
    },
    hit(n, { more }, on) {
      on.noise.shuttle(n);
      on.flurry.burst('petal', more.chips, {
        tone: [SUN, BERRY, TEAL, CREAM][n % 4],
        many: 2,
        wide: 0.5,
        tall: 0.05,
        up: 0.5,
        out: 0.3,
        floor: on.floor,
        size: 0.4,
      });
    },
  },
};
/** Where the peg is, seen from the child: in front of it, and to the side of the hammer. */
const PEG = [0.69, 0.21];
/** To and fro, from the middle to the middle. */
const pull = (strokes) => Math.sin(strokes * Math.PI);

export class Jobs {
  /** What one is at: { about, at, more, done, s, n }. s is null as long as one is still on the way there. */
  job = null;
  /** How much of the tools is there. */
  there = 0;
  made = new Map();
  shown = [];

  /** actor: whoever works there, if it is not the own child. noise: what one hears of it. */
  constructor(game, { walk, flurry, actor = null, noise = null }) {
    Object.assign(this, { game, walk, flurry, actor, sounds: noise });
  }
  /** Is this something one does with one's hands? */
  static knows(way) {
    return Object.hasOwn(WAYS, way ?? '');
  }
  get on() {
    return Boolean(this.job);
  }
  get you() {
    return this.actor ?? this.game.actors.you;
  }
  /** One of the tools, as a picture that can stand anywhere. */
  tool(id) {
    if (!this.made.has(id)) {
      const kit = new Kit();
      TOOLS[id](kit);
      const group = new THREE.Group().add(kit.mesh());
      group.rotation.order = 'YXZ';
      group.visible = false;
      this.game.scene.add(group);
      this.made.set(id, group);
    }
    return this.made.get(id);
  }

  /**
   * Begins. at: { x, z } what one works at. stand: { x, z } where one has to be for it. more: what else this way needs, see WAYS.
   * done(calm): it happens now. calm: nobody has cut it short.
   */
  begin(way, { at, stand = null, ...more }, done = null) {
    this.finish();
    const { walk } = this;
    const job = { way, about: WAYS[way], at, more, done, s: null, n: 0, hits: 0 };
    walk.stop();
    this.job = job;
    if (!stand || Math.hypot(stand.x - walk.at.x, stand.z - walk.at.z) < 0.16) {
      this.ready(job);
      return;
    }
    walk.to(stand.x, stand.z, 0.1).then((there) => {
      if (this.job !== job) return;
      if (there) this.ready(job);
      else this.finish();
    });
  }
  ready(job) {
    const { walk, you } = this;
    const { at, about } = job;
    job.s = -FACES;
    // Whoever stands on the very spot goes on looking to where they looked.
    job.face = Math.hypot(at.x - walk.at.x, at.z - walk.at.z) > 0.3 ? towards(walk.at, at) : you.turn;
    if (job.more.sides) walk.from(job.more.sides);
    else walk.aside(walk.at.x + Math.sin(job.face), walk.at.z + Math.cos(job.face));
    const { tool = null, other = null } = about;
    this.shown = [
      tool && { group: this.tool(tool), hand: about.two ? 'both' : 'right' },
      other && { group: this.tool(other), hand: 'left' },
    ].filter(Boolean);
    if (about.prop) this.shown.push({ group: this.tool('peg'), hand: null });
  }
  /** It happens now, whatever stroke one is at. */
  finish() {
    const { job } = this;
    if (!job) return;
    this.end();
    this.happen(job, false);
  }
  happen(job, calm) {
    const { done } = job;
    job.done = null;
    done?.(calm);
  }
  end() {
    const { you, job } = this;
    job.more.rock?.(0);
    job.more.slide?.(0);
    this.job = null;
    Object.assign(you, { arms: [null, null], twist: 0, lean: 0, crouch: 0, brisk: false });
  }
  /** Whoever leaves has got it done as well, only without the picture. */
  clear() {
    this.finish();
    this.there = 0;
    for (const { group } of this.shown) group.visible = false;
    this.shown = [];
  }

  /* ---------------------------------------------------------------- every picture */

  /** A point in front of the child, so far away, so far to the side of the right hand, and so high above the ground. */
  front(far, side = 0, high = 0.05) {
    const { at, turn } = this.you;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    return V(at.x + s * far + c * side, this.floor + high, at.z + c * far - s * side);
  }
  get floor() {
    return this.walk.terrain.floorAt(this.walk.at.x, this.walk.at.z) + 0.03;
  }
  palm(left = false) {
    return this.you.palm(left);
  }
  get noise() {
    return this.sounds ?? this.game.noise;
  }

  move(dt) {
    const { job } = this;
    const works = Boolean(job) && job.s !== null;
    this.there = clamp(this.there + dt * (works ? 9 : -10));
    if (works) this.work(job, dt);
    this.draw();
  }
  work(job, dt) {
    const { you, walk } = this;
    const { about } = job;
    walk.turnTo = job.face;
    job.s += dt;
    // Somebody who looks the other way has to turn round first.
    if (job.s > 0 && !job.hits && !job.n && Math.abs(wrap(you.turn - job.face)) > 0.7) job.s = 0;
    const strokes = Math.max(0, job.s) / about.beat;
    job.n = Math.min(about.beats - 1, Math.floor(strokes));
    const p = strokes - job.n;
    job.pose = about.pose(Math.min(1, p), job);
    const { arms, lean = 0, twist = 0, crouch = 0, along } = job.pose;
    Object.assign(you, { arms, lean, twist, crouch, brisk: true });
    if (along !== undefined) job.more.slide?.(along);
    about.each?.(p, job.n, job);
    job.p = p;
    if (job.hits < about.beats && strokes >= job.hits + (about.still ? 0.5 : HIT)) {
      about.hit(job.hits, job, this);
      job.hits += 1;
    }
    // It has happened once it has hit, or once what was thrown has come down.
    const since = (strokes - about.beats + 1 - HIT) * about.beat;
    if (job.done && job.hits === about.beats && (about.still ? strokes >= about.beats : since >= (about.after ?? 0))) {
      this.happen(job, true);
      // What comes of it may be the next job.
      if (this.job !== job) return;
    }
    if (about.still ? strokes > about.beats : since > Math.max(RESTS, (about.after ?? 0) + 0.02)) this.end();
  }
  /** The tools are where the hands are. */
  draw() {
    const { job, you, there } = this;
    const { pitch = 0 } = job?.pose ?? this.last ?? {};
    if (job?.pose) this.last = job.pose;
    const size = Math.max(0.01, job ? back(there) : there);
    const turn = you.turn + you.twist;
    for (const { group, hand } of this.shown) {
      group.visible = there > 0;
      if (!group.visible) continue;
      if (hand) {
        const at = hand === 'both' ? you.palm().lerp(you.palm(true), 0.5) : you.palm(hand === 'left');
        group.position.copy(at);
        group.rotation.set(hand === 'left' ? 0 : pitch, turn, 0);
        group.scale.setScalar(size);
        continue;
      }
      group.position.copy(job ? this.front(...PEG, 0) : group.position);
      if (job) job.about.prop(job.p ?? 0, job.n, group);
      group.rotation.set(0.05, turn, 0.04);
      group.scale.setScalar(size);
    }
    if (!there) this.shown = [];
  }
}
