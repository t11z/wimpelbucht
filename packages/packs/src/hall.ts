import type { Circle, Spot } from './island.ts';
import type { Hall } from './room.ts';

/*
 * How high one stands in a hall, and where one would fall. The game walks on this and the check counts with it, so
 * whoever gets somewhere in the one gets there in the other.
 */

/** Nobody steps up or down farther than this. */
const STEP = 0.4;
/** Along an edge there is a post every so many metres, and so thick each of them is. */
const EVERY = 0.24;
const POST = 0.1;

type Floor = Pick<Hall, 'decks' | 'ramps'>;

function within(corners: readonly Spot[], [x, z]: Spot): boolean {
  let on = false;
  for (const [n, [ax, az]] of corners.entries()) {
    const [bx, bz] = corners[(n + 1) % corners.length] as Spot;
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) on = !on;
  }
  return on;
}

/** The four corners of a ramp on the floor: along one side and back along the other. */
function cornersOf({ from, to, wide }: Floor['ramps'][number]): [Spot, Spot, Spot, Spot] {
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const long = Math.hypot(dx, dz) || 1;
  const [nx, nz] = [(-dz / long) * (wide / 2), (dx / long) * (wide / 2)];
  return [
    [from[0] + nx, from[2] + nz],
    [to[0] + nx, to[2] + nz],
    [to[0] - nx, to[2] - nz],
    [from[0] - nx, from[2] - nz],
  ];
}

/** Metres above the floor at a place, on whatever one stands there. */
export function heightIn({ decks, ramps }: Floor, spot: Spot): number {
  let high = 0;
  for (const deck of decks) if (deck.high > high && within(deck.corners, spot)) high = deck.high;
  for (const ramp of ramps) {
    const { from, to, wide, steps } = ramp;
    const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
    const long = Math.hypot(dx, dz) || 1;
    const [x, z] = [spot[0] - from[0], spot[1] - from[2]];
    const k = (x * dx + z * dz) / long ** 2;
    if (k < 0 || k > 1 || Math.abs(x * dz - z * dx) / long > wide / 2) continue;
    // On stairs one stands on a step, and the last of them is as high as what they lead to.
    const share = steps ? Math.min(steps, Math.floor(k * steps) + 1) / steps : k;
    high = Math.max(high, from[1] + (to[1] - from[1]) * share);
  }
  return high;
}

/** Posts along every edge that one would fall over, as [x, z, radius]. */
export function edgesOf(hall: Floor): Circle[] {
  const sides = [...hall.decks.map(({ corners }) => corners), ...hall.ramps.map(cornersOf)].flatMap((corners) =>
    corners.map((a, n): [Spot, Spot] => [a, corners[(n + 1) % corners.length] as Spot]),
  );
  return sides.flatMap(([[ax, az], [bx, bz]]) => {
    const [dx, dz] = [bx - ax, bz - az];
    const long = Math.hypot(dx, dz);
    const count = Math.max(1, Math.round(long / EVERY));
    const [nx, nz] = [(-dz / long) * 0.12, (dx / long) * 0.12];
    return Array.from({ length: count + 1 }, (_, n): Spot => [ax + (dx * n) / count, az + (dz * n) / count])
      .filter(([x, z]) => Math.abs(heightIn(hall, [x + nx, z + nz]) - heightIn(hall, [x - nx, z - nz])) > STEP)
      .map(([x, z]): Circle => [x, z, POST]);
  });
}
