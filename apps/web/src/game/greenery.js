/*
 * What grows on the bay. The island is wide enough for places that look different from each other: fruit trees around
 * the houses, a wood of firs on the hill, birches on the eastern shore, and an old lime tree on the green.
 */
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { dice, planted, treeShape } from '../bay.js';
import { ball, grid, Kit, limb, OPEN, put, quality, slab, sweep, toon, turned, VEIL } from '../kit.js';
import { fromShore, heightAt, ISLAND, isMeadow, PLACES, PLOTS, strand, toPaths, YARDS } from '../land.js';

const TAU = Math.PI * 2;
const [BARK, DARK, CREAM, SUN, ROCK] = [
  ['#A56B42', '#8A5633'],
  ['#8A5633', '#64391F'],
  ['#FFF8EC', '#E9DEC9'],
  ['#FFD24A', '#F2B92E'],
  ['#A9AED0', '#8E93B8'],
];
const [LEAF, DEEP, SPOT] = [
  ['#5DBB78', '#3D9467'],
  ['#4BAA6B', '#33855B'],
  ['#76CC8C', '#4FAE6E'],
];

/** For each kind: where the leaves begin and end, how far they reach, and how thick the trunk is, all at size 1. */
export const SHAPES = {
  fruit: { low: 1.7, high: 4.3, wide: 1.5, trunk: 0.34 },
  birch: { low: 2.4, high: 4.8, wide: 1.05, trunk: 0.22 },
  fir: { low: 0.7, high: 4.5, wide: 1.3, trunk: 0.5 },
};
/** Is p in the trunk or in the thick of the leaves? floor: how high the ground is where the tree stands. more: or so close. */
export function inTree({ x, z, s, kind }, p, floor, more = 0) {
  const { low, high, wide, trunk } = SHAPES[kind];
  const y = p.y - floor;
  if (y < 0 || y > high * s + more) return false;
  const r =
    y < low * s
      ? trunk * s + 0.1
      : wide * s * 0.8 * Math.sin(Math.PI * clamp((y / s - low) / (high - low), 0.08, 0.92)) ** 0.5;
  return Math.hypot(p.x - x, p.z - z) < r + more;
}

/* ---------------------------------------------------------------- where the trees stand: x, z, size */

