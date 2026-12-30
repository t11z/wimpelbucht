/* Whoever flies, hops and crawls about the meadow, the flowers and the lamp. Everybody stands at y = 0 and looks to +z. */
import * as THREE from 'three';
import { ball, grid, limb, plate, put, ring, sweep, turned } from '../../kit.js';
import { eye, eyes, fluff, INK, laugh, legs, MOUTH, mound, RAD, smile, spike, TAU, V, WHITE } from './parts.js';

const BLACK = ['#38324E', '#241F38', 0.5];
const CREAM = ['#FFF6E4', '#E2D2BC', 0.3];

/** A wing that lies flat: x outwards, up in the drawing is to the front. Thicker layers show on both sides. */
const leaf = (path, thick, seg = 8) => plate(path, thick, thick * 0.3, seg).rotateX(Math.PI / 2);
const disc = (x, z, r, thick, seg = 18, k = 1) =>
  turned(
    [
      [0.0001, -thick / 2],
      [r * 0.93, -thick / 2],
      [r, 0],
      [r * 0.93, thick / 2],
      [0.0001, thick / 2],
    ],
    seg,
  )
    .scale(k, 1, 1)
    .translate(x, 0, z);
/**
 * Two pairs of wings that beat. draw(kit, front) draws one wing at the right; rest: how far they stand up, in degrees.
 * Every wing is a joint at the body.
 */
function wings(m, { at: [x, y, z], hind = 0.02, draw, rest = 18, beat = 62, pace = 13 }) {
  const all = [];
  for (const s of [-1, 1])
    for (const front of [true, false]) {
      const wing = m.part([s * x, y + (front ? 0.003 : -0.003), z - (front ? 0 : hind)]);
      const mirrored = {
        add: (g, tone) => {
          wing.kit.add(s < 0 ? put(g, { s: [-1, 1, 1] }) : g, tone);
          return mirrored;
        },
      };
      draw(mirrored, front);
      all.push([s, front, wing.pivot]);
    }
  return ({ t, wild = 0 }) => {
    const k = wild > 0.02 ? 0.5 + 0.5 * Math.sin(t * (pace + wild * 12)) : 0.5 + 0.5 * Math.sin(t * 1.5);
    for (const [s, front, pivot] of all)
      pivot.rotation.z = s * (rest + (front ? 0 : -5) + k * (wild > 0.02 ? beat : 16)) * RAD;
  };
}
const feelers = (kit, [x, y, z], [dx, dy, dz], tone, knob = 0.0075, r = 0.0028) => {
  for (const s of [-1, 1]) {
    kit.add(
      sweep(
        [
          [s * x, y, z],
          [s * (x + dx * 0.35), y + dy * 0.62, z + dz * 0.4],
          [s * (x + dx), y + dy, z + dz],
        ],
        r,
        { rows: 10, seg: 5 },
      ),
      tone,
    );
    if (knob) kit.add(ball(knob, knob, knob, 8), tone, { p: [s * (x + dx), y + dy, z + dz] });
  }
};
const six = (kit, y, z, wide, tone, r = 0.004) => {
  for (const [dz, k] of [
    [0.03, 0.9],
    [0, 1.1],
    [-0.032, 1],
  ])
    legs(
      kit,
      [
        [0.012, y, z + dz * 0.6],
        [wide * k * 0.66, y + 0.012, z + dz * 1.3],
        [wide * k, 0.002, z + dz * 2],
      ],
      r,
      tone,
      5,
      8,
    );
};

