/*
 * Zipp and Suri in 3D, who live in the big tree. Everything is measured in the units of the drawings: the origin lies
 * between the feet, x points to the viewer's right, y up, z towards the viewer. Tones, proportions and pivots are those of
 * the SVG files.
 */
import * as THREE from 'three';
import { drawnTexture, Face } from '../faces.js';
import {
  Body,
  ball,
  band,
  grid,
  Kit,
  lifted,
  limb,
  outlineOf,
  paint,
  pillow,
  plate,
  put,
  slab,
  sweep,
  toon,
  turned,
} from '../kit.js';
import { decal, joint, UNIT } from './figures.js';
import { tube } from './gigi.js';

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** How far the front of a head reaches towards the viewer at a place of the drawing. */
const frontOf = ({ centre: [cx, cy, cz], outline, front, bump }, x, y) => {
  const share = Math.min(1, Math.hypot(x - cx, y - cy) / outline(Math.atan2(y - cy, x - cx)));
  const depth = Math.sqrt(1 - share * share);
  return cz + depth * front + (bump ? bump(x, y) * Math.min(1, depth * 5) : 0);
};
/** A rounded swelling around a place of the drawing. */
const swell = (x0, y0, rx, ry, high) => (x, y) => {
  const k = 1 - ((x - x0) / rx) ** 2 - ((y - y0) / ry) ** 2;
  return high * (k > 0 ? k ** 0.85 : 0);
};
/** A cone that stands on its foot and may be flattened. */
const spike = (r, l, flat = 1, around = 10) => {
  const cone = new THREE.ConeGeometry(r, l, around, 1);
  cone.deleteAttribute('uv');
  cone.translate(0, l / 2, 0);
  cone.scale(1, 1, flat);
  return cone;
};
/** Where a place of the drawing lies on the front of a body, and which way it looks. */
const onBody = (body) => ({
  at: (x, y, out = 0) => {
    const v = body.at(y);
    const p = body.point(v, Math.asin(Math.max(-0.99, Math.min(0.99, x / (body.rx(v) + out)))), out);
    return [p.x, p.y, p.z];
  },
  turn: (x, y) => Math.asin(Math.max(-0.99, Math.min(0.99, x / body.rx(body.at(y))))) * DEG,
  round: (a, y, out = 0) => {
    const p = body.point(body.at(y), a, out);
    return [p.x, p.y, p.z];
  },
});
/** The face and what never changes in it, laid onto a head. */
async function faceOn(head, pivot, drawing, skull, region, still) {
  const face = await Face.of(drawing, region, { still, scale: 3.4 });
  const mask = decal(lifted(pillow({ ...skull, region, out: 1.2 }), 0.28), face.texture, { lift: 2 });
  mask.position.set(-pivot[0], -pivot[1], -(pivot[2] ?? 0));
  head.add(mask);
  return face;
}
const starts = (node, d) => (node.getAttribute('d') ?? '').startsWith(d);

/* ------------------------------------------------------------------ Zipp */

