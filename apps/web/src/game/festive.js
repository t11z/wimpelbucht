/*
 * What belongs to the four feasts of the year, as shapes: a maypole, lanterns that swim, kites, and a tree full
 * of lights. The same ones stand small beside a house and big on the beach. Metres; everything stands on y = 0.
 *
 *   colours   names of flower colours, as they were brought: 'red', 'yellow' …
 */
import * as THREE from 'three';
import { ball, band, blend, limb, plate, ring, slab, sweep, turned } from '../kit.js';
import { PETALS, placed } from './flowers.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = () => V(0, 1, 0);
const at = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
const around = (n, fn, off = 0) => {
  for (let i = 0; i < n; i += 1) fn(((i + off) / n) * TAU, i);
};
const [CREAM, BARK, POLE, LEAF, PALE, ROPE, REED, REED2, GOLD, FIR, FIR2, INK] = [
  ['#FFF8EC', '#DDD3E2'],
  ['#A56B42', '#7E4C2A'],
  ['#FFF8EC', '#DDD3E2', 0.1],
  ['#5DBB78', '#3D9467', 0.2],
  ['#8FD67F', '#5CA962', 0.2],
  ['#F1E2BE', '#CDB587'],
  ['#D9C06A', '#B79A45'],
  ['#E6D184', '#C4A650'],
  ['#FFD24A', '#E8A92B', 0.6],
  ['#4BAA80', '#2C8066', 0.1],
  ['#5BBB8C', '#38906F', 0.1],
  ['#33304C', '#211F38', 0.4],
];
/** A colour of a flower as a tone. */
export const petal = (id) => PETALS[id]?.[0] ?? PETALS.red[0];
/** Colours for a number of things. If there are too few of them, they take turns. */
export const shared = (colours, n) =>
  Array.from(
    { length: n },
    (_, i) => colours[i % Math.max(1, colours.length)] ?? ['red', 'yellow', 'pink', 'orange', 'white', 'purple'][i % 6],
  );
/** The same tone, a little lighter. */
const pale = ([a, b, shine = 0], k = 0.3) => [blend(a, '#FFFFFF', k), blend(b, '#FFFFFF', k * 0.8), shine];

/** Stones that hold something upright. */
const rocks = (kit, r, s = 1) =>
  around(
    5,
    (a, i) =>
      kit.add(
        ball((0.075 + (i % 2) * 0.018) * s, 0.055 * s, 0.07 * s, 8),
        [
          ['#C6CBDD', '#9BA3C2'],
          ['#D8D6DC', '#AEABBB'],
        ][i % 2],
        { p: at(a, r, 0.014), r: [0, i * 50, 0] },
      ),
    0.2,
  );

/* ------------------------------------------------------------------ the maypole */

/** A few blossoms and leaves side by side. */
function posy(kit, tone, p, s) {
  placed(
    kit,
    () => {
      for (let k = 0; k < 5; k += 1) kit.add(ball(0.03, 0.03, 0.03, 7), tone, { p: at((k / 5) * TAU, 0.034, 0) });
      kit.add(ball(0.024, 0.026, 0.024, 7), GOLD, { p: [0, 0.012, 0] });
    },
    { p, s },
  );
}
/**
 * tones: one for each ribbon. high: where they are tied. loose: do they hang down by themselves? On the beach
 * somebody holds them. thick: the pole at its foot.
 */
