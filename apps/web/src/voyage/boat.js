/*
 * The own boat, put together like the child: a hull, a sail, something at the bow, and colours for
 * all of it. What it looks like never changes how fast it is.
 * Metres. The bow points to +z, y = 0 is the surface of the water.
 */

import * as THREE from 'three';
import { dice, picture, sheet, write } from '../bay.js';
import { content } from '../content.js';
import { clothMaterial, deep, dyeWith, Pieces } from '../dye.js';
import { ball, grid, Kit, limb, plate, ring, SHARED, slab, sweep, through, toon, turned } from '../kit.js';
import { alive } from '../packs/alive.js';
import { art } from '../packs/art.js';
import { body } from '../packs/draw.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const WOOD = [
  ['#DDA56A', '#C98A52'],
  ['#D3985C', '#BC7E48'],
  ['#E4B078', '#CD9159'],
];
const TIMBER = ['#A56B42', '#8A5633'];
const DARK = ['#6B4226', '#54331D'];
const CREAM = ['#FFF8EC', '#E9DEC9'];
const ROPE = ['#EADBBB', '#D0BC93'];
const GOLD = ['#FFD66B', '#E0A52A', 0.8];
const STEEL = ['#DCE2EF', '#A9B4CF', 0.6];
const board = (w, h, d, edge = 0.02) => slab(w, h, d, edge * 1.5, edge, 1, 1);

/** The slots of the dyed parts. MAIN carries the print. */
const [MAIN, TRIM, PLAIN, SECOND] = [0, 1, 6, 3];

/* ------------------------------------------------------------------ hulls */

/**
 * A bowl along z: at each place its half width, its keel and its rim. The angle runs from one rim
 * under the keel to the other, "full" makes the sides steeper.
 */
function bowl(from, to, half, keel, rim, { full = 0.8, thick = 0.06, rows = 44, seg = 34, bumps = null } = {}) {
  const at = (u, v, out) => {
    const z = from + (to - from) * v;
    const a = Math.PI * u;
    const [w, low, high] = [half(v) - out, keel(v) + out, rim(v)];
    const c = Math.cos(a);
    const s = Math.sin(a) ** full;
    const p = V(-Math.sign(c) * Math.abs(c) ** full * w, high - s * (high - low), z);
    if (bumps && !out) p.addScaledVector(V(p.x, p.y - high, 0).normalize(), bumps(a, v) * Math.min(1, s * 3));
    return p;
  };
  return {
    outer: grid((u, v) => at(u, v, 0), seg, rows),
    inner: grid((u, v) => at(u, v, thick), seg, rows, { inside: true }),
    /** The upper edge, as a line around the boat. */
    edge: (n = 40) => [
      ...Array.from({ length: n }, (_, i) => at(0, i / (n - 1), thick / 2)),
      ...Array.from({ length: n - 1 }, (_, i) => at(1, 1 - (i + 1) / (n - 1), thick / 2)),
    ],
  };
}
/** Planks to stand on, cut to a width that changes along the boat. */
function floor(kit, y, from, to, half, tones = WOOD) {
  const n = Math.round((to - from) / 0.3);
  for (let i = 0; i < n; i += 1) {
    const z = from + ((i + 0.5) * (to - from)) / n;
    const w = 2 * half((z - from) / (to - from));
    if (w > 0.2)
      kit.add(board(w, 0.06, (to - from) / n - 0.015, 0.012), tones[i % tones.length], { p: [0, y - 0.03, z] });
  }
}