export async function zipp(drawing) {
  const FUR = ['#C4562B', '#A3431F', 0.15];
  const FUR_DARK = ['#A3431F', '#87371A', 0.1];
  const PALE = ['#F1A765', '#D88E4C', 0.1];
  const PAW = ['#E08552', '#C66C3A', 0.1];
  const WHITE = ['#FFFFFF', '#D6DDEA', 0.1];
  const GREEN = ['#3D9B46', '#2C7E37', 0.1];
  const GREEN_DARK = ['#2F8A3C', '#226A2C'];
  const NAVY = ['#2B3A7A', '#1F2B5E'];
  const GOLD = ['#FFD24A', '#E8AF2A', 0.3];
  const CORD = ['#E0527B', '#B63C63', 0.2];
  const STEEL = ['#D5DEE8', '#9AA7BA', 0.7];
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);
  // The drawing stands a little beside its spot, because the tail reaches so far to one side. The same drawing may be asked for twice.
  q('g[transform="translate(-40 0)"]')?.removeAttribute('transform');

  /* legs: socks with a green ring, and trainers */
  const legs = [-1, 1].map((s) => {
    const kit = new Kit();
    const x = s * 34;
    kit.add(limb([x, 76, -2], [x, 50, 0], 20, 15), FUR);
    const sock = [
      [13, 28],
      [15.6, 30],
      [16.2, 46],
      [16, 57],
      [14.8, 59.4],
      [12, 60],
    ];
    const cuff = [
      [15.9, 44],
      [17.2, 45],
      [17.2, 49.6],
      [15.9, 50.6],
    ];
    kit.add(turned(sock, 28), WHITE, { p: [x, 0, 0] }).add(turned(cuff, 28), GREEN, { p: [x, 0, 0] });
    const shoe = new Body(
      [
        [6, 24, 38, 0, 13],
        [15, 25, 39, 0, 13],
        [24, 23, 33, 0, 9],
        [32, 19.6, 24, 0, 3],
        [38, 18.4, 20, 0, 0],
        [41, 17.6, 18.6, 0, 0],
      ],
      { square: 2.35 },
    );
    const at = { p: [x + s * 2, 0, 0], r: [0, s * 8, 0] };
    const sole = [
      [0, 0],
      [25, 0],
      [26.6, 1.6],
      [26.6, 8],
      [25.4, 9.6],
    ];
    kit
      .add(shoe.skin(38, 18), GREEN, at)
      .add(shoe.cloth({ y0: 8, y1: 27, a0: -0.82, a1: 0.82, out: 1.3, seg: 18, rows: 8 }), WHITE, at)
      .add(put(turned(sole, 34), { s: [1, 1, 1.52], p: [0, 0, 13] }), WHITE, at);
    // A white wave runs along both sides, and yellow laces across.
    for (const side of [-1, 1]) {
      const wave = [1.15, 1.5, 1.9, 2.3].map((a, n) => shoe.point(shoe.at([15, 19, 24, 31][n]), side * a, 1.2));
      kit.add(sweep(wave, 2, { rows: 10, seg: 7 }), WHITE, at);
    }
    for (const [y, z] of [
      [38, 20],
      [32.6, 27],
      [27, 34],
    ])
      kit.add(limb([-10, y, z], [10, y, z], 2.1, 2.1, 7), GOLD, at);
    return joint(hop, [x, 70, 0], kit.mesh([x, 70, 0]));
  });

  /* the slim body in running shorts */
  const torso = new Body([
    [44, 10, 9],
    [47, 46, 42],
    [64, 65, 58, 0, 2],
    [100, 73, 64, 0, 4],
    [142, 71, 62, 0, 4],
    [180, 61, 53, 0, 2],
    [210, 46, 41],
    [230, 29, 27],
    [238, 7, 7],
  ]);
  const on = onBody(torso);
  const body = new Kit();
  body
    .add(torso.skin(42, 30), FUR)
    .add(limb([0, 216, 1], [0, 262, 3], 29, 27, 24), FUR)
    .add(torso.cloth({ y0: 46, y1: 106, a0: 0, a1: TAU, out: 3.4, rows: 14, seg: 52 }), NAVY)
    .add(torso.cloth({ y0: 101, y1: 114, a0: 0, a1: TAU, out: 6, rows: 4, seg: 52 }), GREEN);
  for (const s of [-1, 1]) {
    const leg = [
      [24, 41],
      [32, 40.6],
      [32.8, 42.4],
      [32, 47],
      [29, 60],
      [24, 78],
    ];
    body.add(turned(leg, 28), NAVY, { p: [s * 34, 0, -1] });
    const [a, b] = [1.42, 1.66].map((v) => s * v);
    body.add(
      torso.cloth({ y0: 52, y1: 101, a0: Math.min(a, b), a1: Math.max(a, b), out: 4.8, rows: 10, seg: 4 }),
      WHITE,
    );
    body.add(sweep([on.at(s * 3, 104, 8), on.at(s * 9, 96, 9), on.at(s * 5, 86, 8)], 1.6, { rows: 8, seg: 6 }), WHITE);
  }
  // The cord of the whistle goes around the neck.
  const cord = [
    [0, 172, 4],
    [0.3, 186, 4],
    [0.62, 204, 4],
    [1.05, 221, 4],
    [1.75, 229, 5],
    [2.6, 228, 6],
  ];
  const loop = [
    ...cord.map(([a, y, out]) => on.round(a, y, out)),
    on.round(Math.PI, 227, 6),
    ...cord
      .slice(1)
      .toReversed()
      .map(([a, y, out]) => on.round(-a, y, out)),
  ];
  body.add(sweep(loop, 2.4, { closed: true, rows: 60, seg: 7 }), CORD);
  const trunk = joint(hop, [0, 60, 0], body.mesh([0, 60, 0]));
  const region = [-50, -214, 50, -100];
  const belly = decal(
    torso.front([-50, 114, 50, 214], 1.4, 30, 24),
    await drawnTexture(
      drawing,
      [...q('.rig-body').children].filter((node) => starts(node, 'M0,-210')),
      [region[0], region[1], region[2], -114],
      4,
    ),
    { shade: '#EBCFB4' },
  );
  belly.position.set(0, -60, 0);
  trunk.add(belly);

  // It hangs from there on a joint of its own and swings.
  const chest = on.at(0, 170, 6);
  const pea = new Kit();
  const disc = (r, thick) =>
    turned(
      [
        [0, -thick / 2],
        [r - 1.4, -thick / 2],
        [r, -thick / 2 + 1.4],
        [r, thick / 2 - 1.4],
        [r - 1.4, thick / 2],
        [0, thick / 2],
      ],
      22,
    );
  pea
    .add(disc(11.6, 12), STEEL, { p: [7, chest[1] - 11, chest[2] + 4], r: [90, 0, 0] })
    .add(slab(27, 13, 12, 3, 2), STEEL, { p: [-7, chest[1] - 4, chest[2] + 4] })
    .add(slab(7, 11, 12.6, 2.4, 1.6), ['#8E9AB3', '#6F7C97', 0.4], { p: [-19, chest[1] - 4, chest[2] + 4] })
    .add(disc(4.6, 1.4), ['#5B6781', '#434D63'], { p: [7, chest[1] - 11, chest[2] + 10.4], r: [90, 0, 0] });
  const whistle = joint(trunk, chest, pea.mesh(chest));

  /* the arms of a runner, with a band around each wrist */
  const arm = (s) => {
    const kit = new Kit();
    const line = [
      [s * 53, 206, 2],
      [s * 74, 190, 3],
      [s * 85, 164, 8],
      [s * 83, 141, 24],
    ];
    kit
      .add(sweep(line, [11, 10.6, 10, 9.6], { rows: 20, seg: 16 }), s < 0 ? FUR : FUR_DARK)
      .add(sweep(line, 11.6, { from: 0.74, to: 0.92, rows: 6, seg: 18 }), WHITE)
      .add(sweep(line, 12.3, { from: 0.8, to: 0.86, rows: 3, seg: 18 }), GREEN)
      .add(ball(12.6, 13, 12.2, 18), PAW, { p: [s * 82, 133, 30] })
      .add(ball(4.4, 7.4, 4.6, 10), PAW, { p: [s * 71, 134, 36], r: [20, 0, s * 26] });
    for (const dx of [-7, 0, 7]) kit.add(ball(4.6, 7, 4.8, 9), PAW, { p: [s * 82 + dx, 124, 33 - Math.abs(dx) * 0.2] });
    return joint(trunk, [s * 55, 205, 2], kit.mesh([s * 55, 205, 2]));
  };
  const [armL, armR] = [arm(-1), arm(1)];

  /* the enormous tail: it rises behind him, bends over at the top, and has a pale stripe on either side */
  const spine = [
    [6, 76, -44],
    [30, 62, -84],
    [80, 78, -118],
    [120, 136, -132],
    [134, 210, -130],
    [126, 284, -122],
    [102, 342, -116],
    [68, 372, -118],
    [44, 362, -126],
  ];
  const brush = tube(spine, [12, 25, 38, 46, 49, 47, 40, 27, 7], V(0, 0, 1));
  /** Flatter from the front to the back than it is wide. */
  const flat = (a, t, out = 0) => {
    const p = brush(a, t, out);
    const m = brush(a, t, -1e3)
      .add(brush(a + Math.PI, t, -1e3))
      .multiplyScalar(0.5);
    p.z = m.z + (p.z - m.z) * 0.74;
    return p;
  };
  const tailKit = new Kit();
  tailKit.add(
    grid(
      (u, v) => {
        // The ends close.
        const t = Math.min(1, Math.max(0, v));
        const shut = Math.sqrt(Math.min(1, t * 16)) * Math.sqrt(Math.min(1, (1 - t) * 16));
        const p = flat(u * TAU, t);
        const m = flat(0, t, -1e3)
          .add(flat(Math.PI, t, -1e3))
          .multiplyScalar(0.5);
        return m.lerp(p, shut);
      },
      34,
      44,
    ),
    FUR,
  );
  for (const [side, tone] of [
    [0, PALE],
    [Math.PI, PALE],
  ])
    tailKit.add(
      grid(
        (u, v) => {
          const t = 0.2 + 0.66 * v;
          const wide = 0.62 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) ** 0.8;
          const edge = Math.min(1, 6 * Math.min(u, 1 - u, v, 1 - v));
          return flat(side + (2 * u - 1) * wide, t, -1.5 + 3.4 * edge);
        },
        14,
        30,
      ),
      tone,
    );
  // Tufts stand out along both edges.
  for (const [n, t] of [0.26, 0.35, 0.44, 0.53, 0.62, 0.71, 0.79].entries())
    for (const a of [Math.PI / 2, -Math.PI / 2]) {
      const foot = flat(a, t, -13);
      const tip = flat(a, Math.min(0.99, t + 0.085), 9);
      const way = tip.clone().sub(foot);
      const long = way.length();
      const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.normalize());
      const e = new THREE.Euler().setFromQuaternion(turn);
      tailKit.add(spike(13, long, 0.7), n % 2 ? FUR_DARK : FUR, {
        p: [foot.x, foot.y, foot.z],
        r: [e.x * DEG, e.y * DEG, e.z * DEG],
      });
    }
  const tail = joint(trunk, [6, 78, -40], tailKit.mesh([6, 78, -40]));

  /* the head */
  const HEAD =
    'M0,-400 C50,-400 84,-366 88,-320 C92,-276 56,-244 0,-244 C-56,-244 -92,-276 -88,-320 C-84,-366 -50,-400 0,-400 Z';
  const middle = [0, 322, 2];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 80,
    back: 74,
    nu: 68,
    nv: 40,
    bump: swell(0, 283, 50, 33, 24),
  };
  const pivot = [0, 246, 0];
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.28), FUR);
  // The headband lies on the head like a ring that is higher in front than behind.
  const [rx, ry] = [88, 78];
  const around = (a, out = 0) => {
    const h = 34 + 13 * Math.cos(a);
    const k = Math.sqrt(1 - (h / ry) ** 2);
    const deep = Math.cos(a) > 0 ? 80 : 74;
    const p = V(Math.sin(a) * rx * k, 322 + h, 2 + Math.cos(a) * deep * k);
    const up = V((p.x / rx) * (1 / rx), h / ry ** 2, (p.z - 2) / deep ** 2).normalize();
    return { p: p.addScaledVector(up, out), up };
  };
  const bent = (out) => Array.from({ length: 24 }, (_, i) => around((i / 24) * TAU, out).p);
  const across = (_, v, along) =>
    around(v * TAU)
      .up.clone()
      .cross(along);
  head
    .add(band(bent(1.6), 11.5, 2.6, across, { closed: true, rows: 60, seg: 10 }), GREEN)
    .add(band(bent(2.6), 2.8, 2.6, across, { closed: true, rows: 60, seg: 8 }), WHITE);
  const headJoint = joint(trunk, pivot, head.mesh(pivot));
  const face = await faceOn(
    headJoint,
    pivot,
    drawing,
    skull,
    [-94, -404, 94, -240],
    [...q('.rig-head').children].filter((node) => starts(node, 'M0,-328') || node.matches('g[fill="#C9A98A"]')),
  );
  const snout = new Kit();
  const tip = frontOf(skull, 0, 295);
  snout
    .add(ball(10.4, 8, 8, 18), ['#5B2A14', '#401C0C', 0.1], { p: [0, 296, tip] })
    .add(ball(3.4, 1.9, 1.8, 9), ['#A98370', '#8F6B5A'], { p: [-3, 300, tip + 6.6] });
  const nose = joint(headJoint, [0, 294, tip], snout.mesh([0, 294, tip]));

  const knot = around(1.95, 3).p;
  const ends = [0, 1].map((n) => {
    const kit = new Kit();
    if (!n) kit.add(ball(8.4, 9.4, 8, 16), GREEN_DARK, { p: [knot.x, knot.y, knot.z] });
    const way = n
      ? [
          [0, -2, 0],
          [18, -5, -10],
          [36, -16, -16],
          [48, -30, -22],
        ]
      : [
          [0, 2, 0],
          [17, 9, -14],
          [36, 9, -24],
          [54, 2, -36],
        ];
    kit.add(
      band(
        way.map(([x, y, z]) => V(knot.x + x, knot.y + y, knot.z + z)),
        (t) => 4 + 5.4 * t,
        1.7,
        () => V(0.1, 1, 0.1),
        { rows: 18, seg: 8 },
      ),
      n ? GREEN : GREEN_DARK,
    );
    return joint(headJoint, [knot.x, knot.y, knot.z], kit.mesh([knot.x, knot.y, knot.z]));
  });

  /* pointed ears with a tuft on top */
  const EAR = (s) =>
    `M${s * 72},-372 C${s * 88},-412 ${s * 78},-444 ${s * 60},-460 C${s * 46},-436 ${s * 34},-410 ${s * 28},-390 Z`;
  const inner = [...q('.ear-l').children].filter((node) => starts(node, 'M-64'));
  const ears = await Promise.all(
    [-1, 1].map(async (s) => {
      const at = [s * 56, 408, -8];
      const shape = {
        centre: at,
        outline: outlineOf(EAR(s), at, 1.5),
        front: 9,
        back: 15,
        nu: 40,
        nv: 16,
        core: () => 19,
        keen: 0.45,
      };
      const kit = new Kit();
      kit.add(pillow(shape), s < 0 ? FUR : FUR_DARK);
      for (const [lean, long] of [
        [-24, 21],
        [2, 27],
        [24, 20],
      ])
        kit.add(spike(5.6, long, 0.7), ['#8E3A1C', '#702B12'], { p: [s * 60, 451, -8], r: [-8, 0, lean] });
      const ear = joint(headJoint, [s * 50, 386, -8], kit.mesh([s * 50, 386, -8]));
      const part = s < 0 ? [-92, -462, -26, -366] : [26, -462, 92, -366];
      const inside = await drawnTexture(
        drawing,
        inner.map((node) => (s < 0 ? node : `<g transform="scale(-1 1)">${node.outerHTML}</g>`)),
        part,
        3,
      );
      const front = decal(pillow({ ...shape, region: part, out: 0.8 }), inside);
      front.position.set(-s * 50, -386, 8);
      ear.add(front);
      return ear;
    }),
  );

  root.scale.setScalar(UNIT);
  return {
    id: 'zipp',
    name: 'Zipp',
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
    height: 462 * UNIT,
    reach: 0.5,
    stride: 0.3,
    shadow: 0.4,
    /** Standing still is not for him: every now and then he runs on the spot. */
    live({ t, s, step, wind, mood, idle }) {
      const round = t % 7.4;
      const eager = idle ? Math.min(1, Math.max(0, Math.min(round - 4.2, 7.1 - round) * 5)) : 0;
      const beat = Math.sin(t * 15);
      if (eager) {
        legs[0].rotation.x += 0.5 * beat * eager;
        legs[1].rotation.x -= 0.5 * beat * eager;
        armL.rotation.x -= 0.5 * beat * eager;
        armR.rotation.x += 0.5 * beat * eager;
        hop.position.y += Math.abs(Math.cos(t * 15)) * 8 * eager;
      }
      const run = Math.max(s, eager);
      whistle.rotation.set(0.1 * run - 0.16 * run * Math.abs(beat), 0, 0.06 * Math.sin(t * 2.1) + 0.22 * beat * run);
      const flick = Math.max(0, Math.sin(t * (mood === 'happy' ? 3.2 : 0.55))) ** 16;
      tail.rotation.set(
        0.05 * Math.sin(t * 1.2) - 0.1 * flick - 0.1 * run,
        0.08 * Math.sin(t * 0.9) + 0.1 * step * s,
        0.04 * Math.sin(t * 1.5) + 0.06 * beat * run,
      );
      const air = 0.4 + 0.5 * wind + 1.4 * run;
      ends.forEach((end, n) => {
        end.rotation.set(
          0.1 * Math.sin(t * 5.3 + n) * air,
          -0.12 * n + 0.13 * Math.sin(t * (4.1 + 3 * run) + n * 2) * air,
          0.14 * Math.sin(t * (6.2 + 4 * run) + n * 1.4) * air + 0.12 * run,
        );
      });
      ears[0].rotation.z = 0.2 * Math.max(0, Math.sin(t * 0.8)) ** 40;
      ears[1].rotation.z = -0.2 * Math.max(0, Math.sin(t * 0.67 + 2)) ** 40;
    },
  };
}

