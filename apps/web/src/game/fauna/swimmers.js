/* Whoever lives in the water. Everybody lies along z, nose to the front, with the middle at the origin. */

import { tube } from '../../figures/gigi.js';
import { Body, ball, grid, limb, plate, ring, sweep, turned } from '../../kit.js';
import { blot, eye, eyes, fin, flippers, Hull, MOUTH, smile, spike, spread, TAU, V, WHITE } from './parts.js';

const SILVER = ['#EAF3FB', '#B7CAE2', 0.7];
const PALE = ['#FFF6E4', '#E2D2BC', 0.3];

/** What all fish have in common: a skin, a belly, a tail that beats, fins at the sides. */
function fish(
  m,
  { rings, back, belly, edge = 1.8, fins, tail, at, side, sideR = [0, -28, -24], swing = 0.42, seg = 24, rows = 22 },
) {
  const hull = new Hull(rings);
  m.kit.add(hull.skin(seg, rows), back);
  const [z0, z1] = [rings[0][0], rings.at(-1)[0]];
  if (belly)
    m.kit.add(
      hull.layer({
        z0: z0 + 0.004,
        z1: z1 - 0.003,
        a0: edge,
        a1: (v) => TAU - (typeof edge === 'function' ? edge(v) : edge),
      }),
      belly,
    );
  const rear = m.part([0, at?.[1] ?? 0, at?.[2] ?? z0 + 0.012]);
  fin(rear.kit, tail.path, [0, 0, 0], fins, {
    rays: tail.rays ?? [],
    ray: tail.ray ?? fins,
    thick: tail.thick ?? 0.01,
  });
  if (side) flippers(m.kit, side.path, side.at, side.tone ?? fins, sideR);
  const live = ({ t, wild = 0 }) => {
    const pace = 6 + wild * 14;
    rear.pivot.rotation.y = swing * (0.6 + wild * 0.6) * Math.sin(t * pace);
    m.group.rotation.y = 0.07 * (1 + wild) * Math.sin(t * pace + 1.1);
  };
  return { hull, rear, live };
}
const FORK = {
  path: 'M0.012,-0.016 L-0.085,-0.078 L-0.056,0 L-0.085,0.078 L0.012,0.016 Z',
  rays: [
    [-0.004, -0.01, -0.062, -0.052],
    [-0.004, 0.01, -0.062, 0.052],
    [0, 0, -0.046, 0],
  ],
};
const PADDLE = 'M0,0 C0.028,-0.016 0.068,-0.014 0.082,0.008 C0.066,0.03 0.026,0.028 0,0.008 Z';

