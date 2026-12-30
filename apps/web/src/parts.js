/* Ears, horns, hair, trunks, tails, wings and feet to choose from. All shapes stand where the resting figure has them. */
import * as THREE from 'three';
import { KIND } from './dye.js';
import { ball, band, limb, outlineOf, pillow, plate, put, ring, sweep, turned } from './kit.js';
import { along, SLOT, towardsSky } from './skull.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

/* ------------------------------------------------------------------ ears, horns, hair */

/** A feathery gill, as Fluffi wears them. */
function gill(kit, base, side, lean, long, back, slots) {
  const a = lean * RAD;
  const dir = new THREE.Vector3(side * Math.cos(a), Math.sin(a), 0);
  const lift = new THREE.Vector3(side * -Math.sin(a), Math.cos(a), 0);
  const line = [0, 0.33, 0.66, 1].map((t) =>
    base
      .clone()
      .addScaledVector(dir, long * t)
      .addScaledVector(lift, 20 * t * t)
      .add(new THREE.Vector3(0, 0, back * t)),
  );
  kit.add(sweep(line, [11, 9, 6.5, 3.2], { rows: 16, seg: 10 }), slots[0], { kind: KIND.ear, along: 0.2 });
  const curve = new THREE.CatmullRomCurve3(line, false, 'centripetal');
  for (const layer of [0, 1])
    for (let i = 0; i < 9 - layer; i += 1) {
      const t = Math.min(1, 0.12 + (0.88 * (i + layer * 0.5)) / 8);
      const p = curve.getPointAt(t);
      const d0 = curve.getTangentAt(t);
      const out = new THREE.Vector3(-d0.y, d0.x, 0).normalize();
      for (const s of [-1, 1]) {
        const l = (layer ? 20 : 30) * (0.62 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.12)) ** 0.8);
        const open = (68 - 30 * t) * RAD;
        const d = d0
          .clone()
          .multiplyScalar(Math.cos(open))
          .addScaledVector(out, s * Math.sin(open));
        kit.add(
          ball(l * 0.56, 6.2 - 1.2 * t, layer ? 3.6 : 4.4, 8),
          slots[layer ? 1 : i % 2 ? 2 : 1],
          { shine: 0 },
          {
            p: [p.x + d.x * l * 0.5, p.y + d.y * l * 0.5, p.z + (layer ? 5 : -4)],
            r: [0, s * (layer ? -14 : 12), Math.atan2(d.y, d.x) / RAD],
          },
        );
      }
    }
}

