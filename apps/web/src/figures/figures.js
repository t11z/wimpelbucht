/*
 * Bolle, Pixel and Flora in 3D. Everything is measured in the units of the drawings: the origin
 * lies between the feet, x points to the viewer's right, y up, z towards the viewer. Tones,
 * proportions and pivots are those of the SVG files.
 */
import * as THREE from 'three';
import { drawnTexture, Face, ScreenFace } from '../faces.js';
import {
  Body,
  ball,
  blend,
  grid,
  ink,
  Kit,
  lifted,
  limb,
  outlineOf,
  paint,
  pillow,
  plate,
  put,
  ring,
  slab,
  sweep,
  through,
  toon,
  turned,
} from '../kit.js';

const TAU = Math.PI * 2;
/** One unit of the drawings in metres: Flora is about as tall as a child of ten. */
export const UNIT = 0.0031;

/** A joint of the figure. Its children turn around the pivot of the drawing. */
export function joint(parent, [x, y, z = 0], ...meshes) {
  const group = new THREE.Group();
  const from = parent.userData.pivot ?? [0, 0, 0];
  group.position.set(x - from[0], y - from[1], z - from[2]);
  group.userData.pivot = [x, y, z];
  group.userData.rest = group.position.clone();
  for (const mesh of meshes) group.add(mesh);
  parent.add(group);
  return group;
}

/** A drawn layer on a surface. */
export function decal(
  geometry,
  texture,
  { lift = 1, shade = '#F1E2D2', cast = false, glow = 0, transparent = true } = {},
) {
  paint(geometry, ['#FFFFFF', shade, 0, glow]);
  const mesh = new THREE.Mesh(geometry, toon({ map: texture, transparent, decal: transparent ? lift : 0 }));
  mesh.receiveShadow = true;
  mesh.castShadow = cast;
  mesh.renderOrder = lift;
  return mesh;
}

/** One pointed tuft of fur. */
const tuft = (r = 11, l = 26) => {
  const cone = new THREE.ConeGeometry(r, l, 10, 1);
  cone.deleteAttribute('uv');
  cone.translate(0, l / 2, 0);
  put(cone, { s: [1, 1, 0.55] });
  return cone;
};

/* ------------------------------------------------------------------ Bolle */

