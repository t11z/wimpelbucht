/*
 * Furniture: how many tiles a thing takes and where it may stand. A thing covers whole tiles, looks
 * to the front and turns in quarters. The order of the list is part of saved houses: only ever append.
 */
import type { TONES } from './looks.ts';
import { around, CORNERS, keyOf, OPEN, type Plan, type Room, SHUT, type Thing, TILES, WAY } from './plan.ts';
import { stairCorner, stairUp } from './shape.ts';

export interface Furniture {
  /** Width and depth in tiles as the thing looks to the front. */
  w: number;
  d: number;
  tone: (typeof TONES)[number];
  /** Lies on the floor, so that other things may stand on it. */
  flat?: boolean;
  /** In so many places something can be kept in it. A place takes one kind of goods, as many of them as one likes. */
  places?: number;
  /** What lies there is for everybody to see, one piece in each place. */
  single?: boolean;
}

export const FURNITURE = {
  bed: { w: 2, d: 4, tone: 'petrol' },
  table: { w: 2, d: 2, tone: 'berry', places: 1, single: true },
  chair: { w: 1, d: 1, tone: 'sun' },
  sofa: { w: 3, d: 2, tone: 'berry' },
  stove: { w: 2, d: 1, tone: 'petrol' },
  shelf: { w: 2, d: 1, tone: 'wood', places: 4, single: true },
  wardrobe: { w: 2, d: 1, tone: 'lavender', places: 8 },
  chest: { w: 2, d: 1, tone: 'wood', places: 8 },
  tub: { w: 3, d: 2, tone: 'cream' },
  piano: { w: 3, d: 1, tone: 'ink' },
  lamp: { w: 1, d: 1, tone: 'sun' },
  plant: { w: 1, d: 1, tone: 'berry' },
  globe: { w: 1, d: 1, tone: 'wood' },
  clock: { w: 1, d: 1, tone: 'wood' },
  rug: { w: 4, d: 3, tone: 'lavender', flat: true },
} as const satisfies Record<string, Furniture>;
export type FurnitureId = keyof typeof FURNITURE;
export const FURNITURE_IDS = Object.keys(FURNITURE) as FurnitureId[];

export const furnitureOf = (what: string): Furniture => {
  const found = (FURNITURE as Record<string, Furniture>)[what];
  if (!found) throw new Error(`No furniture "${what}".`);
  return found;
};
const isFlat = (what: string) => Boolean(furnitureOf(what).flat);

type Tile = readonly [x: number, z: number];
const at = ([x, z]: Tile) => z * TILES + x;
const onFloor = ([x, z]: Tile) => x >= 0 && z >= 0 && x < TILES && z < TILES;

/** Width and depth in tiles as the thing stands. */
export function sizeOf({ what, turn }: Pick<Thing, 'what' | 'turn'>): [number, number] {
  const { w, d } = furnitureOf(what);
  return turn % 2 ? [d, w] : [w, d];
}

function tilesOf(thing: Thing): Tile[] {
  const [w, d] = sizeOf(thing);
  const out: Tile[] = [];
  for (let b = 0; b < d; b += 1) for (let a = 0; a < w; a += 1) out.push([thing.x + a, thing.z + b]);
  return out;
}
const sameRoom = (a: Thing, b: Thing) => a.i === b.i && a.k === b.k && a.j === b.j;

/** The tiles a staircase takes: three by three in its corner. The last one lies towards the middle of the room. */
function stairTiles(plan: Plan, i: number, k: number, j: number): Tile[] {
  const fromBelow = j > 0 && !plan.floorless(i, k, j) && plan.of(keyOf('y', i, k, j - 1)) === WAY;
  // A staircase may also begin here and pass through the hall above.
  let through = stairUp(plan, i, k, j) || fromBelow;
  for (let up = j + 1; !through && plan.floorless(i, k, up); up += 1) through = stairUp(plan, i, k, up);
  if (!through) return [];
  const [cx, cz] = CORNERS[stairCorner(plan, i, k)] ?? CORNERS[0];
  const out: Tile[] = [];
  for (let b = 0; b < 3; b += 1) for (let a = 0; a < 3; a += 1) out.push([cx ? 5 - a : a, cz ? 5 - b : b]);
  return out;
}

/** Why a thing cannot stand where it is, or null if it can. "way" means that it would block a door. */
export type Trouble = 'outside' | 'taken' | 'stair' | 'way';
export function trouble(plan: Plan, thing: Thing, others: readonly Thing[] = plan.things): Trouble | null {
  const { i, k, j } = thing;
  if (!plan.isRoom(i, k, j) || plan.floorless(i, k, j)) return 'outside';
  const tiles = tilesOf(thing);
  if (!tiles.every(onFloor)) return 'outside';
  const flat = isFlat(thing.what);
  const solid = new Set<number>();
  for (const other of others) {
    if (other === thing || !sameRoom(other, thing) || isFlat(other.what) !== flat) continue;
    for (const tile of tilesOf(other)) solid.add(at(tile));
  }
  if (tiles.some((tile) => solid.has(at(tile)))) return 'taken';
  const stairs = stairTiles(plan, i, k, j);
  const steps = new Set(stairs.map(at));
  if (tiles.some((tile) => steps.has(at(tile)))) return 'stair';
  if (flat) return null;
  for (const tile of [...stairs, ...tiles]) solid.add(at(tile));
  return isPassable(gatesOf(plan, [i, k, j], stairs), solid) ? null : 'way';
}