export const EARS = {
  keine: null,
  rund: (kit, skull, s) => {
    const p = skull.onto(towardsSky(s * 84, 47), 9);
    kit.add(
      ball(31, 31, 17, 26),
      SLOT.fur,
      { kind: KIND.ear, along: (x, y) => (y - p.y + 34) / 66 },
      { p: [p.x, p.y, -4] },
    );
    kit.add(ball(19, 19, 8, 22), SLOT.inner, { shine: 0 }, { p: [p.x - s * 1.5, p.y - 2, 8] });
    return [p.x - s * 14, p.y - 20, -4];
  },
  maus: (kit, skull, s) => {
    const p = skull.onto(towardsSky(s * 84, 42), 30);
    kit.add(
      ball(48, 48, 14, 30),
      SLOT.fur,
      { kind: KIND.ear, along: (x, y) => (y - p.y + 52) / 104 },
      { p: [p.x, p.y, -10] },
    );
    kit.add(ball(34, 34, 7, 26), SLOT.inner, { shine: 0 }, { p: [p.x, p.y - 1, 0] });
    return [p.x - s * 28, p.y - 32, -10];
  },
  spitz: (kit, skull, s) => {
    const p = skull.onto(towardsSky(s * 82, 50), -6);
    const at = [p.x, p.y + 22, -8];
    const path = (k) =>
      `M${s * -34 * k},${26 * k} L${s * 10 * k},${-60 * k} Q${s * 17 * k},${-68 * k} ${s * 21 * k},${-56 * k} L${s * 32 * k},${30 * k} Z`;
    const shape = (k, front, back, grow) => ({
      outline: outlineOf(path(k), [0, 0], grow),
      front,
      back,
      nu: 48,
      nv: 16,
      core: () => 26 * k,
      keen: 0.45,
    });
    kit.add(pillow({ centre: at, ...shape(1, 10, 24, 4) }), SLOT.fur, {
      kind: KIND.ear,
      along: (x, y) => (y - p.y) / 88,
    });
    kit.add(pillow({ centre: [at[0], at[1] - 5, at[2] + 6], ...shape(0.62, 7, 3, 2) }), SLOT.inner, { shine: 0 });
    return [p.x, p.y, -8];
  },
  hase: (kit, skull, s) => {
    const p = skull.onto(towardsSky(s * 84, 66), -4);
    const place = (dy, dz) => ({ p: [p.x + s * dy * 0.16, p.y + dy, -6 + dz], r: [0, 0, s * -9] });
    kit.add(ball(20, 68, 13, 26), SLOT.fur, { kind: KIND.ear, along: (x, y) => (y - p.y) / 128 }, place(56, 0));
    kit.add(ball(11, 50, 6, 20), SLOT.inner, { shine: 0 }, place(56, 9));
    return [p.x, p.y, -6];
  },
  haenge: (kit, skull, s) => {
    // Hung on at the temples, away from the cheek, so that they swing free.
    const p = skull.onto(towardsSky(s * 88, 44), 2);
    const path = `M${s * -16},-8 C${s * -6},-24 ${s * 16},-22 ${s * 22},2 C${s * 32},34 ${s * 38},66 ${s * 26},92 C${s * 16},110 ${s * -8},108 ${s * -14},88 C${s * -20},62 ${s * -10},34 ${s * -16},-8 Z`;
    const g = pillow({
      centre: [0, 0, 0],
      outline: outlineOf(path, [s * 8, 42]),
      front: 13,
      back: 9,
      nu: 48,
      nv: 18,
      keen: 0.6,
    });
    g.translate(s * 8, -42, 0);
    put(g, { r: [4, s * 16, s * 9] });
    kit.add(g.translate(p.x + s * 3, p.y + 6, 4), SLOT.fur, {
      kind: KIND.ear,
      along: (x, y) => 0.42 + (p.y - y) / 150,
    });
    return [p.x, p.y, 0];
  },
  kuh: (kit, skull, s) => {
    const p = skull.onto(towardsSky(s * 90, 24), 24);
    kit.add(
      ball(36, 17, 11, 24),
      SLOT.fur,
      { kind: KIND.ear, along: (x) => (Math.abs(x) - Math.abs(p.x) + 30) / 64 },
      { p: [p.x, p.y, -6], r: [0, 0, s * -10] },
    );
    kit.add(ball(23, 9.5, 6, 20), SLOT.inner, { shine: 0 }, { p: [p.x + s * 3, p.y, 1.5], r: [0, 0, s * -10] });
    return [p.x - s * 28, p.y, -6];
  },
  mensch: (kit, skull, s) => {
    const p = skull.onto(towardsSky(s * 90, -2), 3);
    kit.add(ball(12, 17, 9, 20), SLOT.fur, {}, { p: [p.x, p.y, -4], r: [0, 0, s * -8] });
    kit.add(ball(6, 10, 5, 14), SLOT.inner, { shine: 0 }, { p: [p.x + s * 1.4, p.y, 2], r: [0, 0, s * -8] });
    return [p.x - s * 6, p.y, -4];
  },
  elf: (kit, skull, s) => {
    const p = skull.onto(towardsSky(s * 90, 2), -4);
    const line = [
      [p.x, p.y, -4],
      [p.x + s * 24, p.y + 12, -8],
      [p.x + s * 48, p.y + 34, -16],
    ];
    const across = () => new THREE.Vector3(s * -0.5, 1, 0);
    kit.add(
      band(line, (t) => 17 * (1 - t) ** 0.7 + 1, 7, across, { rows: 20, seg: 16 }),
      SLOT.fur,
      { kind: KIND.ear, along: along(line) },
    );
    kit.add(
      band(
        line.map(([x, y, z]) => [x - s * 1, y, z + 5]),
        (t) => 9.5 * (1 - t) ** 0.8 + 0.4,
        4,
        across,
        { rows: 16, seg: 12 },
      ),
      SLOT.inner,
      { shine: 0 },
    );
    return [p.x, p.y, -4];
  },
  kiemen: (kit, skull, s) => {
    for (const [el, lean, long, back] of [
      [24, 56, 62, -24],
      [4, 24, 70, -30],
      [-16, -10, 54, -24],
    ])
      gill(kit, skull.onto(towardsSky(s * 100, el), -8), s, lean, long, back, [SLOT.fur, SLOT.mark, SLOT.light]);
    return [s * skull.w * 0.95, skull.cy, -16];
  },
};

