/*
 * Hugo, Bodo and Funki in 3D, the other three who live around the bay. Everything is measured in the
 * units of the drawings: the origin lies between the feet, x points to the viewer's right, y up, z
 * towards the viewer. Tones, proportions and pivots are those of the SVG files.
 */
import * as THREE from 'three';
import { drawnTexture, Face } from '../faces.js';
import {
  Body,
  ball,
  band,
  Kit,
  lifted,
  limb,
  outlineOf,
  pillow,
  plate,
  put,
  ring,
  slab,
  sweep,
  through,
  turned,
} from '../kit.js';
import { decal, joint, UNIT } from './figures.js';

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;

/** How far the front of a head reaches towards the viewer at a place of the drawing. */
const frontOf = ({ centre: [cx, cy, cz], outline, front, bump }, x, y) => {
  const share = Math.min(1, Math.hypot(x - cx, y - cy) / outline(Math.atan2(y - cy, x - cx)));
  const depth = Math.sqrt(1 - share * share);
  return cz + depth * front + (bump ? bump(x, y) * Math.min(1, depth * 5) : 0);
};
/** A rounded swelling around a place of the drawing. */
const swell = (x0, y0, rx, ry, high) => (x, y) => {
  const k = 1 - ((x - x0) / rx) ** 2 - ((y - y0) / ry) ** 2;
  return high * (k > 0 ? k ** 0.8 : 0);
};
/** A cone that stands on its foot and may be flattened. */
const spike = (r, l, flat = 1, around = 12) => {
  const cone = new THREE.ConeGeometry(r, l, around, 1);
  cone.deleteAttribute('uv');
  cone.translate(0, l / 2, 0);
  return (put(cone, { s: [1, 1, flat] }), cone);
};
const bare = (geometry) => {
  geometry.deleteAttribute('uv');
  return geometry;
};
/** Where a place of the drawing lies on the front of a body, and which way it looks. */
const onBody = (body) => ({
  at: (x, y, out = 0) => {
    const v = body.at(y);
    const p = body.point(v, Math.asin(Math.max(-0.99, Math.min(0.99, x / (body.rx(v) + out)))), out);
    return [p.x, p.y, p.z];
  },
  turn: (x, y) => Math.asin(Math.max(-0.99, Math.min(0.99, x / body.rx(body.at(y))))) * DEG,
  round: (a, y, out = 0) => body.point(body.at(y), a, out),
});
/** The face and what never changes in it, laid onto a head. */
async function faceOn(headJoint, pivot, drawing, skull, region, still, { lift = 0.3, scale = 3.4, shade } = {}) {
  const face = await Face.of(drawing, region, { still, scale });
  const mask = decal(lifted(pillow({ ...skull, region, out: 1.2 }), lift), face.texture, {
    lift: 2,
    ...(shade ? { shade } : {}),
  });
  mask.position.set(-pivot[0], -pivot[1], -(pivot[2] ?? 0));
  headJoint.add(mask);
  return face;
}

/* ------------------------------------------------------------------ Bodo */

