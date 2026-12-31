/*
 * What one buys at home because of this island: a lantern that hangs before the bow.
 *
 *   node packs/nightisle/workshop/gear.mjs && npx biome check --write packs/nightisle
 */
import { ball, gear, joint, slab } from './shapes.mjs';

/** It is made fast behind the figurehead, and hangs before it. Metres from there. */
const [HIGH, AHEAD] = [1.02, 0.78];
const turned = (profile, tone, at, fine = 16) => ({ shape: 'turned', profile, fine, tone, at });
const bars = [45, 135, 225, 315].map((turn) => {
  const [x, z] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
  const at = (r, y) => [Number((x * r).toFixed(3)), y, Number((z * r).toFixed(3))];
  return {
    shape: 'sweep',
    path: [at(0.118, -0.44), at(0.156, -0.31), at(0.112, -0.17)],
    r: 0.011,
    fine: 5,
    rows: 6,
    open: true,
    tone: 'iron',
  };
});

gear('bowlantern', {
  parts: [
    // A plate with two screws. There are always some left over.
    slab([0.17, 0.05, 0.3], 'iron', [0, 0.01, 0], { round: 0.05, edge: 0.012, fine: 3, bevel: 2 }),
    ball(0.024, 'screw', [0, 0.036, 0.1], 8),
    ball(0.024, 'screw', [0, 0.036, -0.1], 8),
    {
      shape: 'sweep',
      path: [
        [0, 0, 0],
        [0, 0.34, -0.09],
        [0, 0.8, -0.1],
        [0, 1.12, 0.16],
        [0, 1.16, 0.5],
        [0, 1.1, 0.74],
        [0, 1.0, 0.86],
        [0, 0.95, 0.78],
        [0, HIGH, 0.74],
      ],
      r: [0.036, 0.03, 0.026, 0.02, 0.014],
      fine: 9,
      rows: 40,
      tone: 'iron',
    },
    joint(
      'lantern',
      [0, HIGH - 0.03, AHEAD],
      [
        { shape: 'ring', r: 0.045, thick: 0.009, fine: 16, sides: 6, tone: 'gold', at: [0, -0.05, 0] },
        turned(
          [
            [0.11, -0.186],
            [0.158, -0.182],
            [0.15, -0.165],
            [0.045, -0.115],
            [0.03, -0.09],
            [0, -0.08],
          ],
          'gold',
          [0, 0, 0],
          20,
        ),
        turned(
          [
            [0.1, -0.435],
            [0.13, -0.38],
            [0.14, -0.31],
            [0.13, -0.24],
            [0.1, -0.18],
          ],
          'ship-lamp',
          [0, 0, 0],
          20,
        ),
        turned(
          [
            [0, -0.5],
            [0.1, -0.5],
            [0.135, -0.48],
            [0.135, -0.445],
            [0.1, -0.43],
            [0, -0.43],
          ],
          'gold',
          [0, 0, 0],
          20,
        ),
        ball([0.03, 0.036, 0.03], 'gold', [0, -0.52, 0], 8),
        ...bars,
      ],
    ),
  ],
  moves: [{ joint: 'lantern', does: 'sway', turn: [7, 0, 5] }],
  lamps: [{ at: [0, HIGH - 0.34, AHEAD], r: 9.5 }],
});
