/*
 * What there is only on this island and what one can take away from it: mushrooms that shine, and where they grow.
 *
 *   node packs/nightisle/workshop/goods.mjs && npx biome check --write packs/nightisle
 */
import { around, dice, near, source, ware } from './shapes.mjs';
import { shroom } from './things.mjs';

const small = (high, wide, seed, more = {}) =>
  shroom({ high, wide, tone: 'cap-glow', seed, spots: 4, skirt: false, fine: 14, foot: 0.05, ...more });
const moved = (at, parts, turn = 0) => ({ shape: 'group', at, turn: [0, turn, 0], parts });

// Two of them that have grown together. One holds them by the stem.
ware('glowcap', {
  parts: [
    ...small(0.34, 0.17, 5, { bend: [0.02, 0.02], fine: 20, spots: 6 }),
    moved([0.12, 0, 0.05], small(0.2, 0.1, 9, { bend: [0.03, 0] }), 40),
  ],
});

// They grow in rings. In the middle of it the grass is flat, as if somebody had been dancing.
{
  const { between } = dice(31);
  source('glowcaps', {
    looks: [
      [0, 9],
      [21, 8],
    ].map(([from, many]) => ({
      parts: Array.from({ length: many }, (_, n) => {
        const [x, z] = around(from + (n / many) * 360 + between(-8, 8), between(0.56, 0.68));
        const high = between(0.2, 0.42);
        return moved([x, 0, z], small(near(high), near(high * between(0.42, 0.55)), 11 + n), near(between(0, 360), 0));
      }),
    })),
    reach: 1.6,
  });
}
