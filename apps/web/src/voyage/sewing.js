/*
 * Fluffi's sewing room: a deck over the shallow water, with a spool of thread as big as a table to
 * turn on. Metres, as everywhere outside the figures.
 */
import * as THREE from 'three';
import { dice, pennants, pole } from '../bay.js';
import { ball, band, Kit, limb, ring, slab, sweep, turned } from '../kit.js';
import { heightAt } from '../land.js';

const TAU = Math.PI * 2;
const WOOD = [
  ['#DDA56A', '#C98A52'],
  ['#D3985C', '#BC7E48'],
  ['#E4B078', '#CD9159'],
];
const TIMBER = ['#A56B42', '#8A5633'];
const CREAM = ['#FFF8EC', '#E9DEC9'];
const BERRY = ['#E0527B', '#C63E68'];
const PINK = ['#F28AAA', '#D9648B'];
const TEAL = ['#27BFB0', '#1FA79B'];
const SUN = ['#FFD24A', '#F2B92E'];
const SKY = ['#8FD3F4', '#66B4DC'];
const LILAC = ['#9B6BD6', '#7C4DB8'];
const PLUM = ['#4A3560', '#35254A', 0.5];
const GOLD = ['#FFD66B', '#E0A52A', 0.8];
const STEEL = ['#DCE2EF', '#A9B4CF', 0.6];
const board = (w, h, d, edge = 0.02) => slab(w, h, d, edge * 1.5, edge, 1, 1);

/** Where the middle of the deck lies, how far it reaches, and how high it stands. */
export const DECK = { x: -3.6, z: 5.6, r: 3.35, y: 0.62 };
/** The spool: whoever stands on it stands this high above the deck. */
const SPOOL = { r: 0.92, high: 0.46 };

function deck(kit) {
  const roll = dice(41);
  const { r } = DECK;
  const wide = 0.36;
  for (let i = -9; i <= 9; i += 1) {
    const x = i * (wide + 0.012);
    if (Math.abs(x) > r - 0.1) continue;
    const long = 2 * Math.sqrt(r * r - x * x) - 0.05 + (roll() - 0.5) * 0.16;
    kit.add(board(wide, 0.09, long, 0.016), WOOD[Math.floor(roll() * 3)], {
      p: [x, -0.045 + (roll() - 0.5) * 0.008, (roll() - 0.5) * 0.08],
    });
  }
  for (const z of [-1.9, 0, 1.9])
    kit.add(board(2 * Math.sqrt(r * r - z * z) - 0.5, 0.16, 0.14), TIMBER, { p: [0, -0.17, z] });
  // Posts down to the ground, wherever that is.
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU + 0.2;
    const [x, z] = [Math.sin(a) * (r - 0.35), Math.cos(a) * (r - 0.35)];
    const floor = heightAt(DECK.x + x, DECK.z + z) - DECK.y - 0.3;
    kit.add(limb([x, floor, z], [x, -0.1, z], 0.13, 0.12, 12), TIMBER);
  }
}

/** The spool turns, everything else stays where it is. */
function spool() {
  const kit = new Kit();
  const { r, high } = SPOOL;
  const disc = (y0, y1) =>
    turned(
      [
        [0, y0],
        [r - 0.03, y0],
        [r, y0 + 0.03],
        [r, y1 - 0.03],
        [r - 0.03, y1],
        [0, y1],
      ],
      56,
    );
  kit.add(disc(0.02, 0.12), WOOD[0]).add(disc(high - 0.1, high), WOOD[2]);
  kit.add(ring(r * 0.62, 0.014, 48, 6), TIMBER, { p: [0, high, 0], r: [90, 0, 0] });
  // The thread, wound in many layers.
  const n = 9;
  for (let i = 0; i < n; i += 1)
    kit.add(ring(0.7, 0.026, 60, 8), i % 2 ? BERRY : PINK, {
      p: [0, 0.135 + ((high - 0.25) * i) / (n - 1), 0],
      r: [90, 0, 0],
    });
  kit.add(
    turned(
      [
        [0.7, 0.1],
        [0.7, high - 0.08],
      ],
      48,
    ),
    BERRY,
  );
  return kit;
}

