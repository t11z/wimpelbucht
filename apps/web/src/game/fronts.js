/*
 * What stands in front of the houses. Whoever lives there has put it up, and one can tell from it who that is.
 * Everything keeps clear of the door and of the lane, and leaves room for what the residents wish for.
 *
 * Coordinates are those of the lot: u to the east, v to the south, where the doors are.
 */
import * as THREE from 'three';
import { dice, picture, sheet, write } from '../bay.js';
import { ball, Kit, limb, OPEN, plate, slab, sweep, toon, turned, VEIL } from '../kit.js';
import { HOMES, heightAt, YARDS } from '../land.js';
import { placed } from './flowers.js';
import { BERRY, board, CREAM, DARK, LEAF, STEEL, SUN, TEAL, TIMBER, WOOD } from './goods.js';

const TAU = Math.PI * 2;
const DEEP = ['#4BAA6B', '#33855B'];
const LIGHT = ['#76CC8C', '#4FAE6E'];
const EARTH = ['#8A5B3E', '#6A4330'];
const SAND = ['#F3DDAE', '#D2B47C'];
const PINK = ['#F7A9C4', '#DE7FA6', 0.2];
const COAL = ['#5A5270', '#3F3957', 0.2];
const STONES = [
  ['#C6CBDD', '#9BA3C2'],
  ['#D8D6DC', '#AEABBB'],
  ['#B4BBD2', '#8A93B5'],
  ['#EADBBB', '#CDB68C'],
  ['#E8C3BE', '#C99B99'],
];
const WATER = ['#7ED0EE', '#4DA6D8', 1.6];
const SACK = ['#F1E2BE', '#CDB587'];
const VIOLET = ['#9B6BD6', '#7C4DB8', 0.2];
const SKY = ['#A9DDF2', '#7FBBDD', 0.2];

/** A flat round thing. */
const disc = (r, high = 0.02, seg = 20) =>
  turned(
    [
      [0.001, 0],
      [r, 0],
      [r, high],
      [0.001, high],
    ],
    seg,
  );
/** Two posts and what hangs on a line between them are thin: one walks into the posts only. */
const post = (u, v) => ({ u, v, r: 0.12 });

/* ---------------------------------------------------------------- one garden each */

