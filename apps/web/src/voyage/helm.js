/*
 * The helm: how the boat makes its way over the chart. Somebody steers by hand, or the boat follows a course
 * by itself, around whatever lies in between. It never runs aground: along a shore it glides. Angles as
 * everywhere here: 0 looks south, a quarter turn to the left is east.
 */
import { clamp, ease, wrap } from '../actors.js';
import { along, CRUISE } from './chart.js';

/** Metres in a second while two people talk. */
const STROLL = 3.1;
/** How close the hull may get to anything solid, measured from the middle of the boat. */
const HULL = 1.7;
/** How fast the keys turn the course. */
const HAND = 1.25;
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

export class Helm {
  heading = 0;
  speed = 0;
  turning = 0;
  /** Where the boat wants to look. */
  course = 0;
  /** Are the sails set? Without them it drifts to a stop. */
  sails = true;
  /** The places still to pass on the way to a target, or nothing when somebody steers by hand. */
  way = null;
  target = null;
  /** The berth it is being made fast at: x, z, turn, and reached once it lies still. */
  goal = null;
  /** Metres sailed since casting off. */
  sailed = 0;
  /** Something happened: called with "shore" or "there". */
  tell = () => {};
  pushed = 0;
  /** Seconds left in which the boat is being pushed off from a jetty, sideways and round on the spot. */
  casting = 0;

  /** at: the place of the boat, chart: what lies around it. */
  constructor(at, chart) {
    Object.assign(this, { at, chart });
  }

  far(p) {
    return this.chart.far(p, this.at);
  }
  /** The same place, counted from the opposite edge of the chart. */
  shift(dx, dz) {
    this.at.x += dx;
    this.at.z += dz;
    this.way = this.way?.map(({ x, z }) => ({ x: x + dx, z: z + dz })) ?? null;
    if (this.goal) Object.assign(this.goal, { x: this.goal.x + dx, z: this.goal.z + dz });
  }
  /** Lies still at a place, ready to go. */
  put(x, z, heading) {
    this.at.set(x, 0, z);
    Object.assign(this, {
      heading,
      course: heading,
      speed: 0,
      turning: 0,
      way: null,
      target: null,
      goal: null,
      sailed: 0,
      sails: true,
      pushed: 0,
      casting: 0,
    });
  }
  /** Pushes off from where it lies. Whoever lies with the bow to the shore comes round before the sails pull. */
  cast() {
    this.casting = 3.4;
  }

  /** By hand: from now on in this direction. */
  steer(course) {
    this.course = course;
    this.way = null;
    this.target = null;
    this.sails = true;
  }
  /** By itself: to a target { x, z } with an optional berth. over: places to pass first. */
  follow(target, over = []) {
    this.target = target;
    const to = target.berth ? target.roads : target;
    const from = over.at(-1) ?? this.at;
    this.way = [...over, ...this.chart.route({ x: from.x, z: from.z }, { x: to.x, z: to.z })];
    this.sails = true;
    this.goal = null;
  }
  /** Goes alongside and lies still there. */
  dock({ turn, ...berth }) {
    // From where the boat is the berth may lie beyond an edge.
    this.goal = { ...this.chart.near(berth, this.at), turn, reached: false };
    this.way = null;
  }
  /** Metres still to go, along the way around everything. */
  get left() {
    return this.way ? along(this.at, this.way) : 0;
  }

