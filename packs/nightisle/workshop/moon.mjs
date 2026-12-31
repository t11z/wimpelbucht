/*
 * By day the moon has nowhere to be. So he sleeps on a rope over the island, and in the evening he goes along with the
 * Night to where he belongs. He is as large up there as the one that everybody else sees, and looks at nobody.
 *
 *   node packs/nightisle/workshop/moon.mjs && npx biome check --write packs/nightisle
 */
import { ball, group, joint, limb, near, out, slab, stake, words } from './shapes.mjs';

const RAD = Math.PI / 180;
/** Half of him, and where he hangs above the bollard. */
export const MOON = { r: 2, at: [-0.5, 5.6, -0.6], knot: 0.62 };
const { r: R } = MOON;
/** A place on him, so many degrees to the right and up, and how something flat has to be turned to lie there. */
const skin = (yaw, pitch, above = 0) => {
  const [u, v] = [yaw * RAD, pitch * RAD];
  const far = R + above;
  return {
    at: [near(far * Math.sin(u) * Math.cos(v)), near(far * Math.sin(v)), near(far * Math.cos(u) * Math.cos(v))],
    turn: [near(-pitch, 1), near(yaw, 1), 0],
  };
};
const arc = (r, first, last, many = 7) =>
  Array.from({ length: many }, (_, n) => {
    const a = (first + ((last - first) * n) / (many - 1)) * RAD;
    return [near(r * Math.cos(a)), near(r * Math.sin(a)), 0];
  });

const crater = (yaw, pitch, r) => {
  const { at, turn } = skin(yaw, pitch);
  const deep = r ** 2 / (2 * R);
  return group(
    at,
    [
      { ...ball([r, r, near(deep + 0.012)], 'moon-deep', [0, 0, near(-deep)], r > 0.3 ? 18 : 12) },
      {
        shape: 'ring',
        r,
        thick: near(0.018 + r * 0.05),
        fine: r > 0.3 ? 26 : 18,
        sides: 6,
        tone: 'moon-pale',
        at: [0, 0, near(-deep)],
      },
    ],
    { turn },
  );
};
const EYE = 0.3;
const eye = (side) => {
  const { at, turn } = skin(side * 21, 7, -0.03);
  return group(
    at,
    [
      joint(
        side < 0 ? 'eye-left' : 'eye-right',
        [0, 0, 0.03],
        [
          ball([EYE, EYE * 1.12, 0.045], 'spot', [0, 0, -0.03], 20),
          ball([0.15, 0.18, 0.014], 'moon-pupil', [0, 0, 0.014], 16),
          ball([0.05, 0.055, 0.008], 'spot', [0.05, 0.07, 0.026], 7),
        ],
      ),
      group(
        [0, 0, 0.066],
        [{ shape: 'lid', r: near(((EYE + 0.02) * 1.12) / 2), shut: 0.12, fine: 18, rows: 8, tone: 'moon-lid' }],
        { scale: 2 },
      ),
      {
        shape: 'sweep',
        path: arc(EYE + 0.035, 200, 340),
        r: [0.022, 0.034, 0.022],
        fine: 6,
        rows: 12,
        tone: 'moon-line',
        at: [0, 0, 0.066],
      },
    ],
    { turn },
  );
};
const cheek = (side) => {
  const { at, turn } = skin(side * 38, -14, -0.02);
  return { ...ball([0.27, 0.18, 0.045], 'moon-blush', at, 14), turn };
};
const smile = () => {
  const path = [-13, -8.5, 0, 8.5, 13].map((yaw) => skin(yaw, -25 + 5.5 * (yaw / 13) ** 2, 0.004).at);
  return { shape: 'sweep', path, r: [0.02, 0.034, 0.036, 0.034, 0.02], fine: 6, rows: 14, tone: 'moon-line' };
};
const [x, y, z] = MOON.at;
/** The eye that the rope is tied to, below him. */
const eyelet = [x, near(y - MOON.knot - R - 0.13), z];

