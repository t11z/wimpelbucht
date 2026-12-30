/*
 * On foot on an island: walking, looking around, picking up what lies there, and whatever one can do
 * at the place where one stands. The island itself comes from isle.js, the people from folk.js.
 */
import { goalOver, isBehind, leapFrom, leapt, stoppedBy } from '@wimpelbucht/packs/leap';
import * as THREE from 'three';
import { clamp, ease, towards, wrap } from '../actors.js';
import { world } from '../kit.js';
import { Track } from './roads.js';
import { settings } from './settings.js';
import { local } from './terrain.js';

const PACE = 5.2;
/** How far below the trunk the feet are while one sits, with the legs stretched out. A little more, so that nobody hovers. */
export const SITS = 0.12;
/** Nobody leaps over anything who is slower than this, and nobody is over it sooner. */
const [RUNS, FLIES] = [1.6, 0.3];
/** Leaps that are no farther apart than so many seconds count as one after the other. */
const ROW = 4;
/** How high one hops onto a seat, and how much higher for every metre up to what one stands on. So fast one is there. */
const [HOP, HIGHER] = [0.34, 0.35];
const [SITTING, CLIMBING] = [2.8, 2.1];
/** How fast one goes through a door. */
const DOORWAY = 3.5;
/** Where the camera starts: as one turns it, or close behind the child. */
const VIEWS = { free: { pitch: 0.36, dist: 10.6 }, behind: { pitch: 0.29, dist: 7.8 } };
/** While it stays behind: how fast one turns with the keys, and how fast it comes after, in radians a second. */
const TURN = 2.5;
const SWING = 2.8;
/**
 * Around a trunk the camera stays on the outside, by so much on the side from which one has come up: on the stairs, and on
 * a deck beside them, where it looks at the front of whatever stands there. One is on a deck so far away from the stairs.
 */
const LEANS = [0.5, 1.4];
const DECK = 3.2;
/** On the stairs it may be turned away from there by so much. */
const PAST = 0.6;
const FAR = [5, 19];
export const STEEP = [0.12, 1.15];
/**
 * In a room the child may be so far from the middle of the picture, as a part of the way to its side. Where the floor ends
 * less than so many metres in front of them, one looks up to so much higher.
 */
const ASIDE = 0.42;
const [ENDS, LIFT] = [3.4, 0.8];
const MOVES = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const ray = new THREE.Raycaster();

/**
 * How much of a crowd stands right in front of one of these, for whoever looks at the middle from that side and so far away.
 * Each of them: { at }, and in a crowd r, how wide they are, and much, how bad that would be.
 */
export function inFront(them, middle, yaw, far, crowd) {
  const [x, z] = [middle.x + far * Math.sin(yaw), middle.z + far * Math.cos(yaw)];
  const hides = ({ at, r = 0.6 }) =>
    them.some((one) => {
      const [u, v] = [one.at.x - x, one.at.z - z];
      const k = ((at.x - x) * u + (at.z - z) * v) / (u * u + v * v);
      return k > 0 && k < 0.94 && Math.hypot(x + k * u - at.x, z + k * v - at.z) < r;
    });
  return crowd.reduce((sum, one) => sum + (!them.includes(one) && hides(one) ? (one.much ?? 1.3) : 0), 0);
}

/** Along these places, each { x, y, z }, as Walk.guide() wants it: how long that takes, and where one is meanwhile. */
export function strides(way, pace = 2.7) {
  const miles = [0];
  for (const [n, to] of way.entries())
    if (n) miles.push(miles[n - 1] + Math.hypot(to.x - way[n - 1].x, to.z - way[n - 1].z));
  return {
    seconds: miles.at(-1) / pace,
    at(k) {
      const far = k * miles.at(-1);
      let n = 1;
      while (n < way.length - 1 && miles[n] < far) n += 1;
      const [a, b] = [way[n - 1], way[n]];
      const part = clamp((far - miles[n - 1]) / (miles[n] - miles[n - 1] || 1), 0, 1);
      const [x, y, z] = ['x', 'y', 'z'].map((axis) => a[axis] + (b[axis] - a[axis]) * part);
      return { x, y, z, turn: towards(a, b), speed: pace };
    },
  };
}
/** The camera as it follows somebody on foot. The islands share one, so that it stays as one has turned it. */
export const view = { yaw: 0.07, ...VIEWS[settings.camera] };
/** From now on it follows in the other way. */
export const retake = () => Object.assign(view, VIEWS[settings.camera]);

