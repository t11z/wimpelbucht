/*
 * Everything that has to do with eating, to look at: five vegetables as they grow in the garden and as they
 * lie in the store, their seeds, and the dishes in what they are served in. Metres; y = 0 is what it stands on.
 */
import * as THREE from 'three';
import { ball, band, ink, limb, plate, put, ring, slab, sweep, turned } from '../kit.js';
import { art } from '../packs/art.js';
import { toneOf } from '../packs/draw.js';
import { paperBag, placed } from './flowers.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

const POTATO = ['#DDB277', '#B4864C', 0.2];
const PEA = ['#8FD665', '#57A347', 0.6];
const POD = ['#63BC57', '#3D8E44', 0.4];
const TOMATO = ['#F2503F', '#BF2E33', 0.9];
const GREEN = ['#A9D36A', '#74A544', 0.7];
const PUMPKIN = ['#F7953B', '#D0651F', 0.5];
const RIB = ['#EE7F2A', '#BE5418', 0.4];
const KALE = ['#3F9C74', '#256D57', 0.2];
const FRILL = ['#74C795', '#43956D', 0.2];
const LEAF = ['#5DBB78', '#3D9467', 0.2];
const PALE = ['#7BCB8B', '#4DA26F', 0.2];
const TURNING = ['#C6D06A', '#98A347', 0.2];
const STEM = ['#6CC07A', '#43905E'];
const STICK = ['#D3985C', '#A8703E'];
const IRON = ['#59608C', '#3A3F66', 0.7];
const CREAM = ['#FFF8EC', '#E4D6BE', 0.4];
const PLATE = ['#F4F7FF', '#CFD8EE', 0.4];
const CRUST = ['#EDB566', '#CB8A3F', 0.2];
const BROWN = ['#B9793F', '#8A5328', 0.4];
const RED = ['#D8344E', '#A01F3E', 1];
const WOOD = ['#DDA56A', '#B87F4A'];
const TIMBER = ['#A56B42', '#7A4A2B'];

export const VEGETABLES = ['potato', 'pea', 'tomato', 'pumpkin', 'kale'];
/** What a thing does to the colour of the pot, and what of it swims on top: [light, shade]. */
export const JUICE = {
  rhubarb: ['#EE8398', '#C95874'],
  berry: ['#7E55AE', '#54377F'],
  rosehip: ['#E2523E', '#B0332F'],
  potato: ['#F3D791', '#D1AB5C'],
  pea: ['#8DCB62', '#5C9A44'],
  tomato: ['#EE5E40', '#BC3830'],
  pumpkin: ['#F7A03E', '#D0701F'],
  kale: ['#5AA873', '#37795A'],
  nut: ['#C98F56', '#94602F'],
  coconut: ['#FFF3DC', '#DECBA6'],
};

/* ------------------------------------------------------------------ the vegetables themselves */

export const tuber = (kit, [x, y, z], [a, b, c], turn = 0, tone = POTATO) => {
  kit.add(ball(a, b, c, 14), tone, { p: [x, y, z], r: [0, turn, 0] });
  for (const [u, v] of [
    [0.5, 0.2],
    [-0.42, 0.42],
  ]) {
    const w = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const [px, pz] = [u * a, w * c];
    const [s, k] = [Math.sin(turn * RAD), Math.cos(turn * RAD)];
    kit.add(ball(0.011, 0.007, 0.011, 5), ['#A87A42', '#84592C'], {
      p: [x + px * k + pz * s, y + v * b, z - px * s + pz * k],
    });
  }
};
/** A pumpkin: eight fat ribs around a middle, and a stalk. lid: only its upper end. */
function pumpkin(kit, r, { p = [0, 0, 0], tones = [PUMPKIN, RIB], stalk = true, n = 8, seg = 10 } = {}) {
  placed(
    kit,
    () => {
      for (let i = 0; i < n; i += 1)
        kit.add(
          ball(r * 0.42, r * 0.78, r * 0.52, seg)
            .translate(0, r * 0.76, r * 0.5)
            .rotateY((i / n) * TAU),
          tones[i % 2],
        );
      if (stalk)
        kit.add(
          sweep(
            [
              [0, r * 1.38, 0],
              [r * 0.04, r * 1.62, 0],
              [r * 0.2, r * 1.78, r * 0.05],
            ],
            [r * 0.13, r * 0.09, r * 0.1],
            { rows: 6, seg: 7 },
          ),
          POD,
        );
    },
    { p },
  );
}
/** A tomato with its little star. */
export function tomato(kit, r, p, tone = TOMATO, seg = 12) {
  kit.add(ball(r, r * 0.86, r, seg), tone, { p });
  for (let i = 0; i < 5; i += 1)
    kit.add(
      ball(r * 0.13, r * 0.06, r * 0.34, 5)
        .translate(0, 0, r * 0.3)
        .rotateX(0.24)
        .rotateY((i / 5) * TAU)
        .translate(p[0], p[1] + r * 0.84, p[2]),
      POD,
    );
  kit.add(limb([p[0], p[1] + r * 0.8, p[2]], [p[0] + r * 0.1, p[1] + r * 1.2, p[2]], r * 0.07, r * 0.06, 5), POD);
}
/** A pod that lies open: five peas in it. */
export function pod(kit, { p, turn = 0, tip = 0, s = 1, open = true }) {
  placed(
    kit,
    () => {
      kit.add(
        sweep(
          [
            [-0.24, 0.05, 0],
            [-0.12, 0.012, 0],
            [0, 0, 0],
            [0.12, 0.012, 0],
            [0.24, 0.05, 0],
          ],
          [0.012, 0.052, 0.062, 0.052, 0.01],
          { rows: 14, seg: 10, flat: open ? 0.62 : 0.9 },
        ),
        POD,
      );
      if (open)
        for (let i = 0; i < 5; i += 1)
          kit.add(ball(0.042 - Math.abs(i - 2) * 0.005, undefined, undefined, 10), PEA, {
            p: [(i - 2) * 0.077, 0.042 + Math.abs(i - 2) * 0.007, 0],
          });
      kit.add(
        sweep(
          [
            [0.23, 0.045, 0],
            [0.28, 0.07, 0],
            [0.31, 0.06, 0.02],
          ],
          [0.012, 0.009, 0.007],
          { rows: 5, seg: 5 },
        ),
        STEM,
      );
    },
    { p, tip, turn: turn * RAD, s },
  );
}
/** A leaf of kale: a dark middle and a frill all around. */
function curl(kit, [x, y, z], turn, rise, long, { frills = 5 } = {}) {
  const made = [];
  const wide = long * 0.42;
  made.push([ball(wide, long * 0.07, long * 0.6, 7).translate(0, 0, long * 0.6), KALE]);
  for (let i = 0; i < frills; i += 1) {
    const a = ((i / (frills - 1)) * 1.5 - 0.75) * Math.PI;
    made.push([
      ball(long * 0.17, long * 0.12, long * 0.17, 6).translate(
        Math.sin(a) * wide * 0.96,
        long * (i % 2 ? 0.07 : 0.02),
        long * 0.66 + Math.cos(a) * long * 0.48,
      ),
      FRILL,
    ]);
  }
  for (const [geometry, tone] of made)
    kit.add(
      geometry
        .rotateX(-rise * RAD)
        .rotateY(turn)
        .translate(x, y, z),
      tone,
    );
}

