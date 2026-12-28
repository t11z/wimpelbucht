/*
 * What follows from a plan without a picture: how the roofs run, where stairs stand, how much of a
 * wall a roof covers. Still no graphics here, so a test can check it for every house there can be.
 */
import type { RoofForm } from './looks.ts';
import { around, field, keyOf, LEVELS, N, OPEN, type Plan, roomKey, SHUT, WAY } from './plan.ts';

/** Metres: width of a room, height of a storey, thickness of a wall. */
export const R = 3.6;
export const H = 2.7;
export const T = 0.24;
/** Metres a roof rises over a quarter of a room. */
export const RISE = 0.75;
/** How high a roof may lean against a higher neighbour, in quarters. */
const LEAN = 2;

/** The middle of a field in the coordinates of the house. */
export const spot = (i: number, k: number): [number, number] => [(i - 1) * R, (k - 1) * R];
/** North, east, south, west as steps on the lot. */
export const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/** "wall" leans on something higher, "flush" lies next to a roof or terrace of the same height, "slope" is an eaves. */
export type Edge = 'in' | 'wall' | 'flush' | 'slope' | 'gable';

export interface Roof {
  /** "glass" is what a shaft between higher walls gets, whatever hat was chosen. */
  form: RoofForm | 'glass';
  /** The fields it covers. */
  cells: [number, number][];
  /** Storeys below it. */
  h: number;
  key: string;
  isIn(i: number, k: number): boolean;
  /** What lies beside a field, before the form of the roof has its say. */
  free(i: number, k: number, side: number): Edge | undefined;
  /** What a side of a field is. */
  edge(i: number, k: number, side: number): Edge | undefined;
  /** 0 if the ridge runs from north to south, 1 if from west to east, for saddle roofs over a rectangle. */
  along?: number;
  /** The side a shed roof falls to. */
  low?: number;
  /** Metres over a quarter of a room, and at the highest point. */
  pitch: number;
  top: number;
  /** Quarters up to a point of the net of quarters (0 to 12), and the same in metres. */
  steps(x: number, z: number): number;
  rise(x: number, z: number): number;
}

const topOf = (plan: Plan, i: number, k: number) => plan.of(keyOf('y', i, k, plan.storeys(i, k) - 1));
const formOf = (plan: Plan, i: number, k: number, h: number) =>
  (plan.wish('roof', roomKey(i, k, h - 1)) ?? 'saddle') as RoofForm;

/** These forms join over neighbouring rooms of the same height. The others sit on one room each. */
const JOINED: ReadonlySet<string> = new Set(['saddle', 'hip', 'shed']);

/** All closed roofs of a house. */
export function roofsOf(plan: Plan): Roof[] {
  const out: Roof[] = [];
  const seen = new Set<number>();
  for (let k = 0; k < N; k += 1)
    for (let i = 0; i < N; i += 1) {
      const h = plan.storeys(i, k);
      if (!h || seen.has(field(i, k)) || topOf(plan, i, k) !== SHUT) continue;
      const form = formOf(plan, i, k, h);
      const cells: [number, number][] = [[i, k]];
      seen.add(field(i, k));
      if (JOINED.has(form))
        for (const [ci, ck] of cells)
          for (const [di, dk] of SIDES) {
            const [a, b] = [ci + di, ck + dk];
            if (plan.storeys(a, b) !== h || seen.has(field(a, b)) || topOf(plan, a, b) !== SHUT) continue;
            if (formOf(plan, a, b, h) !== form) continue;
            seen.add(field(a, b));
            cells.push([a, b]);
          }
      out.push(roofOver(plan, cells, h, form));
    }
  return out;
}

const at = (i: number, k: number, side: number) => field(i, k) * 4 + side;
const point = (x: number, z: number) => z * 32 + x;
/** A point on one side of a field, t quarters along it, in the net of quarters. */
const onSide = (i: number, k: number, side: number, t: number): [number, number] => {
  const [di, dk] = SIDES[side] ?? SIDES[0];
  return [i * 4 + (di ? (di > 0 ? 4 : 0) : t), k * 4 + (dk ? (dk > 0 ? 4 : 0) : t)];
};
const falls = (kind: Edge | undefined) => kind === 'slope' || kind === 'flush';