/** Fluffi's tub: staves, two hoops, and water up to the brim. */
function tub(kit, [x, z]) {
  const staves = 18;
  for (let i = 0; i < staves; i += 1) {
    const a = (i / staves) * TAU;
    const g = band(
      [
        [Math.sin(a) * 0.5, 0.02, Math.cos(a) * 0.5],
        [Math.sin(a) * 0.6, 0.3, Math.cos(a) * 0.6],
        [Math.sin(a) * 0.64, 0.56, Math.cos(a) * 0.64],
      ],
      (t) => 0.098 + 0.024 * t,
      0.032,
      () => new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)),
      { rows: 6, seg: 8 },
    );
    kit.add(g, WOOD[i % 3], { p: [x, 0, z] });
  }
  kit.add(
    turned(
      [
        [0, 0.05],
        [0.5, 0.05],
      ],
      30,
    ),
    TIMBER,
    { p: [x, 0, z] },
  );
  for (const [r, y] of [
    [0.575, 0.16],
    [0.655, 0.44],
  ])
    kit.add(ring(r, 0.022, 44, 7), STEEL, { p: [x, y, z], r: [90, 0, 0] });
}
const water = (r, high, tone) => {
  const kit = new Kit();
  kit.add(
    turned(
      [
        [0, high],
        [r, high],
      ].reverse(),
      40,
    ),
    tone,
  );
  for (const [q, w] of [
    [r * 0.62, 0.006],
    [r * 0.86, 0.008],
  ])
    kit.add(ring(q, w, 40, 4), ['#FFFFFF', '#DDF3FB'], { p: [0, high + 0.002, 0], r: [90, 0, 0] });
  const mesh = kit.mesh();
  mesh.castShadow = false;
  return mesh;
};

/** The tub on its own, to be carried on board. */
export function bathtub() {
  const kit = new Kit();
  tub(kit, [0, 0]);
  const group = new THREE.Group();
  group.add(kit.mesh(), water(0.61, 0.49, ['#9BE0EC', '#7CC8DC', 0.4]));
  return group;
}

/** The sewing machine, on a table of planks. */
function machine(kit, x, z, turn) {
  const from = kit.parts.length;
  kit.add(board(1.36, 0.07, 0.74, 0.02), WOOD[2], { p: [0, 0.78, 0] });
  for (const [a, b] of [
    [-0.56, -0.26],
    [0.56, -0.26],
    [-0.56, 0.26],
    [0.56, 0.26],
  ])
    kit.add(limb([a * 1.05, 0, b * 1.1], [a, 0.76, b], 0.045, 0.04, 8), TIMBER);
  kit.add(limb([-0.56, 0.24, 0], [0.56, 0.24, 0], 0.03, 0.03, 8), TIMBER);
  const t = 0.815;
  kit.add(slab(0.86, 0.07, 0.36, 0.06, 0.02, 6), PLUM, { p: [0.03, t + 0.035, 0] });
  // Column, arm and head in one curve.
  kit.add(
    sweep(
      [
        [0.36, t + 0.05, 0],
        [0.37, t + 0.22, 0],
        [0.31, t + 0.37, 0],
        [0.12, t + 0.41, 0],
        [-0.14, t + 0.4, 0],
        [-0.27, t + 0.38, 0],
      ],
      [0.1, 0.082, 0.085, 0.066, 0.07, 0.085],
      { rows: 36, seg: 18 },
    ),
    PLUM,
  );
  kit.add(limb([-0.28, t + 0.4, 0], [-0.28, t + 0.2, 0], 0.062, 0.05, 14), PLUM);
  kit.add(limb([-0.28, t + 0.2, 0], [-0.28, t + 0.08, 0], 0.009, 0.006, 8), STEEL);
  kit.add(slab(0.09, 0.012, 0.13, 0.02, 0.005, 3), STEEL, { p: [-0.28, t + 0.085, 0.02] });
  kit.add(ring(0.115, 0.026, 32, 9), STEEL, { p: [0.49, t + 0.26, 0], r: [0, 90, 0] });
  for (let i = 0; i < 3; i += 1)
    kit.add(
      limb(
        [0.49, t + 0.26 + 0.1 * Math.cos((i * TAU) / 3), 0.1 * Math.sin((i * TAU) / 3)],
        [0.49, t + 0.26, 0],
        0.012,
        0.012,
        6,
      ),
      STEEL,
    );
  kit.add(ball(0.03, 0.03, 0.03, 12), BERRY, { p: [0.52, t + 0.36, 0] });
  // Gold scrolls and a reel on top.
  for (const s of [-1, 1])
    kit.add(
      sweep(
        [
          [-0.12, t + 0.39, s * 0.066],
          [-0.02, t + 0.44, s * 0.062],
          [0.08, t + 0.39, s * 0.066],
          [0.17, t + 0.43, s * 0.064],
        ],
        0.008,
        { rows: 20, seg: 6 },
      ),
      GOLD,
    );
  kit.add(limb([0.1, t + 0.46, 0], [0.1, t + 0.6, 0], 0.045, 0.045, 14), TEAL);
  for (const y of [0.47, 0.6])
    kit.add(
      turned(
        [
          [0, 0],
          [0.058, 0],
          [0.058, 0.016],
          [0, 0.016],
        ],
        20,
      ),
      WOOD[0],
      { p: [0.1, t + y, 0] },
    );
  // Cloth that runs under the needle and over the edge of the table.
  kit.add(
    band(
      [
        [-0.28, t + 0.082, -0.1],
        [-0.28, t + 0.078, 0.16],
        [-0.29, t + 0.03, 0.31],
        [-0.3, t - 0.1, 0.42],
        [-0.32, t - 0.42, 0.45],
        [-0.3, t - 0.66, 0.5],
      ],
      0.2,
      0.008,
      () => new THREE.Vector3(1, 0, 0),
      { rows: 30, seg: 8 },
    ),
    SKY,
  );
  // Pincushion and scissors.
  kit.add(ball(0.07, 0.05, 0.07, 18), ['#E2574C', '#C03A38', 0.2], { p: [0.5, t + 0.05, 0.26] });
  kit.add(ball(0.028, 0.012, 0.028, 10), ['#5DBB78', '#3D9467'], { p: [0.5, t + 0.1, 0.26] });
  for (const [a, b, tone] of [
    [-0.03, 0.02, SUN],
    [0.03, 0.01, TEAL],
    [0.01, -0.04, CREAM],
  ])
    kit
      .add(
        limb([0.5 + a * 0.6, t + 0.08, 0.26 + b * 0.6], [0.5 + a * 1.7, t + 0.15, 0.26 + b * 1.7], 0.003, 0.003, 5),
        STEEL,
      )
      .add(ball(0.011, 0.011, 0.011, 8), tone, { p: [0.5 + a * 1.7, t + 0.15, 0.26 + b * 1.7] });
  for (const part of kit.parts.slice(from)) part.rotateY(turn).translate(x, 0, z);
}