export const FLYERS = {
  brimstone(m) {
    const YELLOW = ['#FFEB55', '#E2B62C', 0.3];
    const VEIN = ['#EBC63A', '#C99F22'];
    const live = wings(m, {
      at: [0.011, 0.05, 0.022],
      hind: 0.03,
      draw(kit, front) {
        if (front) {
          kit.add(
            leaf(
              'M0,0.008 C0.03,-0.07 0.1,-0.132 0.186,-0.128 C0.172,-0.098 0.178,-0.05 0.152,0.004 C0.1,0.028 0.04,0.024 0,0.018 Z',
              0.007,
            ),
            YELLOW,
          );
          for (const [x, z] of [
            [0.166, 0.108],
            [0.156, 0.056],
            [0.13, 0.012],
          ])
            kit.add(limb([0.012, 0, 0], [x, 0, z], 0.0045, 0.0042, 5), VEIN);
          kit.add(disc(0.088, 0.052, 0.012, 0.0125, 12), ['#F59A36', '#D97820', 0.3]);
        } else {
          kit.add(
            leaf(
              'M0,-0.008 C0.05,-0.028 0.112,-0.024 0.142,0.014 C0.142,0.044 0.128,0.056 0.122,0.096 C0.082,0.12 0.034,0.09 0,0.02 Z',
              0.007,
            ),
            YELLOW,
          );
          for (const [x, z] of [
            [0.128, -0.026],
            [0.108, -0.084],
            [0.05, -0.082],
          ])
            kit.add(limb([0.01, 0, -0.006], [x, 0, z], 0.0045, 0.0042, 5), VEIN);
          kit.add(disc(0.072, -0.03, 0.01, 0.0125, 12), ['#F59A36', '#D97820', 0.3]);
        }
      },
    });
    m.kit.add(
      sweep(
        [
          [0, 0.045, -0.085],
          [0, 0.047, -0.03],
          [0, 0.05, 0.02],
          [0, 0.052, 0.05],
        ],
        [0.008, 0.0145, 0.0185, 0.014],
        { rows: 16, seg: 12 },
      ),
      ['#F4EDC8', '#CFC08A', 0.2],
    );
    m.kit.add(ball(0.0265, 0.0245, 0.0245, 16), ['#F4EDC8', '#CFC08A', 0.2], { p: [0, 0.058, 0.066] });
    eyes(m.kit, [0.017, 0.063, 0.08], 0.0165, [0.3, 0.12, 1]);
    smile(m.kit, [0, 0.0475, 0.0895], 0.0085, 0.004, 0.0021, MOUTH, 0.004);
    feelers(m.kit, [0.009, 0.077, 0.07], [0.03, 0.05, 0.034], ['#C9A23A', '#A5802A']);
    six(m.kit, 0.04, 0.02, 0.036, ['#C9A23A', '#A5802A'], 0.0026);
    return live;
  },

  bumblebee(m) {
    const YELLOW = ['#FFD042', '#E2A223', 0.2];
    const y = 0.084;
    m.kit.add(fluff(0.074, 0.071, 0.071, { around: 10, up: 7, much: 0.06 }), BLACK, { p: [0, y + 0.004, -0.062] });
    m.kit.add(fluff(0.0755, 0.0715, 0.03, { around: 12, up: 5, much: 0.07, seg: 40, rows: 18 }), YELLOW, {
      p: [0, y + 0.004, -0.048],
    });
    m.kit.add(fluff(0.05, 0.05, 0.032, { around: 9, up: 5, much: 0.09, seg: 34, rows: 16 }), WHITE, {
      p: [0, y - 0.002, -0.115],
    });
    m.kit.add(fluff(0.062, 0.06, 0.05, { around: 9, up: 6, much: 0.06, seg: 36, rows: 22 }), BLACK, {
      p: [0, y, 0.022],
    });
    m.kit.add(fluff(0.0635, 0.061, 0.024, { around: 12, up: 5, much: 0.09, seg: 40, rows: 16 }), YELLOW, {
      p: [0, y + 0.004, 0.048],
    });
    m.kit.add(ball(0.044, 0.041, 0.034, 22), BLACK, { p: [0, y - 0.004, 0.08] });
    eyes(m.kit, [0.024, y + 0.004, 0.099], 0.0185, [0.22, 0.02, 1]);
    smile(m.kit, [0, y - 0.0195, 0.1115], 0.011, 0.006, 0.0025, ['#FFB9A6', '#E09280'], 0.004);
    for (const s of [-1, 1])
      m.kit.add(
        sweep(
          [
            [s * 0.014, y + 0.03, 0.092],
            [s * 0.022, y + 0.062, 0.1],
            [s * 0.042, y + 0.07, 0.122],
          ],
          [0.0038, 0.0038, 0.0048],
          { rows: 12, seg: 6 },
        ),
        BLACK,
      );
    six(m.kit, 0.036, 0.0, 0.058, BLACK, 0.0052);
    return wings(m, {
      at: [0.024, y + 0.055, 0.022],
      hind: 0.026,
      rest: 26,
      beat: 40,
      pace: 40,
      draw(kit, front) {
        const film = ['#E6F4FF', '#B4D2EE', 0.7];
        if (front)
          kit.add(
            leaf(
              'M0,0 C0.03,-0.03 0.1,-0.03 0.122,0.006 C0.124,0.03 0.1,0.044 0.07,0.038 C0.04,0.034 0.012,0.02 0,0.01 Z',
              0.005,
            ),
            film,
          );
        else
          kit.add(leaf('M0,0 C0.03,-0.012 0.07,-0.004 0.08,0.018 C0.076,0.042 0.05,0.044 0.03,0.034 Z', 0.005), film);
        for (const [x, z] of front
          ? [
              [0.104, 0.008],
              [0.094, -0.022],
            ]
          : [[0.06, -0.022]])
          kit.add(limb([0.008, 0, -0.002], [x, 0, z], 0.0032, 0.0026, 5), ['#9DBFE0', '#7DA2C8']);
      },
    });
  },

  ladybird(m) {
    const RED = ['#F2463E', '#BE2B36', 0.8];
    const egg = (k) => (a) => (k * 0.104) / Math.hypot(Math.sin(a) / 0.98, Math.cos(a) / 1.08);
    m.kit.add(mound(egg(0.97), 0.05, { seg: 32, rows: 6 }), BLACK, { p: [0, 0.016, -0.02] });
    // Two wing cases with a seam between them.
    const shell = (s) =>
      grid(
        (u, v) => {
          const a = Math.PI + s * (0.02 + u * (Math.PI - 0.5));
          const q = (v * Math.PI) / 2;
          const r = egg(1.03)(a) * Math.cos(q);
          return V(Math.sin(a) * r - s * 0.0015 * Math.sin(q), 0.02 + 0.09 * Math.sin(q), -0.02 + Math.cos(a) * r);
        },
        22,
        11,
        { inside: s < 0 },
      );
    m.kit.add(shell(1), RED).add(shell(-1), RED);
    const on = (a, k) => {
      const r = egg(1.03)(a) * Math.cos(k);
      return V(Math.sin(a) * r, 0.02 + 0.09 * Math.sin(k), -0.02 + Math.cos(a) * r);
    };
    m.kit.add(
      sweep(
        [on(Math.PI, 0.12), on(Math.PI, 0.5), on(Math.PI, 0.9), on(Math.PI, 1.3), on(0, 1.35), on(0, 1.12)],
        0.0034,
        { rows: 22, seg: 6 },
      ),
      BLACK,
    );
    const dot = (a, k, r) => {
      const p = on(a, k);
      const n = V(p.x / 0.104 ** 2, (p.y - 0.02) / 0.09 ** 2, (p.z + 0.02) / 0.112 ** 2).normalize();
      m.kit.add(
        ball(r, 0.0044, r, 13)
          .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n))
          .translate(p.x, p.y, p.z),
        BLACK,
      );
    };
    dot(0, 1.14, 0.0205);
    for (const s of [-1, 1]) {
      dot(s * 1.16, 0.86, 0.0195);
      dot(s * 2.02, 0.92, 0.018);
      dot(s * 1.72, 0.4, 0.0175);
    }
    m.kit.add(ball(0.066, 0.044, 0.036, 20), BLACK, { p: [0, 0.042, 0.072] });
    for (const s of [-1, 1]) m.kit.add(ball(0.0215, 0.0215, 0.016, 12), CREAM, { p: [s * 0.042, 0.056, 0.086] });
    m.kit.add(ball(0.042, 0.035, 0.026, 18), BLACK, { p: [0, 0.036, 0.1] });
    eyes(m.kit, [0.022, 0.046, 0.115], 0.0175, [0.26, 0.1, 1]);
    smile(m.kit, [0, 0.0265, 0.126], 0.011, 0.006, 0.0025, ['#FFB9A6', '#E09280'], 0.004);
    feelers(m.kit, [0.016, 0.066, 0.112], [0.024, 0.03, 0.03], BLACK, 0.0068, 0.0032);
    six(m.kit, 0.022, -0.012, 0.112, BLACK, 0.0062);
    return ({ t, wild = 0 }) => {
      m.group.rotation.z = 0.05 * (0.4 + wild * 2) * Math.sin(t * (2 + wild * 18));
    };
  },

  peacock(m) {
    const RUST = ['#D9573A', '#A93A30', 0.3];
    const EDGE = ['#5C3A34', '#3F2624', 0.2];
    const BLUE = ['#5AA2F0', '#3470BE', 0.4];
    const live = wings(m, {
      at: [0.011, 0.05, 0.024],
      hind: 0.034,
      draw(kit, front) {
        if (front) {
          kit.add(
            leaf(
              'M0,0.006 C0.03,-0.076 0.1,-0.142 0.17,-0.136 C0.19,-0.12 0.17,-0.1 0.182,-0.07 C0.18,-0.03 0.176,-0.02 0.162,0.014 C0.11,0.036 0.04,0.03 0,0.02 Z',
              0.006,
            ),
            EDGE,
          );
          kit.add(
            leaf(
              'M0.004,0.002 C0.034,-0.066 0.094,-0.122 0.152,-0.122 C0.168,-0.108 0.152,-0.092 0.164,-0.062 C0.162,-0.03 0.158,-0.02 0.148,0.004 C0.1,0.024 0.04,0.02 0.004,0.012 Z',
              0.0085,
            ),
            RUST,
          );
          kit.add(leaf('M0.062,-0.082 L0.094,-0.106 L0.1,-0.094 L0.074,-0.068 Z', 0.011, 3), INK);
          kit
            .add(disc(0.128, 0.078, 0.034, 0.011, 20), CREAM)
            .add(disc(0.13, 0.076, 0.0265, 0.0135, 18), RUST)
            .add(disc(0.13, 0.076, 0.019, 0.016, 16), BLUE)
            .add(disc(0.132, 0.077, 0.0095, 0.0185, 12), INK);
        } else {
          kit.add(
            leaf(
              'M0,-0.008 C0.05,-0.034 0.12,-0.03 0.148,0.012 C0.15,0.042 0.132,0.05 0.13,0.092 C0.104,0.112 0.1,0.1 0.086,0.118 C0.05,0.114 0.022,0.08 0,0.02 Z',
              0.006,
            ),
            EDGE,
          );
          kit.add(
            leaf(
              'M0.006,-0.004 C0.05,-0.024 0.11,-0.02 0.134,0.014 C0.134,0.038 0.118,0.046 0.116,0.08 C0.094,0.096 0.092,0.09 0.08,0.102 C0.05,0.098 0.026,0.07 0.006,0.018 Z',
              0.0085,
            ),
            ['#C98A62', '#9E6547', 0.2],
          );
          kit
            .add(disc(0.094, -0.044, 0.035, 0.011, 20), CREAM)
            .add(disc(0.094, -0.044, 0.0285, 0.0135, 18), INK)
            .add(disc(0.094, -0.044, 0.019, 0.016, 16), BLUE)
            .add(disc(0.099, -0.04, 0.007, 0.0185, 10), WHITE);
        }
      },
    });
    m.kit.add(
      sweep(
        [
          [0, 0.044, -0.088],
          [0, 0.046, -0.03],
          [0, 0.05, 0.02],
          [0, 0.052, 0.05],
        ],
        [0.0085, 0.0155, 0.02, 0.015],
        { rows: 16, seg: 12 },
      ),
      EDGE,
    );
    m.kit.add(ball(0.0275, 0.0255, 0.0255, 16), EDGE, { p: [0, 0.058, 0.067] });
    eyes(m.kit, [0.0175, 0.063, 0.082], 0.0172, [0.3, 0.12, 1]);
    smile(m.kit, [0, 0.046, 0.0918], 0.0085, 0.0045, 0.0022, ['#FFB9A6', '#E09280'], 0.004);
    feelers(m.kit, [0.009, 0.078, 0.071], [0.032, 0.052, 0.034], EDGE);
    six(m.kit, 0.04, 0.02, 0.036, EDGE, 0.0026);
    return live;
  },

  cricket(m) {
    const BODY = ['#8C6A3E', '#664A28', 0.4];
    const LIGHT = ['#C79A5C', '#9C733E', 0.4];
    const y = 0.062;
    m.kit.add(
      sweep(
        [
          [0, y - 0.012, -0.135],
          [0, y - 0.004, -0.07],
          [0, y, 0.0],
          [0, y + 0.004, 0.05],
        ],
        [0.012, 0.031, 0.036, 0.034],
        { rows: 20, seg: 16 },
      ),
      BODY,
    );
    for (const s of [-1, 1])
      m.kit.add(
        grid(
          (u, v) => {
            const a = s * (0.03 + u * 1.25);
            const z = 0.045 - v * 0.17;
            const r = 0.04 - 0.014 * v ** 2;
            return V(Math.sin(a) * r, y + 0.002 - 0.008 * v + Math.cos(a) * r, z);
          },
          9,
          10,
          { inside: s < 0 },
        ),
        LIGHT,
      );
    for (let i = 0; i < 4; i += 1)
      m.kit.add(
        sweep(
          [
            [-0.03, y + 0.029, 0.02 - i * 0.03],
            [0, y + 0.04 - i * 0.0012, 0.012 - i * 0.03],
            [0.03, y + 0.029, 0.02 - i * 0.03],
          ],
          0.0024,
          { rows: 8, seg: 5 },
        ),
        BODY,
      );
    m.kit.add(ball(0.043, 0.042, 0.036, 20), BODY, { p: [0, y + 0.01, 0.076] });
    eyes(m.kit, [0.0255, y + 0.022, 0.097], 0.0195, [0.24, 0.1, 1]);
    // It sings, and knows only this.
    laugh(m.kit, [0, y - 0.0005, 0.1105], 0.0105, 0.0125, -12);
    for (const s of [-1, 1])
      m.kit.add(
        sweep(
          [
            [s * 0.014, y + 0.046, 0.088],
            [s * 0.05, y + 0.11, 0.09],
            [s * 0.1, y + 0.135, 0.02],
            [s * 0.115, y + 0.12, -0.07],
          ],
          [0.003, 0.0026, 0.0022, 0.0018],
          { rows: 24, seg: 5 },
        ),
        BODY,
      );
    // Hind legs with the knees up, and the evening dress: a bow tie.
    legs(
      m.kit,
      [
        [0.03, y - 0.008, -0.02],
        [0.066, y + 0.062, -0.075],
        [0.074, y + 0.072, -0.085],
      ],
      [0.0135, 0.0095, 0.006],
      LIGHT,
      9,
      12,
    );
    legs(
      m.kit,
      [
        [0.074, y + 0.072, -0.085],
        [0.082, 0.03, -0.112],
        [0.088, 0.003, -0.128],
        [0.09, 0.003, -0.1],
      ],
      0.0048,
      LIGHT,
      6,
      14,
    );
    legs(
      m.kit,
      [
        [0.024, y - 0.022, 0.024],
        [0.062, y - 0.012, 0.03],
        [0.074, 0.003, 0.034],
      ],
      0.0046,
      LIGHT,
      6,
      9,
    );
    legs(
      m.kit,
      [
        [0.022, y - 0.02, 0.05],
        [0.046, y - 0.016, 0.082],
        [0.058, 0.003, 0.094],
      ],
      0.0046,
      LIGHT,
      6,
      9,
    );
    const RED = ['#E0527B', '#B53A60', 0.3];
    for (const s of [-1, 1])
      m.kit.add(plate('M0,-0.004 L0.024,-0.013 L0.024,0.013 L0,0.004 Z', 0.009, 0.003, 2), RED, {
        p: [s * 0.001, y - 0.029, 0.1],
        r: [18, 0, 0],
        s: [s, 1, 1],
      });
    m.kit.add(ball(0.0068, 0.0068, 0.0068, 8), RED, { p: [0, y - 0.029, 0.103] });
    return ({ t, wild = 0 }) => {
      m.group.position.y = wild * 0.1 * Math.abs(Math.sin(t * 9));
      m.group.rotation.x = 0.03 * Math.sin(t * 9);
    };
  },

  firefly(m) {
    const BODY = ['#6A5444', '#4A382E', 0.4];
    const y = 0.07;
    m.kit.add(
      sweep(
        [
          [0, y, -0.05],
          [0, y + 0.004, 0.0],
          [0, y + 0.006, 0.05],
        ],
        [0.036, 0.04, 0.036],
        { rows: 14, seg: 18 },
      ),
      BODY,
    );
    const glow = [];
    for (const on of [false, true]) {
      const tail = m.part([0, y - 0.002, -0.055]);
      for (let i = 0; i < 3; i += 1)
        tail.kit.add(
          ball(0.0385 - i * 0.0055, 0.0375 - i * 0.0055, 0.024, 18),
          on ? ['#F6FF8E', '#E6F560', 0, 1] : ['#C9D66A', '#A2B04A', 0.3],
          { p: [0, -0.004 * i, -0.012 - i * 0.026] },
        );
      glow.push(tail.pivot);
    }
    m.kit.add(ball(0.05, 0.018, 0.034, 20), ['#F08A4C', '#C9652E', 0.4], { p: [0, y + 0.03, 0.054], r: [14, 0, 0] });
    m.kit.add(ball(0.034, 0.032, 0.03, 18), BODY, { p: [0, y + 0.004, 0.078] });
    eyes(m.kit, [0.0215, y + 0.012, 0.096], 0.0185, [0.24, 0.06, 1]);
    smile(m.kit, [0, y - 0.0085, 0.1065], 0.009, 0.005, 0.0024, ['#FFB9A6', '#E09280'], 0.004);
    feelers(m.kit, [0.013, y + 0.03, 0.094], [0.028, 0.032, 0.03], BODY, 0.0055, 0.003);
    six(m.kit, 0.042, 0.02, 0.058, BODY, 0.0046);
    const beat = wings(m, {
      at: [0.018, y + 0.04, 0.026],
      hind: 0.004,
      rest: 22,
      beat: 36,
      pace: 34,
      draw(kit, front) {
        if (front)
          kit.add(
            leaf(
              'M0,0.004 C0.03,-0.004 0.06,0.02 0.062,0.06 C0.056,0.11 0.026,0.12 0.006,0.1 C-0.004,0.07 -0.004,0.03 0,0.004 Z',
              0.008,
            ),
            BODY,
          );
        else
          kit.add(leaf('M0,0.004 C0.04,0.0 0.094,0.03 0.1,0.072 C0.09,0.108 0.04,0.108 0.006,0.08 Z', 0.005), [
            '#E6F4FF',
            '#B4D2EE',
            0.7,
          ]);
      },
    });
    return (now) => {
      beat(now);
      // On, off, on.
      const lit = (now.t * 0.55) % 1 < 0.62;
      glow[0].visible = !lit;
      glow[1].visible = lit;
    };
  },

  dungbeetle(m) {
    const SHELL = ['#4A5590', '#2D3463', 1];
    const DEEP = ['#39406F', '#23284C', 0.8];
    // It walks on its front legs and pushes the onion with the hind ones. So it never sees where it is going.
    const b = [0, 0.03, 0.02];
    const egg = (a) => 0.078 / Math.hypot(Math.sin(a) / 0.94, Math.cos(a) / 1.1);
    m.kit.add(
      mound((a) => egg(a) * 0.97, 0.034, { seg: 28, rows: 5 }),
      DEEP,
      { p: [b[0], b[1] + 0.012, b[2]] },
    );
    m.kit.add(mound(egg, 0.074, { seg: 30, rows: 9 }), SHELL, { p: [b[0], b[1] + 0.018, b[2]] });
    const on = (a, k) => {
      const r = egg(a) * Math.cos(k) + 0.0006;
      return V(b[0] + Math.sin(a) * r, b[1] + 0.018 + 0.0746 * Math.sin(k), b[2] + Math.cos(a) * r);
    };
    m.kit.add(
      sweep([on(Math.PI, 0.1), on(Math.PI, 0.6), on(Math.PI, 1.1), on(0, 1.5), on(0, 1.1)], 0.0028, {
        rows: 18,
        seg: 5,
      }),
      DEEP,
    );
    for (const s of [-1, 1])
      for (const d of [0.42, 0.84])
        m.kit.add(
          sweep([on(Math.PI - s * d, 0.12), on(Math.PI - s * d * 1.05, 0.6), on(Math.PI - s * d * 1.3, 1.06)], 0.002, {
            rows: 10,
            seg: 5,
          }),
          DEEP,
        );
    m.kit
      .add(ball(0.063, 0.044, 0.036, 20), SHELL, { p: [0, 0.07, 0.098] })
      .add(ball(0.046, 0.034, 0.032, 18), DEEP, { p: [0, 0.062, 0.127] });
    eyes(m.kit, [0.026, 0.076, 0.142], 0.0195, [0.24, 0.12, 1]);
    smile(m.kit, [0, 0.0495, 0.1575], 0.0125, 0.0055, 0.0027, ['#FFB9A6', '#E09280'], 0.004);
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i += 1)
        m.kit.add(
          limb([s * 0.022, 0.09, 0.132], [s * (0.04 + i * 0.008), 0.114 - i * 0.008, 0.146], 0.0024, 0.0036, 5),
          DEEP,
        );
    legs(
      m.kit,
      [
        [0.036, 0.05, 0.092],
        [0.078, 0.058, 0.108],
        [0.09, 0.004, 0.124],
      ],
      [0.0078, 0.007, 0.005],
      DEEP,
      7,
      12,
    );
    legs(
      m.kit,
      [
        [0.058, 0.044, 0.03],
        [0.1, 0.062, 0.034],
        [0.118, 0.004, 0.044],
      ],
      0.006,
      DEEP,
      6,
      10,
    );
    legs(
      m.kit,
      [
        [0.046, 0.05, -0.04],
        [0.074, 0.112, -0.072],
        [0.05, 0.14, -0.112],
      ],
      [0.0078, 0.0066, 0.005],
      DEEP,
      7,
      12,
    );
    const onion = m.part([0, 0.105, -0.155]);
    const R = 0.098;
    // A red one: round below, drawn out into a dry tip above, with fine pale lines from pole to pole.
    const peel = (a, p, out) => {
      const v = p / Math.PI + 0.5;
      const neck = Math.max(0, (v - 0.72) / 0.28);
      const r = Math.cos(p) * (R + out) * (1 - 0.3 * neck) + 0.008 * neck;
      return V(Math.sin(a) * r, Math.sin(p) * R * 0.86 + neck ** 2 * 0.075, Math.cos(a) * r);
    };
    onion.kit.add(
      grid((u, v) => peel(u * TAU, (v - 0.5) * Math.PI, 0), 30, 24),
      ['#C0557F', '#8E3459', 0.9],
    );
    for (let i = 0; i < 12; i += 1)
      onion.kit.add(
        sweep(
          Array.from({ length: 9 }, (_, j) => peel(((i + 0.5) / 12) * TAU, -1.36 + j * 0.342, -0.0006)),
          (t) => 0.0017 * Math.sin(Math.PI * (0.06 + 0.88 * t)) + 0.0004,
          { rows: 18, seg: 4 },
        ),
        ['#F2B7CC', '#C98AA4'],
      );
    onion.kit.add(
      sweep(
        [
          [0, 0.146, 0],
          [0.004, 0.172, 0],
          [0.016, 0.196, 0.004],
        ],
        [0.0125, 0.0085, 0.0035],
        { rows: 10, seg: 8 },
      ),
      ['#D9A866', '#B07E40', 0.1],
    );
    for (let i = 0; i < 11; i += 1)
      onion.kit.add(
        sweep(
          [
            [0, -0.078, 0],
            [Math.sin(i * 0.571) * 0.018, -0.096, Math.cos(i * 0.571) * 0.018],
            [Math.sin(i * 0.571) * 0.04, -0.112 - (i % 2) * 0.008, Math.cos(i * 0.571) * 0.04],
          ],
          0.0023,
          { rows: 6, seg: 4 },
        ),
        CREAM,
      );
    onion.pivot.rotation.set(0.3, 0.3, -0.9);
    return ({ t, wild = 0 }) => {
      onion.pivot.rotation.x = 0.3 + 0.16 * Math.sin(t * (1.2 + wild * 6));
    };
  },

  spider(m) {
    const BODY = ['#B07A4A', '#855630', 0.3];
    const DARK = ['#8A5C36', '#633E22', 0.3];
    const y = 0.088;
    m.kit.add(ball(0.082, 0.076, 0.092, 28), BODY, { p: [0, y + 0.012, -0.076] });
    // The cross on the back, dot by dot.
    const on = (x, z, r) => {
      const k = Math.sqrt(Math.max(0.02, 1 - (x / 0.082) ** 2 - (z / 0.092) ** 2));
      const n = V(x / 0.082 ** 2, k / 0.076, z / 0.092 ** 2).normalize();
      m.kit.add(
        ball(r, 0.0044, r, 11)
          .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n))
          .translate(x, y + 0.012 + 0.076 * k, -0.076 + z),
        CREAM,
      );
    };
    for (const [z, r] of [
      [0.062, 0.0095],
      [0.043, 0.0115],
      [0.022, 0.0125],
      [0.0, 0.0115],
      [-0.021, 0.0095],
      [-0.04, 0.008],
    ])
      on(0, z, r);
    for (const s of [-1, 1])
      for (const [x, r] of [
        [0.021, 0.0105],
        [0.041, 0.0088],
      ])
        on(s * x, 0.024, r);
    m.kit.add(ball(0.052, 0.046, 0.05, 22), DARK, { p: [0, y - 0.006, 0.036] });
    eyes(m.kit, [0.0225, y + 0.012, 0.073], 0.0205, [0.2, 0.08, 1]);
    for (const [x, dy, dz, r] of [
      [0.0125, 0.0375, 0.055, 0.0088],
      [0.0365, 0.034, 0.048, 0.0078],
    ])
      eyes(m.kit, [x, y + dy, dz], r, [0.3, 0.5, 1], { big: 0.66 });
    smile(m.kit, [0, y - 0.021, 0.0815], 0.0135, 0.0075, 0.0026, MOUTH, 0.004);
    for (const s of [-1, 1]) m.kit.add(spike([s * 0.0062, y - 0.0285, 0.0815], [0, -1, 0.1], 0.0095, 0.0034, 5), WHITE);
    const limbs = [];
    for (const s of [-1, 1])
      [
        [0.62, 0.17],
        [1.2, 0.16],
        [1.82, 0.16],
        [2.5, 0.19],
      ].forEach(([a, far], i) => {
        const leg = m.part([s * Math.sin(a) * 0.036, y - 0.012, 0.03 + Math.cos(a) * 0.03]);
        const out = (r, h) => [s * Math.sin(a) * r, h, Math.cos(a) * r];
        leg.kit.add(
          sweep(
            [[0, 0, 0], out(far * 0.42, 0.062), out(far * 0.56, 0.06), out(far * 0.86, -0.03), out(far, -y + 0.015)],
            [0.0088, 0.0076, 0.0072, 0.0056, 0.0036],
            { rows: 22, seg: 7 },
          ),
          i % 2 ? BODY : DARK,
        );
        limbs.push([s, i, leg.pivot]);
      });
    return ({ t, wild = 0 }) => {
      for (const [s, i, pivot] of limbs)
        pivot.rotation.y = s * 0.09 * (0.4 + wild * 2) * Math.sin(t * (2 + wild * 16) + i * 1.9);
    };
  },

  snail(m) {
    const FOOT = ['#E8C48C', '#C0965E', 0.3];
    const SHELL = ['#D9764A', '#A84F30', 0.6];
    const STRIPE = ['#F6D49A', '#D2A566', 0.4];
    m.kit.add(
      grid(
        (u, v) => {
          const a = u * TAU;
          const z = -0.165 + v * 0.3;
          const wide =
            0.042 *
            Math.sin(Math.PI * (0.004 + 0.992 * v)) ** 0.5 *
            (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, v * 0.9)));
          return V(
            Math.sin(a) * wide,
            Math.max(0, 0.019 + Math.cos(a) * 0.021 * (0.5 + v * 0.6)) * Math.sin(Math.PI * (0.004 + 0.992 * v)) ** 0.4,
            z,
          );
        },
        18,
        22,
        { inside: true },
      ),
      FOOT,
    );
    m.kit.add(
      sweep(
        [
          [0, 0.022, 0.055],
          [0, 0.046, 0.108],
          [0, 0.088, 0.128],
          [0, 0.108, 0.134],
        ],
        [0.03, 0.033, 0.032, 0.024],
        { rows: 20, seg: 16 },
      ),
      FOOT,
    );
    const stalks = [-1, 1].map((s) => {
      const stalk = m.part([s * 0.0145, 0.116, 0.132]);
      stalk.kit.add(
        sweep(
          [
            [0, 0, 0],
            [s * 0.012, 0.034, 0.008],
            [s * 0.022, 0.062, 0.012],
          ],
          [0.0085, 0.0066, 0.006],
          { rows: 10, seg: 8 },
        ),
        FOOT,
      );
      eye(stalk.kit, [s * 0.024, 0.074, 0.013], 0.018, [s * 0.16, 0.0, 1], { lid: FOOT, shut: 0.34 });
      return [s, stalk.pivot];
    });
    smile(m.kit, [0, 0.0925, 0.1585], 0.0135, 0.007, 0.0028, MOUTH, 0.006);
    for (const s of [-1, 1])
      m.kit.add(limb([s * 0.013, 0.076, 0.154], [s * 0.022, 0.062, 0.174], 0.0044, 0.0036, 7), FOOT);
    // The house: a coil that gets smaller with every turn, with a stripe along the outside.
    const turns = 2.35;
    const at = (t) => {
      const a = -0.72 + t * turns * TAU;
      const k = 0.13 ** t;
      return [k * 0.052 * Math.sin(a), k * 0.052 * Math.cos(a), k];
    };
    const [cy, cz] = [0.096, -0.034];
    for (const [tone, a0, a1, out] of [
      [SHELL, 0, TAU, 0],
      [STRIPE, -0.34, 0.34, 0.0016],
      [STRIPE, 1.12, 1.5, 0.0016],
      [STRIPE, -1.5, -1.12, 0.0016],
    ])
      m.kit.add(
        grid(
          (u, v) => {
            const t = v ** 0.8 * 0.985;
            const [y, z, k] = at(t);
            const l = Math.hypot(y, z) || 1;
            const r = 0.053 * k ** 0.92 * (v < 0.02 ? 0.86 : 1) + out;
            const a = a0 + (a1 - a0) * u;
            return V(
              Math.sin(a) * r * 1.02 + 0.006 * (1 - k),
              cy + y + (y / l) * Math.cos(a) * r,
              cz + z + (z / l) * Math.cos(a) * r,
            );
          },
          tone === SHELL ? 18 : 4,
          76,
        ),
        tone,
      );
    return ({ t, wild = 0 }) => {
      for (const [s, pivot] of stalks) {
        pivot.rotation.z = -s * 0.1 * Math.sin(t * 1.3 + s) * (1 + wild);
        pivot.rotation.x = 0.14 * Math.sin(t * 0.9 + s * 1.4);
      }
      m.group.scale.z = 1 + 0.02 * Math.sin(t * 1.6);
    };
  },

  moth(m) {
    const FUR = ['#D8C2A4', '#AD9474', 0.1];
    const WING = ['#B79A7C', '#8C7058', 0.1];
    const DARK = ['#8F7259', '#6A523F', 0.1];
    const live = wings(m, {
      at: [0.014, 0.056, 0.03],
      hind: 0.02,
      rest: 9,
      draw(kit, front) {
        if (front) {
          kit.add(
            leaf(
              'M0,-0.004 C0.04,-0.046 0.12,-0.036 0.17,0.03 C0.176,0.052 0.16,0.07 0.14,0.08 C0.1,0.082 0.04,0.07 0,0.024 Z',
              0.008,
            ),
            WING,
          );
          for (const k of [0.62, 0.86])
            kit.add(
              sweep(
                [
                  [0.166 * k, 0, -0.018 * k + 0.012],
                  [0.15 * k, 0, -0.034 * k],
                  [0.136 * k, 0, -0.04 * k],
                  [0.12 * k, 0, -0.064 * k],
                  [0.1 * k, 0, -0.068 * k],
                ],
                0.0054,
                { rows: 14, seg: 5 },
              ),
              DARK,
            );
          kit.add(disc(0.076, -0.012, 0.0125, 0.0125, 12), CREAM).add(disc(0.076, -0.012, 0.0072, 0.015, 9), DARK);
        } else
          kit.add(
            leaf(
              'M0,0.0 C0.05,0.0 0.1,0.03 0.12,0.07 C0.11,0.104 0.07,0.112 0.036,0.09 C0.012,0.07 0,0.04 0,0.0 Z',
              0.007,
            ),
            FUR,
          );
      },
    });
    m.kit.add(fluff(0.027, 0.026, 0.062, { around: 7, up: 5, much: 0.08, seg: 26, rows: 20 }), FUR, {
      p: [0, 0.05, -0.034],
    });
    m.kit.add(fluff(0.0385, 0.035, 0.032, { around: 8, up: 6, much: 0.11, seg: 30, rows: 18 }), CREAM, {
      p: [0, 0.056, 0.034],
    });
    m.kit.add(ball(0.03, 0.028, 0.026, 16), FUR, { p: [0, 0.062, 0.068] });
    eyes(m.kit, [0.0205, 0.068, 0.084], 0.0195, [0.26, 0.2, 1], { big: 0.7 });
    smile(m.kit, [0, 0.0495, 0.0935], 0.007, 0.003, 0.0022, MOUTH, 0.003);
    // Feelers like feathers.
    for (const s of [-1, 1]) {
      const way = [
        [s * 0.01, 0.084, 0.072],
        [s * 0.034, 0.112, 0.084],
        [s * 0.066, 0.122, 0.092],
      ];
      m.kit.add(sweep(way, 0.0026, { rows: 10, seg: 5 }), DARK);
      const line = new THREE.CatmullRomCurve3(way.map((p) => V(...p)));
      for (let i = 1; i < 9; i += 1) {
        const p = line.getPoint(i / 8.5);
        const l = 0.019 * Math.sin(Math.PI * (0.16 + i / 11));
        m.kit
          .add(limb([p.x - s * 0.002, p.y, p.z], [p.x + s * 0.004, p.y + l, p.z + 0.003], 0.0017, 0.0012, 4), DARK)
          .add(limb([p.x, p.y, p.z], [p.x + s * 0.009, p.y - l * 0.8, p.z + 0.004], 0.0017, 0.0012, 4), DARK);
      }
    }
    six(m.kit, 0.04, 0.024, 0.042, DARK, 0.0034);
    return live;
  },

  wintermoth(m) {
    const WING = ['#D7DCEB', '#A9B1CC', 0.2];
    const LINE = ['#98A2C2', '#76809F', 0.1];
    const FUR = ['#EEF1FA', '#C2CAE0', 0.1];
    const live = wings(m, {
      at: [0.011, 0.05, 0.02],
      hind: 0.028,
      rest: 5,
      beat: 66,
      draw(kit, front) {
        if (front) {
          kit.add(
            leaf(
              'M0,0.004 C0.04,-0.062 0.11,-0.098 0.166,-0.082 C0.172,-0.05 0.162,-0.02 0.15,0.018 C0.1,0.034 0.04,0.03 0,0.018 Z',
              0.007,
            ),
            WING,
          );
          for (const k of [0.45, 0.68, 0.9])
            kit.add(
              sweep(
                Array.from({ length: 8 }, (_, i) => [
                  (0.158 - i * 0.0022) * k + (i % 2) * 0.006,
                  0,
                  (0.076 - i * 0.0126) * k + 0.004,
                ]),
                0.0052,
                { rows: 18, seg: 5 },
              ),
              LINE,
            );
        } else {
          kit.add(
            leaf(
              'M0,-0.008 C0.05,-0.022 0.108,-0.014 0.13,0.016 C0.134,0.052 0.11,0.084 0.08,0.092 C0.044,0.088 0.014,0.056 0,0.018 Z',
              0.007,
            ),
            FUR,
          );
          kit.add(
            sweep(
              Array.from({ length: 7 }, (_, i) => [0.11 - i * 0.008 + (i % 2) * 0.005, 0, -0.012 - i * 0.0108]),
              0.0052,
              { rows: 16, seg: 5 },
            ),
            LINE,
          );
        }
      },
    });
    m.kit.add(
      sweep(
        [
          [0, 0.043, -0.085],
          [0, 0.046, -0.03],
          [0, 0.05, 0.02],
          [0, 0.052, 0.046],
        ],
        [0.009, 0.0165, 0.0195, 0.016],
        { rows: 16, seg: 12 },
      ),
      FUR,
    );
    m.kit.add(ball(0.0275, 0.0255, 0.0245, 16), FUR, { p: [0, 0.061, 0.068] });
    eyes(m.kit, [0.0178, 0.066, 0.082], 0.0168, [0.3, 0.1, 1], { lid: LINE, shut: 0.3 });
    smile(m.kit, [0, 0.0488, 0.0912], 0.0075, 0.0036, 0.0021, MOUTH, 0.003);
    feelers(m.kit, [0.009, 0.08, 0.071], [0.036, 0.034, 0.036], LINE, 0);
    // A scarf. It is winter, after all.
    const RED = ['#E0527B', '#B53A60', 0.2];
    m.kit.add(ring(0.0215, 0.0082, 20, 9), RED, { p: [0, 0.052, 0.046], r: [12, 0, 0], s: [1, 0.94, 1] });
    m.kit
      .add(
        sweep(
          [
            [0.016, 0.048, 0.05],
            [0.03, 0.03, 0.054],
            [0.033, 0.008, 0.056],
          ],
          [0.0075, 0.0082, 0.0086],
          { rows: 12, seg: 8, flat: 0.42 },
        ),
        RED,
      )
      .add(limb([0.026, 0.0195, 0.0555], [0.04, 0.0185, 0.056], 0.0046, 0.0046, 6), CREAM);
    six(m.kit, 0.038, 0.02, 0.034, LINE, 0.0026);
    return live;
  },

  snowflea(m) {
    // One millimetre in life. Here it is nine, or nobody would believe it.
    m.kit
      .add(ball(0.0042, 0.0034, 0.0062, 9), BLACK, { p: [0, 0.0042, 0] })
      .add(ball(0.003, 0.003, 0.003, 8), BLACK, { p: [0, 0.0056, 0.0064] });
    for (const s of [-1, 1]) {
      m.kit.add(ball(0.0012, 0.0012, 0.0012, 6), WHITE, { p: [s * 0.0014, 0.0066, 0.0088] });
      m.kit.add(limb([s * 0.001, 0.0076, 0.007], [s * 0.0034, 0.0112, 0.0092], 0.0004, 0.0004, 4), BLACK);
      for (const z of [-0.003, 0.0004, 0.0036])
        m.kit.add(limb([s * 0.002, 0.003, z], [s * 0.0056, 0.0002, z * 1.3], 0.0005, 0.0004, 4), BLACK);
    }
    return ({ t, wild = 0 }) => {
      m.group.position.y = wild * 0.12 * Math.abs(Math.sin(t * 5));
    };
  },
};