function roofOver(plan: Plan, cells: [number, number][], h: number, chosen: RoofForm): Roof {
  const has = new Set(cells.map(([i, k]) => field(i, k)));
  const isIn = (i: number, k: number) => i >= 0 && k >= 0 && i < N && k < N && has.has(field(i, k));
  const kinds = new Map<number, Edge>();
  const walls = [0, 0];
  let open = 0;
  for (const [i, k] of cells)
    SIDES.forEach(([di, dk], side) => {
      const [a, b] = [i + di, k + dk];
      const other = plan.storeys(a, b);
      let kind: Edge = 'slope';
      if (isIn(a, b)) kind = 'in';
      else if (other > h) kind = 'wall';
      else if (other === h && topOf(plan, a, b) !== OPEN) kind = 'flush';
      if (kind === 'wall') walls[side % 2] = (walls[side % 2] ?? 0) + 1;
      if (falls(kind)) open += 1;
      kinds.set(at(i, k, side), kind);
    });
  const free = new Map(kinds);

  const is = cells.map(([i]) => i);
  const ks = cells.map(([, k]) => k);
  const [w, d] = [Math.max(...is) - Math.min(...is) + 1, Math.max(...ks) - Math.min(...ks) + 1];
  const [first] = cells;
  const turned = Boolean(first && plan.wish('ridge', roomKey(first[0], first[1], h - 1)));
  let form: Roof['form'] = chosen;
  let along: number | undefined;
  let low: number | undefined;
  if (!open) {
    form = 'glass';
    for (const [key, kind] of kinds) if (kind === 'wall') kinds.set(key, 'slope');
  } else if (chosen === 'saddle' && w * d === cells.length) {
    // Over a rectangle the ridge runs along the longer side, or into the higher neighbour.
    let ridge = w > d ? 1 : 0;
    if (walls[0] && !walls[1]) ridge = 0;
    if (walls[1] && !walls[0]) ridge = 1;
    if (!(walls[0] && walls[1])) {
      if (turned) ridge = 1 - ridge;
      for (const [key, kind] of kinds) if ((key % 4) % 2 === ridge && falls(kind)) kinds.set(key, 'gable');
      along = ridge;
    }
  } else if (chosen === 'saddle') {
    // Elsewhere every wing ends in a gable and the corners join in valleys.
    for (const [i, k] of cells) {
      const inner = SIDES.map((_, side) => ['in', 'wall'].includes(kinds.get(at(i, k, side)) ?? ''));
      if (inner.filter(Boolean).length === 1) kinds.set(at(i, k, (inner.indexOf(true) + 2) % 4), 'gable');
    }
  } else if (chosen === 'shed') {
    // A single slope: up towards the higher neighbour, else up towards the back.
    low = 2;
    const higher = SIDES.map((_, side) => cells.filter(([i, k]) => kinds.get(at(i, k, side)) === 'wall').length);
    const most = Math.max(...higher);
    if (most) low = (higher.indexOf(most) + 2) % 4;
    if (turned) low = (low + 1) % 4;
    for (const [key, kind] of kinds) if (key % 4 !== low && falls(kind)) kinds.set(key, 'gable');
  }
  if (![...kinds.values()].some(falls)) for (const [key, kind] of kinds) if (kind === 'wall') kinds.set(key, 'slope');

  const heights =
    form === 'shed' && low !== undefined
      ? slopeFrom(cells, low)
      : climb(cells, (i, k, s) => falls(kinds.get(at(i, k, s))));

  // A roof leans at most a certain way up a higher wall. If it would reach higher, all of it gets flatter.
  const most = Math.max(0, ...heights.values());
  let against = 0;
  for (const [i, k] of cells)
    for (let side = 0; side < 4; side += 1) {
      if (free.get(at(i, k, side)) !== 'wall') continue;
      for (let t = 0; t <= 4; t += 1) against = Math.max(against, heights.get(point(...onSide(i, k, side, t))) ?? 0);
    }
  const scale = form === 'shed' ? LEAN / most : against > LEAN ? LEAN / against : 1;
  const pitch = RISE * scale;
  const steps = (x: number, z: number) => heights.get(point(x, z)) ?? 0;
  return {
    form,
    cells,
    h,
    key: cells.map(([i, k]) => `${i}${k}`).join(''),
    isIn,
    free: (i, k, side) => free.get(at(i, k, side)),
    edge: (i, k, side) => kinds.get(at(i, k, side)),
    ...(along === undefined ? {} : { along }),
    ...(low === undefined ? {} : { low }),
    pitch,
    top: most * pitch,
    steps,
    rise: (x, z) => steps(x, z) * pitch,
  };
}