/** Rolls of cloth, each with a spiral at its end. */
function rolls(kit, x, z) {
  const list = [
    [0, 0.17, 0, 1.25, BERRY, CREAM],
    [0.37, 0.17, 0.05, 1.12, TEAL, CREAM],
    [-0.36, 0.16, -0.04, 1.2, SUN, BERRY],
    [0.19, 0.49, 0.02, 1.16, LILAC, SUN],
    [-0.18, 0.48, 0, 1.3, SKY, CREAM],
  ];
  for (const [dx, y, dz, long, tone, stripe] of list) {
    const r = 0.165;
    kit.add(
      sweep(
        [
          [x + dx, y, z + dz - long / 2],
          [x + dx, y, z + dz + long / 2],
        ],
        r,
        { rows: 2, seg: 26 },
      ),
      tone,
    );
    for (let i = 0; i < 6; i += 1)
      kit.add(ring(r + 0.002, 0.012, 30, 5), stripe, {
        p: [x + dx, y, z + dz - long / 2 + 0.12 + (i * (long - 0.24)) / 5],
      });
    const spiral = Array.from({ length: 26 }, (_, i) => {
      const q = 0.02 + (i / 25) * 0.125;
      return [x + dx + Math.cos(i * 0.74) * q, y + Math.sin(i * 0.74) * q, z + dz + long / 2 + 0.004];
    });
    kit.add(sweep(spiral, 0.007, { rows: 80, seg: 5 }), CREAM);
  }
  for (const s of [-1, 1])
    kit
      .add(limb([x + s * 0.58, 0, z + 0.2], [x + s * 0.54, 0.34, z + 0.2], 0.035, 0.03, 8), TIMBER)
      .add(limb([x + s * 0.58, 0, z - 0.25], [x + s * 0.54, 0.34, z - 0.25], 0.035, 0.03, 8), TIMBER);
}

