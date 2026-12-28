/*
 * What can be said about a house by counting. Residents and quests ask for houses in these terms, so
 * a wish is data and a new resident needs no new code.
 */
import { windowsAbove, windowsOf } from './defaults.ts';
import type { WindowForm } from './looks.ts';
import {
  BORDERS,
  type Context,
  keyOf,
  LEVELS,
  N,
  OPEN,
  type Plan,
  parse,
  roomKey,
  SHUT,
  type Taste,
  WAY,
} from './plan.ts';
import { needsStair, roofsOf } from './shape.ts';
import { FURNITURE_IDS, type FurnitureId } from './things.ts';

// biome-ignore format: one list
export const COUNTS = [
  'rooms', 'storeys', 'doors', 'porches', 'balconies', 'loggias', 'windows', 'portholes', 'bays', 'stairs', 'halls',
  'terraces', 'yards', 'openings', 'domes', 'caps', 'glassRoofs', 'even', 'track',
] as const;
/** "even" is 1 if the left half mirrors the right one, "track" is 1 if three rooms in a row have no wall between them. */
export type Count = (typeof COUNTS)[number] | FurnitureId;
export const COUNTABLE: readonly Count[] = [...COUNTS, ...FURNITURE_IDS];
export type Facts = Record<Count, number>;

/** Panes behind one pattern of windows. */
const PANES: Record<WindowForm, number> = { none: 0, one: 1, two: 2, wide: 1, round: 1, bay: 1 };
const OUTSIDE: ReadonlySet<Context> = new Set<Context>(['ground', 'air', 'terrace', 'roof']);

export function facts(plan: Plan): Facts {
  const out = Object.fromEntries(COUNTABLE.map((id) => [id, 0])) as Facts;
  out.rooms = plan.rooms().length;
  out.storeys = Math.max(...plan.high);
  for (const key of BORDERS) {
    const context = plan.context(key);
    if (!context) continue;
    const state = plan.of(key);
    if (context === 'above') {
      if (state === WAY) out.stairs += 1;
      if (state === OPEN) out.halls += 1;
    } else if (context === 'sky') {
      if (state === WAY) out.terraces += 1;
      if (state === OPEN) out.yards += 1;
    } else if (OUTSIDE.has(context)) {
      if (state === SHUT) {
        const pattern = windowsAbove(plan, key);
        out.windows += PANES[pattern];
        if (pattern === 'round') out.portholes += 1;
        if (pattern === 'bay') out.bays += 1;
      } else if (state === OPEN) out.openings += 1;
      if (context === 'ground' && state === WAY) out.doors += 1;
      if (context === 'ground' && state === OPEN) out.porches += 1;
      if (context === 'air' && state === WAY) out.balconies += 1;
      if (context === 'air' && state === OPEN) out.loggias += 1;
    }
  }
  for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) if (needsStair(plan, i, k)) out.stairs += 1;
  for (const { form } of roofsOf(plan)) {
    if (form === 'dome') out.domes += 1;
    if (form === 'cap') out.caps += 1;
    if (form === 'glass') out.glassRoofs += 1;
  }
  for (const { what } of plan.things) out[what as FurnitureId] += 1;
  out.even = isEven(plan) ? 1 : 0;
  out.track = hasTrack(plan) ? 1 : 0;
  return out;
}

/** Is the left half the mirror image of the right one? */
function isEven(plan: Plan): boolean {
  const flip = (key: string) => {
    const { axis, i, k, j } = parse(key);
    return keyOf(axis, axis === 'x' ? N - i : N - 1 - i, k, j);
  };
  for (let k = 0; k < N; k += 1) if (plan.storeys(0, k) !== plan.storeys(N - 1, k)) return false;
  return BORDERS.every((key) => {
    const context = plan.context(key);
    if (!context) return true;
    if (plan.of(key) !== plan.of(flip(key))) return false;
    return !OUTSIDE.has(context) || plan.of(key) !== SHUT || windowsOf(plan, key) === windowsOf(plan, flip(key));
  });
}

/** Three rooms in a row with no wall between them. */
function hasTrack(plan: Plan): boolean {
  const gone = (key: string) => plan.context(key) === 'room' && plan.of(key) === OPEN;
  for (let j = 0; j < LEVELS; j += 1)
    for (let n = 0; n < N; n += 1) {
      if (gone(keyOf('x', 1, n, j)) && gone(keyOf('x', 2, n, j))) return true;
      if (gone(keyOf('z', n, 1, j)) && gone(keyOf('z', n, 2, j))) return true;
    }
  return false;
}

/* ------------------------------------------------------------------ wishes */

/** What somebody asks of a house. All parts of a wish have to hold. */
export type HouseWish =
  /** The sum of these counts lies between least and most. */
  | { count: string[]; least?: number | undefined; most?: number | undefined }
  /** All of these stand in one room. */
  | { together: string[] }
  /** Every room wears this. */
  | { wears: string; value: Taste };

export function fulfils(plan: Plan, wish: readonly HouseWish[], known: Facts = facts(plan)): boolean {
  return wish.every((part) => {
    if ('count' in part) {
      const sum = part.count.reduce((n, id) => n + known[id as Count], 0);
      return sum >= (part.least ?? 0) && sum <= (part.most ?? Number.POSITIVE_INFINITY);
    }
    if ('together' in part)
      return plan.things.some((t) =>
        part.together.every((what) =>
          plan.things.some((o) => o.what === what && o.i === t.i && o.k === t.k && o.j === t.j),
        ),
      );
    return plan.rooms().every((room) => plan.wish(part.wears, roomKey(...room)) === part.value);
  });
}
