/*
 * What there is only on this island and what one can take away from it: a bough that has come down, and a lantern to shine
 * into the knotholes with. Its flame is put in by the game as soon as it burns, where the lamp is.
 *
 *   node packs/treehouse/workshop/goods.mjs && npx biome check --write packs/treehouse
 */
import { ball, limb, ware } from './shapes.mjs';

ware('bough', {
  parts: [
    limb([-0.3, 0.06, 0.02], [0.3, 0.07, -0.04], [0.055, 0.04], 'bark', 8),
    ball([0.07, 0.03, 0.05], 'leaf', [0.24, 0.13, 0.05], 8),
  ],
});

const turned = (profile, tone, fine = 16) => ({ shape: 'turned', profile, tone, fine });
const [FLOOR, ROOF] = [0.06, 0.36];
ware('lantern', {
  parts: [
    turned(
      [
        [0, 0],
        [0.12, 0],
        [0.135, 0.02],
        [0.125, FLOOR],
        [0, FLOOR],
      ],
      'fox',
    ),
    turned(
      [
        [0, ROOF - 0.02],
        [0.13, ROOF - 0.02],
        [0.16, ROOF],
        [0.12, ROOF + 0.04],
        [0.045, ROOF + 0.1],
        [0.03, ROOF + 0.13],
        [0, ROOF + 0.13],
      ],
      'fox',
    ),
    ...[45, 135, 225, 315].map((turn) => {
      const [x, z] = [Math.sin((turn * Math.PI) / 180) * 0.108, Math.cos((turn * Math.PI) / 180) * 0.108];
      return limb([x, FLOOR - 0.01, z], [x, ROOF, z], [0.011, 0.011], 'fox-deep', 6);
    }),
    // A candle that has been lit before.
    turned(
      [
        [0, FLOOR],
        [0.045, FLOOR],
        [0.047, 0.15],
        [0.03, 0.162],
        [0, 0.156],
      ],
      'wax',
      14,
    ),
    limb([0, 0.15, 0], [0.004, 0.18, 0], [0.006, 0.005], 'ink', 5),
    { shape: 'ring', r: 0.05, thick: 0.011, fine: 18, sides: 7, tone: 'brass', at: [0, ROOF + 0.17, 0] },
  ],
  lamps: [{ at: [0, 0.215, 0], r: 4.8 }],
  hold: { how: 'hang', size: 0.36 },
  use: 'shine',
});
