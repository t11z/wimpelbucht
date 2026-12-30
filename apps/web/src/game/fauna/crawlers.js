/* Whoever lives in the sand and answers when one knocks. Everybody lies at y = 0 and looks to +z. */

import { tube } from '../../figures/gigi.js';
import { ball, grid, limb, plate, ring, sweep } from '../../kit.js';
import { eye, eyes, laugh, MOUTH, mound, smile, spike, spread, TAU, V } from './parts.js';

const SAND = ['#F0D9A4', '#D2B478', 0.05];
const FLESH = ['#FFC9A8', '#E39C7E', 0.4];

/**
 * One half of a shell. It is hinged at the origin and opens to +z; the outline is a circle or an egg.
 * reach(a): how far its rim is from the hinge, a = 0 straight ahead. ribs: how many, and how deep.
 */
const valve = (
  reach,
  high,
  { ribs = 0, deep = 0, wide = 1.45, s0 = 0, s1 = 1, out = 0, seg = 44, rows = 12, peak = 0.62, inside = false } = {},
) =>
  grid(
    (u, v) => {
      const b = -wide + 2 * wide * u;
      const s = s0 + (s1 - s0) * (1 - v);
      const r = reach(b) * s;
      const rib = ribs ? deep * Math.cos(b * ribs) * Math.sin(Math.PI * Math.min(1, s * 0.52)) : 0;
      const h =
        high * Math.sin(Math.PI * Math.min(1, Math.max(0, s ** peak))) ** 0.72 * Math.cos((b / wide) * 1.25) ** 0.5;
      return V(
        Math.sin(b) * (r + rib * 0.5),
        Math.max(0, h) + rib + (typeof out === 'function' ? out(s) : out),
        Math.cos(b) * (r + rib * 0.5),
      );
    },
    seg,
    rows,
    { inside },
  );
/** How far a circle of radius r reaches from a point on its rim. */
const chord =
  (r, k = 1) =>
  (b) =>
    2 * r * Math.max(0.12, Math.cos(b * 0.86)) * k;