/** Bolle: two boxes full of herbs, two sacks of flour, and a bush that somebody has cut with a certain cake in mind. */
function bolle(kit, green) {
  const roll = dice(41);
  for (const [n, u] of [-3.05, -1.05].entries()) {
    placed(
      kit,
      () => {
        for (const s of [-1, 1])
          kit
            .add(board(1.7, 0.36, 0.07), WOOD[n], { p: [0, 0.18, s * 0.36] })
            .add(board(0.07, 0.36, 0.72), WOOD[2], { p: [s * 0.83, 0.18, 0] });
        kit.add(board(1.6, 0.04, 0.68), EARTH, { p: [0, 0.29, 0] });
      },
      { p: [u, 0, 2.75] },
    );
    // Parsley, chives and thyme on one side; sage and the flowers of the lavender on the other.
    for (let k = 0; k < 5; k += 1) {
      const x = u - 0.62 + k * 0.31;
      const z = 2.75 + (roll() - 0.5) * 0.2;
      if ((k + n) % 3 === 0)
        for (let i = 0; i < 5; i += 1)
          green.add(ball(0.09, 0.08, 0.09, 8), i % 2 ? LIGHT : LEAF, {
            p: [x + (roll() - 0.5) * 0.18, 0.38 + roll() * 0.1, z + (roll() - 0.5) * 0.24],
          });
      else if ((k + n) % 3 === 1)
        for (let i = 0; i < 9; i += 1)
          green.add(
            limb(
              [x + (roll() - 0.5) * 0.08, 0.3, z + (roll() - 0.5) * 0.1],
              [x + (roll() - 0.5) * 0.26, 0.58 + roll() * 0.14, z + (roll() - 0.5) * 0.24],
              0.012,
              0.008,
              4,
            ),
            DEEP,
          );
      else
        for (let i = 0; i < 6; i += 1) {
          const [a, b] = [x + (roll() - 0.5) * 0.24, z + (roll() - 0.5) * 0.26];
          const high = 0.52 + roll() * 0.12;
          green
            .add(limb([x, 0.3, z], [a, high, b], 0.01, 0.008, 4), LIGHT)
            .add(ball(0.026, 0.06, 0.026, 6), VIOLET, { p: [a, high + 0.03, b] });
        }
    }
  }
  for (const [u, v, turn, s] of [
    [4.15, 1.05, 14, 1],
    [4.62, 1.5, -20, 0.86],
  ]) {
    placed(
      kit,
      () => {
        kit.add(
          turned(
            [
              [0.001, 0],
              [0.24, 0.01],
              [0.3, 0.12],
              [0.29, 0.36],
              [0.2, 0.5],
              [0.07, 0.56],
              [0.075, 0.6],
              [0.15, 0.68],
              [0.001, 0.66],
            ],
            16,
          ),
          SACK,
        );
        kit.add(
          turned(
            [
              [0.075, 0.55],
              [0.095, 0.57],
              [0.075, 0.6],
            ],
            12,
          ),
          BERRY,
        );
      },
      { p: [u, 0, v], turn: (turn * Math.PI) / 180, s },
    );
  }
  // The bush: a ring that stands upright, and blossoms on it where there would be icing.
  const [cu, cv, cy, big, thick] = [4.9, 3.5, 1.12, 0.56, 0.3];
  kit.add(limb([cu, -0.1, cv], [cu, 0.42, cv], 0.1, 0.085, 9), TIMBER);
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU;
    green.add(ball(thick * 0.96, thick, thick * 0.92, 11), i % 3 === 1 ? LIGHT : LEAF, {
      p: [cu + Math.sin(a) * big, cy + Math.cos(a) * big, cv],
    });
  }
  for (let i = 0; i < 46; i += 1) {
    const a = roll() * TAU;
    const [out, up] = [(roll() - 0.5) * 0.34, 0.24 + roll() * 0.05];
    green.add(ball(0.055, 0.05, 0.04, 6), i % 7 === 3 ? SUN : i % 7 === 5 ? CREAM : PINK, {
      p: [
        cu + Math.sin(a) * (big + out),
        cy + Math.cos(a) * (big + out),
        cv + Math.sqrt(Math.max(0, thick ** 2 - out ** 2)) * 0.95 + (up - 0.26) * 0.5,
      ],
    });
  }
  return [{ box: [-2.05, 2.75, 1.9, 0.42] }, { u: 4.4, v: 1.25, r: 0.5 }, { u: cu, v: cv, r: 0.6 }];
}

/** Hugo: stones in rows, from the largest to the smallest, and next to it a heap that has not had its turn yet. */
function hugo(kit) {
  const roll = dice(17);
  const [cu, cv, w, d] = [-2.2, 3.2, 1.55, 0.86];
  for (const s of [-1, 1])
    kit
      .add(board(w * 2 + 0.1, 0.16, 0.08), WOOD[0], { p: [cu, 0.08, cv + s * d] })
      .add(board(0.08, 0.16, d * 2), WOOD[1], { p: [cu + s * w, 0.08, cv] });
  kit.add(board(w * 2 - 0.04, 0.06, d * 2 - 0.04), SAND, { p: [cu, 0.07, cv] });
  for (let row = 0; row < 3; row += 1)
    for (let n = 0, x = cu - w + 0.3; n < 7; n += 1) {
      const r = 0.225 - n * 0.022;
      kit.add(ball(r, r * 0.62, r * 0.8, 10), STONES[[2, 3, 4][row]], {
        p: [x, 0.1 + r * 0.42, cv - 0.54 + row * 0.54],
        r: [0, row * 31 + n * 7, 0],
      });
      x += r * 2 + 0.085;
    }
  const heap = [4.75, 2.3];
  for (let n = 0; n < 15; n += 1) {
    const [a, far, r] = [roll() * TAU, roll() * 0.42, 0.1 + roll() * 0.11];
    kit.add(ball(r, r * 0.72, r * 0.86, 9), STONES[n % 5], {
      p: [heap[0] + Math.sin(a) * far, 0.05 + (0.42 - far) * 0.62 + r * 0.3, heap[1] + Math.cos(a) * far * 0.8],
      r: [roll() * 40, roll() * 180, 0],
    });
  }
  return [
    { box: [cu, cv, w + 0.05, d + 0.05] },
    { u: heap[0], v: heap[1], r: 0.5 },
    { sign: 'Noch zu sortieren', u: 5.5, v: 2.75, turn: -0.12 },
  ];
}

