/*
 * Fluffi, the tailor of the bay: an axolotl in pink and light blue, in a purple dress with a
 * purple bow. Measured like the figures of Plauderkiste: the origin lies between the feet, x points
 * to the viewer's right, y up, z towards the viewer.
 */
import * as THREE from 'three';
import { Face } from '../faces.js';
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
  through,
} from '../kit.js';
import { decal, joint, UNIT } from './figures.js';

const TAU = Math.PI * 2;

const PINK = ['#FFA6C4', '#EE82A8', 0.25];
const PINK_DEEP = ['#F58DB1', '#DD6D96'];
const SKY = ['#A5E1F7', '#78C3E3', 0.2];
const SKY_DEEP = ['#83CDEE', '#5AADD4'];
const SKY_PALE = ['#CFF1FC', '#9FD8EF'];
const LILAC = ['#9B6BD6', '#7C4DB8', 0.12];
const LILAC_DEEP = ['#7C4DB8', '#623A99'];
const LILAC_PALE = ['#D8BFF6', '#B797E2'];
const PLUM = ['#5B3391', '#47267A'];
const LACE = ['#FFFFFF', '#DDE3F7'];
const TAPE = ['#FFD75A', '#EFB62F'];
const STEEL = ['#DCE2EF', '#A9B4CF', 0.5];
const THREAD = ['#7C4DB8', '#623A99'];

