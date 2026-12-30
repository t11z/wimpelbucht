/*
 * Mimi and Theo in 3D, who move into a house that was built for them. Everything is measured in the units
 * of the drawings: x points to the viewer's right, y up, z towards the viewer. In the drawing Mimi stands on
 * three books to be as tall as the others. On foot she has left them at home.
 */
import * as THREE from 'three';
import { drawnTexture, Face } from '../faces.js';
import {
  Body,
  ball,
  band,
  bow,
  grid,
  Kit,
  lifted,
  limb,
  outlineOf,
  pillow,
  ring,
  slab,
  sweep,
  turned,
} from '../kit.js';
import { decal, joint, UNIT } from './figures.js';

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** How far the front of a cushion reaches towards the viewer at a place of the drawing. */
const frontOf = ({ centre: [cx, cy, cz], outline, front, bump }, x, y) => {
  const share = Math.min(1, Math.hypot(x - cx, y - cy) / outline(Math.atan2(y - cy, x - cx)));
  const depth = Math.sqrt(1 - share * share);
  return cz + depth * front + (bump ? bump(x, y) * Math.min(1, depth * 5) : 0);
};
/** A rounded swelling around a place of the drawing. */
const swell = (x0, y0, rx, ry, high) => (x, y) => {
  const k = 1 - ((x - x0) / rx) ** 2 - ((y - y0) / ry) ** 2;
  return high * (k > 0 ? k ** 0.9 : 0);
};
/** A cone that stands on its foot and may be flattened. */
const spike = (r, l, flat = 1) => {
  const cone = new THREE.ConeGeometry(r, l, 10, 1);
  cone.deleteAttribute('uv');
  cone.translate(0, l / 2, 0);
  cone.scale(1, 1, flat);
  return cone;
};
/** The face and what never changes in it, laid onto a head. */
async function faceOn(head, pivot, drawing, skull, region, still, { lift = 0.3, scale = 3.4, shade } = {}) {
  const face = await Face.of(drawing, region, { still, scale });
  const mask = decal(lifted(pillow({ ...skull, region, out: 1.2 }), lift), face.texture, {
    lift: 2,
    ...(shade ? { shade } : {}),
  });
  mask.position.set(-pivot[0], -pivot[1], -(pivot[2] ?? 0));
  head.add(mask);
  return face;
}

/* ------------------------------------------------------------------ Mimi */