export async function bolle(drawing) {
  const FUR = ['#B8793F', '#9C6230', 0.2];
  const FUR_DARK = ['#9C6230', '#7E4D24', 0];
  const CLAW = ['#7E4D24', '#6A3E1B'];
  const WHITE = ['#FFFFFF', '#DDE3F7'];
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  /* legs and feet */
  const legs = [-1, 1].map((side) => {
    const kit = new Kit();
    kit.add(limb([side * 78, 112, -4], [side * 80, 46, 2], 50, 46), FUR_DARK);
    kit.add(ball(60, 31, 76), FUR, { p: [side * 82, 30, 24], r: [0, side * 9, 0] });
    for (const dx of [-25, 0, 25]) {
      const line = [20, 29, 37].map((y) => [
        side * 82 + dx + side * 9,
        y,
        25 + 76 * Math.sqrt(1 - (dx / 60) ** 2 - ((y - 30) / 31) ** 2),
      ]);
      kit.add(sweep(line, 2.7, { rows: 6, seg: 8 }), CLAW);
    }
    return joint(hop, [side * 78, 104, 0], kit.mesh([side * 78, 104, 0]));
  });

  /* torso with apron */
  const torso = new Body([
    [50, 10, 10, 0, 6],
    [51, 70, 62, 0, 6],
    [60, 116, 98, 0, 8],
    [92, 154, 128, 0, 14],
    [140, 168, 142, 0, 18],
    [195, 162, 136, 0, 14],
    [245, 138, 112, 0, 8],
    [285, 104, 84, 0, 4],
    [306, 66, 56, 0, 2],
    [312, 8, 8, 0, 2],
  ]);
  const body = new Kit();
  body.add(torso.skin(48, 34), FUR);
  // Fur sticks out at the hips.
  for (const side of [-1, 1])
    for (const [dy, l, t] of [
      [14, 22, 66],
      [0, 26, 88],
      [-14, 21, 112],
    ])
      body.add(tuft(9, l), side < 0 ? FUR : FUR_DARK, { p: [side * 160, 172 + dy, 0], r: [0, 0, -side * t] });
  // The strings of the apron and their bow at the back.
  const STRING = ['#5B6BC2', '#36448F'];
  body.add(torso.cloth({ y0: 184, y1: 200, a0: 0.95, a1: TAU - 0.95, out: 4, rows: 4, seg: 60 }), STRING);
  const back = torso.point(torso.at(192), Math.PI, 8);
  for (const side of [-1, 1]) {
    body.add(ball(25, 14, 9), STRING, { p: [back.x + side * 25, back.y + 7, back.z - 5], r: [0, 0, side * 20] });
    body.add(
      limb([back.x + side * 4, back.y, back.z - 6], [back.x + side * 24, back.y - 46, back.z - 6], 6, 8, 10),
      STRING,
    );
  }
  body.add(ball(10, 10, 9), ['#36448F', '#2B3775'], { p: [back.x, back.y, back.z - 8] });
  // Spoon and whisk look out of the pocket.
  const chest = (x, y, out) => {
    const p = torso.point(torso.at(y), Math.asin(x / (torso.rx(torso.at(y)) + out)), out);
    return [p.x, p.y, p.z];
  };
  const SPOON = ['#DDB078', '#C08F55'];
  const STEEL = ['#DCE2EF', '#A9B4CF'];
  body.add(limb(chest(-32, 171, 7), chest(-43, 220, 12), 4.6, 4.6, 10), SPOON);
  body.add(ball(15, 20, 6), SPOON, { p: chest(-47, 236, 13), r: [-22, -16, 12] });
  body.add(limb(chest(27, 171, 7), chest(31, 198, 12), 4, 4, 10), STEEL);
  for (const turn of [0, 45, 90, 135]) {
    const loop = ring(1, 0.09, 28, 8);
    body.add(loop, STEEL, { s: [14, 26, 14], r: [0, turn, 0] });
    const [x, y, z] = chest(33, 222, 20);
    loop.rotateX(-0.38).rotateZ(-0.12).translate(x, y, z);
  }
  // The neckerchief with its knot.
  const SCARF = ['#E2574C', '#C9443A'];
  // The kerchief lies on the shoulders and hangs lower in front.
  const hang = (geometry) => {
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i += 1) at.setY(i, at.getY(i) - Math.max(0, at.getZ(i)) * 0.17);
    return geometry;
  };
  body.add(
    hang(
      torso.cloth({
        y0: 276,
        y1: 301,
        a0: 0,
        a1: TAU,
        out: (v) => 6 + 10 * Math.sin(Math.PI * v) ** 0.6,
        rows: 10,
        seg: 60,
      }),
    ),
    SCARF,
  );
  const knot = chest(-8, 264, 14);
  body.add(ball(15, 12, 12), ['#EE6A5E', '#C9443A'], { p: knot, r: [-10, 0, -8] });
  const tip = (points) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 3, bevelThickness: 2, bevelSize: 2, bevelSegments: 2 });
    g.deleteAttribute('uv');
    return g;
  };
  body.add(
    tip([
      [-7, 3],
      [7, -3],
      [-20, -46],
      [-31, -40],
    ]),
    ['#C9443A', '#AD372E'],
    { p: [knot[0] - 2, knot[1] - 4, knot[2] - 1], r: [-22, -8, 0] },
  );
  body.add(
    tip([
      [-7, 0],
      [8, 3],
      [20, -40],
      [8, -46],
    ]),
    SCARF,
    { p: [knot[0] + 2, knot[1] - 4, knot[2] + 1], r: [-22, 4, 0] },
  );
  for (const [a, y] of [
    [-0.85, 281],
    [-0.45, 288],
    [0.36, 281],
    [0.72, 289],
    [1.2, 281],
    [2, 288],
    [2.7, 281],
    [-1.2, 289],
    [-2, 281],
    [-2.7, 288],
  ]) {
    const p = torso.point(torso.at(y), a, 13);
    body.add(ball(3.2, 3.2, 3.2, 10), ['#FFF3E8', '#EBCFC6'], { p: [p.x, p.y - Math.max(0, p.z) * 0.17, p.z] });
  }

  const trunk = joint(hop, [0, 56, 0], body.mesh([0, 56, 0]));
  // Cloth, stitching, pocket, pretzel and flour come straight from the drawing.
  const apronParts = [...q('.rig-body').children].filter((node) => {
    const fill = node.getAttribute('fill');
    const d = node.getAttribute('d') ?? '';
    return (
      d.startsWith('M-50,-290') ||
      d.startsWith('M-147,-122') ||
      d.startsWith('M-42,-282') ||
      node.matches('rect') ||
      (fill === '#FFFFFF' && node.matches('g')) ||
      node.getAttribute('stroke-width') === '5'
    );
  });
  const apronRegion = [-156, -294, 156, -60];
  const apron = decal(
    torso.front([-156, 60, 156, 294], 5, 52, 40),
    await drawnTexture(drawing, apronParts, apronRegion, 3.2),
    { shade: '#D3CFEC' },
  );
  apron.position.set(0, -56, 0);
  trunk.add(apron);

  /* arms */
  const PAD = ['#F1D2A6', '#DDB787'];
  const paw = (kit, x, y, z, side = 1) => {
    kit.add(ball(36, 35, 33), FUR, { p: [x, y, z] });
    for (const dx of [-17, 0, 17])
      kit.add(
        sweep(
          [
            [x + dx, y - 28, z + side * 16],
            [x + dx, y - 18, z + side * 27],
            [x + dx * 0.9, y - 8, z + side * 32],
          ],
          2.6,
          { rows: 6, seg: 8 },
        ),
        CLAW,
      );
  };
  const waveKit = new Kit();
  waveKit.add(
    sweep(
      [
        [-116, 262, 0],
        [-152, 240, 4],
        [-174, 200, 12],
        [-180, 154, 22],
      ],
      [36, 34, 31, 30],
      { rows: 26, seg: 22 },
    ),
    FUR,
  );
  paw(waveKit, -181, 150, 24, -1);
  // The palm looks at the viewer, so that a wave shows it.
  waveKit.add(ball(17, 13, 7), PAD, { p: [-181, 154, 52], r: [-6, 0, 0] });
  for (const [dx, y, r] of [
    [-19, 134, 6.5],
    [0, 127, 7],
    [19, 134, 6.5],
  ])
    waveKit.add(ball(r, r, 5, 16), PAD, { p: [-181 + dx, y, dx ? 46 : 47], r: [22, 0, 0] });
  const armWave = joint(trunk, [-122, 258, 0], waveKit.mesh([-122, 258, 0]));

  const pinKit = new Kit();
  pinKit.add(
    sweep(
      [
        [116, 262, 0],
        [156, 240, 12],
        [176, 204, 40],
        [166, 170, 84],
      ],
      [36, 34, 31, 30],
      { rows: 26, seg: 22 },
    ),
    FUR,
  );
  paw(pinKit, 164, 160, 98);
  const armPin = joint(trunk, [122, 258, 0], pinKit.mesh([122, 258, 0]));
  const wood = new Kit();
  const DOUGH = ['#EBC993', '#D6AE74', 0.25];
  wood.add(
    turned(
      [
        [0, -64],
        [15, -64],
        [19, -58],
        [19, 58],
        [15, 64],
        [0, 64],
      ],
      28,
    ),
    DOUGH,
  );
  for (const s of [-1, 1]) {
    wood.add(limb([0, s * 62, 0], [0, s * 96, 0], 6.5, 7.5, 14), ['#BF8346', '#9A642F']);
    wood.add(ball(9.5, 7, 9.5, 16), ['#A86E35', '#864F1F'], { p: [0, s * 102, 0] });
  }
  const pin = joint(armPin, [164, 160, 100], wood.mesh([0, 0, 0]));
  pin.rotation.set(0, 0.62, (-52 * Math.PI) / 180, 'YXZ');

  /* head */
  const middle = [0, 366, 4];
  const HEAD =
    'M0,-470 C70,-470 124,-430 126,-368 C128,-312 86,-264 0,-264 C-86,-264 -128,-312 -126,-368 C-124,-430 -70,-470 0,-470 Z';
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 108,
    back: 104,
    nu: 72,
    nv: 44,
    bump: (x, y) => {
      const k = 1 - (x / 68) ** 2 - ((y - 316) / 48) ** 2;
      return 46 * (k > 0 ? k ** 0.8 : 0);
    },
  };
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.24), FUR);
  for (const side of [-1, 1])
    for (const [dy, l, t] of [
      [13, 27, 76],
      [-3, 31, 96],
      [-19, 26, 116],
    ])
      head.add(tuft(13, l), side < 0 ? FUR : FUR_DARK, { p: [side * 113, 350 + dy, 8], r: [0, 0, -side * t] });
  const NOSE = ['#4B2D1A', '#38200F', 0];
  const nose = new Kit();
  nose.add(ball(24, 15, 15), NOSE, { p: [0, 349, 140] });
  nose.add(ball(15, 11, 12), NOSE, { p: [0, 339, 144] });
  nose.add(ball(4.8, 4, 3, 12), ['#FFFFFF', '#FFFFFF', 0, 1], { p: [11, 356, 151] });
  nose.add(ball(7, 3, 2.5, 12), ['#927B6C', '#7C6656'], { p: [-9, 353.5, 153] });

  const headJoint = joint(trunk, [0, 276, 0], head.mesh([0, 276, 0]));
  const noseJoint = joint(headJoint, [0, 332, 130], nose.mesh([0, 332, 130]));
  const ears = [-1, 1].map((side) => {
    const kit = new Kit();
    kit.add(ball(40, 40, 22), side < 0 ? FUR : ['#B8793F', '#9C6230'], { p: [side * 94, 438, -4] });
    kit.add(ball(24, 24, 9), ['#E7B38A', '#CB9169'], { p: [side * 93, 434, 13] });
    return joint(headJoint, [side * 82, 410, -4], kit.mesh([side * 82, 410, -4]));
  });

  // The light muzzle and the flour on the cheek are part of the still face.
  const still = [...q('.rig-head').children].filter((node) =>
    node.matches('g[fill="#FFFFFF"], ellipse[fill="#F7E1BC"], ellipse[fill="#EBCB9C"]'),
  );
  const region = [-130, -474, 130, -260];
  const face = await Face.of(drawing, region, { still, scale: 3.2 });
  const facePlate = decal(lifted(pillow({ ...skull, region, out: 1.2 }), 0.24), face.texture, { lift: 2 });
  facePlate.position.set(0, -276, 0);
  headJoint.add(facePlate);

  /* the baker's hat */
  const hat = new Kit();
  hat.add(
    turned(
      [
        [63, 462],
        [63, 490],
        [58, 494],
        [0, 494],
      ],
      40,
    ),
    WHITE,
  );
  hat.add(
    turned(
      [
        [60, 448],
        [65, 450],
        [66, 457],
        [64.6, 464],
        [62, 465],
      ],
      40,
    ),
    ['#DDE3F7', '#BFC8EA'],
  );
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU + 0.3;
    hat.add(ball(37, 36, 37, 24), WHITE, { p: [Math.sin(a) * 45, 517, Math.cos(a) * 42] });
  }
  hat.add(ball(50, 42, 50, 28), WHITE, { p: [0, 545, 0] });
  const hatJoint = joint(headJoint, [0, 456, 0], hat.mesh([0, 456, 0]));
  hatJoint.rotation.z = (-7 * Math.PI) / 180;

  root.scale.setScalar(UNIT);
  return {
    id: 'bolle',
    name: 'Bolle',
    root,
    hop,
    trunk,
    head: headJoint,
    legs,
    ears,
    face,
    armL: armWave,
    armR: armPin,
    pin,
    nose: noseJoint,
    hat: hatJoint,
    height: 594 * UNIT,
    reach: 0.72,
    stride: 0.42,
    shadow: 0.6,
  };
}