export async function bodo(drawing) {
  const FUR = ['#8A5A3A', '#74482C', 0.2];
  const FUR_DARK = ['#74482C', '#5F3A22', 0.1];
  const PAW = ['#5B3A26', '#462B1B'];
  const TAIL = ['#6E4930', '#553722', 0.15];
  const TAIL_LINE = ['#86603F', '#6B4A30'];
  const JEANS = ['#0E7F99', '#0B6A80'];
  const JEANS_LIGHT = ['#1391AE', '#0E7C95'];
  const JEANS_DARK = ['#0B6A80', '#085567'];
  const GOLD = ['#FFD24A', '#E0A81F', 0.6];
  const HAT = ['#FFC93C', '#F2B02A', 0.7];
  const STEEL = ['#C9D4E0', '#8E9AB3', 0.6];
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  /* short legs in trousers, broad feet */
  const legs = [-1, 1].map((side) => {
    const kit = new Kit();
    kit.add(limb([side * 38, 72, 0], [side * 39, 30, 2], 35, 30), JEANS);
    kit.add(ring(28, 4.5, 26, 8), JEANS_LIGHT, { p: [side * 39, 25, 2], r: [90, 0, 0] });
    kit.add(ball(30, 14, 41), PAW, { p: [side * 40, 13, 16], r: [0, side * 9, 0] });
    for (const dx of [-13, 0, 13])
      kit.add(
        sweep(
          [
            [side * 41 + dx, 13, 54 - Math.abs(dx) * 0.3],
            [side * 41 + dx, 20, 46],
            [side * 41 + dx, 24, 34],
          ],
          1.9,
          { rows: 5, seg: 6 },
        ),
        TAIL_LINE,
      );
    return joint(hop, [side * 38, 66, 0], kit.mesh([side * 38, 66, 0]));
  });

  /* the round body in dungarees */
  const torso = new Body([
    [28, 12, 11, 0, 2],
    [32, 48, 42, 0, 3],
    [48, 74, 65, 0, 5],
    [80, 90, 80, 0, 9],
    [118, 94, 85, 0, 11],
    [156, 90, 80, 0, 9],
    [192, 79, 69, 0, 5],
    [220, 58, 50, 0, 2],
    [238, 32, 28],
    [245, 8, 8],
  ]);
  const on = onBody(torso);
  const body = new Kit();
  body.add(torso.skin(44, 30), FUR);
  body.add(torso.cloth({ y0: 29, y1: 156, a0: 0, a1: TAU, out: 3, rows: 18, seg: 60 }), JEANS);
  body.add(torso.cloth({ y0: 149, y1: 158, a0: 0, a1: TAU, out: 5.5, rows: 3, seg: 60 }), JEANS_DARK);
  body.add(bare(torso.front([-47, 148, 47, 213], 6.5, 22, 14)), JEANS_LIGHT);
  // The straps run from the bib over the shoulders and cross on the back.
  const outward = (p) => new THREE.Vector3(p.x, p.y > 214 ? 40 : 0, p.z).normalize();
  for (const s of [-1, 1]) {
    const line = [
      new THREE.Vector3(...on.at(s * 36, 200, 8)),
      new THREE.Vector3(...on.at(s * 40, 216, 8)),
      on.round(s * 1.25, 229, 7),
      on.round(s * 1.95, 227, 7),
      on.round(s * 2.45, 206, 6),
      on.round(s * 2.9, 180, 5.5),
      on.round(s * 3.32, 152, 5.5),
    ];
    body.add(
      band(line, 7.5, 1.7, (p, t, along) => outward(p).cross(along), { rows: 40, seg: 8 }),
      JEANS,
    );
    const [x, y, z] = on.at(s * 36, 203, 10);
    body.add(ball(7.4, 7.4, 4, 16), GOLD, { p: [x, y, z], r: [0, on.turn(s * 36, 203), 0] });
    body.add(ball(2.6, 2.6, 2.6, 8), ['#C98A12', '#A8700A'], { p: [x + s * 0.8, y, z + 3.4] });
  }
  // The hammer hangs in its loop at the hip.
  const hip = on.at(-62, 112, 12);
  const hammer = { p: [hip[0], hip[1], hip[2]], r: [-6, on.turn(-62, 112), 14] };
  const tool = (geometry, tone, x, y, z = 0) => {
    geometry.translate(x, y, z);
    body.add(geometry, tone, hammer);
  };
  tool(slab(10, 62, 7, 3, 2), ['#C89B6C', '#A87B4C'], 0, 0);
  tool(slab(33, 16, 13, 4, 3), STEEL, 0, 32);
  body.add(sweep([on.at(-82, 116, 4), on.at(-66, 110, 18), on.at(-47, 116, 5)], 4, { rows: 12, seg: 8 }), JEANS_DARK);
  // Seams, plan, pocket and the patch on the knee are those of the drawing.
  const trunk = joint(hop, [0, 60, 0], body.mesh([0, 60, 0]));
  const parts = [...q('.rig-body').children].filter((node) => {
    const d = node.getAttribute('d') ?? '';
    const turn = node.getAttribute('transform') ?? '';
    return (
      d.startsWith('M0,-96') ||
      d.startsWith('M-46,-203') ||
      d.startsWith('M-28,-178') ||
      turn.includes('-186') ||
      turn.includes('41 -73') ||
      (node.matches('rect') && node.getAttribute('x') === '-28')
    );
  });
  const region = [-62, -214, 62, -30];
  const print = decal(torso.front([-62, 30, 62, 214], 7.4, 34, 34), await drawnTexture(drawing, parts, region, 4), {
    shade: '#C9D8E8',
  });
  print.position.set(0, -60, 0);
  trunk.add(print);

  /* arms: one waves, the other holds the folding rule */
  const paw = (kit, side, x, y, z) => {
    kit.add(ball(16, 15.5, 14.5, 18), PAW, { p: [x, y, z] });
    for (const [dx, dz] of [
      [-8, 9],
      [0, 12],
      [8, 9],
    ])
      kit.add(ball(5.4, 7.4, 5.4, 10), PAW, { p: [x + dx, y - 11, z + dz * 0.6] });
    kit.add(ball(5, 7, 5, 10), PAW, { p: [x - side * 13, y - 3, z + 8], r: [0, 0, side * 30] });
  };
  const left = new Kit();
  left.add(
    sweep(
      [
        [-68, 208, 2],
        [-92, 194, 4],
        [-106, 170, 10],
        [-109, 148, 18],
      ],
      [18, 17, 15, 14.5],
      { rows: 22, seg: 18 },
    ),
    FUR,
  );
  paw(left, -1, -109, 140, 21);
  const armL = joint(trunk, [-70, 206, 2], left.mesh([-70, 206, 2]));

  const right = new Kit();
  right.add(
    sweep(
      [
        [68, 208, 2],
        [93, 194, 8],
        [104, 172, 22],
        [104, 152, 38],
      ],
      [18, 17, 15, 14.5],
      { rows: 22, seg: 18 },
    ),
    FUR,
  );
  paw(right, 1, 104, 145, 43);
  const RULE = ['#FFD24A', '#E8B52C', 0.2];
  const MARK = ['#A8671A', '#8A5212'];
  const joints = [
    [96, 116],
    [118, 236],
    [136, 172],
    [150, 246],
  ];
  for (let i = 0; i < 3; i += 1) {
    const [[ax, ay], [bx, by]] = [joints[i], joints[i + 1]];
    const long = Math.hypot(bx - ax, by - ay);
    const place = {
      p: [(ax + bx) / 2, (ay + by) / 2, 58 + (i % 2) * 4],
      r: [0, 0, Math.atan2(ax - bx, by - ay) * DEG],
    };
    right.add(slab(11, long + 9, 3.6, 4, 1.4), RULE, place);
    for (let n = 1; n < long / 9; n += 1) {
      const tick = slab(n % 5 ? 4 : 7, 1.5, 0.8, 0.4, 0.3, 2);
      tick.translate(n % 5 ? -3.2 : -1.7, -long / 2 + n * 9, 2);
      right.add(tick, MARK, place);
    }
  }
  for (const [x, y] of joints.slice(1, 3)) right.add(ball(4.6, 4.6, 5, 12), STEEL, { p: [x, y, 61] });
  const armR = joint(trunk, [70, 206, 2], right.mesh([70, 206, 2]));

  /* the broad tail lies on the ground behind him; now and then it slaps */
  const flat = [
    [0, 46, -56],
    [-10, 24, -92],
    [-26, 12, -138],
    [-42, 12, -184],
    [-50, 15, -214],
  ];
  const wide = through([0, 0.2, 0.5, 0.78, 0.94, 1], [17, 26, 43, 45, 28, 6]);
  const tailKit = new Kit();
  tailKit.add(
    band(
      flat,
      wide,
      (t) => 9 - 3.4 * t,
      () => new THREE.Vector3(1, 0, 0),
      { rows: 44, seg: 22 },
    ),
    TAIL,
  );
  const spine = new THREE.CatmullRomCurve3(
    flat.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i += 1) {
      const line = [-1, -0.5, 0, 0.5, 1].map((k) => {
        const t = 0.3 + i * 0.105 + s * k * 0.09;
        const p = spine.getPointAt(Math.min(0.97, Math.max(0.05, t)));
        return [p.x + k * wide(Math.min(0.97, t)) * 0.9, p.y + (9 - 3.4 * t) * (1 - 0.32 * k * k), p.z];
      });
      tailKit.add(sweep(line, 1.7, { rows: 10, seg: 6 }), TAIL_LINE);
    }
  const tail = joint(trunk, [0, 46, -50], tailKit.mesh([0, 46, -50]));

  /* the head */
  const HEAD =
    'M0,-390 C50,-390 92,-364 100,-318 C106,-276 76,-238 34,-230 Q0,-224 -34,-230 C-76,-238 -106,-276 -100,-318 C-92,-364 -50,-390 0,-390 Z';
  const middle = [0, 310, 4];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 90,
    back: 82,
    nu: 72,
    nv: 42,
    bump: swell(0, 276, 70, 48, 28),
  };
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.28), FUR);
  for (const s of [-1, 1])
    for (const [dy, l, t] of [
      [9, 19, 80],
      [-4, 22, 98],
    ])
      head.add(spike(8, l, 0.55, 10), s < 0 ? FUR : FUR_DARK, { p: [s * 93, 296 + dy, 8], r: [0, 0, -s * t] });
  const pivot = [0, 240, 0];
  const headJoint = joint(trunk, pivot, head.mesh(pivot));
  const face = await faceOn(
    headJoint,
    pivot,
    drawing,
    skull,
    [-108, -394, 108, -224],
    [...q('.rig-head').children].filter(
      (node) =>
        node.getAttribute('fill') === '#E7C9A0' ||
        node.matches('g[fill="#B08B5E"]') ||
        (node.getAttribute('d') ?? '').startsWith('M0,-290'),
    ),
  );

  // The nose and the two big teeth stand out.
  const snout = new Kit();
  const tip = frontOf(skull, 0, 301);
  snout.add(ball(17.5, 12, 11, 20), ['#3A2416', '#2A190E', 0], { p: [0, 302, tip] });
  snout.add(ball(9, 8, 8, 14), ['#3A2416', '#2A190E', 0], { p: [0, 293, tip + 1] });
  snout.add(ball(5, 2.6, 2.4, 10), ['#8D7A6E', '#776557'], { p: [-5, 309, tip + 8] });
  for (const s of [-1, 1])
    snout.add(slab(10.6, 17, 6, 2.8, 2), ['#FFF8EC', '#E4D6C4', 0.2], {
      p: [s * 5.5, 271, frontOf(skull, 0, 271) + 2.4],
      r: [-10, 0, 0],
    });
  const nose = joint(headJoint, [0, 290, 110], snout.mesh([0, 290, 110]));

  const ears = [-1, 1].map((s) => {
    const kit = new Kit();
    kit.add(ball(21, 21, 12, 20), s < 0 ? FUR_DARK : ['#633C24', '#50301C'], { p: [s * 92, 358, -4] });
    kit.add(ball(11.5, 11.5, 5, 14), ['#C98B6C', '#AE7253'], { p: [s * 92, 357, 6] });
    return joint(headJoint, [s * 80, 344, -4], kit.mesh([s * 80, 344, -4]));
  });
  // The pencil behind his ear, the hard hat above everything.
  const pencil = new Kit();
  const stick = { p: [103, 356, 16], r: [16, 0, -22] };
  const part = (geometry, tone, y) => {
    geometry.translate(0, y, 0);
    pencil.add(geometry, tone, stick);
  };
  part(slab(11, 60, 8, 2.6, 1.6), ['#E0523C', '#BF3D2A', 0.2], 14);
  part(put(spike(5.6, 16, 0.75), { r: [180, 0, 0] }) ?? spike(5.6, 16, 0.75), ['#F3D9B0', '#D9BC8C'], -16);
  headJoint.add(pencil.mesh(pivot));

  const hat = new Kit();
  const dome = [
    [91, 373],
    [90.5, 384],
    [87, 402],
    [78, 424],
    [62, 443],
    [40, 455],
    [18, 460],
    [0, 461],
  ];
  hat.add(turned(dome, 44), HAT, { s: [1, 1, 0.97] });
  hat.add(
    turned(
      [
        [84, 367],
        [103, 366],
        [107, 370],
        [104, 376],
        [90, 379],
      ],
      48,
    ),
    ['#F2B02A', '#D9941A', 0.4],
    { p: [0, 0, 6], s: [1, 1, 1.09] },
  );
  hat.add(
    turned(
      [
        [80, 368],
        [91, 370],
        [88, 379.5],
      ],
      40,
    ),
    ['#8A5E12', '#6E4A0C'],
  );
  const over = (r) =>
    Array.from({ length: 13 }, (_, i) => {
      const a = -1.5 + (3 * i) / 12;
      return [0, 372 + Math.cos(a) * 89 * r, Math.sin(-a) * 89 * r];
    });
  hat.add(
    band(over(1.005), 13, 3, () => new THREE.Vector3(1, 0, 0), { rows: 40, seg: 12 }),
    ['#FFDD7A', '#F4C143', 0.5],
  );
  const hatJoint = joint(headJoint, [0, 372, 0], hat.mesh([0, 372, 0]));
  hatJoint.rotation.x = -0.1;
  hatJoint.position.y += 5;

  root.scale.setScalar(UNIT);
  return {
    id: 'bodo',
    name: 'Bodo',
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
    hat: hatJoint,
    height: 470 * UNIT,
    reach: 0.5,
    stride: 0.34,
    shadow: 0.42,
    /** The tail slaps the ground twice when he is glad, and now and then just so. */
    live({ t, s, mood }) {
      const beat = mood === 'happy' ? 1.3 : 9;
      const k = (t % beat) / 0.44;
      const slap = k < 1 ? Math.sin(k * Math.PI) ** 2 : 0;
      tail.rotation.set(0.34 * slap, 0.05 * Math.sin(t * 0.8) + 0.16 * Math.sin(t * 6) * s, 0);
      hatJoint.rotation.x = -0.1 + 0.012 * Math.sin(t * 1.7);
    },
  };
}

