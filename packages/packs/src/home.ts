import { BORDERS, OPEN, type Plan, parse, R, SHUT, sidesOf, spot } from '@wimpelbucht/rules';
import type { Solid } from './art.ts';
import { placing, type Skin, type Vec } from './extent.ts';
import type { Spot } from './island.ts';

/*
 * A house that somebody lives in as something that stands on an island: the middle of its rooms lies where the pack puts it,
 * and its front looks where the pack wants it to. Metres, x to the right and z to whoever stands in front of it.
 */

/** So far out of the door one stands in front of it. */
const PORCH = 1.35;
/** Half the width of a room, with its walls. */
export const HALF = R / 2 + 0.1;
/** How high a storey is. */
const STOREY = 2.7;

export interface Footprint {
  /** The middles of all rooms on the ground. */
  rooms: Spot[];
  /** How many storeys the highest of them has above it, with its own. */
  storeys: number;
  /** Where one stands in front of the front door. */
  porch: Spot;
}

/** The front door: rather in front than at a side, and rather a door than a wall that is not there. The game picks the same. */
function frontOf(plan: Plan): { at: Spot; out: Spot } | null {
  let best: { at: Spot; out: Spot; cost: number } | null = null;
  for (const key of BORDERS) {
    if (plan.of(key) === SHUT || plan.context(key) !== 'ground') continue;
    const { axis, i, k } = parse(key);
    const side = plan.isRoom(...sidesOf(key)[0]) ? 1 : -1;
    const out: Spot = axis === 'z' ? [0, side] : [side, 0];
    const at: Spot = axis === 'z' ? [(i - 1) * R, (k - 1.5) * R] : [(i - 1.5) * R, (k - 1) * R];
    const cost = (out[1] > 0 ? 0 : out[0] ? 4 : 8) + (plan.of(key) === OPEN ? 2 : 0) + Math.abs(i - 1) * 0.5 - k * 0.6;
    if (!best || cost < best.cost) best = { at, out, cost };
  }
  return best;
}

/** Where its rooms and its door are, seen from the middle of its rooms. */
export function footprint(plan: Plan): Footprint {
  const rooms = plan.rooms().flatMap(([i, k, j]): Spot[] => (j ? [] : [spot(i, k)]));
  const middle = ([0, 1] as const).map((n) => {
    const all = rooms.map((room) => room[n]);
    return (Math.min(...all) + Math.max(...all)) / 2;
  }) as [number, number];
  const from = ([u, v]: Spot): Spot => [u - middle[0], v - middle[1]];
  const { at, out } = frontOf(plan) ?? { at: middle, out: [0, 1] };
  return {
    rooms: rooms.map(from),
    storeys: 1 + Math.max(...plan.rooms().map(([, , j]) => j)),
    porch: from([at[0] + out[0] * PORCH, at[1] + out[1] * PORCH]),
  };
}

/** What one bumps into. */
export const wallsOfHouse = ({ rooms }: Footprint): Solid => ({
  round: [],
  boxes: rooms.map(([x, z]) => ({ x, z, w: HALF, d: HALF })),
});

/** From the frame of something that stands there into that of the island. */
export function onIsland({ at, turn = 0 }: { at: Spot; turn?: number | undefined }, [u, v]: Spot): Spot {
  const a = (turn * Math.PI) / 180;
  return [at[0] + u * Math.cos(a) + v * Math.sin(a), at[1] - u * Math.sin(a) + v * Math.cos(a)];
}

/** Its walls as something that one can lean on, where it stands on its island: room by room, up to the roof. */
export function bodyOfHouse({ rooms, storeys }: Footprint, [x, y, z]: Vec, turn: number): Skin {
  const go = placing({ p: [x, y, z], r: [0, turn, 0] });
  return rooms.map(([u, v]) =>
    [-HALF, HALF].flatMap((a) =>
      [-HALF, HALF].flatMap((b) => [0, storeys * STOREY].map((high) => go({ at: [u + a, high, v + b], axes: [] }))),
    ),
  );
}
