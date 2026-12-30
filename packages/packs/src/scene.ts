import type { Hole, Point } from './art.ts';

/*
 * How a short play goes that one sees through a hole: where everybody is at any moment of a beat. The page plays it, and the
 * check asks it where they all end up. So nobody leaves the picture without the check having noticed.
 */

/**
 * So much of a scene can be seen, counted from the middle of the hole: to both sides, up, down, and from there to the back.
 * The hole has the radius 1 in every scene, no matter how large the one is that somebody looks into.
 */
export const STAGE = { wide: 2.4, up: 2, down: 1.7, deep: 5 } as const;

const RAD = Math.PI / 180;
/** Whoever looks into a hole stands so far in front of it. Metres. */
export const CLOSE = 0.62;
/** The middle of a hole on its island: x, metres above the water, z. */
export function holeAt({ at: [x, y, z], turn = 0 }: { at: Point; turn?: number | undefined }, { at }: Hole): Point {
  const [s, c] = [Math.sin(turn * RAD), Math.cos(turn * RAD)];
  return [x + at[0] * c + at[2] * s, y + at[1], z - at[0] * s + at[2] * c];
}
/** Where one stands to look into it, or somewhere farther away in front of it. */
export function beforeHole(peep: { at: Point; turn?: number | undefined }, hole: Hole, far = CLOSE): [number, number] {
  const [x, , z] = holeAt(peep, hole);
  const turn = (peep.turn ?? 0) * RAD;
  return [x + Math.sin(turn) * far, z + Math.cos(turn) * far];
}

/** How somebody gets from one place to another: gently, evenly, faster and faster, or a little too far and back again. */
export const HOWS = ['soft', 'even', 'fall', 'pop'] as const;
export type How = (typeof HOWS)[number];
/**
 * What becomes of somebody between two moments, in seconds from the beginning of a beat. All of it is counted from how they
 * have been drawn: how far away, turned by how many degrees, and how many times as large. What is left out stays as it is.
 */
export interface Key {
  when: readonly [number, number];
  at?: Point | undefined;
  turn?: Point | undefined;
  size?: number | undefined;
  how: How;
  /** So high above the way there it goes in the middle. */
  over?: number | undefined;
}
export interface Pose {
  at: Point;
  turn: Point;
  size: number;
}
/** As drawn. */
export const REST: Pose = { at: [0, 0, 0], turn: [0, 0, 0], size: 1 };

const HOW: Record<How, (k: number) => number> = {
  soft: (k) => k * k * (3 - 2 * k),
  even: (k) => k,
  fall: (k) => k * k,
  pop: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
};
const between = (a: Point, b: Point, k: number): Point => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

/** Where somebody is at a moment of a beat. from: where they have been at its beginning. The keys are in the order of their beginnings. */
export function poseAt(from: Pose, keys: readonly Key[], t: number): Pose {
  let { at, turn, size } = from;
  let up = 0;
  // Whoever is sent somewhere else on the way goes on from where they are by then.
  for (const [n, { when, how, over = 0, ...to }] of keys.entries()) {
    const [begins, ends] = when;
    if (t < begins) break;
    const next = keys[n + 1]?.when[0] ?? Infinity;
    const k = ends > begins ? Math.min(1, (Math.min(t, next) - begins) / (ends - begins)) : 1;
    const done = HOW[how](k);
    if (to.at) at = between(at, to.at, done);
    if (to.turn) turn = between(turn, to.turn, done);
    if (to.size !== undefined) size += (to.size - size) * done;
    if (t < next) up = over * 4 * k * (1 - k);
  }
  return { at: [at[0], at[1] + up, at[2]], turn, size };
}

/** What somebody does in a beat, and what goes on besides. Only as much of it as says how long it takes. */
interface Timed {
  long?: number | undefined;
  does: readonly {
    keys?: readonly Key[] | undefined;
    t?: number | undefined;
    every?: number | undefined;
  }[];
  sounds: readonly { t: number }[];
}
/** So many seconds until everything has happened in a beat that somebody waits for. */
export const longOf = ({ long = 0, does, sounds }: Timed): number =>
  Math.max(
    long,
    ...does.flatMap(({ keys = [], t = 0, every }) => (every ? [every] : [t, ...keys.map(({ when }) => when[1])])),
    ...sounds.map(({ t }) => t),
  );

/** What has gone from the island goes by this name in a scene, in which somebody has it. Until they show it, it is so small. */
export const GONE = 'gone';
export const HIDDEN: Pose = { ...REST, size: 0.01 };

/** Which day of a round of so many it is. The first day of a game is the first one of a round. */
export const dayOf = (day: number, every: number): number => (((day - 1) % every) + every) % every;

/** When one sees a scene, as far as it is not always there. */
export interface When {
  phases?: readonly ('day' | 'evening' | 'night')[] | undefined;
  days?: { every: number; from: number; to: number } | undefined;
  seen?: true | undefined;
}
/** Which of these scenes is on. The first one that can be. now: the time, and whether one has seen what is in all other holes. */
export function isOn<T extends { when?: When | undefined }>(
  scenes: readonly T[],
  { phase, day, seen }: { phase: 'day' | 'evening' | 'night'; day: number; seen: boolean },
): T {
  const on = scenes.find(({ when }) => {
    if (!when) return true;
    const { phases, days, seen: all } = when;
    if (phases && !phases.includes(phase)) return false;
    if (all && !seen) return false;
    if (!days) return true;
    const n = dayOf(day, days.every);
    return n >= days.from && n <= days.to;
  });
  return on ?? (scenes.at(-1) as T);
}
