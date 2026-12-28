/*
 * The sea chart is flat, and its edges belong together: whoever sails out at one of them comes in again
 * at the opposite one. So there is more than one way to every place, and the shortest may lead over an edge.
 */
import type { Place, Sea } from './schemas.ts';

export type Edges = Sea['world'];

/** Of all the ways to look at a place the one that is closest to another place. It may lie beyond an edge. */
export function near({ left, right, top, bottom }: Edges, { x, z }: Place, to: Place): Place {
  const [width, depth] = [right - left, bottom - top];
  return { x: x + Math.round((to.x - x) / width) * width, z: z + Math.round((to.z - z) / depth) * depth };
}

/** How far it is from one place to another as the gull flies. */
export function far(edges: Edges, from: Place, to: Place): number {
  const { x, z } = near(edges, from, to);
  return Math.hypot(x - to.x, z - to.z);
}