export const HORNS = {
  keine: null,
  einhorn: (kit, skull) => {
    const d = towardsSky(0, 54);
    const [a, b] = [skull.onto(d, -6), skull.onto(d, 66)];
    const line = [a, a.clone().lerp(b, 0.5), b];
    kit.add(sweep(line, [12, 7, 1.2], { rows: 20, seg: 16 }), SLOT.horn, { shine: 0.5 });
    const axis = b.clone().sub(a);
    const side = new THREE.Vector3(1, 0, 0);
    const up = axis.clone().normalize().cross(side);
    const spiral = Array.from({ length: 40 }, (_, i) => {
      const t = 0.06 + (i / 39) * 0.86;
      const w = i * 0.62;
      return a
        .clone()
        .addScaledVector(axis, t)
        .addScaledVector(side, Math.cos(w) * (12.2 - 11 * t))
        .addScaledVector(up, Math.sin(w) * (12.2 - 11 * t));
    });
    kit.add(sweep(spiral, [2.2, 1.8, 0.8], { rows: 90, seg: 6 }), SLOT.claw, { shine: 0 });
  },
  hoerner: (kit, skull) => {
    for (const s of [-1, 1]) {
      const p = skull.onto(towardsSky(s * 78, 60), -6);
      const line = [
        [p.x, p.y, p.z],
        [p.x + s * 13, p.y + 18, p.z],
        [p.x + s * 10, p.y + 40, p.z + 4],
      ];
      kit.add(sweep(line, [12, 9, 1.6], { rows: 20, seg: 14 }), SLOT.horn, { shine: 0.4 });
    }
  },
  widder: (kit, skull) => {
    // One and a quarter turns beside the temples, seen from the front as a snail.
    for (const s of [-1, 1]) {
      const line = Array.from({ length: 21 }, (_, i) => {
        const a = (112 - i * 24.5) * RAD;
        const q = 41 - i * 1.45;
        return [
          s * (skull.w * 0.86 + 14 + Math.cos(a) * q),
          skull.cy + skull.h * 0.34 + Math.sin(a) * q,
          -14 + i * 1.7,
        ];
      });
      line.unshift([s * skull.w * 0.42, skull.cy + skull.h * 0.86, -14]);
      kit.add(sweep(line, [15, 16.5, 15.5, 13.5, 10.5, 7, 2.4], { rows: 84, seg: 16 }), SLOT.horn, { shine: 0.3 });
    }
  },
  geweih: (kit, skull) => {
    for (const s of [-1, 1]) {
      const p = skull.onto(towardsSky(s * 80, 62), -4);
      const at = (dx, dy, dz = 0) => [p.x + s * dx, p.y + dy, p.z + dz];
      kit.add(
        sweep([at(0, 0), at(12, 30), at(34, 54), at(40, 92)], [7.5, 6.5, 5.5, 3.6], { rows: 26, seg: 12 }),
        SLOT.horn,
      );
      kit.add(sweep([at(14, 34), at(4, 52, 6), at(6, 70, 10)], [5.4, 4.6, 3.2], { rows: 12, seg: 10 }), SLOT.horn);
      kit.add(sweep([at(33, 54), at(54, 62, 2), at(64, 80, 4)], [5, 4.4, 3.2], { rows: 12, seg: 10 }), SLOT.horn);
    }
  },
  fuehler: (kit, skull) => {
    for (const s of [-1, 1]) {
      const p = skull.onto(towardsSky(s * 60, 66), -3);
      kit.add(
        sweep(
          [
            [p.x, p.y, p.z],
            [p.x + s * 8, p.y + 36, p.z + 4],
            [p.x + s * 26, p.y + 62, p.z + 10],
          ],
          3.4,
          { rows: 20, seg: 10 },
        ),
        SLOT.fur,
      );
      kit.add(ball(10, 10, 10, 18), SLOT.mark, { shine: 0.6 }, { p: [p.x + s * 28, p.y + 67, p.z + 11] });
    }
  },
  zacken: (kit, skull) => {
    for (let i = 0; i < 7; i += 1) {
      const el = 58 + i * 21;
      const d = el <= 90 ? towardsSky(0, el) : towardsSky(180, 180 - el);
      const p = skull.onto(d, -4);
      const size = [20, 27, 31, 30, 27, 23, 18][i];
      const g = plate(`M${-size * 0.62},0 L0,${-size} L${size * 0.62},0 Z`, 9, 3);
      put(g, { r: [0, 90, 0] });
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)));
      g.translate(p.x, p.y, p.z);
      kit.add(g, SLOT.mark, { shine: 0 });
    }
  },
};

/** Where the hair ends, by direction. A fringe may be straight, parted or missing. */
const hairline = (front, side, back) => (az) => {
  const a = Math.abs(az);
  if (a < 50) return typeof front === 'function' ? front(az) : front;
  const f = typeof front === 'function' ? front(Math.sign(az) * 50) : front;
  if (a < 80) return f + (side - f) * ((a - 50) / 30) ** 0.8;
  return side + (back - side) * Math.min(1, (a - 80) / 55);
};
/** How thick the hair lies on the crown, for whatever is put on top of it. */
export const PILE = { pony: 15, scheitel: 18, lang: 14, zoepfe: 13, dutt: 12, locken: 22 };
const strand = { kind: KIND.hair, shine: 0.35 };

