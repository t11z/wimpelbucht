/*
 * What grows in the garden and nowhere else: four flowers in nine colours, from the seedling to the bloom.
 * Metres; a plant stands on the ground, y = 0, in the middle of its place. Nobody can tell the colour of a
 * flower before it opens.
 */
import * as THREE from 'three';
import { ball, band, limb, plate, ring, slab, sweep, turned } from '../kit.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const FLOWERS = ['tulip', 'sunflower', 'dahlia', 'hellebore'];
/** The outer and the inner petals of every colour. */
export const PETALS = {
  white: [
    ['#FFFDF4', '#D3D9F2', 0.2],
    ['#EDEFFB', '#BCC5E6', 0.2],
  ],
  yellow: [
    ['#FFDD47', '#E9A61F', 0.3],
    ['#FFC928', '#D6901A', 0.3],
  ],
  red: [
    ['#F0504A', '#BB2B3C', 0.3],
    ['#DB3B3E', '#A12236', 0.3],
  ],
  orange: [
    ['#FC983C', '#D9671F', 0.3],
    ['#F0812A', '#C1541B', 0.3],
  ],
  pink: [
    ['#FCA9CC', '#DC6C9E', 0.3],
    ['#F58BB8', '#C8568A', 0.3],
  ],
  purple: [
    ['#AE80E8', '#784CBA', 0.3],
    ['#9664D6', '#643AA4', 0.3],
  ],
  green: [
    ['#C3E876', '#86BA46', 0.3],
    ['#A9DA5C', '#70A43A', 0.3],
  ],
  blue: [
    ['#66A3F6', '#3869C6', 0.3],
    ['#4C8AE6', '#2B57AE', 0.3],
  ],
  black: [
    ['#514570', '#2C2444', 0.6],
    ['#3C3256', '#1F1931', 0.6],
  ],
};
/** Before a flower opens, all of them look alike. */
const BUD = [
  ['#A4D98C', '#6DAE66', 0.2],
  ['#8FCB7E', '#5C9C5C', 0.2],
];
const STEM = ['#6CC07A', '#43905E'];
const LEAF = ['#5DBB78', '#3D9467', 0.2];
const PALE = ['#7BCB8B', '#4DA26F', 0.2];
const DEEP = ['#4AA56C', '#2F7E57', 0.2];
const EYE = ['#7C4C2A', '#55321C'];
const POLLEN = ['#FFD24A', '#E0A21F', 0.3];

/** Everything that is added by make gets turned and moved as one. */
export function placed(kit, make, { p = [0, 0, 0], tip = 0, turn = 0, s = 1 }) {
  const from = kit.parts.length;
  make();
  const at = new THREE.Matrix4()
    .makeRotationY(turn)
    .multiply(new THREE.Matrix4().makeRotationX(tip * RAD))
    .multiply(new THREE.Matrix4().makeScale(s, s, s))
    .setPosition(...p);
  for (const part of kit.parts.slice(from)) part.applyMatrix4(at);
}
/** Petals around a middle. size: [width, thickness, length], all halved. rise: 0 lies flat, 90 stands upright. */
function petals(kit, tone, { many, size: [w, thick, long], out = 0, base = 0, rise = 0, turn = 0, y = 0, seg = 6 }) {
  for (let i = 0; i < many; i += 1)
    kit.add(
      ball(w, thick, long, seg)
        .translate(0, 0, out + long * 0.9)
        .rotateX(-rise * RAD)
        .translate(0, y, base)
        .rotateY(turn + (i / many) * TAU),
      tone,
    );
}
/** A small leaf, from its stalk outwards. */
const pad = (kit, [x, y, z], turn, rise, w, long, tone = LEAF) =>
  kit.add(
    ball(w, 0.012, long, 6)
      .translate(0, 0, long * 0.9)
      .rotateX(-rise * RAD)
      .rotateY(turn)
      .translate(x, y, z),
    tone,
  );