export async function fluffi(drawing) {
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const q = (selector) => drawing.rig.querySelector(selector);

  /* legs with wide webbed feet */
  const legs = [-1, 1].map((side) => {
    const kit = new Kit();
    kit.add(limb([side * 30, 92, 0], [side * 32, 20, 4], 17, 14), PINK);
    kit.add(ball(27, 12, 33), PINK, { p: [side * 34, 12, 14], r: [0, side * 10, 0] });
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const a = (side * 10 + k * 15) * (Math.PI / 180);
      kit.add(ball(7.4, 6.6, 10.5, 14), SKY, {
        p: [side * 34 + Math.sin(a) * 31, 8.5, 14 + Math.cos(a) * 31],
        r: [0, (a * 180) / Math.PI, 0],
      });
    }
    return joint(hop, [side * 30, 92, 0], kit.mesh([side * 30, 92, 0]));
  });

  /* the dress */
  const body = new Kit();
  const bodice = new Body([
    [150, 47, 42],
    [160, 47, 42],
    [178, 51, 45],
    [202, 54, 46],
    [222, 47, 40],
    [238, 30, 27],
    [243, 22, 20],
  ]);
  body.add(bodice.skin(44, 18), LILAC);
  const skirtR = through([0, 0.12, 0.35, 0.65, 0.9, 1], [47, 55, 76, 96, 107, 109]);
  const skirt =
    (out = 0, folds = 1) =>
    (u, v) => {
      const a = u * TAU;
      const wave = Math.sin(a * 13) * 6.4 * folds * Math.max(0, v - 0.28) ** 1.3;
      const r = skirtR(v) + wave + out;
      return new THREE.Vector3(Math.sin(a) * r, 164 - 104 * v + Math.cos(a * 13) * 0.9 * v, Math.cos(a) * r * 0.9);
    };
  const part = (from, to, out, rows) => grid((u, v) => skirt(out)(u, to + (from - to) * v), 182, rows);
  // The folds of the drawing: darker wedges that widen towards the hem.
  body.add(part(0, 1, 0, 18), (x, y, z) => {
    const v = (164 - y) / 104;
    const a = Math.atan2(x, z / 0.9);
    return v > 0.16 && Math.sin(a * 13) < -1.32 + 0.62 * v ** 0.7 + 0.1 ? LILAC_DEEP : LILAC;
  });
  // The lining, seen from below.
  body.add(
    grid((u, v) => skirt(-3)(u, 1 - v * 0.8), 60, 6, { inside: true }),
    PLUM,
  );
  body.add(part(0.8, 0.865, 1.4, 2), LILAC_PALE);
  body.add(part(0.9, 0.92, 1.3, 1), LILAC_PALE);
  // Lace along the hem.
  for (let i = 0; i < 44; i += 1) {
    const p = skirt(-0.5)(i / 44, 1);
    body.add(ball(7.6, 6, 3, 9), LACE, { p: [p.x, p.y - 1, p.z], r: [0, (i / 44) * 360, 0] });
  }
  // Belt and the bow at the back.
  body.add(bodice.cloth({ y0: 155, y1: 170, a0: 0, a1: TAU, out: 4.5, rows: 6, seg: 52 }), LILAC_DEEP);
  bow(body, {
    wide: 58,
    high: 27,
    deep: 13,
    tail: 66,
    tones: [LILAC, LILAC_DEEP, LILAC_PALE],
    place: { p: [0, 164, -55], r: [0, 180, 0] },
  });
  // Collar, a row of buttons.
  for (const side of [-1, 1]) {
    body.add(ball(24, 11.5, 9, 22), LACE, { p: [side * 18, 233, 30], r: [34, side * 24, side * -20] });
    body.add(ball(17, 9, 12, 18), LACE, { p: [side * 33, 239, 2], r: [0, side * 80, side * -10] });
  }
  body.add(ball(26, 9, 9, 20), LACE, { p: [0, 240, -25], r: [-14, 0, 0] });
  for (const y of [214, 198, 182]) {
    const p = bodice.point(bodice.at(y), 0, 1.5);
    body.add(ball(4.6, 4.6, 3, 14), LACE, { p: [0, y, p.z] });
  }
  // A pocket for scissors and thread.
  const pocketAt = -0.52;
  const onSkirt = (a, v, out) => {
    const r = skirtR(v) + out;
    return [Math.sin(a) * r, 164 - 104 * v, Math.cos(a) * r * 0.9];
  };
  const turn = (a) => (a * 180) / Math.PI;
  body.add(slab(42, 36, 9, 11, 4), LILAC_DEEP, { p: onSkirt(pocketAt, 0.46, 7), r: [-20, turn(pocketAt), 0] });
  body.add(slab(44, 8, 10, 4, 3), LILAC_PALE, { p: onSkirt(pocketAt, 0.31, 9), r: [-20, turn(pocketAt), 0] });
  for (const [dx, tilt] of [
    [-7, -14],
    [7, 14],
  ]) {
    const [x, y, z] = onSkirt(pocketAt + dx / 78, 0.17, 12);
    const grip = ring(8.4, 2.7, 22, 8);
    body.add(grip, ['#FF8A5C', '#E06A3E', 0.2], { p: [x, y, z], r: [0, turn(pocketAt), tilt], s: [0.82, 1.12, 1] });
  }

  /* the measuring tape around the neck */
  const over = (a, y, out = 5.5) => {
    if (y >= 160) return bodice.point(bodice.at(y), a, out);
    return new THREE.Vector3(...onSkirt(a, (164 - y) / 104, out));
  };
  const tapeLine = [
    over(0.62, 112),
    over(0.6, 136),
    over(0.58, 160),
    over(0.6, 186),
    over(0.72, 212, 6),
    over(1.05, 234, 10),
    over(1.9, 244, 12),
    over(Math.PI, 246, 12),
    over(-1.9, 244, 12),
    over(-1.05, 234, 10),
    over(-0.72, 212, 6),
    over(-0.6, 190),
    over(-0.58, 172),
  ];
  const outward = (p) => new THREE.Vector3(p.x, p.y > 228 ? 26 : p.y < 160 ? 18 : 0, p.z).normalize();
  const flatOn = (p, t, along) => outward(p).cross(along);
  body.add(band(tapeLine, 7.4, 1.3, flatOn, { rows: 74, seg: 8 }), TAPE);
  const tapeCurve = new THREE.CatmullRomCurve3(tapeLine, false, 'centripetal');
  for (let i = 1; i < 40; i += 1) {
    const t = i / 40;
    const p = tapeCurve.getPointAt(t);
    const side = flatOn(p, t, tapeCurve.getTangentAt(t)).normalize();
    p.addScaledVector(outward(p), 1.2);
    const long = i % 5 ? 3 : 6;
    const a = p.clone().addScaledVector(side, 6.4);
    const b = p.clone().addScaledVector(side, 6.4 - long);
    body.add(
      sweep([a, b], 0.9, { rows: 1, seg: 5, caps: false }),
      i % 5 ? ['#A8741A', '#8A5D12'] : ['#D8412F', '#B53224'],
    );
  }
  const trunk = joint(hop, [0, 96, 0], body.mesh([0, 96, 0]));

  /* the tail with its fin */
  const tailLine = [
    [0, 116, -48],
    [-26, 98, -92],
    [-78, 84, -110],
    [-132, 98, -96],
    [-168, 140, -76],
    [-176, 186, -62],
  ];
  const tailKit = new Kit();
  tailKit.add(sweep(tailLine, [24, 23, 19, 14, 8, 2.5], { rows: 40, seg: 20 }), PINK);
  const finWide = through([0, 0.12, 0.45, 0.8, 1], [20, 32, 42, 32, 6]);
  const up = new THREE.Vector3(0.18, 1, 0);
  tailKit.add(
    band(
      tailLine,
      (t) => finWide(t) * (1 + 0.05 * Math.sin(t * 46)),
      2.6,
      () => up,
      { rows: 70, seg: 12 },
    ),
    SKY,
  );
  // Darker rays in the fin.
  const tailCurve = new THREE.CatmullRomCurve3(
    tailLine.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  for (let i = 3; i < 17; i += 1) {
    const t = i / 18;
    const p = tailCurve.getPointAt(t);
    const along = tailCurve.getTangentAt(t);
    const side = up.clone().addScaledVector(along, -up.dot(along)).normalize();
    for (const s of [-1, 1]) {
      const a = p.clone().addScaledVector(side, s * finWide(t) * 0.45);
      const b = p
        .clone()
        .addScaledVector(side, s * finWide(t) * 0.86)
        .addScaledVector(along, 6);
      tailKit.add(sweep([a, b], 2.8, { rows: 2, seg: 6 }), SKY_DEEP);
    }
  }
  const tail = joint(trunk, [0, 116, -44], tailKit.mesh([0, 116, -44]));

  /* arms: puffed sleeves, small hands with light blue fingers */
  const hand = (kit, side, x, y, z) => {
    kit.add(ball(14, 14, 12.5, 18), PINK, { p: [x, y, z] });
    for (const [dx, dz, r] of [
      [-7.5, 7, 5.1],
      [0, 10, 5.4],
      [7.5, 7, 5.1],
    ])
      kit.add(limb([x + dx * 0.8, y - 7, z + dz * 0.6], [x + dx, y - 17, z + dz], r, r * 0.92, 10), SKY);
    kit.add(limb([x - side * 9, y - 1, z + 6], [x - side * 16, y - 8, z + 11], 5, 4.6, 10), SKY);
  };
  const sleeve = (kit, side) => {
    kit.add(ball(25, 23, 25, 24), LILAC, { p: [side * 55, 215, 0], r: [0, 0, side * -20] });
    kit.add(ring(15.5, 4.4, 26, 10), LACE, { p: [side * 67, 197, 1], r: [90, side * 24, 0] });
  };
  const left = new Kit();
  sleeve(left, -1);
  left.add(
    sweep(
      [
        [-54, 216, 0],
        [-72, 194, 2],
        [-84, 164, 8],
        [-88, 138, 16],
      ],
      [14, 13, 11.5, 11],
      { rows: 22, seg: 16 },
    ),
    PINK,
  );
  hand(left, -1, -88, 130, 18);
  // The pin cushion on the wrist.
  left.add(ring(12.6, 2.6, 22, 8), LILAC_DEEP, { p: [-86.5, 149, 12], r: [96, -8, 0] });
  left.add(ball(12.5, 10.5, 9, 18), ['#E8604F', '#C6463A', 0.3], { p: [-96, 151, 21], r: [-10, -42, 0] });
  for (const [dx, dy, dz, tone] of [
    [-6, 7, 12, ['#FFD24A', '#E0A81F']],
    [3, 9, 13, ['#FFFFFF', '#DDE3F7']],
    [-10, -2, 13, ['#6FC6EC', '#4A9EC8']],
    [0, -3, 16, ['#8BD17C', '#65AF57']],
  ]) {
    left.add(limb([-98, 151, 24], [-98 + dx * 1.3, 151 + dy * 1.3, 24 + dz * 1.1], 0.8, 0.8, 6), STEEL);
    left.add(ball(2.9, 2.9, 2.9, 10), tone, { p: [-98 + dx * 1.35, 151 + dy * 1.35, 24 + dz * 1.15] });
  }
  const armL = joint(trunk, [-52, 218, 0], left.mesh([-52, 218, 0]));

  const right = new Kit();
  sleeve(right, 1);
  right.add(
    sweep(
      [
        [54, 216, 0],
        [76, 196, 8],
        [92, 176, 24],
        [98, 178, 44],
      ],
      [14, 13, 11.5, 11],
      { rows: 24, seg: 16 },
    ),
    PINK,
  );
  right.add(ball(14, 14, 13, 18), PINK, { p: [99, 180, 50] });
  for (const dy of [-8, 0, 8]) right.add(limb([97, 180 + dy, 60], [107, 181 + dy, 61], 4.9, 4.6, 10), SKY);
  // A needle as long as her arm, with purple thread.
  right.add(limb([97, 142, 58], [105, 262, 52], 1.2, 2.7, 10), STEEL);
  right.add(ring(5, 1.9, 20, 8), STEEL, { p: [105.6, 269, 51.6], s: [0.72, 1.6, 1] });
  right.add(
    sweep(
      [
        [105, 270, 54],
        [118, 262, 58],
        [128, 232, 62],
        [118, 200, 66],
        [126, 168, 60],
        [116, 140, 52],
        [104, 132, 46],
      ],
      1.7,
      { rows: 60, seg: 7 },
    ),
    THREAD,
  );
  const armR = joint(trunk, [52, 218, 0], right.mesh([52, 218, 0]));

  /* the head: wide and flat, with a hint of a snout */
  const HEAD =
    'M0,-378 C52,-378 96,-362 108,-322 C116,-290 104,-252 62,-240 C40,-234 20,-233 0,-233 C-20,-233 -40,-234 -62,-240 C-104,-252 -116,-290 -108,-322 C-96,-362 -52,-378 0,-378 Z';
  const middle = [0, 304, 0];
  const skull = {
    centre: middle,
    outline: outlineOf(HEAD, middle, 2),
    front: 86,
    back: 80,
    nu: 88,
    nv: 46,
    bump: (x, y) => {
      const k = 1 - (x / 66) ** 2 - ((y - 266) / 34) ** 2;
      return 17 * (k > 0 ? k ** 0.8 : 0);
    },
  };
  const headKit = new Kit();
  headKit.add(lifted(pillow(skull), 0.55), PINK);
  // Light blue freckles behind, where the drawing ends, and the crest that runs down to the back.
  for (const [x, y, r] of [
    [-34, 352, 7],
    [-8, 340, 5],
    [22, 356, 6],
    [48, 338, 4.6],
    [-58, 330, 4.4],
    [6, 318, 3.8],
    [38, 312, 5.4],
    [-30, 310, 4.6],
  ]) {
    const rx = x / 110;
    const ry = (y - 304) / 74;
    const z = -80 * Math.sqrt(Math.max(0, 1 - rx * rx - ry * ry));
    headKit.add(ball(r, r * 0.78, 1.8, 12), SKY, { p: [x, y, z], r: [-ry * 56, 180 + rx * -58, 0] });
  }
  const headJoint = joint(trunk, [0, 242, 0], headKit.mesh([0, 242, 0]));
  const region = [-128, -388, 128, -224];
  const face = await Face.of(drawing, region, { still: [q('.muzzle'), q('.dots'), q('.nostrils')], scale: 3.6 });
  const mask = decal(lifted(pillow({ ...skull, region, out: 1.1 }), 0.55), face.texture, { lift: 2, shade: '#EFCBDA' });
  mask.position.set(0, -242, 0);
  headJoint.add(mask);

  /* three feathery gills on each side */
  const gills = [];
  const plumes = [
    { at: [92, 340, -16], lean: 58, long: 74, back: -26 },
    { at: [106, 312, -20], lean: 24, long: 82, back: -34 },
    { at: [100, 278, -18], lean: -14, long: 64, back: -26 },
  ];
  for (const side of [-1, 1])
    plumes.forEach(({ at, lean, long, back }, row) => {
      const a = (lean * Math.PI) / 180;
      const base = new THREE.Vector3(side * at[0], at[1], at[2]);
      const along = new THREE.Vector3(side * Math.cos(a), Math.sin(a), 0);
      const lift = new THREE.Vector3(side * -Math.sin(a), Math.cos(a), 0);
      const line = [0, 0.33, 0.66, 1].map((t) =>
        base
          .clone()
          .addScaledVector(along, long * t)
          .addScaledVector(lift, 20 * t * t)
          .add(new THREE.Vector3(0, 0, back * t)),
      );
      const kit = new Kit();
      kit.add(sweep(line, [12, 9.6, 7, 3.4], { rows: 18, seg: 12 }), PINK_DEEP);
      const curve = new THREE.CatmullRomCurve3(line, false, 'centripetal');
      // Feathers in two layers: long pale ones behind, shorter and darker ones in front.
      const count = 12;
      for (const layer of [0, 1])
        for (let i = 0; i < count - layer; i += 1) {
          const t = 0.1 + (0.88 * (i + layer * 0.5)) / (count - 1);
          const p = curve.getPointAt(Math.min(1, t));
          const dir = curve.getTangentAt(Math.min(1, t));
          const out = new THREE.Vector3(-dir.y, dir.x, 0).normalize();
          for (const s of [-1, 1]) {
            const l =
              (layer ? 21 : 32) *
              (0.62 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.12)) ** 0.8) *
              (0.9 + 0.1 * Math.sin(i * 2.4 + s));
            const open = ((68 - 30 * t) * Math.PI) / 180;
            const d = dir
              .clone()
              .multiplyScalar(Math.cos(open))
              .addScaledVector(out, s * Math.sin(open));
            const tone = layer ? (i % 2 ? SKY : SKY_DEEP) : i % 2 ? SKY_PALE : SKY;
            kit.add(ball(l * 0.56, 5.6 - 1.2 * t, layer ? 3.6 : 4.4, 8), tone, {
              p: [p.x + d.x * l * 0.5, p.y + d.y * l * 0.5, p.z + (layer ? 5 : -4)],
              r: [0, s * (layer ? -14 : 12), (Math.atan2(d.y, d.x) * 180) / Math.PI],
            });
          }
        }
      const tip = curve.getPointAt(1);
      const dir = curve.getTangentAt(1);
      kit.add(ball(13, 5.6, 4.8, 10), SKY_PALE, {
        p: [tip.x + dir.x * 7, tip.y + dir.y * 7, tip.z],
        r: [0, 0, (Math.atan2(dir.y, dir.x) * 180) / Math.PI],
      });
      const gill = joint(headJoint, [side * at[0], at[1], at[2]], kit.mesh([side * at[0], at[1], at[2]]));
      gill.userData.side = side;
      gill.userData.row = row;
      gills.push(gill);
    });

  /* the big bow */
  const bowKit = new Kit();
  bow(bowKit, { wide: 66, high: 35, deep: 19, tail: 0, tones: [LILAC, LILAC_DEEP, LILAC_PALE] });
  const bowJoint = joint(headJoint, [26, 386, 6], bowKit.mesh([0, 0, 0]));
  bowJoint.rotation.set(-0.12, 0.1, -0.2);

  root.scale.setScalar(UNIT);
  return {
    id: 'fluffi',
    name: 'Fluffi',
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
    gills,
    bow: bowJoint,
    height: 420 * UNIT,
    reach: 0.5,
    stride: 0.34,
    shadow: 0.42,
    /** What moves by itself: the gills breathe, one after the other, and spread when she is glad. */
    live({ t, step, s, wind, mood }) {
      const pace = mood === 'happy' ? 5.2 : 1.9;
      const open = mood === 'happy' ? 0.1 : mood === 'asleep' ? -0.12 : 0;
      for (const gill of gills) {
        const { side, row } = gill.userData;
        gill.rotation.set(
          0.05 * Math.sin(t * pace * 0.7 + row) * (1 + wind * 0.5),
          side * -0.06 * Math.sin(t * pace + row * 0.9),
          side * (open + 0.055 * Math.sin(t * pace + row * 0.9)),
        );
      }
      tail.rotation.set(0, step * 0.22 * s + 0.16 * Math.sin((t / (mood === 'happy' ? 0.8 : 3)) * TAU), 0);
      bowJoint.rotation.z = -0.2 + 0.03 * Math.sin(t * 2.3) * (0.5 + wind);
    },
  };
}