/* ------------------------------------------------------------------ in the garden */

const pad = (kit, [x, y, z], turn, rise, w, long, tone = LEAF) =>
  kit.add(
    ball(w, 0.012, long, 6)
      .translate(0, 0, long * 0.9)
      .rotateX(-rise * RAD)
      .rotateY(turn)
      .translate(x, y, z),
    tone,
  );
const blossom = (kit, p, tone, r = 0.026) => {
  for (let i = 0; i < 5; i += 1)
    kit.add(
      ball(r * 0.6, r * 0.3, r * 0.8, 5)
        .translate(0, 0, r * 0.8)
        .rotateX(-0.5)
        .rotateY((i / 5) * TAU)
        .translate(...p),
      tone,
    );
  kit.add(ball(r * 0.42, undefined, undefined, 5), ['#FFD24A', '#E0A21F', 0.3], { p: [p[0], p[1] + r * 0.3, p[2]] });
};
const PLANTS = {
  potato(kit, stage) {
    const [many, reach, high] = [
      [4, 0.09, 0.06],
      [9, 0.15, 0.14],
      [14, 0.19, 0.24],
      [14, 0.2, 0.23],
    ][stage - 1];
    if (stage > 1) kit.add(ball(0.24, 0.07, 0.17, 12), ['#8A5F43', '#6A4530'], { p: [0, 0.01, 0] });
    for (let i = 0; i < many; i += 1) {
      const k = i / many;
      pad(
        kit,
        [Math.sin(i * 2.4) * reach * 0.3, 0.03 + high * (0.25 + 0.75 * k), Math.cos(i * 2.4) * reach * 0.3],
        i * 2.4,
        6 + 46 * k,
        0.034 + reach * 0.2,
        0.05 + reach * 0.42,
        stage > 3 && i % 3 === 0 ? TURNING : i % 2 ? PALE : LEAF,
      );
    }
    if (stage > 2)
      for (const [x, y, z] of [
        [-0.06, 0.32, 0.03],
        [0.07, 0.36, -0.01],
        [0.02, 0.3, 0.1],
      ].slice(0, stage > 3 ? 1 : 3))
        blossom(kit, [x, y, z], ['#F1E4FF', '#C3A9E6', 0.2]);
    if (stage > 3)
      for (const [x, z, a, b, turn] of [
        [-0.15, 0.13, 0.062, 0.05, 20],
        [0.02, 0.18, 0.07, 0.055, -30],
        [0.17, 0.11, 0.058, 0.046, 60],
      ])
        tuber(kit, [x, 0.052, z], [a, b, b], turn);
  },
  pea(kit, stage) {
    const high = 0.86;
    for (const [n, a] of [0.3, 2.4, 4.5].entries())
      kit.add(
        limb(
          [Math.sin(a) * 0.17, -0.05, Math.cos(a) * 0.17],
          [Math.sin(a + 3.1) * 0.035, high + n * 0.02, Math.cos(a + 3.1) * 0.035],
          0.012,
          0.01,
          6,
        ),
        STICK,
      );
    kit.add(ring(0.034, 0.012, 12, 5), CREAM, { p: [0, high - 0.09, 0], r: [90, 0, 0] });
    const top = [0.16, 0.4, 0.74, 0.76][stage - 1];
    const at = (t, off = 0) => {
      const a = 0.3 + t * 9.4;
      const r = 0.16 * (1 - (t * top) / high) + 0.034 + off;
      return [Math.sin(a) * r, t * top, Math.cos(a) * r, a];
    };
    kit.add(
      sweep(
        Array.from({ length: 12 }, (_, i) => at(i / 11).slice(0, 3)),
        0.011,
        { rows: 30, seg: 5 },
      ),
      STEM,
    );
    const many = [3, 7, 12, 11][stage - 1];
    for (let i = 0; i < many; i += 1) {
      const [x, y, z, a] = at((i + 0.7) / many);
      for (const side of [-0.7, 0.7]) pad(kit, [x, y, z], a + side, 22, 0.034, 0.05, i % 2 ? PALE : LEAF);
    }
    if (stage === 3)
      for (const t of [0.38, 0.62, 0.84]) blossom(kit, at(t, 0.04).slice(0, 3), ['#FFFDF6', '#D9DDF0', 0.2], 0.03);
    if (stage > 3)
      for (const t of [0.24, 0.42, 0.55, 0.7, 0.86]) {
        const [x, y, z, a] = at(t, 0.035);
        placed(
          kit,
          () =>
            kit.add(
              sweep(
                [
                  [0, 0.03, 0],
                  [0, -0.02, 0.012],
                  [0, -0.11, 0.016],
                  [0, -0.17, 0.004],
                ],
                [0.007, 0.024, 0.027, 0.006],
                { rows: 8, seg: 7, flat: 0.7 },
              ),
              PEA,
            ),
          { p: [x, y, z], turn: a, s: 1.05 },
        );
      }
  },
  tomato(kit, stage) {
    const high = [0.2, 0.42, 0.7, 0.74][stage - 1];
    if (stage > 1) kit.add(limb([0.03, -0.05, -0.02], [0.03, 0.88, -0.02], 0.016, 0.014, 7), STICK);
    kit.add(
      sweep(
        [
          [0, -0.03, 0.01],
          [0.012, high * 0.5, 0.012],
          [0, high, 0],
        ],
        [0.018, 0.016, 0.01],
        { rows: 7, seg: 6 },
      ),
      STEM,
    );
    if (stage > 2)
      for (const y of [0.32, 0.6]) kit.add(ring(0.032, 0.007, 10, 5), CREAM, { p: [0.018, y, -0.004], r: [90, 0, 0] });
    const many = [3, 5, 8, 8][stage - 1];
    for (let i = 0; i < many; i += 1) {
      const y = high * (0.24 + (0.76 * i) / many);
      const turn = i * 2.4 + 0.5;
      const long = 0.05 + 0.045 * Math.min(stage, 3) * (1 - 0.35 * (i / many));
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      kit.add(limb([0, y, 0], [s * long * 1.1, y + long * 0.4, c * long * 1.1], 0.008, 0.006, 5), STEM);
      for (const [a, w] of [
        [-0.9, 0.7],
        [0.9, 0.7],
        [0, 1],
      ])
        pad(
          kit,
          [s * long * 0.8, y + long * 0.3, c * long * 0.8],
          turn + a,
          8,
          long * 0.3 * w,
          long * 0.5 * w,
          i % 2 ? PALE : LEAF,
        );
    }
    if (stage < 3) return;
    const ripe = stage > 3;
    for (const [x, y, z, r] of [
      [-0.09, 0.3, 0.08, 0.05],
      [0.1, 0.36, 0.07, 0.054],
      [0.0, 0.52, 0.1, 0.05],
      [-0.1, 0.52, -0.04, 0.044],
      [0.09, 0.2, 0.1, 0.05],
    ]) {
      kit.add(limb([0, y + 0.07, 0], [x, y + r * 0.9, z], 0.007, 0.006, 5), STEM);
      if (ripe) tomato(kit, r * 1.1, [x, y, z], TOMATO, 9);
      else kit.add(ball(r * 0.62, undefined, undefined, 7), GREEN, { p: [x, y + r * 0.4, z] });
    }
  },
  pumpkin(kit, stage) {
    const reach = [0.08, 0.16, 0.22, 0.24][stage - 1];
    const many = [2, 4, 6, 6][stage - 1];
    if (stage > 1)
      kit.add(
        sweep(
          [
            [-reach * 0.8, 0.03, -0.05],
            [-0.04, 0.05, -0.07],
            [0.1, 0.04, -0.02],
            [reach, 0.035, 0.06],
          ],
          0.015,
          { rows: 16, seg: 6 },
        ),
        STEM,
      );
    for (let i = 0; i < many; i += 1) {
      const a = i * 2.4 + 0.9;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const y = 0.08 + 0.028 * stage + 0.03 * (i % 2);
      const [x, z] = [s * reach * 0.72, c * reach * 0.6 - 0.02];
      kit.add(limb([x * 0.5, 0.01, z * 0.5], [x, y, z], 0.01, 0.009, 5), STEM);
      const w = 0.05 + 0.014 * stage;
      for (const turn of [-1.25, -0.42, 0.42, 1.25])
        pad(kit, [x, y, z], a + turn, 4, w * 0.62, w * 0.66, i % 2 ? PALE : LEAF);
    }
    if (stage === 3) {
      pumpkin(kit, 0.075, { p: [0.04, 0.01, 0.12], tones: [GREEN, ['#8FC257', '#5F963A', 0.6]], seg: 7 });
      blossom(kit, [-0.13, 0.12, 0.13], ['#FFC93C', '#E99A1E', 0.3], 0.044);
    }
    if (stage > 3) pumpkin(kit, 0.17, { p: [0.01, 0.0, 0.08], seg: 9 });
  },
  kale(kit, stage) {
    const [rings, long] = [
      [[4], 0.07],
      [[5, 3], 0.12],
      [[6, 5, 3], 0.16],
      [[7, 6, 4], 0.19],
    ][stage - 1];
    kit.add(limb([0, -0.03, 0], [0, 0.05 + long * 0.9, 0], 0.03 + long * 0.08, 0.026, 7), ['#B9D98E', '#8CB266']);
    for (const [n, many] of rings.entries())
      for (let i = 0; i < many; i += 1)
        curl(
          kit,
          [0, 0.03 + long * (0.24 + n * 0.36), 0],
          (i / many) * TAU + n * 0.5,
          18 + n * 27,
          long * (1 - n * 0.14),
          { frills: stage > 2 ? 5 : 4 },
        );
  },
};
/** A vegetable as it stands in its bed. stage: 0 has just been planted, 4 can be picked. */
export function growFood(kit, plant, stage) {
  if (stage < 1) {
    for (const s of [-1, 1]) pad(kit, [0, 0.03, 0], s * 1.4 + 0.3, 24, 0.026, 0.032, PALE);
    kit.add(limb([0, -0.03, 0], [0, 0.035, 0], 0.008, 0.006, 5), STEM);
    return kit;
  }
  PLANTS[plant](kit, Math.min(4, stage));
  return kit;
}