/* ------------------------------------------------------------------ Suri */

export async function suri(drawing) {
  const FUR = ['#D9A968', '#BC8B4A', 0.15];
  const FUR_DARK = ['#5B4030', '#422C20'];
  const EAR = ['#8A6A44', '#6E5233'];
  const PAW = ['#E8C89A', '#CDA873', 0.1];
  const COAT = ['#66718A', '#4A5364', 0.1];
  const COAT_LIGHT = ['#7A87A3', '#59637A', 0.1];
  const COAT_DARK = ['#48515F', '#353C48'];
  const BELT = ['#3E4656', '#2C323E', 0.1];
  const HORN = ['#D9C39A', '#B79F74', 0.4];
  const GOLD = ['#E8C86A', '#C4A244', 0.7];
  const TWEED = ['#8A755F', '#665443', 0.05];
  const TWEED_DARK = ['#6B5947', '#4F4033'];
  const LINE = ['#B5A287', '#8D7C65'];
  const TORCH = ['#F0705A', '#C9422D', 0.5];
  const STEEL = ['#D5DEE8', '#8E9AB3', 0.7];
  const PAGE = ['#FFF8EC', '#DDD0BA'];
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  const legs = [-1, 1].map((s) => {
    const kit = new Kit();
    kit
      .add(limb([s * 22, 72, 0], [s * 24, 18, 0], 11.5, 9.6, 14), FUR)
      .add(ball(17, 9.4, 27), FUR, { p: [s * 26, 9, 11], r: [0, s * 9, 0] });
    for (const dx of [-7, 0, 7])
      kit.add(
        sweep(
          [
            [s * 28 + dx, 8, 37 - Math.abs(dx) * 0.4],
            [s * 28 + dx, 14, 32],
            [s * 28 + dx, 17, 24],
          ],
          1.3,
          { rows: 5, seg: 6 },
        ),
        EAR,
      );
    return joint(hop, [s * 22, 66, 0], kit.mesh([s * 22, 66, 0]));
  });

  /* the coat is all there is to be seen of the body */
  const torso = new Body([
    [56, 20, 18],
    [56.6, 68, 58],
    [59, 73, 63],
    [68, 72, 62],
    [120, 66, 55, 0, 1],
    [136, 63, 52, 0, 1],
    [150, 63, 52, 0, 1],
    [200, 60, 48],
    [236, 53, 42],
    [256, 43, 35],
    [268, 27, 24],
    [273, 6, 6],
  ]);
  const on = onBody(torso);
  const body = new Kit();
  body
    .add(torso.skin(46, 34), COAT)
    .add(torso.cloth({ y0: 57.5, y1: 66, a0: 0, a1: TAU, out: 1, rows: 3, seg: 52 }), COAT_DARK)
    .add(torso.cloth({ y0: 126, y1: 143, a0: 0, a1: TAU, out: 3.2, rows: 4, seg: 52 }), BELT);
  // One half closes over the other. On the back a flap keeps out the rain, and the skirt has a slit to run with.
  const seam = (points, r = 1.7) => body.add(sweep(points, r, { rows: points.length * 5, seg: 6 }), COAT_DARK);
  seam([on.at(9, 262, 1), on.at(-1, 236, 1), on.at(-9, 200, 1), on.at(-12, 150, 1)]);
  seam([on.at(-12, 124, 1), on.at(-12, 90, 1), on.at(-12, 60, 1)]);
  seam([on.round(Math.PI, 124, 0.6), on.round(Math.PI, 90, 0.6), on.round(Math.PI, 60, 0.6)]);
  const cape = { a0: 1.95, a1: TAU - 1.95, rows: 10, seg: 26 };
  body.add(torso.cloth({ ...cape, y0: 204, y1: 262, out: (v) => 3.6 - 2.4 * v }), COAT_LIGHT);
  for (const [x, y] of [
    [-31, 212],
    [7, 212],
    [-33, 174],
    [7, 174],
  ]) {
    const [bx, by, bz] = on.at(x, y, 1.6);
    body
      .add(ball(5.4, 5.4, 2.8, 12), HORN, { p: [bx, by, bz], r: [0, on.turn(x, y), 0] })
      .add(ball(1.7, 1.7, 1.4, 7), EAR, { p: on.at(x, y, 4) });
  }
  for (const s of [-1, 1]) body.add(slab(25, 9.6, 6, 4, 1.8), COAT_LIGHT, { p: [s * 42, 257, 3], r: [0, 0, -s * 24] });
  const buckle = { p: on.at(-9, 134.5, 5.6), r: [0, on.turn(-9, 134), 0] };
  body
    .add(slab(25, 22, 4.4, 4, 1.6), GOLD, buckle)
    .add(slab(15, 12, 5, 2, 1), BELT, buckle)
    .add(limb([-10, 0, 3.4], [2, 0, 3.4], 1.7, 1.7, 6), GOLD, buckle)
    .add(
      band(
        [on.at(8, 135, 6), on.at(24, 128, 7), on.at(32, 112, 7), on.at(33, 98, 6)],
        5,
        1.5,
        (p) => V(0.6, 0.8, p.z / 200),
        {
          rows: 16,
          seg: 8,
        },
      ),
      BELT,
    );
  // A notebook and a pencil look out of one pocket.
  const pocket = (x, y) => ({ p: on.at(x, y, 2), r: [2, on.turn(x, y), 0] });
  const FLAP = 'M-19,-7 L19,-7 L19,3 Q0,12 -19,3 Z';
  for (const [x, y] of [
    [-43, 82],
    [43, 82],
  ]) {
    const at = pocket(x, y);
    const [fx, fy, fz] = on.at(x, y + 13, 5);
    body
      .add(slab(37, 33, 7, 6, 2.4), COAT_LIGHT, at)
      .add(plate(FLAP, 5, 1.4), COAT_DARK, { p: [fx, fy, fz], r: at.r })
      .add(ball(3.2, 3.2, 2.2, 10), HORN, { p: on.at(x, y + 7, 9) });
  }
  const book = pocket(-46, 106);
  body
    .add(slab(23, 30, 5, 2, 1.2), PAGE, { ...book, r: [2, book.r[1], 6] })
    .add(slab(24, 5, 5.6, 1.6, 1), TORCH, { p: on.at(-47, 118, 2), r: [2, book.r[1], 6] });
  const pen = on.at(-29, 98, 3);
  body
    .add(limb([pen[0], pen[1], pen[2]], [pen[0] - 2, pen[1] + 22, pen[2] - 1], 3, 3, 8), GOLD)
    .add(spike(3, 8, 1, 8), PAGE, { p: [pen[0] - 2.2, pen[1] + 23, pen[2] - 1], r: [0, 0, 5] });
  const trunk = joint(hop, [0, 64, 0], body.mesh([0, 64, 0]));

  /* the thin tail, propped on the floor like a third leg */
  const tailKit = new Kit();
  const prop = [
    [0, 78, -42],
    [-10, 58, -72],
    [-24, 32, -104],
    [-34, 9, -134],
  ];
  tailKit
    .add(sweep(prop, [7.6, 7, 6.2, 5.4], { rows: 22, seg: 12, to: 0.78 }), FUR)
    .add(sweep(prop, [7.6, 7, 6.2, 5.6], { rows: 8, seg: 12, from: 0.76 }), FUR_DARK);
  const tail = joint(trunk, [0, 78, -42], tailKit.mesh([0, 78, -42]));

  /* one arm waves, the other never goes out without the torch */
  const sleeve = (s, line) => {
    const kit = new Kit();
    const [, , c, d] = line;
    kit
      .add(sweep(line, [12.4, 12, 11.4, 12], { rows: 20, seg: 16 }), COAT)
      .add(sweep(line, 13, { from: 0.8, to: 0.87, rows: 3, seg: 18 }), COAT_LIGHT)
      .add(ball(11, 11.6, 11, 16), PAW, { p: [d[0] + (d[0] - c[0]) * 0.3, d[1] - 9, d[2] + 5] });
    return kit;
  };
  const left = sleeve(-1, [
    [-46, 250, 1],
    [-65, 232, 3],
    [-76, 206, 8],
    [-78, 184, 18],
  ]);
  const armL = joint(trunk, [-46, 248, 1], left.mesh([-46, 248, 1]));
  const right = sleeve(1, [
    [46, 250, 1],
    [66, 232, 4],
    [78, 208, 14],
    [80, 190, 32],
  ]);
  const hand = [80.6, 181, 40];
  // The torch lies across the palm and looks to the front and down.
  const TILT = 104;
  const torch = { p: hand, r: [TILT, 0, 0] };
  const part = (profile, tone, seg = 20) => right.add(turned(profile, seg), tone, torch);
  part(
    [
      [0, -26],
      [7, -26],
      [8.4, -24],
      [8.4, 24],
    ],
    TORCH,
  );
  part(
    [
      [8.4, -9],
      [9.2, -8],
      [9.2, -3],
      [8.4, -2],
    ],
    ['#B63C28', '#8E2C1C', 0.3],
  );
  part(
    [
      [8.4, 22],
      [15, 40],
      [17, 41],
      [17, 48],
      [14.6, 48.6],
    ],
    STEEL,
  );
  right.add(
    turned(
      [
        [14.8, 47.4],
        [0, 47.4],
      ],
      20,
    ),
    ['#FFF3B0', '#F2DC84', 0.6, 0.5],
    torch,
  );
  const armR = joint(trunk, [46, 248, 1], right.mesh([46, 248, 1]));
  // What it lights shows only while she searches.
  const light = turned(
    [
      [46, 210],
      [14, 50],
    ],
    28,
  );
  put(light, { r: [TILT, 0, 0], p: [hand[0] - 46, hand[1] - 248, hand[2] - 1] });
  const beam = new THREE.Mesh(
    paint(light, ['#FFE98A', '#FFE98A', 0, 1]),
    toon({ transparent: true, side: THREE.DoubleSide }),
  );
  beam.material.opacity = 0;
  beam.material.depthWrite = false;
  beam.renderOrder = 6;
  beam.visible = false;
  armR.add(beam);

  /* the head */
  const HEAD =
    'M0,-426 C44,-426 78,-398 80,-354 C82,-318 58,-284 28,-272 Q0,-262 -28,-272 C-58,-284 -82,-318 -80,-354 C-78,-398 -44,-426 0,-426 Z';
  const middle = [0, 348, 4];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 72,
    back: 70,
    nu: 66,
    nv: 40,
    bump: swell(0, 306, 40, 32, 27),
  };
  const pivot = [0, 274, 2];
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.28), FUR);
  for (const s of [-1, 1])
    for (const [y, l, turn] of [
      [335, 16, 84],
      [324, 19, 104],
    ])
      head.add(spike(7, l, 0.6), FUR, { p: [s * 73, y, 10], r: [0, 0, -s * turn] });
  const headJoint = joint(trunk, pivot, head.mesh(pivot));
  const face = await faceOn(
    headJoint,
    pivot,
    drawing,
    skull,
    [-86, -430, 86, -258],
    [...q('.rig-head').children].filter(
      (node) =>
        starts(node, 'M0,-376') ||
        starts(node, 'M0,-308') ||
        node.matches('ellipse[fill="#5B4030"], g[stroke="#C7B39B"]'),
    ),
  );
  const snout = new Kit();
  const tip = frontOf(skull, 0, 317);
  snout
    .add(ball(10.4, 7.6, 8, 18), ['#3A2A20', '#251A13', 0.1], { p: [0, 318, tip] })
    .add(ball(3.2, 1.7, 1.7, 9), ['#94887F', '#7C7068'], { p: [-3, 321.6, tip + 6.8] });
  const nose = joint(headJoint, [0, 316, tip], snout.mesh([0, 316, tip]));
  const ears = [-1, 1].map((s) => {
    const kit = new Kit();
    kit
      .add(ball(17.4, 17.4, 9, 20), FUR_DARK, { p: [s * 77, 368, -6], r: [0, s * 16, 0] })
      .add(ball(9.4, 9.4, 4.4, 14), EAR, { p: [s * 77, 367, 1], r: [0, s * 16, 0] });
    return joint(headJoint, [s * 68, 360, -6], kit.mesh([s * 68, 360, -6]));
  });

  /* the collar stands up on both sides of the chin */
  const collar = (out, inside) =>
    grid(
      (u, v) => {
        const open = 0.3 + 0.78 * v ** 0.8;
        const a = open + (TAU - 2 * open) * u;
        const behind = 0.5 - 0.5 * Math.cos(a);
        const r = 40 + 31 * v ** 0.75 + out;
        return V(Math.sin(a) * r, 250 + (60 - 13 * behind) * v, 2 + Math.cos(a) * r * 0.92);
      },
      44,
      8,
      { inside },
    );
  const neck = new Kit();
  neck.add(collar(0, false), COAT_LIGHT).add(collar(-3.4, true), COAT_DARK);
  const rim = Array.from({ length: 27 }, (_, n) => {
    const u = n / 26;
    const open = 1.08;
    const a = open + (TAU - 2 * open) * u;
    const r = 69.4;
    return [Math.sin(a) * r, 310 - 13 * (0.5 - 0.5 * Math.cos(a)), 2 + Math.cos(a) * r * 0.92];
  });
  neck.add(sweep(rim, 2.1, { rows: 48, seg: 7 }), COAT_LIGHT);
  for (const s of [-1, 1]) {
    const edge = Array.from({ length: 7 }, (_, n) => {
      const v = n / 6;
      const a = s * (0.3 + 0.78 * v ** 0.8);
      const r = 38.4 + 31 * v ** 0.75;
      return [Math.sin(a) * r, 250 + (60 - 13 * (0.5 - 0.5 * Math.cos(a))) * v, 2 + Math.cos(a) * r * 0.92];
    });
    neck.add(sweep(edge, 2.1, { rows: 16, seg: 7 }), COAT_LIGHT);
  }
  trunk.add(neck.mesh([0, 64, 0]));

  /* the flat cap of checked cloth, a little askew */
  const cap = new Kit();
  const crown = new Body([
    [402, 62, 60, 0, 2],
    [406, 74, 73, 0, 1],
    [418, 80, 80, 0, -2],
    [434, 77, 78, 0, -5],
    [450, 62, 65, 0, -7],
    [461, 38, 42, 0, -6],
    [467, 14, 16, 0, -4],
    [467.6, 2, 2, 0, -4],
  ]);
  const sewn = onBody(crown);
  cap.add(crown.skin(44, 22), TWEED);
  for (let n = 0; n < 12; n += 1) {
    const a = ((n + 0.5) / 12) * TAU;
    cap.add(
      sweep(
        [408, 420, 434, 449, 460].map((y) => sewn.round(a, y, 0.3)),
        1.3,
        { rows: 12, seg: 5, caps: false },
      ),
      LINE,
    );
  }
  for (const y of [415, 431, 447])
    cap.add(
      sweep(
        Array.from({ length: 20 }, (_, n) => sewn.round((n / 20) * TAU, y, 0.3)),
        1.3,
        { closed: true, rows: 44, seg: 5, caps: false },
      ),
      LINE,
    );
  cap.add(ball(6, 4, 6, 12), TWEED_DARK, { p: [0, 468, -4] });
  const peak = (top) =>
    grid(
      (u, v) => {
        const a = -1.12 + 2.24 * u;
        const far = Math.max(0, Math.cos((a / 1.12) * (Math.PI / 2))) ** 0.62;
        const r = 66 + 33 * v * far;
        const thick = 2.7 * Math.sqrt(1 - Math.min(1, v) ** 8) * Math.min(1, far * 3);
        return V(Math.sin(a) * r, 409 - 10 * v * far - 5 * a * a + (top ? thick : -thick), 4 + Math.cos(a) * r);
      },
      30,
      8,
      { inside: top },
    );
  cap.add(peak(true), TWEED_DARK).add(peak(false), ['#5E4E3E', '#43372B']);
  const hat = joint(headJoint, [0, 408, 0], cap.mesh([0, 408, 0]));
  hat.rotation.set(-0.03, 0, 0.1);

  root.scale.setScalar(UNIT);
  let shine = 0;
  return {
    id: 'suri',
    name: 'Suri',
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
    hat,
    height: 474 * UNIT,
    reach: 0.45,
    stride: 0.26,
    shadow: 0.36,
    /** 1 while she searches: the torch is on. */
    search: 0,
    live({ t, dt, s, idle }) {
      shine += (this.search - shine) * Math.min(1, dt * 8);
      beam.visible = shine > 0.02;
      beam.material.opacity = 0.34 * shine;
      // The tail leaves the ground as soon as she walks.
      tail.rotation.set(0.34 * s, 0.1 * Math.sin(t * 1.1) * (1 - s) + 0.14 * Math.sin(t * 6) * s, 0);
      // She stretches a little now and then, to see farther.
      const tall = idle ? Math.max(0, Math.sin(t * 0.52)) ** 12 : 0;
      trunk.scale.y *= 1 + 0.045 * tall;
      headJoint.rotation.y += 0.5 * Math.sin(t * 1.6) * tall;
      ears[0].rotation.z = 0.24 * Math.max(0, Math.sin(t * 0.9)) ** 30;
      ears[1].rotation.z = -0.24 * Math.max(0, Math.sin(t * 0.73 + 2)) ** 30;
      const sniff = Math.max(0, Math.sin(t * 0.8)) ** 10 * Math.abs(Math.sin(t * 13));
      nose.scale.set(1 + sniff * 0.08, 1 - sniff * 0.07, 1);
    },
  };
}