/** A long leaf that comes out of the ground and bends over at its end. */
function blade(kit, turn, long, wide, tone, off = 0.03) {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const out = (r) => [s * r, c * r];
  const [[x0, z0], [x1, z1], [x2, z2]] = [out(off), out(off + long * 0.2), out(off + long * 0.56)];
  kit.add(
    band(
      [
        [x0, -0.03, z0],
        [x1, long * 0.6, z1],
        [x2, long * 0.94, z2],
      ],
      (t) => wide * Math.sin(Math.PI * (0.2 + 0.79 * t)) + 0.002,
      0.007,
      () => V(c, 0, -s),
      { rows: 9, seg: 6 },
    ),
    tone,
  );
}
const stem = (kit, from, to, r = 0.013) =>
  kit.add(
    sweep(
      [
        from,
        [
          (from[0] + to[0]) / 2 + (from[0] - to[0]) * 0.18,
          (from[1] + to[1]) / 2,
          (from[2] + to[2]) / 2 + (from[2] - to[2]) * 0.18,
        ],
        to,
      ],
      r,
      { rows: 6, seg: 6 },
    ),
    STEM,
  );

/* ------------------------------------------------------------------ the heads. They look upwards. */

const HEADS = {
  tulip(kit, [outer, inner]) {
    kit.add(ball(0.052, 0.074, 0.052, 9), inner, { p: [0, 0.068, 0] });
    petals(kit, inner, { many: 3, size: [0.044, 0.018, 0.074], base: 0.034, rise: 84, turn: Math.PI / 3, seg: 7 });
    petals(kit, outer, { many: 3, size: [0.052, 0.02, 0.076], base: 0.04, rise: 78, seg: 7 });
  },
  sunflower(kit, [outer, inner]) {
    petals(kit, inner, { many: 11, size: [0.036, 0.011, 0.082], out: 0.07, rise: 4, turn: 0.28, y: -0.012, seg: 6 });
    petals(kit, outer, { many: 11, size: [0.036, 0.012, 0.08], out: 0.07, rise: 14, y: 0.006, seg: 6 });
    kit
      .add(ball(0.1, 0.034, 0.1, 14), EYE, { p: [0, 0.012, 0] })
      .add(ball(0.052, 0.02, 0.052, 10), ['#A56B42', '#7E4C2A'], { p: [0, 0.034, 0] });
  },
  dahlia(kit, [outer, inner]) {
    petals(kit, inner, { many: 9, size: [0.04, 0.015, 0.058], out: 0.03, rise: 8, seg: 6 });
    petals(kit, outer, { many: 8, size: [0.034, 0.015, 0.048], out: 0.018, rise: 34, turn: 0.35, y: 0.016, seg: 6 });
    petals(kit, inner, { many: 5, size: [0.026, 0.014, 0.034], out: 0.006, rise: 62, turn: 0.2, y: 0.03, seg: 6 });
    kit.add(ball(0.024, 0.024, 0.024, 7), outer, { p: [0, 0.062, 0] });
  },
  hellebore(kit, [outer, inner]) {
    petals(kit, inner, { many: 5, size: [0.05, 0.012, 0.05], out: 0.012, rise: 12, turn: 0.63, y: -0.006 });
    petals(kit, outer, { many: 5, size: [0.052, 0.013, 0.052], out: 0.012, rise: 22 });
    kit.add(ball(0.024, 0.024, 0.024, 7), ['#B9DE74', '#82B348'], { p: [0, 0.018, 0] });
    for (let i = 0; i < 5; i += 1)
      kit.add(ball(0.012, 0.01, 0.012, 5), POLLEN, {
        p: [Math.sin((i / 5) * TAU) * 0.034, 0.032, Math.cos((i / 5) * TAU) * 0.034],
      });
  },
};
const BUDS = {
  tulip: (kit) => kit.add(ball(0.03, 0.056, 0.03, 8), BUD[0], { p: [0, 0.05, 0] }),
  sunflower(kit) {
    kit.add(ball(0.082, 0.056, 0.082, 10), BUD[0], { p: [0, 0.02, 0] });
    petals(kit, BUD[1], { many: 8, size: [0.024, 0.01, 0.05], out: 0.03, rise: 46, seg: 6 });
  },
  dahlia: (kit) =>
    kit
      .add(ball(0.042, 0.042, 0.042, 9), BUD[0], { p: [0, 0.032, 0] })
      .add(ball(0.026, 0.02, 0.026, 7), BUD[1], { p: [0, 0.066, 0] }),
  hellebore: (kit) => kit.add(ball(0.03, 0.04, 0.03, 8), BUD[0], { p: [0, 0.03, 0] }),
};

/* ------------------------------------------------------------------ whole plants */

