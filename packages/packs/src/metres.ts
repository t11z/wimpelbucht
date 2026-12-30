import type { IslandMap } from '@wimpelbucht/rules';
import type { Footing } from './ground.ts';
import type { IslandArt, Spot } from './island.ts';
import { GIRTH, isFree, type Obstacle, reach } from './way.ts';

/*
 * The map of an island says metre by metre where something can be put up out of doors. Whatever stands there, or will stand
 * there one day because somebody has brought it, needs its metres for itself. And when there is something on all the others,
 * one still gets everywhere. Nobody can see that in a map, so it is counted out, and whoever has got it wrong is told how
 * it would be right.
 */

/** How much of its metre a piece takes around the middle, and half a metre. */
export const FULL = 0.42;
const HALF = 0.5;
/** The ground below a piece may go up and down by so much. */
const STEEP = 0.4;
/** Whoever picks something up needs so much room around it, and the door on the map may be so far from the real one. */
const [PICKS, DOOR] = [0.75, 1.5];
/** The net on which a new way is looked for, in metres, and how much harder it is to give up a metre than to walk around. */
const [CELL, DEAR] = [0.25, 12];

/** What there is on an island besides its map. */
export interface Land {
  ground: Footing;
  /** Everything one bumps into, whenever it is there, and what it is called. */
  obstacles: readonly (Obstacle & { called: string })[];
  /** What there is at a place, so high above the water. One may walk below a roof, and nobody puts a lantern into a wall. */
  seen: (spot: Spot, high: number) => string | undefined;
  /** What the stories of other packs leave there. They have to look for a place of their own, and the map stays as it is. */
  guests: readonly Obstacle[];
  plots: IslandArt['plots'];
  /** Where something is picked up or caught, by what it is. */
  finds: readonly (readonly [string, Spot])[];
  /** Everywhere one has to get to, and where one lands. */
  goals: readonly (readonly [string, Spot])[];
  from: Spot;
}

const middle = ({ x, z }: IslandMap, i: number, k: number): Spot => [x + i + HALF, z + k + HALF];
/** The middles of all metres on which something can stand. */
export const freeOn = (map: IslandMap): Spot[] =>
  map.rows.flatMap((row, k) => [...row].flatMap((kind, i) => ('.~'.includes(kind) ? [middle(map, i, k)] : [])));

/** Where one looks for something in a metre, from its middle, and how high above the ground. */
const LOOKS = [-0.25, 0, 0.25].flatMap((a) =>
  [-0.25, 0, 0.25].flatMap((b) => [0.15, 0.4, 0.8].map((c) => [a, b, c] as const)),
);
/** Why nothing should stand on a metre, or null. */
function whyNot([x, z]: Spot, { ground, obstacles, seen, plots, finds }: Land): string | null {
  const corners = [-HALF, HALF].flatMap((a) => [-HALF, HALF].map((b): Spot => [x + a, z + b]));
  if (corners.some((corner) => ground.inside(corner) < 0)) return 'beyond the rim';
  const heights = corners.map((corner) => ground.high(corner));
  if (Math.max(...heights) - Math.min(...heights) > STEEP) return 'on a slope';
  const plot = plots.findIndex(([u, v, r]) => Math.hypot(u - x, v - z) < r);
  if (plot >= 0) return `on plot ${plot + 1}`;
  const there = obstacles.find((one) => !isFree([one], [x, z], FULL, ground.high));
  if (there) return `where ${there.called} stands`;
  for (const [a, b, c] of LOOKS) {
    const thing = seen([x + a, z + b], ground.high([x, z]) + c);
    if (thing) return `where "${thing}" is`;
  }
  const found = finds.find(([, spot]) => Math.hypot(spot[0] - x, spot[1] - z) < PICKS);
  return found ? `where "${found[0]}" is found` : null;
}
/** Something on each of these metres, as something one bumps into. */
const filled = (metres: readonly Spot[]): Obstacle[] =>
  metres.map((at) => ({ stand: { at }, solid: { round: [], boxes: [{ x: 0, z: 0, w: HALF, d: HALF }] } }));
const walk = ({ ground }: Land) => ({ inside: ground.inside, away: ground.rim, floor: ground.high });
/** Everything one gets to as long as nothing has been put up, and not any more once there is something on each of these metres. */
function lost(metres: readonly Spot[], land: Land): Land['goals'] {
  const { goals, from } = land;
  const obstacles = [...land.obstacles, ...land.guests];
  const before = reach(walk(land), obstacles, from);
  const after = reach(walk(land), [...obstacles, ...filled(metres)], from);
  return goals.filter(([, at]) => before(at) && !after(at));
}

