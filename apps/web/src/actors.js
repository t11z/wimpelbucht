/*
 * What brings a figure to life. The pivots, angles and tempi are those of Plauderkiste, only
 * walking and looking around in a room are new.
 */
import * as THREE from 'three';

const DEG = Math.PI / 180;
/**
 * How far somebody goes down to sit, in the units of the drawings, if their figure says nothing else. What they sit on is so
 * many metres above the place where they have been put.
 */
export const SINKS = 42;
export const SEAT = 0.1;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Arm of the greeting, how far it goes up, how far it swings and how long one swing takes. */
const WAVES = {
  bolle: [-124, -102, 1.7],
  pixel: [-108, -84, 1.1],
  flora: [-116, -94, 1.5],
  fluffi: [-122, -98, 1.2],
  okto: [-16, 26, 1],
  mimi: [-118, -100, 1.2],
  theo: [-108, -92, 2.6],
  zipp: [-130, -92, 0.8],
  suri: [-104, -94, 1.7],
  you: [-132, -108, 1.3],
};
/** Whoever carries something swings that arm less. */
const CARRIES = { flora: 0.16, fluffi: 0.16, mimi: 0.06, theo: 0.12, suri: 0.14 };
/** How long it takes to go head over heels, in seconds. */
export const ROLL = 0.9;
/** How long one draws breath for a sneeze, in seconds. */
export const SNEEZE = 0.8;
const OUT = new THREE.Vector3();
const BULB = {
  neutral: '#FFD24A',
  happy: '#FF7BA8',
  amazed: '#FFFFFF',
  thinking: '#8C9BF2',
  caring: '#FF9E6B',
  asleep: '#6C7899',
};

/**
 * How everybody goes about as long as a law wants it so, see game/laws.js. walks: 'backwards', 'hopping' or null. size: how
 * large they are, 1 is as ever. wears(figure): puts something on them and returns how to take it off again, or null.
 */
export const custom = { walks: null, size: 1, wears: null };
const FREE = { ...custom };

export class Actor {
  t = Math.random() * 20;
  phase = 0;
  stride = 0;
  mood = 'neutral';
  moodUntil = 0;
  talkUntil = 0;
  hops = [];
  waveFrom = -1;
  peerFrom = -1;
  blinkAt = 1.5;
  nod = 0;
  /** 1 while somebody sits. */
  seat = 0;
  /** 1 while somebody carries something on the head, with both hands. */
  load = 0;
  /** 1 while somebody holds out a hand, and how far the arm has got. */
  give = 0;
  held = 0;
  /** 1 while the hand that is held out goes round in a pot. */
  stir = 0;
  /** 1 while somebody lies on the back, and 1 while the head has sunk forward. */
  lie = 0;
  doze = 0;
  /** 1 while both hands are held out over some keys, how far they have got, and when each of them struck last. */
  keys = 0;
  over = 0;
  struck = [-9, -9];
  /** 1 while somebody bends down to something, and how far they have got. */
  lean = 0;
  bent = 0;
  /** Down on one knee, from 0 to 1. And whoever works with both hands leans forward faster than somebody who only looks. */
  crouch = 0;
  crouched = 0;
  brisk = false;
  /** 1 in the middle of a leap. */
  leap = 0;
  /** Where the right arm is held, if somebody says so: an angle, below zero to the front. How far it has got, and the last angle. */
  aim = null;
  aimed = 0;
  aims = 0;
  /**
   * What the arms do instead, first the left one: { x, z, out }, or null. x: forwards if below zero, z: away from the body,
   * out: [aside, up, forwards] how far the shoulder goes along, in the units of the drawing. bends: how far they have got.
   */
  arms = [null, null];
  bends = [0, 1].map(() => ({ k: 0, x: 0, z: 0, out: [0, 0, 0] }));
  /** Turns the whole figure further than where it is going, in radians. And lifts it off the ground, in metres. */
  twist = 0;
  rise = 0;
  /** 1 while a basket hangs from the left hand, how far the arm has got, and when something fell into it last. */
  carry = 0;
  carried = 0;
  caught = -9;
  sneezeFrom = -9;
  knockFrom = -9;
  rollFrom = -9;
  gaze = { x: 0, y: 0 };
  /** No law holds for whoever is out at sea. */
  free = false;
  /** How far one has turned around to walk backwards, how far one has got into hopping, and how large one is by now. */
  back = 0;
  bounce = 0;
  size = 1;
  /** What one wears because of a law: what has put it on, and how to take it off again. */
  worn = { by: null, off: null };