export const HAIR = {
  keine: null,
  schopf: (kit, skull) => {
    for (const [az, el, lean, l, r] of [
      [0, 80, 0, 50, 13],
      [-60, 74, -30, 42, 12],
      [60, 74, 30, 42, 12],
      [-150, 76, -14, 44, 12],
      [150, 76, 14, 44, 12],
      [-20, 66, -16, 36, 10],
      [22, 64, 20, 34, 10],
    ]) {
      const p = skull.onto(towardsSky(az, el), -8);
      const x = lean * 0.7;
      kit.add(
        sweep(
          [
            [p.x, p.y, p.z],
            [p.x + x * 0.5, p.y + l * 0.62, p.z + 5],
            [p.x + x + 7, p.y + l * 0.9, p.z + 20],
          ],
          [r, r * 0.86, 1.2],
          { rows: 18, seg: 12 },
        ),
        SLOT.hair,
        { shine: 0.35 },
      );
    }
  },
  pony: (kit, skull) => {
    kit.add(
      skull.shell(
        (az) => hairline(27, -14, -44)(az) + 2.2 * Math.abs(Math.sin(az * 0.16)),
        (az, v) => 13 + 5 * v,
      ),
      SLOT.hair,
      strand,
    );
  },
  scheitel: (kit, skull) => {
    const front = (az) => 60 - 0.6 * Math.abs(az + 24) - 0.008 * Math.max(0, az + 24) ** 1.6;
    kit.add(
      skull.shell(hairline(front, 2, -36), (az, v) => 12 + 7 * Math.sin(v * Math.PI) + (az > -24 && az < 60 ? 5 : 0)),
      SLOT.hair,
      strand,
    );
    const p = skull.onto(towardsSky(-60, 78), 8);
    kit.add(
      sweep(
        [
          [p.x, p.y, p.z],
          [p.x - 4, p.y + 16, p.z + 2],
          [p.x + 12, p.y + 24, p.z + 8],
        ],
        [7, 5, 1],
        { rows: 12, seg: 10 },
      ),
      SLOT.hair,
      { shine: 0.35 },
    );
  },
  locken: (kit, skull) => {
    kit.add(skull.shell(hairline(38, 0, -36), 9, { seg: 40, rows: 12 }), SLOT.hair, { shine: 0 });
    for (let i = 0; i < 74; i += 1) {
      const y = 1 - (i / 73) * 1.62;
      const az = ((i * 137.508) % 360) - 180;
      const el = Math.asin(Math.max(-1, y)) / RAD;
      if (el < hairline(40, 4, -34)(az)) continue;
      const p = skull.onto(towardsSky(az, el), 9);
      const r = 17 + 4 * Math.sin(i * 2.7);
      kit.add(ball(r, r, r, 12), SLOT.hair, { shine: 0.5 }, { p: [p.x, p.y, p.z] });
    }
  },
  lang: (kit, skull) => {
    kit.add(
      skull.shell(
        hairline((az) => 56 - 0.5 * Math.abs(az), -6, -20),
        (az, v) => 12 + 5 * v,
      ),
      SLOT.hair,
      strand,
    );
    for (let i = 0; i <= 12; i += 1) {
      const az = 78 + (i / 12) * 204;
      const p = skull.onto(towardsSky(az, 4), 7);
      const drop = 118 + 9 * Math.sin(i * 1.9);
      const out = Math.sin(az * RAD);
      const line = [
        [p.x, p.y + 10, p.z],
        [p.x + out * 9, p.y - drop * 0.4, p.z - 4],
        [p.x * 0.93 + out * 6, p.y - drop * 0.8, p.z * 0.92],
        [p.x * 0.84, p.y - drop, p.z * 0.84],
      ];
      kit.add(sweep(line, [16, 18, 15, 3], { rows: 24, seg: 12 }), SLOT.hair, { shine: 0.35 });
    }
  },
  zoepfe: (kit, skull) => {
    kit.add(
      skull.shell(
        hairline((az) => 62 - 0.62 * Math.abs(az), -4, -36),
        (az, v) => 11 + 5 * v,
      ),
      SLOT.hair,
      strand,
    );
    for (const s of [-1, 1]) {
      const p = skull.onto(towardsSky(s * 96, -8), 12);
      kit.add(ring(11, 5.4, 22, 10), SLOT.mark, {}, { p: [p.x + s * 3, p.y, p.z], r: [90, s * -26, 0] });
      for (let i = 0; i < 6; i += 1) {
        const r = 17 - i * 1.5;
        kit.add(
          ball(r, r * 0.9, r * 0.86, 16),
          SLOT.hair,
          { shine: 0.4 },
          {
            p: [p.x + s * (12 + 5 * Math.sin(i * 0.62)), p.y - 16 - i * 17, p.z + 3 * i],
            r: [0, 0, (i % 2 ? 24 : -24) * s],
          },
        );
      }
      const y = p.y - 16 - 6 * 17;
      kit.add(ring(8, 4, 18, 8), SLOT.mark, {}, { p: [p.x + s * 11, y + 6, p.z + 18], r: [90, 0, 0] });
      kit.add(
        sweep(
          [
            [p.x + s * 11, y + 4, p.z + 18],
            [p.x + s * 12, y - 8, p.z + 20],
            [p.x + s * 9, y - 22, p.z + 21],
          ],
          [7, 9, 1.4],
          { rows: 12, seg: 10 },
        ),
        SLOT.hair,
        { shine: 0.4 },
      );
    }
  },
  dutt: (kit, skull) => {
    kit.add(
      skull.shell(
        hairline((az) => 60 - 0.5 * Math.abs(az), 6, -36),
        (az, v) => 10 + 4 * v,
      ),
      SLOT.hair,
      strand,
    );
    const p = skull.onto(towardsSky(180, 74), 24);
    kit.add(ball(32, 29, 32, 26), SLOT.hair, { kind: KIND.hair, shine: 0.4 }, { p: [p.x, p.y + 4, p.z] });
    kit.add(ring(23, 6, 30, 10), SLOT.mark, {}, { p: [p.x, p.y - 17, p.z + 4], r: [80, 0, 0] });
  },
  irokese: (kit, skull) => {
    for (let i = 0; i < 9; i += 1) {
      const el = 40 + i * 19;
      const d = el <= 90 ? towardsSky(0, el) : towardsSky(180, 180 - el);
      const a = skull.onto(d, -5);
      const l = [30, 44, 56, 62, 62, 56, 48, 38, 28][i];
      const b = skull.onto(d, l);
      const c = a.clone().lerp(b, 0.55);
      kit.add(sweep([a, c, b.add(new THREE.Vector3(0, 0, -6))], [15, 13, 1.4], { rows: 16, seg: 12 }), SLOT.hair, {
        shine: 0.35,
      });
    }
  },
  maehne: (kit, skull) => {
    for (const layer of [0, 1])
      for (let i = 0; i < 20; i += 1) {
        const a = ((i + layer * 0.5) / 20) * TAU;
        const o = skull.outline(a);
        const l = (layer ? 34 : 46) + 5 * Math.sin(i * 2.6);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const z = layer ? 6 : -26;
        const line = [
          [c * o * 0.78, skull.cy + s * o * 0.78, z],
          [c * (o + l * 0.36), skull.cy + s * (o + l * 0.36), z - 4],
          [c * (o + l), skull.cy + s * (o + l) - 5, z - 12],
        ];
        kit.add(sweep(line, [20, 18, 2], { rows: 14, seg: 10 }), layer ? SLOT.hair : SLOT.hair, { shine: 0.2 });
      }
  },
  stacheln: (kit, skull) => {
    for (let i = 0; i < 90; i += 1) {
      const y = 1 - (i / 89) * 1.7;
      const az = ((i * 137.508) % 360) - 180;
      const el = Math.asin(Math.max(-1, y)) / RAD;
      if (el < hairline(46, 14, -46)(az)) continue;
      const d = new THREE.Vector3(...towardsSky(az, el));
      const p = skull.onto([d.x, d.y, d.z], -4);
      d.z -= 0.5;
      d.y += 0.1;
      d.normalize();
      const l = 34 + 7 * Math.sin(i * 1.7);
      const q = p.clone().addScaledVector(d, l);
      kit.add(
        sweep([p, p.clone().lerp(q, 0.5), q], [9, 6.4, 0.8], { rows: 6, seg: 8 }),
        i % 3 ? SLOT.hair : SLOT.mark,
        { shine: 0 },
      );
    }
  },
};

