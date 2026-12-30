import type { Joint, Seat, Thing } from './art.ts';

/*
 * A seat that hangs from something, and how one swings on it. With the same numbers the check sees whether anything is in
 * its way, and the page lets somebody swing. So nobody bumps into something that the check has not noticed.
 */

type Vec = readonly [number, number, number];

/** A seat that swings, in the frame of its thing. */
export interface Hung {
  joint: string;
  /** What it hangs from, and where the seat is as long as nobody moves it. */
  from: Vec;
  at: Vec;
  /** How far it is from the one to the other. */
  long: number;
  /** How far it gets to the front and to the back, and where the front is. In radians. */
  far: number;
  turn: number;
  bell?: string | undefined;
}
/** How somebody swings right now. angle: radians from where it hangs at rest, above zero to the front. speed: a second. */
export interface Swinging {
  angle: number;
  speed: number;
  /** Whoever has pushed once on the way from one end to the other has to wait for the way back. */
  pushed: boolean;
  /** They put their feet on the ground, and want to get off. */
  stops: boolean;
}

const RAD = Math.PI / 180;
/** Things fall about twice as fast here as anywhere else, or one would wait for a long time below a tall tree. */
const FALLS = 21;
/** How much of the speed is gone after a second, as a share of how fast it goes back and forth. */
const DRAG = 0.067;
/** What that leaves of the way at the next end, for whoever is in the middle. */
const KEEPS = Math.exp((-DRAG * Math.PI) / 4);
/** How much farther one gets with one good push, and with the first one from the ground. As shares of all the way. */
const [PUSH, FIRST] = [0.2, 0.25];
/** Within the first of these shares of the way to one side a push is as good as it can be, and beyond the second one it is none. */
const [BEST, LATE] = [0.25, 0.9];
/** Whoever pushes much too early may still do it at the right moment. */
const LEAST = 0.35;
/** As long as one hardly swings there is no wrong moment. A share of all the way. */
const CALM = 0.16;
/** How much faster one gets back to the middle with the feet on the ground. */
const FEET = 1.9;
/** So much of the way to the front it takes until a bell is within reach, and there the tips of the feet are, seen from the seat. */
const RINGS = 0.95;
const TIPS: Vec = [0, -0.06, 0.42];
/** The longest step that is counted at once. */
const STEP = 1 / 120;

/** What a seat of a thing hangs from. Null if it does not swing, or if nobody knows where its joint is. */
export function hungOf({ parts }: Pick<Thing, 'parts'>, { at, turn = 0, swings }: Seat): Hung | null {
  if (!swings) return null;
  const joint = parts.find((part): part is Joint => part.shape === 'joint' && part.id === swings.joint);
  if (!joint) return null;
  const from: Vec = joint.at ?? [0, 0, 0];
  return {
    joint: swings.joint,
    from,
    at,
    long: Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]),
    far: swings.far * RAD,
    turn: turn * RAD,
    bell: swings.bell,
  };
}
/** Where a point of what hangs there gets to, if it swings by this angle. */
export function swungBy({ from, turn }: Pick<Hung, 'from' | 'turn'>, angle: number, [x, y, z]: Vec): Vec {
  const [u, v, w] = [x - from[0], y - from[1], z - from[2]];
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  // Along the way it swings, and beside it, where nothing changes.
  const [along, beside] = [u * s + w * c, u * c - w * s];
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [front, up] = [along * cos - v * sin, v * cos + along * sin];
  return [from[0] + front * s + beside * c, from[1] + up, from[2] + front * c - beside * s];
}

/** From where on the feet reach a bell that hangs in front. Radians. */
export const ringsAt = ({ far }: Pick<Hung, 'far'>): number => far * RINGS;
/** Where the tips of the feet are at this angle, in the frame of the thing. */
export function feetAt(hung: Hung, angle: number): Vec {
  const [x, y, z] = hung.at;
  const [s, c] = [Math.sin(hung.turn), Math.cos(hung.turn)];
  return swungBy(hung, angle, [x + TIPS[2] * s, y + TIPS[1], z + TIPS[2] * c]);
}

/** How fast it goes back and forth. */
const beatOf = ({ long }: Pick<Hung, 'long'>) => Math.sqrt(FALLS / long);
/** How fast it goes right now, as a share of the fastest that is possible. Above zero to the front. */
export const paceOf = ({ speed }: Pick<Swinging, 'speed'>, hung: Pick<Hung, 'long' | 'far'>): number =>
  speed / (beatOf(hung) * hung.far);
/** The angle at which something is so far in front of where it hangs at rest. off: metres beyond the seat, away from the joint. */
export const angleAt = ({ long, far }: Pick<Hung, 'long' | 'far'>, along: number, off = 0): number =>
  Math.min(far, Math.max(-far, Math.asin(Math.min(1, Math.max(-1, along / (long + off))))));
/** How far somebody gets to both sides if they do nothing more. In radians. */
export function wideOf({ angle, speed }: Pick<Swinging, 'angle' | 'speed'>, hung: Pick<Hung, 'long'>): number {
  const high = 1 - Math.cos(angle) + (speed / beatOf(hung)) ** 2 / 2;
  return Math.acos(Math.max(-1, 1 - high));
}
/** How good a push would be right now, from 0 to 1. */
export function goodAt(one: Swinging, hung: Pick<Hung, 'long' | 'far'>): number {
  if (one.pushed || one.stops) return 0;
  const wide = wideOf(one, hung);
  if (wide < CALM * hung.far) return 1;
  return Math.min(1, Math.max(0, (LATE - Math.abs(one.angle) / wide) / (LATE - BEST)));
}
/** Somebody pushes. Returns how good that was: 0 has changed nothing, and does not count. */
export function push(one: Swinging, hung: Pick<Hung, 'long' | 'far'>): number {
  const good = goodAt(one, hung);
  if (good < LEAST) return 0;
  const wide = wideOf(one, hung);
  const calm = wide < CALM * hung.far;
  // Nobody gets farther than all the way, however good they are.
  const goal = Math.min(hung.far, wide * KEEPS + (calm ? FIRST : PUSH * good) * hung.far) / KEEPS;
  // The first push goes to the front, and every other one to where one is going.
  const way = calm || one.speed >= 0 ? 1 : -1;
  one.speed = way * beatOf(hung) * Math.sqrt(Math.max(0, 2 * (Math.cos(one.angle) - Math.cos(goal))));
  one.pushed = true;
  return good;
}
/** Swings on for so many seconds. */
export function swingOn(one: Swinging, hung: Pick<Hung, 'long' | 'far'>, seconds: number): void {
  const beat = beatOf(hung) * (one.stops ? FEET : 1);
  const drag = one.stops ? 2 * beat : DRAG * beat;
  for (let left = seconds; left > 0; left -= STEP) {
    const dt = Math.min(STEP, left);
    const before = one.speed;
    one.speed -= (beat ** 2 * Math.sin(one.angle) + drag * one.speed) * dt;
    one.angle += one.speed * dt;
    // One turns around, and may push again on the way back.
    if (before * one.speed < 0) one.pushed = false;
  }
}
