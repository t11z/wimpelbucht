/*
 * Okto, the painter, in 3D: an octopus on a drum, with every arm busy. Measured in the units of the drawing:
 * the origin lies under the middle of the drum, x points to the viewer's right, y up, z towards the viewer.
 */
import * as THREE from 'three';
import { Face } from '../faces.js';
import { Body, ball, grid, Kit, limb, plate, sweep, turned } from '../kit.js';
import { decal, joint, UNIT } from './figures.js';
import { patch, tube } from './gigi.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SKIN = ['#CF5FA6', '#A9418A', 0.25];
const SKIN_DARK = ['#BD5099', '#97397D', 0.2];
const SUCKER = ['#F7C6E0', '#DDA0C4', 0.1];
const DRUM = ['#E0527B', '#B63C63', 0.35];
const GOLD = ['#FFD24A', '#D9A22A', 0.4];
const GOLD_DARK = ['#F2B92E', '#C99A24', 0.3];
const CREAM = ['#FFF8EC', '#E4D8C0', 0.1];
const WOOD = ['#8A5633', '#69401F', 0.1];
const BERET = ['#F2B92E', '#C99A24'];
const BERET_DARK = ['#D0A026', '#A67E1B'];
const TEAL = ['#27BFB0', '#1C9C90', 0.4];
const MITTENS = [
  ['#E0527B', '#BC3A60'],
  ['#8C9BF2', '#6877CE'],
  ['#FFD24A', '#D9A22A'],
  ['#27BFB0', '#1C9C90'],
  ['#FFF8EC', '#E0D2B8'],
  ['#5C6BD0', '#4350AC'],
  ['#F28C4B', '#CC6C30'],
  ['#6FAE5C', '#538F49'],
];
/** The strokes on the drum, in seconds. Then it is quiet for a while. */
const ROLL = [0, 0.32, 0.64, 0.8, 0.96, 1.6, 1.92, 2.56];

