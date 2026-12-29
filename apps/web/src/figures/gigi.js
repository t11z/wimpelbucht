/*
 * Gigi, the gardener, in 3D: a giraffe who sits down so that others can reach her. Measured in the units of
 * the drawing: the origin lies under her seat, x points to the viewer's right, y up, z towards the viewer.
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
  pillow,
  ring,
  slab,
  sweep,
  through,
  turned,
} from '../kit.js';
import { decal, joint, UNIT } from './figures.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HIDE = ['#F6C95A', '#DDA93C', 0.2];
const HIDE_DARK = ['#E8B546', '#CB9430', 0.15];
const PATCH = ['#C8843A', '#A56A2B', 0.1];
const HOOF = ['#6B4226', '#4F2F1A', 0.2];
const SOLE = ['#8A5A36', '#6F4527'];
const APRON = ['#6FAE5C', '#538F49', 0.1];
const APRON_DARK = ['#4F8C45', '#3B7035'];
const CAN = ['#5BB8E8', '#3A98CC', 0.6];
const CAN_DARK = ['#3A98CC', '#2B7DAF', 0.5];
const STRAW = ['#E6CF94', '#C9AC6C', 0.1];
const STRAW_DARK = ['#D2B878', '#B3965A'];
const RIBBON = ['#E0527B', '#BC3A60', 0.3];
const WATER = ['#A9E2FA', '#6FC3EA', 0.7];

/** The surface of a tube: a angle, 0 on the side that ref points to and rising to its right, t along the tube, out above it. */
export function tube(points, radii, ref) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => V(...p)),
    false,
    'centripetal',
  );
  const radius = through(
    radii.map((_, i) => i / (radii.length - 1)),
    radii,
  );
  return (a, t, out = 0) => {
    const s = Math.min(1, Math.max(0, t));
    const along = curve.getTangentAt(s);
    const front = ref.clone().addScaledVector(along, -ref.dot(along)).normalize();
    const right = along.clone().cross(front);
    const r = radius(s) + out;
    return curve
      .getPointAt(s)
      .addScaledVector(front, Math.cos(a) * r)
      .addScaledVector(right, Math.sin(a) * r);
  };
}
/** One patch of the coat: an uneven rounded shape that lies on a surface(a, t, out). */
export const patch = (surface, a0, t0, wide, high, turn = 0, out = 1.5) =>
  grid(
    (u, v) => {
      const a = u * TAU;
      const k = 1 - v;
      const rim = 1 + 0.11 * Math.cos(5 * a + turn) + 0.08 * Math.sin(2 * a + turn * 3);
      return surface(a0 + Math.cos(a) * rim * k * wide, t0 + Math.sin(a) * rim * k * high, k > 0.92 ? -0.8 : out);
    },
    16,
    5,
  );

/** How far the front of the head reaches towards the viewer. */
const swell = (x0, y0, rx, ry, high) => (x, y) => {
  const k = 1 - ((x - x0) / rx) ** 2 - ((y - y0) / ry) ** 2;
  return high * (k > 0 ? k ** 1.15 : 0);
};

