import type { Vec } from './extent.ts';
import { around } from './ground.ts';
import type { Spot } from './island.ts';

/*
 * Where somebody turns up who lives in the wild, and where their portrait hangs. The page puts all of it where the check has
 * looked whether one gets there.
 */

/** A place on something, at any height: what stands there, which way it looks, and where one stands to meet somebody there. */
export interface Perch {
  at: Vec;
  turn: number;
  stand: Spot;
}
/** The way an island writes it down. A place without all of that is a place on the ground. */
export type HauntPlace = Spot | Perch;

/** So wide and so high is a portrait. Metres. */
export const PORTRAIT = [0.555, 0.67] as const;

export const isPerch = (place: HauntPlace): place is Perch => 'stand' in place;
/** Where one stands to meet somebody there, or close to it. */
export const besideHaunt = (place: HauntPlace): Spot => (isPerch(place) ? place.stand : place);
/** Where somebody is on whatever stands there. "at" is counted in the frame of that thing. */
export function seatOn({ at: [x, y, z], turn }: Pick<Perch, 'at' | 'turn'>, [right, up, front]: Vec): Vec {
  const [u, v] = around(turn, front);
  const [a, b] = around(turn + 90, right);
  return [x + u + a, y + up, z + v + b];
}