export class Walk {
  goal = null;
  way = [];
  speed = 0;
  heading = 0;
  stuck = 0;
  /** While something else goes on, nobody walks away. */
  held = false;
  turnTo = null;
  steps = 0;
  /** From 1 to 0 while the camera takes its time, after one has gone in or out. */
  slow = 0;
  lifted = view.pitch;
  /** With the camera behind: how fast one is turning, whether one goes backwards, and how long one may look around. */
  spin = 0;
  back = false;
  free = 0;
  /** On which side of a trunk one was a moment ago, and by how much the camera leant to its side there. */
  side = null;
  leant = 0;
  /** The keys one walks with, and how far the camera has swung by itself since one holds them. */
  pressed = '';
  swung = 0;
  /** How fast one gets along with what one is doing on the way: 1 is as fast as ever. */
  gait = 1;
  /** What one sits on: { seat, from, k: 0…1, up: about to rise }. */
  chair = null;
  /** On the way through a door: { home, way, track, s, wait, in, on, done }. */
  passage = null;
  /** While something else says where one is, over a fence for instance: { seconds, k, at, done }. */
  led = null;
  /** Over something low: { leap, k: 0…1, seconds, up: how high the feet are }. */
  flight = null;
  /** How often one has leapt without a pause, and when the last time was. A new one with every leap. */
  leaps = { many: 0, since: -9 };
  /** In the boat of somebody else: { at(): { x, y, z, turn }, from: where one gets out, up(): gets out }. */
  ride = null;
  /** In front of something that is seen from one side only: { front, yaw: how one has looked before }. */
  facing = null;
  /** What was ahead when the camera began to turn by itself. Whoever holds a key meanwhile walks straight on. */
  ahead = null;

  /** child: the actor that walks. terrain: the ground. angle: how the camera looks, shared by all islands. */
  constructor(game, { terrain, child, angle = view }) {
    Object.assign(this, { game, terrain, child, angle });
    this.at = new THREE.Vector3();
  }
  put(x, z, turn = this.child.turn) {
    this.chair?.seat.settles?.(0);
    this.chair = null;
    this.ride = null;
    this.passage = null;
    this.flight = null;
    this.led?.done(false);
    this.led = null;
    Object.assign(this.child, { seat: 0, lie: 0, leap: 0 });
    this.at.set(x, this.terrain.floorAt(x, z), z);
    this.child.place(x, this.at.y, z, turn);
    this.stop();
  }
  stop() {
    Object.assign(this, { goal: null, way: [], speed: 0, stuck: 0, turnTo: null });
  }