/* ------------------------------------------------------------------ Pixel */

export async function pixel(drawing) {
  const TEAL_DARK = ['#136F68', '#0D4F4A'];
  const STEEL = ['#A9B8C6', '#8496A6', 0.5];
  const STEEL_DARK = ['#8496A6', '#66788A'];
  const SUN = ['#FFD24A', '#F2B92E', 0.4];
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);

  /** The gradient of the drawing: lighter at the top. */
  const shell = (top, bottom) => (x, y) => {
    const t = Math.min(1, Math.max(0, (top - y) / (top - bottom)));
    const lit = t < 0.55 ? blend('#4AD8CA', '#27BFB0', t / 0.55) : blend('#27BFB0', '#1FAA9D', (t - 0.55) / 0.45);
    return [lit, '#1C9C90', 0.7];
  };

  /* legs and shoes */
  const legs = [-1, 1].map((side) => {
    const kit = new Kit();
    const x = side * 46;
    kit.add(limb([x, 70, 0], [x, 32, 0], 12, 12), STEEL);
    kit.add(
      turned(
        [
          [12, 43],
          [16.5, 45],
          [16.5, 51],
          [12, 53],
        ],
        24,
      ),
      STEEL_DARK,
      { p: [x, 0, 0] },
    );
    const shoe = new Body(
      [
        [0, 33, 48, 0, 8],
        [8, 36, 52, 0, 8],
        [15, 36, 52, 0, 8],
        [26, 32, 45, 0, 5],
        [34, 22, 30, 0, 0],
        [37, 4, 6, 0, -2],
      ],
      { square: 2.7 },
    );
    kit.add(shoe.skin(36, 22), TEAL_DARK, { p: [x + side * 2, 0, 4] });
    kit.add(
      turned(
        [
          [0, 0],
          [36.5, 0],
          [37.5, 2],
          [37.5, 8],
          [36.5, 9.5],
        ],
        32,
      ),
      ['#0D4F4A', '#083B37'],
      { s: [1, 1, 1.42], p: [x + side * 2, 0, 12] },
    );
    kit.add(
      sweep(
        [
          [x - 20 * side, 25, 44],
          [x - 8 * side, 31, 40],
          [x + 6 * side, 32, 37],
        ],
        [1, 2.4, 1],
        { rows: 8, seg: 8 },
      ),
      ['#2A9D93', '#1C857B'],
    );
    return joint(hop, [x, 62, 0], kit.mesh([x, 62, 0]));
  });

  /* body */
  const body = new Kit();
  body.add(slab(136, 18, 96, 8, 7), TEAL_DARK, { p: [0, 57, 0] });
  body.add(slab(164, 124, 118, 32, 20, 9), shell(178, 54), { p: [0, 116, 0] });
  body.add(slab(112, 82, 10, 15, 3), TEAL_DARK, { p: [0, 117, 58] });
  for (const [y, colour, shade] of [
    [136, '#FF6B5E', '#D94A3F'],
    [114, '#FFD24A', '#E0A81F'],
    [92, '#8C9BF2', '#6B7BDA'],
  ])
    body.add(ball(9, 9, 7, 18), [colour, shade, 0.9], { p: [28, y, 64] });
  for (const [x, y] of [
    [-68, 164],
    [68, 164],
    [-68, 70],
    [68, 70],
  ])
    body.add(ball(4, 4, 3, 10), TEAL_DARK, { p: [x, y, 57] });
  // Rivets and a hatch on the back, where the drawing shows nothing.
  body.add(slab(78, 62, 8, 12, 3), ['#1FAA9D', '#178479'], { p: [0, 122, -58] });
  for (const [x, y] of [
    [-30, 144],
    [30, 144],
    [-30, 100],
    [30, 100],
  ])
    body.add(ball(3.6, 3.6, 3, 10), TEAL_DARK, { p: [x, y, -62] });
  for (const [y, r] of [
    [180, 32],
    [187, 27],
    [194, 31],
  ])
    body.add(
      turned(
        [
          [r - 4, y - 7],
          [r, y - 4],
          [r, y + 4],
          [r - 4, y + 7],
        ],
        28,
      ),
      r === 27 ? STEEL : STEEL_DARK,
    );
  const trunk = joint(hop, [0, 56, 0], body.mesh([0, 56, 0]));

  const panel = [...drawing.rig.querySelector('.rig-body').children].filter(
    (node, i) => i >= 5 && i <= 10 && !node.matches('text'),
  );
  const label =
    '<text x="-24" y="-89" text-anchor="middle" font-size="10" font-weight="800" fill="#E6FBF6" font-family="sans-serif" letter-spacing=".5">PX-1</text>';
  const needleless = panel.filter((node) => !node.classList.contains('needle'));
  const panelRegion = [-52, -154, 52, -80];
  const flat = ([x0, y0, x1, y1], z) =>
    grid((u, v) => new THREE.Vector3(x0 + (x1 - x0) * u, -y1 + (y1 - y0) * v, z), 2, 2, { uv: true });
  const panelMesh = decal(
    flat(panelRegion, 63.4),
    await drawnTexture(drawing, [...needleless, label], panelRegion, 5),
    { shade: '#C9D8E8' },
  );
  panelMesh.position.set(0, -56, 0);
  trunk.add(panelMesh);
  const needleKit = new Kit();
  needleKit.add(limb([-24, 107, 65], [-24, 121, 65], 1.9, 1.4, 8), ['#FF6B5E', '#FF6B5E', 0, 0.6]);
  const needle = joint(trunk, [-24, 107, 65], needleKit.mesh([-24, 107, 65]));

  /* the key on the back */
  const keyKit = new Kit();
  keyKit.add(limb([70, 170, -34], [122, 177, -34], 5, 5, 12), STEEL_DARK);
  for (const s of [-1, 1]) keyKit.add(ring(13, 4.8, 28, 12), SUN, { p: [133, 178 + s * 16, -34] });
  keyKit.add(ball(9, 9, 8, 16), ['#F2B92E', '#D49A17', 0.4], { p: [131, 178, -34] });
  const key = joint(trunk, [80, 171, -34], keyKit.mesh([80, 171, -34]));

  /* arms like hoses */
  const hose = (kit, points) => {
    kit.add(sweep(points, 7, { rows: 30, seg: 14 }), STEEL_DARK);
    for (let i = 0; i < 9; i += 1) {
      const t = 0.03 + i * 0.108;
      kit.add(sweep(points, 8.8, { from: t, to: t + 0.052, rows: 3, seg: 16 }), STEEL);
    }
  };
  const armLKit = new Kit();
  hose(armLKit, [
    [-76, 150, 0],
    [-106, 147, 2],
    [-124, 124, 6],
    [-124, 96, 12],
  ]);
  armLKit.add(
    turned(
      [
        [0, -7],
        [12, -7],
        [14, -4],
        [14, 4],
        [12, 7],
        [0, 7],
      ],
      20,
    ),
    TEAL_DARK,
    { p: [-124, 90, 13] },
  );
  for (const s of [-1, 1])
    armLKit.add(
      sweep(
        [
          [-124 + s * 9, 86, 14],
          [-124 + s * 19, 74, 16],
          [-124 + s * 15, 60, 19],
          [-124 + s * 4, 56, 21],
        ],
        [5, 4.8, 4.4, 3.6],
        { rows: 14, seg: 12 },
      ),
      TEAL_DARK,
    );
  const armL = joint(trunk, [-80, 150, 0], armLKit.mesh([-80, 150, 0]));

  const armRKit = new Kit();
  hose(armRKit, [
    [76, 150, 0],
    [106, 147, 2],
    [126, 126, 8],
    [128, 102, 18],
  ]);
  armRKit.add(
    turned(
      [
        [0, -7],
        [12, -7],
        [14, -4],
        [14, 4],
        [12, 7],
        [0, 7],
      ],
      20,
    ),
    TEAL_DARK,
    { p: [127, 104, 18] },
  );
  armRKit.add(slab(42, 42, 26, 11, 5), ['#E5483F', '#B8352D', 0.6], { p: [130, 78, 28] });
  armRKit.add(slab(41, 13, 26.6, 6, 4), ['#F26A60', '#D0453B'], { p: [130, 93, 28] });
  armRKit.add(
    turned(
      [
        [0, 0],
        [11, 0],
        [11, 4],
        [0, 4],
      ],
      24,
    ),
    ['#B8352D', '#962820'],
    { p: [130, 75, 40], r: [90, 0, 0] },
  );
  armRKit.add(ball(4.2, 4.2, 3, 12), SUN, { p: [130, 75, 45] });
  for (const s of [-1, 1])
    armRKit.add(
      sweep(
        [
          [118, 102, 24 + s * 16],
          [109, 88, 28 + s * 18],
          [112, 70, 30 + s * 17],
          [122, 64, 30 + s * 15],
        ],
        [4.6, 4.6, 4.2, 3.4],
        { rows: 12, seg: 10 },
      ),
      TEAL_DARK,
    );
  const armR = joint(trunk, [80, 150, 0], armRKit.mesh([80, 150, 0]));
  const tapeKit = new Kit();
  tapeKit.add(slab(16, 9, 13, 1.2, 0.8), ['#FFD24A', '#E0A81F'], { p: [158, 75, 28] });
  for (let i = 0; i < 3; i += 1)
    tapeKit.add(slab(1.3, i % 2 ? 4 : 6, 13.4, 0.4, 0.3), ['#16224D', '#16224D'], { p: [153 + i * 5, 76.5, 28] });
  tapeKit.add(slab(4.5, 16, 14, 1.2, 1), STEEL_DARK, { p: [167, 74, 28] });
  const tape = joint(armR, [150, 75, 28], tapeKit.mesh([150, 75, 28]));

  /* head */
  const head = new Kit();
  head.add(slab(212, 118, 116, 40, 17, 11), shell(310, 192), { p: [0, 251, 0] });
  head.add(slab(178, 92, 12, 29, 4, 9), TEAL_DARK, { p: [0, 249, 56] });
  for (const side of [-1, 1]) {
    head.add(slab(22, 42, 34, 9, 5), STEEL_DARK, { p: [side * 108, 249, 0] });
    head.add(
      turned(
        [
          [0, -4],
          [15, -4],
          [15, 5],
          [12, 8],
          [0, 8],
        ],
        24,
      ),
      STEEL,
      { p: [side * 116, 249, 0], r: [0, 0, -side * 90] },
    );
    head.add(ball(7, 7, 7, 14), SUN, { p: [side * 122, 249, 0] });
  }
  // A small grille on the back of the head.
  for (const dy of [-18, -6, 6, 18])
    head.add(slab(84, 5, 4, 2.4, 1.5), ['#1C9C90', '#147B71'], { p: [0, 251 + dy, -58] });
  const dome = new Body([
    [307, 19, 19],
    [313, 18, 18],
    [319, 12, 12],
    [322, 1, 1],
  ]);
  head.add(dome.skin(24, 10), STEEL);
  const headJoint = joint(trunk, [0, 194, 0], head.mesh([0, 194, 0]));

  const region = [-81, -287, 81, -211];
  const face = await ScreenFace.of(drawing, region, 4);
  const screenShape = slab(162, 76, 6, 22, 1.5, 9);
  // The slab gets the coordinates of the drawing, so that the picture sits where it was drawn.
  const at = screenShape.attributes.position;
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) uv.set([at.getX(i) / 162 + 0.5, at.getY(i) / 76 + 0.5], i * 2);
  screenShape.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const screen = decal(screenShape, face.texture, { glow: 1, transparent: false });
  screen.position.set(0, 249 - 194, 61.4);
  headJoint.add(screen);

  /* antenna */
  const aerial = new Kit();
  const coil = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    const a = t * TAU * 3.5;
    return [Math.sin(a) * 7.5, 318 + t * 38, Math.cos(a) * 7.5];
  });
  aerial.add(sweep(coil, 2.4, { rows: 110, seg: 8 }), STEEL_DARK);
  const antenna = joint(headJoint, [0, 312, 0], aerial.mesh([0, 312, 0]));
  const bulbKit = new Kit();
  bulbKit.add(ball(13.5, 13.5, 13.5, 24), ['#FFD24A', '#F2B92E', 0.6, 0.85], { p: [0, 367, 0] });
  bulbKit.add(ball(3.8, 3.8, 2, 10), ['#FFFFFF', '#FFFFFF', 0, 1], { p: [-5, 372, 11.4] });
  const bulbMesh = bulbKit.mesh([0, 367, 0]);
  joint(antenna, [0, 367, 0], bulbMesh);
  let bulbColour = '#FFD24A';
  bulbMesh.userData.fine = true;
  const dots = bulbMesh.geometry.attributes.tone.count - ball(3.8, 3.8, 2, 10).attributes.position.count;
  const bulb = (hex) => {
    if (hex === bulbColour) return;
    bulbColour = hex;
    const { r, g, b } = ink(hex);
    for (const name of ['tone', 'shade']) {
      const a = bulbMesh.geometry.attributes[name];
      for (let i = 0; i < dots; i += 1) a.setXYZ(i, r, g, b);
      a.needsUpdate = true;
    }
  };

  root.scale.setScalar(UNIT);
  return {
    id: 'pixel',
    name: 'Pixel',
    root,
    hop,
    trunk,
    head: headJoint,
    legs,
    ears: [],
    face,
    armL,
    armR,
    key,
    needle,
    tape,
    antenna,
    bulb,
    height: 382 * UNIT,
    /** The face is only a pane on the front of it. */
    crown: { wide: 212, top: 116 },
    reach: 0.5,
    stride: 0.3,
    shadow: 0.42,
  };
}