  constructor(figure) {
    this.figure = figure;
    this.id = figure.id;
    this.at = figure.root.position;
    // Nobody who walks around is a part of what they stand in front of, see game/drawn.js.
    figure.root.userData.walks = true;
    this.turn = 0;
    figure.root.rotation.order = 'YXZ';
    // Whoever asks how tall somebody is wants to know how tall they are right now.
    const tall = Object.getOwnPropertyDescriptor(figure, 'height')?.value;
    if (tall) Object.defineProperty(figure, 'height', { get: () => tall * this.size });
  }

  place(x, y, z, turn = this.turn) {
    this.at.set(x, y, z);
    this.turn = turn;
    this.figure.root.rotation.y = turn;
  }
  feel(mood, seconds = 1e9) {
    this.mood = mood;
    this.moodUntil = this.t + seconds;
  }
  talk(seconds) {
    this.talkUntil = this.t + seconds;
  }
  hush() {
    this.talkUntil = 0;
  }
  hop(times = 2) {
    if (!this.hops.length) this.hops = [this.t, times];
  }
  wave(seconds = 1.7) {
    this.waveFrom = this.t;
    this.waveTo = this.t + seconds;
  }
  /** One knock at the ground. */
  knock() {
    this.knockFrom = this.t;
  }
  /** One of the hands, 0 for the left one, strikes a key. */
  strike(hand) {
    this.struck[hand] = this.t;
  }
  /** Takes a deep breath, and then it bursts out: SNEEZE seconds later. */
  sneeze() {
    this.sneezeFrom = this.t;
  }
  /** Head over heels, once, in ROLL seconds. */
  roll() {
    this.rollFrom = this.t;
  }
  /** Where the palm of the right hand is, or that of the left one. */
  palm(left = false) {
    const { armL, armR } = this.figure;
    const arm = left ? armL : armR;
    if (!this.reaches) {
      // The arm hangs down from its joint, so the lowest point of it is the hand.
      const box = new THREE.Box3();
      this.reaches = 0;
      armR.traverse((o) => {
        if (!o.geometry) return;
        box.setFromBufferAttribute(o.geometry.attributes.position);
        this.reaches = Math.max(this.reaches, -(box.min.y + o.position.y));
      });
    }
    // The child hangs its arms a little to the outside, and its figure knows where the fingers close.
    const [x, y, z] = this.figure.grip ?? [0, -this.reaches * 0.94, 4];
    arm.updateWorldMatrix(true, false);
    return arm.localToWorld(new THREE.Vector3(left ? -x : x, y, z));
  }
  peer(seconds = 3) {
    this.peerFrom = this.t;
    this.peerTo = this.t + seconds;
  }
  get talking() {
    return this.t < this.talkUntil;
  }
  /** Whether somebody just stands there, with nothing to do. */
  get idle() {
    const { seat, lie, doze, load, keys, lean, crouch, leap, give, aim, arms, carry } = this;
    const busy = seat || lie || doze || load || keys || lean || crouch || leap || give || carry || aim !== null;
    return !busy && !arms[0] && !arms[1] && !this.talking;
  }
  /** Goes about as the law wants it. going: on foot, right now. */
  obey(dt, going) {
    const { walks, size, wears } = this.free ? FREE : custom;
    const { figure, worn } = this;
    this.back += ((going && walks === 'backwards' ? 1 : 0) - this.back) * ease(9, dt);
    this.bounce += ((going && walks === 'hopping' ? 1 : 0) - this.bounce) * ease(11, dt);
    const { scale } = figure.root;
    // A figure that has been made anew is as large as it was made.
    if (scale.y !== this.scaled) this.own = scale.y;
    if (this.size !== size) {
      this.size += (size - this.size) * ease(3, dt);
      if (Math.abs(this.size - size) < 0.003) this.size = size;
    }
    this.scaled = this.own * this.size;
    scale.setScalar(this.scaled);
    if (worn.by === wears) return;
    worn.off?.();
    this.worn = { by: wears, off: wears?.(figure) ?? null };
  }