export function maypole(kit, { tones, high = 1.75, loose = true, thick = 0.052, wreath = 0.21 }) {
  const k = wreath / 0.21;
  kit.add(
    turned(
      [
        [0.001, -0.25],
        [thick, -0.25],
        [thick * 0.74, high],
        [thick * 0.6, high + 0.05 * k],
        [0.001, high + 0.05 * k],
      ],
      14,
    ),
    POLE,
  );
  // Two ribbons run up along it, one after the other.
  for (const [n, tone] of [tones[0], tones[1 % tones.length]].entries()) {
    const turns = Math.max(3, Math.round(high * 1.9));
    const points = Array.from({ length: turns * 6 + 1 }, (_, i) => {
      const v = i / (turns * 6);
      return at(v * turns * TAU + n * Math.PI, thick * (1 - 0.26 * v) + 0.004, 0.06 + v * (high - 0.2 * k));
    });
    kit.add(band(points, 0.026 * k ** 0.5, 0.005, UP, { seg: 4, rows: turns * 11 }), tone);
  }
  // The wreath hangs on three cords.
  const low = high - 0.23 * k;
  kit.add(ring(wreath, 0.034 * k, 30, 7), LEAF, { p: [0, low, 0], r: [90, 0, 0] });
  around(3, (a) => kit.add(limb(at(a, 0.02, high), at(a, wreath, low), 0.007 * k, 0.007 * k, 5), ROPE), 0.25);
  around(12, (a, i) => {
    if (i % 2)
      kit.add(ball(0.05 * k, 0.02 * k, 0.03 * k, 7), PALE, {
        p: at(a, wreath + 0.024 * k, low + 0.012),
        r: [20, (a * 180) / Math.PI, 0],
      });
    else posy(kit, tones[(i / 2) % tones.length], at(a, wreath * 1.02, low + 0.034 * k), 0.92 * k);
  });
  // And at the very top a bunch of green, because it used to be a tree.
  for (const [x, y, z, r] of [
    [0, 0.1, 0, 0.07],
    [0.06, 0.055, 0.02, 0.05],
    [-0.05, 0.06, 0.035, 0.052],
    [0.005, 0.06, -0.06, 0.05],
  ])
    kit.add(ball(r * k, r * 0.92 * k, r * k, 10), y > 0.08 ? PALE : LEAF, { p: [x * k, high + y * k, z * k] });
  if (!loose) return kit;
  const down = Math.max(0.2, high * 0.2);
  around(tones.length, (a, i) => {
    const swing = 0.035 * (i % 2 ? 1 : -1);
    const path = [
      at(a, 0.03, high - 0.01),
      at(a, wreath * 0.98, low + 0.05),
      at(a + swing, wreath * 1.2, high * 0.66),
      at(a - swing * 2, wreath * 1.28, high * 0.44),
      at(a + swing * 2.4, wreath * 1.5, down),
    ];
    kit.add(
      band(
        path,
        0.03 * k ** 0.6,
        0.004,
        (p) => V(Math.cos(a) + 0.3 * Math.sin(p.y * 7), 0, -Math.sin(a) + 0.3 * Math.cos(p.y * 7)),
        { seg: 4, rows: 22 },
      ),
      tones[i],
    );
  });
  return kit;
}

/* ------------------------------------------------------------------ lanterns */