export async function mimi(drawing) {
  const FUR = ['#F3E9DC', '#DCCDB9', 0.1];
  const EAR = ['#E9DCCB', '#D0BFA8', 0.1];
  const PINK = ['#F6B9B4', '#E39A95', 0.1];
  const CLAW = ['#D98A86', '#C27470'];
  const DRESS = ['#8F7AD6', '#7561BF', 0.1];
  const HEM = ['#7561BF', '#5F4DA6'];
  const WOOL = ['#E0527B', '#B63C63', 0.1];
  const WOOL_DARK = ['#B63C63', '#93304F'];
  const CREAM = ['#FFF8EC', '#E4D8C4', 0.1];
  const CHINA = ['#FFF8EC', '#E0D3BD', 0.7];
  const TEAL = ['#27BFB0', '#1C9C90', 0.6];
  const root = new THREE.Group();
  /** Her feet come down from the books to the ground. */
  const low = new THREE.Group();
  low.position.y = -88;
  root.add(low);
  const hop = joint(low, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  const legs = [-1, 1].map((s) => {
    const kit = new Kit();
    kit
      .add(limb([s * 23, 140, 0], [s * 25, 102, 1], 11, 10, 14), FUR)
      .add(ball(20, 10, 28), PINK, { p: [s * 26, 98, 12], r: [0, s * 8, 0] });
    for (const dx of [-9, 0, 9])
      kit.add(
        sweep(
          [
            [s * 27 + dx, 97, 38 - Math.abs(dx) * 0.4],
            [s * 27 + dx, 104, 32],
            [s * 27 + dx, 107.4, 24],
          ],
          1.3,
          { rows: 5, seg: 6 },
        ),
        CLAW,
      );
    return joint(hop, [s * 23, 136, 0], kit.mesh([s * 23, 136, 0]));
  });

  /* the pinafore dress is all there is to be seen of the body */
  const torso = new Body([
    [101, 16, 14],
    [101.5, 56, 48],
    [106, 70, 61],
    [124, 75, 66],
    [146, 75, 66],
    [172, 69, 60],
    [198, 57, 50],
    [216, 46, 41],
    [230, 34, 31],
    [238, 18, 17],
    [241, 5, 5],
  ]);
  const at = (a, y, out = 0) => torso.point(torso.at(y), a, out);
  const body = new Kit();
  body.add(torso.skin(44, 28), DRESS);
  body.add(torso.cloth({ y0: 104, y1: 123, a0: 0, a1: TAU, out: 1.8, rows: 5, seg: 56 }), HEM);
  // The scarf goes once around the neck, one end hangs down in front.
  const around = (a) => [Math.sin(a) * 42, 213 - Math.cos(a) * 5, Math.cos(a) * 38];
  body.add(
    sweep(
      Array.from({ length: 24 }, (_, i) => around((i / 24) * TAU)),
      13.4,
      { closed: true, rows: 60, seg: 14 },
    ),
    WOOL,
  );
  for (let i = 0; i < 9; i += 1)
    body.add(
      sweep(
        [-0.075, 0, 0.075].map((d) => around(0.35 + (i / 9) * TAU + d)),
        14.1,
        { rows: 3, seg: 14 },
      ),
      CREAM,
    );
  const away = (p) => V(p.x, 0, p.z).normalize();
  const line = (y0, y1, out, n = 7) =>
    Array.from({ length: n }, (_, i) => {
      const y = y0 + ((y1 - y0) * i) / (n - 1);
      return at(-0.58 - 0.12 * Math.sin(((210 - y) / 100) * 2.6), y, out + (210 - y) * 0.03);
    });
  const across = (p, _, along) => away(p).cross(along);
  body.add(band(line(212, 108, 5), 12.5, 2.4, across, { rows: 34, seg: 10 }), WOOL);
  for (const y of [188, 164, 140, 117])
    body.add(band(line(y + 3.4, y - 3.4, 5.6, 3), 12.8, 2.5, across, { rows: 4, seg: 10 }), CREAM);
  const [end] = line(108, 107, 5, 2);
  for (const d of [-9, -3, 3, 9])
    body.add(
      limb([end.x + d * 0.84, 110, end.z + d * 0.4], [end.x + d * 0.92, 96, end.z + d * 0.44 + 1], 1.9, 1.6, 7),
      WOOL_DARK,
    );
  const trunk = joint(hop, [0, 110, 0], body.mesh([0, 110, 0]));

  // Stitches, pocket and daisy are those of the drawing.
  const parts = [...q('.rig-body').children].filter((node) => {
    const d = node.getAttribute('d') ?? '';
    return d.startsWith('M-72,-124') || d.startsWith('M-34,-156') || node.matches('rect, circle, g');
  });
  const print = decal(
    torso.front([-72, 106, 72, 170], 2.6, 44, 20),
    await drawnTexture(drawing, parts, [-72, -170, 72, -106], 4),
    { shade: '#CFC4EE' },
  );
  print.position.set(0, -110, 0);
  trunk.add(print);

  /* one arm waves, the other holds the cup of tea */
  const left = new Kit();
  left
    .add(
      sweep(
        [
          [-42, 204, 4],
          [-61, 191, 8],
          [-69, 173, 15],
          [-68, 156, 23],
        ],
        [9.5, 9, 8.4, 8],
        { rows: 18, seg: 14 },
      ),
      FUR,
    )
    .add(ball(10.5, 11, 10.5, 16), PINK, { p: [-68, 149, 26] });
  const armL = joint(trunk, [-44, 204, 4], left.mesh([-44, 204, 4]));
  const right = new Kit();
  right
    .add(
      sweep(
        [
          [42, 204, 4],
          [66, 190, 22],
          [68, 175, 50],
          [55, 166, 74],
        ],
        [9.5, 9, 8.4, 8],
        { rows: 18, seg: 14 },
      ),
      FUR,
    )
    .add(ball(10.5, 10.5, 10.5, 16), PINK, { p: [50, 164, 82] });
  const cup = { p: [31, 150, 90] };
  right.add(
    turned(
      [
        [0.01, 0],
        [9, 0],
        [15, 6],
        [19, 16],
        [20.4, 29],
        [18.4, 29],
        [17, 17],
        [13, 8],
        [0.01, 5],
      ],
      30,
    ),
    CHINA,
    cup,
  );
  right.add(
    turned(
      [
        [18, 24],
        [0.01, 24.6],
      ],
      26,
    ),
    ['#C98B4B', '#A86E34', 0.6],
    cup,
  );
  right.add(
    turned(
      [
        [18.2, 12],
        [19.4, 12.6],
        [20.6, 19.4],
        [19.4, 20],
      ],
      30,
    ),
    TEAL,
    cup,
  );
  right.add(
    turned(
      [
        [0.01, -3.4],
        [14, -3.4],
        [26, 0],
        [27, 1.2],
        [15, -0.6],
        [0.01, -0.6],
      ],
      30,
    ),
    CHINA,
    cup,
  );
  right.add(ring(8.4, 2.3, 20, 8), CHINA, { p: [53, 165, 92] });
  const armR = joint(trunk, [44, 204, 4], right.mesh([44, 204, 4]));

  /* the thin tail with its bow */
  const tailKit = new Kit();
  tailKit.add(
    sweep(
      [
        [14, 120, -54],
        [52, 108, -76],
        [100, 122, -88],
        [122, 162, -90],
        [115, 200, -88],
        [92, 210, -86],
        [80, 194, -84],
      ],
      [4.6, 4.4, 4, 3.6, 3.4, 3.2, 2.8],
      { rows: 46, seg: 10 },
    ),
    ['#F0A9A0', '#D98A86', 0.1],
  );
  bow(tailKit, {
    wide: 19,
    high: 11,
    deep: 6,
    tail: 0,
    tones: [WOOL, WOOL_DARK, WOOL_DARK],
    place: { p: [123, 180, -84], r: [0, 0, 16] },
  });
  const tail = joint(trunk, [14, 120, -54], tailKit.mesh([14, 120, -54]));

  /* the head */
  const HEAD =
    'M0,-358 C54,-358 88,-328 88,-290 C88,-256 54,-232 0,-232 C-54,-232 -88,-256 -88,-290 C-88,-328 -54,-358 0,-358 Z';
  const middle = [0, 294, 4];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 76,
    back: 70,
    nu: 66,
    nv: 40,
    bump: swell(0, 264, 44, 30, 24),
  };
  const pivot = [0, 236, 0];
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.28), FUR);
  for (const [x, l] of [
    [-7, 17],
    [4, 19],
  ])
    head.add(
      sweep(
        [
          [x - 5, 353, 2],
          [x - 1, 353 + l, 6],
          [x + 6, 354, 4],
        ],
        3.4,
        { rows: 14, seg: 8 },
      ),
      FUR,
    );
  const headJoint = joint(trunk, pivot, head.mesh(pivot));
  const face = await faceOn(
    headJoint,
    pivot,
    drawing,
    skull,
    [-96, -362, 96, -228],
    [...q('.rig-head').children].filter((node) => node.matches('g[stroke="#C7B39B"]')),
  );
  const snout = new Kit();
  const tip = frontOf(skull, 0, 266);
  snout.add(ball(8.8, 6.8, 6.4, 18), ['#E8868A', '#CB656E', 0.7], { p: [0, 266, tip + 1] });
  const nose = joint(headJoint, [0, 266, tip], snout.mesh([0, 266, tip]));
  const ears = [-1, 1].map((s) => {
    const kit = new Kit();
    kit
      .add(ball(59, 59, 13, 36), EAR, { p: [s * 82, 364, -10] })
      .add(ball(43, 43, 8, 32), PINK, { p: [s * 80, 360, 0] });
    return joint(headJoint, [s * 52, 330, -8], kit.mesh([s * 52, 330, -8]));
  });

  root.scale.setScalar(UNIT * 1.08);
  return {
    id: 'mimi',
    name: 'Mimi',
    root,
    hop,
    trunk,
    head: headJoint,
    legs,
    ears,
    face,
    armL,
    armR,
    tail,
    nose,
    height: 336 * UNIT * 1.08,
    reach: 0.4,
    stride: 0.24,
    shadow: 0.32,
    /** Her ears hear more than others: now and then one of them turns to something. */
    live({ t, s, mood }) {
      const hear = (off) => Math.max(0, Math.sin(t * 0.7 + off)) ** 24;
      ears[0].rotation.set(0, 0.5 * hear(0), 0.05 * hear(0) + 0.02 * Math.sin(t * 1.4));
      ears[1].rotation.set(0, -0.5 * hear(2.4), -0.05 * hear(2.4) - 0.02 * Math.sin(t * 1.4));
      const sniff = Math.max(0, Math.sin(t * 0.8)) ** 10 * Math.abs(Math.sin(t * 13));
      nose.scale.set(1 + sniff * 0.1, 1 - sniff * 0.08, 1);
      tail.rotation.set(
        0.05 * Math.sin(t * 1.1),
        0.1 * Math.sin(t * (mood === 'happy' ? 5 : 1.3)) + 0.12 * Math.sin(t * 6) * s,
        0,
      );
    },
  };
}

