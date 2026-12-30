/*
 * Gigi's stand by the jetty: a piece of lawn in a box that she sits on, a striped awning with a hole for her
 * neck, and beside her whatever can be planted in this season. The frame of the stand: x to the right of
 * whoever stands in front of it, z towards them, metres.
 */
import * as THREE from 'three';
import { ball, grid, Kit, limb, OPEN, plate, slab, sweep, turned, VEIL } from '../kit.js';
import { heightAt, PLACES } from '../land.js';
import { grow, placed } from './flowers.js';
import { lay } from './goods.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const PLANK = [
  ['#DDA56A', '#B97D48', 0.1],
  ['#CE9458', '#A9703E', 0.1],
];
const POST = ['#A56B42', '#7E4C2A', 0.1];
const LAWN = ['#7CC86A', '#57A551'];
const BLADE = ['#5FB45C', '#429048'];
const GREEN = ['#6FAE5C', '#548F49'];
const CREAM = ['#FFF8EC', '#E2D5BC'];
const TRIM = ['#E0527B', '#BC3A60', 0.2];
const CLAY = ['#D9794A', '#B65D33', 0.1];
const EARTH = ['#6E4930', '#553722'];
const STEEL = ['#C9D4E0', '#98A6BE', 0.5];

/** Where she sits, and how high the lawn is. The hole of the awning lies right above her. */
export const SEAT = { x: -0.075, z: -0.02, high: 0.36 };
const HOLE = { x: 0.01, z: 0.02, r: 0.2 };
const [WIDE, DEEP] = [1.8, 0.76];
/** The cloth falls towards the front and sags a little between its bars. */
const cloth = (x, z) =>
  1.485 - 0.17 * z - 0.045 * Math.cos((z / DEEP) * (Math.PI / 2)) - 0.012 * Math.cos((x / WIDE) * Math.PI);

function awning(kit) {
  const lay = (surface, columns, rows, tone) => {
    kit.add(grid(surface, columns, rows, { exact: true }), tone);
    kit.add(
      grid((u, v) => surface(u, v).add(V(0, -0.014, 0)), columns, rows, { exact: true, inside: true }),
      tone,
    );
  };
  const half = 0.26;
  const each = (WIDE - half) / 4;
  for (const s of [-1, 1])
    for (let n = 0; n < 4; n += 1) {
      const x0 = s > 0 ? half + n * each : -half - (n + 1) * each;
      lay(
        (u, v) => V(x0 + each * v, cloth(x0 + each * v, (2 * u - 1) * DEEP), (2 * u - 1) * DEEP),
        8,
        1,
        n % 2 ? CREAM : GREEN,
      );
    }
  // The middle stripe runs around the hole: from its rim out to the four sides of the stripe.
  const corner = [
    [-half, DEEP],
    [half, DEEP],
    [half, -DEEP],
    [-half, -DEEP],
  ];
  const side = (u) => {
    const f = (u % 1) * 4;
    const [a, b] = [corner[Math.floor(f) % 4], corner[(Math.floor(f) + 1) % 4]];
    return [a[0] + (b[0] - a[0]) * (f % 1), a[1] + (b[1] - a[1]) * (f % 1)];
  };
  lay(
    (u, v) => {
      const [x1, z1] = side(u);
      const far = Math.hypot(x1 - HOLE.x, z1 - HOLE.z);
      const [x, z] = [
        HOLE.x + ((x1 - HOLE.x) / far) * (HOLE.r + (far - HOLE.r) * (1 - v)),
        HOLE.z + ((z1 - HOLE.z) / far) * (HOLE.r + (far - HOLE.r) * (1 - v)),
      ];
      return V(x, cloth(x, z), z);
    },
    40,
    3,
    CREAM,
  );
  const rim = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU;
    const [x, z] = [HOLE.x + Math.sin(a) * HOLE.r, HOLE.z + Math.cos(a) * HOLE.r];
    return [x, cloth(x, z) - 0.004, z];
  });
  kit.add(sweep(rim, 0.026, { closed: true, caps: false, rows: 40, seg: 8 }), TRIM);
  // Scallops along the front.
  const tongue = (x, w, tone) => {
    const flap = plate(
      `M${-w / 2},0 L${w / 2},0 C${w / 2},${w * 0.42} ${w * 0.2},${w * 0.5} 0,${w * 0.5} C${-w * 0.2},${w * 0.5} ${-w / 2},${w * 0.42} ${-w / 2},0 Z`,
      0.02,
      0.005,
      5,
    );
    kit.add(flap, tone, { p: [x, cloth(x, DEEP) + 0.004, DEEP + 0.004], r: [-6, 0, 0] });
  };
  tongue(0, half * 2 - 0.012, CREAM);
  for (const s of [-1, 1])
    for (let n = 0; n < 4; n += 1) tongue(s * (half + (n + 0.5) * each), each - 0.012, n % 2 ? CREAM : GREEN);
}