export const CRAWLERS = {
  cockle(m) {
    const bands = [
      [0, 0.36, ['#D98A5A', '#B0663C', 0.3]],
      [0.36, 0.56, ['#FFF0D2', '#DEC79C', 0.3]],
      [0.56, 0.8, ['#E9A270', '#C07A4C', 0.3]],
      [0.8, 1, ['#FFF0D2', '#DEC79C', 0.3]],
    ];
    const reach = chord(0.108);
    const pearly = ['#FFE3D8', '#E6BEB2', 0.3];
    const lid = m.part([0, 0.052, -0.108]);
    const under = (g) => g.rotateZ(Math.PI).translate(0, 0.052, -0.108);
    for (const [s0, s1, tone] of bands) {
      lid.kit.add(valve(reach, 0.078, { ribs: 12, deep: 0.006, s0, s1, rows: 4, seg: 72 }), tone);
      m.kit.add(under(valve(reach, 0.05, { ribs: 12, deep: 0.006, s0, s1, rows: 4, seg: 72 })), tone);
    }
    // The inside of both, and somebody who is at home.
    lid.kit.add(valve(reach, 0.078, { ribs: 12, deep: 0.006, out: -0.0035, rows: 7, seg: 48, inside: true }), pearly);
    m.kit.add(
      under(valve(reach, 0.05, { ribs: 12, deep: 0.006, out: -0.0035, rows: 7, seg: 48, inside: true })),
      pearly,
    );
    m.kit
      .add(ball(0.07, 0.062, 0.04, 18), ['#E8AD98', '#C48674', 0.2], { p: [0, 0.066, -0.066] })
      .add(ball(0.078, 0.04, 0.07, 24), FLESH, { p: [0, 0.05, 0.006] });
    eyes(m.kit, [0.03, 0.09, 0.034], 0.0235, [0.14, 0.08, 1]);
    smile(m.kit, [0, 0.063, 0.0735], 0.018, 0.008, 0.0034, MOUTH, 0.006);
    lid.pivot.rotation.x = -0.86;
    return ({ t, wild = 0 }) => {
      lid.pivot.rotation.x = -0.86 + 0.05 * Math.sin(t * 1.4) + wild * 0.2 * Math.sin(t * 15);
    };
  },

  mussel(m) {
    const SHELL = ['#4C5C9E', '#2E3A70', 1];
    const EDGE = ['#8FA3DC', '#6478B4', 0.6];
    const long = (b) => 0.225 * Math.max(0.1, Math.cos(b * 1.02) ** 0.9);
    // It stands on its tip, open like a book, and beams.
    const both = [-1, 1].map((s) => {
      const half = m.part([s * 0.002, 0.0, -0.05]);
      const stand = (g) =>
        g
          .rotateZ((-s * Math.PI) / 2)
          .rotateX(-Math.PI / 2 + 0.1)
          .translate(0, 0, 0.052);
      for (const [s0, s1, tone] of [
        [0, 0.8, SHELL],
        [0.8, 0.92, EDGE],
        [0.92, 1, SHELL],
      ])
        half.kit.add(stand(valve(long, 0.05, { s0, s1, wide: 1.2, rows: s0 ? 3 : 12, seg: 28, peak: 0.7 })), tone);
      half.kit.add(stand(valve(long, 0.05, { out: -0.003, wide: 1.2, rows: 10, seg: 26, peak: 0.7, inside: true })), [
        '#DCE6FF',
        '#AEBBE6',
        0.6,
      ]);
      half.pivot.rotation.y = s * 0.9;
      return [s, half.pivot];
    });
    m.kit.add(ball(0.05, 0.08, 0.036, 24), ['#FFA95E', '#DE8138', 0.4], { p: [0, 0.122, -0.006] });
    eyes(m.kit, [0.0225, 0.152, 0.021], 0.0205, [0.14, 0.04, 1]);
    laugh(m.kit, [0, 0.12, 0.0305], 0.0215, 0.026, 8);
    m.kit.add(
      mound((a) => 0.09 + 0.012 * Math.cos(a * 3), 0.028, { seg: 30, rows: 5 }),
      SAND,
      { p: [0, -0.002, -0.02] },
    );
    return ({ t, wild = 0 }) => {
      for (const [s, pivot] of both)
        pivot.rotation.y = s * (0.9 + 0.05 * Math.sin(t * 1.7) + wild * 0.24 * Math.sin(t * 14));
    };
  },

  starfish(m) {
    const SKIN = ['#FF9450', '#D9682E', 0.3];
    const LIGHT = ['#FFD0A0', '#E0A06C', 0.3];
    const star =
      (k = 1) =>
      (a) =>
        k * (0.068 + 0.132 * ((1 + Math.cos(5 * (a - Math.PI))) / 2) ** 1.7);
    m.kit
      .add(mound(star(), 0.056, { seg: 90, rows: 9 }), SKIN)
      .add(mound(star(1.02), 0.012, { seg: 90, rows: 3 }), LIGHT);
    // Warts in rows, as on every arm.
    for (let i = 0; i < 5; i += 1) {
      const a = Math.PI + (i / 5) * TAU;
      for (let j = 0; j < 5; j += 1) {
        const r = 0.082 + j * 0.0225;
        const h = 0.056 * Math.sqrt(Math.max(0.02, 1 - (r / 0.2) ** 2));
        m.kit.add(ball(0.0078 - j * 0.0008, 0.0062, 0.0078 - j * 0.0008, 8), LIGHT, {
          p: [Math.sin(a) * r, h, Math.cos(a) * r],
        });
        if (j < 3)
          for (const s of [-1, 1])
            m.kit.add(ball(0.0045, 0.004, 0.0045, 7), LIGHT, {
              p: [Math.sin(a) * r + Math.cos(a) * s * 0.0165, h - 0.005, Math.cos(a) * r - Math.sin(a) * s * 0.0165],
            });
      }
    }
    eyes(m.kit, [0.027, 0.054, -0.006], 0.0235, [0.08, 1, 0.42]);
    m.kit.add(
      sweep(
        [
          [-0.022, 0.0535, 0.031],
          [-0.011, 0.0525, 0.0405],
          [0, 0.052, 0.0435],
          [0.011, 0.0525, 0.0405],
          [0.022, 0.0535, 0.031],
        ],
        0.0034,
        { rows: 14, seg: 6 },
      ),
      MOUTH,
    );
    for (const s of [-1, 1])
      m.kit.add(ball(0.0105, 0.0035, 0.0075, 10), ['#FF7F6A', '#DB5C4C'], { p: [s * 0.0445, 0.0495, 0.024] });
    return ({ t, wild = 0 }) => {
      m.group.rotation.y = (0.05 + wild * 0.3) * Math.sin(t * (1.5 + wild * 8));
      m.group.rotation.z = wild * 0.12 * Math.sin(t * 12);
    };
  },

  crab(m) {
    const SHELL = ['#5F9E62', '#3F7549', 0.5];
    const DEEP = ['#F29B52', '#CC6E2E', 0.4];
    const PALE = ['#93C67E', '#679B5C', 0.3];
    const y = 0.052;
    const wide = (k) => (a) =>
      (k * (0.128 + 0.006 * Math.cos(a * 16) * Math.max(0, Math.cos(a)))) / Math.hypot(Math.sin(a), Math.cos(a) / 0.7);
    m.kit
      .add(mound(wide(1), 0.062, { seg: 60, rows: 9 }), SHELL, { p: [0, y, 0] })
      .add(mound(wide(0.98), 0.034, { seg: 40, rows: 5 }).rotateZ(Math.PI), ['#F1E3B4', '#CDBA84', 0.3], {
        p: [0, y + 0.002, 0],
      });
    for (const [x, z, r] of [
      [0.05, -0.012, 0.01],
      [-0.046, 0.0, 0.011],
      [0.006, -0.04, 0.012],
      [0.078, 0.018, 0.0075],
      [-0.08, 0.02, 0.0075],
      [0.012, 0.022, 0.0075],
    ])
      m.kit.add(ball(r, 0.0045, r, 10), PALE, {
        p: [x, y + 0.0615 * Math.sqrt(Math.max(0.05, 1 - (x / 0.128) ** 2 - (z / 0.09) ** 2)), z],
      });
    for (const s of [-1, 1]) {
      m.kit.add(limb([s * 0.03, y + 0.03, 0.072], [s * 0.036, y + 0.078, 0.086], 0.0085, 0.0078, 9), SHELL);
      eye(m.kit, [s * 0.037, y + 0.094, 0.088], 0.024, [s * 0.14, 0.02, 1], { lid: SHELL, shut: 0.12 });
    }
    smile(m.kit, [0, y + 0.012, 0.0885], 0.02, 0.008, 0.0034, MOUTH, 0.006);
    const claws = [-1, 1].map((s) => {
      const claw = m.part([s * 0.106, y + 0.006, 0.052]);
      const big = s > 0 ? 1.16 : 0.92;
      claw.kit.add(
        sweep(
          [
            [0, 0, 0],
            [s * 0.05, 0.004, 0.026],
            [s * 0.066, 0.034, 0.062],
          ],
          [0.0155, 0.0145, 0.016],
          { rows: 14, seg: 11 },
        ),
        SHELL,
      );
      claw.kit.add(ball(0.034 * big, 0.039 * big, 0.027 * big, 18), SHELL, {
        p: [s * 0.068, 0.062, 0.078],
        r: [0, 0, s * 12],
      });
      const nip = (d) => plate(d, 0.022 * big, 0.007, 7);
      claw.kit.add(
        nip('M-0.02,0.004 C-0.036,-0.03 -0.022,-0.062 0.008,-0.07 C-0.004,-0.05 -0.004,-0.024 0.01,0 Z'),
        DEEP,
        { p: [s * 0.058, 0.092, 0.08], s: [s * big, big, 1], r: [0, 0, s * 6] },
      );
      claw.kit.add(
        nip('M0.024,0.006 C0.036,-0.014 0.034,-0.042 0.018,-0.056 C0.018,-0.036 0.012,-0.018 0,-0.004 Z'),
        DEEP,
        { p: [s * 0.062, 0.092, 0.08], s: [s * big, big, 1], r: [0, 0, s * 6] },
      );
      return [s, claw.pivot];
    });
    const walk = [];
    for (const s of [-1, 1])
      [0.035, 0.005, -0.026, -0.054].forEach((z, i) => {
        const leg = m.part([s * (0.108 - Math.abs(z) * 0.3), y - 0.002, z]);
        const back = -0.02 - i * 0.022;
        leg.kit.add(
          sweep(
            [
              [0, 0, 0],
              [s * 0.052, 0.034, back * 0.4],
              [s * 0.084, 0.004, back * 0.8],
              [s * 0.1, -y + 0.003, back],
            ],
            [0.0115, 0.0105, 0.0078, 0.0036],
            { rows: 16, seg: 8 },
          ),
          i % 2 ? SHELL : PALE,
        );
        walk.push([s, i, leg.pivot]);
      });
    return ({ t, wild = 0 }) => {
      for (const [s, pivot] of claws)
        pivot.rotation.z = s * (0.1 * Math.sin(t * 1.9 + s) + wild * 0.5 * (0.5 + 0.5 * Math.sin(t * 13 + s * 1.4)));
      for (const [s, i, pivot] of walk) pivot.rotation.z = s * 0.1 * wild * Math.sin(t * 18 + i * 1.7);
      m.group.position.x = wild * 0.05 * Math.sin(t * 7);
    };
  },

  hermit(m) {
    const SHELL = ['#E9C9A0', '#C09A6C', 0.4];
    const STRIPE = ['#C9744E', '#9E5236', 0.4];
    const BODY = ['#F2704E', '#C64C36', 0.5];
    // A whelk, lying on its side with the point to the back.
    const turns = 3.6;
    const axis = V(0.34, 0.42, -0.84).normalize();
    const side = V(0, 1, 0).cross(axis).normalize();
    const up = axis.clone().cross(side).normalize();
    const mid = V(-0.004, 0.088, -0.012);
    const coil = (t) => {
      const k = 1 - t;
      const a = t * turns * TAU - 0.9;
      return {
        c: mid
          .clone()
          .addScaledVector(axis, 0.0 + 0.175 * (1 - k ** 1.35))
          .addScaledVector(side, Math.cos(a) * 0.036 * k)
          .addScaledVector(up, Math.sin(a) * 0.036 * k),
        r: 0.056 * k ** 0.86 + 0.0025,
        out: side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)),
      };
    };
    for (const [tone, a0, a1, out, seg] of [
      [SHELL, 0, TAU, 0, 16],
      [STRIPE, -0.42, 0.1, 0.0014, 5],
    ])
      m.kit.add(
        grid(
          (u, v) => {
            const { c, r, out: o } = coil(v * 0.985);
            const a = a0 + (a1 - a0) * u;
            return c.addScaledVector(o, Math.cos(a) * (r + out)).addScaledVector(axis, Math.sin(a) * (r + out));
          },
          seg,
          104,
          { inside: true },
        ),
        tone,
      );
    m.kit.add(ring(0.045, 0.0125, 26, 9), SHELL, { p: [-0.006, 0.064, 0.05], r: [-14, 0, 0], s: [1.08, 1, 1] });
    m.kit.add(ball(0.042, 0.04, 0.044, 20), BODY, { p: [-0.006, 0.062, 0.066] });
    for (const s of [-1, 1]) {
      m.kit.add(limb([-0.006 + s * 0.018, 0.09, 0.096], [-0.006 + s * 0.026, 0.128, 0.108], 0.0068, 0.0062, 8), BODY);
      eye(m.kit, [-0.006 + s * 0.027, 0.142, 0.11], 0.0195, [s * 0.14, 0.0, 1]);
      m.kit.add(
        sweep(
          [
            [-0.006 + s * 0.011, 0.078, 0.106],
            [s * 0.034, 0.108, 0.15],
            [s * 0.082, 0.118, 0.17],
          ],
          [0.0032, 0.0026, 0.0018],
          { rows: 14, seg: 5 },
        ),
        BODY,
      );
    }
    smile(m.kit, [-0.006, 0.066, 0.1095], 0.014, 0.0065, 0.003, MOUTH, 0.005);
    const claws = [-1, 1].map((s) => {
      const claw = m.part([s * 0.034, 0.046, 0.08]);
      const big = s < 0 ? 1.12 : 0.8;
      claw.kit.add(
        sweep(
          [
            [0, 0, 0],
            [s * 0.034, -0.014, 0.022],
            [s * 0.046, -0.012, 0.05],
          ],
          [0.0125, 0.012, 0.0135],
          { rows: 12, seg: 10 },
        ),
        BODY,
      );
      claw.kit.add(ball(0.024 * big, 0.027 * big, 0.026 * big, 16), BODY, { p: [s * 0.05, -0.006, 0.066] });
      claw.kit.add(
        plate(
          'M-0.016,0.002 C-0.026,-0.02 -0.016,-0.044 0.004,-0.05 C-0.004,-0.036 -0.004,-0.016 0.006,0 Z',
          0.018,
          0.006,
          6,
        ),
        BODY,
        { p: [s * 0.043, 0.014, 0.07], s: [s * big, big, 1], r: [22, 0, 0] },
      );
      claw.kit.add(
        plate(
          'M0.016,0.004 C0.025,-0.01 0.024,-0.03 0.012,-0.04 C0.012,-0.026 0.008,-0.012 0,-0.002 Z',
          0.018,
          0.006,
          6,
        ),
        BODY,
        { p: [s * 0.047, 0.014, 0.07], s: [s * big, big, 1], r: [22, 0, 0] },
      );
      return [s, claw.pivot];
    });
    for (const s of [-1, 1])
      for (const [z, far] of [
        [0.066, 0.088],
        [0.046, 0.1],
      ])
        m.kit.add(
          sweep(
            [
              [s * 0.03, 0.042, z],
              [s * far * 0.7, 0.052, z + 0.008],
              [s * far, 0.003, z + 0.012],
            ],
            [0.009, 0.0078, 0.0036],
            { rows: 13, seg: 7 },
          ),
          BODY,
        );
    return ({ t, wild = 0 }) => {
      for (const [s, pivot] of claws)
        pivot.rotation.x = -0.1 * Math.sin(t * 2.1 + s) - wild * 0.6 * (0.5 + 0.5 * Math.sin(t * 13 + s));
      m.group.rotation.z = 0.04 * Math.sin(t * 1.4) + wild * 0.08 * Math.sin(t * 15);
    };
  },

  lugworm(m) {
    const SKIN = ['#E08A86', '#B7605F', 0.5];
    const GILL = ['#F2503F', '#C2342F', 0.3];
    // His early work: a heap of curls in the sand.
    m.kit.add(
      mound((a) => 0.15 + 0.012 * Math.cos(a * 3 + 1), 0.02, { seg: 34, rows: 4 }),
      SAND,
      { p: [0.06, -0.002, 0] },
    );
    const rope = [];
    for (let i = 0; i < 46; i += 1) {
      const k = i / 45;
      const a = i * 0.86;
      rope.push([
        0.128 + Math.sin(a) * 0.05 * (1 - k * 0.72),
        0.024 + k * 0.066,
        0.01 + Math.cos(a) * 0.05 * (1 - k * 0.72),
      ]);
    }
    m.kit.add(sweep(rope, 0.0125, { rows: 190, seg: 8 }), ['#E2C78E', '#BF9F63', 0.05]);
    // The artist himself, half out of his hole.
    m.kit.add(ring(0.036, 0.0125, 22, 7).rotateX(Math.PI / 2), SAND, { p: [-0.05, 0.016, -0.006] });
    const body = m.part([-0.05, 0.012, -0.006]);
    const skin = tube(
      [
        [0, -0.02, 0],
        [-0.002, 0.066, -0.012],
        [0.004, 0.132, 0.002],
        [0.012, 0.17, 0.036],
        [0.016, 0.18, 0.07],
      ],
      [0.024, 0.026, 0.0275, 0.0285, 0.021],
      V(0, 0, 1),
    );
    body.kit.add(
      grid(
        (u, v) => skin(u * TAU, v, 0.0022 * Math.cos(v * 74) - (v > 0.97 ? 0.01 * ((v - 0.97) / 0.03) ** 2 : 0)),
        20,
        70,
      ),
      SKIN,
    );
    body.kit.add(ball(0.0215, 0.0215, 0.016, 16), SKIN, { p: [0.0165, 0.18, 0.07] });
    for (const t of [0.24, 0.36, 0.48, 0.6])
      for (const s of [-1, 1])
        for (const d of [-0.3, 0, 0.3]) {
          const p = skin(s * 1.9 + d, t, 0);
          const q = skin(s * 1.9 + d * 1.6, t + 0.02, 0.022);
          body.kit.add(limb(p.toArray(), q.toArray(), 0.0044, 0.0028, 5), GILL);
        }
    for (const s of [-1, 1])
      eye(body.kit, [0.0145 + s * 0.0185, 0.2, 0.068], 0.0185, [s * 0.16, 0.0, 1], { lid: SKIN, shut: 0.44 });
    body.kit.add(
      sweep(
        [
          [-0.002, 0.1735, 0.0835],
          [0.016, 0.1675, 0.0885],
          [0.033, 0.176, 0.0835],
        ],
        0.003,
        { rows: 10, seg: 6 },
      ),
      MOUTH,
    );
    return ({ t, wild = 0 }) => {
      body.pivot.rotation.z = 0.08 * Math.sin(t * 1.3) + wild * 0.18 * Math.sin(t * 9);
      body.pivot.rotation.x = 0.06 * Math.sin(t * 0.9 + 1);
    };
  },

  urchin(m) {
    const BODY = ['#8E5CC0', '#643C96', 0.5];
    const SPINE = [
      ['#A878DA', '#7C50B4', 0.4],
      ['#7A4AB0', '#573388', 0.4],
    ];
    const R = 0.082;
    const y = 0.078;
    m.kit.add(ball(R, R * 0.9, R, 26), BODY, { p: [0, y, 0] });
    // Combed, with a parting. It took all morning.
    let n = 0;
    for (const [dx, dy, dz] of spread(170)) {
      if (dy < -0.62) continue;
      const face = dz > 0.42 && dy < 0.56 && Math.abs(dx) < 0.74;
      if (face) continue;
      const part = dx - 0.2;
      const s = Math.sign(part) || 1;
      if (Math.abs(part) < 0.05 && dy > 0.3) continue;
      const flat = Math.max(0, dy) ** 0.8;
      const way = [dx * 0.8 + s * 1.0 * flat, dy * (1 - 0.62 * flat) - 0.16, dz * 0.8 + 0.1 * flat];
      m.kit.add(
        spike([dx * R * 0.94, y + dy * R * 0.84, dz * R * 0.94], way, 0.062 + (0.01 * ((n * 7) % 3)) / 2, 0.0078, 5),
        SPINE[n % 2],
      );
      n += 1;
    }
    eyes(m.kit, [0.03, y + 0.016, 0.066], 0.0245, [0.16, 0.04, 1]);
    smile(m.kit, [0, y - 0.018, 0.0815], 0.02, 0.009, 0.0034, MOUTH, 0.006);
    return ({ t, wild = 0 }) => {
      m.group.rotation.y = 0.12 * Math.sin(t * 0.8) + wild * 0.3 * Math.sin(t * 9);
      m.group.scale.setScalar(1 + wild * 0.05 * Math.sin(t * 16));
    };
  },

  oyster(m) {
    const SHELL = ['#A9A3B4', '#7F7890', 0.2];
    const EDGE = ['#CFCAD8', '#A29CB2', 0.2];
    const PEARL = ['#FFFDFB', '#CFC3E6', 1];
    const reach = (b) =>
      0.235 * Math.max(0.12, Math.cos(b * 0.82)) * (1 + 0.05 * Math.sin(b * 5.3 + 0.6) + 0.035 * Math.sin(b * 11));
    const lid = m.part([0, 0.05, -0.118]);
    const under = (g) => g.rotateZ(Math.PI).translate(0, 0.05, -0.118);
    // Rough on the outside, in layers, ...
    const step = (s1, high) => (s) => high * Math.min(1, Math.max(0, (s1 - s) / 0.035));
    for (const [s0, s1, up, tone] of [
      [0, 0.44, 0.013, SHELL],
      [0.43, 0.66, 0.009, EDGE],
      [0.65, 0.85, 0.005, SHELL],
      [0.84, 1, 0, EDGE],
    ]) {
      lid.kit.add(valve(reach, 0.044, { s0, s1, out: step(s1, up), rows: 5, seg: 40, wide: 1.5 }), tone);
      m.kit.add(under(valve(reach, 0.034, { s0, s1, out: step(s1, up), rows: 5, seg: 40, wide: 1.5 })), tone);
    }
    // ... and quite another matter inside.
    const inner = ['#FFE4F0', '#DDBBD6', 0.7];
    lid.kit.add(valve(reach, 0.044, { out: -0.004, rows: 8, seg: 40, wide: 1.5, inside: true }), inner);
    m.kit.add(under(valve(reach, 0.034, { out: -0.004, rows: 8, seg: 40, wide: 1.5, inside: true })), inner);
    m.kit
      .add(ball(0.066, 0.056, 0.034, 18), ['#C3A2BC', '#9C7E98', 0.4], { p: [0, 0.06, -0.082] })
      .add(ball(0.07, 0.042, 0.056, 24), ['#D7BECF', '#B096AC', 0.6], { p: [-0.014, 0.05, -0.02] });
    eyes(m.kit, [0.029, 0.094, 0.004], 0.0235, [0.3, -0.06, 1], { lid: ['#B996B0', '#94748E', 0.4], shut: 0.44 });
    smile(m.kit, [-0.01, 0.062, 0.0345], 0.0175, 0.0065, 0.0032, MOUTH, 0.006);
    m.kit.add(ball(0.0275, 0.0275, 0.0275, 20), PEARL, { p: [0.062, 0.052, 0.046] });
    lid.pivot.rotation.x = -0.98;
    return ({ t, wild = 0 }) => {
      lid.pivot.rotation.x = -0.98 + 0.04 * Math.sin(t * 1.1) - wild * 0.14 * Math.sin(t * 13);
    };
  },
};