/** Pixel: raked gravel with three bushes that are all alike, to the millimetre, and a post for whoever needs current. */
function pixel(kit, green, glow) {
  const [cu, cv] = [-3.75, 1.75];
  kit.add(board(3.3, 0.09, 1.24), STEEL, { p: [cu, 0.035, cv] });
  kit.add(board(3.16, 0.05, 1.1), ['#DDE1F0', '#B3BAD8'], { p: [cu, 0.075, cv] });
  for (let n = 0; n < 6; n += 1)
    kit.add(
      sweep(
        [
          [cu - 1.52, 0.1, cv - 0.44 + n * 0.176],
          [cu + 1.52, 0.1, cv - 0.44 + n * 0.176],
        ],
        0.016,
        { rows: 2, seg: 5 },
      ),
      ['#C6CCE4', '#9FA8CC'],
    );
  for (const off of [-1, 0, 1]) {
    kit
      .add(disc(0.2, 0.035, 18), STEEL, { p: [cu + off, 0.085, cv] })
      .add(limb([cu + off, 0.08, cv], [cu + off, 0.5, cv], 0.045, 0.045, 9), DARK);
    green.add(ball(0.42, 0.42, 0.42, 26), LEAF, { p: [cu + off, 0.84, cv] });
  }
  const at = [2.95, 1.6];
  kit
    .add(disc(0.3, 0.06, 20), STEEL, { p: [at[0], 0, at[1]] })
    .add(slab(0.3, 1.12, 0.22, 0.07, 0.03, 4), CREAM, { p: [at[0], 0.6, at[1]] })
    .add(slab(0.32, 0.2, 0.24, 0.07, 0.03, 4), TEAL, { p: [at[0], 1.14, at[1]] });
  kit.add(slab(0.17, 0.12, 0.03, 0.03, 0.01, 3), ['#3A4390', '#2A3170', 0.6], { p: [at[0], 0.86, at[1] + 0.115] });
  glow.add(ball(0.045, 0.045, 0.02, 10), ['#8FF0D8', '#5AD6BC', 0, 1], { p: [at[0], 1.15, at[1] + 0.125] });
  // The cable is hung up properly. It is Pixel's, after all.
  for (const r of [0.17, 0.2])
    kit.add(
      sweep(
        Array.from({ length: 13 }, (_, n) => [
          at[0] + 0.185,
          0.72 + Math.cos((n / 12) * TAU) * r,
          at[1] + Math.sin((n / 12) * TAU) * r,
        ]),
        0.018,
        { rows: 24, seg: 6, caps: false },
      ),
      ['#4F5FCC', '#3A4390', 0.3],
    );
  return [{ box: [cu, cv, 1.6, 0.56] }, { u: at[0], v: at[1], r: 0.32 }];
}