/** Each hull fills a kit of fixed and one of dyed parts and says where one stands and where the mast is. */
export const HULLS = {
  deckel: {
    name: 'Kistendeckel',
    build(kit, dyed, extras) {
      const [w, l] = [2.3, 3.7];
      for (let i = 0; i < 7; i += 1)
        kit.add(board(w / 7 - 0.012, 0.12, l - (i % 2) * 0.05, 0.016), WOOD[i % 3], {
          p: [-w / 2 + (w / 7) * (i + 0.5), 0.26, 0],
        });
      for (const z of [-1.35, 1.35]) kit.add(board(w + 0.06, 0.1, 0.24), TIMBER, { p: [0, 0.15, z] });
      // Four kegs keep it afloat.
      for (const s of [-1, 1])
        for (const z of [-0.95, 0.95]) {
          dyed.add(
            sweep(
              [
                [s * 1.02, 0.02, z - 0.62],
                [s * 1.02, 0.02, z - 0.3],
                [s * 1.02, 0.02, z + 0.3],
                [s * 1.02, 0.02, z + 0.62],
              ],
              [0.2, 0.255, 0.255, 0.2],
              { rows: 14, seg: 22 },
            ),
            PLAIN,
            { shine: 0.3 },
          );
          for (const d of [-0.42, 0.42]) kit.add(ring(0.247, 0.018, 30, 6), STEEL, { p: [s * 1.02, 0.02, z + d] });
        }
      // A rail of rope around it, open at the side one climbs in from.
      const posts = [
        [-1.05, -1.72],
        [1.05, -1.72],
        [1.05, -0.1],
        [1.05, 1.72],
        [0, 1.78],
        [-1.05, 1.72],
        [-1.05, -0.1],
      ];
      for (const [x, z] of posts)
        kit
          .add(limb([x, 0.3, z], [x, 0.78, z], 0.04, 0.035, 8), TIMBER)
          .add(ball(0.052, 0.052, 0.052, 10), GOLD, { p: [x, 0.8, z] });
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 6],
        [6, 0],
      ]) {
        const [p, q] = [posts[a], posts[b]];
        for (const y of [0.72, 0.52])
          kit.add(
            sweep(
              [
                [p[0], y, p[1]],
                [(p[0] + q[0]) / 2, y - 0.07, (p[1] + q[1]) / 2],
                [q[0], y, q[1]],
              ],
              0.018,
              { rows: 10, seg: 6 },
            ),
            ROPE,
          );
      }
      for (const [x, z] of [
        [-1, -1.7],
        [1, -1.7],
        [-1, 1.7],
        [1, 1.7],
      ])
        kit.add(board(0.26, 0.03, 0.26, 0.008), GOLD, { p: [x, 0.325, z] });
      const label = sheet(
        1.3,
        0.4,
        picture(
          1.3,
          0.4,
          (ctx, cw, ch) => {
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#8A5633';
            write(ctx, 'OBEN', cw / 2, ch / 2 + 0.02, 0.34, {
              most: cw - 0.1,
              align: 'center',
              font: '700 # "Stardos Stencil"',
            });
          },
          { scale: 180 },
        ),
        { shade: '#FFFFFF' },
      );
      label.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      label.position.set(0.62, 0.326, 0.1);
      extras.push(label);
      return { deck: 0.32, mast: 0, seats: [-1.12, 1.02], bow: [0.78, 1.82], half: 1.3, length: 3.9 };
    },
  },
  nuss: {
    name: 'Nussschale',
    build(kit, dyed) {
      const half = through([0, 0.08, 0.3, 0.6, 0.88, 1], [0.02, 0.62, 1.14, 1.16, 0.62, 0.02]);
      const keel = through([0, 0.12, 0.5, 0.88, 1], [0.62, -0.18, -0.52, -0.14, 0.86]);
      const rim = through([0, 0.2, 0.5, 0.8, 1], [0.68, 0.6, 0.56, 0.68, 0.96]);
      const wrinkles = (a, v) =>
        0.045 * Math.sin(a * 9 + 2.2 * Math.sin(v * 7)) * Math.sin(v * 21 + 1.8 * Math.sin(a * 3)) +
        0.03 * Math.sin(v * 13 + a * 5);
      const shell = bowl(-1.9, 1.95, half, keel, rim, { full: 0.92, thick: 0.1, bumps: wrinkles, seg: 60, rows: 70 });
      dyed.add(shell.outer, PLAIN);
      // The furrows wander over the shell from bow to stern.
      const skin = (a, z) => {
        const v = (z + 1.9) / 3.85;
        const [w, low, high] = [half(v), keel(v), rim(v)];
        return [
          -Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.92 * w * 1.03,
          high - Math.sin(a) ** 0.92 * (high - low) * 1.03,
          z,
        ];
      };
      for (let i = 0; i < 9; i += 1) {
        const a = 0.34 + i * 0.31;
        const line = Array.from({ length: 13 }, (_, k) =>
          skin(
            a + 0.11 * Math.sin(k * 1.35 + i * 2.1) + 0.05 * Math.sin(k * 2.9 + i),
            -1.62 + k * 0.27 + 0.05 * Math.sin(i * 3),
          ),
        );
        dyed.add(sweep(line, [0.012, 0.034, 0.03, 0.034, 0.012], { rows: 44, seg: 6 }), 2);
      }
      kit.add(shell.inner, ['#F0D3A2', '#DDB87F']);
      kit.add(sweep(shell.edge(), 0.055, { rows: 120, seg: 8, closed: true }), ['#C98A52', '#A56B42']);
      floor(kit, 0.24, -1.32, 1.36, (t) => 0.88 * Math.sin(Math.PI * (0.14 + 0.72 * t)) ** 0.62, [WOOD[2], WOOD[0]]);
      return { deck: 0.24, mast: 0.02, seats: [-0.98, 0.98], bow: [1.02, 1.9], half: 1.2, length: 3.9 };
    },
  },
  wanne: {
    name: 'Badewanne',
    build(kit, dyed) {
      const half = through(
        [0, 0.012, 0.05, 0.13, 0.28, 0.72, 0.87, 0.95, 0.988, 1],
        [0.02, 0.28, 0.56, 0.82, 0.98, 1.0, 0.84, 0.57, 0.28, 0.02],
      );
      const keel = through([0, 0.03, 0.14, 0.5, 0.86, 0.97, 1], [0.9, 0.34, -0.16, -0.26, -0.14, 0.38, 0.94]);
      const rim = through([0, 0.3, 0.7, 1], [0.96, 0.74, 0.74, 1.0]);
      const shell = bowl(-1.85, 1.85, half, keel, rim, { full: 0.62, thick: 0.07, rows: 64 });
      dyed.add(shell.outer, PLAIN, { shine: 0.7 });
      kit.add(shell.inner, ['#FFFFFF', '#DDE3F2', 0.6]);
      kit.add(sweep(shell.edge(56), 0.075, { rows: 130, seg: 12, closed: true }), ['#FFFFFF', '#D5DCEE', 1]);
      kit.add(
        turned(
          [
            [0, 0.2],
            [0.9, 0.2],
          ].reverse(),
          40,
        ),
        ['#8ED4EA', '#6DBAD6', 0.4],
        { s: [1, 1, 1.8] },
      );
      floor(kit, 0.27, -1.4, 1.4, (t) => 0.78 * Math.sin(Math.PI * (0.14 + 0.72 * t)) ** 0.35, [WOOD[2], WOOD[0]]);
      // Lion's feet, which here serve as fins.
      for (const s of [-1, 1])
        for (const z of [-1.12, 1.12]) {
          kit
            .add(limb([s * 0.72, 0.04, z], [s * 0.98, -0.16, z * 1.08], 0.13, 0.09, 14), GOLD)
            .add(ball(0.13, 0.09, 0.16, 14), GOLD, { p: [s * 1.02, -0.2, z * 1.1] });
        }
      // The tap at the stern, with one drop that never falls.
      kit.add(limb([0, 0.95, -1.84], [0, 1.28, -1.84], 0.05, 0.05, 12), STEEL).add(
        sweep(
          [
            [0, 1.27, -1.84],
            [0, 1.42, -1.76],
            [0, 1.4, -1.58],
            [0, 1.26, -1.55],
          ],
          [0.055, 0.055, 0.052, 0.06],
          { rows: 18, seg: 12 },
        ),
        STEEL,
      );
      for (const s of [-1, 1])
        kit
          .add(limb([0, 1.16, -1.84], [s * 0.2, 1.18, -1.84], 0.03, 0.03, 8), STEEL)
          .add(ball(0.065, 0.065, 0.065, 12), s < 0 ? ['#E0527B', '#C63E68', 0.6] : ['#4FA7E0', '#3A86BE', 0.6], {
            p: [s * 0.23, 1.18, -1.84],
          });
      kit.add(ball(0.034, 0.05, 0.034, 10), ['#BFE9F6', '#8FCFE6', 1.4], { p: [0, 1.17, -1.55] });
      return { deck: 0.27, mast: 0.02, seats: [-0.92, 0.98], bow: [1.08, 1.84], half: 1.12, length: 3.8 };
    },
  },
  papier: {
    name: 'Papierschiff',
    build(kit, dyed, extras) {
      // A folded sheet has flat faces and hard edges, so every face stands for itself.
      const news = picture(
        3.6,
        1.1,
        (ctx, w, h) => {
          ctx.fillStyle = '#FBF7EC';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#4A5080';
          write(ctx, 'BUCHTER BOTE', 0.95, 0.42, 0.2);
          const small = { font: '700 # "Shantell Sans"' };
          write(ctx, 'Wetter: nass', 0.98, 0.6, 0.1, small);
          write(ctx, 'Verloren: 1 Schuh, rechts', 1.9, 0.6, 0.1, small);
          ctx.fillStyle = '#B9BCCB';
          const roll = dice(4);
          for (let x = 0.12; x < w - 0.3; x += 0.62)
            for (let y = 0.14; y < h; y += 0.075) {
              if (x > 0.7 && x < 2.9 && y > 0.18 && y < 0.66) continue;
              ctx.fillRect(x, y, 0.5 * (0.6 + 0.4 * roll()), 0.026);
            }
        },
        { scale: 220 },
      );
      const material = toon({ map: news });
      const faces = [];
      /** A flat face, seen from the side it is on, so that the news can be read from port and starboard. */
      const face = (side, ...points) => {
        const at = side < 0 ? points : [...points].reverse();
        const index = at.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
        const g = new THREE.BufferGeometry();
        g.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(
            index.flatMap((i) => at[i]),
            3,
          ),
        );
        g.setAttribute(
          'uv',
          new THREE.Float32BufferAttribute(
            index.flatMap((i) => [0.5 - (side * at[i][2]) / 4.6, (at[i][1] + 0.1) / 1.12]),
            2,
          ),
        );
        g.computeVertexNormals();
        faces.push(g);
        // Its back is blank paper.
        const back = new THREE.BufferGeometry();
        back.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(
            [...index].reverse().flatMap((i) => [at[i][0] * 0.985, at[i][1] + 0.004, at[i][2] * 0.985]),
            3,
          ),
        );
        back.computeVertexNormals();
        kit.add(back, ['#FFFFFF', '#DAD6E8']);
      };
      // Wide enough for a bear, or for somebody who brings a tub along.
      const [bow, stern] = [
        [0, 1.0, 2.3],
        [0, 1.0, -2.3],
      ];
      for (const s of [-1, 1]) {
        const [mid, front, back] = [
          [s * 1.5, 0.64, 0],
          [s * 0.16, -0.12, 1.3],
          [s * 0.16, -0.12, -1.3],
        ];
        face(s, back, front, mid);
        face(s, front, bow, mid);
        face(s, back, mid, stern);
        // The fold in the middle that sticks up, as on every boat of paper.
        face(s, [s * 0.2, 0.24, -0.46], [s * 0.2, 0.24, 0.46], [0, 1.5, 0]);
      }
      // The keel, where the two sides are folded together.
      const [kl, kr] = [
        [-0.16, -0.12],
        [0.16, -0.12],
      ];
      for (const [a, b, c] of [
        [[...kl, 1.3], [...kr, 1.3], bow],
        [[...kl, -1.3], [...kr, -1.3], stern],
        [
          [...kl, 1.3],
          [...kr, 1.3],
          [...kr, -1.3],
        ],
        [
          [...kl, 1.3],
          [...kr, -1.3],
          [...kl, -1.3],
        ],
      ])
        for (const order of [
          [a, b, c],
          [c, b, a],
        ]) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(order.flat(), 3));
          g.computeVertexNormals();
          kit.add(g, ['#FFFFFF', '#DAD6E8']);
        }
      const mesh = new THREE.Mesh(tint(joined(faces), ['#FFFFFF', '#D5D0E4']), material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      extras.push(mesh);
      for (const s of [-1, 1])
        for (const e of [bow, stern]) dyed.add(limb([s * 1.5, 0.64, 0], e, 0.03, 0.022, 7), PLAIN);
      floor(kit, 0.3, -1.36, 1.36, (t) => 0.28 + 0.58 * (1 - Math.abs(t * 2 - 1)), [
        ['#F4EEDD', '#DCD3BE'],
        ['#EDE5D0', '#D3C8B0'],
      ]);
      return { deck: 0.3, mast: 0, seats: [-0.86, 0.84], bow: [1.0, 2.23], half: 1.4, length: 4.6 };
    },
  },
  schuh: {
    name: 'Holzschuh',
    build(kit, dyed) {
      // An oval that opens at the top. Towards the toe the opening closes.
      const half = through([0, 0.05, 0.25, 0.55, 0.8, 0.95, 1], [0.1, 0.62, 0.98, 1.08, 1.06, 0.62, 0.05]);
      const low = through([0, 0.1, 0.4, 0.7, 0.9, 1], [0.1, -0.24, -0.28, -0.3, -0.08, 0.55]);
      const high = through([0, 0.12, 0.35, 0.55, 0.72, 0.9, 1], [1.02, 1.0, 0.82, 0.98, 0.98, 0.78, 0.62]);
      const gap = (v) => (v < 0.42 ? 1 : v > 0.64 ? 0 : 1 - ((v - 0.42) / 0.22) ** 2);
      const at = (u, v, out) => {
        const z = -1.95 + 4.05 * v;
        const open = (Math.PI / 2) * 0.86 * gap(v);
        const a = open + (TAU - 2 * open) * u;
        const [w, l, h] = [half(v) - out, low(v) + out, high(v) - (v > 0.5 ? out : 0)];
        const [s, c] = [Math.sin(a), Math.cos(a)];
        return V(
          -Math.sign(s) * Math.abs(s) ** 0.82 * w,
          (h + l) / 2 + (Math.sign(c) * Math.abs(c) ** 0.86 * (h - l)) / 2,
          z,
        );
      };
      dyed.add(
        grid((u, v) => at(u, v, 0), 56, 60),
        PLAIN,
        { shine: 0.5 },
      );
      dyed.add(
        grid((u, v) => at(u, v * 0.995, 0.09), 44, 46, { inside: true }),
        TRIM,
      );
      const rim = [];
      for (let i = 0; i <= 24; i += 1) rim.push(at(0, (i / 24) * 0.64, 0.045));
      for (let i = 23; i >= 0; i -= 1) rim.push(at(1, (i / 24) * 0.64, 0.045));
      dyed.add(sweep(rim, 0.05, { rows: 110, seg: 9, closed: true }), TRIM);
      // Painted tulips on the toe.
      const flower = (x, z, turn) => {
        const y = high(0.5 + (z - 0.08) / 4.05);
        for (const [dx, r] of [
          [-0.09, -24],
          [0.09, 24],
          [0, 0],
        ])
          dyed.add(
            ball(0.07, 0.02, 0.15, 14),
            SECOND,
            {},
            { p: [x + dx, y + 0.012, z + (dx ? 0.02 : 0.05)], r: [turn, r, 0] },
          );
        kit.add(limb([x, y, z - 0.08], [x, y + 0.01, z - 0.34], 0.018, 0.018, 6), ['#5DBB78', '#3D9467']);
      };
      flower(0, 1.12, 6);
      flower(-0.42, 0.98, 6);
      flower(0.42, 0.98, 6);
      floor(kit, 0.26, -1.6, 0.98, (t) => 0.86 * Math.sin(Math.PI * Math.min(0.5, 0.12 + 0.62 * t)) ** 0.5);
      return { deck: 0.26, mast: 0.02, seats: [-1.02, 0.86], bow: [0.92, 1.66], half: 1.14, length: 4.1 };
    },
  },
  schirm: {
    name: 'Regenschirm',
    build(kit, dyed) {
      // Eight panels of cloth between the ribs. The rim swings from rib to rib.
      const n = 8;
      const rise = (r) => -0.42 + 1.12 * (r / 2.05) ** 2.1;
      const at = (a, r, sag) => {
        const inside = Math.abs(Math.sin((a * n) / 2));
        const rr = r * (1 - 0.1 * inside * (r / 2.05) ** 3);
        return V(Math.sin(a) * rr, rise(r) - sag * inside * (r / 2.05) ** 1.5, Math.cos(a) * rr * 1.08);
      };
      for (let k = 0; k < n; k += 1) {
        const panel = (out, inside) =>
          grid((u, v) => at(((k + (inside ? 1 - u : u)) / n) * TAU, 0.03 + v * 2.02, 0.09).add(V(0, out, 0)), 9, 18);
        dyed.add(panel(0, true), k % 2 ? TRIM : PLAIN).add(panel(0.03, false), k % 2 ? TRIM : PLAIN);
        const rib = Array.from({ length: 7 }, (_, i) => at((k / n) * TAU, 0.05 + i * 0.335, 0).add(V(0, 0.04, 0)));
        kit.add(sweep(rib, 0.022, { rows: 20, seg: 6 }), STEEL);
        kit.add(ball(0.045, 0.045, 0.045, 10), STEEL, { p: at((k / n) * TAU, 2.08, 0).toArray() });
      }
      kit.add(limb([0, -0.42, 0], [0, -0.72, 0], 0.05, 0.02, 10), STEEL);
      floor(kit, 0.2, -1.36, 1.36, (t) => 1.3 * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.7);
      return { deck: 0.2, mast: 0, seats: [-0.92, 0.92], bow: [0.7, 1.98], half: 1.5, length: 4.3, hook: true };
    },
  },
};

