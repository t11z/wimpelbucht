/*
 * Where the rope around the tree runs, for island.mjs and zip.mjs: from the crown out over the sea, once around everybody's
 * house, and down to the meadow. Whoever hangs on it looks down on Zipp's house, into Suri's window, and up to Flora's.
 */
import { near } from './shapes.mjs';

const RAD = Math.PI / 180;
/** A place around the trunk: 0 degrees is south of it, and 90 is east. */
export const around = (turn, far) => [near(Math.sin(turn * RAD) * far, 2), near(Math.cos(turn * RAD) * far, 2)];

/** So far below the rope is the bottom of what one sits in, and so wide are the gates. */
export const [HANG, WIDE] = [2.3, 5];
/** On the deck in the crown: whoever sits in it can still put their feet down. */
export const START = around(32, 3.3);
/** Out at sea: the direction, how far from the trunk, and how high the rope is there. */
export const GATES = [
  [28, 25.5, 13.1],
  [50, 34, 12.2],
  [74, 38, 11.4],
  [100, 38, 10.7],
  [124, 37.5, 10.1],
  [146, 33.5, 9.5],
  [170, 31.5, 8.7],
  [194, 37, 7.6],
  [216, 38, 6.8],
  [240, 34, 6.2],
  [264, 31.5, 5.75],
  [288, 31, 5.4],
  [311, 31.5, 5.1],
].map(([turn, far, high]) => {
  const [x, z] = around(turn, far);
  return [x, high, z];
});
/** Above the mats, if somebody has brought them. */
export const END = [-7.9, 17.4];
/** So far one still is above the ground at both ends. At the start one gets in over a step. */
export const [LIFT, LAND] = [0.5, 0.35];

/** From one place to another: which way that is, in degrees. */
export const heading = ([a, b], [x, z]) => (Math.atan2(x - a, z - b) * 180) / Math.PI;
/** So many metres farther along from a place. */
export const onward = ([x, z], turn, far) => {
  const [u, v] = around(turn, far);
  return [near(x + u, 2), near(z + v, 2)];
};
const flat = ([x, , z]) => [x, z];
/** The way one sets off, and the way one arrives. */
export const SETS_OFF = heading(START, flat(GATES[0]));
export const ARRIVES = heading(flat(GATES.at(-1)), END);
/** What the rope is tied to stands behind the start, and beyond the end. */
export const BACK = -2.3;
export const FRAME = onward(START, SETS_OFF, BACK);
export const POST = onward(END, ARRIVES, 2.75);