/** A basket of thread. */
function basket(kit, x, z) {
  for (let i = 0; i < 6; i += 1)
    kit.add(ring(0.27 + 0.018 * i, 0.028, 34, 7), WOOD[i % 2 ? 0 : 1], { p: [x, 0.04 + i * 0.05, z], r: [90, 0, 0] });
  kit.add(
    turned(
      [
        [0, 0.05],
        [0.28, 0.05],
      ],
      24,
    ),
    TIMBER,
    { p: [x, 0, z] },
  );
  const roll = dice(8);
  [BERRY, SUN, TEAL, LILAC, SKY, CREAM].forEach((tone, i) => {
    const a = i * 1.05;
    const q = i === 5 ? 0 : 0.17;
    kit.add(ball(0.13, 0.12, 0.13, 16), tone, {
      p: [x + Math.sin(a) * q, 0.31 + (i === 5 ? 0.09 : 0.02 * roll()), z + Math.cos(a) * q],
    });
    for (const t of [-0.5, 0.4])
      kit.add(ring(0.125, 0.008, 26, 5), CREAM, {
        p: [x + Math.sin(a) * q, 0.31 + (i === 5 ? 0.09 : 0), z + Math.cos(a) * q],
        r: [70 + t * 40, i * 50, t * 30],
      });
  });
}

export function sewingRoom() {
  const group = new THREE.Group();
  group.position.set(DECK.x, DECK.y, DECK.z);
  const kit = new Kit();
  deck(kit);
  const bath = [-2.05, -0.75];
  tub(kit, bath);
  machine(kit, 2.0, -1.0, -0.42);
  rolls(kit, 2.25, 0.78);
  basket(kit, -1.55, 1.15);
  // A thread runs off the spool, across the deck and up to the machine.
  kit.add(
    sweep(
      [
        [0.68, 0.2, 0.1],
        [0.98, 0.06, 0.42],
        [1.35, 0.022, 0.62],
        [1.62, 0.02, 0.2],
        [1.44, 0.02, -0.3],
        [1.55, 0.03, -0.62],
      ],
      0.018,
      { rows: 60, seg: 7 },
    ),
    PINK,
  );
  // Buttons that have rolled away.
  for (const [x, z, r, tone] of [
    [0.9, 1.6, 0.075, TEAL],
    [1.3, 1.95, 0.06, SUN],
    [-0.7, 1.95, 0.07, BERRY],
    [-2.5, 0.5, 0.055, SKY],
  ]) {
    kit.add(
      turned(
        [
          [0, 0.004],
          [r, 0.004],
          [r, 0.02],
          [r * 0.78, 0.028],
          [r * 0.7, 0.02],
          [0, 0.02],
        ],
        22,
      ),
      tone,
      { p: [x, 0, z] },
    );
    for (const [a, b] of [
      [-1, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
    ])
      kit.add(ball(r * 0.13, 0.004, r * 0.13, 6), ['#3A3350', '#2A2440'], {
        p: [x + a * r * 0.24, 0.022, z + b * r * 0.24],
      });
  }
  const still = kit.mesh();
  const turn = new THREE.Group();
  turn.add(spool().mesh());
  turn.position.set(0, 0, 0.35);
  const wet = water(0.61, 0.49, ['#9BE0EC', '#7CC8DC', 0.4]);
  wet.position.set(bath[0], 0, bath[1]);
  group.add(still, turn, wet);

  /* A line of pennants behind the deck. The own one will hang on it later. */
  const at = (x, z) => [DECK.x + x, DECK.z + z];
  const poles = [pole(...at(-2.75, -2.35), 4.1), pole(...at(2.75, -2.35), 4.1)];
  const line = pennants([{ from: poles[0].top, to: poles[1].top, sag: 0.42, gap: 0.56 }]);

  return {
    group,
    poles: poles.map((p) => p.group),
    line: line.group,
    /** The spool, to be turned by whoever drags. */
    spool: turn,
    stand: new THREE.Vector3(DECK.x, DECK.y + SPOOL.high, DECK.z + 0.35),
    bath: new THREE.Vector3(DECK.x + bath[0], DECK.y + 0.05, DECK.z + bath[1]),
    /** The middle of the line, where there is room for a big pennant. */
    hook: new THREE.Vector3((poles[0].top[0] + poles[1].top[0]) / 2, poles[0].top[1] - 0.42, poles[0].top[2]),
    move: (t, wind) => {
      line.move(t * 1.2, wind);
      wet.position.y = 0.008 * Math.sin(t * 2.1);
    },
  };
}