/** Bodo: whatever is finished here makes room for what is not. */
function bodo(kit) {
  // planks, dry and off the ground
  placed(
    kit,
    () => {
      for (let layer = 0; layer < 4; layer += 1) {
        for (const x of [-0.8, 0.8]) kit.add(board(0.09, 0.05, 0.86), DARK, { p: [x, 0.05 + layer * 0.15, 0] });
        for (let n = 0; n < 4 - (layer > 2 ? 1 : 0); n += 1)
          kit.add(board(2.1 - ((n + layer) % 3) * 0.08, 0.09, 0.19), WOOD[(n + layer) % 3], {
            p: [((n * 7 + layer * 3) % 5) * 0.02 - 0.04, 0.12 + layer * 0.15, -0.31 + n * 0.205],
          });
      }
    },
    { p: [-3.1, 0, 3.05], turn: 0.12 },
  );
  // a sawhorse with a plank that is half sawn through
  placed(
    kit,
    () => {
      for (const x of [-0.45, 0.45])
        for (const s of [-1, 1]) kit.add(limb([x, -0.04, s * 0.27], [x, 0.7, -s * 0.12], 0.035, 0.032, 7), TIMBER);
      kit.add(limb([-0.45, 0.44, 0], [0.45, 0.44, 0], 0.03, 0.03, 7), TIMBER);
      kit.add(board(1.7, 0.07, 0.2), WOOD[2], { p: [0.12, 0.59, 0] });
      kit.add(plate('M-0.42,0 L0.24,-0.05 L0.24,0.06 L-0.42,0.035 Z', 0.012, 0.003), STEEL, {
        p: [0.62, 0.68, 0.04],
        r: [0, 90, 28],
      });
      kit.add(slab(0.05, 0.13, 0.17, 0.03, 0.012, 3), BERRY, { p: [0.62, 0.83, 0.32], r: [28, 0, 0] });
    },
    { p: [-3.3, 0, 5.1], turn: -0.2 },
  );
  // a wheelbarrow full of sand
  placed(
    kit,
    () => {
      kit.add(
        turned(
          [
            [0.001, 0.26],
            [0.26, 0.27],
            [0.46, 0.56],
            [0.48, 0.57],
            [0.47, 0.6],
            [0.44, 0.58],
            [0.001, 0.5],
          ],
          4,
        ),
        TEAL,
        { r: [0, 45, 0], s: [1.15, 1, 0.8] },
      );
      kit.add(ball(0.4, 0.2, 0.28, 14), SAND, { p: [0, 0.56, 0] });
      kit.add(
        turned(
          [
            [0.001, -0.05],
            [0.1, -0.05],
            [0.19, -0.04],
            [0.21, 0],
            [0.19, 0.04],
            [0.1, 0.05],
            [0.001, 0.05],
          ],
          20,
        ),
        COAL,
        { p: [0.72, 0.2, 0], r: [90, 0, 0] },
      );
      for (const s of [-1, 1])
        kit
          .add(limb([0.72, 0.2, s * 0.08], [-0.95, 0.52, s * 0.3], 0.026, 0.026, 7), WOOD[1])
          .add(limb([-0.3, 0.38, s * 0.22], [-0.36, -0.02, s * 0.24], 0.026, 0.026, 7), TIMBER);
    },
    { p: [4.7, 0, 3.1], turn: 0.5 },
  );
  // the barrier: nobody has ever seen what it is there for
  placed(
    kit,
    () => {
      for (const x of [-0.8, 0.8])
        for (const s of [-1, 1]) kit.add(limb([x, -0.04, s * 0.26], [x, 0.84, s * 0.02], 0.03, 0.03, 7), CREAM);
      for (let n = 0; n < 8; n += 1)
        kit.add(board(0.246, 0.2, 0.05, 0.012), n % 2 ? CREAM : BERRY, { p: [-0.861 + n * 0.246, 0.78, 0.045] });
    },
    { p: [4.6, 0, 5.2], turn: -0.25 },
  );
  return [
    { u: -3.6, v: 3.1, r: 0.6 },
    { u: -2.6, v: 3, r: 0.6 },
    { u: -3.3, v: 5.1, r: 0.7 },
    { u: 4.7, v: 3.1, r: 0.75 },
    { u: 4.2, v: 5.1, r: 0.35 },
    { u: 5, v: 5.3, r: 0.35 },
  ];
}