/** Joins flat faces and keeps their places on the picture, which a Kit would drop. */
const joined = (parts) => {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const size = name === 'uv' ? 2 : 3;
    out.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        parts.flatMap((g) => [...g.attributes[name].array]),
        size,
      ),
    );
  }
  return out;
};
function tint(geometry, [light, shade]) {
  const { count } = geometry.attributes.position;
  const [a, b] = [new THREE.Color(light), new THREE.Color(shade)];
  const fill = (c) =>
    new THREE.BufferAttribute(
      Float32Array.from({ length: count * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]),
      3,
    );
  geometry.setAttribute('tone', fill(a));
  geometry.setAttribute('shade', fill(b));
  geometry.setAttribute('fx', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  return geometry;
}

/* ------------------------------------------------------------------ sails */

/** Heights above the deck: nobody's face is ever behind the cloth. */
const [FOOT, TOP] = [2.12, 4.35];
/** The mast goes on above the sail, so that the pennant is always seen. */
const MAST = TOP + 0.92;
/** Each sail hangs around the mast at x = z = 0 and fills to +x. at() gives the place on the cut cloth. */
export const SAILS = {
  dreieck: {
    name: 'Dreieck',
    turn: 0,
    build(kit, dyed) {
      const at = (u, v, out = 0) => {
        const long = 2.0 * (1 - v);
        const belly =
          0.3 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * Math.sin(Math.PI * (0.12 + 0.8 * v)) * (1 - 0.6 * v);
        return V(belly + out, FOOT + 0.06 + v * 2.2, -0.08 - u * long);
      };
      const how = { cut: { cell: 0.34 } };
      dyed.add(
        grid((u, v) => at(u, v), 26, 30),
        MAIN,
        how,
      );
      kit.add(limb([0, FOOT, 0.12], [0, FOOT, -2.2], 0.045, 0.035, 10), TIMBER);
      dyed
        .add(
          sweep(
            Array.from({ length: 12 }, (_, i) => at(1, i / 11)),
            0.022,
            { rows: 26, seg: 6 },
          ),
          TRIM,
        )
        .add(
          sweep(
            Array.from({ length: 8 }, (_, i) => at(i / 7, 0)),
            0.022,
            { rows: 20, seg: 6 },
          ),
          TRIM,
        );
    },
  },
  viereck: {
    name: 'Viereck',
    turn: 48,
    build(kit, dyed) {
      const at = (u, v) => {
        const w = 1.18 + 0.1 * (1 - v);
        return V(
          (u - 0.5) * 2 * w,
          FOOT + 0.02 + v * 2.05,
          0.1 + 0.5 * Math.sin(Math.PI * (0.06 + 0.88 * u)) * Math.sin(Math.PI * (0.1 + 0.82 * v)),
        );
      };
      dyed.add(grid(at, 30, 28), MAIN, { cut: { cell: 0.34 } });
      kit.add(limb([-1.36, TOP - 0.14, 0.06], [1.36, TOP - 0.14, 0.06], 0.045, 0.045, 10), TIMBER);
      for (const s of [-1, 1])
        kit
          .add(ball(0.06, 0.06, 0.06, 10), GOLD, { p: [s * 1.38, TOP - 0.14, 0.06] })
          .add(limb([s * 1.27, FOOT + 0.04, 0.16], [s * 0.05, FOOT - 0.62, 0.02], 0.014, 0.014, 5), ROPE);
      for (const line of [(i) => at(i / 9, 0), (i) => at(0, i / 9), (i) => at(1, i / 9)])
        dyed.add(
          sweep(
            Array.from({ length: 10 }, (_, i) => line(i)),
            0.022,
            { rows: 20, seg: 6 },
          ),
          TRIM,
        );
    },
  },
  hemd: {
    name: 'Hemd',
    turn: 48,
    build(kit, dyed) {
      // A shirt on its line, blown up from below.
      const y0 = FOOT + 0.02;
      const wide = through([0, 0.55, 0.8, 0.93, 1], [0.98, 0.8, 0.86, 0.62, 0.3]);
      const deepness = through([0, 0.4, 0.85, 1], [0.5, 0.42, 0.24, 0.16]);
      const how = { cut: { cell: 0.34 } };
      dyed.add(
        grid(
          (u, v) => {
            const a = u * TAU;
            const e = 0.8;
            const [s, c] = [Math.sin(a), Math.cos(a)];
            return V(
              Math.sign(s) * Math.abs(s) ** e * wide(v),
              y0 + v * 1.82,
              0.12 + Math.sign(c) * Math.abs(c) ** e * deepness(v),
            );
          },
          44,
          28,
        ),
        MAIN,
        how,
      );
      for (const s of [-1, 1]) {
        dyed.add(
          sweep(
            [
              [s * 0.62, y0 + 1.5, 0.12],
              [s * 1.0, y0 + 1.62, 0.12],
              [s * 1.42, y0 + 1.6, 0.14],
            ],
            [0.3, 0.27, 0.27],
            { rows: 14, seg: 22, caps: false },
          ),
          MAIN,
          how,
        );
        dyed.add(ring(0.27, 0.03, 24, 8), TRIM, {}, { p: [s * 1.42, y0 + 1.6, 0.14], r: [0, 90, 0] });
        kit.add(board(0.05, 0.18, 0.05, 0.01), WOOD[2], { p: [s * 0.95, y0 + 1.92, 0.12] });
      }
      dyed.add(ring(0.31, 0.04, 30, 8), TRIM, {}, { p: [0, y0 + 1.82, 0.12], r: [90, 0, 0], s: [1, 0.54, 1] });
      dyed.add(
        sweep(
          Array.from({ length: 25 }, (_, i) => {
            const a = (i / 24) * TAU;
            return [
              Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.8 * 0.985,
              y0 + 0.02,
              0.12 + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * 0.505,
            ];
          }),
          0.03,
          { rows: 60, seg: 7 },
        ),
        TRIM,
      );
      for (let i = 0; i < 4; i += 1)
        kit.add(ball(0.045, 0.045, 0.02, 12), CREAM, {
          p: [0, y0 + 0.35 + i * 0.38, 0.13 + deepness(0.2 + i * 0.21) + 0.01],
        });
      kit.add(limb([-1.5, TOP - 0.2, 0.06], [1.5, TOP - 0.2, 0.06], 0.04, 0.04, 10), TIMBER);
    },
  },
  blatt: {
    name: 'Blatt',
    turn: 40,
    build(kit, dyed) {
      const w = (v) => 1.3 * Math.sin(Math.PI * v ** 0.78) ** 0.8;
      const at = (u, v, out = 0) => {
        const x = (u - 0.5) * 2 * w(v);
        const ripple = 0.05 * Math.sin(v * 24) * Math.abs(u - 0.5) * 2;
        return V(
          x,
          FOOT - 0.12 + v * 2.5,
          0.14 + 0.42 * Math.sin(Math.PI * v) * (1 - Math.abs(u * 2 - 1) ** 2 * 0.7) + ripple + out,
        );
      };
      dyed.add(
        grid((u, v) => at(u, v), 28, 36),
        MAIN,
        { cut: { cell: 0.34 } },
      );
      dyed.add(
        sweep(
          Array.from({ length: 12 }, (_, i) => at(0.5, 0.01 + (i / 11) * 0.97, 0.012)),
          [0.04, 0.03, 0.01],
          { rows: 30, seg: 7 },
        ),
        TRIM,
      );
      for (let i = 1; i < 6; i += 1)
        for (const s of [-1, 1]) {
          const v = i * 0.145;
          dyed.add(
            sweep(
              [0, 0.33, 0.66, 0.92].map((t) => at(0.5 + (s * t) / 2, Math.min(0.97, v + 0.13 * t), 0.012)),
              [0.02, 0.016, 0.008],
              { rows: 12, seg: 5 },
            ),
            TRIM,
          );
        }
      kit.add(
        sweep(
          [
            [0, FOOT - 0.5, 0],
            [0, FOOT - 0.3, 0.1],
            [0, FOOT - 0.1, 0.15],
          ],
          0.035,
          { rows: 10, seg: 8 },
        ),
        ['#5DBB78', '#3D9467'],
      );
    },
  },
};

/* ------------------------------------------------------------------ at the bow */

export const BOWS = {
  keine: { name: 'Ohne' },
  stern: {
    name: 'Stern',
    build(kit) {
      const d = Array.from(
        { length: 10 },
        (_, i) =>
          `${i ? 'L' : 'M'}${(Math.sin((i * TAU) / 10) * (i % 2 ? 0.14 : 0.3)).toFixed(3)},${(-Math.cos((i * TAU) / 10) * (i % 2 ? 0.14 : 0.3)).toFixed(3)}`,
      ).join(' ');
      kit
        .add(plate(`${d} Z`, 0.1, 0.03, 4), GOLD, { p: [0, 0.42, 0.02], r: [0, 90, 0] })
        .add(limb([0, -0.05, 0], [0, 0.2, 0], 0.035, 0.03, 8), TIMBER);
    },
  },
  ente: {
    name: 'Ente',
    build(kit) {
      const Y = ['#FFD24A', '#F0B32C', 1];
      kit
        .add(ball(0.24, 0.2, 0.3, 26), Y, { p: [0, 0.18, -0.02] })
        .add(ball(0.17, 0.17, 0.17, 24), Y, { p: [0, 0.46, 0.1] });
      kit.add(ball(0.09, 0.09, 0.14, 14), Y, { p: [0, 0.27, -0.29], r: [38, 0, 0] });
      kit.add(ball(0.085, 0.03, 0.09, 16), ['#F2943A', '#D67A22', 0.5], { p: [0, 0.43, 0.28] });
      for (const s of [-1, 1])
        kit
          .add(ball(0.028, 0.034, 0.016, 10), ['#1E2452'], { p: [s * 0.075, 0.5, 0.245], r: [0, s * 22, 0] })
          .add(ball(0.05, 0.11, 0.17, 14), ['#FFDC6E', '#F0B32C', 0.6], {
            p: [s * 0.22, 0.2, -0.04],
            r: [0, 0, s * -10],
          });
    },
  },
  moewe: {
    name: 'Möwe',
    build(kit) {
      const [W, G] = [
        ['#FFF8EC', '#E3D3B4', 0.2],
        ['#A56B42', '#8A5633', 0.2],
      ];
      kit.add(
        sweep(
          [
            [0, 0.02, -0.34],
            [0, 0.18, -0.12],
            [0, 0.3, 0.1],
            [0, 0.52, 0.16],
          ],
          [0.04, 0.17, 0.17, 0.11],
          { rows: 26, seg: 20 },
        ),
        W,
      );
      kit
        .add(ball(0.135, 0.13, 0.15, 20), W, { p: [0, 0.58, 0.19] })
        .add(limb([0, 0.57, 0.31], [0, 0.53, 0.47], 0.045, 0.012, 10), GOLD);
      for (const s of [-1, 1]) {
        kit.add(ball(0.022, 0.026, 0.012, 9), ['#1E2452'], { p: [s * 0.075, 0.62, 0.295], r: [0, s * 26, 0] });
        kit.add(
          sweep(
            [
              [s * 0.14, 0.3, 0.08],
              [s * 0.38, 0.52, -0.08],
              [s * 0.62, 0.5, -0.3],
            ],
            [0.07, 0.085, 0.02],
            { rows: 16, seg: 12, flat: 0.4 },
          ),
          G,
        );
      }
    },
  },
};

/** What costs stars on the market. Everything else comes with the crate. */
export const PRICES = Object.fromEntries(
  Object.values(content.shop).flatMap(({ piece = '', price }) =>
    /^(hull|sail|bow) /.test(piece) ? [[piece, price]] : [],
  ),
);
/** The order of the pictures on img/boot.webp. */
export const PICTURES = [
  ['hull', HULLS],
  ['sail', SAILS],
  ['bow', BOWS],
].flatMap(([part, all]) => Object.keys(all).map((id) => `${part} ${id}`));

/* ------------------------------------------------------------------ the boat */

export const START = {
  hull: 'deckel',
  a: '#E0527B',
  b: '#FFD24A',
  sail: 'dreieck',
  c: '#FFF3C4',
  d: '#E0527B',
  print: 'ringel',
  bow: 'keine',
};

/** Whatever somebody with a later version of the page has on their boat looks like the first one here. */
const known = (all, part, recipe) => (Object.hasOwn(all, recipe[part]) ? recipe[part] : START[part]);
const fitting = (recipe) => ({
  ...recipe,
  hull: known(HULLS, 'hull', recipe),
  sail: known(SAILS, 'sail', recipe),
  bow: known(BOWS, 'bow', recipe),
});

/** What somebody owns that hangs at the bow of their boat: the last they have bought, or nothing. */
export const gearOf = (owned) => owned.findLast((id) => content.shop[id]?.gear === 'bow') ?? null;
/** So far behind the figurehead it is made fast, on a post that is twice as thick as this. */
const [FAST, POST] = [0.25, 0.05];

export class Boat {
  constructor() {
    this.group = new THREE.Group();
    /** All that rocks on the waves. */
    this.hull = new THREE.Group();
    this.rig = new THREE.Group();
    this.top = new THREE.Group();
    this.prow = new THREE.Group();
    this.fore = new THREE.Group();
    this.group.add(this.hull);
    this.hull.add(this.rig, this.top, this.prow, this.fore);
    this.paint = clothMaterial();
    this.cloth = clothMaterial();
    this.keys = {};
    this.parts = {};
    /** How much of the sail is set, from 0 to 1. */
    this.hoisted = 1;
  }
  swap(name, key, parent, make) {
    if (this.keys[name] === key) return;
    this.keys[name] = key;
    for (const old of this.parts[name] ?? []) {
      old.removeFromParent();
      old.traverse(({ geometry }) => geometry?.dispose());
    }
    this.parts[name] = make().filter(Boolean);
    for (const mesh of this.parts[name]) parent.add(mesh);
  }
  /** So far below a place on board there is something that carries a post as thick as this. */
  #under({ x, y, z }, r) {
    this.hull.updateWorldMatrix(true, true);
    const far = [V(0, 0, 0), V(r, 0, 0), V(-r, 0, 0), V(0, 0, r), V(0, 0, -r)].map((aside) => {
      const from = this.hull.localToWorld(V(x, y, z).add(aside));
      const down = this.hull
        .localToWorld(V(x, y - 1, z).add(aside))
        .sub(from)
        .normalize();
      return new THREE.Raycaster(from, down).intersectObjects(this.parts.hull)[0]?.distance ?? 0;
    });
    return Math.min(...far);
  }
  /** gear: what hangs at the bow besides, by the name of its ware. It is no part of the recipe, because it does something. */
  set(wanted, gear = null) {
    const recipe = fitting(wanted);
    this.recipe = recipe;
    this.swap('hull', recipe.hull, this.hull, () => {
      const [kit, dyed, extras] = [new Kit(), new Pieces(), []];
      this.plan = HULLS[recipe.hull].build(kit, dyed, extras);
      const { deck, mast, hook } = this.plan;
      // The mast. An upturned umbrella brings its own, with a handle at the top.
      const tone = hook ? STEEL : TIMBER;
      kit.add(limb([0, deck - 0.1, mast], [0, deck + MAST, mast], 0.075, 0.045, 14), tone);
      kit.add(
        turned(
          [
            [0, 0],
            [0.15, 0],
            [0.15, 0.07],
            [0.09, 0.12],
            [0, 0.12],
          ],
          20,
        ),
        DARK,
        { p: [0, deck, mast] },
      );
      if (hook)
        kit.add(
          sweep(
            [
              [0, deck + 0.95, mast],
              [0, deck + 1.35, mast],
            ],
            0.085,
            { rows: 4, seg: 14 },
          ),
          DARK,
        );
      kit.add(ball(0.085, 0.085, 0.085, 14), GOLD, { p: [0, deck + MAST + 0.05, mast] });
      // A lantern on its arm, at the side away from the talkers' faces.
      kit
        .add(limb([0, deck + 1.86, mast], [-0.34, deck + 1.94, mast], 0.022, 0.018, 7), tone)
        .add(limb([-0.33, deck + 1.93, mast], [-0.33, deck + 1.8, mast], 0.007, 0.007, 5), DARK);
      kit.add(
        turned(
          [
            [0, 0],
            [0.085, 0],
            [0.095, 0.03],
            [0.08, 0.05],
            [0.08, 0.2],
            [0.1, 0.22],
            [0.03, 0.3],
            [0, 0.3],
          ],
          18,
        ),
        DARK,
        { p: [-0.33, deck + 1.5, mast] },
      );
      kit.add(
        turned(
          [
            [0.083, 0.055],
            [0.09, 0.12],
            [0.083, 0.195],
          ],
          18,
        ),
        ['#FFE9A0', '#FFD24A', 0, -1],
        { p: [-0.33, deck + 1.5, mast] },
      );
      return [kit.mesh(), dyed.mesh([0, 0, 0], this.paint), ...extras];
    });
    const { deck, mast, bow } = this.plan;
    this.rig.position.set(0, deck, mast);
    this.top.position.set(0, deck + MAST - 0.06, mast);
    this.prow.position.set(0, bow[0], bow[1]);
    this.fore.position.set(0, bow[0], bow[1] - FAST);
    this.swap('sail', recipe.sail, this.rig, () => {
      const [kit, dyed] = [new Kit(), new Pieces()];
      SAILS[recipe.sail].build(kit, dyed);
      const cloth = dyed.mesh([0, 0, 0], this.cloth);
      this.sail = cloth;
      return [kit.mesh(), cloth];
    });
    this.swap('bow', recipe.bow, this.prow, () => {
      if (!BOWS[recipe.bow].build) return [];
      const kit = new Kit();
      BOWS[recipe.bow].build(kit);
      return [kit.mesh()];
    });
    this.gear = art.gear[gear] ?? null;
    this.swap('gear', this.gear && `${gear} ${recipe.hull}`, this.fore, () => {
      this.lives = null;
      if (!this.gear) return [];
      const made = body(this.gear, { material: SHARED });
      this.lives = alive(made, this.gear.moves);
      // It stands on a post, for hardly any hull goes on right below it.
      const low = 0.01 - this.#under(this.fore.position, POST);
      return [made.group, new Kit().add(limb([0, low, 0], [0, 0, 0], POST, POST * 0.85, 10), TIMBER).mesh()];
    });
    const { a, b, c, d, print } = recipe;
    dyeWith(this.paint, [a, b, deep(a, 2), b, '#FFF8EC', '#3A3350', a]);
    dyeWith(this.cloth, [c, d, deep(d), d, '#FFF8EC', '#3A3350', c]);
    this.cloth.userData.uniforms.uPrint.value = Math.max(
      0,
      ['uni', 'ringel', 'punkte', 'karo', 'sterne', 'herzen', 'wellen'].indexOf(print),
    );
    return this;
  }
  /** Hoists a pennant to the top of the mast, where it flies to the side. */
  hoist(pennant) {
    this.flag?.removeFromParent();
    this.flag = pennant;
    pennant.scale.setScalar(0.62);
    pennant.rotation.set(0, Math.PI / 2, Math.PI / 2);
    pennant.position.set(0, -0.36, -0.03);
    this.top.add(pennant);
  }
  /** Where somebody stands: 0 is at the tiller, 1 at the bow. */
  seat(n) {
    return this.hull.localToWorld(V(0, this.plan.deck, this.plan.seats[n]));
  }
  /** Where the cargo goes: between the two seats, beside the mast. */
  get middle() {
    return this.hull.localToWorld(V(0, this.plan.deck + 0.1, this.plan.mast + 0.35));
  }
  /** Its light, as a place in the world and how far that shines: the lamp at the mast, or a larger one at the bow. */
  get light() {
    const [lamp] = this.gear?.lamps ?? [];
    return lamp
      ? [this.fore.localToWorld(V(...lamp.at)), lamp.r]
      : [this.hull.localToWorld(V(-0.33, this.plan.deck + 1.62, this.plan.mast)), 5.5];
  }
  /** Waves, wind in the sail, and leaning into a turn. */
  move(t, dt, { speed = 0, lean = 0, wind = 1, sails = true } = {}) {
    const go = Math.min(1, speed / 3);
    this.hoisted += ((sails ? 1 : 0) - this.hoisted) * Math.min(1, dt * 3.2);
    this.hull.position.y = 0.05 * Math.sin(t * 1.35) + 0.03 * Math.sin(t * 2.3 + 1);
    this.hull.rotation.set(
      -0.02 * go + (0.018 + 0.022 * go) * Math.sin(t * 1.5 + 0.6),
      0,
      0.03 * Math.sin(t * 1.1) + lean * 0.12,
    );
    const turn = (SAILS[this.recipe.sail].turn * Math.PI) / 180;
    this.rig.rotation.y = turn + 0.05 * Math.sin(t * 0.9) + lean * 0.3;
    const puff = 0.55 + 0.55 * go + 0.05 * Math.sin(t * 3.1) * wind;
    // A triangle comes down to its boom, everything else is furled to the yard.
    const high = 0.07 + 0.93 * this.hoisted;
    const triangle = this.recipe.sail === 'dreieck';
    this.sail.scale.set(triangle ? puff * (0.45 + 0.55 * this.hoisted) : 1, high, triangle ? 1 : 0.5 + puff * 0.5);
    this.sail.position.y = (triangle ? FOOT + 0.06 : TOP - 0.16) * (1 - high);
    this.flag?.userData.flutter(t * 1.4, 0.5 + go * 0.7);
    this.lives?.move(dt);
  }
}
