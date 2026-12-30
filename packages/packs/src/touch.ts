import { type Blob, farOf, type Piece, type Skin, type Vec } from './extent.ts';

/*
 * Whether shapes touch each other. Each of them is made of pieces without a dent, and between two of those there is one
 * place where they are closest. One finds it by looking from one towards the other, again and again, a little closer every
 * time.
 */

const plus = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* ------------------------------------------------------------------ how far apart two pieces are */

/** The place of a round spot that lies farthest in a direction. */
export function farthest({ at, axes, on = [] }: Blob, way: Vec): Vec {
  let far = at;
  for (const some of [axes, ...on]) {
    const along = some.map((axis) => dot(axis, way));
    const long = Math.hypot(...along);
    if (long) far = some.reduce<Vec>((sum, axis, n) => plus(sum, axis, (along[n] as number) / long), far);
  }
  return far;
}
/** The same for a piece. */
export function tipOf(piece: Piece, way: Vec): Vec {
  let [best, most] = [piece[0] as Blob, Number.NEGATIVE_INFINITY];
  for (const one of piece) {
    const far = farOf(one, way);
    if (far > most) [best, most] = [one, far];
  }
  return farthest(best, way);
}

/** Up to three equations with as many unknowns, or null if they do not say enough. */
function solve(rows: readonly (readonly number[])[], right: readonly number[]): number[] | null {
  const all = rows.map((row, n) => [...row, right[n] as number]);
  for (let n = 0; n < all.length; n += 1) {
    const top = all.slice(n).reduce((a, b) => (Math.abs(b[n] as number) > Math.abs(a[n] as number) ? b : a));
    if (Math.abs(top[n] as number) < 1e-14) return null;
    all.splice(all.indexOf(top), 1);
    all.splice(n, 0, top);
    for (const row of all) {
      if (row === top) continue;
      const k = (row[n] as number) / (top[n] as number);
      for (let i = n; i < row.length; i += 1) row[i] = (row[i] as number) - k * (top[i] as number);
    }
  }
  return all.map((row, n) => (row.at(-1) as number) / (row[n] as number));
}
/** The place between these corners, at most four, that is nearest to zero, and those of them that it lies between. */
function nearest(corners: readonly Vec[]): { at: Vec; between: Vec[] } {
  const last = corners.length - 1;
  const from = corners[last] as Vec;
  let best = { at: from, between: [from] };
  let least = dot(from, from);
  // The newest corner always is one of them, or nobody would have asked for it.
  for (let some = 1; some < 1 << last; some += 1) {
    const others = corners.slice(0, last).filter((_, n) => some & (1 << n));
    const ways = others.map((one) => plus(one, from, -1));
    const shares = solve(
      ways.map((a) => ways.map((b) => dot(a, b))),
      ways.map((a) => -dot(a, from)),
    );
    if (!shares || shares.some((share) => share <= 0) || shares.reduce((a, b) => a + b, 0) >= 1) continue;
    const at = ways.reduce<Vec>((sum, way, n) => plus(sum, way, shares[n]), from);
    const far = dot(at, at);
    if (far < least) [least, best] = [far, { at, between: [...others, from] }];
  }
  return best;
}

/** So often one looks again. It never takes that long, unless the gap is just as wide as it may be. */
const TRIES = 48;
/** Whether two pieces are no farther apart than this. */
export function near(a: Piece, b: Piece, gap: number): boolean {
  // All ways that lead from some place in b to some place in a make a piece as well. It touches zero if these two touch.
  let at = plus((a[0] as Blob).at, (b[0] as Blob).at, -1);
  let corners: Vec[] = [];
  for (let n = 0; n < TRIES; n += 1) {
    const far = Math.hypot(...at);
    if (far <= gap) return true;
    const way = times(at, -1 / far);
    const next = plus(tipOf(a, way), tipOf(b, times(way, -1)), -1);
    // Seen from this side they are at least so far apart.
    const least = -dot(next, way);
    if (least > gap || far - least < 1e-7) return false;
    const { at: closer, between } = nearest([...corners, next]);
    if (between.length > 3) return true;
    [at, corners] = [closer, between];
  }
  return true;
}

/* ------------------------------------------------------------------ whole shapes */

interface Box {
  low: Vec;
  high: Vec;
}
/** A shape with a box around all of it and one around each of its pieces. Most shapes are nowhere near each other. */
export interface Measured extends Box {
  pieces: readonly (Box & { piece: Piece })[];
}

const boxOf = (piece: Piece): Box => {
  const ends = piece.map(({ at, axes, on = [] }) => ({
    at,
    wide: at.map((_, n) =>
      [axes, ...on].reduce((sum, some) => sum + Math.hypot(...some.map((axis) => axis[n] ?? 0)), 0),
    ),
  }));
  const side = (s: 1 | -1) =>
    [0, 1, 2].map((n) => s * Math.max(...ends.map(({ at, wide }) => s * (at[n] as number) + (wide[n] as number))));
  return { low: side(-1) as unknown as Vec, high: side(1) as unknown as Vec };
};
export function measured(skin: Skin): Measured {
  const pieces = skin.map((piece) => ({ piece, ...boxOf(piece) }));
  const side = (s: 1 | -1, of: 'low' | 'high') =>
    [0, 1, 2].map((n) => s * Math.max(...pieces.map((one) => s * (one[of][n] as number)))) as unknown as Vec;
  return { pieces, low: side(-1, 'low'), high: side(1, 'high') };
}

const meet = (a: Box, b: Box, gap: number) =>
  a.low[0] <= b.high[0] + gap &&
  b.low[0] <= a.high[0] + gap &&
  a.low[1] <= b.high[1] + gap &&
  b.low[1] <= a.high[1] + gap &&
  a.low[2] <= b.high[2] + gap &&
  b.low[2] <= a.high[2] + gap;

/** Whether two shapes are no farther apart than this. */
export const touch = (a: Measured, b: Measured, gap: number): boolean =>
  meet(a, b, gap) &&
  a.pieces.some((one) => b.pieces.some((other) => meet(one, other, gap) && near(one.piece, other.piece, gap)));

/** Sorts shapes into groups: what is in one of them hangs together, directly or by way of others. */
export function together<T extends Measured>(all: readonly T[], gap: number): T[][] {
  const first = all.map((_, n) => n);
  const root = (n: number): number => {
    let at = n;
    while (first[at] !== at) {
      first[at] = first[first[at] as number] as number;
      at = first[at] as number;
    }
    return at;
  };
  // From the left to the right: whatever ends before something else begins does not touch that.
  const order = all.map((_, n) => n).sort((a, b) => (all[a] as T).low[0] - (all[b] as T).low[0]);
  let open: number[] = [];
  for (const n of order) {
    const one = all[n] as T;
    open = open.filter((m) => (all[m] as T).high[0] + gap >= one.low[0]);
    for (const m of open) if (root(n) !== root(m) && touch(one, all[m] as T, gap)) first[root(n)] = root(m);
    open.push(n);
  }
  const groups = new Map<number, T[]>();
  for (const [n, one] of all.entries()) groups.set(root(n), [...(groups.get(root(n)) ?? []), one]);
  return [...groups.values()];
}