/** The tiles in front of every door of a room and of its staircase. */
function gatesOf(plan: Plan, [i, k, j]: Room, stairs: Tile[]): Tile[][] {
  const gates: Tile[][] = [];
  around(i, k, j).forEach(([key, to], side) => {
    const state = plan.of(key);
    if (state === SHUT || (plan.isRoom(...to) && plan.floorless(...to))) return;
    const line = state === OPEN ? [0, 1, 2, 3, 4, 5] : [2, 3];
    gates.push(line.map((t): Tile => (side === 0 ? [t, 5] : side === 1 ? [0, t] : side === 2 ? [5, t] : [t, 0])));
  });
  const inner = stairs.at(-1);
  if (inner) {
    const [x, z] = inner;
    const [dx, dz] = [x > 2 ? -1 : 1, z > 2 ? -1 : 1];
    // biome-ignore format: one gate
    gates.push([[x, z + dz], [x + dx, z], [x - dx, z + dz], [x + dx, z - dz]]);
  }
  return gates;
}

/** Does a free way lead from every gate to every other one? */
function isPassable(gates: Tile[][], solid: ReadonlySet<number>): boolean {
  const free = gates.map((gate) => gate.filter((tile) => onFloor(tile) && !solid.has(at(tile))));
  if (free.some((gate) => !gate.length)) return false;
  const queue = (free[0] ?? []).slice(0, 1);
  const seen = new Set(queue.map(at));
  for (let tile = queue.pop(); tile; tile = queue.pop()) {
    const [a, b] = tile;
    // biome-ignore format: the four neighbours
    const next: Tile[] = [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]];
    for (const step of next) {
      if (!onFloor(step) || solid.has(at(step)) || seen.has(at(step))) continue;
      seen.add(at(step));
      queue.push(step);
    }
  }
  return free.every((gate) => gate.some((tile) => seen.has(at(tile))));
}

/** The nearest place in a room where a thing can stand, with its back to a wall if there is a choice. */
export function findPlace(
  plan: Plan,
  what: string,
  [i, k, j]: Room,
  { near = [3, 3], tone, turn }: { near?: Tile; tone?: string | undefined; turn?: number | undefined } = {},
): Thing | null {
  let best: { cost: number; thing: Thing } | null = null;
  // Rugs, tables and chairs do not lean on anything.
  const loose = isFlat(what) || what === 'table' || what === 'chair';
  for (const t of turn === undefined ? [0, 1, 2, 3] : [turn])
    for (let z = 0; z < TILES; z += 1)
      for (let x = 0; x < TILES; x += 1) {
        const thing: Thing = { what, i, k, j, x, z, turn: t, tone };
        const [w, d] = sizeOf(thing);
        if (x + w > TILES || z + d > TILES) continue;
        const touches = [z === 0, x === 0, z + d === TILES, x + w === TILES][t];
        const [south, west, east, north] = around(i, k, j).map(([key]) => plan.of(key));
        const leans = touches && [north, west, south, east][t] === SHUT;
        const cost = Math.hypot(x + w / 2 - near[0], z + d / 2 - near[1]) + (loose ? t * 0.1 : leans ? 0 : 9);
        if ((!best || cost < best.cost) && !trouble(plan, thing)) best = { cost, thing };
      }
  return best?.thing ?? null;
}

/** After a change of the walls: what is in the way moves aside in its room. Returns what found no place. */
export function tidy(plan: Plan): Thing[] {
  const all = plan.things;
  const lost: Thing[] = [];
  plan.things = [];
  for (const thing of all) {
    if (!trouble(plan, thing)) {
      plan.things.push(thing);
      continue;
    }
    const [w, d] = sizeOf(thing);
    const wish = { near: [thing.x + w / 2, thing.z + d / 2] as const, tone: thing.tone };
    const room: Room = [thing.i, thing.k, thing.j];
    const moved =
      findPlace(plan, thing.what, room, { ...wish, turn: thing.turn }) ?? findPlace(plan, thing.what, room, wish);
    if (moved) plan.things.push(moved);
    else lost.push(thing);
  }
  return lost;
}

/** What a room is for follows from what stands in it. */
// biome-ignore format: one list
export type Purpose =
  | 'studio' | 'kitchen' | 'bath' | 'dormitory' | 'bedroom' | 'music' | 'library' | 'living'
  | 'garden' | 'treasury' | 'dining' | 'reading' | 'closet';
export function purposeOf(plan: Plan, i: number, k: number, j: number): Purpose | null {
  const has = (what: FurnitureId) =>
    plan.things.filter((t) => t.what === what && t.i === i && t.k === k && t.j === j).length;
  if (has('stove')) return has('bed') ? 'studio' : 'kitchen';
  if (has('tub')) return 'bath';
  if (has('bed')) return has('bed') > 1 ? 'dormitory' : 'bedroom';
  if (has('piano')) return 'music';
  if (has('shelf') > 1) return 'library';
  if (has('sofa')) return 'living';
  if (has('plant') > 2) return 'garden';
  if (has('chest') > 1) return 'treasury';
  if (has('table')) return 'dining';
  if (has('shelf')) return 'reading';
  if (has('wardrobe') || has('chest')) return 'closet';
  return null;
}