  /** Where one stands, or will stand as soon as one has got up or has come down. */
  get feet() {
    return this.ride?.from ?? this.chair?.from ?? this.flight?.leap.to ?? this.at;
  }
  /** Whoever begins something else in the middle of a leap has come down already. */
  touch() {
    if (!this.flight) return;
    const { x, z } = this.flight.leap.to;
    this.flight = null;
    this.child.leap = 0;
    this.at.set(x, this.terrain.floorAt(x, z), z);
  }
  /** Walks somewhere, around everything that stands in between. Says whether it got there. */
  to(x, z, stop = 0.15) {
    this.goal?.done(false);
    const { terrain, feet } = this;
    const { bars } = terrain;
    if (bars.length) ({ x, z } = goalOver(bars, feet, { x, z }));
    const end = terrain.settle({ x, z });
    const ends = (list) => (list ? Math.hypot(list.at(-1).x - end.x, list.at(-1).z - end.z) : 1e9);
    let way = terrain.way(feet, end);
    // Where it is narrow, between cushions around a fire for instance, one has to look more closely.
    if (ends(way) > 0.3 && Math.hypot(end.x - feet.x, end.z - feet.z) < 9) {
      const closer = terrain.way(feet, end, { cell: 0.2, most: 6000 });
      if (ends(closer) < ends(way)) way = closer;
    }
    way ??= [end];
    return new Promise((done) => {
      this.way = way;
      this.stuck = 0;
      this.goal = { x, z, stop, done };
    });
  }
  /**
   * Sits down. Whoever walks on gets up by doing so, and stands where one stood before.
   * seat: { key, x, z, y: how high the thing is on which one sits, face, lie: one lies instead, and y is where the feet are,
   * podium: one stands on it }. One that moves has move(dt), which brings it to where it is now, and holds(child, k), which
   * turns the child with it.
   */
  sit(seat) {
    this.stop();
    this.touch();
    this.chair = { seat, from: this.at.clone(), k: 0, up: false };
  }
  /** Does one walk against this door? sill: the middle of its threshold. leads: the way through it. wide: how far to either side it reaches. */
  presses({ sill, leads, wide }) {
    if (this.speed < 1.2 || this.back || Math.cos(this.heading - leads) < 0.75) return false;
    const [dx, dz] = [this.at.x - sill.x, this.at.z - sill.z];
    const far = dx * Math.sin(leads) + dz * Math.cos(leads);
    return far > -0.62 && far < 0.1 && Math.abs(dx * Math.cos(leads) - dz * Math.sin(leads)) < wide;
  }
  /**
   * Goes through a door: it opens, one walks through, and it falls shut behind one. way: one of the ways of the
   * house. goal: { x, z } on the other side. on: one walks on from there. done: called once one is there.
   */
  through(home, way, { goal, on = false, done = null }) {
    this.stop();
    this.touch();
    const [mx, mz] = way.mid;
    const sill = home.inHouse(this.at);
    const far = (sill.x - mx) * Math.sin(way.turn) + (sill.z - mz) * Math.cos(way.turn);
    const side = far > 0 ? 1 : -1;
    // One steps in front of the door first, or one would walk through the wall beside it. But nobody steps back for that.
    const before = side * Math.min(far > 0 ? 0.75 : 0.6, Math.max(0.3, Math.abs(far)));
    const behind = far > 0 ? -0.45 : 0.6;
    const [[bx, bz], [ax, az]] = [before, behind].map((s) =>
      home.out(mx + Math.sin(way.turn) * s, mz + Math.cos(way.turn) * s),
    );
    const track = new Track([
      { x: this.at.x, z: this.at.z },
      { x: bx, z: bz },
      { x: ax, z: az },
      { x: goal.x, z: goal.z },
    ]);
    // Whoever stands close to it already waits a moment until it is open.
    this.passage = {
      home,
      way,
      track,
      s: 0,
      sill: [mx, mz],
      in: far > 0,
      on,
      wait: Math.abs(far) < 0.55 ? 0.14 : 0,
      crossed: false,
      done,
    };
    this.heading = track.at(0.01).turn ?? this.heading;
    if (home.usher(way.key, this.at)) this.game.noise.door();
  }
  pass(dt) {
    const { passage } = this;
    const { home, way, track, sill } = passage;
    const left = track.length - passage.s;
    // Whoever walks on does not slow down first.
    const last = passage.on || this.game.keys.size ? 1 : Math.min(1, 0.35 + left * 1.4);
    passage.wait -= dt;
    this.speed += ((passage.wait > 0 ? 0 : DOORWAY * last) - this.speed) * ease(8, dt);
    passage.s = Math.min(track.length, passage.s + this.speed * dt);
    const { x, z, turn } = track.at(passage.s);
    const here = home.inHouse({ x, z });
    const far = (here.x - sill[0]) * Math.sin(way.turn) + (here.z - sill[1]) * Math.cos(way.turn);
    const beyond = passage.in ? -far : far;
    if (beyond < 0.55) home.usher(way.key, { x, z });
    else if (!passage.latched) {
      passage.latched = true;
      if (home.near.ajar) this.game.noise.latch();
    }
    if (beyond > 0) passage.crossed = true;
    this.at.set(x, home.doorstep({ x, z }, far), z);
    this.child.at.copy(this.at);
    if (turn !== null) this.heading = turn;
    this.turnTo = null;
    if (left > 0.02) return;
    this.passage = null;
    passage.done?.();
  }
  /** Nobody can do anything else while they are on their way through a door or over a fence. */
  get away() {
    return Boolean(this.passage || this.led);
  }
  /** Takes the child along for so many seconds. at(k), with k from 0 to 1, says where it is: { x, y, z, turn, leap, speed }. */
  guide(seconds, at) {
    this.stop();
    this.touch();
    this.led?.done(false);
    return new Promise((done) => {
      this.led = { seconds, k: 0, at, done };
    });
  }
  follow(dt) {
    const { led, child } = this;
    led.k = Math.min(1, led.k + dt / led.seconds);
    const { x, z, y = this.terrain.floorAt(x, z), turn = this.heading, leap = 0, speed = 0 } = led.at(led.k);
    this.at.set(x, y, z);
    child.at.copy(this.at);
    child.leap = leap;
    Object.assign(this, { heading: turn, turnTo: turn, speed });
    if (led.k < 1) return;
    child.leap = 0;
    Object.assign(this, { led: null, speed: 0 });
    led.done(true);
  }
  /** Stands in a boat that lies at the quay, and rocks with it. Whoever wants to walk gets out first. */
  drift() {
    const { ride, child } = this;
    const { x, y, z, turn } = ride.at();
    this.at.set(x, y, z);
    child.at.copy(this.at);
    Object.assign(this, { heading: turn, turnTo: turn, speed: 0 });
    if (!this.held && (this.goal || [...this.game.keys].some((key) => MOVES[key]))) ride.up();
  }
  /** Sitting down and getting up, with a little hop. */
  sway(dt) {
    const { chair } = this;
    const { seat, from } = chair;
    seat.move?.(dt);
    const y = seat.y - (seat.lie || seat.podium ? 0 : SITS);
    if (!this.held && (this.goal || [...this.game.keys].some((key) => MOVES[key]))) chair.up = true;
    chair.k = clamp(chair.k + (chair.up ? -dt : dt) * (seat.podium ? CLIMBING : SITTING), 0, 1);
    const k = chair.k * chair.k * (3 - 2 * chair.k);
    // Whoever leaps up has to get the feet over the edge.
    const high = HOP + (seat.podium ? HIGHER * Math.abs(y - from.y) : 0);
    const air = Math.sin(k * Math.PI);
    this.at.set(from.x + (seat.x - from.x) * k, from.y + (y - from.y) * k + high * air, from.z + (seat.z - from.z) * k);
    this.child.at.copy(this.at);
    this.child[seat.podium ? 'leap' : seat.lie ? 'lie' : 'seat'] = seat.podium ? 0.6 * air : k;
    seat.settles?.(k);
    this.speed = 0;
    this.turnTo = seat.face;
    if (chair.up && !chair.k) Object.assign(this, { chair: null, turnTo: null });
  }
  /**
   * Whoever runs towards something low leaps over it by themselves, unless they want to stop in front of it, or somebody
   * stands where they would come down. True if one does.
   */
  takeOff() {
    const { terrain, at, game } = this;
    if (!terrain.bars.length || this.back || this.speed < RUNS) return false;
    const leap = leapFrom(terrain.bars, at, this.heading);
    const next = this.way[0] ?? this.goal;
    if (!leap || (this.goal && !isBehind(leap, next)) || !terrain.free(leap.to.x, leap.to.z, this.girth)) return false;
    const { from, to } = leap;
    const seconds = Math.max(FLIES, Math.hypot(to.x - from.x, to.z - from.z) / PACE);
    this.flight = { leap: { ...leap, from: { x: from.x, z: from.z } }, k: 0, seconds, up: 0 };
    game.noise.jump();
    return true;
  }
  /** In the air. One comes down running, and whatever was on the way there lies behind one. */
  fly(dt) {
    const { flight, child, leaps, game } = this;
    flight.k = Math.min(1, flight.k + dt / flight.seconds);
    const { x, z, up } = leapt(flight.leap, flight.k);
    this.steps += Math.hypot(x - this.at.x, z - this.at.z);
    this.at.set(x, this.terrain.floorAt(x, z) + up, z);
    child.at.copy(this.at);
    child.leap = Math.min(1, 2.4 * Math.sin(flight.k * Math.PI));
    flight.up = up;
    if (flight.k < 1) return;
    child.leap = 0;
    while (this.way.length > 1 && !isBehind({ bar: flight.leap.bar, to: this.at }, this.way[0])) this.way.shift();
    game.noise.under(0.4);
    const many = game.clock - leaps.since < ROW ? leaps.many + 1 : 1;
    game.hud.word(many > 1 ? `Hopp! ${many}` : 'Hopp!', { x, y: this.at.y + 1.95, z });
    Object.assign(this, { flight: null, leaps: { many, since: game.clock } });
  }
  /**
   * What lies behind this place in the picture. Returns (s, p), which puts p so many metres along that line of sight, there
   * where things would be if the world were not bent.
   */
  sight(x, y) {
    const { stage } = this.game.eye;
    const [w, h] = stage.size;
    ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), stage.camera);
    const [origin, direction] = [ray.ray.origin.clone(), ray.ray.direction.clone()];
    const { x: fx, z: fz } = world.uFocus.value;
    const bend = world.uBend.value;
    return (s, p) => {
      p.copy(direction).multiplyScalar(s).add(origin);
      p.y += bend * ((p.x - fx) ** 2 + (p.z - fz) ** 2);
      return p;
    };
  }
  /** For how many metres along that line of sight one looks through whatever turns to glass before the camera. */
  glass(x, y) {
    const { stage } = this.game.eye;
    const [w, h] = stage.size;
    ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), stage.camera);
    const { x: aside, y: above, z } = ray.ray.direction.transformDirection(stage.camera.matrixWorldInverse);
    const { uNear, uVeil } = world;
    // The middle of the soft border that the shader draws, see toon({ veil }).
    return Math.min((uNear.value - 0.75) / -z, (uVeil.value.x + uVeil.value.y) / 2 / Math.hypot(aside, above));
  }
  /** The place one points at, on the bent ground. hit(p, s): something that stands there, so many metres away. */
  point(x, y, hit = () => null) {
    const sight = this.sight(x, y);
    const p = new THREE.Vector3();
    for (let s = 1; s < 70; s += 0.12) {
      sight(s, p);
      const thing = hit(p, s);
      if (thing) return { thing };
      const ground = this.terrain.meets(p, ray.ray, s);
      if (ground) return { x: ground.x, y: ground.y, z: ground.z };
      if (ground === false) return null;
    }
    return null;
  }

  move(dt) {
    if (this.passage) {
      this.pass(dt);
      return;
    }
    if (this.led) {
      this.follow(dt);
      return;
    }
    if (this.ride) {
      this.drift();
      return;
    }
    if (this.chair) {
      this.sway(dt);
      return;
    }
    if (this.flight) {
      this.fly(dt);
      return;
    }
    const { keys, eye } = this.game;
    let [mx, mz] = [0, 0];
    let want = 0;
    if (!this.held) {
      let pressed = '';
      for (const key of keys) {
        const move = MOVES[key];
        if (!move) continue;
        mx += move[0];
        mz += move[1];
        pressed += key;
      }
      if (pressed !== this.pressed) Object.assign(this, { pressed, swung: 0 });
      if (mx || mz) {
        this.goal?.done(false);
        Object.assign(this, { goal: null, way: [] });
        if (settings.camera === 'behind') [mx, mz, want] = this.steer(mx, mz, dt);
        else {
          const l = Math.hypot(mx, mz);
          if (this.glance) this.ahead ??= eye.now.yaw;
          // Whoever holds a key goes on in the same direction while the camera swings to the side.
          const yaw = this.ahead ?? eye.now.yaw - this.swung;
          const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
          [mx, mz, want] = [(mx * c + mz * s) / l, (-mx * s + mz * c) / l, 1];
          this.back = false;
        }
      } else Object.assign(this, { spin: 0, ahead: null });
    }
    if (!want && this.goal) {
      this.back = false;
      const { goal } = this;
      const last = this.way.length <= 1;
      const next = this.way[0] ?? goal;
      const [dx, dz] = [next.x - this.at.x, next.z - this.at.z];
      const far = Math.hypot(dx, dz);
      const left = Math.hypot(goal.x - this.at.x, goal.z - this.at.z);
      if (left < goal.stop || (last && far < 0.12) || this.stuck > 0.7) {
        Object.assign(this, { goal: null, way: [] });
        goal.done(left < goal.stop + 0.6);
      } else if (!last && far < 0.35) this.way.shift();
      else {
        [mx, mz] = [dx / far, dz / far];
        want = last ? Math.min(1, 0.3 + far * 0.8) : 1;
      }
    }
    // On a path one gets on faster.
    const swift = this.terrain.swift?.(this.at.x, this.at.z) ?? 1;
    this.speed += (want * PACE * swift * this.gait - this.speed) * ease(want ? 9 : 14, dt);
    if (want) {
      this.heading = Math.atan2(mx, mz);
      this.turnTo = null;
    }
    if (want && this.takeOff()) return;
    if (this.speed > 0.05) {
      const s = this.speed * dt * (this.back ? -1 : 1);
      let p = { x: this.at.x + Math.sin(this.heading) * s, z: this.at.z + Math.cos(this.heading) * s };
      this.terrain.settle(p);
      if (this.terrain.bars.length) p = stoppedBy(this.terrain.bars, this.at, p);
      const went = Math.hypot(p.x - this.at.x, p.z - this.at.z);
      this.stuck = this.goal && went < this.speed * dt * 0.25 ? this.stuck + dt : 0;
      this.at.x = p.x;
      this.at.z = p.z;
      this.steps += went;
    }
    this.at.y += (this.terrain.floorAt(this.at.x, this.at.z) - this.at.y) * ease(16, dt);
    this.child.at.copy(this.at);
  }
  /**
   * The camera stays behind: forward is away from it, left and right turn the child and the camera with it, and
   * backwards one goes slowly, without turning around. Returns the direction one looks in, and how fast one wants to go.
   */
  steer(side, ahead, dt) {
    const { angle, game } = this;
    this.glance = null;
    this.spin += (side - this.spin) * ease(9, dt);
    angle.yaw = wrap(angle.yaw - this.spin * TURN * dt);
    game.eye.now.yaw = angle.yaw;
    const back = ahead > 0;
    if (back !== this.back) Object.assign(this, { back, speed: 0 });
    return [-Math.sin(angle.yaw), -Math.cos(angle.yaw), ahead < 0 ? 1 : 0.45];
  }
  /** How the child looks while it walks. look: whom or what it looks at. */
  pose(dt, look) {
    this.child.update(dt, {
      speed: this.speed,
      look,
      face: this.turnTo ?? (this.speed > 0.3 ? this.heading : null),
      wind: this.game.wind,
    });
    this.chair?.seat.holds?.(this.child, this.child.seat);
  }

  /* ---------------------------------------------------------------- the camera behind the child */

  drag(dx, dy) {
    const { angle } = this;
    Object.assign(this, { glance: null, ahead: null });
    this.free = 1.4;
    this.game.lessons.turned(dx * 0.0062);
    angle.yaw = wrap(angle.yaw - dx * 0.0062);
    angle.pitch = clamp(angle.pitch + dy * 0.004, ...STEEP);
    this.game.eye.now.yaw = angle.yaw;
  }
  /** What one is about to do lies behind the child, as the camera sees it. So it looks from a little to the side. */
  aside(x, z) {
    const { angle } = this;
    const way = towards(this.at, { x, z });
    const off = wrap(angle.yaw - way);
    if (Math.abs(off) < 2.3) return;
    const at = new THREE.Vector3(this.at.x, this.at.y + 1.1, this.at.z);
    const s = Math.sign(off) || 1;
    const yaw = [way + s * 2.1, way - s * 2.1].find((one) => !this.hidden(at, one, angle.pitch, angle.dist));
    if (yaw !== undefined) this.glance = { yaw, left: 1.8 };
  }
  /** Looks from one of these sides, the nearest of them, unless one does already. */
  from(yaws) {
    const [yaw] = [...yaws].sort((a, b) => Math.abs(wrap(a - this.angle.yaw)) - Math.abs(wrap(b - this.angle.yaw)));
    if (Math.abs(wrap(yaw - this.angle.yaw)) > 0.25) this.swing(yaw);
  }
  swing(yaw) {
    this.glance = { yaw: this.angle.yaw + wrap(yaw - this.angle.yaw), left: 1.8 };
  }
  /**
   * In front of something that shows its back to the camera, it comes around. Once one has left, it goes back, unless
   * somebody has turned it away by hand. fronts: { x, z, reach, yaw } of everything like that.
   */
  face(fronts) {
    const { angle, at, facing } = this;
    // A step to and fro at the edge does not turn it each time.
    const near = ({ x, z, reach }, more) => Math.hypot(at.x - x, at.z - z) < reach + more;
    const behind = (yaw) => Math.abs(wrap(yaw - angle.yaw)) > 1.75;
    if (settings.camera === 'behind') {
      this.facing = null;
      return;
    }
    if (facing) {
      if (near(facing.front, 1.5)) return;
      this.facing = null;
      if (!behind(facing.front.yaw)) this.swing(facing.yaw);
      return;
    }
    const front = fronts.find((one) => near(one, 0));
    if (!front || !behind(front.yaw)) return;
    this.facing = { front, yaw: angle.yaw };
    this.swing(front.yaw);
  }
  zoom(k) {
    this.angle.dist = clamp(this.angle.dist * k, ...FAR);
  }
  /** Is there a roof on posts above somebody who stands there? */
  roofed({ x, z }) {
    return this.terrain.boxes.some((b) => {
      if (!b.roof) return false;
      const [lx, lz] = local(b.place, x, z);
      return Math.abs(lx - b.x) < b.wide[0] + 0.3 && Math.abs(lz - b.z) < b.wide[1] + 0.3;
    });
  }
  /**
   * Would a house stand between the camera and the child? trunk: a tree counts as well, with its roots and its branches. It
   * dissolves in front of the child, which will do for walking around it, but not for a look at whoever sits on its bark.
   */
  hidden(at, yaw, pitch, dist, { trunk = false } = {}) {
    const { pivot } = this.terrain;
    const [sx, sy, sz] = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    for (let s = 1; s <= dist; s += 0.6) {
      const [x, y, z] = [at.x + sx * s, at.y + sy * s, at.z + sz * s];
      if (this.terrain.fills({ x, y, z }, 0.3)) return true;
      if (trunk && pivot?.wood(x - pivot.x, y, z - pivot.z)) return true;
      for (const b of this.terrain.boxes) {
        if (!b.high || y > b.high + 0.35 || y < (b.low ?? -1e3) - 0.1) continue;
        const [lx, lz] = local(b.place, x, z);
        const [w, d] = b.wide ?? [b.w, b.d];
        if (Math.abs(lx - b.x) < w + 0.35 && Math.abs(lz - b.z) < d + 0.35) return true;
      }
    }
    return false;
  }
  /** The camera comes after the child until it is at its back again. Whoever looks around has a moment for it. */
  trail(dt, now) {
    const { angle, child } = this;
    if (now) angle.yaw = wrap(child.turn + Math.PI);
    if (now || this.free || this.glance || this.back || this.speed < 0.5) return;
    const off = wrap(this.heading + Math.PI - angle.yaw);
    angle.yaw = wrap(angle.yaw + clamp(off * ease(3.6, dt), -SWING * dt, SWING * dt));
  }
  /**
   * Whoever climbs around a trunk takes the camera along, or there would soon be nothing to be seen but bark. On a deck one
   * may look around as one likes, and on the stairs one has a moment for it. now: one appears there.
   */
  circle(dt, now) {
    const { angle, at } = this;
    const { x, z, r, low, far, up } = this.terrain.pivot;
    const away = Math.hypot(at.x - x, at.z - z);
    const out = clamp((away - far) / DECK, 0, 1);
    const deck = out * out * (3 - 2 * out);
    const [side, leans] = [towards({ x, z }, at), -up * (LEANS[0] + (LEANS[1] - LEANS[0]) * deck)];
    const fresh = now || this.side === null;
    const [gone, swing] = fresh ? [0, 0] : [wrap(side - this.side), leans - this.leant];
    Object.assign(this, { side, leant: leans });
    if (at.y < low || away < r) return;
    const turn = (by) => {
      angle.yaw = wrap(angle.yaw + by);
      if (this.glance) this.glance.yaw += by;
    };
    turn(gone + swing);
    this.swung += swing;
    const off = wrap(angle.yaw - side - leans);
    const over = Math.max(0, Math.abs(off) - PAST - Math.PI * deck) * Math.sign(off);
    if (now) turn(-over);
    if (now || this.free || this.glance || this.speed < 0.5) return;
    const back = clamp(over * ease(2.4, dt), -SWING * dt, SWING * dt);
    turn(-back);
    this.swung -= back;
  }
  /**
   * Around a room there is nothing to be seen. So the camera looks past a child at its side to the middle of the room, and
   * over one who stands right at the near end. This is where it looks then instead of at them.
   */
  within({ x, y, z }, dist) {
    const { room } = this.terrain;
    const { camera } = this.game.stage;
    const [s, c] = [Math.sin(this.angle.yaw), Math.cos(this.angle.yaw)];
    // How far the corners of the floor are from them, to the right and towards the camera.
    const right = room.map((corner) => (corner.x - x) * c - (corner.z - z) * s);
    const near = Math.max(...room.map((corner) => (corner.x - x) * s + (corner.z - z) * c));
    const half = dist * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    const [from, to] = [Math.min(...right) + half, Math.max(...right) - half];
    const middle = from > to ? (from + to) / 2 : clamp(0, from, to);
    const aside = clamp(middle, -ASIDE * half, ASIDE * half);
    return new THREE.Vector3(x + c * aside, y + LIFT * clamp(1 - near / ENDS, 0, 1), z - s * aside);
  }
  /** Looks over the shoulder. Where a house is in the way, the camera rises until it looks over the roof. */
  look(dt, { now = false } = {}) {
    const { eye, stage, covered } = this.game;
    const [right, bottom] = covered();
    const upright = stage.size[0] < stage.size[1];
    // The picture does not hop along with whoever leaps.
    const at = new THREE.Vector3(this.at.x, this.at.y - (this.flight?.up ?? 0) + 1.35, this.at.z - 0.4);
    const { angle } = this;
    this.free = Math.max(0, this.free - dt);
    if (settings.camera === 'behind') this.trail(dt, now);
    else if (this.terrain.pivot) this.circle(dt, now);
    if (this.glance) {
      const left = wrap(this.glance.yaw - angle.yaw);
      angle.yaw = wrap(angle.yaw + left * ease(2.6, dt));
      this.glance.left -= dt;
      if (Math.abs(left) < 0.01 || this.glance.left < 0) this.glance = null;
    }
    const dist = angle.dist * (upright ? 1.12 : 1);
    const sees = this.terrain.room ? this.within(at, dist) : at;
    let { pitch } = angle;
    // Nothing may be between the camera and the child, wherever it looks.
    const free = (one) => {
      const flat = Math.cos(one) * dist;
      const x = sees.x - at.x + Math.sin(angle.yaw) * flat;
      const y = sees.y - at.y + Math.sin(one) * dist;
      const z = sees.z - at.z + Math.cos(angle.yaw) * flat;
      return !this.hidden(at, Math.atan2(x, z), Math.atan2(y, Math.hypot(x, z)), Math.hypot(x, y, z));
    };
    if (!free(pitch)) {
      // One looks in below a roof on posts, and over everything else.
      const below = this.roofed(this.at)
        ? Array.from({ length: 13 }, (_, n) => pitch - 0.08 * (n + 1)).find((one) => one >= STEEP[0] && free(one))
        : undefined;
      if (below !== undefined) pitch = below;
      else while (pitch < STEEP[1] && !free(pitch)) pitch += 0.08;
    }
    this.lifted += (pitch - this.lifted) * (now ? 1 : ease(pitch > this.lifted ? 5 : 1.8, dt));
    this.slow = Math.max(0, this.slow - dt / 1.3);
    eye.stand(sees, { yaw: angle.yaw, pitch: this.lifted, dist, frame: [right, bottom], pace: 7 - 4.4 * this.slow });
    if (now) eye.jump();
  }

  /**
   * Turns the camera so that two who talk are both in the picture, from the side with the clearest view.
   * more: points that have to be seen as well. pitch: how far from above, where the place wants it. crowd: everybody
   * and everything that may stand in the way, as { at, r, much }. much: how bad that is.
   */
  beside(actor, { more = [], beside = 0, low = 30, pitch = null, nearest = 4.2, crowd = [] } = {}) {
    const { eye, stage } = this.game;
    const [w, h] = stage.size;
    const [a, b] = [this.child, actor];
    const ring = (one, r, y) =>
      [0, 1, 2, 3, 4].map((i) => [
        one.at.x + r * Math.sin(i * 1.257),
        one.at.y + y,
        one.at.z + r * Math.cos(i * 1.257),
      ]);
    const points = [
      ...ring(a, 0.5, 0.2),
      ...ring(a, 0.4, a.figure.height + 0.1),
      ...ring(b, 0.6, 0.2),
      ...ring(b, 0.45, b.figure.height + 0.15),
      ...more,
    ];
    const middle = new THREE.Vector3().lerpVectors(a.at, b.at, 0.5);
    middle.y += 1.05;
    const across = towards(b.at, a.at);
    const backs = (yaw) => inFront([a, b], middle, yaw, 6.4, crowd);
    const [best] = [1.15, 0.85, 1.45, -1.15, -0.85, -1.45]
      .map((side) => {
        const yaw = across + side;
        const blocked = [0.16, 0.5].map((pitch) => (this.hidden(middle, yaw, pitch, 6.4) ? 1 : 0));
        // From the south one sees the faces in the sun, and the camera need not go far round.
        return {
          yaw,
          pitch: blocked[0] && !blocked[1] ? 0.5 : 0.16,
          cost:
            blocked[0] * 2 +
            blocked[1] * 4 +
            Math.min(backs(yaw), 4) +
            Math.abs(wrap(yaw - eye.now.yaw)) * 0.9 +
            (1 - Math.cos(yaw)) * 0.5,
        };
      })
      .sort((p, q) => p.cost - q.cost);
    const flat = h < 520;
    eye.show(points, middle, {
      yaw: best.yaw,
      pitch: pitch ?? best.pitch,
      margins: [flat ? 96 : 190, w < 700 ? 20 : 60, low],
      beside,
      nearest,
      pace: 2.6,
    });
    return best.yaw;
  }
}