/* ------------------------------------------------------------------ what a dish is served in */

const plateful = (kit, wide = 0.44, tone = PLATE) =>
  kit.add(
    turned(
      [
        [0, 0],
        [wide * 0.6, 0],
        [wide, 0.05],
        [wide, 0.075],
        [wide * 0.62, 0.035],
        [0, 0.035],
      ],
      34,
    ),
    tone,
  );
/** A jar with a cloth over its lid. */
function jar(kit, fill, cloth) {
  kit.add(
    turned(
      [
        [0, 0],
        [0.22, 0],
        [0.25, 0.03],
        [0.25, 0.36],
        [0.2, 0.43],
        [0.2, 0.46],
        [0, 0.46],
      ],
      30,
    ),
    fill,
  );
  kit.add(
    turned(
      [
        [0.253, 0.355],
        [0.258, 0.37],
        [0.208, 0.44],
        [0.2, 0.44],
      ],
      30,
    ),
    ['#E4F4FB', '#B9D9EA', 1],
  );
  kit.add(
    turned(
      [
        [0, 0.47],
        [0.222, 0.462],
        [0.286, 0.386],
        [0.3, 0.39],
        [0.232, 0.475],
        [0.225, 0.51],
        [0.17, 0.555],
        [0, 0.565],
      ],
      24,
    ),
    cloth,
  );
  kit.add(ring(0.232, 0.018, 28, 7), CREAM, { p: [0, 0.474, 0], r: [90, 0, 0] });
  kit.add(slab(0.26, 0.17, 0.03, 0.03, 0.012, 3, 2), CREAM, { p: [0, 0.19, 0.246] });
  for (const [x, z] of [
    [-0.12, 0.08],
    [0.1, 0.1],
    [0.02, -0.12],
    [0.13, -0.06],
    [-0.05, 0.02],
  ])
    kit.add(ball(0.026, 0.012, 0.026, 6), CREAM, { p: [x, 0.557 - (x * x + z * z) * 0.5, z] });
}
/** A pot with two handles. fill: its soup. on: puts something on top of it, at the height of y = 0. */
function pot(kit, tone, fill, on = () => {}, { low = false } = {}) {
  const h = low ? 0.26 : 0.34;
  kit.add(
    turned(
      [
        [0, 0],
        [0.24, 0],
        [0.31, 0.06],
        [0.33, h - 0.02],
        [0.355, h],
        [0.35, h + 0.03],
        [0.305, h + 0.02],
        [0.295, h - 0.05],
        [0, h - 0.05],
      ],
      34,
    ),
    tone,
  );
  kit.add(
    turned(
      [
        [0.302, h - 0.035],
        [0.2, h - 0.026],
        [0, h - 0.022],
      ],
      30,
    ),
    fill,
  );
  for (const s of [-1, 1])
    kit.add(
      sweep(
        [
          [s * 0.315, h - 0.1, -0.09],
          [s * 0.42, h - 0.07, -0.07],
          [s * 0.42, h - 0.07, 0.07],
          [s * 0.315, h - 0.1, 0.09],
        ],
        0.026,
        { rows: 14, seg: 8 },
      ),
      tone,
    );
  placed(kit, () => on(kit), { p: [0, h - 0.024, 0] });
}
/** A ladle that leans in a pot. */
const ladle = (kit, turn = 0.6) =>
  kit.add(limb([0, -0.06, 0], [Math.sin(turn) * 0.34, 0.34, -Math.cos(turn) * 0.2], 0.022, 0.026, 8), WOOD);
