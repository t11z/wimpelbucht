/*
 * The way from the house that stands to the one on the drawing table, one small house at a time. Bodo
 * builds along it as far as the store allows, and every step of it is a house one can live in.
 */
import { BORDERS, field, N, type Plan, roomKey, type Thing } from './plan.ts';
import { pack } from './share.ts';
import { tidy, trouble } from './things.ts';

/** The next house on the way, or null if there is nothing left to do. */
export function towards(from: Plan, to: Plan): Plan | null {
  const grown = nextRoom(from, to);
  if (grown) return approach(grown, to);
  const shell = to.copy();
  shell.things = from.things;
  tidy(shell);
  if (!isSame(shell, from)) return shell;
  // The house stands. Now the furniture moves in, piece by piece, and what the plan does not know moves out.
  const strange = from.things.filter((thing) => !to.things.some((other) => isSameThing(thing, other)));
  if (strange.length) {
    shell.things = from.things.filter((thing) => !strange.includes(thing));
    return shell;
  }
  const missing = to.things.find((thing) => !from.things.some((other) => isSameThing(thing, other)));
  if (!missing) return null;
  shell.things = [...from.things, { ...missing }];
  return trouble(shell, missing, from.things) ? to.copy() : shell;
}

/**
 * What can be had of a drawing today, or null if nothing can. `can` says whether a house can be paid. Rooms
 * come first, then the walls and how they look, then the furniture. Whatever is too dear stays on paper.
 */
export function partOf(from: Plan, to: Plan, can: (house: Plan) => boolean): Plan | null {
  let house = from;
  const take = (next: Plan | null): boolean => {
    if (!next) return false;
    tidy(next);
    if (!can(next)) return false;
    house = next;
    return true;
  };
  for (let next = nextRoom(house, to); next; next = nextRoom(house, to))
    // As it is drawn, and if the paint does not reach that far, at least this room or its bare walls.
    if (!take(approach(next, to)) && !take(dressed(next, house, to)) && !take(next)) break;
  for (const key of BORDERS)
    if (house.context(key) !== null && house.context(key) === to.context(key) && house.of(key) !== to.of(key))
      take(house.with(key, to.of(key)));
  for (const [key, value] of to.taste)
    if (house.taste.get(key) !== value) {
      const [what = '', place = null] = key.split('@');
      take(house.copy().want(what, value, place));
    }
  for (const thing of to.things) {
    if (house.things.some((other) => isSameThing(thing, other))) continue;
    const next = house.copy();
    // What only moves to another place is not made anew.
    const old = next.things.findIndex(
      (t) => t.what === thing.what && !to.things.some((other) => isSameThing(t, other)),
    );
    if (old >= 0) next.things.splice(old, 1);
    if (trouble(next, thing)) continue;
    next.things.push({ ...thing });
    take(next);
  }
  return isSame(house, from) ? null : house;
}

/** Gives the rooms that are new in a house the looks they have on the drawing, and leaves all others alone. */
function dressed(house: Plan, before: Plan, to: Plan): Plan {
  const next = house.copy();
  for (const room of house.rooms()) {
    if (before.isRoom(...room)) continue;
    const place = roomKey(...room);
    for (const what of ['wall', 'cover', 'roofing', 'roof', 'ridge']) {
      const look = to.wish(what, place);
      if (look !== undefined && look !== house.wish(what, place)) next.want(what, look, place);
    }
  }
  return next;
}

/** One room more where the plan has one, the lowest first, and then one less where it has none. */
function nextRoom(from: Plan, to: Plan): Plan | null {
  const fields: [i: number, k: number][] = [];
  for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) fields.push([i, k]);
  const short = fields.filter(([i, k]) => from.storeys(i, k) < to.storeys(i, k));
  const long = fields.filter(([i, k]) => from.storeys(i, k) > to.storeys(i, k));
  if (!short.length && !long.length) return null;
  short.sort(([ai, ak], [bi, bk]) => from.storeys(ai, ak) - from.storeys(bi, bk));
  for (const [i, k] of short) {
    const next = from.add(i, k);
    if (next) return next;
  }
  for (const [i, k] of long) {
    const next = from.remove(i, k);
    if (next) return next;
  }
  return null;
}

/** Takes over what the plan says about borders and looks, wherever the house already allows it. */
function approach(house: Plan, to: Plan): Plan {
  let next = house;
  for (const key of BORDERS)
    if (next.context(key) !== null && next.context(key) === to.context(key) && next.of(key) !== to.of(key))
      next = next.with(key, to.of(key)) ?? next;
  next.taste = new Map(to.taste);
  tidy(next);
  return next;
}

const isSameThing = (a: Thing, b: Thing): boolean =>
  a.what === b.what &&
  a.i === b.i &&
  a.k === b.k &&
  a.j === b.j &&
  a.x === b.x &&
  a.z === b.z &&
  a.turn === b.turn &&
  a.tone === b.tone;

/** The same house, whatever order its parts were put in. */
export function isSame(a: Plan, b: Plan): boolean {
  const sorted = (plan: Plan): string => {
    const copy = plan.copy();
    copy.taste = new Map([...plan.taste].sort(([x], [y]) => (x < y ? -1 : 1)));
    const place = (t: Thing) => ((t.j * N + field(t.i, t.k)) * 36 + t.z * 6 + t.x) * 2 + (t.what === 'rug' ? 0 : 1);
    copy.things = plan.things.toSorted((x, y) => place(x) - place(y));
    return pack(copy);
  };
  return sorted(a) === sorted(b);
}