/** Fruit trees: between the houses and around the yards, never where somebody could want to build. */
const FRUIT = [
  // the harbour and the lighthouse
  [-0.6, -23.2, 0.85],
  [4.6, -28.6, 1.05],
  [-3.6, -34.4, 0.9],
  [8.6, -34.2, 1.1],
  [1, -41, 1.15],
  [-6, -41, 0.85],
  [5.4, -36.8, 0.95],
  [11, -21.5, 0.95],
  [16.2, -19.4, 1.05],
  [17.6, -14.6, 0.95],
  // behind the street of the bakery, and across from it
  [20, -24, 1.1],
  [27.4, -25.4, 1.15],
  [33.8, -22.4, 1.05],
  [38.2, -26, 1.1],
  [45.4, -26, 1.1],
  [50.8, -23, 1],
  [59.4, -23.6, 1.1],
  [67.4, -21.4, 1.05],
  [69.6, -13.6, 1],
  [20.4, -6.4, 1.05],
  [25.8, 3, 1.05],
  [26, 7.8, 0.9],
  [45.8, -5.2, 1.1],
  [47.6, 1.6, 1.05],
  [45.9, 6.6, 0.95],
  [51, -4.2, 1.1],
  // around the yards
  [5.8, 16.4, 1.05],
  [23.8, 16.8, 1.1],
  [24.6, 25.8, 0.95],
  [6.6, 36.2, 1.05],
  [22.6, 35, 0.95],
  [36.8, 16.4, 1.05],
  [51.9, 16.4, 1.1],
  [52.6, 26.8, 1],
  [35, 36.4, 0.9],
  [51.6, 36, 1.05],
  [6.4, 46.2, 1.05],
  [23, 46.8, 0.95],
  [22.9, 55.4, 0.95],
  [5.6, 56.8, 1.1],
  [35.4, 46.8, 0.95],
  [51.6, 46.4, 1.05],
  [35, 55.6, 0.95],
  [52, 58.6, 1.05],
  // Fluffi's point and the south
  [-14.8, 28.6, 0.95],
  [-16.8, 38.4, 1],
  [-12.6, 45.4, 1.1],
  [-3.6, 47, 1.05],
  [-4.6, 54.4, 1],
  [2.4, 62.4, 1.1],
  [-3.8, 28.4, 0.9],
  [7.8, 68.4, 0.95],
  [52.6, 66.6, 1.05],
  [60.8, 62.8, 1],
];
const BIRCH = [
  [61.4, -6.4, 1],
  [65, -3.2, 1.15],
  [72.4, -4.6, 0.95],
  [61.6, 4.6, 1.1],
  [75, 5.4, 1.05],
  [71.6, 12.4, 0.95],
  [61.2, 13.6, 1],
  [76.2, 14.8, 1.1],
  [75.4, 25.6, 0.95],
  [73, 35.2, 1.1],
  [62.2, 36.6, 1],
  [66.8, 40.4, 1.15],
  [71.4, 44.6, 0.95],
  [69.4, 51.4, 1.05],
  [66.2, 58.4, 0.95],
  [60.8, 42.4, 0.9],
  [74.8, -12.4, 1],
  [77.4, -1.4, 0.95],
  [51.8, 6.4, 0.9],
];
/** Firs: a few between the plots on the hill, and a whole wood in the north-east. */
const FIR = [
  [5.4, -45, 1],
  [3.4, -51, 1.15],
  [9.6, -48.8, 0.9],
  [14.4, -52.6, 1.1],
  [14.8, -61.4, 1.05],
  [33.2, -53.6, 1],
  [34.4, -60.4, 1.2],
  [40.4, -51.6, 1.1],
  [46.6, -48.4, 0.95],
  [44.4, -57.4, 1.15],
  [25.2, -39, 0.95],
  [44.8, -43.6, 1],
  [44, -36.4, 0.9],
  [38.6, -65.2, 1],
  [29.4, -66.8, 0.95],
  [18.4, -67, 0.9],
  [8.6, -62.6, 1.1],
  [5.2, -57.2, 1],
];
/** The wood: an oval with a clearing in it. */
const WOOD = { x: 63.4, z: -44.6, rx: 12.4, rz: 17, clearing: { x: 64.6, z: -40.6, r: 4.6 } };
function wood(roll, free) {
  const out = [];
  for (let n = 0; n < 900 && out.length < 34; n += 1) {
    const [a, r] = [roll() * TAU, Math.sqrt(roll())];
    const [x, z] = [WOOD.x + Math.sin(a) * r * WOOD.rx, WOOD.z + Math.cos(a) * r * WOOD.rz];
    if (Math.hypot(x - WOOD.clearing.x, z - WOOD.clearing.z) < WOOD.clearing.r) continue;
    // Whoever stands on a plot wants to see it: nothing tall to the south of one.
    if (PLOTS.some((plot) => Math.abs(plot.x - x) < 7 && z > plot.z && z < plot.z + 16)) continue;
    if (
      !isMeadow(x, z, 0.8) ||
      !free(x, z, 0.8) ||
      toPaths(x, z) < 2.6 ||
      out.some((t) => Math.hypot(t[0] - x, t[1] - z) < 3)
    )
      continue;
    out.push([x, z, 0.85 + roll() * 0.5]);
  }
  return out;
}

/** Where which tree stands. clear: circles in which nothing grows. */
export function planting(clear) {
  const roll = dice(7);
  const free = (x, z, r) => clear.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r);
  const fits = (list) =>
    list
      .map(([x, z, s]) => ({ x, z, s, turn: roll() * TAU }))
      .filter(({ x, z, s }) => isMeadow(x, z, 0.2) && free(x, z, 0.4) && toPaths(x, z) > 1 + 1.4 * s);
  return { fruit: fits(FRUIT), birch: fits(BIRCH), fir: fits([...FIR, ...wood(roll, free)]) };
}

/* ---------------------------------------------------------------- what they look like */