/** A lantern of paper: ribs, a painted fish that swims around it, and a cap at each end. It shines after dusk. */
export function paper(kit, tone, r = 0.19, { p = [0, 0, 0], fish = true } = {}) {
  const [a, b] = tone;
  const lit = [a, b, 0.2, -2];
  const fold = [blend(a, b, 0.75), blend(b, '#5A2B4A', 0.14), 0, -2];
  const light = [blend(a, '#FFF6D8', 0.42), blend(b, '#FFF6D8', 0.3), 0.2, -2];
  placed(
    kit,
    () => {
      const ribs = 8;
      const profile = Array.from({ length: ribs * 2 + 1 }, (_, i) => {
        const y = (i / (ribs * 2)) * 2 - 1;
        return [Math.sqrt(1 - (y * 0.87) ** 2) * r * (i % 2 ? 1 : 0.955), r + y * r * 0.93];
      });
      kit.add(turned([[0.001, profile[0][1]], ...profile, [0.001, profile.at(-1)[1]]], 24), (x, y) =>
        Math.abs(y - r) < r * 0.2 ? light : Math.round(((y - r) / (r * 0.93) + 1) * ribs) % 2 ? lit : fold,
      );
      for (const [y, s] of [
        [0.015, 1],
        [r * 2 - 0.015, -1],
      ])
        kit.add(
          turned(
            [
              [0.001, -0.022],
              [r * 0.52, -0.022],
              [r * 0.54, 0],
              [r * 0.5, 0.022],
              [0.001, 0.022],
            ],
            18,
          ),
          BARK,
          { p: [0, y + s * 0.03, 0] },
        );
      if (!fish) return;
      // Painted on it in a hurry, by somebody with eight brushes.
      around(3, (w) =>
        placed(
          kit,
          () => {
            kit.add(ball(r * 0.27, r * 0.15, 0.008, 9), CREAM, { p: [0, r * 1.02, r * 0.985] });
            kit.add(plate(`M0,0 L${-r * 0.2},${-r * 0.13} L${-r * 0.2},${r * 0.13} Z`, 0.006, 0.001, 1), CREAM, {
              p: [-r * 0.2, r * 1.02, r * 0.975],
            });
            kit.add(ball(0.009, 0.011, 0.006, 6), INK, { p: [r * 0.13, r * 1.06, r * 1.015] });
          },
          { turn: w },
        ),
      );
    },
    { p },
  );
  return kit;
}
/** On a raft of reed, so that it can go to sea. */
export function floating(kit, tone, r = 0.21) {
  for (let n = -3; n <= 3; n += 1)
    kit.add(
      limb(
        [n * 0.078, 0.035, -0.29 + Math.abs(n) * 0.022],
        [n * 0.078, 0.035, 0.29 - Math.abs(n) * 0.022],
        0.042,
        0.036,
        7,
      ),
      n % 2 ? REED : REED2,
    );
  for (const z of [-0.15, 0.15]) kit.add(slab(0.52, 0.03, 0.045, 0.012, 0.008, 2, 1), ROPE, { p: [0, 0.075, z] });
  return paper(kit, tone, r, { p: [0, 0.085, 0] });
}
function hook(kit) {
  rocks(kit, 0.085, 0.8);
  kit.add(
    sweep(
      [
        [0, -0.25, 0],
        [-0.025, 0.55, 0.01],
        [0.015, 1.12, 0],
        [0.08, 1.44, 0],
        [0.24, 1.56, 0],
        [0.36, 1.49, 0],
      ],
      [0.042, 0.037, 0.032, 0.027, 0.022, 0.017],
      { rows: 20, seg: 8 },
    ),
    BARK,
  );
}
/** Where the paper hangs on its stick, for whoever lets it swing. */
export const HOOK = [0.35, 1.49, 0];
/** On a crooked stick beside a door. part: only the stick, or only the paper that hangs on it. */
export function lampion(kit, tone, part = null) {
  if (part !== 'paper') hook(kit);
  if (part === 'stick') return kit;
  kit.add(limb([0.35, 1.5, 0], [0.35, 1.36, 0], 0.007, 0.007, 5), ROPE);
  paper(kit, tone, 0.19, { p: [0.35, 0.96, 0] });
  // A tassel, which is there for no reason at all.
  kit.add(ball(0.022, 0.024, 0.022, 8), GOLD, { p: [0.35, 0.925, 0] }).add(
    turned(
      [
        [0.001, 0],
        [0.03, 0],
        [0.016, 0.115],
        [0.001, 0.12],
      ],
      10,
    ),
    pale(tone, 0.12),
    { p: [0.35, 0.795, 0] },
  );
  return kit;
}

/* ------------------------------------------------------------------ kites */