/** Fluffi: a pond to put one's feet in, and the week's washing. */
function fluffi(kit, green, glow, cloth) {
  const roll = dice(23);
  const [pu, pv, r] = [-2.35, 3.05, 1.02];
  for (let n = 0; n < 15; n += 1) {
    const a = (n / 15) * TAU;
    const s = 0.17 + roll() * 0.07;
    kit.add(ball(s * 1.2, s * 0.72, s, 10), STONES[n % 5], {
      p: [pu + Math.sin(a) * r * 1.12, 0.07, pv + Math.cos(a) * r * 0.9],
      r: [0, (a * 180) / Math.PI, 0],
    });
  }
  kit.add(disc(1, 0.03, 30), WATER, { p: [pu, 0.05, pv], s: [r * 1.05, 1, r * 0.84] });
  for (const [u, v, s] of [
    [-0.35, 0.22, 1],
    [0.28, -0.24, 0.8],
    [0.42, 0.3, 0.66],
    [-0.1, -0.4, 0.7],
  ])
    green.add(disc(0.2 * s, 0.018, 14), s === 1 ? LEAF : LIGHT, { p: [pu + u, 0.083, pv + v] });
  for (let i = 0; i < 7; i += 1)
    placed(green, () => green.add(ball(0.035, 0.022, 0.085, 7), PINK, { p: [0, 0, 0.075], r: [-38, 0, 0] }), {
      p: [pu - 0.35, 0.13, pv + 0.22],
      turn: (i / 7) * TAU,
    });
  green.add(ball(0.045, 0.045, 0.045, 8), SUN, { p: [pu - 0.35, 0.15, pv + 0.22] });
  // The line, and on it a dress, a pair of striped socks and a cloth.
  const [a, b, lv, high] = [4.5, 7.5, 0.5, 1.78];
  for (const u of [a, b])
    kit
      .add(limb([u, -0.2, lv], [u, high + 0.1, lv], 0.055, 0.045, 9), TIMBER)
      .add(limb([u, high, lv - 0.34], [u, high, lv + 0.34], 0.035, 0.035, 7), TIMBER);
  const sag = (u) => high + 0.02 - 0.12 * Math.sin(((u - a) / (b - a)) * Math.PI);
  kit.add(
    sweep(
      Array.from({ length: 9 }, (_, n) => [a + ((b - a) * n) / 8, sag(a + ((b - a) * n) / 8), lv + 0.28]),
      0.011,
      { rows: 12, seg: 5 },
    ),
    CREAM,
  );
  const hang = (u, d, tone, turn = 0) =>
    cloth.add(plate(d, 0.022, 0.008), tone, { p: [u, sag(u) - 0.01, lv + 0.28], r: [0, turn, 0] });
  hang(
    5.12,
    'M-0.15,0 L-0.07,0.03 Q0,0.1 0.07,0.03 L0.15,0 L0.21,0.1 L0.13,0.17 L0.11,0.3 Q0.3,0.52 0.36,0.78 Q0,0.88 -0.36,0.78 Q-0.3,0.52 -0.11,0.3 L-0.13,0.17 L-0.21,0.1 Z',
    VIOLET,
    3,
  );
  cloth.add(plate('M-0.14,0 L0.14,0 L0.13,0.05 L-0.13,0.05 Z', 0.03, 0.008), PINK, {
    p: [5.12, sag(5.12) - 0.28, lv + 0.284],
    r: [0, 3, 0],
  });
  for (const [n, u] of [5.82, 6.08].entries()) {
    hang(
      u,
      'M-0.07,0 L0.07,0 L0.07,0.3 Q0.08,0.35 0.17,0.36 Q0.23,0.4 0.17,0.45 L0,0.45 Q-0.08,0.44 -0.07,0.33 Z',
      n ? SKY : PINK,
      n ? -5 : 4,
    );
    for (const y of [0.09, 0.2])
      cloth.add(plate('M-0.072,0 L0.072,0 L0.072,0.05 L-0.072,0.05 Z', 0.03, 0.006), CREAM, {
        p: [u, sag(u) - 0.01 - y, lv + 0.282],
        r: [0, n ? -5 : 4, 0],
      });
  }
  hang(6.8, 'M-0.3,0 L0.3,0 L0.29,0.5 Q0,0.56 -0.29,0.5 Z', SKY, -2);
  return [{ u: pu - 0.35, v: pv, r: 1 }, { u: pu + 0.35, v: pv, r: 1 }, post(a, lv), post(b, lv)];
}