/** What is wrong with the map, one sentence for each, and at last the rows with which nothing would be. */
export function* checkMetres(map: IslandMap, land: Land): Iterable<string> {
  if (map.lots.length || map.garden || map.rows.some((row) => row.includes('^')))
    yield 'its map has lots, and whoever plays has their house on the home island';
  for (const [who, { x, z }] of Object.entries(map.doors)) {
    const [, door] = land.goals.find(([name]) => name === `door of ${who}`) ?? [];
    if (door && Math.hypot(x + HALF - door[0], z + HALF - door[1]) > DOOR)
      yield `its map has the door of "${who}" at [${x}, ${z}], and it is at [${door.map(Math.floor).join(', ')}]`;
  }
  const why = new Map<string, Spot[]>();
  const metres = freeOn(map);
  for (const metre of metres) {
    const reason = whyNot(metre, land);
    if (reason !== null) why.set(reason, [...(why.get(reason) ?? []), metre]);
  }
  for (const [reason, [[x, z] = [0, 0], ...more]] of why)
    yield `its map has room for something at [${x - HALF}, ${z - HALF}], ${reason}${more.length ? `, and ${more.length + 1} times all in all` : ''}`;
  const far = lost(metres, land);
  if (far.length)
    yield `nobody gets to ${far.map(([name]) => `"${name}"`).join(', ')} any more once there is something on every free metre of its map`;
  if (!land.guests.length && (why.size || far.length))
    yield `with these rows its map would be right:\n${mended(map, land).join('\n')}`;
}

/** The rows of a map with nothing wrong with them: whatever is not free is left out, and as little as possible becomes a way. */
export function mended(map: IslandMap, land: Land): string[] {
  const rows = map.rows.map((row, k) =>
    [...row].map((kind, i) => ('.~'.includes(kind) && whyNot(middle(map, i, k), land) !== null ? '#' : kind)),
  );
  const now = () => ({ ...map, rows: rows.map((row) => row.join('')) });
  for (let [next] = lost(freeOn(now()), land); next; [next] = lost(freeOn(now()), land)) {
    const opened = way(next[1], freeOn(now()), land);
    if (!opened.length) break;
    for (const [x, z] of opened) {
      const row = rows[z - HALF - map.z];
      if (row) row[x - HALF - map.x] = '+';
    }
  }
  return now().rows;
}

/** The metres somebody has to give up so that one gets there, with something on all the others. */
function way(to: Spot, metres: readonly Spot[], land: Land): Spot[] {
  const { ground, obstacles, from } = land;
  const taken = new Map(metres.map((metre) => [metre.join(), metre]));
  /** Whatever stands so near that one would bump into it. */
  const beside = ([x, z]: Spot) =>
    [-1, 0, 1]
      .flatMap((a) => [-1, 0, 1].map((b) => taken.get([Math.floor(x) + a + HALF, Math.floor(z) + b + HALF].join())))
      .filter((one) => one && Math.max(Math.abs(one[0] - x), Math.abs(one[1] - z)) < HALF + GIRTH - 1e-9) as Spot[];
  const spot = (key: string): Spot => key.split(',').map((n) => Number(n) * CELL) as [number, number];
  const near = ([x, z]: Spot) =>
    [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => `${Math.round(x / CELL) + a},${Math.round(z / CELL) + b}`));
  const ends = new Set(near(to));
  const open = (at: Spot) => ground.inside(at) >= ground.rim && isFree(obstacles, at, GIRTH, ground.high);
  /** How hard it is to get to each cell, and from where one comes. The nearest ones are looked at first. */
  const known = new Map(near(from).map((key) => [key, { far: 0, before: '' }]));
  const queue = new Map([[0, [...known.keys()]]]);
  for (let far = 0; queue.size; far += 1) {
    for (const key of queue.get(far) ?? []) {
      if (known.get(key)?.far !== far) continue;
      if (ends.has(key)) {
        const all = new Set<Spot>();
        for (let one = key; one; one = known.get(one)?.before ?? '')
          for (const metre of beside(spot(one))) all.add(metre);
        return [...all];
      }
      const [i = 0, k = 0] = key.split(',').map(Number);
      for (const next of [`${i + 1},${k}`, `${i - 1},${k}`, `${i},${k + 1}`, `${i},${k - 1}`]) {
        const at = spot(next);
        const more = far + 1 + DEAR * beside(at).length;
        if (more >= (known.get(next)?.far ?? Number.POSITIVE_INFINITY) || !open(at)) continue;
        known.set(next, { far: more, before: key });
        queue.set(more, [...(queue.get(more) ?? []), next]);
      }
    }
    queue.delete(far);
  }
  return [];
}