/** A fir: skirts of twigs, one above the other, each with a wavy hem. */
function fir(seed) {
  const roll = dice(seed);
  const trunk = new Kit();
  trunk.add(limb([0, -0.3, 0], [0, 1.2, 0], 0.19, 0.15, 9), BARK);
  const crown = new Kit();
  const tones = [
    ['#2F8B69', '#226A55'],
    ['#3A9B73', '#2A775C'],
    ['#46AA7C', '#328463'],
    ['#57B989', '#3B936D'],
  ];
  [
    [1.42, 0.75, 1.5],
    [1.16, 1.62, 1.35],
    [0.88, 2.46, 1.2],
    [0.58, 3.24, 1.1],
  ].forEach(([wide, low, high], n) => {
    const skirt = turned(
      [
        [0.001, low + 0.24],
        [wide * 0.72, low - 0.02],
        [wide, low],
        [wide * 0.62, low + high * 0.42],
        [wide * 0.2, low + high * 0.86],
        [0.001, low + high],
      ],
      34,
    );
    const at = skirt.attributes.position;
    const from = roll() * TAU;
    for (let i = 0; i < at.count; i += 1) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      const far = Math.hypot(x, z) / wide;
      if (far > 0.5) at.setY(i, y + 0.11 * far * Math.sin(5 * Math.atan2(x, z) + from));
    }
    crown.add(skirt, tones[n], { r: [roll() * 5 - 2.5, 0, roll() * 5 - 2.5] });
  });
  return { trunk: trunk.geometry(), crown: crown.geometry() };
}
/** A birch: a white trunk with dark marks, and loose leaves high up. */
function birch(seed) {
  const roll = dice(seed);
  const trunk = new Kit();
  const line = [
    [0, -0.3, 0],
    [0.06, 1, 0.02],
    [-0.04, 2.1, 0],
    [0.05, 3.2, 0.02],
  ];
  trunk.add(sweep(line, [0.16, 0.13, 0.11, 0.07], { rows: 8, seg: 9 }), ['#FBF6EA', '#D3CDE2']);
  for (let n = 0; n < 7; n += 1) {
    const [y, a] = [0.35 + n * 0.3 + roll() * 0.1, roll() * TAU];
    trunk.add(ball(0.055, 0.018, 0.03, 8), ['#5B4B57', '#43353F'], {
      p: [0.03 + Math.sin(a) * 0.115, y, Math.cos(a) * 0.115],
      r: [0, (a * 180) / Math.PI, 0],
    });
  }
  for (const [a, y] of [
    [0.6, 2],
    [2.9, 2.3],
    [4.6, 2.15],
  ])
    trunk.add(limb([0, y, 0], [Math.sin(a) * 0.55, y + 0.6, Math.cos(a) * 0.55], 0.05, 0.035, 6), [
      '#EFE7D9',
      '#C7BFD6',
    ]);
  const crown = new Kit();
  const lobes = [
    [0, 3.7, 0, 0.78],
    [0.1, 4.35, 0, 0.56],
  ];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + roll() * 0.7;
    lobes.push([Math.sin(a) * 0.72, 2.75 + roll() * 0.95, Math.cos(a) * 0.72, 0.5 + roll() * 0.16]);
  }
  lobes.forEach(([x, y, z, r], i) =>
    crown.add(ball(r, r * 1.12, r, i ? 20 : 24), i % 3 === 1 ? ['#74C27B', '#4E9E68'] : ['#8AD18A', '#5FB072'], {
      p: [x, y, z],
    }),
  );
  return { trunk: trunk.geometry(), crown: crown.geometry() };
}

