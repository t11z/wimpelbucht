import { around } from './ground.ts';
import type { Spot, Stand } from './island.ts';

/*
 * Where one is with a trace of a case: in front of it one stands and reads, and its sign is beside it. The page puts all of
 * it where the check has looked whether there is room for it.
 */

/** A trace reaches this far from its middle, and whoever reads it stands so far in front of that. Metres. */
export const [WIDE, FRONT] = [0.5, 0.95];
/** Its sign stands beside it, on the left and a little behind, and needs so much room. */
const [LEFT, BEHIND] = [0.62, 0.16];
export const FOOT = 0.14;

type Lies = Pick<Stand, 'at' | 'turn'>;
/** From the frame of a trace to the island: so far to its right, and so far towards whoever reads it. */
const from = ({ at: [x, z], turn = 0 }: Lies, right: number, front: number): Spot => {
  const [u, v] = around(turn, front);
  const [a, b] = around(turn + 90, right);
  return [x + u + a, z + v + b];
};
/** Where one stands to read a trace. */
export const beforeTrace = (one: Lies): Spot => from(one, 0, FRONT);
/** Where its sign stands. */
export const besideTrace = (one: Lies): Spot => from(one, -LEFT, -BEHIND);
