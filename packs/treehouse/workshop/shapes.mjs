/* What all drawings of this island are made of: posts, boards, balls, shingles, and dice that always fall the same way. */
import { mkdirSync, writeFileSync } from 'node:fs';

export const near = (v, digits = 3) => Number(v.toFixed(digits));
export const out = (id, data) =>
  writeFileSync(new URL(`../art/things/${id}.json`, import.meta.url), `${JSON.stringify(data, null, 2)}\n`);
const into = (kind) => (id, data) => {
  const file = new URL(`../art/${kind}/${id}.json`, import.meta.url);
  mkdirSync(new URL('.', file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
};
/** A play behind a knothole. */
export const play = into('scenes');
/** Something one can have in the store and in the hand. */
export const ware = into('goods');
/** Somebody who lives in the wild, and where they turn up. */
export const wild = into('creatures');
export const haunt = into('haunts');
/** Whatever is thinner than this has no round ends: nobody sees them, and they are most of what it weighs. */
const THIN = 0.026;
export const limb = (a, b, r, tone, fine = 9) =>
  Math.max(...r) > THIN
    ? { shape: 'limb', a, b, r, fine, tone }
    : { shape: 'sweep', path: [a, b], r, fine: Math.min(fine, 6), rows: 2, open: true, tone };
/** A post whose ends nobody sees: one of them is in the ground, and the other one in whatever it carries. */
export const stake = (a, b, r, tone, fine = 7) => ({
  shape: 'sweep',
  path: [a, b],
  r,
  fine,
  rows: 2,
  open: true,
  tone,
});
export const slab = (size, tone, at, more = {}) => ({
  shape: 'slab',
  size,
  round: 0.02,
  edge: 0.012,
  fine: 1,
  bevel: 1,
  tone,
  at,
  ...more,
});
export const ball = (r, tone, at, fine = 12) => ({ shape: 'ball', r, fine, tone, at });
/** A roof of shingles: rows that lie over each other on both sides of a ridge along x. */
export function shingles({ long, deep, high, at: [x, y, z], rows = 3, many = 5 }) {
  const slope = Math.atan2(high, deep);
  const side = Math.hypot(high, deep);
  return [1, -1].flatMap((s) =>
    Array.from({ length: rows }, (_, row) =>
      Array.from({ length: many + (row % 2) }, (_, n) => {
        const wide = long / many;
        const half = row % 2 && (n === 0 || n === many);
        const u = row % 2 ? (n === 0 ? wide / 4 : n === many ? long - wide / 4 : n * wide) : (n + 0.5) * wide;
        const down = ((row + 0.55) / rows) * side;
        return slab(
          [near((half ? wide / 2 : wide) - 0.02), 0.035, near(side / rows + 0.07)],
          ['shingle', 'shingle-warm', 'shingle-pale'][(n * 2 + row + (s > 0 ? 0 : 1)) % 3],
          [
            near(x - long / 2 + u),
            near(y + high - Math.sin(slope) * down + 0.02 + row * -0.004),
            near(z + s * Math.cos(slope) * down),
          ],
          { turn: [near((s * slope * 180) / Math.PI + s * 5, 1), 0, 0] },
        );
      }),
    ).flat(),
  );
}
/** What such a roof lies on at x: a rafter from its ridge down to each side. */
export function rafters({ deep, high, at: [, y, z] }, x) {
  const slope = (Math.atan2(high, deep) * 180) / Math.PI;
  return [-1, 1].map((s) =>
    slab([0.06, 0.07, near(Math.hypot(high, deep))], 'post', [x, near(y + high / 2 - 0.05), near(z + (s * deep) / 2)], {
      turn: [near(s * slope, 1), 0, 0],
    }),
  );
}
/** Dice that always fall the same way for the same seed, and a number between two others. */
export function dice(seed) {
  let now = seed;
  const roll = () => {
    now = (now * 16807) % 2147483647;
    return now / 2147483647;
  };
  return { roll, between: (a, b) => near(a + roll() * (b - a)) };
}
/** Something written, on one side of a board. */
export const words = (de, size, high, tone, at, more = {}) => ({
  shape: 'words',
  size,
  text: { de },
  high,
  tone,
  at,
  ...more,
});
export const group = (at, parts, more = {}) => ({ shape: 'group', at, ...more, parts });
/** A joint is a group that moves. */
export const joint = (id, at, parts, more = {}) => ({ shape: 'joint', id, at, ...more, parts });
/** Any three boards that lie side by side are not of the same tree. */
export const PLANKS = ['plank', 'plank-warm', 'plank-pale'];