/** The old lime tree on the green, and the bench that goes all around it. */
export const RING = { near: 1.05, far: 1.52, high: 0.45, seats: 6 };
function lime() {
  const { x, z } = PLACES.lime;
  const y = heightAt(x, z);
  const roll = dice(3);
  const trunk = new Kit();
  trunk.add(
    sweep(
      [
        [0, -0.4, 0],
        [0.05, 0.6, 0.02],
        [-0.06, 1.7, 0],
        [0.04, 3, 0],
      ],
      [0.78, 0.55, 0.47, 0.42],
      { rows: 10, seg: 14 },
    ),
    BARK,
  );
  for (let n = 0; n < 5; n += 1) {
    const a = (n / 5) * TAU + 0.3;
    trunk.add(
      limb(
        [Math.sin(a) * 0.35, 0.28, Math.cos(a) * 0.35],
        [Math.sin(a) * 0.95, -0.12, Math.cos(a) * 0.95],
        0.2,
        0.1,
        8,
      ),
      BARK,
    );
    trunk.add(
      limb([0, 2.3 + 0.12 * n, 0], [Math.sin(a) * 1.8, 3.7 + roll() * 0.5, Math.cos(a) * 1.8], 0.24, 0.12, 8),
      BARK,
    );
  }
  // A knothole. Somebody lives there who is never at home.
  trunk.add(ball(0.17, 0.22, 0.1, 14), DARK, { p: [0.02, 1.86, 0.42] });
  // The bench: planks in a ring, on short legs.
  const planks = 14;
  for (let n = 0; n < planks; n += 1) {
    const a = (n / planks) * TAU;
    const middle = (RING.near + RING.far) / 2;
    trunk.add(
      slab((TAU * middle) / planks + 0.05, 0.07, RING.far - RING.near, 0.03, 0.02, 3),
      n % 2 ? ['#DDA56A', '#C08450'] : ['#D2985C', '#B27A48'],
      { p: [Math.sin(a) * middle, RING.high, Math.cos(a) * middle], r: [0, (a * 180) / Math.PI, 0] },
    );
    if (n % 2)
      trunk.add(
        limb(
          [Math.sin(a) * (middle + 0.05), -0.2, Math.cos(a) * (middle + 0.05)],
          [Math.sin(a) * middle, RING.high, Math.cos(a) * middle],
          0.055,
          0.05,
          7,
        ),
        DARK,
      );
  }
  const crown = new Kit();
  const lobes = [
    [0, 5.9, 0, 2.3],
    [0.3, 7.3, -0.2, 1.5],
  ];
  for (let n = 0; n < 9; n += 1) {
    const a = (n / 9) * TAU + roll() * 0.3;
    lobes.push([
      Math.sin(a) * (2.1 + roll() * 0.3),
      4.5 + roll() * 0.9,
      Math.cos(a) * (2.1 + roll() * 0.3),
      1.25 + roll() * 0.35,
    ]);
  }
  for (let n = 0; n < 6; n += 1) {
    const a = (n / 6) * TAU + 0.5;
    lobes.push([Math.sin(a) * 1.5, 6.4 + roll() * 0.5, Math.cos(a) * 1.5, 1.1 + roll() * 0.2]);
  }
  lobes.forEach(([a, b, c, r], i) => crown.add(ball(r, r * 0.9, r, 22), i % 3 === 2 ? DEEP : LEAF, { p: [a, b, c] }));
  for (let n = 0; n < 26; n += 1) {
    const [a, b, c, r] = lobes[Math.floor(roll() * lobes.length)];
    const [turn, up] = [roll() * TAU, 0.15 + roll() * 0.7];
    const flat = Math.sqrt(1 - up * up);
    crown.add(ball(0.52, 0.5, 0.52, 12), SPOT, {
      p: [a + Math.sin(turn) * flat * r * 0.76, b + up * r * 0.7, c + Math.cos(turn) * flat * r * 0.76],
    });
  }
  return { at: { x, y, z }, trunk, crown };
}

/* ---------------------------------------------------------------- everything together */

/**
 * clear: where nothing grows, as { x, z, r }. The answer has what one bumps into, show(at, seen) for every few pictures,
 * grow() for the seasons and part() for whatever is put up.
 */