export async function okto(drawing) {
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  /* the drum, which stays put when Okto hops */
  const drum = new Kit();
  drum.add(
    turned(
      [
        [80, 10],
        [80, 68],
      ],
      52,
    ),
    DRUM,
  );
  drum.add(
    turned(
      [
        [0.01, 1],
        [82.5, 1],
        [84.5, 3.5],
        [84.5, 11.5],
        [82.5, 14],
        [79, 14],
      ],
      52,
    ),
    GOLD_DARK,
  );
  drum.add(
    turned(
      [
        [79, 65],
        [82.5, 65],
        [84.5, 67.5],
        [84.5, 77.5],
        [82.5, 80],
        [79.5, 80],
        [79, 78.6],
      ],
      52,
    ),
    GOLD,
  );
  drum.add(
    turned(
      [
        [79.4, 78.8],
        [40, 79.2],
        [0.01, 79.4],
      ],
      44,
    ),
    CREAM,
  );
  const side = (a, t, out = 0) => V(Math.sin(a) * (80 + out), 14 + 52 * t, Math.cos(a) * (80 + out));
  for (let i = 0; i < 20; i += 1)
    drum.add(
      limb(side((i / 20) * TAU, i % 2, 1).toArray(), side(((i + 1) / 20) * TAU, (i + 1) % 2, 1).toArray(), 1.7, 1.7, 6),
      CREAM,
    );
  drum.add(patch(side, -0.5, 0.5, 0.17, 0.25, 1, 2.2), TEAL);
  drum.add(patch(side, -0.24, 0.27, 0.05, 0.07, 1, 2), TEAL);
  drum.add(patch(side, 0.6, 0.55, 0.13, 0.19, 3, 2.2), ['#8C9BF2', '#6877CE', 0.4]);
  drum.add(patch(side, 0.82, 0.34, 0.04, 0.06, 3, 2), ['#8C9BF2', '#6877CE', 0.4]);
  drum.add(patch(side, 2.7, 0.5, 0.16, 0.24, 2, 2.2), ['#FFD24A', '#D9A22A', 0.4]);
  root.add(drum.mesh());

  const trunk = joint(hop, [0, 160, 0]);

  /** An arm: a tube that gets thinner, with suckers on the side that shows. In winter it has a mitten of its own colour. */
  const mittens = [];
  const arm = (pivot, points, radii, tone, { suck = 0.7, from = 0.42, count = 6, hold } = {}) => {
    const kit = new Kit();
    const skin = tube(points, radii, V(0, 0, 1));
    const [tip, end] = [points.at(-1), radii.at(-1)];
    kit.add(
      grid((u, v) => skin(u * TAU, v), 18, 26),
      tone,
    );
    kit.add(ball(end, end, end, 14), tone, { p: tip });
    for (let i = 0; i < count; i += 1) {
      const t = from + (0.96 - from) * (i / (count - 1));
      const [low, high] = [skin(suck, t, -0.4), skin(suck, t, 1)];
      const r = 4.2 - 1.9 * (i / (count - 1));
      kit.add(
        ball(r, r, 1.7, 10).applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), high.clone().sub(low).normalize()),
        ),
        SUCKER,
        { p: low.toArray() },
      );
    }
    hold?.(kit);
    const out = joint(trunk, pivot, kit.mesh(pivot));
    const wool = new Kit();
    const cloth = MITTENS[mittens.length];
    wool.add(
      grid((u, v) => skin(u * TAU, 0.72 + 0.28 * v, 2.6 + (v < 0.2 ? 1.6 : 0)), 16, 10),
      cloth,
    );
    wool.add(ball(end + 3, end + 3, end + 3, 14), cloth, { p: tip });
    const mitten = wool.mesh(pivot);
    mitten.visible = false;
    mittens.push(mitten);
    out.add(mitten);
    return out;
  };
  const mallet = (kit, a, b) => {
    kit.add(limb(a, b, 3.6, 3.4, 10), WOOD);
    kit.add(ball(13, 13, 13, 20), CREAM, { p: b });
  };

  // Two hang down beside the drum, and two rest on its rim.
  const thick = [18, 16.5, 14.5, 13, 12, 10.8, 9.6, 8, 6.4, 5];
  const hang = [-1, 1].map((s) =>
    arm(
      [s * 60, 166, -16],
      [
        [s * 58, 172, -14],
        [s * 97, 150, -26],
        [s * 119, 118, -30],
        [s * 123, 88, -24],
        [s * 119, 60, -14],
        [s * 115, 38, 0],
        [s * 118, 22, 12],
        [s * 129, 13.5, 20],
        [s * 142, 15, 26],
        [s * 151, 28, 29],
      ],
      thick,
      s < 0 ? SKIN : SKIN_DARK,
      { suck: s * 0.8 },
    ),
  );
  const slim = [15, 13, 11, 10, 9.6, 9, 8, 6.4, 4.8];
  const legs = [-1, 1].map((s) =>
    arm(
      [s * 30, 162, 46],
      [
        [s * 28, 172, 40],
        [s * 37, 147, 68],
        [s * 47, 122, 84],
        [s * 56, 103, 93],
        [s * 58, 88, 97],
        [s * 54, 74, 99],
        [s * 45, 66, 100],
        [s * 35, 67, 100],
        [s * 28, 78, 98],
      ],
      slim,
      s < 0 ? SKIN : SKIN_DARK,
      { suck: s * 0.5, from: 0.5 },
    ),
  );

  // One holds the palette.
  const PALETTE =
    'M-44,2 C-44,-22 -22,-32 4,-30 C30,-28 46,-14 44,6 C42,22 26,30 10,26 C2,24 0,16 -8,18 C-18,20 -20,30 -30,26 C-40,22 -44,14 -44,2 Z';
  const bent = [14, 12.6, 10.6, 9, 7.6];
  const palette = arm(
    [-82, 200, 14],
    [
      [-76, 201, 10],
      [-110, 202, 26],
      [-135, 192, 42],
      [-149, 174, 54],
      [-152, 156, 60],
    ],
    bent,
    SKIN,
    {
      suck: -0.7,
      from: 0.5,
      count: 5,
      hold(kit) {
        const at = { p: [-150, 134, 62], r: [-34, -10, 16] };
        kit.add(plate(PALETTE, 5, 1.6, 14), ['#E6CF94', '#C9AC6C', 0.2], at);
        for (const [x, y, tone] of [
          [-26, 10, ['#E0527B', '#BC3A60', 0.8]],
          [-6, 18, ['#FFD24A', '#D9A22A', 0.8]],
          [14, 14, ['#27BFB0', '#1C9C90', 0.8]],
          [28, 0, ['#5C6BD0', '#4350AC', 0.8]],
          [-22, -10, ['#AEB8F2', '#8A96DC', 0.8]],
        ])
          kit.add(ball(8, 8, 4, 16).translate(x, y, 4.5), tone, at);
      },
    },
  );
  // Two drum: one waits above the drumhead, the other one swings.
  const armR = arm(
    [82, 200, 14],
    [
      [76, 201, 10],
      [110, 203, 28],
      [134, 194, 44],
      [149, 178, 56],
      [153, 162, 62],
    ],
    bent,
    SKIN_DARK,
    { suck: 0.7, from: 0.5, count: 5, hold: (kit) => mallet(kit, [160, 168, 64], [58, 95, 42]) },
  );
  const raised = [16, 14, 11.6, 9.4, 7.4];
  const beat = arm(
    [84, 242, 0],
    [
      [76, 238, -2],
      [114, 256, 4],
      [139, 280, 10],
      [150, 300, 14],
      [152, 318, 16],
    ],
    raised,
    SKIN_DARK,
    { suck: 0.7, from: 0.5, count: 5, hold: (kit) => mallet(kit, [152, 304, 16], [171, 392, 26]) },
  );
  // And one paints.
  const armL = arm(
    [-84, 242, 0],
    [
      [-76, 238, -2],
      [-112, 255, 4],
      [-136, 276, 10],
      [-148, 301, 14],
      [-148, 322, 16],
    ],
    raised,
    SKIN,
    {
      suck: -0.7,
      from: 0.5,
      count: 5,
      hold(kit) {
        const at = { p: [-149, 322, 17], r: [8, 0, 11] };
        kit.add(limb([0, -14, 0], [0, 62, 0], 4.4, 4.2, 12), WOOD, at);
        kit.add(
          turned(
            [
              [0.01, 57],
              [6, 57],
              [6.8, 60],
              [6.8, 73],
              [6, 75],
              [0.01, 75],
            ],
            18,
          ),
          ['#C9D4E0', '#9DAEC0', 0.8],
          at,
        );
        kit.add(
          turned(
            [
              [6.2, 74],
              [8.6, 82],
              [8.4, 90],
              [5.4, 101],
              [0.01, 111],
            ],
            18,
          ),
          TEAL,
          at,
        );
        kit.add(ball(3, 3, 3, 10), TEAL, { p: [-125, 412, 24] });
      },
    },
  );

  /* the head, which is most of an octopus */
  const mantle = new Body([
    [156, 6, 6, 0, 0],
    [158, 48, 44, 0, 0],
    [165, 82, 75, 0, 0],
    [176, 97, 87, 0, 0],
    [192, 94, 86, 0, 0],
    [212, 95, 88, 0, 0],
    [238, 101, 94, 0, 0],
    [262, 106.5, 99, 0, 0],
    [282, 108, 100, 0, 0],
    [305, 107, 99, 0, 0],
    [328, 102, 95, 0, 0],
    [350, 92, 86, 0, 0],
    [370, 77, 72, 0, 0],
    [386, 58, 54, 0, 0],
    [397, 36, 34, 0, 0],
    [402.6, 16, 15, 0, 0],
    [404, 4, 4, 0, 0],
  ]);
  const skull = new Kit();
  skull.add(mantle.skin(56, 34), SKIN);
  const spot = (a, v, out) => mantle.point(Math.min(0.97, Math.max(0.03, v)), a, out);
  const per = mantle.at(281) - mantle.at(280);
  for (const [a, y, r] of [
    [1.5, 330, 8],
    [1.72, 306, 5],
    [1.36, 300, 4],
    [2.6, 340, 9],
    [2.86, 312, 5.5],
    [2.45, 306, 4],
    [-1.55, 322, 7],
    [-1.8, 344, 5],
    [-2.5, 326, 8],
    [-2.75, 300, 4.6],
    [3.1, 262, 5],
    [-2.2, 268, 4],
  ])
    skull.add(patch(spot, a, mantle.at(y), r / mantle.rx(mantle.at(y)), r * per, a * 3, 1.4), [
      '#E58BC3',
      '#C96CA6',
      0.1,
    ]);
  skull.add(patch(spot, 2.2, mantle.at(236), 0.17, 15 * per, 2, 1.8), ['#FFD24A', '#D9A22A', 0.3]);
  const pivot = [0, 172, 0];
  const head = joint(trunk, pivot, skull.mesh(pivot));

  const still = [...q('.rig-head').children].filter(
    (node) => node.matches('g[fill="#E58BC3"]') || node.getAttribute('fill') === '#FFD24A' || node.matches('.blush'),
  );
  const place = [-93, -360, 93, -194];
  const face = await Face.of(drawing, place, { still, scale: 4 });
  const mask = decal(
    grid(
      (u, w) => {
        const v = mantle.at(194 + 166 * w);
        return mantle.point(
          v,
          Math.asin(Math.max(-0.985, Math.min(0.985, (-93 + 186 * u) / (mantle.rx(v) + 2.2)))),
          2.2,
        );
      },
      34,
      28,
      { uv: true },
    ),
    face.texture,
    { lift: 2 },
  );
  mask.position.set(-pivot[0], -pivot[1], -pivot[2]);
  head.add(mask);

  /* the beret, on one side as it should be */
  const cap = new Kit();
  cap.add(
    turned(
      [
        [0.01, -8],
        [60, -8],
        [66, -6],
        [67, 3],
        [60, 5],
      ],
      48,
    ),
    BERET_DARK,
  );
  const puff = Array.from({ length: 19 }, (_, i) => -0.42 + (i / 18) * (Math.PI / 2 + 0.42)).map((a) => [
    Math.max(0.01, 88 * Math.max(0, Math.cos(a)) ** 0.72),
    17 + (a < 0 ? 42 : 38) * Math.sin(a),
  ]);
  cap.add(turned([[58, 1], ...puff], 52), BERET);
  cap.add(
    sweep(
      [
        [4, 53, 0],
        [8, 61, 0],
        [6, 69, 1],
        [1, 74, 2],
      ],
      3.2,
      { rows: 10, seg: 9 },
    ),
    BERET_DARK,
  );
  const beret = joint(head, [0, 390, -2], cap.mesh());
  const tilt = 13 * (Math.PI / 180);

  root.scale.setScalar(UNIT);
  return {
    id: 'okto',
    name: 'Okto',
    root,
    hop,
    trunk,
    head,
    legs,
    ears: [],
    face,
    armL,
    armR,
    beat,
    palette,
    hat: beret,
    height: 440 * UNIT,
    /** There is a lot of forehead above the face. */
    crown: { wide: 216, top: 226 },
    reach: 0.6,
    stride: 0.3,
    shadow: 0.56,
    /** For the winter: eight mittens, and no two of them match. */
    wear(season) {
      for (const mitten of mittens) mitten.visible = season === 'winter';
    },
    sits: true,
    /** Every arm has something to do, whatever the head is talking about. */
    live({ t, mood, talking }) {
      const busy = mood === 'happy' || mood === 'amazed' ? 1.8 : talking ? 1.3 : 1;
      // The drum: a roll now and then, both mallets in turn.
      const bar = t % 11;
      const hit = (n) =>
        ROLL.reduce((k, beatAt, i) => (i % 2 === n ? Math.max(k, 1 - Math.abs(bar - beatAt - 0.3) / 0.15) : k), 0);
      const [one, two] = [Math.max(0, hit(0)), Math.max(0, hit(1))];
      armR.rotation.z += 0.2 - 0.2 * one;
      armR.rotation.y = 0.06 * Math.sin(t * 0.8);
      beat.rotation.set(0.5 * two, 0, 0.07 * Math.sin(t * 1.1 * busy) - 0.16 * two);
      // The brush draws figures in the air.
      armL.rotation.x += 0.11 * Math.sin(t * 1.7 * busy);
      armL.rotation.y = 0.16 * Math.sin(t * 1.15 * busy);
      armL.rotation.z += 0.09 * Math.cos(t * 1.7 * busy);
      palette.rotation.set(0.04 * Math.sin(t * 0.9), 0.05 * Math.sin(t * 0.7 + 1), 0.05 * Math.sin(t * 1.2));
      hang.forEach((one, i) =>
        one.rotation.set(
          0.03 * Math.sin(t * 0.8 + i * 2),
          0.05 * Math.sin(t * 0.6 + i),
          (i ? 1 : -1) * 0.04 * (1 + Math.sin(t * 0.9 + i * 1.4)),
        ),
      );
      legs.forEach((one, i) =>
        one.rotation.set(-0.05 * Math.max(0, Math.sin(t * 2.1 * busy + i * Math.PI)), 0, 0.03 * Math.sin(t * 0.7 + i)),
      );
      beret.rotation.set(-0.06 + 0.01 * Math.sin(t * 1.3), 0, tilt + 0.012 * Math.sin(t * 1.9));
    },
  };
}