const swirl = (kit, tone, r = 0.17) =>
  kit.add(
    sweep(
      Array.from({ length: 15 }, (_, i) => [
        Math.sin(i * 0.62) * r * (1 - i / 17),
        0.008,
        Math.cos(i * 0.62) * r * (1 - i / 17),
      ]),
      [0.012, 0.02, 0.012],
      { rows: 40, seg: 6, flat: 0.5 },
    ),
    tone,
  );
const sprig = (kit, [x, y, z], turn = 0) => {
  for (const a of [-0.8, 0, 0.8])
    kit.add(
      ball(0.026, 0.01, 0.05, 6)
        .translate(0, 0, 0.05)
        .rotateX(-0.4)
        .rotateY(turn + a)
        .translate(x, y, z),
      POD,
    );
};
/** Things in a heap: [x, z] at the height a round heap has there. */
const heap = (n, r, high, turn = 2.4) =>
  Array.from({ length: n }, (_, i) => {
    const far = r * Math.sqrt((i + 0.3) / n);
    return [Math.sin(i * turn) * far, high * (1 - (far / r) ** 2), Math.cos(i * turn) * far, i];
  });
const dice = (kit, tone, spots, a = 0.034) => {
  for (const [x, y, z, n] of spots)
    kit.add(
      put(slab(a * 2, a * 1.5, a * 2, a * 0.4, a * 0.3, 2, 1), { p: [x, y, z], r: [n * 23, n * 61, n * 17] }),
      tone,
    );
};