/** Funki: practises. The bush on the left was there first. */
function funki(kit, green, glow) {
  const roll = dice(5);
  const [bu, bv] = [-3.35, 1.9];
  for (const [x, y, z, s] of [
    [0, 0.34, 0, 0.62],
    [-0.5, 0.26, 0.12, 0.48],
    [-0.1, 0.62, -0.05, 0.42],
  ])
    green.add(ball(s, s * 0.86, s, 13), LEAF, { p: [bu + x, y, bv + z] });
  green.add(ball(0.2, 0.18, 0.16, 9), LIGHT, { p: [bu - 0.42, 0.62, bv + 0.34] });
  // The other half of it is only twigs, and a little soot.
  for (let n = 0; n < 11; n += 1) {
    const [a, up] = [0.5 + roll() * 1.9, 0.35 + roll() * 0.65];
    const tip = [bu + 0.42 + Math.sin(a) * 0.6, up, bv + Math.cos(a) * 0.5];
    kit.add(limb([bu + 0.3, 0, bv], tip, 0.03, 0.012, 6), COAL);
    if (n % 3 === 0) kit.add(limb(tip, [tip[0] + 0.08, tip[1] + 0.16, tip[2] + 0.05], 0.013, 0.008, 5), COAL);
  }
  kit.add(ball(0.42, 0.24, 0.36, 12), ['#5C6466', '#434A56'], { p: [bu + 0.42, 0.14, bv + 0.05] });
  // three buckets of water, all within reach
  for (const [n, [u, v]] of [
    [-1.95, 2.95],
    [-2.55, 3.2],
    [2.1, 2.6],
  ].entries()) {
    kit.add(
      turned(
        [
          [0.001, 0],
          [0.15, 0],
          [0.2, 0.33],
          [0.215, 0.345],
          [0.2, 0.36],
          [0.185, 0.33],
          [0.178, 0.27],
          [0.001, 0.27],
        ],
        18,
      ),
      n === 1 ? BERRY : TEAL,
      { p: [u, 0, v] },
    );
    kit.add(disc(0.18, 0.004, 18), WATER, { p: [u, 0.285, v] });
    kit.add(
      sweep(
        Array.from({ length: 7 }, (_, i) => [
          u + Math.cos((i / 6) * Math.PI) * 0.205,
          0.33 + Math.sin((i / 6) * Math.PI) * 0.13,
          v + 0.05,
        ]),
        0.011,
        { rows: 10, seg: 5 },
      ),
      STEEL,
    );
  }
  // a stump with candles to practise on. Two of them went well.
  const [su, sv] = [3.35, 2.2];
  kit
    .add(
      turned(
        [
          [0.001, -0.05],
          [0.42, -0.05],
          [0.36, 0.1],
          [0.34, 0.42],
          [0.001, 0.42],
        ],
        16,
      ),
      TIMBER,
      { p: [su, 0, sv] },
    )
    .add(disc(0.31, 0.02, 16), WOOD[2], { p: [su, 0.415, sv] });
  for (const [n, [x, h]] of [
    [-0.17, 0.2],
    [0.02, 0.16],
  ].entries()) {
    const z = sv + (n ? 0.12 : -0.04);
    kit.add(limb([su + x, 0.42, z], [su + x, 0.42 + h, z], 0.036, 0.034, 9), CREAM);
    glow.add(ball(0.024, 0.052, 0.024, 8), ['#FFB02E', '#F7932A', 0, 1], { p: [su + x, 0.42 + h + 0.055, z] });
  }
  kit
    .add(ball(0.1, 0.03, 0.085, 10), CREAM, { p: [su + 0.17, 0.44, sv - 0.05] })
    .add(limb([su + 0.17, 0.45, sv - 0.05], [su + 0.2, 0.5, sv - 0.04], 0.006, 0.005, 4), COAL);
  kit.add(disc(0.62, 0.012, 22), ['#8FA878', '#6F8A66'], { p: [su, 0.004, sv], s: [1, 1, 0.85] });
  return [
    { u: bu, v: bv, r: 0.72 },
    { u: -2.25, v: 3.1, r: 0.45 },
    { u: 2.1, v: 2.6, r: 0.24 },
    { u: su, v: sv, r: 0.42 },
  ];
}

