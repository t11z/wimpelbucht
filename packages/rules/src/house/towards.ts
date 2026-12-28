/*
 * The way from the house that stands to the one on the drawing table, one small house at a time. Bodo
 * builds along it as far as the store allows, and every step of it is a house one can live in.
 */
import { BORDERS, field, N, type Plan, type Thing } from './plan.ts';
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