/* ------------------------------------------------------------------ body */

export const TORSOS = {
  birne: {
    rings: [
      [78, 10, 10],
      [80, 46, 41],
      [90, 68, 60],
      [112, 82, 73],
      [138, 83, 73],
      [166, 72, 63],
      [192, 59, 51],
      [214, 48, 41],
      [230, 35, 31],
      [238, 12, 11],
    ],
    arm: 47,
  },
  tonne: {
    rings: [
      [78, 10, 10],
      [80, 48, 43],
      [90, 67, 60],
      [112, 77, 69],
      [140, 80, 70],
      [172, 77, 67],
      [198, 69, 60],
      [216, 57, 49],
      [230, 40, 35],
      [238, 14, 12],
    ],
    arm: 57,
  },
  schmal: {
    rings: [
      [78, 10, 10],
      [80, 38, 34],
      [90, 51, 45],
      [112, 58, 51],
      [140, 57, 50],
      [170, 53, 46],
      [196, 49, 42],
      [216, 43, 37],
      [230, 33, 29],
      [238, 12, 11],
    ],
    arm: 42,
  },
  kugel: {
    rings: [
      [70, 10, 10],
      [72, 46, 42],
      [84, 78, 70],
      [108, 99, 89],
      [140, 104, 93],
      [172, 94, 84],
      [200, 73, 64],
      [218, 53, 46],
      [231, 36, 32],
      [238, 12, 11],
    ],
    arm: 56,
  },
};