function frame(kit) {
  for (const x of [-WIDE + 0.14, WIDE - 0.14])
    for (const z of [-DEEP + 0.1, DEEP - 0.1]) {
      kit.add(limb([x, -0.35, z], [x, cloth(x, z) - 0.02, z], 0.045, 0.04, 9), POST);
      kit.add(ball(0.05, 0.03, 0.05, 9), POST, { p: [x, cloth(x, z) + 0.012, z] });
    }
  for (const z of [-DEEP + 0.02, DEEP - 0.02])
    kit.add(
      limb([-WIDE + 0.03, cloth(WIDE, z) - 0.045, z], [WIDE - 0.03, cloth(WIDE, z) - 0.045, z], 0.026, 0.026, 8),
      POST,
    );

  /* the lawn in its box */
  const [w, d, h] = [0.68, 0.5, SEAT.high];
  for (const s of [-1, 1])
    for (const [n, y] of [
      [0, 0.085],
      [1, 0.25],
    ]) {
      kit.add(slab(w * 2 + 0.05, 0.158, 0.05, 0.014, 0.01, 1), PLANK[n], { p: [0, y, s * d] });
      kit.add(slab(0.05, 0.158, d * 2 - 0.05, 0.014, 0.01, 1), PLANK[1 - n], { p: [s * w, y, 0] });
    }
  for (const x of [-w - 0.01, w + 0.01])
    for (const z of [-d - 0.01, d + 0.01])
      kit.add(slab(0.09, h + 0.16, 0.09, 0.014, 0.01, 1), POST, { p: [x, (h + 0.02) / 2 - 0.05, z] });
  kit.add(slab(w * 2 - 0.03, 0.08, d * 2 - 0.03, 0.035, 0.03, 2, 2), LAWN, { p: [0, h - 0.042, 0] });
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.4;
    const [x, z] = [
      Math.sin(a) * (0.42 + (0.2 * ((i * 7) % 5)) / 5) * 1.02,
      Math.cos(a) * (0.32 + (0.12 * ((i * 3) % 4)) / 4),
    ];
    for (const k of [-1, 1])
      kit.add(
        limb(
          [x + k * 0.01, h - 0.02, z],
          [x + k * (0.03 + 0.01 * (i % 3)), h + 0.05 + 0.02 * (i % 3), z + 0.01 * k],
          0.009,
          0.002,
          4,
        ),
        i % 3 ? BLADE : LAWN,
      );
  }
  for (const [x, z] of [
    [-0.52, 0.36],
    [0.24, 0.42],
    [-0.3, 0.43],
    [0.56, -0.3],
    [-0.58, -0.12],
  ]) {
    for (let i = 0; i < 6; i += 1)
      kit.add(
        ball(0.016, 0.006, 0.009, 6)
          .translate(0.02, 0, 0)
          .rotateY((i / 6) * TAU),
        CREAM,
        { p: [x, h + 0.03, z] },
      );
    kit.add(ball(0.013, 0.01, 0.013, 7), ['#FFD24A', '#E5AE28'], { p: [x, h + 0.034, z] });
  }

  /* steps on both sides */
  for (const s of [-1, 1])
    for (const [y, z] of STEPS) {
      kit.add(slab(0.84, 0.04, 0.31, 0.014, 0.01, 1), PLANK[0], { p: [s * 1.17, y - 0.02, z] });
      for (const x of [0.79, 1.55])
        kit.add(slab(0.045, y + 0.1, 0.27, 0.01, 0.008, 1), PLANK[1], { p: [s * x, (y - 0.04) / 2 - 0.05, z] });
    }

  /* the plant book lies open on the lowest step */
  const book = { p: [-1.17, STEPS[0][0] + 0.075, STEPS[0][1] + 0.01], r: [24, 0, 0] };
  const lying = (geometry, tone, x, y, z) => kit.add(geometry.translate(x, y, z), tone, book);
  lying(slab(0.56, 0.02, 0.36, 0.012, 0.008, 1), ['#4F8C45', '#3B7035', 0.2], 0, -0.012, 0);
  for (const s of [-1, 1]) {
    lying(slab(0.255, 0.03, 0.32, 0.012, 0.01, 2).rotateZ(s * 0.05), CREAM, s * 0.132, 0.014, 0);
    for (let i = 0; i < 5; i += 1)
      lying(
        ball(0.028, 0.006, 0.028, 8)
          .translate(0, 0, 0.034)
          .rotateY((i / 5) * TAU),
        s < 0 ? ['#E0527B', '#BC3A60'] : ['#FFC23A', '#E09A1C'],
        s * 0.135,
        0.036,
        -0.05,
      );
    lying(ball(0.02, 0.008, 0.02, 8), s < 0 ? ['#FFD24A', '#E5AE28'] : ['#8A5633', '#69401F'], s * 0.135, 0.039, -0.05);
    for (const z of [0.06, 0.095, 0.13])
      lying(slab(z > 0.12 ? 0.11 : 0.17, 0.004, 0.012, 0.002, 0.001, 1), ['#B9AF9C', '#A0967F'], s * 0.135, 0.032, z);
  }

  /* a rake leans at the back post */
  kit.add(limb([1.74, -0.06, -0.42], [1.68, 1.28, -0.66], 0.018, 0.018, 7), PLANK[1]);
  kit.add(limb([1.6, 1.29, -0.74], [1.76, 1.29, -0.58], 0.02, 0.02, 7), STEEL);
  for (let i = 0; i < 5; i += 1)
    kit.add(
      limb([1.61 + i * 0.035, 1.29, -0.73 + i * 0.035], [1.655 + i * 0.035, 1.25, -0.775 + i * 0.035], 0.009, 0.005, 5),
      STEEL,
    );
}
/** From the lowest to the highest: how high a step is, and how far in front. */
const STEPS = [
  [0.26, 0.46],
  [0.5, 0.13],
  [0.74, -0.2],
];

