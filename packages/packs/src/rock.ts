import { dice } from './ground.ts';

/*
 * Lines and rocks as the game builds them. The check measures them out, and it would be wrong about a rock by as much as a
 * third if it only knew how wide that is on average. So both of them take it from here.
 */

/** A smooth line through values that never swings beyond them (monotone cubic). */
export function through(ts: readonly number[], vs: readonly number[]): (t: number) => number {
  const count = ts.length;
  const [t0, v0] = [(n: number) => ts[n] as number, (n: number) => vs[n] as number];
  const legs = Array.from({ length: count - 1 }, (_, n) => (v0(n + 1) - v0(n)) / (t0(n + 1) - t0(n) || 1e-6));
  const slopes = Array.from({ length: count }, (_, n) => {
    const [before, after] = [legs[n - 1], legs[n]];
    if (before === undefined) return after ?? 0;
    if (after === undefined) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return (t) => {
    if (t <= t0(0)) return v0(0);
    if (t >= t0(count - 1)) return v0(count - 1);
    let n = 0;
    while (t > t0(n + 1)) n += 1;
    const long = t0(n + 1) - t0(n);
    const s = (t - t0(n)) / long;
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * v0(n) +
      (s3 - 2 * s2 + s) * long * (slopes[n] as number) +
      (-2 * s3 + 3 * s2) * v0(n + 1) +
      (s3 - s2) * long * (slopes[n + 1] as number)
    );
  };
}

/** A lump of rock or ice with facets. What all of it means stands in art.ts, where a pack writes it down. */
export interface Rock {
  rx: number;
  rz?: number;
  h: number;
  seed: number;
  sides?: number;
  profile?: readonly number[];
  twist?: number;
  lean?: readonly [x: number, z: number];
  /** Flat in front. */
  front?: readonly [at: number, back: number] | null;
  /** Where it begins, for every angle around it. */
  from?: ((angle: number) => number) | null;
  to?: number;
  grow?: number;
}
/** The surface of a rock: u goes once around it, and q from its lower edge to its upper one. */
export function rockOf({
  rx,
  rz = rx,
  h,
  seed,
  sides = 7,
  profile = [1.06, 1, 0.78, 0.47, 0.02],
  twist = 0.1,
  lean = [0, 0],
  front = null,
  from = null,
  to = 1,
  grow = 0,
}: Rock): (u: number, q: number) => [x: number, y: number, z: number] {
  const roll = dice(seed);
  const out = Array.from({ length: sides }, () => 0.84 + roll() * 0.3);
  const line = through([0, 0.2, 0.62, 0.9, 1], profile);
  return (u, q) => {
    const low = from ? from(u * Math.PI * 2) : 0;
    const v = low + (to - low) * q;
    // Corners lie on the columns of the net, so the borders between light and shade are straight.
    const k = Math.min(sides - 1e-6, u * sides);
    const i = Math.floor(k);
    const f = k - i;
    const facet = Math.cos(Math.PI / sides) / Math.cos(((f - 0.5) * Math.PI * 2) / sides);
    const w = ((out[i] as number) * (1 - f) + (out[(i + 1) % sides] as number) * f) * (0.12 + 0.88 * facet) * line(v);
    const a = (u + twist * v) * Math.PI * 2;
    const y = -0.7 + (h + 0.7) * Math.min(1, v * 1.03);
    let z = Math.cos(a) * (rz * w + grow) + lean[1] * v * v;
    if (front) z = Math.min(z, front[0] - front[1] * Math.max(0, y) + grow);
    return [Math.sin(a) * (rx * w + grow) + lean[0] * v * v, y + grow * v, z];
  };
}