export const TAILS = {
  keiner: null,
  busch: (kit) => {
    const line = [
      [0, 104, -44],
      [-40, 86, -94],
      [-98, 112, -100],
      [-122, 176, -86],
      [-104, 236, -74],
    ];
    kit.add(sweep(line, [13, 31, 42, 36, 4], { rows: 46, seg: 30 }), SLOT.fur, { kind: KIND.tail, along: along(line) });
  },
  katze: (kit) => {
    const line = [
      [0, 104, -50],
      [-38, 80, -92],
      [-86, 88, -96],
      [-108, 138, -84],
      [-96, 188, -78],
      [-122, 218, -74],
    ];
    kit.add(sweep(line, [11, 10.5, 10, 9.5, 9, 7.5], { rows: 60, seg: 16 }), SLOT.fur, {
      kind: KIND.tail,
      along: along(line),
    });
  },
  stummel: (kit) => {
    for (const [x, y, z, r] of [
      [0, 112, -76, 24],
      [-13, 122, -78, 15],
      [14, 121, -78, 15],
      [0, 98, -80, 16],
      [-12, 104, -88, 13],
      [13, 106, -88, 13],
      [0, 116, -94, 13],
    ])
      kit.add(ball(r, r, r, 18), SLOT.light, { shine: 0 }, { p: [x, y, z] });
  },
  drache: (kit) => {
    const line = [
      [0, 104, -40],
      [-6, 54, -96],
      [-58, 24, -130],
      [-122, 24, -112],
      [-160, 54, -82],
      [-162, 86, -66],
    ];
    kit.add(sweep(line, [38, 34, 26, 18, 10, 2], { rows: 56, seg: 24 }), SLOT.fur, {
      kind: KIND.tail,
      along: along(line),
    });
    const curve = new THREE.CatmullRomCurve3(
      line.map((p) => new THREE.Vector3(...p)),
      false,
      'centripetal',
    );
    for (let i = 0; i < 9; i += 1) {
      const t = 0.2 + i * 0.085;
      const p = curve.getPointAt(t);
      const size = 24 - i * 1.5;
      const r = [38, 34, 26, 18, 10, 2];
      const f = t * 5;
      const rad = r[Math.floor(f)] + (r[Math.min(5, Math.floor(f) + 1)] - r[Math.floor(f)]) * (f % 1);
      const tan = curve.getTangentAt(t);
      const g = plate(`M${-size * 0.6},4 L0,${-size} L${size * 0.6},4 Z`, 8, 2.6);
      put(g, { p: [p.x, p.y + rad - 5, p.z], r: [0, Math.atan2(-tan.z, tan.x) / RAD, 0] });
      kit.add(g, SLOT.mark, { shine: 0 });
    }
  },
  flosse: (kit) => {
    const line = [
      [0, 110, -44],
      [-26, 92, -92],
      [-80, 82, -108],
      [-132, 98, -96],
      [-166, 140, -78],
      [-174, 184, -64],
    ];
    kit.add(sweep(line, [24, 22, 18, 13, 8, 2.5], { rows: 40, seg: 18 }), SLOT.fur, {
      kind: KIND.tail,
      along: along(line),
    });
    const wide = (t) =>
      (18 + 26 * Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.8) *
      (1 + 0.05 * Math.sin(t * 46)) *
      (t > 0.92 ? 1 - (t - 0.92) * 8 : 1);
    kit.add(
      band(line, wide, 2.8, () => new THREE.Vector3(0.18, 1, 0), { rows: 64, seg: 12 }),
      SLOT.mark,
      { shine: 0.2 },
    );
  },
  ringel: (kit) => {
    const line = Array.from({ length: 22 }, (_, i) => {
      const a = i * 0.62;
      return [Math.cos(a) * (i ? 13 : 4) - 4, 116 + Math.sin(a) * 13 + i * 0.8, -60 - i * 2.2];
    });
    kit.add(sweep(line, [7.4, 6.8, 6, 2.6], { rows: 84, seg: 10 }), SLOT.fur, { kind: KIND.tail, along: along(line) });
  },
  federn: (kit) => {
    for (let i = -3; i <= 3; i += 1) {
      const a = i * 21 * RAD;
      const l = 78 - Math.abs(i) * 5;
      const d = [Math.sin(a), Math.cos(a) * 0.86 + 0.12, -0.62];
      const c = [d[0] * l * 0.62, 112 + d[1] * l * 0.62, -56 + d[2] * l * 0.62];
      kit.add(ball(15, l * 0.56, 5, 20), i % 2 ? SLOT.mark : SLOT.fur, { shine: 0.2 }, { p: c, r: [-32, 0, -i * 21] });
      kit.add(
        ball(8, 13, 5.6, 14),
        SLOT.light,
        { shine: 0 },
        { p: [d[0] * l * 0.98, 112 + d[1] * l * 0.98, -55 + d[2] * l * 0.98], r: [-32, 0, -i * 21] },
      );
    }
  },
};

