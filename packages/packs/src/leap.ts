/*
 * Something low across the way, and how one leaps over it. With the same numbers the check sees whether there is room for
 * that, and the page lets somebody leap. So nobody comes down in the middle of something that the check has not noticed.
 */

export interface Point {
  readonly x: number;
  readonly z: number;
}
/** A bar across the way. turn: which way one leaps, or the other way round. Radians. wide: from one end to the other. */
export interface Bar extends Point {
  readonly turn: number;
  readonly wide: number;
  readonly high: number;
}
/** From here to there over a bar, so high up in the middle. */
export interface Leap {
  readonly bar: Bar;
  readonly from: Point;
  readonly to: Point;
  readonly high: number;
}

/** So far before a bar one takes off, and so far behind it one comes down again. */
export const TAKES = 0.9;
/** So far away from both of its ends one stays. */
export const ENDS = 0.45;
/** Whoever does not leap gets as close to it as this, and no closer. */
export const CLOSE = 0.25;
/** Whoever wants to get to a place that is closer to it than this wants to get over it. */
const [BEFORE, BEHIND] = [0.45, TAKES];
/** The feet are so far above it. */
const OVER = 0.12;
/** Whoever goes along it more than across it does not leap. The cosine of the widest angle. */
const ACROSS = 0.5;

/** A place as one sees it from the middle of a bar: how far to its side, and how far along the way that leads over it. */
export function acrossAt({ x, z, turn }: Pick<Bar, 'x' | 'z' | 'turn'>, spot: Point): [number, number] {
  const [dx, dz] = [spot.x - x, spot.z - z];
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return [dx * c - dz * s, dx * s + dz * c];
}
const placeAt = ({ x, z, turn }: Bar, aside: number, along: number): Point => {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return { x: x + aside * c + along * s, z: z - aside * s + along * c };
};
/** The nearest place to that one from which one gets past both ends of a bar. */
function between({ wide }: Bar, aside: number): number {
  const side = Math.max(0, wide / 2 - ENDS);
  return Math.min(side, Math.max(-side, aside));
}
/** Whether somebody who goes that way comes across a bar, and not only along it. */
const crosses = ({ turn }: Bar, heading: number) => Math.abs(Math.cos(heading - turn)) >= ACROSS;

/** How high above the ground the feet of somebody are who runs that way and leaps over every bar they come to. */
export function liftAt(bars: readonly Bar[], spot: Point, heading: number): number {
  let most = 0;
  for (const bar of bars) {
    const [aside, along] = acrossAt(bar, spot);
    if (Math.abs(aside) > bar.wide / 2 || Math.abs(along) >= TAKES || !crosses(bar, heading)) continue;
    most = Math.max(most, (bar.high + OVER) * (1 - (along / TAKES) ** 2));
  }
  return most;
}

/** The leap of somebody who goes that way and has come close enough to a bar. Null as long as there is none. */
export function leapFrom(bars: readonly Bar[], from: Point, heading: number): Leap | null {
  for (const bar of bars) {
    const [aside, along] = acrossAt(bar, from);
    const way = Math.cos(heading - bar.turn);
    if (Math.abs(aside) > bar.wide / 2 || Math.abs(along) > TAKES) continue;
    if (!crosses(bar, heading) || along * way >= 0) continue;
    const goal = Math.sign(way) * TAKES;
    const there = aside + Math.tan(heading - bar.turn) * (goal - along);
    // Whoever takes off late has to leap higher.
    const k = Math.max(0.2, Math.abs(along) / (Math.abs(along) + TAKES));
    return {
      bar,
      from,
      to: placeAt(bar, between(bar, there), goal),
      high: (bar.high + OVER) / (4 * k * (1 - k)),
    };
  }
  return null;
}
/** Where one is in the middle of a leap, and how high above the ground. k: from 0 to 1. */
export const leapt = ({ from, to, high }: Leap, k: number): { x: number; z: number; up: number } => ({
  x: from.x + (to.x - from.x) * k,
  z: from.z + (to.z - from.z) * k,
  up: 4 * k * (1 - k) * high,
});

/** Whether one has to get over the bar on the way to a place, for whoever is about to leap. */
export const isBehind = ({ bar, to }: Leap, goal: Point): boolean => acrossAt(bar, goal)[1] * acrossAt(bar, to)[1] > 0;

/** Where one goes to who wants to get to a place. Whoever points at a bar wants to get over it, so that is behind it. */
export function goalOver(bars: readonly Bar[], from: Point, goal: Point): Point {
  for (const bar of bars) {
    const [aside, along] = acrossAt(bar, goal);
    const side = acrossAt(bar, from)[1] < 0 ? 1 : -1;
    if (Math.abs(aside) <= bar.wide / 2 && along * side > -BEFORE && along * side < BEHIND)
      return placeAt(bar, between(bar, aside), side * TAKES);
  }
  return goal;
}

/** Where somebody gets to who walks from here to there and does not leap: no bar lets them through. */
export function stoppedBy(bars: readonly Bar[], from: Point, to: Point): Point {
  let end = to;
  for (const bar of bars) {
    const [aside, along] = acrossAt(bar, end);
    const side = acrossAt(bar, from)[1] < 0 ? -1 : 1;
    if (Math.abs(aside) < bar.wide / 2 && along * side < CLOSE && along * side > -TAKES)
      end = placeAt(bar, aside, side * CLOSE);
  }
  return end;
}