export async function gigi(drawing) {
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  /* hind legs, stretched out to the front, with the soles showing */
  const legs = [-1, 1].map((s) => {
    const kit = new Kit();
    const tone = s < 0 ? HIDE : HIDE_DARK;
    const skin = tube(
      [
        [s * 34, 54, 18],
        [s * 70, 45, 62],
        [s * 101, 30, 100],
      ],
      [21, 19, 16.5],
      V(0, 1, 0),
    );
    kit.add(
      grid((u, v) => skin(u * TAU, v), 22, 12),
      tone,
    );
    for (const [a, t, w, h, k] of [
      [-0.5, 0.4, 0.5, 0.1, 0.4],
      [0.55, 0.66, 0.46, 0.09, 2],
      [-1.6, 0.68, 0.42, 0.09, 4],
      [1.8, 0.36, 0.5, 0.09, 3],
      [-0.1, 0.9, 0.5, 0.075, 1],
    ])
      kit.add(patch(skin, a, t, w, h, k), PATCH);
    const way = V(s * 31, -17, 40).normalize();
    const face = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), way);
    const on = (geometry, far) =>
      geometry.applyQuaternion(face).translate(s * 101 + way.x * far, 30 + way.y * far, 100 + way.z * far);
    kit.add(
      on(
        turned(
          [
            [0.01, -9],
            [16.5, -8],
            [21.5, 4],
            [23, 17],
            [21, 21],
            [0.01, 21],
          ],
          26,
        ).rotateX(Math.PI / 2),
        6,
      ),
      HOOF,
    );
    kit.add(on(ball(16, 15, 2.6, 20), 27), SOLE);
    kit.add(on(slab(3.2, 29, 2.4, 1.4, 0.8, 2), 29.4), HOOF);
    return joint(hop, [s * 34, 54, 18], kit.mesh([s * 34, 54, 18]));
  });

  /* the body, with patches wherever no apron covers it */
  const torso = new Body([
    [18, 8, 8, 0, -2],
    [21, 34, 30, 0, -2],
    [34, 54, 48, 0, -1],
    [50, 67, 59, 0, 0],
    [80, 75, 65, 0, 2],
    [116, 76, 66, 0, 3],
    [152, 70, 60, 0, 3],
    [180, 56, 49, 2, 3],
    [196, 41, 38, 5, 3],
    [207, 22, 22, 9, 3],
    [212, 6, 6, 11, 3],
  ]);
  const body = new Kit();
  body.add(torso.skin(40, 26), HIDE);
  const per = torso.at(101) - torso.at(100);
  const coat = (a, v, out) => torso.point(Math.min(0.98, Math.max(0.02, v)), a, out);
  const spots = [
    [-1.02, 146, 11, 12],
    [-1.32, 102, 12, 13],
    [-1.05, 58, 11, 11],
    [1.02, 148, 11, 12],
    [1.3, 101, 12, 13],
    [1.05, 57, 11, 11],
  ];
  for (let row = 0; row < 4; row += 1)
    for (let i = 0; i < 4; i += 1) spots.push([1.95 + ((i + (row % 2) * 0.5) * 2.5) / 3.6, 60 + row * 36, 12, 13]);
  spots.forEach(([a, y, w, h], n) =>
    body.add(patch(coat, a, torso.at(y), w / torso.rx(torso.at(y)), h * per, n * 1.7), PATCH),
  );

  // The apron: a sheet that widens downwards and closes against the coat along its rim.
  const sheet = (x0, x1, y0, y1, out, nu, nv) =>
    grid(
      (u, w) => {
        const sag = 13 * (1 - (2 * u - 1) ** 2);
        const y = y0 - sag + (y1 - y0 + sag) * w;
        const v = torso.at(y);
        const half = x0 + (x1 - x0) * w;
        const share = (half * (2 * u - 1) - torso.x(v) * w) / (torso.rx(v) + out);
        const rim = Math.max(Math.abs(2 * u - 1), Math.abs(2 * w - 1)) > 0.985 ? -0.6 : out;
        return torso.point(v, Math.asin(Math.max(-0.99, Math.min(0.99, share))), rim);
      },
      nu,
      nv,
    );
  body.add(sheet(52, 31, 68, 197, 3.2, 26, 24), APRON);
  // Strings around the waist, with a small bow behind.
  body.add(torso.cloth({ y0: 104, y1: 111, a0: 0.62, a1: TAU - 0.62, out: 2.4, seg: 44, rows: 3 }), APRON_DARK);
  for (const s of [-1, 1]) {
    body.add(
      sweep(
        [
          [s * 3, 108, -67],
          [s * 20, 121, -70],
          [s * 27, 108, -71],
          [s * 18, 98, -70],
          [s * 3, 107, -67],
        ],
        2.6,
        { rows: 22, seg: 7 },
      ),
      APRON_DARK,
    );
    body.add(
      sweep(
        [
          [s * 2, 107, -67],
          [s * 11, 88, -69],
          [s * 14, 70, -66],
        ],
        2.4,
        { rows: 10, seg: 7 },
      ),
      APRON_DARK,
    );
  }
  const trunk = joint(hop, [0, 40, 0], body.mesh([0, 40, 0]));

  // Pocket, seams, seeds, trowel and the daisy are those of the drawing.
  const layers = [...q('.rig-body').children];
  const from = layers.findIndex((node) => (node.getAttribute('d') ?? '').startsWith('M-30,-196 L30,-196 L32'));
  const until = layers.findIndex((node) => (node.getAttribute('d') ?? '').startsWith('M-28,-194'));
  const region = [-34, -200, 34, -74];
  const front = grid(
    (u, w) => {
      const y = 74 + 122 * w;
      const v = torso.at(y);
      return torso.point(v, Math.asin((-34 + 68 * u - torso.x(v) * 0.6) / (torso.rx(v) + 4)), 4);
    },
    24,
    30,
    { uv: true },
  );
  const print = decal(front, await drawnTexture(drawing, layers.slice(from, until), region, 4), { shade: '#C4D9BE' });
  print.position.set(0, -40, 0);
  trunk.add(print);

  /* the long neck in its bow, with the mane behind */
  const line = [
    [3, 168, 3],
    [12, 198, 4],
    [31, 248, 9],
    [37, 292, 11],
    [28, 349, 9],
    [8, 388, 3],
    [-1, 422, 0],
  ];
  const skin = tube(line, [37, 32, 28.5, 27, 26, 24, 21], V(0, 0, 1));
  const throat = new Kit();
  throat.add(
    grid((u, v) => skin(u * TAU, v), 26, 34),
    HIDE,
  );
  for (let row = 0; row < 7; row += 1)
    for (let i = 0; i < 3; i += 1)
      throat.add(
        patch(
          skin,
          0.35 + ((i + (row % 2) * 0.5) * TAU) / 3 + 0.2 * Math.sin(row * 2.2 + i),
          0.17 + row * 0.115,
          0.42,
          0.043,
          row * 1.9 + i,
        ),
        PATCH,
      );
  for (let i = 0; i < 15; i += 1)
    throat.add(ball(i % 2 ? 8 : 9.6, 10, i % 2 ? 8 : 9.6, 10), ['#B9742F', '#935821'], {
      p: skin(-2.55, 0.14 + i * 0.058, 1).toArray(),
    });
  // The straps of the apron run up to the neck and around it.
  const strap = [
    torso.point(torso.at(194), -0.86, 2),
    skin(-1.15, 0.2, 2.6),
    skin(-1.9, 0.25, 2.6),
    skin(-2.6, 0.275, 2.6),
    skin(-3.14, 0.28, 2.6),
    skin(-3.7, 0.275, 2.6),
    skin(-4.4, 0.25, 2.6),
    skin(-5.13, 0.2, 2.6),
    torso.point(torso.at(194), 0.86, 2),
  ];
  throat.add(
    band(
      strap,
      3.8,
      1.5,
      (p, t, along) =>
        V(p.x - 12, 9, p.z - 4)
          .normalize()
          .cross(along),
      { rows: 44, seg: 8 },
    ),
    APRON_DARK,
  );
  const base = [10, 186, 3];
  const neck = joint(trunk, base, throat.mesh(base));
  // For the winter: a perfectly ordinary scarf, as ordinary as they get for a neck like this.
  const wool = new Kit();
  const [from0, to0, rounds, bits] = [0.24, 0.86, 6, 15];
  for (let i = 0; i < bits; i += 1) {
    const bit = Array.from({ length: 6 }, (_, n) => {
      const k = (i + n / 5) / bits;
      return skin(0.5 + k * rounds * TAU, from0 + (to0 - from0) * k, 5.5 + 1.2 * Math.sin(i * 2.1)).toArray();
    });
    wool.add(sweep(bit, 10.5, { rows: 7, seg: 9 }), i % 2 ? ['#FFF8EC', '#E0D2B8'] : ['#E0527B', '#BC3A60']);
  }
  for (const [a, long, s] of [
    [0.42, 64, -1],
    [0.78, 50, 1],
  ]) {
    const top = skin(a, 0.25, 14);
    for (let i = 0; i < 4; i += 1)
      wool.add(slab(19, long / 4 + 1, 7, 3, 2.4, 2, 2), i % 2 ? ['#FFF8EC', '#E0D2B8'] : ['#E0527B', '#BC3A60'], {
        p: [top.x + s * (3 + i * 1.6), top.y - (i + 0.5) * (long / 4), top.z + 5 + i * 1.6 - i * i * 0.2],
        r: [-3, 0, s * 6],
      });
    for (const x of [-7, -2.4, 2.4, 7])
      wool.add(limb([x, 0, 0], [x * 1.1, -10, 0.6], 1.9, 1.3, 6), ['#FFF8EC', '#E0D2B8'], {
        p: [top.x + s * 9.4 + x * 0.1, top.y - long + 1, top.z + 7.6],
        r: [0, 0, s * 6],
      });
  }
  const scarf = wool.mesh(base);
  scarf.visible = false;
  neck.add(scarf);

  /* the arm that waves */
  const paw = (kit, x, y, z) => {
    kit.add(ball(13.5, 11, 13.5, 18), HOOF, { p: [x, y, z] });
    kit.add(slab(2.8, 15, 3, 1.2, 0.8, 2), SOLE, { p: [x, y - 1, z + 12.4] });
  };
  const left = new Kit();
  const upper = tube(
    [
      [-50, 180, 8],
      [-73, 156, 13],
      [-85, 126, 18],
      [-84, 97, 22],
    ],
    [12.5, 12, 11, 11],
    V(0, 0, 1),
  );
  left.add(
    grid((u, v) => upper(u * TAU, v), 18, 16),
    HIDE,
  );
  left.add(ball(12.4, 12.4, 12.4, 16), HIDE, { p: [-50, 180, 8] });
  left.add(patch(upper, -0.3, 0.62, 0.75, 0.085, 1), PATCH);
  left.add(patch(upper, -2.2, 0.36, 0.7, 0.085, 3), PATCH);
  paw(left, -84, 88, 23);
  const armL = joint(trunk, [-52, 178, 8], left.mesh([-52, 178, 8]));

  /* the arm with the watering can */
  const right = new Kit();
  const lower = tube(
    [
      [50, 180, 8],
      [77, 160, 15],
      [90, 134, 27],
      [89, 108, 37],
    ],
    [12.5, 12, 11, 11],
    V(0, 0, 1),
  );
  right.add(
    grid((u, v) => lower(u * TAU, v), 18, 16),
    HIDE_DARK,
  );
  right.add(ball(12.4, 12.4, 12.4, 16), HIDE_DARK, { p: [50, 180, 8] });
  right.add(patch(lower, 0.4, 0.5, 0.75, 0.085, 2), PATCH);
  paw(right, 88, 98, 39);
  const at = [124, 0, 42];
  right.add(
    turned(
      [
        [0.01, 70],
        [18, 70],
        [19, 72],
        [23.2, 119],
        [25, 120],
        [25, 127],
        [21.6, 127],
        [20.4, 116],
        [0.01, 115.5],
      ],
      30,
    ),
    CAN,
    { p: at },
  );
  right.add(ring(24.4, 2.2, 30, 8), CAN_DARK, { p: [at[0], 124, at[2]], r: [90, 0, 0] });
  right.add(ball(20.6, 1, 20.6, 20), WATER, { p: [at[0], 118, at[2]] });
  right.add(
    sweep(
      [
        [at[0] - 22, 118, at[2]],
        [at[0] - 35, 112, at[2]],
        [at[0] - 36, 92, at[2]],
        [at[0] - 19, 82, at[2]],
      ],
      3.6,
      { rows: 16, seg: 8 },
    ),
    CAN_DARK,
  );
  right.add(limb([at[0] + 17, 95, at[2]], [at[0] + 53, 134, at[2]], 6, 4.4, 12), CAN_DARK);
  const rose = [at[0] + 57, 138, at[2]];
  right.add(
    turned(
      [
        [0.01, -6],
        [6, -6],
        [15, 8],
        [15, 10],
        [0.01, 12],
      ],
      22,
    ),
    CAN,
    { p: rose, r: [0, 0, -43] },
  );
  right.add(
    turned(
      [
        [0.01, 11.4],
        [12.4, 11],
        [12.4, 12.4],
        [0.01, 13],
      ],
      18,
    ),
    ['#D9F1FB', '#A9D3E6'],
    { p: rose, r: [0, 0, -43] },
  );
  const armR = joint(trunk, [52, 178, 8], right.mesh([52, 178, 8]));
  const drops = [0, 1, 2, 3, 4].map((i) => {
    const kit = new Kit();
    kit.add(ball(2.6, 4.4, 2.6, 8), WATER);
    const mesh = kit.mesh();
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.userData.off = [((i * 7.3) % 13) - 6, ((i * 5.1) % 11) - 5, i / 5];
    trunk.add(mesh);
    return mesh;
  });

  /* the tail with its tuft, which taps the ground beside her */
  const tailKit = new Kit();
  tailKit.add(
    sweep(
      [
        [-14, 38, -56],
        [-58, 26, -76],
        [-108, 34, -66],
        [-134, 60, -52],
      ],
      [5, 4.6, 4.2, 4],
      { rows: 22, seg: 10 },
    ),
    HIDE_DARK,
  );
  tailKit.add(
    sweep(
      [
        [-133, 58, -53],
        [-145, 78, -48],
        [-146, 96, -46],
        [-138, 112, -45],
      ],
      [3.6, 9.5, 8, 1.2],
      { rows: 14, seg: 12 },
    ),
    HOOF,
  );
  const tail = joint(trunk, [-14, 38, -56], tailKit.mesh([-14, 38, -56]));

  /* the head */
  const HEAD =
    'M0,-534 C40,-534 62,-510 62,-478 C62,-456 62,-440 60,-424 C56,-402 30,-388 0,-388 C-30,-388 -56,-402 -60,-424 C-62,-440 -62,-456 -62,-478 C-62,-510 -40,-534 0,-534 Z';
  const middle = [0, 458, 4];
  const [muzzle, chin] = [swell(0, 409, 84, 56, 44), swell(0, 392, 50, 24, 22)];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle),
    front: 55,
    back: 54,
    nu: 84,
    nv: 56,
    bump: (x, y) => muzzle(x, y) + chin(x, y),
  };
  const head = new Kit();
  head.add(lifted(pillow(skull), 0.28), HIDE);
  // Patches at the sides and at the back of the head, where the drawing does not reach.
  for (const [a, b, r] of [
    [-1.42, -0.02, 12],
    [1.45, 0.06, 12],
    [-2.1, 0.3, 11],
    [2.15, 0.25, 11],
    [-2.75, -0.15, 12],
    [2.8, -0.2, 11],
    [3.1, 0.42, 10],
    [-1.75, -0.55, 9],
    [1.8, -0.5, 9],
  ]) {
    const way = V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
    const flat = ball(r, r * 0.95, 3, 14).applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(way.x / 62, way.y / 72, way.z / 54).normalize()),
    );
    head.add(flat, PATCH, { p: [way.x * 61.4, 458 + way.y * 70, 4 + way.z * 53.4] });
  }
  const pivot = [0, 408, 0];
  const headJoint = joint(neck, pivot, head.mesh(pivot));
  const still = [...q('.rig-head').children].filter(
    (node) => node.getAttribute('fill') === '#FFF1DE' || node.matches('g[fill="#C8843A"]') || node.matches('.nose'),
  );
  const place = [-64, -536, 64, -386];
  const face = await Face.of(drawing, place, { still, scale: 4 });
  const mask = decal(lifted(pillow({ ...skull, region: place, out: 2 }), 0.3), face.texture, { lift: 2 });
  mask.position.set(-pivot[0], -pivot[1], -pivot[2]);
  headJoint.add(mask);

  const EAR = 'M-56,-494 C-88,-512 -116,-502 -128,-482 C-108,-470 -80,-470 -56,-478 Z';
  const INNER = 'M-66,-490 C-86,-500 -104,-496 -114,-484 C-100,-478 -82,-478 -66,-482 Z';
  const ears = [-1, 1].map((s) => {
    const kit = new Kit();
    const leaf = pillow({
      centre: [-92, 488, -6],
      outline: outlineOf(EAR, [-92, 488]),
      front: 9,
      back: 9,
      nu: 40,
      nv: 18,
    });
    const inner = pillow({
      centre: [-90, 487, 0],
      outline: outlineOf(INNER, [-90, 487]),
      front: 5.4,
      back: 3,
      nu: 32,
      nv: 12,
    });
    if (s > 0)
      for (const geometry of [leaf, inner])
        geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI)).translate(0, 0, geometry === leaf ? -12 : 0);
    kit.add(leaf, s < 0 ? HIDE : HIDE_DARK);
    if (s > 0) inner.translate(0, 0, 0);
    kit.add(inner, s < 0 ? ['#F4B9A0', '#DB9A80'] : ['#EFB09A', '#D49078']);
    return joint(headJoint, [s * 56, 486, -6], kit.mesh([s * 56, 486, -6]));
  });

  /* the straw hat, through which her two horns poke, and a flower on the brim */
  const hat = new Kit();
  hat.add(
    turned(
      [
        [46, 513],
        [70, 510.5],
        [91, 506],
        [101, 504.5],
        [103.5, 507.5],
        [100, 510.5],
        [72, 516],
        [47, 519],
      ],
      56,
    ),
    STRAW,
  );
  hat.add(
    turned(
      [
        [50.5, 512],
        [50.5, 524],
        [49, 543],
        [44, 558],
        [30, 569],
        [12, 573],
        [0.01, 573.5],
      ],
      44,
    ),
    STRAW,
  );
  // A lining, so that one cannot look into the empty hat from below.
  hat.add(
    turned(
      [
        [0.01, 516],
        [48, 516],
        [48, 520],
        [0.01, 520],
      ],
      30,
    ),
    STRAW_DARK,
  );
  hat.add(
    turned(
      [
        [51.6, 515],
        [52.4, 517],
        [52, 530],
        [50.6, 532],
      ],
      44,
    ),
    RIBBON,
  );
  for (const [r, y, w] of [
    [88, 512.2, 1.5],
    [70, 516, 1.5],
    [48.6, 546, 1.3],
    [40.6, 562, 1.3],
  ])
    hat.add(ring(r, w, 48, 6), STRAW_DARK, { p: [0, y, 0], r: [90, 0, 0] });
  for (const s of [-1, 1]) {
    hat.add(limb([s * 59, 500, -10], [s * 62, 552, -12], 7.8, 7.4, 14), s < 0 ? HIDE : HIDE_DARK);
    hat.add(ball(11.5, 11, 11.5, 18), ['#8A5633', '#69401F', 0.3], { p: [s * 62.6, 562, -12] });
    hat.add(ring(9.4, 1.8, 18, 6), STRAW_DARK, { p: [s * 60.6, 515.6, -10], r: [90, 0, 0] });
  }
  const bloom = { p: [-60, 522, 42], r: [-52, -30, 0] };
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    hat.add(
      ball(9.4, 9.4, 3.4, 14).translate(Math.sin(a) * 11, Math.cos(a) * 11, 0),
      ['#F28BA8', '#D96A8B', 0.1],
      bloom,
    );
  }
  hat.add(ball(7.4, 7.4, 5.4, 14).translate(0, 0, 2), ['#FFD24A', '#E5AE28', 0.2], bloom);
  hat.add(ball(6, 14, 2, 10).translate(-13, -13, -3), ['#6FAE5C', '#4F8C45'], bloom);
  const brim = [0, 514, 0];
  const hatJoint = joint(headJoint, brim, hat.mesh(brim));
  hatJoint.position.y += 6;
  hatJoint.position.z -= 3;

  root.scale.setScalar(UNIT);
  return {
    id: 'gigi',
    name: 'Gigi',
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
    neck,
    hat: hatJoint,
    height: 574 * UNIT,
    reach: 0.6,
    stride: 0.3,
    shadow: 0.62,
    /** What she puts on for a season. */
    wear(season) {
      scarf.visible = season === 'winter';
    },
    /** She stays where she sits, and only the neck and the head turn to whoever comes. */
    sits: true,
    /** Now and then she waters what grows beside her, and she bends down to whoever is talking to her. */
    live({ t, dt, mood, talking }) {
      this.bow =
        (this.bow ?? 0) + ((talking || mood === 'caring' ? 1 : 0) - (this.bow ?? 0)) * (1 - Math.exp(-2.4 * dt));
      neck.rotation.set(0.075 * this.bow + 0.012 * Math.sin(t * 0.9), 0, 0.018 * Math.sin(t * 0.62) - 0.02 * this.bow);
      const beat = (t % 12.5) / 4.2;
      const pour = beat < 1 ? Math.min(1, beat / 0.16, (1 - beat) / 0.16) : 0;
      const k = pour * pour * (3 - 2 * pour);
      armR.rotation.z -= 0.34 * k;
      armR.rotation.x -= 0.05 * k;
      const tip = V(rose[0] + 9 - 52, rose[1] + 8 - 178, rose[2] - 8)
        .applyEuler(armR.rotation)
        .add(V(52, 178 - 40, 8));
      for (const drop of drops) {
        const [x, z, off] = drop.userData.off;
        const f = (t * 1.7 + off) % 1;
        drop.visible = k > 0.85;
        drop.position.set(tip.x + x + 9 * f, tip.y - 104 * f * f - 8 * f, tip.z + z);
      }
      tail.rotation.set(0, 0.05 * Math.sin(t * 1.3), 0.05 + 0.05 * Math.sin(t * (mood === 'happy' ? 6 : 1.7)));
      const flick = Math.max(0, Math.sin(t * 0.73)) ** 40;
      ears[0].rotation.set(0, 0, -0.06 + flick * 0.3);
      ears[1].rotation.set(0, 0, 0.06 - Math.max(0, Math.sin(t * 0.57 + 2)) ** 40 * 0.3);
      hatJoint.rotation.x = -0.25 + 0.008 * Math.sin(t * 1.7);
    },
  };
}