/** Wings and shells. Wings are built for the viewer's right and mirrored. */
export const BACKS = {
  nichts: null,
  federn: {
    wing: (kit) => {
      // Three rows of feathers hang on one bent arm, the outer ones reach furthest.
      const arm = [
        [10, 184, -50],
        [30, 226, -54],
        [66, 252, -60],
        [104, 250, -68],
      ];
      const curve = new THREE.CatmullRomCurve3(
        arm.map((p) => new THREE.Vector3(...p)),
        false,
        'centripetal',
      );
      for (const [row, count, share, tone] of [
        [0, 9, 1, SLOT.light],
        [1, 8, 0.66, SLOT.fur],
        [2, 7, 0.36, SLOT.mark],
      ])
        for (let i = 0; i < count; i += 1) {
          const t = (i + 0.4) / (count - 0.4);
          const p = curve.getPointAt(Math.min(1, t));
          const a = (-98 + 92 * t ** 1.5) * RAD;
          const l = (54 + 50 * t) * share;
          kit.add(
            ball(l * 0.54, 10.5 - row, 3.6, 14),
            tone,
            { shine: 0.12 },
            {
              p: [p.x + Math.cos(a) * l * 0.48, p.y + Math.sin(a) * l * 0.48, p.z + row * 4 + i * 0.5],
              r: [0, 8, a / RAD],
            },
          );
        }
      kit.add(sweep(arm, [11, 10.5, 9, 4], { rows: 24, seg: 12 }), SLOT.fur, {}, { p: [0, 0, 9] });
    },
  },
  drache: {
    wing: (kit) => {
      const skin = plate(
        'M14,-182 C24,-224 52,-262 92,-282 C112,-264 132,-238 144,-206 C128,-214 114,-212 104,-198 C94,-208 80,-206 70,-190 C60,-196 44,-190 36,-172 Z',
        5,
        2,
      );
      kit.add(skin, SLOT.mark, { shine: 0.15 }, { p: [0, 0, -58], r: [0, 10, 0] });
      const bone = (points, r) =>
        kit.add(
          sweep(
            points.map(([x, y]) => [x, y, -55 - x * 0.17]),
            r,
            { rows: 20, seg: 10 },
          ),
          SLOT.fur,
        );
      bone(
        [
          [12, 178],
          [36, 236],
          [92, 284],
        ],
        [8, 6.4, 3.4],
      );
      bone(
        [
          [92, 284],
          [124, 254],
          [145, 206],
        ],
        [4, 3.4, 1.4],
      );
      bone(
        [
          [88, 280],
          [98, 240],
          [104, 198],
        ],
        [3.6, 3, 1.4],
      );
      bone(
        [
          [84, 276],
          [74, 232],
          [70, 190],
        ],
        [3.6, 3, 1.4],
      );
      kit.add(ball(6, 9, 6, 12), SLOT.horn, {}, { p: [94, 292, -72] });
    },
  },
  falter: {
    wing: (kit) => {
      const spot = (x, y, r, tone, z) =>
        kit.add(ball(r, r, 7.4, 18), tone, { shine: 0.2 }, { p: [x, y, z], r: [0, 12, 0] });
      kit.add(ball(62, 50, 4, 30), SLOT.mark, { shine: 0.2 }, { p: [78, 216, -66], r: [0, 12, 30] });
      kit.add(ball(49, 38, 6, 26), SLOT.light, { shine: 0.1 }, { p: [80, 217, -66.2], r: [0, 12, 30] });
      kit.add(ball(42, 38, 4, 26), SLOT.mark, { shine: 0.2 }, { p: [60, 142, -64], r: [0, 12, -26] });
      kit.add(ball(30, 27, 6, 22), SLOT.light, { shine: 0.1 }, { p: [62, 142, -64.2], r: [0, 12, -26] });
      spot(98, 228, 13, SLOT.mark, -69);
      spot(70, 140, 10, SLOT.mark, -65);
    },
  },
  panzer: {
    still: (kit) => {
      const c = [0, 158, -34];
      kit.add(ball(82, 88, 52, 36), SLOT.mark, { shine: 0.35 }, { p: c });
      kit.add(ring(1, 0.09, 48, 12), SLOT.horn, { shine: 0.2 }, { p: [0, 158, -40], s: [82, 88, 90] });
      for (const [x, y, s] of [
        [0, 0, 26],
        [0, 50, 22],
        [0, -50, 22],
        [44, 26, 21],
        [-44, 26, 21],
        [44, -26, 21],
        [-44, -26, 21],
      ]) {
        const z = -52 * Math.sqrt(Math.max(0, 1 - (x / 82) ** 2 - (y / 88) ** 2));
        const g = turned(
          [
            [0, 0],
            [s * 0.86, 0],
            [s * 0.7, 4.4],
            [0, 6],
          ],
          6,
        );
        put(g, { r: [-90, 0, 0] });
        const normal = new THREE.Vector3(x / 82 ** 2, y / 88 ** 2, z / 52 ** 2).normalize();
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), normal));
        g.translate(c[0] + x, c[1] + y, c[2] + z);
        kit.add(g, SLOT.horn, { shine: 0.2 });
      }
    },
  },
};

