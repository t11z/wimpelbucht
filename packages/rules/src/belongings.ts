/*
 * What one does with the furniture in the own house. Chests, wardrobes, shelves and tables keep goods for their owner:
 * nobody else takes them out, and nothing is built, cooked or traded from there. Lamps can be switched off, and a plant
 * blooms after it has been watered. All of that belongs to the piece of furniture. When the house changes it moves along.
 */
import type { ActionOf } from './actions.ts';
import { type Plan, type Thing, TILES } from './house/plan.ts';
import { furnitureOf } from './house/things.ts';
import { isEmpty, plus, type Stock } from './stock.ts';
import { atHome, bring, demand, houseOf, pay, type Turn } from './turn.ts';
import type { Shelved, Used } from './world.ts';

/** Where a piece of furniture stands: its room and its first tile. No two pieces that take goods share one. */
export const addressOf = ({ i, k, j, x, z }: Pick<Thing, 'i' | 'k' | 'j' | 'x' | 'z'>): string =>
  `${i}${k}${j}${x}${z}`;

/** What lies in all places of a piece of furniture together. */
export const contentsOf = ({ holds = {} }: Used): Stock =>
  Object.values(holds).reduce<Stock>((all, { good, count }) => plus(all, { [good]: count }), {});

function pieceAt(turn: Turn, at: string): Thing {
  atHome(turn);
  const { things } = houseOf(turn.player.house);
  const piece = things.find((thing) => !furnitureOf(thing.what).flat && addressOf(thing) === at);
  demand(piece, 'unknown');
  return piece;
}

/** How many of a good a piece of furniture still takes. holds: what lies in it. */
export function roomIn(what: string, holds: Record<number, Shelved>, good: string): number {
  const { places = 0, single = false } = furnitureOf(what);
  const taken = Object.values(holds);
  const free = places - taken.length;
  if (single) return free;
  return free || taken.some((one) => one.good === good) ? Number.POSITIVE_INFINITY : 0;
}

/** Puts something in. It goes to where such things lie already, else into the first free place. */
export function stash(turn: Turn, { at, good, count }: ActionOf<'stash'>): void {
  const { what } = pieceAt(turn, at);
  const { places = 0, single = false } = furnitureOf(what);
  demand(places, 'unknown');
  const used = turn.player.used[at] ?? {};
  const holds = { ...used.holds };
  demand(count <= roomIn(what, holds, good), 'no-room');
  pay(turn, { [good]: count });
  const add = (more: number) => {
    const all = Array.from({ length: places }, (_, n) => n);
    const same = single ? undefined : all.find((n) => holds[n]?.good === good);
    const n = same ?? all.find((one) => !holds[one]);
    if (n !== undefined) holds[n] = { good, count: (holds[n]?.count ?? 0) + more };
  };
  if (single) for (let n = 0; n < count; n += 1) add(1);
  else add(count);
  turn.player.used[at] = { ...used, holds };
}

/** Takes something out again. It goes into the store. */
export function fetch(turn: Turn, { at, place, count }: ActionOf<'fetch'>): void {
  pieceAt(turn, at);
  const used = turn.player.used[at];
  const there = used?.holds?.[place];
  demand(used && there, 'empty');
  demand(count <= there.count, 'missing');
  const holds = { ...used.holds, [place]: { ...there, count: there.count - count } };
  if (count === there.count) delete holds[place];
  leave(turn, at, { ...used, holds });
  bring(turn, { [there.good]: count });
}

/** Switches a lamp off, or on again. */
export function flip(turn: Turn, { at }: ActionOf<'flip'>): void {
  demand(pieceAt(turn, at).what === 'lamp', 'unknown');
  const { off, ...used } = turn.player.used[at] ?? {};
  leave(turn, at, off ? used : { ...used, off: true });
}

/** Waters a plant. Nothing withers if nobody does, but it blooms only for those who do. */
export function tend(turn: Turn, { at }: ActionOf<'tend'>): void {
  demand(pieceAt(turn, at).what === 'plant', 'unknown');
  const used = turn.player.used[at] ?? {};
  demand(used.watered !== turn.world.day, 'wet');
  turn.player.used[at] = { ...used, watered: turn.world.day };
}

/** What is as it was in the beginning need not be remembered. */
function leave({ player }: Turn, at: string, used: Used): void {
  const { holds = {}, ...rest } = used;
  const next: Used = Object.keys(holds).length ? { ...rest, holds } : rest;
  if (Object.keys(next).length) player.used[at] = next;
  else delete player.used[at];
}

/* ------------------------------------------------------------------ when the house changes */

/** How far apart two places are, in tiles. Another storey is far away, and another colour even further. */
function apart(a: Thing, b: Thing): number {
  const across = Math.abs((a.i - b.i) * TILES + a.x - b.x) + Math.abs((a.k - b.k) * TILES + a.z - b.z);
  return across + Math.abs(a.j - b.j) * 100 + (toneOf(a) === toneOf(b) ? 0 : 1000);
}
const toneOf = ({ what, tone }: Thing) => tone ?? furnitureOf(what).tone;

/**
 * What belongs to the furniture once the house has changed. A house is only a text, so nobody says which piece went
 * where. Whatever still stands in its place keeps what it had. Every other piece takes along what belongs to it to the
 * nearest one of its kind that was not there before. What a piece held that is gone is left over.
 */
export function movedAlong(
  before: Plan,
  after: Plan,
  used: Record<string, Used>,
): { used: Record<string, Used>; left: Stock } {
  const next: Record<string, Used> = {};
  const left: Stock = {};
  const old = before.things.filter(({ what }) => !furnitureOf(what).flat);
  const now = after.things.filter(({ what }) => !furnitureOf(what).flat);
  const still = (one: Thing, there: readonly Thing[]) =>
    there.some((other) => other.what === one.what && addressOf(other) === addressOf(one));
  const gone = old.filter((one) => !still(one, now));
  const fresh = now.filter((one) => !still(one, old));
  const ways = gone.flatMap((from) => fresh.filter(({ what }) => what === from.what).map((to) => ({ from, to })));
  ways.sort((a, b) => apart(a.from, a.to) - apart(b.from, b.to));
  const goes = new Map<Thing, Thing>();
  const taken = new Set<Thing>();
  for (const { from, to } of ways) {
    if (goes.has(from) || taken.has(to)) continue;
    goes.set(from, to);
    taken.add(to);
  }
  for (const one of old) {
    const own = used[addressOf(one)];
    if (!own) continue;
    const to = gone.includes(one) ? goes.get(one) : one;
    if (to) next[addressOf(to)] = own;
    else plus(left, contentsOf(own));
  }
  return { used: next, left };
}

/** After the house has changed: everything finds its place, and what has none any more goes back into the store. */
export function moveAlong(turn: Turn, before: Plan, after: Plan): void {
  const { used, left } = movedAlong(before, after, turn.player.used);
  turn.player.used = used;
  if (!isEmpty(left)) bring(turn, left);
}