out('moon', {
  parts: [
    // Three times around, and one knot. It is the right one.
    ...[-0.075, 0, 0.075].map((up) => ({
      shape: 'ring',
      r: 0.225,
      thick: 0.036,
      fine: 18,
      sides: 6,
      tone: 'rope',
      at: [0, near(MOON.knot + up), 0],
      turn: [90, 0, 0],
    })),
    joint(
      'moon',
      [0, MOON.knot, 0],
      [
        ball([0.09, 0.085, 0.09], 'rope', [0.02, 0.02, 0.25], 9),
        {
          shape: 'sweep',
          path: [
            [0.02, 0.02, 0.25],
            [-0.06, near(eyelet[1] * 0.4), 0.02],
            [near(x * 0.72), near(eyelet[1] * 0.78), near(z * 0.72)],
            eyelet,
          ],
          r: 0.036,
          fine: 7,
          rows: 16,
          tone: 'rope',
        },
        ball(0.075, 'rope', eyelet, 8),
        { shape: 'ring', r: 0.12, thick: 0.03, fine: 16, sides: 6, tone: 'gold', at: [x, near(eyelet[1] + 0.07), z] },
        group(
          [x, near(y - MOON.knot), z],
          [
            ball(R, 'moon', [0, 0, 0], 40),
            eye(-1),
            eye(1),
            { ...ball([0.17, 0.15, 0.13], 'moon', skin(0, -6, 0.02).at, 12) },
            cheek(-1),
            cheek(1),
            smile(),
            crater(-34, 42, 0.42),
            crater(17, 47, 0.24),
            crater(52, 26, 0.3),
            crater(-62, 4, 0.26),
            crater(-40, -40, 0.22),
            crater(30, -48, 0.34),
            crater(86, -8, 0.44),
            crater(-100, 34, 0.46),
            crater(128, 30, 0.4),
            crater(-138, -18, 0.5),
            crater(168, -4, 0.32),
          ],
          { turn: [11, 0, 0] },
        ),
      ],
    ),
  ],
  moves: [
    { joint: 'moon', does: 'sway', turn: [1.5, 0, 2.2] },
    // To where the moon of the sky is for whoever looks after the Night, and until he looks as large as that.
    { joint: 'moon', does: 'leave', slide: [-4.3, 21.4, -34.1], swell: [1.1, 1.1, 1.1] },
    { joint: 'eye-left', does: 'look', slide: [0.07, 0.06, 0] },
    { joint: 'eye-right', does: 'look', slide: [0.07, 0.06, 0] },
  ],
  lamps: [{ at: [x, near(y - R * 0.7), z], r: 13 }],
});

/* ------------------------------------------------------------------ what he is tied to, and what one dusts him with */

const spun = (profile, tone, fine = 20, more = {}) => ({ shape: 'turned', profile, fine, tone, ...more });
out('mooring', {
  parts: [
    spun(
      [
        [0.42, -0.2],
        [0.42, 0.05],
        [0.36, 0.1],
        [0.2, 0.16],
        [0.185, 0.72],
        [0.3, 0.78],
        [0.33, 0.86],
        [0.29, 0.94],
        [0.16, 0.99],
        [0, 1.0],
      ],
      'navy',
      30,
    ),
    { shape: 'ring', r: 0.3, thick: 0.022, fine: 20, sides: 6, tone: 'gold', at: [0, 0.8, 0], turn: [90, 0, 0] },
    // What is left of the rope.
    ...[
      [0.34, -0.05, 0.02],
      [0.36, 0.02, 0.03],
      [0.3, 0.06, -0.02],
      [0.34, 0.12, 0],
      [0.27, 0.13, 0.02],
    ].map(([r, high, u]) => ({
      shape: 'ring',
      r,
      thick: 0.038,
      fine: 20,
      sides: 6,
      tone: 'rope',
      at: [near(0.98 + u), high, -0.1],
      turn: [90, 0, 0],
    })),
    // A bucket with a sponge, and a duster made of owl.
    group(
      [-0.86, 0, 0.5],
      [
        spun(
          [
            [0.15, 0],
            [0.19, 0.34],
            [0.205, 0.35],
            [0.205, 0.37],
            [0.18, 0.37],
            [0.165, 0.29],
            [0, 0.28],
          ],
          'steel',
          16,
        ),
        { ...ball([0.165, 0.05, 0.165], 'glass', [0, 0.28, 0], 12) },
        slab([0.17, 0.085, 0.12], 'cap-gold', [-0.05, 0.33, 0.04], { round: 0.03, edge: 0.012, turn: [8, 32, 6] }),
        limb([0.08, 0.2, -0.05], [0.3, 1.05, -0.14], [0.017, 0.015], 'plank-warm', 6),
        ...[0, 72, 144, 216, 288].map((a) => ({
          ...ball(
            [0.045, 0.14, 0.02],
            a % 144 ? 'feather-blue' : 'feather',
            [near(0.33 + 0.06 * Math.sin(a * RAD)), 1.16, near(-0.155 + 0.06 * Math.cos(a * RAD))],
            7,
          ),
          turn: [near(24 * Math.cos(a * RAD), 1), 0, near(-24 * Math.sin(a * RAD), 1)],
        })),
      ],
      { turn: [0, 20, 0] },
    ),
    // Somebody meant well once, and there was a night without a moon.
    stake([0.72, -0.25, 0.72], [0.72, 0.72, 0.72], [0.045, 0.04], 'beam', 7),
    slab([0.96, 0.44, 0.045], 'plank-pale', [0.72, 0.66, 0.775], { round: 0.05, edge: 0.01, turn: [0, 0, -3] }),
    words('BITTE KEINE', [0.88, 0.17], 0.13, 'ink', [0.724, 0.745, 0.803], { turn: [0, 0, -3] }),
    words('FREMDEN KNOTEN', [0.88, 0.17], 0.13, 'ink', [0.716, 0.575, 0.803], { turn: [0, 0, -3] }),
  ],
  solid: {
    round: [
      { x: 0, z: 0, r: 0.42 },
      { x: -0.86, z: 0.5, r: 0.24, high: 0.4 },
      { x: 0.72, z: 0.75, r: 0.2 },
      { x: 0.98, z: -0.1, r: 0.36, high: 0.2 },
    ],
  },
});
