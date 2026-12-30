import type { Thing } from './art.ts';
import { fills, skinsOf, type Vec } from './extent.ts';
import type { Footing } from './ground.ts';
import { onIsland } from './home.ts';
import type { Spot, Stand } from './island.ts';
import { acrossAt, type Bar, ENDS, liftAt, TAKES } from './leap.ts';
import { GIRTH, isFree, type Obstacle } from './way.ts';

/*
 * What is wrong with something that one leaps over, or with a ribbon that one runs through: nobody sees it, something else
 * is in the way, or there is no ground to come down on.
 */

type Crossed = Pick<Thing, 'parts' | 'moves' | 'solid' | 'hurdle' | 'tape'>;
/** Whoever crosses it, from their feet up, and to both sides. A pole that is as thin as an arm does not slip in between. */
const BODY = Array.from({ length: 13 }, (_, n) => 0.1 + 0.12 * n);
const SIDES = [-0.24, 0, 0.24];
/**
 * One looks for a bar or a ribbon so far below the height it says, so far to the front and to the back, and where two halves
 * meet a little to the side.
 */
const BELOW = [0.01, 0.05, 0.09];
const NEAR = [-0.05, 0, 0.05];
/** So far before and behind a ribbon the way has to be clear. */
const THROUGH = 0.5;
/** Along the way one looks so many times, and to its sides every so many metres. */
const [LOOKS, EVERY] = [12, 0.2];
/** Where one comes down the ground is as high as where one has taken off, give or take so much. */
const EVEN = 0.12;
const RAD = Math.PI / 180;

/** The bar of a hurdle, and what is said about it. A ribbon is one that nobody leaps over. */
const barOf = ({ hurdle, tape }: Crossed): Bar | null => {
  const one = hurdle ?? tape;
  return one ? { x: 0, z: 0, turn: 0, wide: one.wide, high: one.high } : null;
};
/** All places to the sides at which one crosses it. */
function placesIn({ wide }: Bar): number[] {
  const half = wide / 2 - ENDS;
  const many = Math.ceil((2 * half) / EVERY);
  return Array.from({ length: many + 1 }, (_, n) => (many ? -half + (2 * half * n) / many : 0));
}
/** Everybody on the way across it, step by step: where the feet are, seen from the thing, and how high. */
function* stepsOver(thing: Crossed, bar: Bar): Generator<{ spot: Spot; feet: number }> {
  const far = thing.hurdle ? TAKES : THROUGH;
  for (let n = 0; n <= LOOKS; n += 1) {
    const w = far * ((2 * n) / LOOKS - 1);
    for (const u of placesIn(bar))
      yield { spot: [u, w], feet: thing.hurdle ? liftAt([bar], { x: u, z: w }, bar.turn) : 0 };
  }
}

/** What is wrong with such a thing, wherever it stands. */
export function checkAcross(thing: Crossed): string[] {
  const { parts, moves = [], solid, hurdle, tape } = thing;
  const bar = barOf(thing);
  if (!bar) return [];
  if (hurdle && tape) return ['is something to leap over and to run through at once'];
  const halves = moves.filter(({ does }) => does === 'part').map(({ joint }) => joint);
  const parting = parts.filter((part) => part.shape === 'joint' && halves.includes(part.id));
  const all = fills(skinsOf(tape ? parting : parts));
  const out: string[] = [];
  const there = (u: number) =>
    BELOW.some((down) => NEAR.some((side) => NEAR.some((w) => all([u + side, bar.high - down, w]))));
  if (!placesIn(bar).every(there))
    out.push(tape ? 'nothing of it parts in front of whoever runs through' : 'there is nothing to leap over');
  const rest = tape ? fills(skinsOf(parts.filter((part) => !parting.includes(part)))) : all;
  const steps = [...stepsOver(thing, bar)];
  const caught = ({ spot: [u, w], feet }: { spot: Spot; feet: number }) =>
    BODY.some((up) => SIDES.some((side) => rest([u + side, feet + up, w] satisfies Vec)));
  const goes = tape ? 'runs through' : 'leaps over';
  if (steps.some(caught)) out.push(`whoever ${goes} it gets caught on it`);
  const own: Obstacle[] = solid ? [{ stand: { at: [0, 0] }, solid }] : [];
  if (steps.some(({ spot }) => !isFree(own, spot, GIRTH))) out.push(`whoever ${goes} it bumps into it`);
  return out;
}

/** What is around such a thing on an island, besides the thing itself. */
export interface Beside {
  ground: Pick<Footing, 'inside' | 'high' | 'rim'>;
  /** What there is at a place, so high above the water. */
  seen(spot: Spot, high: number): string | undefined;
  /** What one bumps into. */
  obstacles: readonly (Obstacle & { called: string })[];
}
/** What is wrong with it where it stands. */
export function checkCrossing(stand: Stand, thing: Crossed, { ground, seen, obstacles }: Beside): string[] {
  const bar = barOf(thing);
  if (!bar) return [];
  const goes = thing.tape ? 'runs through' : 'leaps over';
  const foot = ground.high(stand.at) + (stand.above ?? 0);
  const steps = [...stepsOver(thing, bar)].map(({ spot, feet }) => ({ spot: onIsland(stand, spot), feet }));
  if (steps.some(({ spot }) => ground.inside(spot) < ground.rim))
    return [`whoever ${goes} "${stand.thing}" falls over the rim`];
  if (steps.some(({ spot }) => Math.abs(ground.high(spot) - foot) > EVEN))
    return [`the ground around "${stand.thing}" is not even, and one ${goes} it`];
  for (const { spot, feet } of steps) {
    const other = BODY.map((up) => seen(spot, foot + feet + up)).find(Boolean);
    const what = other ? `"${other}"` : obstacles.find((one) => !isFree([one], spot, GIRTH, ground.high))?.called;
    if (what) return [`whoever ${goes} "${stand.thing}" bumps into ${what}`];
  }
  return [];
}

/** What is wrong with all of them together: whoever goes somewhere stops there, and not in the middle of a leap. */
export function checkLeaps(
  all: readonly { stand: Stand; thing: Crossed }[],
  goals: readonly [string, Spot][],
): string[] {
  const bars = all.flatMap(({ stand, thing }) => {
    const bar = barOf(thing);
    const [x, z] = stand.at;
    const turn = (stand.turn ?? 0) * RAD;
    return bar ? [{ stand, far: thing.tape ? THROUGH : TAKES, bar: { ...bar, x, z, turn } }] : [];
  });
  type One = (typeof bars)[number];
  const within = ({ bar, far }: One, [x, z]: Spot) => {
    const [aside, along] = acrossAt(bar, { x, z });
    return Math.abs(aside) < bar.wide / 2 && Math.abs(along) < far;
  };
  /** Whoever crosses the one of them is in the middle of the other before they are done with it. */
  const meet = (one: One, other: One) =>
    placesIn(one.bar).some((u) => [-1, 1].some((side) => within(other, onIsland(one.stand, [u, side * one.far]))));
  return bars.flatMap((one, n) => [
    ...goals
      .filter(([, at]) => within(one, at))
      .map(([name]) => `"${name}" is right where one crosses "${one.stand.thing}"`),
    ...bars
      .slice(0, n)
      .filter((other) => meet(one, other))
      .map((other) => `"${other.stand.thing}" and "${one.stand.thing}" are so close that nobody comes down in between`),
  ]);
}