  /**
   * One step. keys: what is pressed, hand: may somebody steer now, talk: do two people talk, pace: a
   * share of the usual speed for whoever would rather not arrive yet. Returns how far the boat has moved.
   */
  move(dt, { keys, hand = true, talk = false, pace = 1 }) {
    const { at, chart, goal } = this;
    let want = this.sails ? (talk ? STROLL : CRUISE) * pace : 0;
    let slide = 0;
    let course = this.course;
    if (goal) {
      const d = this.far(goal);
      course = d > 0.5 ? Math.atan2(goal.x - at.x, goal.z - at.z) : goal.turn;
      course += wrap(goal.turn - course) * (1 - smooth(2.5, 11, d));
      want = d < 0.12 ? 0 : clamp(d * 0.5, 0.25, CRUISE);
      slide = 1 - smooth(2, 9, d);
      if (d < 0.2) goal.reached = true;
    } else {
      if (hand) {
        const k = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
        // The course runs ahead of the bow, but never so far that it would come round on the other side.
        if (k) this.steer(this.heading + clamp(wrap(this.course - this.heading) + k * HAND * dt * 2, -1.3, 1.3));
        else if (this.held) this.course = this.heading + clamp(wrap(this.course - this.heading), -0.2, 0.2);
        this.held = Boolean(k);
        if (keys.has('ArrowUp')) this.sails = true;
        if (keys.has('ArrowDown')) this.sails = false;
      }
      if (this.way) {
        while (this.way.length > 1 && this.far(this.way[0]) < 9) this.way.shift();
        const [next] = this.way;
        const last = this.way.length === 1;
        const d = this.far(next);
        this.course = Math.atan2(next.x - at.x, next.z - at.z);
        // Nobody gets there in the middle of a sentence.
        if (last)
          want = Math.min(want, this.target.berth && !talk ? CRUISE : clamp((d - (talk ? 12 : 1)) * 0.4, 0, CRUISE));
        if (last && d < (this.target.berth ? 12 : 2.4) && !talk) {
          const { target } = this;
          this.way = null;
          if (target.berth) this.dock(target.berth);
          else {
            this.sails = false;
            this.target = null;
          }
          this.tell('there', target);
        }
      }
      course = this.course;
      const clear = chart.clear(at.x, at.z);
      const [hx, hz] = [Math.sin(this.heading), Math.cos(this.heading)];
      // Close to a shore the boat turns along it, and the closer it is, the slower it gets.
      if (clear < 9) {
        const [nx, nz] = chart.off(at.x, at.z);
        const [cx, cz] = [Math.sin(course), Math.cos(course)];
        const into = -(cx * nx + cz * nz);
        const much = (1 - smooth(HULL + 0.6, 8, clear)) * 1.2;
        if (into > 0.05) course = Math.atan2(cx + nx * into * much, cz + nz * into * much);
        const ahead = -(hx * nx + hz * nz);
        if (ahead > 0.15) want = Math.min(want, clamp((clear - HULL) * 1.1 + (1 - ahead) * 2.4, 0.5, CRUISE));
      }
    }
    this.casting = Math.max(0, this.casting - dt);
    const round = this.casting > 0 && !goal;
    const goalTurn = clamp(wrap(course - this.heading) * 2.1, -0.95, 0.95);
    this.turning += (goalTurn - this.turning) * ease(5, dt);
    // Even without way on, the bow comes round a little, so that nobody is ever stuck.
    this.heading = wrap(this.heading + this.turning * dt * (round ? 1 : Math.min(1, 0.3 + this.speed / 2)));
    if (round) want *= Math.max(0, Math.cos(course - this.heading)) ** 2;
    this.speed += (want - this.speed) * ease(want < this.speed ? 2.4 : 0.75, dt);
    let [dx, dz] = [Math.sin(this.heading), Math.cos(this.heading)];
    if (goal && slide) {
      const d = this.far(goal) || 1;
      dx += ((goal.x - at.x) / d - dx) * slide;
      dz += ((goal.z - at.z) / d - dz) * slide;
    }
    const step = goal?.reached ? 0 : this.speed * dt;
    let [mx, mz] = [dx * step, dz * step];
    if (round) {
      // The jetty stays where it is, so the boat goes: sideways, and slower and slower.
      const [nx, nz] = chart.off(at.x, at.z);
      const pushed = 1.5 * smooth(0, 1.6, this.casting) * (1 - smooth(4, 7, chart.clear(at.x, at.z))) * dt;
      mx += nx * pushed;
      mz += nz * pushed;
    }
    if (!goal) {
      // Whatever the helm says, the hull stays out of the rocks.
      const room = chart.clear(at.x + mx, at.z + mz) - HULL;
      if (room < 0) {
        const [nx, nz] = chart.off(at.x + mx, at.z + mz);
        const back = Math.min(-room, 4 * dt + step);
        mx += nx * back;
        mz += nz * back;
        if (this.speed > 0.8 && this.pushed <= 0) this.tell('shore');
        this.pushed = 1.5;
        // Whoever steers straight at a beach wants to be at that beach.
        if (!this.way && -(Math.sin(this.course) * nx + Math.cos(this.course) * nz) > 0.72) this.sails = false;
        this.speed *= 1 - ease(3, dt);
      }
    }
    this.pushed -= dt;
    at.x += mx;
    at.z += mz;
    const moved = Math.hypot(mx, mz);
    this.sailed += moved;
    if (goal?.reached) this.speed *= 1 - ease(6, dt);
    return [mx, mz];
  }
}

/** Somebody else steers. This is the same boat for whoever only sits in it: it goes wherever it is said to be. */
export class Carried {
  heading = 0;
  speed = 0;
  turning = 0;
  course = 0;
  sails = true;
  sailed = 0;
  /** Nobody here knows where to, or how far it still is. */
  way = null;
  target = null;
  goal = null;
  left = 0;

  /** at: the place of the boat. */
  constructor(at) {
    this.at = at;
  }
  shift(dx, dz) {
    this.at.x += dx;
    this.at.z += dz;
  }
  put(x, z, heading) {
    this.at.set(x, 0, z);
    Object.assign(this, { heading, course: heading, speed: 0, turning: 0, sailed: 0, sails: true });
  }
  /** One step. boat: { x, z, turn }, where it is by now. Returns how far it has moved. */
  move(dt, { x, z, turn }) {
    const { at } = this;
    const [dx, dz] = [x - at.x, z - at.z];
    const moved = Math.hypot(dx, dz);
    const round = clamp(wrap(turn - this.heading) / Math.max(dt, 0.001), -1, 1);
    this.turning += (round - this.turning) * ease(5, dt);
    this.speed += (Math.min(CRUISE, moved / Math.max(dt, 0.001)) - this.speed) * ease(4, dt);
    this.heading = turn;
    this.course = turn;
    this.sails = this.speed > 0.5;
    this.sailed += moved;
    at.set(x, 0, z);
    return [dx, dz];
  }
}