export const SWIMMERS = {
  sprat(m) {
    const fins = ['#A9D3EC', '#7BA9CC', 0.3];
    const { hull, live } = fish(m, {
      rings: [
        [-0.15, 0.006, 0.014],
        [-0.13, 0.012, 0.02],
        [-0.06, 0.03, 0.05],
        [0.02, 0.037, 0.06],
        [0.09, 0.035, 0.052, 0.002],
        [0.13, 0.026, 0.038, 0.004],
        [0.158, 0.013, 0.02, 0.006],
        [0.166, 0.004, 0.007, 0.007],
      ],
      back: ['#3F95B8', '#2B6E8E', 0.7],
      belly: SILVER,
      edge: 1.32,
      fins,
      tail: FORK,
      side: { path: PADDLE, at: [0.033, -0.022, 0.072] },
      sideR: [0, 62, -30],
    });
    fin(m.kit, 'M0.03,0 L0.008,-0.05 L-0.032,0 Z', [0, 0.056, 0], fins);
    eyes(m.kit, [0.022, 0.012, 0.122], 0.022, [0.9, 0.12, 0.42]);
    smile(m.kit, [0, -0.004, 0.163], 0.011, 0.005, 0.0032, ['#5E86A2', '#466A84'], 0.012);
    for (const s of [-1, 1])
      for (const [z, a] of [
        [0.05, 1.72],
        [0.02, 1.9],
        [0.008, 1.6],
        [-0.026, 1.78],
        [-0.05, 1.6],
      ]) {
        const p = hull.at(z, s * a);
        m.kit.add(ring(0.012, 0.0018, 10, 5, Math.PI), ['#C2D6EA', '#97B2D0', 0.3], {
          p: [p.x, p.y, p.z],
          r: [0, s * 90, s * 90],
        });
      }
    return live;
  },

  plaice(m) {
    // It lies on its side for good, with both eyes on top.
    const skin = ['#A9824E', '#86623A', 0.2];
    const fringe = ['#C79E63', '#A07A46', 0.2];
    const outline = (k) => (a) => {
      const [s, c] = [Math.sin(a), Math.cos(a)];
      return k / Math.hypot(s / 0.145, c / 0.185) + (k > 0.99 ? 0.006 * Math.cos(a * 26) : 0);
    };
    const dome = (o, high, seg, rows) =>
      grid(
        (u, v) => {
          const a = u * TAU;
          const r = o(a) * Math.cos((v * Math.PI) / 2);
          return V(Math.sin(a) * r, high * Math.sin((v * Math.PI) / 2), Math.cos(a) * r);
        },
        seg,
        rows,
      );
    m.kit.add(dome(outline(1.24), 0.012, 104, 3), fringe).add(dome(outline(1), 0.044, 34, 9), skin);
    m.kit.add(ball(0.15, 0.012, 0.19, 20), PALE, { p: [0, -0.004, 0] });
    for (const [x, z, r] of [
      [-0.075, -0.05, 0.017],
      [0.04, -0.09, 0.015],
      [0.085, 0.0, 0.016],
      [-0.02, -0.02, 0.014],
      [-0.09, 0.05, 0.013],
      [0.02, 0.045, 0.014],
      [0.075, 0.075, 0.011],
      [-0.03, -0.12, 0.011],
      [-0.045, 0.1, 0.01],
    ]) {
      const high = 0.044 * Math.sqrt(Math.max(0.05, 1 - (x / 0.145) ** 2 - (z / 0.185) ** 2));
      m.kit.add(ball(r, 0.006, r, 11), ['#F58A34', '#D56A20', 0.3], { p: [x, high - 0.001, z] });
    }
    eye(m.kit, [-0.036, 0.047, 0.122], 0.027, [-0.12, 0.5, 0.86], { lid: fringe, shut: 0.46 });
    eye(m.kit, [0.03, 0.053, 0.104], 0.027, [0.2, 0.56, 0.8], { lid: fringe, shut: 0.46 });
    m.kit.add(
      sweep(
        [
          [0.028, 0.02, 0.178],
          [0.052, 0.022, 0.166],
          [0.07, 0.024, 0.146],
        ],
        0.0042,
        { rows: 8, seg: 6 },
      ),
      MOUTH,
    );
    const rear = m.part([0, 0.008, -0.178]);
    rear.kit.add(
      plate(
        'M-0.018,0 C-0.03,0.04 -0.06,0.06 -0.058,0.092 C-0.02,0.104 0.02,0.104 0.058,0.092 C0.06,0.06 0.03,0.04 0.018,0 Z',
        0.012,
        0.004,
        8,
      ),
      fringe,
      { r: [-90, 0, 0] },
    );
    for (const x of [-0.028, 0, 0.028])
      rear.kit.add(limb([x * 0.5, 0.004, -0.02], [x * 1.35, 0.004, -0.082], 0.004, 0.003, 5), skin);
    return ({ t, wild = 0 }) => {
      rear.pivot.rotation.x = 0.3 * (0.3 + wild) * Math.sin(t * (3 + wild * 16));
      m.group.rotation.x = 0.12 * wild * Math.sin(t * 19);
    };
  },

  garfish(m) {
    const fins = ['#7FC8A2', '#549C7A', 0.3];
    const { live } = fish(m, {
      rings: [
        [-0.3, 0.005, 0.01],
        [-0.28, 0.011, 0.016],
        [-0.18, 0.027, 0.032],
        [0, 0.033, 0.038],
        [0.12, 0.032, 0.037],
        [0.18, 0.025, 0.031],
        [0.215, 0.014, 0.018],
        [0.225, 0.004, 0.006],
      ],
      back: ['#2FA37B', '#1E7A5C', 0.8],
      belly: SILVER,
      edge: 1.4,
      fins,
      tail: { path: 'M0.012,-0.012 L-0.066,-0.056 L-0.042,0.004 L-0.076,0.062 L0.012,0.012 Z' },
      side: {
        path: 'M0,0 C0.02,-0.012 0.046,-0.01 0.056,0.006 C0.044,0.02 0.018,0.018 0,0.006 Z',
        at: [0.03, -0.012, 0.1],
      },
      sideR: [0, 62, -30],
    });
    // The beak: two long jaws that do not quite meet.
    m.kit.add(
      sweep(
        [
          [0, 0.006, 0.19],
          [0, 0.007, 0.28],
          [0, 0.012, 0.385],
        ],
        [0.014, 0.0072, 0.0035],
        { rows: 14, seg: 9 },
      ),
      ['#2FA37B', '#1E7A5C', 0.8],
    );
    m.kit.add(
      sweep(
        [
          [0, -0.008, 0.19],
          [0, -0.012, 0.29],
          [0, -0.013, 0.405],
        ],
        [0.013, 0.0068, 0.0035],
        { rows: 14, seg: 9 },
      ),
      SILVER,
    );
    for (let i = 0; i < 7; i += 1)
      m.kit
        .add(spike([0, 0.003, 0.25 + i * 0.019], [0, -1, 0.1], 0.0075, 0.003, 4), WHITE)
        .add(spike([0, -0.006, 0.26 + i * 0.019], [0, 1, 0.1], 0.0075, 0.003, 4), WHITE);
    fin(m.kit, 'M0.06,0 L0.036,-0.044 L-0.02,-0.012 L-0.066,0 Z', [0, 0.027, -0.19], fins);
    fin(m.kit, 'M0.07,0 L0.036,0.046 L-0.02,0.012 L-0.066,0 Z', [0, -0.027, -0.19], fins);
    eyes(m.kit, [0.019, 0.01, 0.168], 0.021, [0.92, 0.1, 0.36], { ring: ['#F4D04E', '#D6A82E', 0.3], big: 0.5 });
    return live;
  },

  mackerel(m) {
    const fins = ['#8FBCD2', '#6492AE', 0.3];
    const { hull, live } = fish(m, {
      rings: [
        [-0.19, 0.006, 0.01],
        [-0.17, 0.011, 0.015],
        [-0.09, 0.036, 0.046],
        [0.01, 0.05, 0.063],
        [0.1, 0.045, 0.055],
        [0.16, 0.03, 0.038],
        [0.196, 0.013, 0.018, 0.002],
        [0.206, 0.004, 0.006, 0.002],
      ],
      back: ['#28A596', '#167A72', 0.8],
      belly: SILVER,
      edge: 1.5,
      fins,
      tail: { path: 'M0.012,-0.01 L-0.076,-0.082 L-0.034,0 L-0.076,0.082 L0.012,0.01 Z' },
      side: { path: PADDLE, at: [0.046, -0.014, 0.09] },
      sideR: [0, 62, -26],
    });
    // The stripes: every one a different wave, down to the belly.
    for (let i = 0; i < 11; i += 1) {
      const z = 0.112 - i * 0.0245;
      const k = i * 1.7;
      for (const s of [-1, 1])
        m.kit.add(
          hull.line(
            [
              [z, 0],
              [z + 0.007 * Math.sin(k), s * 0.36],
              [z - 0.008 * Math.cos(k), s * 0.72],
              [z + 0.007 * Math.sin(k + 1), s * 1.1],
              [z - 0.004, s * 1.38],
            ],
            (t) => 0.0052 * (1 - t * 0.55),
            { rows: 14, seg: 6, out: -0.0015 },
          ),
          ['#174E5C', '#0F3A46', 0.6],
        );
    }
    fin(m.kit, 'M0.03,0 L0.012,-0.052 L-0.03,0 Z', [0, 0.058, 0.03], fins);
    fin(m.kit, 'M0.026,0 L0.002,-0.036 L-0.026,0 Z', [0, 0.045, -0.07], fins);
    for (let i = 0; i < 4; i += 1) {
      const z = -0.1 - i * 0.018;
      const y = [0.0405, 0.032, 0.0235, 0.0165][i];
      fin(m.kit, 'M0.007,0 L-0.008,-0.015 L-0.008,0 Z', [0, y - 0.002, z], ['#F2D35C', '#D3AC36', 0.3], {
        thick: 0.007,
      });
      fin(m.kit, 'M0.007,0 L-0.008,0.015 L-0.008,0 Z', [0, -y + 0.002, z], ['#F2D35C', '#D3AC36', 0.3], {
        thick: 0.007,
      });
    }
    eyes(m.kit, [0.027, 0.012, 0.155], 0.024, [0.9, 0.1, 0.44]);
    smile(m.kit, [0, -0.008, 0.2], 0.015, 0.004, 0.0034, ['#3E6E78', '#2A525C'], 0.016);
    return live;
  },

  jellyfish(m) {
    const BELL = ['#EBA9E6', '#BE7ACB', 0.6];
    const LIGHT = ['#FFD9F4', '#E3A9DC', 0.5];
    const bell = new Body([
      [-0.03, 0.135, 0.135],
      [-0.015, 0.152, 0.152],
      [0.03, 0.158, 0.158],
      [0.09, 0.132, 0.132],
      [0.135, 0.078, 0.078],
      [0.152, 0.026, 0.026],
      [0.155, 0.003, 0.003],
    ]);
    m.kit.add(bell.skin(30, 16), BELL);
    for (let i = 0; i < 16; i += 1)
      m.kit.add(ball(0.03, 0.019, 0.03, 9), i % 2 ? LIGHT : BELL, {
        p: [Math.sin((i / 16) * TAU) * 0.135, -0.026, Math.cos((i / 16) * TAU) * 0.135],
      });
    m.kit.add(
      turned(
        [
          [0.13, -0.02],
          [0, 0.0],
        ],
        24,
      ),
      ['#B771C4', '#9857A8'],
    );
    // Four rings on top, as every moon jelly has them.
    for (let i = 0; i < 4; i += 1)
      m.kit.add(
        ring(0.026, 0.0068, 16, 7)
          .rotateX(Math.PI / 2 - 0.62)
          .translate(0, 0.124, 0.066)
          .rotateY((i + 0.5) * (TAU / 4)),
        LIGHT,
      );
    // It has an opinion.
    eyes(m.kit, [0.052, 0.04, 0.136], 0.027, [0.16, -0.05, 1], { lid: BELL, shut: 0.46 });
    m.kit.add(limb([-0.084, 0.088, 0.13], [-0.03, 0.074, 0.148], 0.0055, 0.0048, 7), ['#8E4FA0', '#713A84']).add(
      sweep(
        [
          [0.028, 0.082, 0.146],
          [0.056, 0.1, 0.132],
          [0.086, 0.092, 0.122],
        ],
        [0.0048, 0.006, 0.0045],
        { rows: 8, seg: 7 },
      ),
      ['#8E4FA0', '#713A84'],
    );
    m.kit.add(
      sweep(
        [
          [-0.018, 0.002, 0.158],
          [0.004, 0.0, 0.161],
          [0.024, 0.007, 0.158],
        ],
        0.0044,
        { rows: 8, seg: 6 },
      ),
      MOUTH,
    );
    const arms = Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) / 8) * TAU;
      const arm = m.part([Math.sin(a) * 0.092, -0.022, Math.cos(a) * 0.092]);
      const long = 0.2 + 0.05 * (i % 3);
      arm.kit.add(
        sweep(
          [
            [0, 0, 0],
            [0.014, -long * 0.3, 0.004],
            [-0.014, -long * 0.62, -0.004],
            [0.008, -long, 0],
          ],
          [0.0085, 0.0075, 0.006, 0.003],
          { rows: 18, seg: 6 },
        ),
        i % 2 ? LIGHT : BELL,
      );
      return arm;
    });
    for (const [x, z] of [
      [-0.03, 0.02],
      [0.03, 0.02],
      [0, -0.034],
    ])
      m.kit.add(
        sweep(
          [
            [x, 0, z],
            [x * 1.5 + 0.016, -0.08, z],
            [x * 1.2 - 0.014, -0.15, z],
            [x * 1.4, -0.215, z],
          ],
          [0.02, 0.018, 0.014, 0.004],
          { rows: 18, seg: 8 },
        ),
        LIGHT,
      );
    return ({ t, wild = 0 }) => {
      const k = Math.sin(t * (2.2 + wild * 6));
      m.group.scale.set(1 + 0.035 * k, 1 - 0.05 * k, 1 + 0.035 * k);
      arms.forEach(({ pivot }, i) => {
        pivot.rotation.x = 0.16 * Math.sin(t * 2.1 + i * 1.3) * (1 + wild);
        pivot.rotation.z = 0.16 * Math.cos(t * 1.8 + i * 2.1) * (1 + wild);
      });
    };
  },

  puffer(m) {
    const SKIN = ['#F2C24A', '#CB9427', 0.4];
    const SPOT = ['#C98A2B', '#A46A1C', 0.3];
    const R = 0.15;
    m.kit.add(ball(R, R * 0.96, R, 30), SKIN);
    m.kit.add(
      grid(
        (u, v) => {
          const a = u * TAU;
          const p = -Math.PI / 2 + v * (1.3 + 0.07 * Math.cos(a * 9) - 0.16 * Math.cos(a));
          return V(
            Math.sin(a) * Math.cos(p) * (R + 0.002),
            Math.sin(p) * (R * 0.96 + 0.002),
            Math.cos(a) * Math.cos(p) * (R + 0.002),
          );
        },
        54,
        9,
      ),
      PALE,
    );
    for (const d of spread(64)) {
      if (d[2] > 0.62 && Math.abs(d[1]) < 0.62) continue;
      const low = d[1] < -0.27;
      m.kit.add(
        spike(
          d.map((c) => c * R * (low ? 0.98 : 0.95)),
          d,
          0.042,
          0.0125,
          6,
        ),
        low ? WHITE : SPOT,
      );
    }
    eyes(m.kit, [0.068, 0.05, 0.112], 0.037, [0.34, 0.1, 1], { big: 0.56 });
    for (const s of [-1, 1])
      m.kit.add(limb([s * 0.036, 0.094, 0.133], [s * 0.094, 0.103, 0.11], 0.007, 0.0055, 7), SPOT);
    // Puffed cheeks around a very small mouth.
    m.kit
      .add(ring(0.0145, 0.0082, 16, 8), ['#F09A82', '#CE7260', 0.3], { p: [0, -0.012, 0.15] })
      .add(ball(0.012, 0.012, 0.004, 10), MOUTH, { p: [0, -0.012, 0.15] });
    const wings = [-1, 1].map((s) => {
      const w = m.part([s * 0.138, -0.012, 0.03]);
      w.kit.add(
        plate('M0,-0.018 C0.03,-0.04 0.062,-0.032 0.068,-0.004 C0.066,0.026 0.032,0.034 0,0.018 Z', 0.01, 0.003, 7),
        SPOT,
        { s: [s, 1, 1] },
      );
      return [s, w];
    });
    const rear = m.part([0, 0.005, -0.14]);
    fin(
      rear.kit,
      'M0.016,-0.012 C-0.02,-0.02 -0.05,-0.05 -0.066,-0.04 C-0.058,0 -0.058,0.01 -0.066,0.044 C-0.05,0.05 -0.02,0.022 0.016,0.014 Z',
      [0, 0, 0],
      SPOT,
    );
    fin(m.kit, 'M0.03,0 C0.02,-0.045 -0.02,-0.05 -0.036,0 Z', [0, 0.135, -0.04], SPOT);
    return ({ t, wild = 0 }) => {
      for (const [s, w] of wings) w.pivot.rotation.y = s * (0.35 + 0.5 * Math.sin(t * (9 + wild * 14)));
      rear.pivot.rotation.y = 0.4 * Math.sin(t * (7 + wild * 9));
      const k = 1 + 0.03 * Math.sin(t * 2.4) + wild * 0.05 * Math.sin(t * 13);
      m.group.scale.setScalar(k);
    };
  },

  salmon(m) {
    const fins = ['#7E94AE', '#5B7190', 0.3];
    const { hull, live } = fish(m, {
      rings: [
        [-0.2, 0.01, 0.024],
        [-0.18, 0.015, 0.027],
        [-0.1, 0.038, 0.057],
        [0, 0.052, 0.074],
        [0.1, 0.05, 0.066],
        [0.155, 0.037, 0.046],
        [0.195, 0.021, 0.027, -0.002],
        [0.212, 0.006, 0.009, -0.002],
      ],
      back: ['#5C84A8', '#41637F', 0.7],
      belly: SILVER,
      edge: 2.05,
      fins,
      tail: {
        path: 'M0.014,-0.024 L-0.066,-0.076 C-0.054,-0.03 -0.054,0.03 -0.066,0.076 L0.014,0.024 Z',
        rays: [
          [-0.004, -0.016, -0.05, -0.05],
          [-0.004, 0.016, -0.05, 0.05],
          [0, 0, -0.046, 0],
        ],
        ray: ['#6B819C', '#4E6480'],
      },
      side: { path: PADDLE, at: [0.044, -0.034, 0.082] },
      sideR: [0, 62, -30],
    });
    const PINK = ['#F58E7E', '#D2685C', 0.4];
    for (const s of [-1, 1])
      m.kit.add(
        hull.layer({
          z0: -0.17,
          z1: 0.118,
          a0: (v) => (s > 0 ? 1.16 - 0.1 * Math.sin(v * 3.1) : TAU - 2.06),
          a1: (v) => (s > 0 ? 2.06 : TAU - 1.16 + 0.1 * Math.sin(v * 3.1)),
          out: 0.002,
          seg: 12,
          rows: 18,
        }),
        PINK,
      );
    for (const s of [-1, 1])
      for (const [z, a] of [
        [0.085, 0.5],
        [0.06, 0.86],
        [0.03, 0.42],
        [0, 0.8],
        [-0.03, 0.46],
        [-0.06, 0.82],
        [-0.095, 0.5],
        [0.11, 0.84],
      ]) {
        const p = hull.at(z, s * a);
        m.kit.add(ball(0.0062, 0.0062, 0.0062, 7), ['#2F4A63', '#20364A'], { p: [p.x * 0.985, p.y * 0.985, p.z] });
      }
    fin(m.kit, 'M0.034,0 L0.018,-0.052 L-0.036,-0.006 L-0.036,0 Z', [0, 0.07, 0.0], fins);
    fin(m.kit, 'M0.012,0 C0.006,-0.022 -0.012,-0.024 -0.016,-0.012 L-0.008,0 Z', [0, 0.05, -0.118], PINK);
    fin(m.kit, 'M0.03,0 L-0.004,0.044 L-0.026,0 Z', [0, -0.056, -0.1], fins);
    // The hooked jaw he is so proud of.
    m.kit.add(
      sweep(
        [
          [0, -0.03, 0.15],
          [0, -0.034, 0.196],
          [0, -0.016, 0.226],
          [0, 0.006, 0.226],
        ],
        [0.02, 0.016, 0.0105, 0.005],
        { rows: 16, seg: 10 },
      ),
      SILVER,
    );
    eyes(m.kit, [0.03, 0.016, 0.152], 0.023, [0.88, 0.12, 0.48], { lid: ['#5C84A8', '#41637F', 0.7], shut: 0.34 });
    m.kit
      .add(
        hull.line(
          [
            [0.2, 2.0],
            [0.176, 2.02],
            [0.15, 2.1],
          ],
          0.0036,
          { rows: 8 },
        ),
        MOUTH,
      )
      .add(
        hull.line(
          [
            [0.2, -2.0],
            [0.176, -2.02],
            [0.15, -2.1],
          ],
          0.0036,
          { rows: 8 },
        ),
        MOUTH,
      );
    return live;
  },

  eel(m) {
    const BACK = ['#5D7358', '#3F5240', 0.8];
    const BELLY = ['#F0E3B4', '#CDBA84', 0.4];
    const way = Array.from({ length: 13 }, (_, i) => [0.115 * Math.sin(i * 0.98 + 0.4), 0, -0.4 + i * 0.0667]);
    const radii = [0.006, 0.024, 0.036, 0.043, 0.047, 0.05, 0.052, 0.053, 0.053, 0.053, 0.052, 0.052, 0.044, 0.016];
    const skin = tube(way, radii, V(0, 1, 0));
    m.kit.add(
      grid((u, v) => skin(u * TAU, v), 18, 60),
      BACK,
    );
    m.kit.add(
      grid((u, v) => skin(1.86 + u * (TAU - 3.72), 0.02 + v * 0.955, 0.002), 10, 60),
      BELLY,
    );
    // One long fin from the middle of the back around the tail.
    m.kit.add(
      grid(
        (u, v) => {
          const t = 0.62 - v * 0.61;
          const high = 0.036 * Math.sin(Math.PI * Math.min(1, v * 1.02 + 0.06)) ** 0.5;
          const a = u * TAU;
          const side = skin(Math.PI / 2, t, 0)
            .sub(skin(-Math.PI / 2, t, 0))
            .normalize();
          return skin(0, t, 0)
            .add(V(0, (Math.cos(a) * 0.5 + 0.35) * high, 0))
            .addScaledVector(side, Math.sin(a) * 0.005);
        },
        8,
        46,
      ),
      ['#7F9374', '#5B6D57', 0.4],
    );
    const nose = way.at(-1);
    for (const s of [-1, 1])
      eye(m.kit, [nose[0] + s * 0.034 - 0.006, 0.03, nose[2] - 0.058], 0.028, [s * 0.55, 0.3, 0.8], {
        lid: BACK,
        shut: 0.36,
      });
    m.kit.add(
      sweep(
        [
          [nose[0] - 0.034, -0.004, nose[2] - 0.034],
          [nose[0], -0.012, nose[2] + 0.016],
          [nose[0] + 0.034, -0.004, nose[2] - 0.034],
        ],
        0.0042,
        { rows: 14, seg: 6 },
      ),
      MOUTH,
    );
    return ({ t, wild = 0 }) => {
      m.group.rotation.y = 0.1 * Math.sin(t * (2 + wild * 8));
      m.group.rotation.z = 0.12 * wild * Math.sin(t * 9);
    };
  },

  cod(m) {
    const SKIN = ['#93A05C', '#6E7A40', 0.4];
    const fins = ['#AEB877', '#858F52', 0.2];
    const { hull, live } = fish(m, {
      rings: [
        [-0.2, 0.008, 0.014],
        [-0.18, 0.013, 0.019],
        [-0.1, 0.035, 0.044],
        [0, 0.056, 0.07, -0.004],
        [0.09, 0.06, 0.072, -0.006],
        [0.15, 0.048, 0.054, -0.006],
        [0.19, 0.029, 0.034, -0.008],
        [0.206, 0.008, 0.012, -0.008],
      ],
      back: SKIN,
      belly: PALE,
      edge: 1.86,
      fins,
      tail: { path: 'M0.014,-0.016 L-0.062,-0.058 C-0.05,-0.02 -0.05,0.02 -0.062,0.058 L0.014,0.016 Z' },
      side: { path: PADDLE, at: [0.054, -0.024, 0.07] },
      sideR: [0, 62, -26],
    });
    for (const s of [-1, 1]) {
      // The pale line along the side, with a little hump over the breast.
      m.kit.add(
        hull.line(
          [
            [0.12, s * 1.28],
            [0.07, s * 1.1],
            [0.02, s * 1.16],
            [-0.05, s * 1.44],
            [-0.18, s * 1.56],
          ],
          0.0042,
          { rows: 22, out: -0.001 },
        ),
        PALE,
      );
      for (const [z, a, r] of [
        [0.1, 0.72, 0.009],
        [0.06, 0.5, 0.011],
        [0.05, 1.46, 0.009],
        [0.02, 0.8, 0.011],
        [-0.02, 0.44, 0.01],
        [-0.03, 1.02, 0.01],
        [-0.075, 0.7, 0.009],
        [-0.085, 1.2, 0.007],
        [0.0, 1.5, 0.008],
        [-0.12, 0.6, 0.007],
        [0.13, 0.42, 0.007],
      ])
        m.kit.add(
          blot((t, z2, out) => hull.at(z2, t, out), s * a, z, r / 0.055, r, a * 9, 0.0022),
          ['#707B3C', '#535C2A', 0.3],
        );
    }
    for (const [z, y, k] of [
      [0.06, 0.062, 1],
      [-0.025, 0.057, 0.92],
      [-0.105, 0.036, 0.72],
    ])
      fin(
        m.kit,
        `M${0.032 * k},0 L${0.012 * k},${-0.046 * k} L${-0.034 * k},${-0.008 * k} L${-0.034 * k},0 Z`,
        [0, y, z],
        fins,
      );
    fin(m.kit, 'M0.032,0 L-0.004,0.036 L-0.034,0 Z', [0, -0.052, -0.06], fins);
    m.kit.add(
      sweep(
        [
          [0, -0.036, 0.186],
          [0, -0.062, 0.194],
          [0, -0.078, 0.184],
        ],
        [0.006, 0.0045, 0.003],
        { rows: 9, seg: 6 },
      ),
      PALE,
    );
    eyes(m.kit, [0.036, 0.022, 0.152], 0.027, [0.78, 0.2, 0.6]);
    smile(m.kit, [0, -0.012, 0.203], 0.024, 0.008, 0.0042, MOUTH, 0.02);
    return live;
  },

  angler(m) {
    const SKIN = ['#93705F', '#6B4C42', 0.3];
    const DARK = ['#7A5A4C', '#573C34', 0.2];
    const LIGHT = ['#D9B79A', '#B08F76', 0.2];
    const body = new Body([
      [-0.108, 0.004, 0.004, 0, 0],
      [-0.105, 0.03, 0.03, 0, 0],
      [-0.092, 0.1, 0.085, 0, 0],
      [-0.05, 0.158, 0.128, 0, 0],
      [0.0, 0.17, 0.134, 0, 0],
      [0.05, 0.142, 0.115, 0, -0.006],
      [0.088, 0.088, 0.075, 0, -0.012],
      [0.102, 0.03, 0.03, 0, -0.014],
      [0.105, 0.004, 0.004, 0, -0.014],
    ]);
    m.kit.add(body.skin(34, 20), SKIN);
    m.kit.add(body.cloth({ y0: -0.1, y1: -0.066, a0: -1.7, a1: 1.7, out: 0.002, seg: 26, rows: 5 }), LIGHT);
    // The mouth takes up most of the face and goes up at both ends.
    const rim = (v) => 0.98 * Math.sqrt(Math.max(0.0006, 1 - (1 - v) ** 2.2));
    const bent = (u, v, out) => {
      const a = -rim(v) + 2 * rim(v) * u;
      return body.point(body.at(-0.062 + 0.05 * v + 0.026 * a * a), a, out);
    };
    m.kit.add(
      grid((u, v) => bent(u, v, 0.0035), 30, 10),
      MOUTH,
    );
    m.kit.add(
      sweep(
        Array.from({ length: 11 }, (_, i) => bent(i / 10, 1, 0.004)),
        0.0075,
        { rows: 30, seg: 8 },
      ),
      DARK,
    );
    m.kit.add(
      sweep(
        Array.from({ length: 11 }, (_, i) => {
          const a = -0.98 + (1.96 * i) / 10;
          const v = 1 - (1 - (Math.abs(a) / 0.98) ** 2) ** (1 / 2.2);
          return body.point(body.at(-0.062 + 0.05 * v + 0.026 * a * a), a, 0.004);
        }),
        0.0075,
        { rows: 30, seg: 8 },
      ),
      DARK,
    );
    for (let i = 0; i < 9; i += 1) {
      const p = bent((i + 0.5) / 9, 1, 0.006);
      m.kit.add(spike([p.x, p.y, p.z], [0, -1, 0.12], i % 2 ? 0.02 : 0.028, 0.0072, 6), WHITE);
    }
    for (const a of [-0.6, -0.28, 0.06, 0.36, 0.68]) {
      const v = 1 - (1 - (Math.abs(a) / 0.98) ** 2) ** (1 / 2.2);
      const p = body.point(body.at(-0.062 + 0.05 * v + 0.026 * a * a), a, 0.006);
      m.kit.add(spike([p.x, p.y, p.z], [0, 1, 0.1], 0.021, 0.007, 6), WHITE);
    }
    for (const s of [-1, 1])
      eye(m.kit, [s * 0.058, 0.074, 0.062], 0.029, [-s * 0.16, 0.42, 0.9], { lid: DARK, shut: 0.34, big: 0.56 });
    for (const [a, y, r] of [
      [1.5, 0.03, 0.014],
      [-1.6, 0.0, 0.016],
      [2.4, 0.02, 0.018],
      [-2.3, 0.05, 0.014],
      [1.9, -0.03, 0.013],
      [-1.25, 0.045, 0.01],
      [3.1, -0.02, 0.016],
    ])
      m.kit.add(
        blot((x, v, out) => body.point(v, x, out), a, body.at(y), r / 0.15, r / 0.2, a * 7, 0.002),
        DARK,
      );
    // Its own rod, with a light at the end of it.
    const rod = m.part([0, 0.096, 0.0]);
    rod.kit.add(
      sweep(
        [
          [0, -0.01, -0.012],
          [0, 0.07, 0.0],
          [0, 0.11, 0.07],
          [0, 0.074, 0.142],
        ],
        [0.008, 0.0055, 0.0045, 0.0035],
        { rows: 22, seg: 7 },
      ),
      DARK,
    );
    rod.kit.add(ball(0.0235, 0.0235, 0.0235, 14), ['#FFF3A8', '#FFE27A', 0.2, 1], { p: [0, 0.052, 0.15] });
    const wings = [-1, 1].map((s) => {
      const w = m.part([s * 0.15, -0.045, -0.025]);
      w.kit.add(
        plate(
          'M0,-0.016 C0.03,-0.036 0.07,-0.04 0.084,-0.018 C0.088,0.004 0.074,0.022 0.052,0.024 C0.032,0.03 0.014,0.022 0,0.014 Z',
          0.012,
          0.004,
          7,
        ),
        DARK,
        { s: [s, 1, 1], r: [0, s * 24, 0] },
      );
      return [s, w];
    });
    const rear = m.part([0, -0.01, -0.12]);
    rear.kit.add(
      sweep(
        [
          [0, 0, 0.04],
          [0, 0, -0.03],
          [0, 0.004, -0.075],
        ],
        [0.07, 0.036, 0.016],
        { rows: 12, seg: 14 },
      ),
      SKIN,
    );
    fin(
      rear.kit,
      'M0.01,-0.014 C-0.02,-0.03 -0.05,-0.05 -0.066,-0.046 C-0.056,-0.01 -0.056,0.01 -0.066,0.046 C-0.05,0.05 -0.02,0.03 0.01,0.014 Z',
      [0, 0.004, -0.078],
      DARK,
      { thick: 0.012 },
    );
    return ({ t, wild = 0 }) => {
      rod.pivot.rotation.x = 0.08 * Math.sin(t * 2.3) + wild * 0.12 * Math.sin(t * 11);
      rod.pivot.rotation.z = 0.1 * Math.sin(t * 1.7);
      rear.pivot.rotation.y = 0.35 * Math.sin(t * (4 + wild * 12));
      for (const [s, w] of wings) w.pivot.rotation.z = s * 0.3 * Math.sin(t * (4 + wild * 12));
    };
  },

  redfish(m) {
    const SKIN = ['#F4604C', '#C93F3E', 0.4];
    const fins = ['#E24B42', '#B23338', 0.3];
    const { live } = fish(m, {
      rings: [
        [-0.17, 0.009, 0.018],
        [-0.15, 0.014, 0.024],
        [-0.08, 0.04, 0.066],
        [0, 0.058, 0.094],
        [0.08, 0.058, 0.084],
        [0.13, 0.044, 0.056, -0.004],
        [0.166, 0.025, 0.031, -0.01],
        [0.18, 0.007, 0.011, -0.012],
      ],
      back: SKIN,
      belly: ['#FFC4AE', '#E59A88', 0.3],
      edge: 2.12,
      fins,
      tail: { path: 'M0.014,-0.02 L-0.054,-0.056 C-0.046,-0.02 -0.046,0.02 -0.054,0.056 L0.014,0.02 Z' },
      side: {
        path: 'M0,0 C0.026,-0.024 0.07,-0.026 0.09,-0.002 C0.076,0.032 0.03,0.034 0,0.01 Z',
        at: [0.052, -0.024, 0.062],
        tone: ['#FF8C72', '#D9604F', 0.3],
      },
      sideR: [0, 58, -20],
    });
    fin(
      m.kit,
      'M0.088,0.012 L0.078,-0.03 L0.06,-0.012 L0.046,-0.046 L0.028,-0.024 L0.012,-0.052 L-0.004,-0.026 L-0.022,-0.046 L-0.036,-0.02 L-0.058,-0.044 C-0.078,-0.04 -0.088,-0.018 -0.09,0.024 Z',
      [0, 0.086, 0],
      fins,
      { thick: 0.01 },
    );
    fin(m.kit, 'M0.03,0 L0.006,0.05 L-0.032,0.004 Z', [0, -0.078, -0.05], fins);
    fin(m.kit, 'M0.024,0 L-0.01,0.046 L-0.028,0 Z', [0, -0.084, 0.045], fins);
    eyes(m.kit, [0.037, 0.022, 0.128], 0.036, [0.76, 0.1, 0.66], { ring: ['#FFD24A', '#E0A42E', 0.4], big: 0.54 });
    smile(m.kit, [0, -0.026, 0.177], 0.022, -0.007, 0.0045, ['#8E2434', '#6E1828'], 0.018);
    return live;
  },

  iceshark(m) {
    const SKIN = ['#8996AC', '#67748C', 0.3];
    const fins = ['#77859C', '#586580', 0.3];
    const { hull, live } = fish(m, {
      rings: [
        [-0.27, 0.012, 0.018],
        [-0.24, 0.018, 0.025],
        [-0.14, 0.05, 0.06],
        [0, 0.079, 0.088],
        [0.12, 0.078, 0.082],
        [0.2, 0.062, 0.062],
        [0.25, 0.041, 0.038, -0.002],
        [0.272, 0.014, 0.014, -0.004],
      ],
      back: SKIN,
      belly: ['#E3E8F2', '#B9C2D6', 0.3],
      edge: 2.0,
      fins,
      tail: {
        path: 'M0.014,-0.018 L-0.098,-0.108 C-0.084,-0.06 -0.066,-0.02 -0.034,0.004 L-0.056,0.062 L0.014,0.018 Z',
        thick: 0.014,
      },
      side: {
        path: 'M0,0 C0.03,-0.012 0.08,0.006 0.11,0.044 C0.07,0.046 0.02,0.04 0,0.02 Z',
        at: [0.07, -0.034, 0.08],
      },
      sideR: [58, 12, -12],
      swing: 0.3,
      seg: 28,
      rows: 24,
    });
    fin(m.kit, 'M0.04,0.008 L-0.006,-0.05 L-0.034,0.008 Z', [0, 0.084, 0.0], fins, { thick: 0.014 });
    fin(m.kit, 'M0.026,0.006 L-0.006,-0.03 L-0.024,0.006 Z', [0, 0.05, -0.16], fins, { thick: 0.012 });
    // Pale marks of four hundred years, and the gills.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i += 1)
        m.kit.add(
          hull.line(
            [
              [0.118 - i * 0.013, s * 1.3],
              [0.112 - i * 0.013, s * 1.62],
              [0.116 - i * 0.013, s * 1.9],
            ],
            0.0032,
            { rows: 8 },
          ),
          ['#56627A', '#414C62'],
        );
      for (const [z, a, r] of [
        [0.04, 0.7, 0.013],
        [-0.05, 1.1, 0.011],
        [-0.11, 0.6, 0.009],
        [0.16, 0.6, 0.009],
        [-0.02, 0.42, 0.008],
      ])
        m.kit.add(
          blot((x, z2, out) => hull.at(z2, x, out), s * a, z, r / 0.08, r, a * 11, 0.002),
          ['#A3AFC4', '#7F8CA4', 0.3],
        );
      // Eyebrows, as old as the rest.
      for (let i = 0; i < 6; i += 1)
        m.kit.add(
          spike(
            [s * (0.036 + i * 0.0052), 0.055 - i * 0.0035, 0.206 - i * 0.004],
            [s * (0.35 + i * 0.12), 0.32 - i * 0.05, 1],
            0.03 + (i % 2) * 0.008,
            0.0062,
            5,
          ),
          WHITE,
        );
    }
    eyes(m.kit, [0.05, 0.026, 0.199], 0.021, [0.62, -0.02, 0.78], { lid: SKIN, shut: 0.5 });
    m.kit.add(
      hull.line(
        [
          [0.21, 2.02],
          [0.245, 2.3],
          [0.262, Math.PI],
          [0.245, TAU - 2.3],
          [0.21, TAU - 2.02],
        ],
        0.0048,
        { rows: 26, out: 0.001 },
      ),
      MOUTH,
    );
    return live;
  },
};