/** Half as wide, how far up and how far down from where the spars cross. */
export const KITE = { wide: 0.44, up: 0.42, down: 0.74, tail: 1.5 };
/** Looks to the front (+z), and the spars cross at the origin. s: how big. */
export function kite(kit, tone, { s = 1 } = {}) {
  const { wide: w, up, down } = KITE;
  const light = pale(tone, 0.34);
  placed(
    kit,
    () => {
      // Four pieces of cloth, two and two alike.
      const cloth = [
        [`M0,0 L0,${-up} L${-w},0 Z`, tone],
        [`M0,0 L${w},0 L0,${-up} Z`, light],
        [`M0,0 L${-w},0 L0,${down} Z`, light],
        [`M0,0 L0,${down} L${w},0 Z`, tone],
      ];
      for (const [d, one] of cloth) kit.add(plate(d, 0.012, 0.002, 1), one);
      kit
        .add(
          sweep(
            [
              [0, up + 0.015, -0.014],
              [0, 0, -0.02],
              [0, -down - 0.015, -0.014],
            ],
            0.013,
            { rows: 6, seg: 6 },
          ),
          BARK,
        )
        .add(
          sweep(
            [
              [-w - 0.015, 0, -0.016],
              [0, 0, -0.03],
              [w + 0.015, 0, -0.016],
            ],
            0.012,
            { rows: 6, seg: 6 },
          ),
          BARK,
        );
      // Whoever flies that high has to look friendly.
      for (const x of [-0.115, 0.115])
        kit
          .add(ball(0.034, 0.043, 0.012, 10), INK, { p: [x, 0.075, 0.012] })
          .add(ball(0.011, 0.013, 0.006, 6), CREAM, { p: [x + 0.011, 0.092, 0.023] });
      for (const x of [-0.2, 0.2])
        kit.add(ball(0.036, 0.024, 0.007, 8), ['#FF8FA8', '#E26D88'], { p: [x, 0.0, 0.012] });
      kit.add(
        sweep(
          [
            [-0.09, -0.02, 0.014],
            [0, -0.075, 0.016],
            [0.09, -0.02, 0.014],
          ],
          0.011,
          { rows: 9, seg: 6 },
        ),
        INK,
      );
    },
    { s },
  );
  return kit;
}
/** Its tail with a bow for every wish. It hangs down from the origin and waves. */
export function streamer(kit, tones, { long = KITE.tail, s = 1 } = {}) {
  const point = (v) => [0.085 * Math.sin(v * 9) * v ** 0.5, -v * long, 0.03 * Math.sin(v * 7 + 1)];
  placed(
    kit,
    () => {
      kit.add(
        sweep(
          Array.from({ length: 12 }, (_, i) => point(i / 11)),
          0.009,
          { rows: 26, seg: 5 },
        ),
        ROPE,
      );
      for (let n = 1; n <= 5; n += 1) {
        const [x, y, z] = point(n / 5);
        for (const side of [-1, 1])
          kit.add(
            plate(`M0,0 L${side * 0.13},-0.055 L${side * 0.13},0.055 Z`, 0.012, 0.002, 1),
            tones[n % tones.length],
            { p: [x, y, z], r: [0, 0, 16 * Math.sin(n * 2.1)] },
          );
        kit.add(ball(0.02, 0.02, 0.016, 7), CREAM, { p: [x, y, z] });
      }
    },
    { s },
  );
  return kit;
}
/** Where the string is wound up: a stick with a lot of thread. */
export function reel(kit, { stake = true } = {}) {
  if (stake) {
    kit.add(
      sweep(
        [
          [0, -0.25, 0],
          [0.01, 0.2, 0],
          [0, 0.42, 0],
        ],
        [0.036, 0.032, 0.028],
        { rows: 6, seg: 8 },
      ),
      BARK,
    );
    rocks(kit, 0.11, 0.9);
  }
  kit.add(
    turned(
      [
        [0.001, 0.2],
        [0.052, 0.21],
        [0.066, 0.25],
        [0.052, 0.29],
        [0.001, 0.3],
      ],
      14,
    ),
    ROPE,
  );
  return kit;
}

/* ------------------------------------------------------------------ the tree */