/** A flowerpot with something growing in it. */
const pot = (kit, [x, y, z], r, make, s = 0.52) => {
  kit.add(
    turned(
      [
        [0.001, 0],
        [r * 0.66, 0],
        [r * 0.7, 0.01],
        [r * 0.9, r * 1.15],
        [r * 1.04, r * 1.16],
        [r * 1.06, r * 1.5],
        [r * 0.9, r * 1.52],
        [r * 0.86, r * 1.36],
        [0.001, r * 1.32],
      ],
      18,
    ),
    CLAY,
    { p: [x, y, z] },
  );
  kit.add(ball(r * 0.86, r * 0.16, r * 0.86, 10), EARTH, { p: [x, y + r * 1.34, z] });
  placed(kit, make, { p: [x, y + r * 1.4, z], turn: x * 7 + z * 3, s });
};
/** What stands on the steps in a season: pots with its flower, bags with its seeds, roots of its bush. */
function display(kit, season, about) {
  const now = about.plants.filter(({ seasons }) => seasons.includes(season));
  const flower = now.find(({ fruit }) => !fruit);
  const bush = now.find(({ fruit }) => fruit);
  const { seeds: colours } = about;
  if (flower) {
    STEPS.slice(1).forEach(([y, z], row) =>
      [-1, 0, 1].forEach((k, i) =>
        pot(
          kit,
          [-1.17 + k * 0.26, y, z],
          0.095,
          () => grow(kit, flower.id, colours[(i + row) % colours.length], 4),
          flower.id === 'sunflower' ? 0.4 : 0.52,
        ),
      ),
    );
    for (const [x, step, s] of [
      [0.905, 2, 0.5],
      [1.17, 2, 0.55],
      [1.435, 2, 0.5],
      [0.98, 1, 0.54],
    ])
      placed(kit, () => lay(kit, flower.seed), { p: [x, ...STEPS[step]], turn: (1.17 - x) * 0.5, s });
  }
  if (bush)
    for (const [x, step, s] of [
      [1.37, 1, 0.56],
      [0.99, 0, 0.6],
      [1.35, 0, 0.54],
    ])
      placed(kit, () => lay(kit, bush.seed), { p: [x, ...STEPS[step]], turn: x * 4, s });
  // The little one beside her gets most of the water.
  pot(kit, [0.53, SEAT.high - 0.01, 0.1], 0.075, () =>
    grow(kit, (flower ?? now[0] ?? about.plants[0]).id, colours[0], 1),
  );
}

/** The stand on the bay. dress(season) lays out what can be planted now. */
export function stall(about) {
  const { x, z, turn } = PLACES.stall;
  const group = new THREE.Group();
  const [roof, below] = [new Kit(), new Kit()];
  awning(roof);
  frame(below);
  /** Below the awning no snow falls. */
  const dry = (kit) => {
    const mesh = kit.mesh([0, 0, 0], VEIL);
    mesh.userData.dry = true;
    return mesh;
  };
  group.add(roof.mesh([0, 0, 0], OPEN), dry(below));
  group.position.set(x, heightAt(x, z), z);
  group.rotation.y = turn;
  let shown = null;
  let goods = null;
  return {
    group,
    solid: {
      boxes: [{ place: PLACES.stall, x: 0, z: 0, w: WIDE - 0.08, d: DEEP - 0.12, high: heightAt(x, z) + 1.5 }],
      circles: [],
    },
    dress(season) {
      if (season === shown) return;
      shown = season;
      if (goods) {
        group.remove(goods);
        goods.traverse((o) => o.geometry?.dispose());
      }
      const things = new Kit();
      display(things, season, about);
      group.add((goods = dry(things)));
    },
  };
}