/** Everything edible that can lie in the store. goods.js makes the others. */
export const FOOD = {
  potato(kit) {
    tuber(kit, [-0.17, 0.15, 0.04], [0.21, 0.15, 0.15], 24);
    tuber(kit, [0.2, 0.13, 0.06], [0.18, 0.13, 0.14], -36, ['#D4A566', '#A97B42', 0.2]);
    tuber(kit, [0.02, 0.34, 0], [0.2, 0.14, 0.14], 8, ['#E5BE86', '#BC9056', 0.2]);
  },
  pea(kit) {
    pod(kit, { p: [0, 0.06, 0.14], turn: 14, tip: 12, s: 1.5 });
    pod(kit, { p: [0.04, 0.1, -0.12], turn: -24, tip: -8, s: 1.35, open: false });
    for (const [x, z] of [
      [-0.33, 0.3],
      [0.36, 0.28],
    ])
      kit.add(ball(0.056, undefined, undefined, 12), PEA, { p: [x, 0.056, z] });
  },
  tomato(kit) {
    tomato(kit, 0.21, [-0.17, 0.18, 0.02], TOMATO, 20);
    tomato(kit, 0.18, [0.2, 0.155, 0.09], ['#F56549', '#C73E37', 0.9], 20);
  },
  pumpkin(kit) {
    pumpkin(kit, 0.34, { seg: 18 });
    kit.add(
      sweep(
        [
          [0.05, 0.56, 0.02],
          [0.2, 0.6, 0.1],
          [0.24, 0.52, 0.22],
          [0.32, 0.54, 0.24],
        ],
        [0.012, 0.01, 0.006],
        { rows: 16, seg: 6 },
      ),
      STEM,
    );
  },
  kale(kit) {
    kit.add(limb([0, 0, 0], [0, 0.2, 0], 0.075, 0.09, 12), ['#CBE3A0', '#9BBE72']);
    for (const [n, many] of [8, 7, 5, 3].entries())
      for (let i = 0; i < many; i += 1)
        curl(kit, [0, 0.13 + n * 0.055, 0], (i / many) * TAU + n * 0.4, 14 + n * 21, 0.31 - n * 0.02, { frills: 6 });
  },
  seedpotato(kit) {
    tuber(kit, [-0.16, 0.14, 0.03], [0.2, 0.14, 0.15], 18);
    tuber(kit, [0.18, 0.12, 0.07], [0.17, 0.12, 0.13], -30, ['#D4A566', '#A97B42', 0.2]);
    for (const [x, y, z, a, h] of [
      [-0.27, 0.24, 0.03, -34, 0.07],
      [-0.15, 0.275, 0.05, 8, 0.1],
      [0.12, 0.23, 0.07, -16, 0.06],
      [0.25, 0.2, 0.09, 30, 0.08],
    ]) {
      const top = [x + Math.sin(a * RAD) * h, y + h, z];
      kit
        .add(limb([x, y - 0.02, z], top, 0.026, 0.017, 7), ['#C9A2E0', '#9A74B8', 0.2])
        .add(ball(0.03, 0.026, 0.03, 7), PEA, { p: top });
    }
  },
  peaseed(kit) {
    paperBag(kit, ['#7FC463', '#579C48']);
    pod(kit, { p: [0, 0.27, 0.075], tip: 90, turn: 0, s: 0.62 });
    for (const [x, z] of [
      [0.25, 0.14],
      [0.16, 0.23],
      [0.3, 0.24],
      [0.06, 0.27],
    ])
      kit.add(ball(0.032, undefined, undefined, 8), ['#C7D98A', '#99AC5C', 0.3], { p: [x, 0.032, z] });
  },
  tomatoseed(kit) {
    paperBag(kit, ['#F0604C', '#C13B39']);
    kit.add(ball(0.09, 0.08, 0.02, 14), TOMATO, { p: [0, 0.27, 0.068] });
    for (let i = 0; i < 5; i += 1)
      kit.add(
        ball(0.013, 0.036, 0.008, 5)
          .translate(0, 0.03, 0)
          .rotateZ(((i - 2) / 5) * 4.4)
          .translate(0, 0.335, 0.084),
        POD,
      );
    for (const [x, z] of [
      [0.25, 0.13],
      [0.17, 0.22],
      [0.29, 0.23],
      [0.09, 0.26],
    ])
      kit.add(ball(0.022, 0.012, 0.03, 7), ['#F1DDA8', '#CDB273', 0.2], { p: [x, 0.014, z], r: [0, x * 400, 0] });
  },
  pumpkinseed(kit) {
    for (const [x, y, z, turn, lean, s] of [
      [-0.15, 0.24, 0, 0, 12, 1],
      [0.17, 0.2, 0.07, 0, -16, 0.86],
    ])
      placed(
        kit,
        () => {
          kit.add(
            plate('M0,-0.24 C0.17,-0.1 0.2,0.12 0,0.23 C-0.2,0.12 -0.17,-0.1 0,-0.24 Z', 0.09, 0.03, 12),
            ['#FFF3D2', '#DEC48C', 0.4],
            { r: [0, 0, lean] },
          );
          kit.add(
            plate('M0,-0.15 C0.1,-0.06 0.12,0.08 0,0.15 C-0.12,0.08 -0.1,-0.06 0,-0.15 Z', 0.02, 0.008, 10),
            ['#F4DFAA', '#CDAE70', 0.3],
            { p: [0, 0, 0.048], r: [0, 0, lean] },
          );
        },
        { p: [x, y, z], tip: -14, turn, s },
      );
  },
  kaleseed(kit) {
    paperBag(kit, ['#4FA67C', '#2F7A5C']);
    placed(
      kit,
      () => {
        for (let i = 0; i < 6; i += 1) curl(kit, [0, 0, 0], (i / 6) * TAU, 12, 0.105, { frills: 4 });
      },
      { p: [0, 0.27, 0.07], tip: 84 },
    );
    for (const [x, z] of [
      [0.25, 0.13],
      [0.18, 0.22],
      [0.29, 0.22],
      [0.1, 0.26],
      [0.22, 0.3],
    ])
      kit.add(ball(0.02, undefined, undefined, 7), ['#5C4C46', '#3B2F2C', 0.4], { p: [x, 0.02, z] });
  },

  rhubarbjam: (kit) => jar(kit, ['#F28AA0', '#CB5874', 1], ['#7CC98C', '#4D9C68']),
  berryjam: (kit) => jar(kit, ['#75509F', '#4C3374', 1], ['#F0A3C2', '#CE6F98']),
  rosehipjam: (kit) => jar(kit, ['#E85A3A', '#B4382B', 1], ['#7FA8EE', '#4E78C4']),

  peasoup: (kit) =>
    pot(kit, ['#F2F4FF', '#C4CCE8', 0.6], ['#A4D06C', '#75A548', 0.4], () => {
      for (const [x, , z] of heap(9, 0.2, 0)) kit.add(ball(0.034, 0.026, 0.034, 8), PEA, { p: [x, 0.008, z] });
      sprig(kit, [0.02, 0.03, 0.05], 0.6);
    }),
  tomatosoup: (kit) =>
    pot(kit, ['#5AA9E6', '#3678BC', 0.6], ['#F4694A', '#C8403A', 0.5], () => {
      swirl(kit, CREAM);
      sprig(kit, [-0.02, 0.02, 0], -0.7);
    }),
  pumpkinsoup: (kit) =>
    pot(kit, ['#3FB3A6', '#288479', 0.6], ['#FBAE47', '#DA7E24', 0.5], () => {
      swirl(kit, CREAM, 0.13);
      for (const [x, , z, n] of heap(7, 0.23, 0, 2.1))
        kit.add(ball(0.02, 0.012, 0.034, 6), ['#7DB45C', '#4F8A42', 0.3], { p: [x, 0.012, z], r: [0, n * 70, 0] });
    }),
  kalestew: (kit) =>
    pot(kit, ['#D9685A', '#A94240', 0.6], KALE, () => {
      for (const [x, y, z, n] of heap(17, 0.27, 0.07))
        kit.add(ball(0.07, 0.045, 0.07, 8), n % 3 ? KALE : FRILL, { p: [x, y, z] });
      dice(kit, ['#F6DD97', '#D0AC5C', 0.2], heap(5, 0.18, 0.13, 2.9), 0.036);
    }),
  curry: (kit) =>
    pot(kit, IRON, ['#FFC943', '#DE9626', 0.5], () => {
      dice(kit, ['#F79A3E', '#CF6B22', 0.3], heap(6, 0.22, 0.03, 2.7), 0.036);
      for (const [x, y, z] of heap(5, 0.19, 0.03, 3.6))
        kit.add(ball(0.032, undefined, undefined, 8), PEA, { p: [x + 0.03, y, z - 0.04] });
      kit.add(
        sweep(
          [
            [-0.1, 0.03, 0.06],
            [-0.03, 0.05, 0.1],
            [0.05, 0.03, 0.09],
          ],
          [0.012, 0.03, 0.01],
          { rows: 8, seg: 7, flat: 0.6 },
        ),
        CREAM,
      );
      sprig(kit, [0.08, 0.05, -0.08], 2);
    }),
  stew: (kit) =>
    pot(kit, ['#8C78D8', '#5E4CA6', 0.6], ['#E8A95C', '#BB7634', 0.4], () => {
      dice(kit, ['#F79A3E', '#CF6B22', 0.3], heap(5, 0.22, 0.03, 2.7), 0.036);
      dice(kit, ['#F6DD97', '#D0AC5C', 0.2], heap(5, 0.2, 0.035, 3.7), 0.038);
      for (const [x, y, z] of heap(6, 0.23, 0.02, 4.4))
        kit.add(ball(0.03, undefined, undefined, 8), PEA, { p: [x, y, z] });
      ladle(kit);
    }),
  surprise: (kit) =>
    pot(kit, ['#FFC93C', '#DE9A20', 0.6], ['#B79BE6', '#8567BE', 0.6], () => {
      for (const [i, [x, z, r]] of [
        [-0.12, 0.08, 0.05],
        [0.1, 0.12, 0.036],
        [0.14, -0.08, 0.045],
        [-0.05, -0.14, 0.034],
        [0.01, 0.0, 0.028],
      ].entries())
        kit.add(ball(r, r * 0.8, r, 10), i % 2 ? ['#F4A6D0', '#CB74A4', 0.8] : ['#8FE0D4', '#58B2A6', 0.8], {
          p: [x, 0.01, z],
        });
      // Somebody has put a question mark on it, just to be honest.
      kit.add(
        sweep(
          [
            [-0.075, 0.15, 0],
            [-0.05, 0.22, 0],
            [0.03, 0.235, 0],
            [0.07, 0.18, 0],
            [0.02, 0.12, 0],
            [0, 0.07, 0],
          ].map(([x, y]) => [x, y - 0.3, 0.345]),
          0.017,
          { rows: 26, seg: 7 },
        ),
        CREAM,
      );
      kit.add(ball(0.022, undefined, 0.016, 8), CREAM, { p: [0, -0.28, 0.335] });
    }),
  friedpotatoes(kit) {
    kit.add(
      turned(
        [
          [0, 0],
          [0.32, 0],
          [0.38, 0.1],
          [0.375, 0.115],
          [0.33, 0.04],
          [0, 0.035],
        ],
        36,
      ),
      IRON,
    );
    kit.add(
      sweep(
        [
          [0.34, 0.09, 0.16],
          [0.48, 0.13, 0.24],
          [0.68, 0.15, 0.34],
        ],
        [0.03, 0.034, 0.04],
        { rows: 10, seg: 9 },
      ),
      TIMBER,
    );
    for (const [x, y, z, n] of heap(22, 0.29, 0.1))
      kit.add(ball(0.085, 0.024, 0.075, 9), n % 3 === 1 ? ['#E2A045', '#B5722A', 0.3] : ['#F7D27C', '#D59F42', 0.3], {
        p: [x, y + 0.05, z],
        r: [((n * 37) % 50) - 25, n * 50, ((n * 53) % 44) - 22],
      });
    for (const [x, y, z, n] of heap(9, 0.24, 0.12, 3.3))
      kit.add(ball(0.014, 0.01, 0.024, 5), POD, { p: [x, y + 0.075, z], r: [0, n * 70, 0] });
  },
  roastednuts(kit) {
    // A paper cone, striped, lying a little askew against nothing at all.
    placed(
      kit,
      () => {
        for (let i = 0; i < 12; i += 1) {
          const [a, b] = [(i / 12) * TAU, ((i + 1) / 12) * TAU];
          const at = (t, r, y) => [Math.sin(t) * r, y, Math.cos(t) * r];
          kit.add(
            band(
              [at((a + b) / 2, 0.02, 0), at((a + b) / 2, 0.14, 0.26), at((a + b) / 2, 0.26, 0.52)],
              (t) => 0.004 + 0.066 * t,
              0.007,
              () => new THREE.Vector3(Math.cos((a + b) / 2), 0, -Math.sin((a + b) / 2)),
              { rows: 5, seg: 6 },
            ),
            i % 2 ? ['#F0604C', '#C13B39'] : CREAM,
          );
        }
        for (const [x, y, z, n] of heap(15, 0.23, 0.12))
          kit.add(ball(0.066, 0.07, 0.066, 9), n % 3 ? BROWN : ['#D69A5C', '#A56B34', 0.7], {
            p: [x, 0.5 + y, z],
            r: [n * 40, 0, n * 25],
          });
      },
      { p: [0, 0.02, 0] },
    );
    kit.add(ring(0.1, 0.03, 20, 8), WOOD, { p: [0, 0.12, 0], r: [90, 0, 0] });
    for (const a of [0.5, 2.6, 4.7])
      kit.add(
        limb([Math.sin(a) * 0.1, 0.12, Math.cos(a) * 0.1], [Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], 0.018, 0.02, 7),
        WOOD,
      );
  },
  rosehiptea(kit) {
    const POTTERY = ['#F6A8C4', '#D2769A', 0.7];
    kit.add(
      turned(
        [
          [0, 0],
          [0.15, 0],
          [0.17, 0.02],
          [0.25, 0.14],
          [0.24, 0.27],
          [0.15, 0.35],
          [0.13, 0.35],
          [0, 0.35],
        ],
        34,
      ),
      POTTERY,
      { p: [-0.1, 0, 0] },
    );
    kit
      .add(
        turned(
          [
            [0.15, 0.35],
            [0.155, 0.37],
            [0.09, 0.42],
            [0, 0.435],
          ],
          26,
        ),
        CREAM,
        { p: [-0.1, 0, 0] },
      )
      .add(ball(0.034, undefined, undefined, 10), RED, { p: [-0.1, 0.462, 0] });
    kit.add(
      sweep(
        [
          [0.1, 0.13, 0],
          [0.2, 0.17, 0],
          [0.23, 0.29, 0],
          [0.3, 0.36, 0],
        ],
        [0.055, 0.042, 0.032, 0.028],
        { rows: 16, seg: 10 },
      ),
      POTTERY,
    );
    kit.add(
      sweep(
        [
          [-0.31, 0.29, 0],
          [-0.43, 0.29, 0],
          [-0.45, 0.17, 0],
          [-0.33, 0.1, 0],
        ],
        0.025,
        { rows: 18, seg: 8 },
      ),
      POTTERY,
    );
    for (const a of [-0.6, 0.1, 0.8])
      kit.add(ball(0.03, 0.038, 0.02, 8), ['#E8483A', '#BC2F2C', 0.9], {
        p: [-0.1 + Math.sin(a) * 0.246, 0.18, Math.cos(a) * 0.246],
        r: [0, a / RAD, 0],
      });
    kit
      .add(
        turned(
          [
            [0, 0],
            [0.07, 0],
            [0.115, 0.1],
            [0.12, 0.13],
            [0.105, 0.13],
            [0.1, 0.1],
            [0, 0.1],
          ],
          22,
        ),
        CREAM,
        { p: [0.33, 0, 0.17] },
      )
      .add(
        turned(
          [
            [0.102, 0.108],
            [0, 0.112],
          ],
          18,
        ),
        ['#E2624A', '#B33C38', 0.8],
        { p: [0.33, 0, 0.17] },
      );
  },
  ice(kit) {
    kit.add(
      turned(
        [
          [0, 0.02],
          [0.2, 0.02],
          [0.24, 0.2],
          [0.255, 0.21],
          [0.25, 0.235],
          [0.22, 0.22],
          [0.2, 0.17],
          [0, 0.17],
        ],
        30,
      ),
      ['#C9ECF8', '#93C8E2', 0.9],
    );
    for (const [x, z, a] of [
      [-0.12, 0.06, 20],
      [0.1, 0.1, -30],
      [0.06, -0.11, 50],
      [-0.08, -0.1, 70],
      [0.0, 0.14, 10],
    ])
      kit.add(slab(0.12, 0.1, 0.12, 0.022, 0.018, 2, 1), ['#F1FBFF', '#B9DFF0', 0.9], {
        p: [x, 0.21, z],
        r: [14, a, 10],
      });
    for (const [x, z, lean, one, two] of [
      [-0.09, 0, 10, ['#F28AAA', '#CB5C86', 0.8], ['#FFE08A', '#E3B24A', 0.8]],
      [0.11, -0.02, -13, ['#8A64C0', '#5F4296', 0.8], ['#F7A6C4', '#D2769A', 0.8]],
    ])
      placed(
        kit,
        () => {
          kit.add(slab(0.045, 0.24, 0.02, 0.02, 0.008, 3, 1), WOOD, { p: [0, 0.27, 0], r: [0, 0, lean] });
          const [s, c] = [Math.sin(-lean * RAD), Math.cos(lean * RAD)];
          kit.add(slab(0.18, 0.2, 0.09, 0.03, 0.03, 4, 3), two, { p: [s * 0.21, 0.27 + c * 0.21, 0], r: [0, 0, lean] });
          kit.add(slab(0.18, 0.2, 0.092, 0.088, 0.03, 8, 3), one, {
            p: [s * 0.35, 0.27 + c * 0.35, 0],
            r: [0, 0, lean],
          });
        },
        { p: [x, 0, z] },
      );
  },
  macaroons(kit) {
    plateful(kit);
    const at = [
      ...Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * TAU) * 0.23, 0.05, Math.cos((i / 6) * TAU) * 0.23]),
      [0, 0.05, 0],
      [-0.11, 0.17, 0.05],
      [0.11, 0.17, 0.04],
      [0, 0.17, -0.11],
      [0, 0.285, 0],
    ];
    for (const [i, [x, y, z]] of at.entries()) {
      kit.add(
        turned(
          [
            [0, 0],
            [0.09, 0],
            [0.1, 0.014],
            [0.09, 0.026],
            [0, 0.026],
          ],
          14,
        ),
        BROWN,
        { p: [x, y, z] },
      );
      kit.add(ball(0.086, 0.085, 0.086, 10), i % 3 ? ['#FFF1D0', '#E0C28A', 0.2] : ['#FBE2AE', '#D8AE66', 0.2], {
        p: [x, y + 0.05, z],
      });
      for (const a of [0.4, 2.2, 4.1])
        kit.add(ball(0.026, 0.016, 0.03, 5), CREAM, {
          p: [x + Math.sin(a + i) * 0.055, y + 0.11, z + Math.cos(a + i) * 0.055],
          r: [20, a * 57, 0],
        });
    }
  },
  stuffedpumpkin(kit) {
    plateful(kit, 0.45);
    placed(
      kit,
      () => {
        for (let i = 0; i < 8; i += 1)
          kit.add(
            ball(0.13, 0.2, 0.16, 14)
              .translate(0, 0.2, 0.155)
              .rotateY((i / 8) * TAU),
            i % 2 ? RIB : PUMPKIN,
          );
        // It has been cut open at the top: the filling covers the hole.
        for (const [x, y, z, n] of heap(15, 0.17, 0.08))
          kit.add(ball(0.052, 0.045, 0.052, 7), [['#F6DD97', '#D0AC5C', 0.2], PEA, BROWN, TOMATO][n % 4], {
            p: [x, 0.37 + y, z],
          });
        placed(
          kit,
          () => {
            for (let i = 0; i < 8; i += 1)
              kit.add(
                ball(0.075, 0.05, 0.095, 9)
                  .translate(0, 0, 0.09)
                  .rotateY((i / 8) * TAU),
                i % 2 ? RIB : PUMPKIN,
              );
            kit.add(
              sweep(
                [
                  [0, 0.03, 0],
                  [0.01, 0.1, 0],
                  [0.05, 0.15, 0.01],
                ],
                [0.036, 0.026, 0.03],
                { rows: 6, seg: 8 },
              ),
              POD,
            );
          },
          { p: [0.2, 0.44, 0.02], tip: 0, turn: 0 },
        );
      },
      { p: [0, 0.04, 0] },
    );
    for (const [x, z, t] of [
      [-0.34, 0.16, 0.4],
      [0.33, 0.2, -0.9],
    ])
      sprig(kit, [x, 0.08, z], t);
  },
  heaven(kit) {
    plateful(kit, 0.46);
    kit.add(ball(0.27, 0.15, 0.25, 22), ['#FBE3A0', '#DDB65F', 0.2], { p: [-0.07, 0.09, -0.04] });
    for (const [x, y, z] of heap(6, 0.17, 0.14))
      kit.add(ball(0.08, 0.05, 0.08, 9), ['#FFECB8', '#E3C073', 0.2], { p: [x - 0.07, y + 0.09, z - 0.04] });
    kit.add(ball(0.19, 0.06, 0.15, 18), ['#DE4B62', '#A92B4C', 0.9], { p: [0.17, 0.075, 0.16] });
    for (const [x, y, z] of heap(6, 0.13, 0.035))
      kit.add(ball(0.04, 0.034, 0.04, 8), ['#7E55AE', '#54377F', 0.9], { p: [x + 0.17, y + 0.1, z + 0.16] });
    // A little cloud of cream on the heaven's side.
    for (const [x, y, z, r] of [
      [-0.13, 0.26, -0.02, 0.055],
      [-0.06, 0.28, -0.03, 0.065],
      [0.01, 0.255, -0.02, 0.05],
    ])
      kit.add(ball(r, r * 0.8, r, 10), ['#FFFFFF', '#DDE6F6', 0.2], { p: [x, y, z] });
  },
  mash(kit) {
    kit.add(
      turned(
        [
          [0, 0],
          [0.16, 0],
          [0.18, 0.03],
          [0.36, 0.2],
          [0.375, 0.235],
          [0.35, 0.235],
          [0.31, 0.19],
          [0, 0.17],
        ],
        34,
      ),
      ['#7FA8EE', '#4E78C4', 0.6],
    );
    kit.add(
      turned(
        [
          [0.335, 0.215],
          [0.27, 0.28],
          [0.19, 0.37],
          [0.135, 0.4],
          [0.1, 0.375],
          [0, 0.35],
        ],
        30,
      ),
      ['#FBE3A0', '#DDB65F', 0.2],
    );
    kit.add(
      turned(
        [
          [0.118, 0.386],
          [0, 0.39],
        ],
        22,
      ),
      ['#FFC93C', '#E39A1E', 0.9],
    );
    // The dam has a leak.
    kit.add(
      sweep(
        [
          [0.06, 0.385, 0.09],
          [0.1, 0.38, 0.14],
          [0.15, 0.31, 0.2],
          [0.2, 0.25, 0.26],
        ],
        [0.034, 0.03, 0.026, 0.03],
        { rows: 12, seg: 8 },
      ),
      ['#FFC93C', '#E39A1E', 0.9],
    );
    for (const [a, r, y] of [
      [2.4, 0.2, 0.36],
      [3.6, 0.23, 0.33],
      [5.0, 0.2, 0.365],
      [4.3, 0.17, 0.39],
    ])
      kit.add(ball(0.03, undefined, undefined, 8), PEA, { p: [Math.sin(a) * r, y, Math.cos(a) * r] });
  },
  cookies(kit) {
    plateful(kit);
    const at = [
      ...Array.from({ length: 6 }, (_, i) => [
        Math.sin((i / 6) * TAU) * 0.24,
        0.055,
        Math.cos((i / 6) * TAU) * 0.24,
        0,
      ]),
      [0, 0.055, 0, 0],
      [-0.12, 0.125, 0.04, 8],
      [0.12, 0.125, 0.03, -8],
      [0.01, 0.125, -0.13, 0],
      [0.03, 0.2, 0.03, 6],
    ];
    for (const [i, [x, y, z, lean]] of at.entries()) {
      kit.add(ball(0.115, 0.034, 0.115, 14), i % 2 ? CRUST : ['#E3A24F', '#BE7A33', 0.2], {
        p: [x, y, z],
        r: [lean, 0, lean],
      });
      kit.add(ball(0.046, 0.022, 0.046, 9), [RED, ['#7E55AE', '#54377F', 1]][i % 2], {
        p: [x + (i === 10 ? 0.03 : 0), y + 0.03, z],
        r: [lean, 0, lean],
      });
    }
  },
  crumble(kit) {
    const DISH = ['#F0604C', '#C13B39', 0.6];
    kit.add(slab(0.84, 0.2, 0.56, 0.09, 0.05, 6, 3), DISH, { p: [0, 0.1, 0] });
    for (const s of [-1, 1]) kit.add(slab(0.12, 0.05, 0.26, 0.05, 0.02, 4, 2), DISH, { p: [s * 0.45, 0.165, 0] });
    kit.add(slab(0.74, 0.05, 0.46, 0.08, 0.02, 5, 2), ['#D8405E', '#A3294A', 0.9], { p: [0, 0.195, 0] });
    for (let i = 0; i < 38; i += 1) {
      const [x, z] = [(((i * 0.7549) % 1) - 0.5) * 0.68, (((i * 0.5698 + 0.2) % 1) - 0.5) * 0.41];
      const r = 0.036 + ((i * 7) % 5) * 0.005;
      kit.add(
        put(slab(r * 2, r * 1.6, r * 2, r * 0.5, r * 0.4, 2, 1), {
          p: [x, 0.235 + ((i * 3) % 4) * 0.008, z],
          r: [i * 31, i * 47, i * 13],
        }),
        i % 3 ? CRUST : ['#F8D08A', '#D9A150', 0.2],
      );
    }
    for (const [x, z] of [
      [-0.27, 0.17],
      [0.05, 0.19],
      [0.3, -0.03],
      [-0.08, -0.16],
    ])
      kit.add(ball(0.045, 0.03, 0.045, 8), ['#E0486A', '#A92B4C', 1], { p: [x, 0.235, z] });
  },
  redgrits(kit) {
    kit.add(
      turned(
        [
          [0, 0],
          [0.15, 0],
          [0.16, 0.025],
          [0.05, 0.05],
          [0.05, 0.1],
          [0.26, 0.2],
          [0.33, 0.34],
          [0.31, 0.345],
          [0, 0.31],
        ],
        34,
      ),
      ['#D5F0FA', '#9CCDE4', 1],
    );
    kit.add(
      turned(
        [
          [0.315, 0.335],
          [0.22, 0.38],
          [0.1, 0.395],
          [0, 0.4],
        ],
        30,
      ),
      RED,
    );
    for (const [x, y, z, n] of heap(9, 0.25, 0.05, 2.2))
      kit.add(ball(0.045, 0.038, 0.045, 9), n % 3 ? ['#E8485C', '#AF2A45', 1] : ['#8A3A78', '#5F2556', 1], {
        p: [x, y + 0.35, z],
      });
    kit.add(ball(0.15, 0.036, 0.13, 16), ['#FFF0B8', '#E8CC78', 0.6], { p: [0.02, 0.415, 0.02] }).add(
      sweep(
        [
          [0.12, 0.41, 0.08],
          [0.23, 0.385, 0.16],
          [0.31, 0.3, 0.2],
        ],
        [0.036, 0.03, 0.032],
        { rows: 10, seg: 8 },
      ),
      ['#FFF0B8', '#E8CC78', 0.6],
    );
    sprig(kit, [-0.03, 0.44, 0], 0.4);
  },
};