/** Where the heads of a plant are, and which way they look: [x, y, z, tip, turn, size]. */
const TOPS = {
  tulip: [
    [-0.13, 0.39, 0.07, 6, -1, 1.08],
    [0.13, 0.47, 0, 7, 1.4, 1.14],
    [0.01, 0.34, 0.13, 9, 0.1, 1.04],
  ],
  sunflower: [
    [0, 1.0, 0.04, 58, 0.1, 1.12],
    [0.2, 0.62, 0.06, 52, 0.5, 0.72],
  ],
  dahlia: [
    [-0.17, 0.42, 0.02, 30, -0.7, 1.12],
    [0.15, 0.5, -0.03, 26, 0.7, 1.16],
    [0.03, 0.35, 0.17, 40, 0.1, 1.06],
  ],
  hellebore: [
    [-0.15, 0.27, 0.05, 44, -0.6, 1.2],
    [0.14, 0.31, 0.02, 40, 0.6, 1.24],
    [0, 0.21, 0.18, 54, 0, 1.16],
  ],
};
const LEAVES = {
  tulip(kit, stage) {
    const [many, long] = [
      [2, 0.13],
      [4, 0.24],
      [6, 0.32],
      [6, 0.33],
    ][stage - 1];
    for (let i = 0; i < many; i += 1)
      blade(
        kit,
        i * 2.4 + 0.6,
        long * (0.86 + 0.14 * (i % 3)),
        0.03 + long * 0.06,
        i % 2 ? PALE : LEAF,
        0.03 + 0.02 * (i % 3),
      );
  },
  sunflower(kit, stage) {
    const high = [0.17, 0.44, 0.82, 0.98][stage - 1];
    kit.add(
      sweep(
        [
          [0, -0.03, 0],
          [0.012, high * 0.5, 0],
          [0, high, 0.02],
        ],
        [0.024, 0.022, 0.018],
        { rows: 7, seg: 7 },
      ),
      STEM,
    );
    const many = [2, 4, 6, 7][stage - 1];
    for (let i = 0; i < many; i += 1) {
      const y = high * (0.2 + (0.66 * i) / many);
      pad(
        kit,
        [0, y, 0],
        i * 2.4 + 0.5,
        26 - i * 4,
        0.05 + 0.02 * Math.min(stage, 3),
        0.06 + 0.03 * Math.min(stage, 3),
        i % 2 ? PALE : LEAF,
      );
    }
    if (stage > 3) stem(kit, [0.01, 0.34, 0.02], [0.2, 0.61, 0.05], 0.014);
  },
  dahlia(kit, stage) {
    const [many, reach, high] = [
      [4, 0.08, 0.05],
      [8, 0.13, 0.13],
      [13, 0.16, 0.2],
      [13, 0.16, 0.2],
    ][stage - 1];
    for (let i = 0; i < many; i += 1) {
      const k = i / many;
      pad(
        kit,
        [Math.sin(i * 2.4) * reach * 0.25, high * (0.25 + 0.75 * k), Math.cos(i * 2.4) * reach * 0.25],
        i * 2.4,
        10 + 42 * k,
        0.026 + reach * 0.24,
        0.04 + reach * 0.46,
        i % 3 ? LEAF : DEEP,
      );
    }
  },
  hellebore(kit, stage) {
    const many = [1, 3, 5, 5][stage - 1];
    for (let i = 0; i < many; i += 1) {
      const turn = i * 2.51 + 0.4;
      const [r, y] = [0.07 + 0.03 * (i % 2), 0.08 + 0.03 * (i % 2)];
      const at = [Math.sin(turn) * r, y, Math.cos(turn) * r];
      stem(kit, [0, -0.02, 0], at, 0.01);
      for (const [a, long] of [
        [-1.1, 0.06],
        [-0.5, 0.078],
        [0, 0.085],
        [0.5, 0.078],
        [1.1, 0.06],
      ])
        pad(kit, at, turn + a, 8, 0.024, long, i % 2 ? DEEP : LEAF);
    }
  },
};