  /** speed in metres per second, look: a point in the world to look at, face: an angle to turn to. */
  update(dt, { speed = 0, look = null, face = null, wind = 1 } = {}) {
    this.t += dt;
    const { t, figure: f, id } = this;
    const going = speed > 0.1;
    this.obey(dt, going);
    if (face !== null) this.turn += wrap(face - this.turn) * ease(9, dt);
    f.root.rotation.y = this.turn + this.twist + Math.PI * this.back;
    f.root.rotation.x = (-Math.PI / 2) * this.lie;
    if (t > this.moodUntil) this.mood = 'neutral';

    /* walking */
    this.stride += ((going ? 1 : 0) - this.stride) * ease(11, dt);
    // Backwards the legs do the same the other way round, a hop goes as far as two steps, and short legs take more of them.
    this.phase +=
      (dt * speed * (id === 'bolle' ? 2.4 : 3.0) * (1 - 2 * this.back) * (1 - 0.46 * this.bounce)) / this.size;
    const s = this.stride;
    const alternate = 1 - this.bounce;
    const step = Math.sin(this.phase) * alternate;
    /** How high up one is who hops along, from 0 to 1. Both legs and both arms go together. */
    const air = Math.abs(Math.sin(this.phase)) * this.bounce * s;
    f.legs[0].rotation.x = step * 0.62 * s + 0.52 * air;
    f.legs[1].rotation.x = -step * 0.62 * s + 0.44 * air;
    let y = Math.abs(Math.cos(this.phase)) * 7 * s * alternate + 44 * air;

    /* hopping with joy */
    if (this.hops.length) {
      const k = (t - this.hops[0]) / 0.46;
      if (k >= this.hops[1]) this.hops = [];
      else y += Math.sin((k % 1) * Math.PI) * 30;
    }
    if (this.seat) {
      // The seat carries the hips, and the legs hang in front of it.
      for (const leg of f.legs) leg.rotation.x = -1.35 * this.seat;
      y -= (f.sinks ?? SINKS) * this.seat;
    }
    if (this.leap) {
      f.legs[0].rotation.x += (-1.05 - f.legs[0].rotation.x) * this.leap;
      f.legs[1].rotation.x += (0.8 - f.legs[1].rotation.x) * this.leap;
    }
    this.crouched += (this.crouch - this.crouched) * ease(13, dt);
    if (this.crouched > 0.002) {
      f.legs[0].rotation.x += (-0.98 - f.legs[0].rotation.x) * this.crouched;
      f.legs[1].rotation.x += (0.92 - f.legs[1].rotation.x) * this.crouched;
      y -= 34 * this.crouched;
    }
    y += this.rise / f.root.scale.y;
    f.hop.position.set(0, y, 0);
    f.hop.rotation.x = 0;
    // Whatever falls into the basket presses one down a little, and so does the ground after every hop.
    const weight = t - this.caught < 0.2 ? 0.055 * Math.sin(((t - this.caught) / 0.2) * Math.PI) : 0;
    const lands = 0.09 * this.bounce * s * Math.max(0, 1 - 3.4 * Math.abs(Math.sin(this.phase)));
    f.hop.scale.set(1 + (weight + lands) * 0.7, 1 - weight - lands, 1 + (weight + lands) * 0.7);
    const over = (t - this.rollFrom) / ROLL;
    if (over < 1) {
      // The body turns around its middle, which has to be higher while the head is below.
      const a = over * over * (3 - 2 * over) * Math.PI * 2;
      const middle = 150;
      const high = middle + 96 * Math.sin(a / 2) ** 2;
      f.hop.rotation.x = a;
      f.hop.position.set(0, high - Math.cos(a) * middle, -Math.sin(a) * middle);
      for (const leg of f.legs) leg.rotation.x = -1.5 * Math.sin(a / 2) ** 2;
    }

    /* breathing, leaning into the walk */
    const breath = 0.5 - 0.5 * Math.cos((t / 4.2) * Math.PI * 2);
    f.trunk.scale.set(1 + 0.008 * breath, 1 + 0.016 * breath, 1 + 0.008 * breath);
    f.trunk.rotation.set(0.07 * s, step * 0.07 * s, step * 0.035 * s);

    /* arms */
    const rest = id === 'pixel' ? 0.03 : 0.02;
    const drift = Math.sin((t / 3.4) * Math.PI * 2) * rest;
    const off = f.spread ?? 0;
    f.armL.rotation.set(-step * 0.6 * s, 0, drift - off);
    f.armR.rotation.set(step * (CARRIES[id] ?? 0.42) * s, 0, off - drift);
    if (id === 'flora') f.armR.rotation.x += 0.12 * s;
    if (air) {
      f.armL.rotation.x -= 0.5 * air;
      f.armR.rotation.x -= 0.5 * air;
      f.armL.rotation.z -= 0.85 * air;
      f.armR.rotation.z += 0.85 * air;
    }
    if (this.waveFrom >= 0) {
      const [up, down, beat] = WAVES[id] ?? WAVES.you;
      const k = clamp((t - this.waveFrom) / 0.28, 0, 1) * clamp((this.waveTo - t) / 0.3, 0, 1);
      const swing = 0.5 - 0.5 * Math.cos(((t - this.waveFrom) / (beat / 3.4)) * Math.PI * 2);
      f.armL.rotation.z += (up + (down - up) * swing) * DEG * k;
      f.armL.rotation.x *= 1 - k;
      if (t > this.waveTo) this.waveFrom = -1;
    }
    if (this.leap) {
      f.armL.rotation.z -= 1.1 * this.leap;
      f.armR.rotation.z += 1.1 * this.leap;
    }
    if (this.load) {
      f.armL.rotation.set(0, 0, f.armL.rotation.z * (1 - this.load) - 2.5 * this.load);
      f.armR.rotation.set(0, 0, f.armR.rotation.z * (1 - this.load) + 2.5 * this.load);
    }
    this.carried += (this.carry - this.carried) * ease(13, dt);
    if (this.carried > 0.002) {
      // Far enough to the side that it does not knock against the legs.
      f.armL.rotation.x += (-0.1 - step * 0.12 * s - f.armL.rotation.x) * this.carried;
      f.armL.rotation.z += (weight * 2.4 - Math.max(0.74, off + 0.4) - f.armL.rotation.z) * this.carried;
    }
    this.over += (this.keys - this.over) * ease(9, dt);
    if (this.over > 0.002) {
      [f.armL, f.armR].forEach((arm, n) => {
        const strike = Math.max(0, 1 - (t - this.struck[n]) / 0.17);
        arm.rotation.x += (-1.16 + 0.34 * strike - arm.rotation.x) * this.over;
        arm.rotation.z *= 1 - 0.5 * this.over;
      });
      f.trunk.rotation.x += 0.05 * this.over;
    }
    this.held += (this.give - this.held) * ease(8, dt);
    if (this.held > 0.002) {
      f.armR.rotation.x += (-1.42 - f.armR.rotation.x) * this.held;
      f.armR.rotation.z *= 1 - this.held;
      if (this.stir) {
        // The elbow goes up, so that the spoon comes over the rim.
        f.armR.rotation.x += (0.13 * Math.sin(t * 6.4) - 0.62) * this.stir;
        f.armR.rotation.z += 0.22 * Math.cos(t * 6.4) * this.stir;
        f.trunk.rotation.y += 0.05 * Math.sin(t * 6.4) * this.stir;
      }
    }
    this.bent += (this.lean - this.bent) * ease(this.brisk ? 26 : 8, dt);
    if (this.bent > 0.002) f.trunk.rotation.x += 0.46 * this.bent;
    this.aimed += ((this.aim === null ? 0 : 1) - this.aimed) * ease(14, dt);
    this.aims = this.aim ?? this.aims;
    if (this.aimed > 0.002) f.armR.rotation.x += (this.aims - f.armR.rotation.x) * this.aimed;
    this.arms.forEach((way, n) => {
      const bend = this.bends[n];
      const k = ease(way?.quick ?? 12, dt);
      if (way) {
        // From one pose to the next the arm takes the short way. The first one it goes to directly.
        const [near, out] = [bend.k < 0.02 ? 1 : k, way.out ?? [0, 0, 0]];
        bend.x += (way.x - bend.x) * near;
        bend.z += (way.z - bend.z) * near;
        bend.out = bend.out.map((v, i) => v + (out[i] - v) * near);
      }
      bend.k += ((way ? 1 : 0) - bend.k) * k;
      const [arm, side] = [n ? f.armR : f.armL, n ? 1 : -1];
      const moved = bend.k > 0.002 && bend.out.some(Boolean);
      if (moved || bend.moved)
        arm.position
          .copy(arm.userData.rest)
          .add(OUT.set(bend.out[0] * side, bend.out[1], bend.out[2]).multiplyScalar(moved ? bend.k : 0));
      bend.moved = moved;
      if (bend.k < 0.002) return;
      arm.rotation.x += (bend.x - arm.rotation.x) * bend.k;
      arm.rotation.z += (bend.z * side - arm.rotation.z) * bend.k;
    });
    const breathing = (t - this.sneezeFrom) / SNEEZE;
    if (breathing < 1.7)
      f.trunk.rotation.x +=
        breathing < 1
          ? -0.2 * breathing * breathing
          : 0.62 * Math.sin(clamp((breathing - 1) / 0.7, 0, 1) * Math.PI) - 0.2 * Math.max(0, 1 - (breathing - 1) * 9);
    const tap = (t - this.knockFrom) / 0.26;
    if (tap < 1) {
      f.armR.rotation.x -= Math.sin(tap * Math.PI) * 1.15;
      f.trunk.rotation.x += Math.sin(tap * Math.PI) * 0.26;
    }
    let peering = 0;
    if (this.peerFrom >= 0) {
      peering = clamp((t - this.peerFrom) / 0.35, 0, 1) * clamp((this.peerTo - t) / 0.35, 0, 1);
      if (t > this.peerTo) this.peerFrom = -1;
      f.armR.rotation.z += 69.4 * DEG * peering;
      f.armR.position.z = f.armR.userData.rest.z + 46 * peering;
    }

    /* the head turns to whoever is there, the eyes a little further */
    let wantX = 0;
    let wantY = 0;
    if (look) {
      const dx = look.x - this.at.x;
      const dz = look.z - this.at.z;
      const far = Math.hypot(dx, dz);
      wantX = wrap(Math.atan2(dx, dz) - this.turn - Math.PI * this.back);
      if (Math.abs(wantX) > 2.1) wantX = 0;
      wantX = clamp(wantX, -1, 1);
      wantY = clamp(Math.atan2(look.y - this.at.y - f.height * 0.72, far), -0.45, 0.4);
    }
    // Whoever goes backwards has to see where to, now over one shoulder and now over the other.
    if (this.back > 0.5) [wantX, wantY] = [Math.sin(t * 1.1) > 0 ? 1.25 : -1.25, 0];
    this.gaze.x += (wantX - this.gaze.x) * ease(6, dt);
    this.gaze.y += (wantY - this.gaze.y) * ease(6, dt);
    const sway = this.talking ? 1.7 * Math.sin((t / 0.62) * Math.PI * 2) : 1.4 * Math.sin((t / 5.6) * Math.PI * 2);
    const tilt = this.mood === 'thinking' ? 6 : this.mood === 'caring' ? -5 : 0;
    this.nod += (tilt - this.nod) * ease(7, dt);
    f.head.rotation.set(
      -this.gaze.y * 0.8 - 0.05 * s,
      this.gaze.x * 0.75 - f.trunk.rotation.y * 0.8,
      (sway + this.nod) * DEG,
    );
    if (this.doze) {
      f.head.rotation.x += this.doze * (0.26 + 0.07 * breath);
      f.head.rotation.z += this.doze * 0.13;
    }
    f.head.position.y = f.head.userData.rest.y + (this.talking ? Math.abs(Math.sin(t * 9)) * 1.6 : 0);

    /* the face */
    if (t > this.blinkAt + 0.16) this.blinkAt = t + 2.2 + Math.random() * 3.4;
    const blink =
      t > this.blinkAt && this.mood !== 'happy' ? Math.sin(clamp((t - this.blinkAt) / 0.16, 0, 1) * Math.PI) : 0;
    const mouth = this.talking ? ['mo-a', 'mo-b', 'mo-o', 'mo-b', 'mo-smile'][Math.floor(t * 8.5) % 5] : null;
    f.face.set({
      mood: this.mood,
      mouth,
      blink,
      gx: clamp(this.gaze.x * 5, -4, 4),
      gy: 3 - clamp(this.gaze.y * 7, -4, 3),
    });

    /* what only this character does */
    if (id === 'flora') {
      const pace = this.mood === 'happy' ? 0.7 : 3.4;
      f.tail.rotation.set(0, step * 0.2 * s, (-1 - 5 * Math.sin((t / pace) * Math.PI * 2)) * DEG - 0.1 * s);
      f.feather.rotation.x = Math.sin(t * 2.3) * 0.06 * (1 + wind);
      const flick = Math.max(0, Math.sin(t * 0.83)) ** 40;
      f.ears[0].rotation.z = flick * 0.22;
      f.ears[1].rotation.z = -(Math.max(0, Math.sin(t * 0.61 + 2)) ** 40) * 0.22;
      f.satchel.rotation.x = -step * 0.12 * s;
      if (f.lensEye) f.lensEye.material.opacity = peering;
    } else if (id === 'bolle') {
      const sniff = Math.max(0, Math.sin(t * 0.9)) ** 8 * Math.abs(Math.sin(t * 11));
      f.nose.scale.set(1 + sniff * 0.07, 1 - sniff * 0.06, 1);
      f.hat.rotation.x = Math.sin(t * 1.9) * 0.02;
      f.ears.forEach((ear, i) => (ear.rotation.z = Math.max(0, Math.sin(t * 0.7 + i * 2.6)) ** 40 * (i ? -0.2 : 0.2)));
    } else if (id !== 'pixel') {
      const { mood, talking, gaze } = this;
      const joy = this.hops.length > 0;
      f.live?.({ t, dt, step, s, wind, mood, talking, gaze, joy, idle: !going && this.idle });
    } else {
      f.key.rotation.x = (t / 5) * Math.PI * 2;
      f.antenna.rotation.set(step * 0.16 * s, 0, 5 * Math.sin((t / 2.7) * Math.PI * 2) * DEG);
      f.needle.rotation.z = 47 * Math.sin((t / 3.3) * Math.PI * 2) * DEG * (this.talking ? 1 : 0.6);
      f.tape.position.x = f.tape.userData.rest.x + Math.max(0, Math.sin(t * 0.5)) ** 10 * 16;
      f.bulb?.(BULB[this.mood] ?? BULB.neutral);
    }
  }
}

/** The turn that faces from one place to another. */
export const towards = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
export { clamp, ease, wrap };