/* ------------------------------------------------------------------ Hugo */

export async function hugo(drawing) {
  const FUR = ['#E9A84C', '#D08E33', 0.2];
  const FUR_DARK = ['#D69436', '#B97A24', 0.1];
  const SKIN = ['#F4B9A0', '#DE9B82'];
  const VEST = ['#2F7FBF', '#2468A0'];
  const POCKET = ['#4C97D4', '#3578B2'];
  const POCKET_DARK = ['#3B86C4', '#2A6BA0'];
  const SEAM = ['#2468A0', '#1D5688'];
  const GOLD = ['#FFD24A', '#E0A81F', 0.5];
  const STEEL = ['#C9D4E0', '#98A6BE', 0.6];
  const WOOD = ['#B8793F', '#94602E'];
  const WOOD_LIGHT = ['#CE9458', '#AE773E', 0.1];
  const LABEL = ['#FFF8EC', '#E2D5C0'];
  const KNOB = ['#5B3524', '#44271A', 0.4];
  const root = new THREE.Group();
  const stand = joint(root, [0, 0, 0]);
  const hop = joint(stand, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  /* the chest of drawers that holds his collections; it stays put when he hops */
  const chest = new Kit();
  chest.add(slab(188, 88, 104, 8, 5), WOOD, { p: [0, 50, 0] });
  chest.add(slab(202, 13, 118, 7, 5), WOOD_LIGHT, { p: [0, 96, 1] });
  for (const x of [-74, 74]) for (const z of [-36, 40]) chest.add(slab(22, 10, 20, 4, 2), KNOB, { p: [x, 4, z] });
  const drawer = (x, y, out) => {
    chest.add(slab(51, 33, 6 + out, 4, 2.4), out ? ['#DDA567', '#BE874A', 0.1] : WOOD_LIGHT, {
      p: [x, y, 52 + out / 2],
    });
    chest.add(slab(26, 10, 1.6, 2, 0.8), LABEL, { p: [x, y + 6, 56 + out] });
    chest.add(slab(16, 1.8, 0.8, 0.8, 0.3, 2), ['#9C6230', '#7E4D24'], { p: [x - 1, y + 6, 57.2 + out] });
    chest.add(ball(4.6, 4.6, 5, 12), KNOB, { p: [x, y - 8, 58 + out] });
  };
  for (const [x, y, out] of [
    [-59, 69, 0],
    [0, 69, 0],
    [59, 69, 0],
    [-59, 29, 0],
    [0, 29, 0],
    [59, 26, 30],
  ])
    drawer(x, y, out);
  for (const [x, y, z, r, tone] of [
    [46, 45, 74, 9, ['#E0527B', '#BF3B62', 0.5]],
    [62, 47, 68, 8, ['#27BFB0', '#1C9C90', 0.5]],
    [74, 44, 76, 7.4, GOLD],
  ])
    chest.add(ball(r, r, r, 16), tone, { p: [x, y, z] });
  // A handle on each side: he takes it along wherever he goes.
  for (const s of [-1, 1])
    chest.add(
      sweep(
        [
          [s * 94, 66, -18],
          [s * 104, 60, -12],
          [s * 105, 60, 12],
          [s * 94, 66, 18],
        ],
        3.4,
        { rows: 16, seg: 8 },
      ),
      STEEL,
    );
  chest.add(slab(150, 62, 4, 6, 1.6), ['#A86C36', '#855428'], { p: [0, 50, -52] });
  const chestMesh = chest.mesh();
  root.add(chestMesh);

  /* feet */
  const legs = [-1, 1].map((s) => {
    const kit = new Kit();
    kit.add(limb([s * 27, 136, 0], [s * 28, 114, 4], 17, 14), FUR);
    kit.add(ball(21, 10, 29), SKIN, { p: [s * 29, 111, 14], r: [0, s * 9, 0] });
    for (const dx of [-8, 0, 8])
      kit.add(
        sweep(
          [
            [s * 31 + dx, 110, 43 - Math.abs(dx) * 0.4],
            [s * 31 + dx, 115, 37],
            [s * 31 + dx, 118, 29],
          ],
          1.6,
          { rows: 5, seg: 6 },
        ),
        ['#D98A76', '#BD6F5C'],
      );
    return joint(hop, [s * 27, 134, 0], kit.mesh([s * 27, 134, 0]));
  });

  /* the body with its waistcoat full of pockets */
  const torso = new Body([
    [106, 10, 10, 0, 2],
    [109, 44, 40, 0, 3],
    [124, 71, 63, 0, 5],
    [150, 85, 75, 0, 7],
    [182, 85, 75, 0, 7],
    [212, 75, 65, 0, 4],
    [238, 54, 46, 0, 1],
    [256, 30, 26],
    [264, 8, 8],
  ]);
  const on = onBody(torso);
  const body = new Kit();
  body.add(torso.skin(42, 26), FUR);
  const edge = (y) => {
    const x = y < 166 ? 26 - (14 * (y - 112)) / 54 : 12 + (20 * (y - 166)) / 80;
    return Math.asin(x / (torso.rx(torso.at(y)) + 5));
  };
  const [low, high] = [113, 247];
  const [v0, v1] = [torso.at(low), torso.at(high)];
  const heightOf = (v) => torso.y(v0 + (v1 - v0) * v);
  body.add(
    torso.cloth({
      y0: low,
      y1: high,
      a0: (v) => edge(heightOf(v)),
      a1: (v) => TAU - edge(heightOf(v)),
      out: 5,
      rows: 26,
      seg: 64,
    }),
    VEST,
  );
  for (const s of [-1, 1])
    body.add(
      sweep(
        [113, 126, 140, 154, 166, 184, 206, 228, 246].map((y) => on.round(s * edge(y), y, 6)),
        2.5,
        { rows: 34, seg: 8 },
      ),
      GOLD,
    );
  body.add(torso.cloth({ y0: 112, y1: 117, a0: edge(115), a1: TAU - edge(115), out: 6.4, rows: 2, seg: 60 }), SEAM);
  for (const [y, dx] of [
    [190, 17.5],
    [166, 14],
    [141, 19],
  ])
    body.add(ball(4.4, 4.4, 3.4, 12), GOLD, { p: on.at(-dx - 4, y, 7) });
  /** A pocket on the waistcoat and what looks out of it. */
  const pocket = (x, y, w, h, tone) => {
    const place = { p: on.at(x, y, 8), r: [0, on.turn(x, y), 0] };
    const add = (geometry, colour, dx, dy, dz = 0) => {
      geometry.translate(dx, dy, dz);
      body.add(geometry, colour, place);
    };
    add(slab(w, h, 8, 6, 3), tone, 0, 0);
    add(slab(w - 2, 2.4, 1.4, 1, 0.5, 3), SEAM, 0, h / 2 - 8, 4.4);
    return add;
  };
  const first = pocket(-47, 201, 38, 26, POCKET);
  first(put(ball(6, 18, 2.4, 14), { r: [0, 0, 6] }) ?? ball(6, 18, 2.4, 14), ['#E0527B', '#B63C63'], -8, 24, -1);
  first(slab(14, 20, 2, 2, 0.8), LABEL, 8, 16, -1);
  first(slab(8, 1.6, 0.6, 0.6, 0.2, 2), ['#C7B39B', '#A8937A'], 8, 21, 0.6);
  const second = pocket(-52, 150, 40, 30, POCKET);
  second(ring(6.8, 1.9, 20, 8), STEEL, 0, 21, 4);
  second(slab(3.6, 20, 3, 1.4, 1), STEEL, 0, 5, 5.4);
  second(slab(8, 3.4, 3, 1.2, 0.8), STEEL, 3, -1, 5.4);
  const third = pocket(51, 188, 34, 24, POCKET_DARK);
  third(slab(4, 26, 3, 1.6, 1), STEEL, 1, 16, -1);
  third(ball(6.6, 9.5, 3, 14), STEEL, 1, 34, -1);
  const fourth = pocket(55, 139, 38, 26, POCKET_DARK);
  fourth(ball(11, 11, 4, 16), ['#FFE9D2', '#EBC7AB'], -1, 12, -1);
  for (const dx of [-5, 0, 5])
    fourth(limb([dx, 9, 0], [dx * 1.5, 20, 0], 0.9, 0.9, 6), ['#E8A68C', '#CE8A70'], -1, 0, 3);
  // The stub of a tail behind.
  body.add(ball(10, 10, 10, 16), SKIN, { p: [0, 131, -72] });
  const trunk = joint(hop, [0, 124, 0], body.mesh([0, 124, 0]));
  const belly = [...q('.rig-body').children].filter((node) => (node.getAttribute('d') ?? '').startsWith('M0,-244'));
  const bellyMesh = decal(
    torso.front([-50, 112, 50, 246], 1.6, 28, 28),
    await drawnTexture(drawing, belly, [-50, -246, 50, -112], 3),
    { shade: '#EBDCC6' },
  );
  bellyMesh.position.set(0, -124, 0);
  trunk.add(bellyMesh);

  /* arms: one waves, the other holds the clipboard */
  const hand = (kit, s, x, y, z) => {
    kit.add(ball(12, 12, 11, 16), SKIN, { p: [x, y, z] });
    for (const [dx, dz] of [
      [-6, 6],
      [0, 8.5],
      [6, 6],
    ])
      kit.add(ball(4, 6, 4, 10), SKIN, { p: [x + dx, y - 9, z + dz * 0.7] });
    kit.add(ball(4, 6, 4, 10), SKIN, { p: [x - s * 10, y - 1, z + 6], r: [0, 0, s * 34] });
  };
  const left = new Kit();
  left.add(
    sweep(
      [
        [-58, 218, 2],
        [-80, 205, 5],
        [-93, 188, 10],
        [-96, 172, 16],
      ],
      [13, 12.5, 11, 10.5],
      { rows: 20, seg: 16 },
    ),
    FUR,
  );
  hand(left, -1, -96, 165, 18);
  const armL = joint(trunk, [-60, 216, 2], left.mesh([-60, 216, 2]));

  const right = new Kit();
  right.add(
    sweep(
      [
        [58, 218, 2],
        [83, 206, 12],
        [96, 188, 32],
        [98, 170, 52],
      ],
      [13, 12.5, 11, 10.5],
      { rows: 20, seg: 16 },
    ),
    FUR_DARK,
  );
  right.add(ball(12, 12, 11, 16), SKIN, { p: [98, 164, 58] });
  const board = { p: [84, 180, 66], r: [-16, 14, -9] };
  const lay = (geometry, tone, x, y, z = 0) => {
    geometry.translate(x, y, z);
    right.add(geometry, tone, board);
  };
  lay(slab(66, 90, 4.6, 6, 1.8), ['#8A5633', '#6E4226'], 0, 0);
  lay(slab(54, 72, 1.6, 3, 0.6), LABEL, 0, -4, 2.8);
  for (const [i, long] of [30, 26, 30, 22].entries())
    lay(slab(long, 2.4, 0.8, 1, 0.3, 3), ['#C7B39B', '#A8937A'], 5 - (30 - long) / 2, 18 - i * 14, 4);
  for (const y of [17, 3, -11])
    lay(
      sweep(
        [
          [-21, y + 1, 0],
          [-18, y - 2, 0],
          [-13, y + 5, 0],
        ],
        1.5,
        { rows: 6, seg: 6 },
      ),
      ['#3D9B46', '#2F7C37'],
      0,
      0,
      4.2,
    );
  lay(slab(6.4, 6.4, 0.8, 1.2, 0.3, 3), ['#C7B39B', '#A8937A'], -18, -24, 4);
  lay(slab(30, 14, 5, 4, 2), STEEL, 0, 44, 2.6);
  lay(slab(13, 9, 5, 3, 2), ['#8E9AB3', '#6F7B95', 0.4], 0, 52, 1.6);
  // Fingers around the edge.
  for (const y of [-14, -6, 2]) right.add(ball(4.4, 4, 5.6, 10), SKIN, { p: [103, 168 + y * 0.8, 70] });
  const armR = joint(trunk, [60, 216, 2], right.mesh([60, 216, 2]));

  /* the head with the full cheeks */
  const HEAD =
    'M0,-394 C46,-394 80,-372 90,-338 C114,-326 118,-278 88,-258 C66,-244 30,-238 0,-238 C-30,-238 -66,-244 -88,-258 C-118,-278 -114,-326 -90,-338 C-80,-372 -46,-394 0,-394 Z';
  const middle = [0, 312, 2];
  const cheeks = [swell(-62, 282, 48, 38, 13), swell(62, 282, 48, 38, 13), swell(0, 290, 40, 28, 12)];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 84,
    back: 78,
    nu: 76,
    nv: 44,
    bump: (x, y) => cheeks.reduce((sum, bump) => sum + bump(x, y), 0),
  };
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.3), FUR);
  const pivot = [0, 248, 0];
  const headJoint = joint(trunk, pivot, head.mesh(pivot));
  const face = await faceOn(
    headJoint,
    pivot,
    drawing,
    skull,
    [-122, -400, 122, -232],
    [...q('.rig-head').children].filter((node) => {
      const d = node.getAttribute('d') ?? '';
      return (
        d.startsWith('M-10,-392') ||
        d.startsWith('M0,-318') ||
        d.startsWith('M-100,-300') ||
        node.matches('g[stroke="#C7B39B"]')
      );
    }),
    { shade: '#EADCCB' },
  );
  const nose = new Kit();
  const tip = frontOf(skull, 0, 303);
  nose.add(ball(9.6, 6.6, 7, 16), ['#E8868A', '#CB6A70', 0.1], { p: [0, 303, tip] });
  nose.add(ball(2.8, 1.6, 1.6, 8), ['#FBD9DA', '#EBC0C2'], { p: [-3, 306.6, tip + 5.4] });
  const noseJoint = joint(headJoint, [0, 303, tip], nose.mesh([0, 303, tip]));
  const ears = [-1, 1].map((s) => {
    const kit = new Kit();
    kit.add(ball(27, 27, 14, 24), s < 0 ? FUR : FUR_DARK, { p: [s * 63, 385, -4] });
    kit.add(ball(16, 16, 6, 18), SKIN, { p: [s * 62, 382, 7] });
    return joint(headJoint, [s * 54, 364, -4], kit.mesh([s * 54, 364, -4]));
  });
  const pencil = new Kit();
  const stick = { p: [73, 372, 22], r: [-14, 0, -38] };
  const part = (geometry, tone, y) => {
    geometry.translate(0, y, 0);
    pencil.add(geometry, tone, stick);
  };
  part(limb([0, -16, 0], [0, 40, 0], 5.4, 5.4, 8), ['#FFD24A', '#E8B030', 0.2], 0);
  part(spike(5.4, 15, 1, 8), ['#F3D9B0', '#D9BC8C'], 40);
  part(ball(2.2, 4, 2.2, 8), ['#3A2416', '#2A190E'], 53);
  part(limb([0, -22, 0], [0, -16, 0], 5.8, 5.8, 10), STEEL, 0);
  part(ball(5.6, 6, 5.6, 12), ['#F28BA8', '#D66C8A'], -26);
  headJoint.add(pencil.mesh(pivot));

  root.scale.setScalar(UNIT);
  let up = 1;
  return {
    id: 'hugo',
    name: 'Hugo',
    root,
    hop,
    trunk,
    head: headJoint,
    legs,
    ears,
    face,
    armL,
    armR,
    nose: noseJoint,
    height: 420 * UNIT,
    reach: 0.4,
    stride: 0.3,
    shadow: 0.42,
    /** He climbs down from his chest to walk. Standing about, he lists what he sees. */
    live({ t, dt, s, mood, talking }) {
      up += ((s > 0.2 ? 0 : 1) - up) * (1 - Math.exp(-9 * dt));
      stand.position.y = -102 * (1 - up);
      chestMesh.visible = up > 0.5;
      const sniff = Math.max(0, Math.sin(t * 0.8)) ** 10 * Math.abs(Math.sin(t * 13));
      noseJoint.scale.set(1 + sniff * 0.12, 1 - sniff * 0.1, 1);
      ears.forEach((ear, i) => (ear.rotation.z = Math.max(0, Math.sin(t * 0.66 + i * 2.1)) ** 40 * (i ? -0.2 : 0.2)));
      // Now and then the clipboard comes up and gets another tick.
      const write = talking || mood === 'happy' ? 0 : Math.max(0, Math.sin(t * 0.42)) ** 12;
      armR.rotation.x -= 0.34 * write;
      armR.rotation.z += 0.02 * write * Math.sin(t * 15);
      headJoint.rotation.x += 0.2 * write;
      headJoint.rotation.y += 0.3 * write;
    },
  };
}