/** A flower as it stands in its bed. stage: 0 has just been planted, 4 is in bloom. */
export function grow(kit, plant, colour, stage) {
  if (stage < 1) {
    for (const s of [-1, 1]) pad(kit, [0, 0.03, 0], s * 1.4 + 0.3, 24, 0.024, 0.034, PALE);
    kit.add(limb([0, -0.03, 0], [0, 0.035, 0], 0.007, 0.006, 5), STEM);
    return kit;
  }
  LEAVES[plant](kit, Math.min(stage, 4));
  if (stage < 3) return kit;
  const open = stage > 3;
  const tops = open ? TOPS[plant] : TOPS[plant].slice(0, plant === 'sunflower' ? 1 : 3);
  for (const [x, y, z, tip, turn, s] of tops) {
    const high = open ? y : y * 0.84;
    if (plant !== 'sunflower') stem(kit, [x * 0.2, -0.02, z * 0.2], [x, high, z], plant === 'dahlia' ? 0.014 : 0.011);
    placed(kit, () => (open ? HEADS[plant](kit, PETALS[colour]) : BUDS[plant](kit)), {
      p: [x, high, z],
      tip: open ? tip : tip * 0.4,
      turn,
      s,
    });
  }
  return kit;
}

/* ------------------------------------------------------------------ picked, and as presents */

/** One flower as it is held in the hand: for the pictures. */
export function picked(kit, plant, colour) {
  const s = { tulip: 1.5, sunflower: 0.98, dahlia: 1.32, hellebore: 1.5 }[plant];
  const top = [0.02, 0.36, 0.05];
  kit.add(sweep([[-0.08, 0, -0.03], [-0.05, 0.18, -0.01], top], [0.017, 0.016, 0.013], { rows: 9, seg: 8 }), STEM);
  if (plant === 'tulip') {
    blade(kit, 1.5, 0.26, 0.042, LEAF, -0.05);
    blade(kit, -1.9, 0.2, 0.038, PALE, 0.02);
  } else
    for (const [y, turn, rise] of [
      [0.1, 1.5, 34],
      [0.17, -1.7, 30],
    ])
      pad(kit, [-0.05, y, -0.01], turn, rise, 0.05, 0.075, y > 0.12 ? PALE : LEAF);
  placed(kit, () => HEADS[plant](kit, PETALS[colour]), { p: top, tip: plant === 'tulip' ? 10 : 48, turn: 0.45, s });
  return kit;
}
/** In a small jar with water, so that it can stand on a shelf. */
export function jarred(kit, plant, colour) {
  kit.add(
    turned(
      [
        [0, 0],
        [0.09, 0],
        [0.105, 0.03],
        [0.1, 0.13],
        [0.066, 0.18],
        [0.07, 0.2],
        [0.058, 0.2],
        [0.054, 0.17],
        [0, 0.16],
      ],
      22,
    ),
    ['#C9ECF8', '#93C8E2', 0.8],
  );
  kit.add(ring(0.072, 0.01, 24, 6), POLLEN, { p: [0, 0.165, 0], r: [90, 0, 0] });
  const s = { tulip: 1.36, sunflower: 0.86, dahlia: 1.16, hellebore: 1.3 }[plant];
  const top = [0.01, 0.38, 0.02];
  stem(kit, [0, 0.14, 0], top, 0.014);
  for (const [turn, rise] of [
    [1.4, 40],
    [-1.6, 34],
  ])
    pad(kit, [0, 0.21, 0], turn, rise, 0.04, 0.062, turn > 0 ? LEAF : PALE);
  placed(kit, () => HEADS[plant](kit, PETALS[colour]), { p: top, tip: plant === 'tulip' ? 8 : 44, turn: 0, s });
  return kit;
}

/* ------------------------------------------------------------------ what one plants */