/* ------------------------------------------------------------------ Theo */

export async function theo(drawing) {
  const SKIN = ['#9AAE6A', '#7F9453', 0.1];
  const SKIN_DARK = ['#74884A', '#61733B'];
  const SHELL = ['#7A5C33', '#5E4524', 0.2];
  const PLATE = ['#A07D49', '#7F6136', 0.3];
  const RIM = ['#8A6B3E', '#6B5029', 0.2];
  const BELLY = ['#F0DFA8', '#D9C281', 0.1];
  const CLAW = ['#F4EBCF', '#D9CCA6', 0.2];
  const MOSS = [
    ['#5E9E4A', '#4A8039'],
    ['#7CBF5E', '#63A34A'],
  ];
  const WINE = ['#8A2F52', '#6E2240', 0.2];
  const PAGES = ['#F4EBCF', '#D8CBA4'];
  const GOLD = ['#E8C86A', '#C9A03E', 0.7];
  const SUN = ['#E0A82E', '#BC8618', 0.2];
  const BLUE = ['#5E7FB8', '#476497', 0.1];
  const WHITE = ['#F7F4EE', '#DAD5C6'];
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  const legs = [-1, 1].map((s) => {
    const kit = new Kit();
    kit
      .add(limb([s * 38, 66, 0], [s * 41, 18, 3], 18, 16.5), SKIN)
      .add(ball(28, 13, 36), SKIN, { p: [s * 43, 12.6, 12], r: [0, s * 8, 0] });
    for (const dx of [-14, 0, 14])
      kit.add(spike(5, 14, 0.7), CLAW, { p: [s * 44 + dx, 7, 38 - Math.abs(dx) * 0.34], r: [84, 0, 0] });
    for (const y of [30, 38]) kit.add(ring(17.6, 1.3, 24, 6), SKIN_DARK, { p: [s * 40.4, y, 2], r: [90, 0, 0] });
    return joint(hop, [s * 38, 62, 0], kit.mesh([s * 38, 62, 0]));
  });

  /* the shell: flat in front, a high dome behind */
  const EDGE =
    'M0,-254 C72,-254 116,-202 116,-132 C116,-66 72,-20 0,-20 C-72,-20 -116,-66 -116,-132 C-116,-202 -72,-254 0,-254 Z';
  const [cy, cz] = [137, -8];
  const edge = outlineOf(EDGE, [0, cy]);
  /** A place on the dome: px and py from -1 to 1, as one would draw it on a map of the back. */
  const dome = (px, py, out = 0) => {
    const a = Math.atan2(py, px);
    const f = (Math.min(1, Math.hypot(px, py)) * Math.PI) / 2;
    const r = (edge(a) + out) * Math.sin(f);
    return V(Math.cos(a) * r, cy + Math.sin(a) * r, cz - (80 + out) * Math.cos(f));
  };
  /** A flat shape that lies on the dome. shape(a): how far its rim is from its middle. */
  const plate = (x, y, shape, out) =>
    grid(
      (u, v) => {
        const a = -u * TAU;
        const k = (1 - v) * shape(a);
        return dome(x + Math.cos(a) * k, y + Math.sin(a) * k, v > 0.12 ? out : -1);
      },
      30,
      6,
    );
  const corners =
    (n, r, turn = 0) =>
    (a) => {
      const part = TAU / n;
      return (r * Math.cos(part / 2)) / Math.cos(((((a - turn) % part) + part) % part) - part / 2);
    };
  const body = new Kit();
  body.add(
    grid((u, v) => dome(Math.cos(u * TAU) * v, Math.sin(u * TAU) * v), 60, 18),
    SHELL,
  );
  const front = { centre: [0, cy, cz], outline: edge, front: 32, back: 3, nu: 60, nv: 20 };
  body.add(pillow(front), RIM);
  body.add(
    sweep(
      Array.from({ length: 32 }, (_, i) => {
        const a = (i / 32) * TAU;
        return [Math.cos(a) * edge(a), cy + Math.sin(a) * edge(a), cz];
      }),
      8.5,
      { closed: true, rows: 72, seg: 12 },
    ),
    RIM,
  );
  body.add(plate(0, 0, corners(6, 0.3), 5), PLATE);
  for (let i = 0; i < 6; i += 1)
    body.add(
      plate(Math.cos((i + 0.5) * (TAU / 6)) * 0.56, Math.sin((i + 0.5) * (TAU / 6)) * 0.56, corners(6, 0.265), 5),
      PLATE,
    );
  // Where the shell has worn through, somebody has sewn on a patch, and moss grows on the rest.
  body
    .add(plate(-0.42, 0.44, corners(4, 0.17, 0.5), 8), BLUE)
    .add(plate(0.5, -0.3, corners(4, 0.18, 0.2), 8), SUN)
    .add(plate(-0.1, -0.62, corners(4, 0.16, 0.9), 8), WINE);
  const lie = (x, y, out = 1) => ({ x, y, z: frontOf(front, x, y) + out });
  for (const [x, y, turn, w, h, tone] of [
    [-84, 75, 34, 21, 28, WINE],
    [79, 67, -40, 20, 26, SUN],
    [52, 224, 60, 16, 22, BLUE],
  ]) {
    const { z } = lie(x, y);
    body.add(slab(w, h, 4, 4, 1.4, 3), tone, { p: [x, y, z], r: [0, (x / 116) * 40, turn] });
  }
  for (const [x, y, r] of [
    [-70, 236, 12],
    [-86, 224, 10],
    [-55, 246, 9],
    [99, 187, 10],
    [107, 172, 8],
    [-106, 104, 9],
    [-110, 117, 7],
  ]) {
    body
      .add(ball(r, r * 0.9, r, 12), MOSS[0], { p: [x, y, cz + 2] })
      .add(ball(r * 0.55, r * 0.5, r * 0.55, 10), MOSS[1], { p: [x - r * 0.2, y + r * 0.45, cz + 2 + r * 0.5] });
  }
  for (const [px, py, r] of [
    [-0.2, 0.8, 13],
    [0.06, 0.84, 9],
    [0.62, 0.52, 9],
  ]) {
    const p = dome(px, py, 2);
    body.add(ball(r, r * 0.7, r, 12), MOSS[0], { p: [p.x, p.y, p.z] });
  }
  // A daisy has taken root on the shoulder.
  body.add(limb([-64, 246, cz], [-68, 270, cz + 3], 1.6, 1.5, 6), MOSS[0]);
  for (let i = 0; i < 5; i += 1)
    body.add(ball(4.8, 4.8, 2.4, 10), WHITE, {
      p: [-68 + Math.sin(i * 1.257) * 6, 275 + Math.cos(i * 1.257) * 6, cz + 4],
    });
  body.add(ball(3.8, 3.8, 3.2, 10), ['#FFD24A', '#E0A81F'], { p: [-68, 275, cz + 6] });
  // The pale plate in front with its lines, as drawn.
  const PLATE_PATH =
    'M0,-228 C50,-228 82,-190 82,-132 C82,-74 50,-38 0,-38 C-50,-38 -82,-74 -82,-132 C-82,-190 -50,-228 0,-228 Z';
  const belly = { centre: [0, 133, 12], outline: outlineOf(PLATE_PATH, [0, 133]), front: 42, back: 6, nu: 56, nv: 26 };
  body.add(pillow(belly), BELLY);
  const trunk = joint(hop, [0, 60, 0], body.mesh([0, 60, 0]));
  const region = [-84, -230, 84, -36];
  const lines = decal(
    pillow({ ...belly, region, out: 0.9 }),
    await drawnTexture(
      drawing,
      [...q('.rig-body').children].filter((node) => node.matches('g[stroke="#CDB56E"]')),
      region,
      3,
    ),
    { shade: '#E6D7A4' },
  );
  lines.position.set(0, -60, 0);
  trunk.add(lines);

  const tailKit = new Kit();
  tailKit.add(spike(16, 50, 0.8), SKIN, { p: [0, 46, -58], r: [-112, 0, 0] });
  const tail = joint(trunk, [0, 46, -58], tailKit.mesh([0, 46, -58]));

  /* one arm waves, the other never lets go of the book */
  const left = new Kit();
  left
    .add(
      sweep(
        [
          [-78, 200, 8],
          [-108, 186, 16],
          [-123, 163, 22],
          [-121, 141, 28],
        ],
        [15, 14, 12.6, 12],
        { rows: 20, seg: 16 },
      ),
      SKIN,
    )
    .add(ball(13.4, 13.4, 13, 18), SKIN, { p: [-120, 131, 30] });
  const armL = joint(trunk, [-80, 199, 8], left.mesh([-80, 199, 8]));
  const right = new Kit();
  right
    .add(
      sweep(
        [
          [78, 200, 8],
          [112, 188, 30],
          [128, 166, 54],
          [118, 146, 66],
        ],
        [15, 14, 12.6, 12],
        { rows: 20, seg: 16 },
      ),
      SKIN,
    )
    .add(ball(13.4, 13.4, 12.4, 18), SKIN, { p: [111, 135, 68] });
  const book = { p: [97, 138, 40], r: [0, 34, -9] };
  const leaf = (geometry, tone, x, y, z) => {
    geometry.translate(x, y, z);
    right.add(geometry, tone, book);
  };
  leaf(slab(58, 92, 4, 4, 1.4, 3), WINE, 0, 0, -8.4);
  leaf(slab(54, 86, 14, 2, 1, 2), PAGES, 2, 0, 0);
  leaf(slab(58, 92, 4, 4, 1.4, 3), WINE, 0, 0, 8.4);
  leaf(slab(6, 92, 20, 3, 2, 3), ['#6E2240', '#54182F', 0.2], -28, 0, 0);
  for (const [w, h, x, y] of [
    [34, 2.4, 4, 34],
    [34, 2.4, 4, 14],
    [2.4, 22, -12, 24],
    [2.4, 22, 20, 24],
    [22, 2.4, 4, 24],
  ])
    leaf(slab(w, h, 1.4, 0.8, 0.5, 2), GOLD, x, y, 11);
  for (const turn of [0, 90]) {
    const ray = ball(2.6, 10, 1.4, 10);
    ray.rotateZ(turn / DEG);
    leaf(ray, GOLD, 4, -14, 10.8);
  }
  leaf(slab(10, 24, 1.6, 1, 0.6, 2), SUN, 10, -54, 1);
  const armR = joint(trunk, [80, 199, 8], right.mesh([80, 199, 8]));

  /* the head on its long neck */
  const HEAD =
    'M0,-390 C42,-390 74,-362 74,-324 C74,-290 44,-262 0,-262 C-44,-262 -74,-290 -74,-324 C-74,-362 -42,-390 0,-390 Z';
  const middle = [0, 326, 18];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 66,
    back: 62,
    nu: 60,
    nv: 38,
    bump: swell(0, 292, 46, 28, 18),
  };
  const pivot = [0, 226, 2];
  const head = new Kit();
  head.add(limb([0, 200, 2], [0, 286, 14], 25, 22, 22), SKIN).add(lifted(pillow(skull), 0.28), SKIN);
  for (const [y, z] of [
    [234, 6.6],
    [247, 8.4],
    [260, 10.2],
  ])
    head.add(ring(23.4 - (y - 234) * 0.04, 1.4, 28, 6), SKIN_DARK, { p: [0, y, z], r: [82, 0, 0] });
  const chin = frontOf(skull, 0, 274);
  head.add(
    sweep(
      [
        [0, 276, chin - 3],
        [0, 262, chin + 1],
        [0, 246, chin - 2],
        [0, 236, chin - 6],
      ],
      [9, 10, 6, 1.2],
      { rows: 14, seg: 12, flat: 0.8 },
    ),
    WHITE,
  );
  const headJoint = joint(trunk, pivot, head.mesh(pivot));
  const face = await faceOn(
    headJoint,
    pivot,
    drawing,
    skull,
    [-80, -394, 80, -258],
    [...q('.rig-head').children].filter((node) => node.matches('g[stroke="#74884A"][opacity], circle')),
  );
  // Reading glasses, low on the nose. Whoever is looked at is looked at over their rim.
  const glasses = new Kit();
  const lay = (x, y, out = 6) => [x, y, frontOf(skull, x, y) + out];
  for (const s of [-1, 1]) {
    glasses.add(
      sweep(
        [
          [8, 313],
          [28, 314],
          [48, 313],
          [44.6, 302],
          [36, 296.4],
          [28, 295],
          [20, 296.4],
          [11.4, 302],
        ].map(([x, y]) => lay(s * x, y)),
        1.9,
        { closed: true, rows: 44, seg: 8 },
      ),
      GOLD,
    );
    glasses.add(sweep([lay(s * 48, 312), [s * 69, 317, 40], [s * 74, 322, 14]], 1.7, { rows: 10, seg: 7 }), GOLD);
  }
  glasses.add(sweep([lay(-8, 311), lay(0, 315, 6.6), lay(8, 311)], 1.8, { rows: 8, seg: 7 }), GOLD);
  headJoint.add(glasses.mesh(pivot));

  root.scale.setScalar(UNIT);
  return {
    id: 'theo',
    name: 'Theo',
    root,
    hop,
    trunk,
    head: headJoint,
    legs,
    ears: [],
    face,
    armL,
    armR,
    tail,
    height: 396 * UNIT,
    reach: 0.5,
    stride: 0.22,
    shadow: 0.44,
    live({ t, s }) {
      tail.rotation.set(0, 0.16 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 4) * s, 0);
    },
  };
}
