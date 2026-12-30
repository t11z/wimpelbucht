import type { Solid } from './art.ts';
import type { Ground, Spot, Stand } from './island.ts';

/*
 * Whether one gets everywhere on foot. An island on which a mailbox stands behind a rock looks fine in every
 * picture, and nobody can ever open it. So this is counted out before anybody lands there.
 */

/** So far a walker stays away from the rim, from a wall, and so much room they need around their middle, as in the game. */
const RIM = 0.7;
export const WALL = 0.45;
const GIRTH = 0.36;
/** The net on which a way is looked for, in metres. */
const CELL = 0.25;

/** Metres to the rim of the ground: above zero on it, below zero beside it. */
export function shoreAt({ rim }: Pick<Ground, 'rim'>, [x, z]: Spot): number {
  let on = false;
  let near = Number.POSITIVE_INFINITY;
  for (const [n, [ax, az]] of rim.entries()) {
    const [bx, bz] = rim[(n + 1) % rim.length] as Spot;
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) on = !on;
    const [dx, dz] = [bx - ax, bz - az];
    const k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    near = Math.min(near, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  return on ? near : -near;
}

/** A thing that stands somewhere, as something one bumps into. */
export interface Obstacle {
  stand: Pick<Stand, 'at' | 'turn'>;
  solid: Solid;
}

/** How high one stands at a place, above the floor that everything stands on. */
export type Floor = (spot: Spot) => number;
const level: Floor = () => 0;

/** Whether there is room for somebody here, next to everything that stands around. Whoever is above a thing is not in its way. */
export function isFree(obstacles: readonly Obstacle[], [x, z]: Spot, room = GIRTH, floor = level): boolean {
  const over = ({ high }: { high?: number | undefined }) => high !== undefined && floor([x, z]) >= high;
  return obstacles.every(({ stand: { at, turn = 0 }, solid }) => {
    const a = (turn * Math.PI) / 180;
    const [dx, dz, c, s] = [x - at[0], z - at[1], Math.cos(a), Math.sin(a)];
    const [u, v] = [dx * c - dz * s, dx * s + dz * c];
    return (
      solid.round.every((one) => Math.hypot(u - one.x, v - one.z) >= one.r + room || over(one)) &&
      solid.boxes.every((one) => {
        // Below a roof there is room.
        if (one.low !== undefined) return true;
        const b = ((one.turn ?? 0) * Math.PI) / 180;
        const [ex, ez, k, l] = [u - one.x, v - one.z, Math.cos(b), Math.sin(b)];
        return Math.abs(ex * k - ez * l) >= one.w + room || Math.abs(ex * l + ez * k) >= one.d + room || over(one);
      })
    );
  });
}

/** Everything one gets to on foot from here. The answer is good to a step to the side. away: how far one stays from the rim. */
export function reach(
  ground: Pick<Ground, 'rim'>,
  obstacles: readonly Obstacle[],
  from: Spot,
  away = RIM,
  floor = level,
): (to: Spot) => boolean {
  const key = (i: number, k: number) => `${i},${k}`;
  const cell = ([x, z]: Spot): [number, number] => [Math.round(x / CELL), Math.round(z / CELL)];
  const open = (i: number, k: number) => {
    const spot: Spot = [i * CELL, k * CELL];
    return shoreAt(ground, spot) >= away && isFree(obstacles, spot, GIRTH, floor);
  };
  const been = new Set<string>();
  const near = (spot: Spot): [number, number][] => {
    const [i, k] = cell(spot);
    return [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b): [number, number] => [i + a, k + b]));
  };
  const next = near(from).filter(([i, k]) => open(i, k));
  for (const [i, k] of next) been.add(key(i, k));
  for (let one = next.pop(); one; one = next.pop())
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const [i, k] = [one[0] + a, one[1] + b];
      if (been.has(key(i, k)) || !open(i, k)) continue;
      been.add(key(i, k));
      next.push([i, k]);
    }
  return (to) => near(to).some(([i, k]) => been.has(key(i, k)));
}