/* ------------------------------------------------------------------ Flora */

export async function flora(drawing) {
  const FUR = ['#F2893B', '#D86F27', 0.15];
  const CREAM = ['#FFF1DE', '#F3D9BB'];
  const SOCK = ['#5B3524', '#4A2A1C'];
  const BELT = ['#7C4C28', '#643A1C'];
  const GOLD = ['#E9B93F', '#C99A24', 0.8];
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  /* legs and boots */
  const legs = [-1, 1].map((side) => {
    const kit = new Kit();
    const x = side * 31;
    kit.add(limb([x, 160, 0], [x, 84, 0], 20, 17), FUR);
    // The dark sock starts with points, as if dipped in paint.
    const sock = new Body([
      [48, 17, 17],
      [70, 17.6, 17.6],
      [92, 18.2, 18.2],
      [106, 18.6, 18.6],
    ]);
    kit.add(
      grid(
        (u, v) => {
          const a = u * TAU;
          const top = 95 + 9 * (Math.abs(((u * 6) % 1) - 0.5) * 2);
          return sock.point(sock.at(48 + (top - 48) * v), a, 0.8);
        },
        60,
        10,
      ),
      SOCK,
      { p: [x, 0, 0] },
    );
    kit.add(
      turned(
        [
          [21, 46],
          [24, 48],
          [25, 55],
          [23.5, 61],
          [18, 62],
        ],
        28,
      ),
      CREAM,
      { p: [x, 0, 0] },
    );
    const boot = new Body(
      [
        [4, 27, 38, 0, 12],
        [14, 28, 40, 0, 12],
        [24, 26, 35, 0, 9],
        [32, 22, 25, 0, 2],
        [42, 21.5, 22, 0, 0],
        [52, 22, 22, 0, 0],
      ],
      { square: 2.3 },
    );
    kit.add(boot.skin(36, 22), ['#A0673A', '#8A5630', 0.2], { p: [x + side * 3, 0, 0] });
    kit.add(
      turned(
        [
          [0, 0],
          [28, 0],
          [29, 1.5],
          [29, 7],
          [28, 8.5],
        ],
        32,
      ),
      ['#3E2317', '#2E190F'],
      { s: [1, 1, 1.42], p: [x + side * 3, 0, 12] },
    );
    for (const [y, z] of [
      [42, 21],
      [33, 24],
      [25, 33],
    ])
      kit.add(limb([x + side * 3 - 11, y, z], [x + side * 3 + 11, y, z], 1.9, 1.9, 8), CREAM);
    return joint(hop, [x, 152, 0], kit.mesh([x, 152, 0]));
  });

  /* tail: orange, with a white tip whose edge is jagged */
  const spine = [
    [-20, 128, -44],
    [-84, 112, -78],
    [-150, 142, -96],
    [-184, 206, -98],
    [-190, 272, -92],
    [-172, 330, -82],
    [-146, 376, -74],
  ];
  const thick = [15, 30, 46, 52, 47, 30, 2];
  const jag = (u) => 0.6 + 0.045 * (Math.abs(((u * 7) % 1) - 0.5) * 2);
  const tailKit = new Kit();
  const brush = sweepSplit(spine, thick, jag);
  tailKit.add(brush.lower, FUR);
  tailKit.add(brush.upper, CREAM);
  for (const [p, r] of [
    [
      [-206, 160, -96],
      [0, 0, 112],
    ],
    [
      [-176, 128, -92],
      [0, 0, 150],
    ],
    [
      [-232, 226, -96],
      [0, 0, 84],
    ],
  ])
    tailKit.add(tuft(13, 26), FUR, { p, r });
  const tail = joint(hop, [-26, 128, -44], tailKit.mesh([-26, 128, -44]));

  /* torso */
  const torso = new Body([
    [122, 10, 8],
    [124, 48, 36],
    [140, 68, 50, 0, -2],
    [170, 71, 53, 0, -2],
    [205, 70, 53, 0, -1],
    [245, 68, 51],
    [280, 60, 45],
    [298, 46, 36],
    [306, 8, 6],
  ]);
  const body = new Kit();
  body.add(torso.skin(44, 36), FUR);
  const KHAKI = ['#CDB273', '#B89C5C'];
  body.add(torso.cloth({ y0: 124, y1: 180, a0: 0, a1: TAU, out: 3.5, rows: 14, seg: 52 }), KHAKI);
  for (const side of [-1, 1]) {
    const leg = new Body([
      [112, 27, 29],
      [116, 29.5, 31.5],
      [120, 29.5, 31.5],
      [150, 31, 33],
      [160, 20, 20],
    ]);
    body.add(leg.skin(28, 14), KHAKI, { p: [side * 33, 0, -1] });
    body.add(
      turned(
        [
          [25, 112],
          [30.5, 112],
          [31, 115],
          [31, 120],
          [30, 121],
        ],
        28,
      ),
      ['#B89C5C', '#9F844A'],
      { s: [1, 1, 1.07], p: [side * 33, 0, -1] },
    );
  }
  body.add(torso.cloth({ y0: 172, y1: 185, a0: 0, a1: TAU, out: 7, rows: 4, seg: 52 }), BELT);
  const front = torso.z(torso.at(178)) + torso.rz(torso.at(178)) + 8;
  body.add(slab(23, 19, 5, 4, 1.6), GOLD, { p: [0, 178, front] });
  body.add(slab(11, 8, 5.6, 2, 1), BELT, { p: [0, 178, front] });

  // The vest: closed at the back, open at the front, where the white chest shows.
  const VEST = ['#7FA05A', '#6E8F4C', 0.1];
  const EDGE = ['#5C7A3E', '#4A6530'];
  const open = (v) => 0.62 - 0.34 * Math.sin(Math.min(1, v * 1.35) * Math.PI * 0.62) + v * 0.2;
  body.add(
    torso.cloth({
      y0: 181,
      y1: 297,
      a0: (v) => open(v),
      a1: (v) => TAU - open(v),
      out: (v) => 6 + 2.5 * (1 - v),
      rows: 26,
      seg: 60,
    }),
    VEST,
  );
  for (const side of [-1, 1]) {
    const line = Array.from({ length: 9 }, (_, i) => {
      const v = i / 8;
      const p = torso.point(torso.at(181 + 116 * v), side * open(v), 7.4 + 2 * (1 - v));
      return [p.x, p.y, p.z];
    });
    body.add(sweep(line, 2.3, { rows: 24, seg: 8 }), EDGE);
    // Breast pockets with flap and button.
    const a = side * 0.86;
    const pocket = torso.point(torso.at(220), a, 9);
    const turn = (a * 180) / Math.PI;
    body.add(slab(31, 30, 7, 6, 2.4), ['#9BBB74', '#84A55E'], { p: [pocket.x, 219, pocket.z], r: [-2, turn, 0] });
    body.add(plate('M-18,-9 L18,-9 L18,2 L0,9 L-18,2 Z', 8, 1.4), EDGE, {
      p: [pocket.x + Math.sin(a) * 1.6, 229, pocket.z + Math.cos(a) * 1.6],
      r: [-2, turn, 0],
    });
    body.add(ball(2.9, 2.9, 2, 10), GOLD, { p: [pocket.x + Math.sin(a) * 6, 226, pocket.z + Math.cos(a) * 6] });
  }
  const pens = torso.point(torso.at(244), 0.8, 9);
  body.add(limb([pens.x - 6, 226, pens.z + 2], [pens.x - 6, 254, pens.z - 3], 3.4, 3.4, 10), ['#8C9BF2', '#5C6BD0']);
  body.add(limb([pens.x + 5, 226, pens.z - 3], [pens.x + 5, 250, pens.z - 8], 3, 3, 10), ['#FFD24A', '#E0A81F']);
  const badge = torso.point(torso.at(266), -0.72, 9.5);
  body.add(
    turned(
      [
        [0, 0],
        [10, 0],
        [10, 2.6],
        [8.6, 4],
        [0, 4],
      ],
      24,
    ),
    GOLD,
    { r: [90, 0, 0] },
  );
  body.parts
    .at(-1)
    .rotateY(-0.72)
    .translate(badge.x, badge.y, badge.z - 1);
  body.add(plate('M0,-7.5 l2.1,4.6 5,.6 -3.7,3.4 1,5 -4.4,-2.5 -4.4,2.5 1,-5 -3.7,-3.4 5,-.6 Z', 1.6, 0.4), [
    '#FFF8E6',
    '#F0DFB4',
  ]);
  body.parts
    .at(-1)
    .rotateY(-0.72)
    .translate(badge.x - 2.4, badge.y, badge.z + 3.6);

  // The strap runs over the shoulder, across the chest and across the back.
  const strapAt = (a, y) => {
    const p = torso.point(torso.at(y), a, 11);
    return [p.x, p.y, p.z];
  };
  const strap = [
    strapAt(-0.62, 296),
    strapAt(-0.42, 272),
    strapAt(-0.05, 243),
    strapAt(0.45, 214),
    strapAt(1.0, 190),
    strapAt(1.45, 178),
  ];
  const strapBack = [
    strapAt(-0.62, 296),
    strapAt(-1.6, 301),
    strapAt(-2.5, 280),
    strapAt(-3.14, 246),
    strapAt(-3.9, 212),
    strapAt(-4.6, 180),
  ];
  body.add(sweep(strap, 5.4, { rows: 30, seg: 10, flat: 0.5 }), BELT);
  body.add(sweep(strapBack, 5.4, { rows: 30, seg: 10, flat: 0.5 }), BELT);
  const trunk = joint(hop, [0, 130, 0], body.mesh([0, 130, 0]));

  // The white chest fur with its jagged lower edge is the drawn one.
  const chestPath = [...q('.rig-body').children].find((node) => (node.getAttribute('d') ?? '').startsWith('M-31,-296'));
  const chestRegion = [-40, -300, 40, -210];
  const chest = decal(
    torso.front([-40, 210, 40, 300], 1.6, 24, 24),
    await drawnTexture(drawing, [chestPath], chestRegion, 4),
    { shade: '#E2CBC4' },
  );
  chest.position.set(0, -130, 0);
  trunk.add(chest);

  /* the satchel on the hip */
  const bag = new Kit();
  bag.add(slab(70, 66, 32, 12, 7), ['#A0673A', '#83512B', 0.2], { p: [0, 0, 0] });
  bag.add(slab(73, 40, 35, 12, 7), BELT, { p: [0, 15, 0] });
  bag.add(slab(13, 17, 5, 3, 1.4), GOLD, { p: [0, -4, 17.5] });
  bag.add(slab(35, 46, 9, 4, 2), ['#D8527A', '#B63C63'], { p: [2, 26, -2], r: [0, 0, -8] });
  bag.add(slab(30, 43, 6.6, 2, 1), ['#FFF8EC', '#E9DEC9'], { p: [4.4, 26.6, -2], r: [0, 0, -8] });
  bag.add(limb([22, 20, 2], [27, 46, 2], 4, 4, 10), ['#FFD24A', '#E0A81F']);
  bag.add(ball(4.3, 4.3, 4.3, 12), ['#F28080', '#D9605F'], { p: [27.6, 50, 2] });
  for (let i = 0; i < 7; i += 1) {
    const t = i / 6;
    bag.add(
      limb(
        [-28 + t * 56 - 2.6, -1 - Math.sin(t * Math.PI) * 3, 17.8],
        [-28 + t * 56 + 2.6, -1 - Math.sin(t * Math.PI) * 3, 17.8],
        1,
        1,
        6,
      ),
      ['#E0B98C', '#C49A6A'],
    );
  }
  const satchel = joint(trunk, [88, 186, 6], bag.mesh([0, 32, 0]));
  satchel.rotation.set(0, 1.08, -0.08);

  /* arms */
  const hand = (kit, x, y, z) => {
    kit.add(ball(16.5, 17, 15.5, 20), SOCK, { p: [x, y, z] });
    kit.add(ball(6, 9, 6, 12), SOCK, { p: [x + (x < 0 ? 10 : -10), y - 4, z + 9], r: [30, 0, 0] });
  };
  const left = new Kit();
  left.add(
    sweep(
      [
        [-52, 278, 0],
        [-76, 260, 2],
        [-90, 228, 6],
        [-93, 192, 14],
      ],
      [15, 14.5, 13.5, 13],
      { rows: 24, seg: 18 },
    ),
    FUR,
  );
  left.add(tuft(7, 17), FUR, { p: [-100, 208, 8], r: [0, 0, 78] });
  left.add(tuft(6, 15), FUR, { p: [-99, 198, 9], r: [0, 0, 104] });
  hand(left, -93, 184, 16);
  const armL = joint(trunk, [-56, 276, 0], left.mesh([-56, 276, 0]));

  const right = new Kit();
  right.add(
    sweep(
      [
        [52, 278, 0],
        [78, 254, 10],
        [101, 226, 24],
        [111, 238, 42],
        [117, 262, 50],
      ],
      [15, 14.5, 13.5, 13, 12.5],
      { rows: 34, seg: 18 },
    ),
    FUR,
  );
  hand(right, 118, 270, 52);
  right.add(limb([119, 262, 54], [129, 298, 56], 5.2, 5.2, 12), BELT);
  right.add(limb([128, 294, 56], [130, 301, 56], 6.4, 6.4, 12), GOLD);
  right.add(ring(27, 4.4, 40, 12), GOLD, { p: [136, 325, 57], r: [0, 8, 0] });
  const armR = joint(trunk, [56, 276, 0], right.mesh([56, 276, 0]));
  const pane = new THREE.Mesh(
    paint(put(new THREE.CircleGeometry(25, 32), { p: [136 - 56, 325 - 276, 57], r: [0, 8, 0] }), [
      '#D6F3FF',
      '#B9DDF2',
      0,
      0.8,
    ]),
    toon({ transparent: true, side: THREE.DoubleSide }),
  );
  pane.material.opacity = 0.5;
  pane.renderOrder = 5;
  armR.add(pane);
  // Held before the face, the glass shows a big eye, as in the drawing.
  const eyeRegion = [110, -350, 162, -298];
  const lensEye = decal(
    put(new THREE.PlaneGeometry(52, 52), { p: [136 - 56, 324 - 276, 58.5], r: [0, 8, 0] }),
    await drawnTexture(
      drawing,
      [
        `<clipPath id="glass"><circle cx="136" cy="-324" r="25"/></clipPath><g clip-path="url(#glass)">${q('.lens-eye').outerHTML}</g>`,
      ],
      eyeRegion,
      5,
    ),
    { lift: 3, glow: 0 },
  );
  lensEye.material.opacity = 0;
  armR.add(lensEye);

  /* head: the drawn outline, blown up, with a short snout */
  const HEAD =
    'M0,-418 C44,-418 78,-400 88,-364 L114,-331 L86,-325 L96,-304 L63,-299 C45,-281 22,-270 0,-270 C-22,-270 -45,-281 -63,-299 L-96,-304 L-86,-325 L-114,-331 L-88,-364 C-78,-400 -44,-418 0,-418 Z';
  const middle = [0, 342, 0];
  const snout = (x, y) => {
    const k = 1 - (x / 45) ** 2 - ((y - 299) / 29) ** 2;
    return 45 * (k > 0 ? k ** 0.72 : 0);
  };
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle, 3),
    front: 78,
    back: 74,
    bump: snout,
    nu: 132,
    nv: 52,
    keen: 0.7,
    core: (a) => 1 / Math.hypot(Math.cos(a) / 94, Math.sin(a) / (Math.sin(a) > 0 ? 78 : 73)),
  };
  const maskLine = through(
    [0, 4, 10, 19, 30, 46, 66, 86, 100, 112],
    [312, 315.5, 322, 331, 339, 345, 346, 342, 337, 330],
  );
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.24), (x, y, z) => {
    const top = maskLine(Math.abs(x));
    // In front the drawing covers it, behind the white runs out in points.
    if (z > 0) return y < top - 7 ? CREAM : FUR;
    return z > -14 - 16 * Math.abs(((y / 17) % 1) - 0.5) * 2 && y < top + z * 0.5 ? CREAM : FUR;
  });
  for (const side of [-1, 1])
    for (const [y0, y1, z] of [
      [311, 305, 0],
      [303, 289, -4],
    ])
      head.add(
        sweep(
          [
            [side * 76, y0, 44],
            [side * 104, (y0 + y1) / 2, 34 + z],
            [side * 126, y1, 18 + z],
          ],
          [1.2, 1, 0.5],
          { rows: 10, seg: 6 },
        ),
        ['#8E6A55', '#7D5B48'],
      );
  const headJoint = joint(trunk, [0, 282, 0], head.mesh([0, 282, 0]));
  const noseKit = new Kit();
  noseKit.add(ball(13, 9.6, 9, 20), ['#3E2317', '#2A160C'], { p: [0, 311, 109] });
  noseKit.add(ball(4, 2.4, 2, 10), ['#A08F86', '#8A776C'], { p: [-4, 316, 115.4] });
  const nose = joint(headJoint, [0, 306, 100], noseKit.mesh([0, 306, 100]));

  // The white mask and all of the face are the drawn ones.
  const mask = [...q('.rig-head').children].filter((node) => (node.getAttribute('d') ?? '').startsWith('M-112,-330'));
  const region = [-120, -424, 120, -264];
  const face = await Face.of(drawing, region, { still: mask, scale: 4 });
  const facePlate = decal(lifted(pillow({ ...skull, region, out: 1 }), 0.24), face.texture, { lift: 2 });
  facePlate.position.set(0, -282, 0);
  headJoint.add(facePlate);

  /* ears */
  const ears = [];
  for (const side of [-1, 1]) {
    const s = side;
    const at = [s * 70, 416, -12];
    const shape = {
      centre: at,
      outline: outlineOf(`M${s * 98},-370 L${s * 86},-476 L${s * 28},-402 Z`, at, 4),
      front: 9,
      back: 24,
      nu: 48,
      nv: 16,
      core: () => 30,
      keen: 0.45,
    };
    const kit = new Kit();
    kit.add(pillow(shape), (x, y) => (y > 436 + (90.5 - Math.abs(x)) * 0.35 ? SOCK : FUR));
    const ear = joint(headJoint, [s * 62, 392, -12], kit.mesh([s * 62, 392, -12]));
    const earRegion = s < 0 ? [-108, -486, -18, -360] : [18, -486, 108, -360];
    const inside = await drawnTexture(
      drawing,
      [...q('.ear-l').children].map((node) => (s < 0 ? node : `<g transform="scale(-1 1)">${node.outerHTML}</g>`)),
      earRegion,
      3,
    );
    const front = decal(pillow({ ...shape, region: earRegion, out: 0.8 }), inside);
    front.position.set(-s * 62, -392, 12);
    ear.add(front);
    ears.push(ear);
  }

  /* the explorer's hat */
  const STRAW = ['#E6CF94', '#CDB273', 0.25];
  const hat = new Kit();
  const brim = (top) =>
    grid(
      (u, v) => {
        const a = u * TAU;
        const r = 40 + 60 * v;
        const lift = -4 * v - 4 * Math.cos(2 * a) * v * v;
        return new THREE.Vector3(
          Math.sin(a) * r,
          412 + lift + (top ? 3.6 : -3.6) * Math.sqrt(1 - v ** 6),
          Math.cos(a) * r * 0.95,
        );
      },
      64,
      12,
      { inside: top },
    );
  hat.add(brim(true), STRAW);
  hat.add(brim(false), ['#CDB273', '#AE9354']);
  const crown = new Body([
    [408, 54, 52],
    [428, 53, 51],
    [450, 47, 45],
    [464, 36, 34],
    [471, 20, 18, 0, 2],
    [472.5, 1, 1, 0, 2],
  ]);
  hat.add(crown.skin(44, 26), STRAW);
  hat.add(crown.cloth({ y0: 411, y1: 428, a0: 0, a1: TAU, out: 1.8, rows: 6, seg: 48 }), ['#8A5633', '#6B4226']);
  const hatJoint = joint(headJoint, [0, 410, 0], hat.mesh([0, 410, 0]));
  hatJoint.rotation.z = (7 * Math.PI) / 180;
  const plume = new Kit();
  plume.add(plate('M38,-420 C52,-452 78,-464 96,-460 C96,-438 74,-418 38,-420 Z', 5, 2), ['#D8527A', '#B63C63', 0.2], {
    p: [0, 0, 26],
  });
  plume.add(
    sweep(
      [
        [38, 420, 29],
        [58, 438, 30],
        [76, 450, 30],
        [95, 460, 29],
      ],
      [2.2, 1.8, 0.8],
      { rows: 12, seg: 8 },
    ),
    ['#B63C63', '#962D50'],
  );
  const feather = joint(hatJoint, [38, 420, 26], plume.mesh([38, 420, 26]));
  feather.rotation.y = -0.35;

  root.scale.setScalar(UNIT);
  return {
    id: 'flora',
    name: 'Flora',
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
    feather,
    hat: hatJoint,
    satchel,
    lensEye,
    height: 484 * UNIT,
    reach: 0.5,
    stride: 0.52,
    shadow: 0.42,
  };
}