export const FEET = {
  pfote: (kit, s) => {
    kit.add(
      ball(26, 14.5, 34, 24),
      SLOT.fur,
      { kind: KIND.limb, along: 0.96 },
      { p: [s * 34, 14, 13], r: [0, s * 8, 0] },
    );
    for (const dx of [-15, 0, 15])
      kit.add(
        ball(9.4, 9, 10.5, 14),
        SLOT.fur,
        { kind: KIND.limb, along: 0.98 },
        { p: [s * 37 + dx, 9.6, 40 - Math.abs(dx) * 0.3] },
      );
  },
  krallen: (kit, s) => {
    kit.add(
      ball(28, 15, 35, 24),
      SLOT.fur,
      { kind: KIND.limb, along: 0.96 },
      { p: [s * 34, 14, 13], r: [0, s * 8, 0] },
    );
    for (const dx of [-16, 0, 16])
      kit.add(
        sweep(
          [
            [s * 37 + dx, 11, 36],
            [s * 37 + dx * 1.06, 10, 47],
            [s * 37 + dx * 1.1, 3, 54],
          ],
          [7, 5.6, 1],
          { rows: 10, seg: 10 },
        ),
        SLOT.horn,
      );
  },
  huf: (kit, s) => {
    kit.add(
      turned(
        [
          [0, 0],
          [25, 0],
          [25.5, 3],
          [21, 24],
          [0, 24],
        ],
        26,
      ),
      SLOT.claw,
      { shine: 0.4 },
      { p: [s * 32, 0, 5], s: [1, 1, 1.12] },
    );
    kit.add(ball(22, 11, 23, 20), SLOT.fur, { kind: KIND.limb, along: 0.8 }, { p: [s * 32, 27, 4] });
  },
  watschel: (kit, s) => {
    kit.add(
      plate(
        `M-14,16 C-20,-4 -34,-22 -36,-40 Q-24,-46 -15,-38 Q0,-54 15,-38 Q24,-46 36,-40 C34,-22 20,-4 14,16 Z`,
        9,
        3.4,
      ),
      SLOT.horn,
      {},
      { p: [s * 34, 6, 10], r: [-90, 0, s * -10], s: [0.94, 0.94, 1] },
    );
    kit.parts.at(-1).computeVertexNormals();
    kit.add(limb([s * 32, 10, 4], [s * 32, 30, 0], 11, 9, 12), SLOT.horn);
  },
};

export const tuft = (r, l) => {
  const cone = new THREE.ConeGeometry(r, l, 9, 1);
  cone.deleteAttribute('uv');
  cone.translate(0, l / 2, 0);
  put(cone, { s: [1, 1, 0.55] });
  return cone;
};