/* ------------------------------------------------------------------ Funki */

export async function funki(drawing) {
  const SKIN = ['#6DB33F', '#539A2B', 0.25];
  const SKIN_DARK = ['#5CA332', '#478620', 0.2];
  const SCALE = ['#8CCB5E', '#6DB33F'];
  const BONE = ['#FFF3DC', '#E6D2AC', 0.2];
  const FIRE = ['#F2992E', '#D97A1A', 0.15];
  const FIRE_LIGHT = ['#FFB95A', '#EE9A35', 0.15];
  const FIRE_DARK = ['#D97A1A', '#B8610E'];
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  /* legs and feet with three claws each */
  const legs = [-1, 1].map((s) => {
    const kit = new Kit();
    kit.add(limb([s * 38, 70, 0], [s * 39, 24, 2], 33, 27), SKIN);
    kit.add(ball(33, 16, 43), SKIN, { p: [s * 40, 15, 14], r: [0, s * 9, 0] });
    for (const dx of [-16, 0, 16])
      kit.add(spike(6.4, 15, 0.8, 10), BONE, { p: [s * 42 + dx, 9, 48 - Math.abs(dx) * 0.42], r: [74, 0, 0] });
    return joint(hop, [s * 38, 66, 0], kit.mesh([s * 38, 66, 0]));
  });

  const torso = new Body([
    [24, 10, 10, 0, 2],
    [28, 44, 40, 0, 3],
    [46, 70, 63, 0, 5],
    [82, 89, 80, 0, 9],
    [122, 92, 83, 0, 10],
    [160, 85, 76, 0, 7],
    [192, 71, 62, 0, 4],
    [216, 48, 42, 0, 1],
    [231, 24, 22],
    [236, 6, 6],
  ]);
  const on = onBody(torso);
  const body = new Kit();
  body.add(torso.skin(44, 30), SKIN);
  for (const s of [-1, 1])
    for (const [a, y] of [
      [1.02, 162],
      [1.12, 128],
      [1.02, 94],
      [1.5, 146],
      [1.58, 110],
      [1.98, 162],
      [2.06, 126],
      [2.0, 90],
    ]) {
      const arc = [-1, -0.4, 0.4, 1].map((k) => on.round(s * (a + k * 0.085), y + 5 * (1 - k * k), 0.6));
      body.add(sweep(arc, 2.1, { rows: 8, seg: 6 }), s < 0 ? SCALE : ['#4F9129', '#3E7A1C']);
    }
  // A crest of small flames runs down the back.
  for (const [y, l] of [
    [206, 24],
    [180, 27],
    [150, 28],
    [118, 26],
    [88, 22],
  ]) {
    const p = on.round(Math.PI, y, -3);
    body.add(put(spike(13, l, 0.34), { r: [0, 90, 0] }) ?? spike(13, l, 0.34), FIRE, {
      p: [p.x, p.y, p.z],
      r: [-70 - (150 - y) * 0.22, 0, 0],
    });
  }
  const trunk = joint(hop, [0, 56, 0], body.mesh([0, 56, 0]));
  const pale = [...q('.rig-body').children].filter(
    (node) => node.getAttribute('fill') === '#FFE9A8' || node.matches('g[stroke="#F0CF7A"]'),
  );
  const belly = decal(
    torso.front([-62, 34, 62, 210], 2.2, 30, 34),
    await drawnTexture(drawing, pale, [-62, -210, 62, -34], 3.4),
    { shade: '#EBD28E' },
  );
  belly.position.set(0, -56, 0);
  trunk.add(belly);

  /* the tail with its spade */
  const line = [
    [0, 56, -58],
    [-24, 32, -96],
    [-74, 20, -118],
    [-124, 30, -102],
    [-146, 62, -78],
    [-142, 92, -68],
  ];
  const tailKit = new Kit();
  tailKit.add(sweep(line, [27, 22, 17, 13.5, 11, 8], { rows: 40, seg: 18 }), SKIN);
  const spade = (d, tone, z, thick) => {
    const g = plate(d, thick, 1.6, 6);
    g.translate(-140, 92, -67 + z);
    tailKit.add(g, tone);
  };
  spade('M-22,6 L4,-34 L22,8 Q0,16 -22,6 Z', FIRE, 0, 9);
  spade('M-16,3 L3,-25 L2,7 Z', FIRE_LIGHT, 4.6, 1.8);
  const tail = joint(trunk, [0, 56, -50], tailKit.mesh([0, 56, -50]));

  /* the wings: far too small for flying, and they flap all the same */
  const wings = [-1, 1].map((s) => {
    const kit = new Kit();
    const skin = plate('M0,0 C30,-38 62,-40 78,-18 C68,-16 62,-8 62,2 C52,-4 42,-2 38,10 C28,4 16,8 8,20 Z', 4, 1.4, 8);
    const x = (v) => s * v;
    if (s < 0) put(skin, { r: [0, 180, 0] });
    skin.translate(x(58), 196, -52);
    kit.add(skin, s < 0 ? FIRE : ['#E0861F', '#C26A12', 0.15]);
    kit.add(
      sweep(
        [
          [x(58), 196, -52],
          [x(84), 226, -52],
          [x(112), 232, -52],
          [x(136), 214, -52],
        ],
        [4.4, 3.8, 3.2, 1.8],
        { rows: 22, seg: 9 },
      ),
      FIRE_DARK,
    );
    for (const [to, up] of [
      [118, 194],
      [95, 187],
    ])
      kit.add(
        sweep(
          [
            [x(62), 197, -52],
            [x((62 + to) / 2), (197 + up) / 2 + 3, -52],
            [x(to), up, -52],
          ],
          [2.6, 2.1, 1.1],
          { rows: 10, seg: 7 },
        ),
        FIRE_DARK,
      );
    const wing = joint(trunk, [x(56), 196, -50], kit.mesh([x(56), 196, -50]));
    wing.userData.side = s;
    return wing;
  });

  /* arms with three small claws */
  const arms = [-1, 1].map((s) => {
    const kit = new Kit();
    const tone = s < 0 ? SKIN : SKIN_DARK;
    kit.add(
      sweep(
        [
          [s * 68, 194, 2],
          [s * 92, 180, 6],
          [s * 105, 158, 12],
          [s * 107, 140, 20],
        ],
        [18, 17, 15, 14],
        { rows: 22, seg: 18 },
      ),
      tone,
    );
    kit.add(ball(16, 16, 15, 18), tone, { p: [s * 107, 134, 23] });
    for (const [dx, dz] of [
      [-9, 6],
      [0, 9],
      [9, 6],
    ])
      kit.add(spike(4.6, 13, 1, 9), BONE, { p: [s * 107 + dx, 125, 23 + dz], r: [168, 0, dx * 1.2] });
    return joint(trunk, [s * 70, 192, 2], kit.mesh([s * 70, 192, 2]));
  });

  /* the head: broad snout, horns, fins where others have ears */
  const HEAD =
    'M0,-404 C52,-404 96,-374 100,-328 C104,-290 84,-264 60,-250 Q0,-228 -60,-250 C-84,-264 -104,-290 -100,-328 C-96,-374 -52,-404 0,-404 Z';
  const middle = [0, 322, 4];
  const snout = swell(0, 276, 82, 46, 34);
  const nostrils = [swell(-20, 295, 15, 11, 5), swell(20, 295, 15, 11, 5)];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 90,
    back: 84,
    nu: 76,
    nv: 44,
    bump: (x, y) => snout(x, y) + nostrils.reduce((sum, bump) => sum + bump(x, y), 0),
  };
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.3), SKIN);
  for (const s of [-1, 1])
    head.add(
      sweep(
        [
          [s * 47, 384, -8],
          [s * 51, 408, -12],
          [s * 47, 428, -16],
          [s * 40, 440, -18],
        ],
        [13, 10.5, 6, 1.4],
        { rows: 18, seg: 12 },
      ),
      s < 0 ? BONE : ['#F1DFC0', '#D8C093', 0.2],
    );
  for (const [z, l, r] of [
    [34, 22, 11],
    [12, 36, 15],
    [-14, 34, 15],
    [-40, 30, 14],
    [-62, 26, 12],
  ]) {
    const y = 322 + 82 * Math.sqrt(Math.max(0, 1 - ((z - 4) / 88) ** 2)) - 5;
    head.add(put(spike(r, l, 0.36), { r: [0, 90, 0] }) ?? spike(r, l, 0.36), z % 4 ? FIRE : FIRE_DARK, {
      p: [0, y, z],
      r: [(z - 4) * 0.62, 0, 0],
    });
  }
  const pivot = [0, 238, 0];
  const headJoint = joint(trunk, pivot, head.mesh(pivot));
  const face = await faceOn(
    headJoint,
    pivot,
    drawing,
    skull,
    [-108, -408, 108, -232],
    [...q('.rig-head').children].filter((node) => {
      const d = node.getAttribute('d') ?? '';
      return d.startsWith('M0,-314') || node.matches('g[stroke="#8CCB5E"], ellipse[fill="#3E7A1C"], .plaster');
    }),
  );
  const ears = [-1, 1].map((s) => {
    const kit = new Kit();
    const fin = plate('M0,-16 L38,-32 L26,-8 L44,4 L20,12 L2,18 Z', 6, 2, 6);
    const inner = plate('M4,-10 L28,-18 L18,-4 Z', 2, 0.6, 4);
    for (const g of [fin, inner]) if (s < 0) put(g, { r: [0, 180, 0] });
    fin.translate(s * 90, 330, -6);
    inner.translate(s * 90, 330, -2);
    kit.add(fin, s < 0 ? FIRE : ['#E0861F', '#C26A12', 0.15]);
    kit.add(inner, FIRE_LIGHT);
    return joint(headJoint, [s * 90, 330, -6], kit.mesh([s * 90, 330, -6]));
  });

  /* what a sneeze sends out */
  const star = 'M0,-11 Q0,0 11,0 Q0,0 0,11 Q0,0 -11,0 Q0,0 0,-11 Z';
  const sparks = new Kit();
  const tip = frontOf(skull, 0, 290);
  for (const [x, y, z, big, tone] of [
    [-52, 270, 14, 1.3, '#FFD24A'],
    [58, 262, 20, 1.2, '#FFD24A'],
    [-22, 236, 26, 1, '#F2992E'],
    [30, 232, 18, 1.1, '#FFD24A'],
    [-64, 300, 0, 0.9, '#F2992E'],
    [70, 302, 4, 1, '#F2992E'],
    [6, 252, 40, 1.4, '#FFF3B0'],
  ]) {
    const g = plate('M0,-11 L2.6,-2.6 L11,0 L2.6,2.6 L0,11 L-2.6,2.6 L-11,0 L-2.6,-2.6 Z', 3, 0.8, 2);
    put(g, { s: [big, big, 1] });
    sparks.add(g, [tone, tone, 0, 0.9], { p: [x, y, tip + z] });
  }
  const sparkJoint = joint(headJoint, [0, 288, tip], sparks.mesh([0, 288, tip]));
  const smoke = new Kit();
  for (const s of [-1, 1])
    for (const [x, y, z, r] of [
      [18, 296, 14, 9],
      [30, 306, 20, 7],
      [22, 312, 10, 6],
    ])
      smoke.add(ball(r, r, r, 14), ['#F4F6FA', '#D5DBE8'], { p: [s * x, y, tip + z] });
  const smokeJoint = joint(headJoint, [0, 294, tip], smoke.mesh([0, 294, tip]));
  sparkJoint.visible = smokeJoint.visible = false;

  root.scale.setScalar(UNIT);
  let sneezeAt = 6 + Math.random() * 8;
  return {
    id: 'funki',
    name: 'Funki',
    root,
    hop,
    trunk,
    head: headJoint,
    legs,
    ears,
    face,
    armL: arms[0],
    armR: arms[1],
    tail,
    wings,
    star,
    height: 440 * UNIT,
    reach: 0.5,
    stride: 0.34,
    shadow: 0.42,
    /** The wings flutter when it gets exciting, and now and then it has to sneeze. */
    live({ t, step, s, mood, talking }) {
      const glad = mood === 'happy' || mood === 'amazed';
      for (const wing of wings) {
        const { side } = wing.userData;
        const beat = glad ? Math.sin(t * 24) * 0.42 : Math.sin(t * 1.9) * 0.08;
        wing.rotation.set(0, side * (0.42 + beat), side * (glad ? 0.12 : 0.02));
      }
      tail.rotation.set(0, step * 0.2 * s + 0.14 * Math.sin((t / (glad ? 0.7 : 3.2)) * TAU), 0);
      ears.forEach((ear, i) => (ear.rotation.y = (i ? 1 : -1) * (0.12 + 0.08 * Math.sin(t * 1.3 + i))));
      if (talking && t > sneezeAt) sneezeAt = t + 2;
      const k = (t - sneezeAt) / 1.5;
      if (k > 1) sneezeAt = t + 14 + Math.random() * 16;
      const on = k > 0 && k < 1;
      if (on) {
        // A deep breath, then it all comes out at once.
        const back =
          k < 0.42
            ? Math.sin((k / 0.42) * Math.PI * 0.5)
            : Math.max(0, 1 - (k - 0.42) / 0.06) - 0.7 * Math.sin(Math.min(1, Math.max(0, (k - 0.48) / 0.3)) * Math.PI);
        headJoint.rotation.x -= 0.3 * back;
      }
      const out = on ? (k - 0.46) / 0.5 : -1;
      sparkJoint.visible = smokeJoint.visible = out > 0 && out < 1;
      if (out > 0 && out < 1) {
        sparkJoint.scale.setScalar(0.3 + 1.1 * Math.sqrt(out) * (out > 0.7 ? (1 - out) / 0.3 : 1) + 0.01);
        sparkJoint.position.z = sparkJoint.userData.rest.z + 46 * out;
        smokeJoint.scale.setScalar(0.4 + 1.2 * out * (out > 0.6 ? (1 - out) / 0.4 : 1));
        smokeJoint.position.y = smokeJoint.userData.rest.y + 34 * out;
      }
    },
  };
}