/** Each tier of branches: where it begins, how far it reaches and how high it is, as shares of the whole. */
const TIERS = [
  [0.02, 0.43, 0.42],
  [0.25, 0.36, 0.38],
  [0.45, 0.28, 0.34],
  [0.63, 0.19, 0.37],
];
/** The side of a tier from its rim to its tip: [share of its width, share of its height]. */
const SIDE = [
  [1, 0.014],
  [0.72, 0.3],
  [0.4, 0.64],
  [0.02, 1],
];
/** How far the tree reaches at this height. */
function reach(y) {
  let most = 0.02;
  for (const [from, r, h] of TIERS) {
    const v = (y - from) / h;
    const n = SIDE.findIndex(([, high]) => high >= v);
    if (v < 0 || n < 0) continue;
    const [[a, low], [b, high]] = [SIDE[Math.max(0, n - 1)], SIDE[n]];
    most = Math.max(most, r * (high > low ? a + ((b - a) * (v - low)) / (high - low) : a));
  }
  return most;
}
/** high: up to the tip, without the star. from: where the lowest branches are. */
export function fir(kit, { high = 1.5, foot = 0.16 }) {
  kit.add(
    turned(
      [
        [0.001, -0.25],
        [0.066 * high, -0.25],
        [0.05 * high, foot + 0.1 * high],
        [0.001, foot + 0.1 * high],
      ],
      12,
    ),
    BARK,
  );
  const tall = high - foot;
  for (const [n, [y, r, h]] of TIERS.entries()) {
    kit.add(
      turned(
        [
          [0.001, 0.03],
          [r * 0.6, -0.012],
          [r * 0.93, -0.02],
          ...SIDE.map(([u, v]) => [r * u, v < 0.1 ? v : h * v]),
        ].map(([u, v]) => [u * tall * 0.94, v * tall]),
        26,
      ),
      n % 2 ? FIR2 : FIR,
      { p: [0, foot + y * tall, 0] },
    );
    // The ends of the branches, a little uneven, like everything that grows by itself.
    const many = 11 - n * 2;
    around(
      many,
      (a, i) =>
        kit.add(
          ball(0.082 * tall * (1 - n * 0.13), 0.045 * tall, 0.075 * tall * (1 - n * 0.13), 8),
          n % 2 ? FIR2 : FIR,
          { p: at(a, r * tall * 0.92, foot + (y + 0.012 + (i % 2) * 0.006) * tall), r: [18, (a * 180) / Math.PI, 0] },
        ),
      n * 0.4,
    );
  }
  return kit;
}
/** Baubles of glass, each with a cap of brass. */
export function baubles(kit, tones, { high = 1.5, foot = 0.16, many = 14, size = 0.055 }) {
  const tall = high - foot;
  const rows = TIERS.map(([y], k) => [y, [0.4, 0.3, 0.2, 0.1][k]]);
  const all = rows.reduce((sum, [, share]) => sum + share, 0);
  let n = 0;
  for (const [k, [y, share]] of rows.entries()) {
    const here = Math.max(2, Math.round((share / all) * many));
    around(
      here,
      (a) => {
        const p = at(a, TIERS[k][1] * tall * 1.02, foot + (y - 0.03) * tall - size * 0.9);
        const [light, dark] = tones[n % tones.length];
        n += 1;
        kit.add(ball(size, size, size, 14), [light, dark, 1.5], { p }).add(
          turned(
            [
              [0.001, 0],
              [size * 0.32, 0],
              [size * 0.3, size * 0.34],
              [0.001, size * 0.36],
            ],
            9,
          ),
          GOLD,
          { p: [p[0], p[1] + size * 0.88, p[2]] },
        );
      },
      0.31 * k + 0.5,
    );
  }
  return kit;
}
/** Where the lights sit, from the bottom to the top, on one long cable. */
export function bulbs({ high = 1.5, foot = 0.16, many = 30, turns = 4.5 }) {
  const tall = high - foot;
  return Array.from({ length: many }, (_, i) => {
    const v = (i + 0.4) / many;
    const y = 0.06 + v * 0.86;
    return at(Math.sqrt(v) * turns * TAU, reach(y) * tall * 0.94 + 0.006, foot + (y + 0.006) * tall);
  });
}
/** A star with five points, thick in the middle. lit: does it shine by itself? */
export function star(kit, { r = 0.13, p = [0, 0, 0], lit = 0 }) {
  const path = Array.from(
    { length: 10 },
    (_, i) =>
      `${i ? 'L' : 'M'}${(Math.sin((i / 10) * TAU) * (i % 2 ? r * 0.46 : r)).toFixed(4)},${(-Math.cos((i / 10) * TAU) * (i % 2 ? r * 0.46 : r)).toFixed(4)}`,
  ).join(' ');
  return kit.add(plate(`${path} Z`, r * 0.3, r * 0.1, 1), ['#FFE27A', '#F4B63A', 0.7, lit], { p });
}

/* ------------------------------------------------------------------ small ones, for beside a door and for the store */

/** tone: one tone of paint, if somebody has painted it. */
const MIX = ['red', 'yellow', 'pink', 'white', 'orange', 'purple'].map(petal);
const three = (tone) => (tone ? [tone, CREAM, pale(tone, 0.42)] : MIX);
export const SMALL = {
  maypole: (kit, tone) => {
    rocks(kit, 0.12);
    return maypole(kit, { tones: tone ? [...three(tone), ...three(tone)] : MIX });
  },
  lampion: (kit, tone, part) => lampion(kit, tone ?? petal('orange'), part),
  startree(kit, tone) {
    const size = { high: 1.62, foot: 0.3 };
    // It stands in a pail, wrapped in a blanket, as was agreed.
    kit.add(
      turned(
        [
          [0.001, -0.1],
          [0.17, -0.1],
          [0.215, 0.2],
          [0.23, 0.215],
          [0.215, 0.235],
          [0.19, 0.215],
          [0.001, 0.2],
        ],
        20,
      ),
      tone ?? petal('red'),
    );
    kit.add(ring(0.206, 0.018, 24, 6), CREAM, { p: [0, 0.13, 0], r: [90, 0, 0] });
    fir(kit, size);
    baubles(kit, three(tone), { ...size, many: 12, size: 0.045 });
    for (const p of bulbs({ ...size, many: 22 }))
      kit.add(ball(0.019, 0.019, 0.019, 6), ['#FFE9A8', '#FFC95C', 0.2, -1], { p });
    return star(kit, { r: 0.12, p: [0, size.high + 0.06, 0], lit: -1 });
  },
};