export function greenery(clear) {
  const { detail } = quality;
  quality.detail = detail * 0.6;
  const g = new THREE.Group();
  const roll = dice(99);
  const free = (x, z, r) => clear.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r);
  const woods = planting(clear);
  const trees = Object.values(woods).flat();
  const solid = [
    ...[...woods.fruit, ...woods.birch, ...woods.fir].map((t) => ({ x: t.x, z: t.z, r: 0.42 * t.s, wide: 1.5 * t.s })),
    { x: PLACES.lime.x, z: PLACES.lime.z, r: RING.far, wide: 3.4 },
  ];
  /** Behind the horizon nobody misses a tree, and tufts of grass much sooner. */
  const [FAR, CLOSE] = [96, 46];
  const sway = toon({ wave: 0.35, veil: true, leaf: true, snow: true });
  const needles = toon({ wave: 0.2, veil: true, snow: true });
  const hang = toon({ wave: 0.35, veil: true, fruit: true });
  const fruits = [];
  /** Some of each kind have another shape than the others. */
  const plant = (kind, places, shapes, crown) =>
    shapes.forEach((shape, k) => {
      const mine = places.filter((_, i) => i % shapes.length === k);
      if (!mine.length) return;
      const meshes = [
        planted(shape.trunk, mine, OPEN, { reach: FAR }),
        planted(shape.crown, mine, crown, { reach: FAR }),
      ];
      if (shape.apples) {
        meshes.push(planted(shape.apples, mine, hang, { shadow: false, reach: 60 }));
        fruits.push(meshes.at(-1));
      }
      g.add(...meshes);
      // Each tree knows how it is shaken.
      mine.forEach((one, n) =>
        Object.assign(one, { kind, lean: (way) => meshes.forEach((mesh) => mesh.userData.lean(n, way)) }),
      );
    });
  plant('fruit', woods.fruit, [5, 12, 31].map(treeShape), sway);
  plant('birch', woods.birch, [4, 9].map(birch), sway);
  plant('fir', woods.fir, [2, 6].map(fir), needles);

  const old = lime();
  const tree = new THREE.Group();
  const top = new THREE.Mesh(old.crown.geometry(), sway);
  top.castShadow = true;
  top.receiveShadow = true;
  tree.add(old.trunk.mesh([0, 0, 0], VEIL), top);
  tree.position.set(old.at.x, old.at.y, old.at.z);
  g.add(tree);

  /* bushes: a few near the harbour as ever, the rest wherever the island is not lived in */
  const bush = new Kit();
  for (const [x, y, z, s] of [
    [0, 0.3, 0, 0.62],
    [0.55, 0.2, 0.1, 0.44],
    [-0.5, 0.22, 0.12, 0.48],
    [0.1, 0.25, 0.42, 0.42],
  ])
    bush.add(ball(s, s * 0.86, s, 12), LEAF, { p: [x, y, z] });
  for (const [x, y, z] of [
    [0.1, 0.72, 0.3],
    [-0.52, 0.5, 0.42],
    [0.62, 0.42, 0.34],
  ])
    bush.add(ball(0.18, 0.18, 0.14, 8), SPOT, { p: [x, y, z] });
  const anywhere = () => [ISLAND.x + (roll() * 2 - 1) * ISLAND.rx, ISLAND.z + (roll() * 2 - 1) * ISLAND.rz];
  const yard = (x, z, more = 0) =>
    YARDS.some((one) => Math.abs(one.x - x) < 8 + more && z > one.z - 8 - more && z < one.z + 16 + more);
  const bushes = [];
  for (let i = 0; i < 3000 && bushes.length < 88; i += 1) {
    const [x, z] = anywhere();
    if (
      yard(x, z) ||
      !isMeadow(x, z, 1) ||
      !free(x, z, 1) ||
      toPaths(x, z) < 1.9 ||
      trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.2)
    )
      continue;
    bushes.push({ x, z, s: 0.75 + roll() * 0.8, turn: roll() * TAU });
  }
  const thicket = planted(bush.geometry(), bushes, toon({ wave: 0.3, veil: true, leaf: true, snow: true }), {
    reach: FAR,
  });
  g.add(thicket);
  bushes.forEach((one, n) =>
    Object.assign(one, { lean: (way) => thicket.userData.lean(n, way), isGone: () => thicket.userData.isOff(n) }),
  );

  /* tufts of grass and small flowers, more of them where nobody lives yet */
  const blades = (tones) => {
    const tuft = new Kit();
    for (const [x, r, h] of [
      [-0.05, 16, 0.2],
      [0, 0, 0.27],
      [0.05, -18, 0.21],
    ])
      tuft.add(
        grid((u, v) => new THREE.Vector3((u - 0.5) * 0.075 * (1 - v ** 1.6), h * v, 0.02 * v * v), 1, 3),
        tones,
        { r: [0, 0, r], p: [x, 0, 0] },
      );
    return tuft.geometry();
  };
  const tufts = [];
  const flowers = [[], [], []];
  for (let i = 0; i < 9000 && tufts.length < 1500; i += 1) {
    const [x, z] = anywhere();
    if (!isMeadow(x, z, 0.35) || !free(x, z, 0)) continue;
    if (i % 5) tufts.push({ x, z, s: 0.8 + roll() * 0.7, turn: roll() * TAU });
    else flowers[(i / 5) % 3].push({ x, z, s: 0.85 + roll() * 0.5, turn: roll() * TAU });
  }
  // Where nobody lives yet, flowers grow in whole patches.
  for (const [n, { x: cx, z: cz }] of YARDS.slice(1).entries())
    for (let patch = 0; patch < 7; patch += 1) {
      const [px, pz] = [cx + (roll() - 0.5) * 12, cz - 5 + roll() * 19];
      for (let i = 0; i < 13; i += 1) {
        const [a, far] = [roll() * TAU, Math.sqrt(roll()) * 1.7];
        const [x, z] = [px + Math.sin(a) * far, pz + Math.cos(a) * far * 0.8];
        if (toPaths(x, z) > 1.3) flowers[(patch + n) % 3].push({ x, z, s: 0.9 + roll() * 0.6, turn: roll() * TAU });
      }
    }
  const grass = planted(blades(['#6FC985', '#4FAE6E']), tufts, toon({ wave: 2, side: THREE.DoubleSide, leaf: true }), {
    shadow: false,
    reach: CLOSE,
  });
  g.add(grass);
  const blooms = [];
  [
    [CREAM, SUN],
    [['#F28AAA', '#D9648B'], CREAM],
    [SUN, ['#E98A3A', '#CC6F25']],
  ].forEach(([leaf, eye], k) => {
    const flower = new Kit();
    flower.add(
      turned(
        [
          [0.012, 0],
          [0.01, 0.22],
        ],
        5,
      ),
      LEAF,
    );
    for (let i = 0; i < 5; i += 1) {
      flower.add(ball(0.055, 0.02, 0.04, 7), leaf, { p: [0.06, 0, 0] });
      put(put(flower.parts.at(-1), { r: [0, i * 72, 0] }), { r: [24, 0, 0], p: [0, 0.22, 0] });
    }
    flower.add(ball(0.035, 0.025, 0.035, 8), eye, { p: [0, 0.235, 0.005] });
    blooms.push(planted(flower.geometry(), flowers[k], toon({ wave: 1.6 }), { shadow: false, reach: CLOSE }));
    g.add(blooms.at(-1));
  });

  /* the beach all around: stiff grass where the meadow ends, stones and shells below it */
  const reeds = [];
  for (let i = 0; i < 1200 && reeds.length < 260; i += 1) {
    const { x, z } = strand(4.4).at(roll() * strand(4.4).length);
    const [px, pz] = [x + (roll() - 0.5) * 2.4, z + (roll() - 0.5) * 2.4];
    if (isMeadow(px, pz, -0.4) || fromShore(px, pz) < 3.2 || toPaths(px, pz) < 1.5 || !free(px, pz, 0.3)) continue;
    reeds.push({ x: px, z: pz, s: 1.2 + roll() * 0.8, turn: roll() * TAU });
  }
  const dune = planted(blades(['#CFCB82', '#A9A462']), reeds, toon({ wave: 2.2, side: THREE.DoubleSide }), {
    shadow: false,
    reach: CLOSE,
  });
  g.add(dune);
  const stones = new Kit();
  let shells = 0;
  for (let i = 0; i < 150; i += 1) {
    const line = strand(0.6 + Math.round(roll() * 8) * 0.55);
    const { x, z } = line.at(roll() * line.length);
    if (!free(x, z, 0.4)) continue;
    const y = heightAt(x, z);
    if (i % 3)
      stones.add(
        ball(0.05 + roll() * 0.11, 0.04 + roll() * 0.05, 0.05 + roll() * 0.08, 7),
        roll() > 0.5 ? ROCK : ['#EADBBB', '#CDB68C'],
        { p: [x, y + 0.02, z], r: [0, roll() * 180, 0] },
      );
    else {
      shells += 1;
      for (let k = -2; k <= 2; k += 1)
        stones.add(
          limb([0, 0.02, 0], [Math.sin(k * 0.32) * 0.11, 0.035, Math.cos(k * 0.32) * 0.11], 0.012, 0.026, 4),
          i % 2 ? ['#F9C7D5', '#E39DB3'] : CREAM,
          { p: [x, y + 0.01, z], r: [0, i * 53, 0] },
        );
    }
  }
  g.add(stones.mesh());
  quality.detail = detail;

  const show = (at, seen) => g.children.forEach((mesh) => mesh.userData.show?.(at, seen));
  /** What is there at this time of the year: a share of the grass and of each kind of flower, and whether anything hangs in the trees. */
  const grow = ({ tufts: some = 1, flowers: open = [1, 1, 1], fruit = true }) => {
    grass.userData.share = some;
    dune.userData.share = Math.max(0.5, some);
    blooms.forEach((mesh, k) => (mesh.userData.share = open[k]));
    for (const mesh of fruits) mesh.visible = fruit;
  };
  /** Bushes, grass and flowers make room for whatever is put up. */
  const part = (covers) => {
    for (const [mesh, r] of [[thicket, 0.72], [grass, 0.05], [dune, 0.05], ...blooms.map((mesh) => [mesh, 0.07])])
      mesh.userData.part(covers, r);
  };
  return { group: g, solid, shells, show, grow, part, trees, bushes, lime: tree };
}