const GARDENS = { bolle, hugo, pixel, bodo, fluffi, funki };

/* ---------------------------------------------------------------- signs */

/** A small board on two legs with a line of text on it. */
export function plaque(text, { x, z, turn = 0 }, { wide = 1.5 } = {}) {
  const kit = new Kit();
  for (const s of [-1, 1]) kit.add(limb([s * wide * 0.3, -0.25, 0], [s * wide * 0.3, 0.68, 0], 0.035, 0.03, 7), TIMBER);
  kit.add(board(wide, 0.36, 0.06, 0.03), WOOD[2], { p: [0, 0.62, 0.02] });
  const g = new THREE.Group();
  const label = sheet(
    wide,
    0.36,
    picture(
      wide,
      0.36,
      (ctx) => {
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#5A3418';
        write(ctx, text, wide / 2, 0.19, 0.17, { most: wide * 0.88, align: 'center' });
      },
      { scale: 220 },
    ),
    { shade: '#C0A890', veil: true },
  );
  label.position.set(0, 0.62, 0.053);
  g.add(kit.mesh([0, 0, 0], VEIL), label);
  g.position.set(x, heightAt(x, z), z);
  g.rotation.y = turn;
  return { group: g, solid: { x, z, r: wide * 0.3 } };
}

/** The gardens of all who have always lived here. The answer has what one bumps into, as terrain.js wants it. */
export function fronts() {
  const group = new THREE.Group();
  const solid = { circles: [], boxes: [] };
  const sway = toon({ wave: 0.2, veil: true, leaf: true, snow: true });
  const light = toon({ veil: true });
  for (const [who, make] of Object.entries(GARDENS)) {
    const { x, z, r } = HOMES[who];
    const [kit, green, glow, cloth] = Array.from({ length: 4 }, () => new Kit());
    const bodies = make(kit, green, glow, cloth);
    const g = new THREE.Group();
    // Beyond the level ground of the house everything follows the slope.
    const base = heightAt(x, z);
    for (const [one, material] of [
      [kit, OPEN],
      [green, sway],
      [glow, light],
      [cloth, light],
    ]) {
      if (!one.parts.length) continue;
      for (const part of one.parts) {
        part.computeBoundingBox();
        const { min, max } = part.boundingBox;
        const [u, v] = [(min.x + max.x) / 2, (min.z + max.z) / 2];
        if (Math.hypot(u, v) > r - 0.4) part.translate(0, heightAt(x + u, z + v) - base, 0);
      }
      g.add(one.mesh([0, 0, 0], material));
    }
    g.position.set(x, base, z);
    group.add(g);
    for (const body of bodies) {
      if (body.box)
        solid.boxes.push({
          place: { x, z, turn: 0 },
          x: body.box[0],
          z: body.box[1],
          w: body.box[2],
          d: body.box[3],
          high: base + 0.6,
        });
      else if (body.sign) {
        const sign = plaque(body.sign, { x: x + body.u, z: z + body.v, turn: body.turn }, { wide: 1.35 });
        group.add(sign.group);
        solid.circles.push(sign.solid);
      } else solid.circles.push({ x: x + body.u, z: z + body.v, r: body.r });
    }
  }
  return { group, solid };
}

/** At every yard where nobody lives yet, a sign at the end of its lane. show(taken): the lots of all who live here. */
export function vacancies() {
  const group = new THREE.Group();
  const signs = YARDS.map(({ x, z }) => plaque('Hier ist noch Platz.', { x: x + 2.6, z: z + 7.1, turn: -0.14 }));
  for (const sign of signs) group.add(sign.group);
  return {
    group,
    show(taken) {
      signs.forEach((sign, i) => (sign.group.visible = !taken.includes(i)));
      return signs.filter(({ group: { visible } }) => visible).map(({ solid }) => solid);
    },
  };
}