/** A tapering tube in two parts whose seam is a jagged line around it. */
function sweepSplit(points, radii, seam) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  const frames = curve.computeFrenetFrames(80, false);
  const n = radii.length - 1;
  const radius = (t) => {
    const f = Math.min(n - 1e-4, t * n);
    const i = Math.floor(f);
    const k = f - i;
    const s = k * k * (3 - 2 * k);
    return radii[i] + (radii[i + 1] - radii[i]) * s;
  };
  const at = (t, u, out = 0) => {
    const f = Math.min(80 - 1e-4, Math.max(0, t) * 80);
    const i = Math.floor(f);
    const k = f - i;
    const a = u * TAU;
    const r = (radius(t) + out) * Math.min(1, Math.sqrt(Math.max(0, t) * 14) + 0.25);
    return curve
      .getPointAt(Math.min(1, Math.max(0, t)))
      .addScaledVector(frames.normals[i].clone().lerp(frames.normals[i + 1], k), Math.cos(a) * r)
      .addScaledVector(frames.binormals[i].clone().lerp(frames.binormals[i + 1], k), Math.sin(a) * r);
  };
  return {
    lower: grid((u, v) => at(seam(u) * v, u), 56, 40),
    upper: grid((u, v) => at(seam(u) + (1 - seam(u)) * v, u, 0.4), 56, 26),
  };
}