/* ------------------------------------------------------------------ on the stove, and over the fire */

/** The pot somebody cooks in: open, without its soup. Its bottom is at y = 0. */
export const POT = { r: 0.165, high: 0.2, soup: 0.15 };
export function cookpot(kit, tone = ['#E0527B', '#B23A62', 0.6]) {
  const { r, high } = POT;
  kit.add(
    turned(
      [
        [0, 0],
        [r * 0.82, 0],
        [r * 0.98, 0.035],
        [r, high - 0.02],
        [r + 0.022, high - 0.004],
        [r + 0.02, high + 0.012],
        [r - 0.012, high],
        [r - 0.018, 0.04],
        [0, 0.03],
      ],
      30,
    ),
    tone,
  );
  for (const s of [-1, 1])
    kit.add(
      sweep(
        [
          [s * (r - 0.01), high - 0.06, -0.05],
          [s * (r + 0.05), high - 0.045, -0.04],
          [s * (r + 0.05), high - 0.045, 0.04],
          [s * (r - 0.01), high - 0.06, 0.05],
        ],
        0.014,
        { rows: 12, seg: 7 },
      ),
      tone,
    );
}
/** What comes with a pack brings its own colour along. */
const juiceOf = (id) => JUICE[id] ?? toneOf(art.goods[id], art.goods[id].stain);
/** What the pot holds: water at first, and with every thing its colour, mixed as in a paint box. */
export const broth = (of) =>
  [0, 1].map((n) => {
    const mix = ink(of.length ? juiceOf(of[0])[n] : ['#D9F1F8', '#9CCDE4'][n]).clone();
    for (const [i, id] of of.slice(1).entries()) mix.lerp(ink(juiceOf(id)[n]), 1 / (i + 2));
    return mix;
  });