const PAPER = [
  ['#FBEFD6', '#DDC7A0'],
  ['#F3E1BD', '#CFB68B'],
];
const SACK = ['#D9B98A', '#B5925F'];
/** What the band of a bag looks like, and what lies in front of it. */
const BAGS = {
  tulip: ['#F28AAA', '#D9648B'],
  sunflower: ['#FFC23A', '#E09A1C'],
  dahlia: ['#EA8A35', '#C8661F'],
  hellebore: ['#7FB2EE', '#5388CC'],
};
/** A paper bag, rolled up at the top, with a band around its foot. */
export function paperBag(kit, tone) {
  kit.add(slab(0.38, 0.46, 0.13, 0.045, 0.04, 3, 3), PAPER[0], { p: [0, 0.235, 0] });
  kit.add(
    sweep(
      [
        [-0.19, 0.48, 0],
        [0.19, 0.48, 0],
      ],
      0.044,
      { rows: 2, seg: 12 },
    ),
    PAPER[1],
  );
  kit.add(slab(0.4, 0.1, 0.15, 0.05, 0.048, 3, 3), tone, { p: [0, 0.058, 0] });
}
/** A paper bag with a flower drawn on it. The colour is not on it, not even Gigi knows it. */
export function bag(kit, plant) {
  paperBag(kit, BAGS[plant]);
  placed(
    kit,
    () =>
      HEADS[plant](kit, [
        ['#FFFDF4', '#D9CDBB', 0.1],
        ['#F1E4CD', '#C9B796', 0.1],
      ]),
    {
      p: [0, plant === 'tulip' ? 0.2 : 0.27, 0.062],
      tip: plant === 'tulip' ? 4 : 82,
      s: { tulip: 1.05, sunflower: 0.72, dahlia: 0.98, hellebore: 1.15 }[plant],
    },
  );
  const lies = {
    tulip: [
      [0.25, 0.16],
      [0.13, 0.24],
    ],
    sunflower: [
      [0.26, 0.12],
      [0.18, 0.22],
      [0.08, 0.26],
    ],
    dahlia: [[0.24, 0.17]],
    hellebore: [
      [0.26, 0.1],
      [0.22, 0.2],
      [0.13, 0.25],
      [0.3, 0.24],
    ],
  }[plant];
  for (const [i, [x, z]] of lies.entries()) {
    if (plant === 'tulip')
      kit.add(
        turned(
          [
            [0, 0],
            [0.05, 0.012],
            [0.066, 0.05],
            [0.045, 0.095],
            [0.014, 0.135],
            [0, 0.145],
          ],
          16,
        ),
        i ? ['#C98A52', '#9A6232', 0.3] : ['#D79A5E', '#A9703C', 0.3],
        { p: [x, 0, z] },
      );
    if (plant === 'sunflower')
      kit.add(ball(0.03, 0.022, 0.054, 9), i % 2 ? ['#4A4058', '#2E2640', 0.3] : ['#F4EEDF', '#CFC4AE', 0.3], {
        p: [x, 0.022, z],
        r: [0, i * 50, 0],
      });
    if (plant === 'dahlia')
      for (const [a, l] of [
        [-30, 0.1],
        [20, 0.12],
        [70, 0.09],
      ])
        kit.add(
          ball(0.034, 0.034, l * 0.6, 9)
            .translate(0, 0, l * 0.5)
            .rotateY(a * RAD),
          ['#C9925C', '#9C6A3A', 0.2],
          { p: [x, 0.034, z - 0.05] },
        );
    if (plant === 'hellebore')
      kit.add(ball(0.024, 0.02, 0.03, 8), ['#5C4C46', '#3B2F2C', 0.4], { p: [x, 0.02, z], r: [0, i * 70, 0] });
  }
  return kit;
}
/** The root of a bush in a piece of sacking. make adds what one recognizes it by. */
export function rooted(kit, make) {
  kit.add(ball(0.19, 0.17, 0.19, 18), SACK, { p: [0, 0.16, 0] });
  kit.add(
    turned(
      [
        [0.075, 0.27],
        [0.092, 0.31],
        [0.14, 0.37],
        [0.125, 0.372],
        [0.07, 0.31],
        [0, 0.3],
      ],
      14,
    ),
    SACK,
  );
  kit.add(ring(0.085, 0.016, 22, 7), BUD[1], { p: [0, 0.295, 0], r: [90, 0, 0] });
  for (const [x, y, z, a] of [
    [0.1, 0.12, 0.155, 24],
    [-0.08, 0.2, 0.17, -30],
  ])
    kit.add(slab(0.075, 0.06, 0.012, 0.012, 0.004, 1, 1), x > 0 ? ['#E9C98C', '#C9A15F'] : ['#C98A52', '#A56B42'], {
      p: [x, y, z],
      r: [y > 0.15 ? -14 : 10, a, 6],
    });
  make(kit);
  return kit;
}
/** Four pegs of a bed that is still to be laid out are marked with this: a small sign with a flower on it. */
export function token(kit) {
  kit.add(limb([0, -0.2, 0], [0, 0.62, 0], 0.028, 0.024, 7), ['#DDA56A', '#C08450']);
  kit.add(plate('M-0.24,-0.15 L0.24,-0.17 L0.25,0.15 L-0.23,0.17 Z', 0.04, 0.012, 2), ['#E4B078', '#C48A50'], {
    p: [0, 0.7, 0.03],
    r: [-8, 0, 0],
  });
  placed(kit, () => HEADS.dahlia(kit, PETALS.white), { p: [0, 0.7, 0.055], tip: 82, s: 0.86 });
  return kit;
}
