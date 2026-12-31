import type { Solid } from './art.ts';
import type { Spot, Stand } from './island.ts';

/*
 * Whether one gets everywhere on foot. An island on which a mailbox stands behind a rock looks fine in every
 * picture, and nobody can ever open it. So this is counted out before anybody lands there.
 */

/** So far a walker stays away from a wall, and so much room they need around their middle, as in the game. */
export const WALL = 0.45;
export const GIRTH = 0.36;
/** The net on which a way is looked for, in metres, and more cells than there are from one end of an island to the other. */
const [CELL, WIDE] = [0.25, 2 ** 16];

/** A thing that stands somewhere, as something one bumps into. */
export interface Obstacle {
  stand: Pick<Stand, 'at' | 'turn'>;
  solid: Solid;
  /** How high it stands above the floor that everything stands on: on a hill, on a deck, or on something else. */
  foot?: number;
}

/** How high one stands at a place, above the floor that everything stands on. */
export type Floor = (spot: Spot) => number;
const level: Floor = () => 0;

const waysOf = (turn: number) => ({ c: Math.cos((turn * Math.PI) / 180), s: Math.sin((turn * Math.PI) / 180) });
/** Something one bumps into, with all that is the same for every place one asks about. far: nothing of it is farther away. */
function firm({ stand: { at, turn = 0 }, solid, foot = 0 }: Obstacle) {
  const { round } = solid;
  // Below a roof there is room.
  const boxes = solid.boxes.filter(({ low }) => low === undefined).map((one) => ({ ...one, ...waysOf(one.turn ?? 0) }));
  const far = [
    ...round.map(({ x, z, r }) => Math.hypot(x, z) + r),
    ...boxes.map(({ x, z, w, d }) => Math.hypot(x, z) + Math.hypot(w, d)),
  ];
  return { x: at[0], z: at[1], foot, ...waysOf(turn), round, boxes, far: Math.max(...far) };
}
/** Tells of any place whether there is room for somebody, next to everything that stands around. */
function freeOf(obstacles: readonly Obstacle[], floor: Floor): (spot: Spot, room: number) => boolean {
  const all = obstacles.map(firm);
  return (spot, room) => {
    return all.every(({ x, z, c, s, foot, round, boxes, far }) => {
      const dx = spot[0] - x;
      const dz = spot[1] - z;
      // The room around a corner has a corner as well.
      if (Math.hypot(dx, dz) > far + Math.abs(room) * Math.SQRT2) return true;
      const u = dx * c - dz * s;
      const v = dx * s + dz * c;
      /** Whoever is above a thing is not in its way. */
      const over = ({ high }: { high?: number | undefined }) => high !== undefined && floor(spot) >= foot + high;
      return (
        round.every((one) => Math.hypot(u - one.x, v - one.z) >= one.r + room || over(one)) &&
        boxes.every((one) => {
          const ex = u - one.x;
          const ez = v - one.z;
          return (
            Math.abs(ex * one.c - ez * one.s) >= one.w + room ||
            Math.abs(ex * one.s + ez * one.c) >= one.d + room ||
            over(one)
          );
        })
      );
    });
  };
}
/** The same for a single place. */
export const isFree = (obstacles: readonly Obstacle[], spot: Spot, room = GIRTH, floor = level): boolean =>
  freeOf(obstacles, floor)(spot, room);

/**
 * Everything one gets to on foot from here. The answer is good to a step to the side. inside: metres to the rim. away: how
 * far one stays from it.
 */
export function reach(
  { inside, away, floor = level }: { inside: (spot: Spot) => number; away: number; floor?: Floor },
  obstacles: readonly Obstacle[],
  from: Spot,
): (to: Spot) => boolean {
  const free = freeOf(obstacles, floor);
  const key = (i: number, k: number) => i * WIDE + k;
  /** Whether there is room in a cell that one comes to. Nobody asks for any other one, and nobody asks twice. */
  const known = new Map<number, boolean>();
  const next: [number, number][] = [];
  const visit = (i: number, k: number) => {
    if (known.has(key(i, k))) return;
    const spot: Spot = [i * CELL, k * CELL];
    const open = inside(spot) >= away && free(spot, GIRTH);
    known.set(key(i, k), open);
    if (open) next.push([i, k]);
  };
  const near = ([x, z]: Spot): [number, number][] => {
    const [i, k] = [Math.round(x / CELL), Math.round(z / CELL)];
    return [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b): [number, number] => [i + a, k + b]));
  };
  for (const [i, k] of near(from)) visit(i, k);
  for (let one = next.pop(); one; one = next.pop()) {
    const [i, k] = one;
    visit(i + 1, k);
    visit(i - 1, k);
    visit(i, k + 1);
    visit(i, k - 1);
  }
  return (to) => near(to).some(([i, k]) => known.get(key(i, k)));
}