/** Heights of a single slope that falls to one side. */
function slopeFrom(cells: [number, number][], low: number): Map<number, number> {
  const [di, dk] = SIDES[low] ?? SIDES[2];
  const far = Math.max(...cells.map(([i, k]) => di * i + dk * k)) * 4 + (di + dk > 0 ? 4 : 0);
  const heights = new Map<number, number>();
  for (const [i, k] of cells)
    for (let z = 0; z <= 4; z += 1)
      for (let x = 0; x <= 4; x += 1) {
        const [px, pz] = [i * 4 + x, k * 4 + z];
        heights.set(point(px, pz), far - (di * px + dk * pz));
      }
  return heights;
}

/** Heights as the number of quarter rooms to the nearest eaves, walking straight or diagonally. */
function climb(cells: [number, number][], isLow: (i: number, k: number, side: number) => boolean): Map<number, number> {
  const heights = new Map<number, number>();
  let front: [number, number][] = [];
  const reach = (x: number, z: number, far: number, into: [number, number][]) => {
    if (heights.has(point(x, z))) return;
    heights.set(point(x, z), far);
    into.push([x, z]);
  };
  for (const [i, k] of cells)
    for (let side = 0; side < 4; side += 1)
      if (isLow(i, k, side)) for (let t = 0; t <= 4; t += 1) reach(...onSide(i, k, side, t), 0, front);
  for (let far = 1; front.length; far += 1) {
    const next: [number, number][] = [];
    for (const [x, z] of front)
      for (const [i, k] of cells) {
        const within = (px: number, pz: number) => px >= i * 4 && px <= i * 4 + 4 && pz >= k * 4 && pz <= k * 4 + 4;
        if (!within(x, z)) continue;
        for (let b = -1; b <= 1; b += 1)
          for (let a = -1; a <= 1; a += 1) if (within(x + a, z + b)) reach(x + a, z + b, far, next);
      }
    front = next;
  }
  return heights;
}

/** Metres of an upper wall that the roof beside it covers. */
export function coverOf(roofs: readonly Roof[], i: number, k: number, side: number): number {
  const [di, dk] = SIDES[side] ?? SIDES[0];
  const [a, b] = [i + di, k + dk];
  const roof = roofs.find((r) => r.isIn(a, b));
  if (!roof) return 0;
  let high = 0;
  for (let t = 0; t <= 4; t += 1) high = Math.max(high, roof.rise(...onSide(a, b, (side + 2) % 4, t)));
  return high;
}

/** Does this terrace need its own staircase, because no room beside it opens onto it? */
export function needsStair(plan: Plan, i: number, k: number): boolean {
  const h = plan.storeys(i, k);
  if (!h || topOf(plan, i, k) !== WAY) return false;
  // Terraces that touch each other share their way up.
  const seen = new Set([field(i, k)]);
  const group: [number, number][] = [[i, k]];
  for (const [gi, gk] of group)
    for (const [key, [a, b]] of around(gi, gk, h)) {
      if (plan.isRoom(a, b, h) && plan.of(key) !== SHUT) return false;
      if (plan.storeys(a, b) !== h || topOf(plan, a, b) !== WAY || seen.has(field(a, b))) continue;
      seen.add(field(a, b));
      group.push([a, b]);
    }
  // One of them carries it: the first in reading order.
  return Math.min(...group.map(([a, b]) => field(a, b))) === field(i, k);
}

/** Is there a spiral staircase from this room to what lies above it? */
export function stairUp(plan: Plan, i: number, k: number, j: number): boolean {
  if (!plan.isRoom(i, k, j) || plan.of(keyOf('y', i, k, j)) !== WAY) return false;
  return plan.isRoom(i, k, j + 1) || needsStair(plan, i, k);
}

/** The corner the staircases of a field stand in, the same on all floors, away from open walls. */
export function stairCorner(plan: Plan, i: number, k: number): number {
  const picked = plan.wish('corner', `f${i}${k}`);
  if (typeof picked === 'number') return picked;
  const cost = [0, 0, 0, 0];
  for (let j = 0; j < LEVELS && plan.isRoom(i, k, j); j += 1) {
    const [south, west, east, north] = around(i, k, j).map(([key]) => plan.of(key));
    const weight = (state: number | undefined) => (state === OPEN ? 3 : state === WAY ? 0.5 : 0);
    const sides = [
      weight(north) + weight(west),
      weight(north) + weight(east),
      weight(south) + weight(east),
      weight(south) + weight(west),
    ];
    sides.forEach((more, corner) => {
      cost[corner] = (cost[corner] ?? 0) + more + (corner > 1 ? 0.2 : 0);
    });
  }
  return cost.indexOf(Math.min(...cost));
}
