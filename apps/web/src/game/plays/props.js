/* What the plays in the telescope need and nobody else has. Metres; whatever moves looks to +z. */
import * as THREE from 'three';
import { ball, band, bow, grid, Kit, limb, plate, ring, slab, sweep, turned } from '../../kit.js';
import { PLACES } from '../../land.js';
import { eye, mound, smile, spike, TAU } from '../fauna/parts.js';

/** Far enough out from the lighthouse that no shore gets into the picture. */
export const OUT = { x: PLACES.tower.x - 62, z: PLACES.tower.z - 30 };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SUN = ['#FFD24A', '#F0AE32', 0.4];
const BEAK = ['#FF8A3A', '#E06A20', 0.4];
const BERRY = ['#E0527B', '#C63E68', 0.3];
const CREAM = ['#FFF8EC', '#E4D8C6'];
const INK = ['#2B2742', '#1D1930', 0.9];
const SAND = ['#F6DDA8', '#DDB97C'];
const GRASS = ['#8FD07C', '#62AE62'];
const BARK = ['#B98A5E', '#946A45'];
const BRASS = ['#FFD66B', '#E0A52A', 0.8];
const ICE = ['#F4FAFF', '#C9DEF4', 0.3];
const board = (w, h, d, edge = 0.012) => slab(w, h, d, edge * 1.5, edge, 1, 1);
const group = (...all) => {
  const g = new THREE.Group();
  g.add(...all);
  return g;
};

/** A duck that swims. nod is what it looks around with. */
export function duck(tone = SUN) {
  const kit = new Kit();
  kit.add(ball(0.2, 0.145, 0.29, 24), tone, { p: [0, 0.075, 0] });
  kit.add(
    sweep(
      [
        [0, 0.12, -0.2],
        [0, 0.18, -0.3],
        [0, 0.27, -0.36],
      ],
      [0.1, 0.07, 0.012],
      { rows: 12, seg: 12 },
    ),
    tone,
  );
  for (const s of [-1, 1])
    kit.add(ball(0.05, 0.08, 0.17, 16), ['#FFE07A', '#F0B73E', 0.4], {
      p: [s * 0.18, 0.12, -0.03],
      r: [-14, s * -8, 0],
    });
  const nod = new THREE.Group();
  const head = new Kit();
  head
    .add(
      sweep(
        [
          [0, -0.1, -0.02],
          [0, 0.02, 0.02],
        ],
        [0.1, 0.09],
        { rows: 5, seg: 14 },
      ),
      tone,
    )
    .add(ball(0.13, 0.125, 0.13, 22), tone, { p: [0, 0.09, 0.03] });
  head.add(
    sweep(
      [
        [0, 0.075, 0.12],
        [0, 0.07, 0.2],
        [0, 0.08, 0.255],
      ],
      [0.06, 0.055, 0.03],
      { rows: 10, seg: 12, flat: 0.42 },
    ),
    BEAK,
  );
  for (const s of [-1, 1]) eye(head, [s * 0.066, 0.13, 0.108], 0.033, [s * 0.3, 0.05, 1]);
  nod.add(head.mesh());
  nod.position.set(0, 0.24, 0.16);
  return { group: group(kit.mesh(), nod), nod };
}

/** A ship folded from a page of the newspaper. wet: how far it has gone soft, from 0 to 1. */
export function paperShip() {
  const PAPER = ['#FFFFFF', '#CBD5EE', 0.1];
  const hull = new THREE.Group();
  const kit = new Kit();
  // Two sides that meet below, and the peak that always stands up in the middle.
  for (const s of [-1, 1]) {
    kit.add(plate('M-0.62,0 L0.62,0 L1.02,-0.5 L0.44,-0.3 L-0.44,-0.3 L-1.02,-0.5 Z', 0.022, 0.006), PAPER, {
      p: [s * 0.13, -0.06, 0],
      r: [0, 90, s * -17],
    });
    kit.add(plate('M-0.5,0 L0.5,0 L0,-0.74 Z', 0.02, 0.006), s < 0 ? ['#F4F7FF', '#C2CDEA', 0.1] : PAPER, {
      p: [s * 0.055, 0.18, 0],
      r: [0, 90, s * 5],
    });
  }
  // Something was written on the page. Nobody will ever read it now.
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i += 1)
      kit.add(board(0.006, 0.016, 0.62 - i * 0.12, 0.003), ['#8E99C4', '#717CAA'], {
        p: [s * (0.2 + i * 0.022), 0.03 + i * 0.07, 0.02],
        r: [0, 0, s * -17],
      });
  hull.add(kit.mesh());
  return { group: group(hull), hull };
}

/** An island that has something to say. head comes out of the water, blink(k) shuts its eyes. */
export function turtle() {
  const SKIN = ['#7FBF6E', '#579A55', 0.3];
  const LID = ['#93CC7E', '#66A860', 0.3];
  const SCUTE = ['#A98A5B', '#7F6540', 0.3];
  const land = new Kit();
  const shore = (a) => 2.35 + 0.12 * Math.sin(a * 3 + 1) + 0.09 * Math.cos(a * 5);
  land.add(mound(shore, 0.72, { seg: 56, rows: 9 }), SAND, { p: [0, -0.1, 0] });
  land.add(
    mound((a) => 1.62 + 0.16 * Math.sin(a * 2 + 0.6) + 0.08 * Math.cos(a * 6), 0.62, { seg: 48, rows: 8 }),
    GRASS,
    { p: [-0.1, 0.32, -0.12] },
  );
  // At the edge one can see what the island is made of, if one thinks of it.
  for (let i = 0; i < 15; i += 1) {
    const a = (i / 15) * TAU;
    land.add(ball(0.48, 0.2, 0.34, 14), i % 2 ? SCUTE : ['#B89A69', '#8C7049', 0.3], {
      p: [Math.sin(a) * 2.38, -0.12, Math.cos(a) * 2.38],
      r: [20 * Math.cos(a), (a * 180) / Math.PI, -20 * Math.sin(a)],
    });
  }
  for (const [x, z, s] of [
    [1.2, 0.9, 1],
    [-1.35, 0.95, 0.8],
    [0.95, -1.2, 0.7],
  ])
    for (const q of [-1, 0, 1]) land.add(spike([x + q * 0.05, 0.42, z], [q * 0.4, 1, 0.1], 0.3 * s, 0.035, 6), GRASS);
  land.add(ball(0.2, 0.14, 0.18, 14), ['#B9C2DA', '#8E99B8', 0.2], { p: [-1.15, 0.5, 1.05] });
  const palm = new THREE.Group();
  const wood = new Kit();
  const stem = [
    [0, 0, 0],
    [0.1, 0.7, 0.02],
    [0.32, 1.45, 0.02],
    [0.66, 2.15, 0],
  ];
  wood.add(sweep(stem, [0.16, 0.12, 0.1, 0.09], { rows: 30, seg: 14 }), (x, y) =>
    Math.floor(y * 7) % 2 ? BARK : ['#C99A6C', '#A3774F'],
  );
  for (const [x, z] of [
    [0.05, 0.12],
    [-0.06, 0.09],
  ])
    wood.add(ball(0.1, 0.1, 0.1, 12), ['#8A5633', '#6B4226', 0.3], { p: [0.66 + x, 2.08, z] });
  palm.add(wood.mesh());
  const crown = new THREE.Group();
  const leaves = new Kit();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + 0.2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const long = 1.15 + 0.16 * (i % 3);
    for (const under of [false, true])
      leaves.add(
        band(
          [
            [0, 0, 0],
            [s * long * 0.4, 0.3, c * long * 0.4],
            [s * long * 0.8, 0.12, c * long * 0.8],
            [s * long, -0.32, c * long],
          ],
          (t) => 0.27 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.7,
          0.014,
          () => V(c * (under ? -1 : 1), 0, -s * (under ? -1 : 1)),
          { rows: 14, seg: 6 },
        ),
        i % 2 ? ['#5FBF77', '#3F9A63'] : ['#76CC8C', '#4FAE6E'],
      );
  }
  crown.add(leaves.mesh());
  crown.position.set(0.66, 2.2, 0);
  palm.add(crown);
  palm.position.set(-0.55, 0.78, -0.3);
  const shell = group(land.mesh(), palm);
  const neck = new THREE.Group();
  const throat = new Kit();
  throat.add(
    sweep(
      [
        [0, -1.3, -0.3],
        [0, -0.6, -0.2],
        [0, 0.04, 0.02],
      ],
      [0.42, 0.34, 0.3],
      { rows: 14, seg: 20 },
    ),
    SKIN,
  );
  neck.add(throat.mesh());
  const head = new THREE.Group();
  const skull = new Kit();
  skull.add(ball(0.52, 0.45, 0.6, 34), (x, y) => (y < -0.16 ? ['#D8E6A8', '#AFC37D', 0.2] : SKIN), {
    p: [0, 0.18, 0.18],
  });
  for (const s of [-1, 1]) {
    eye(skull, [s * 0.27, 0.36, 0.52], 0.15, [s * 0.18, 0, 1], { big: 0.66 });
    skull.add(ball(0.035, 0.02, 0.02, 8), ['#4B8449', '#3B6B3B'], { p: [s * 0.08, 0.2, 0.775] });
    skull.add(ball(0.09, 0.05, 0.03, 12), ['#F2A7A7', '#D98787'], { p: [s * 0.36, 0.12, 0.56], r: [0, s * 36, 0] });
  }
  smile(skull, [0, 0.02, 0.765], 0.2, 0.06, 0.016, ['#4B8449', '#3B6B3B'], 0.08);
  head.add(skull.mesh());
  // Lids that come down over the eyes, and stay half shut most of the time.
  const lids = [-1, 1].map((s) => {
    const kit = new Kit();
    kit.add(ball(0.178, 0.178, 0.178, 20), LID);
    const lid = kit.mesh();
    lid.position.set(s * 0.27, 0.36, 0.52);
    head.add(lid);
    return lid;
  });
  neck.add(head);
  const fins = [
    [1.75, 1.5, 1],
    [-1.75, 1.5, -1],
    [1.7, -1.6, 1],
    [-1.7, -1.6, -1],
  ].map(([x, z, s], n) => {
    const kit = new Kit();
    kit.add(ball(n < 2 ? 1 : 0.7, 0.1, 0.42, 20), SKIN, { p: [s * 0.75, 0, 0] });
    const fin = group(kit.mesh());
    fin.position.set(x, -0.18, z);
    fin.rotation.y = s * (z > 0 ? 0.5 : -0.5);
    return fin;
  });
  const g = group(shell, neck, ...fins);
  return {
    group: g,
    shell,
    palm,
    crown,
    neck,
    head,
    fins,
    /** 0: wide open, 1: shut. */
    blink(k) {
      lids.forEach((lid, n) => {
        // The lid is a ball a little larger than the eye that rolls forward over it.
        const s = n ? 1 : -1;
        lid.position.set(s * 0.262, 0.36 + 0.115 * (1 - k), 0.5 - 0.09 * (1 - k) + 0.02 * k);
      });
    },
  };
}

/** Somebody down there has a look around. top turns, shut(k) closes its lid. */
export function periscope() {
  const GREY = ['#8E9BC4', '#66739F', 0.6];
  const pipe = new Kit();
  pipe.add(limb([0, -1.2, 0], [0, 1.02, 0], 0.15, 0.14, 24), GREY);
  for (const y of [0.2, 0.7]) pipe.add(ring(0.146, 0.022, 28, 8), BRASS, { p: [0, y, 0], r: [90, 0, 0] });
  const top = new THREE.Group();
  const kit = new Kit();
  kit.add(
    sweep(
      [
        [0, -0.05, 0],
        [0, 0.14, 0],
        [0, 0.26, 0.05],
        [0, 0.29, 0.2],
        [0, 0.29, 0.35],
        [0, 0.29, 0.37],
      ],
      [0.142, 0.146, 0.16, 0.175, 0.2, 0.12],
      { rows: 26, seg: 24 },
    ),
    GREY,
  );
  kit.add(ring(0.2, 0.034, 72, 14), BRASS, { p: [0, 0.29, 0.37] });
  // Behind the glass there is an eye, and a very curious one.
  kit.add(ball(0.187, 0.187, 0.165, 40), ['#EAFBFF', '#A9DDF0', 0.9], { p: [0, 0.29, 0.36] });
  kit
    .add(ball(0.1, 0.1, 0.045, 36), INK, { p: [0, 0.29, 0.5] })
    .add(ball(0.032, 0.032, 0.018, 12), ['#FFFFFF', '#FFFFFF', 0, 0.9], { p: [-0.036, 0.334, 0.535] });
  top.add(kit.mesh());
  const lid = new Kit();
  lid.add(ball(0.196, 0.196, 0.2, 26), ['#A5B1D6', '#7A87B2', 0.5]);
  const shutter = lid.mesh();
  shutter.position.set(0, 0.29, 0.365);
  top.add(shutter);
  top.position.y = 1.02;
  return {
    group: group(pipe.mesh(), top),
    top,
    shut(k) {
      shutter.visible = k > 0.02;
      shutter.scale.set(1, Math.max(0.02, k), 1);
      shutter.position.y = 0.29 + 0.18 * (1 - k);
    },
  };
}

/** An arm that comes out of the water and bends over to x = 0, y = 0. It turns around its lower end. side: from where, -1 to 1. */
export function arm(side, { high = 0.55, out = 0.9, tone = ['#C77BD6', '#9A55B0', 0.5] } = {}) {
  const PALE = ['#F3C9EC', '#D39ACB', 0.3];
  const line = [
    [side * 0.5, -1.55, out],
    [side * 0.46, -0.7, out * 0.98],
    [side * 0.36, 0.1, out * 0.86],
    [side * 0.2, high * 0.9, out * 0.55],
    [side * 0.05, high * 0.72, out * 0.2],
    [0, 0.06, 0.02],
    [0, 0, 0],
  ];
  const kit = new Kit();
  kit.add(sweep(line, [0.13, 0.12, 0.1, 0.078, 0.056, 0.036, 0.012], { rows: 60, seg: 14 }), tone);
  const curve = new THREE.CatmullRomCurve3(
    line.map((p) => V(...p)),
    false,
    'centripetal',
  );
  for (let i = 0; i < 9; i += 1) {
    const t = 0.5 + i * 0.05;
    const p = curve.getPointAt(t);
    const r = 0.085 * (1 - (t - 0.42) * 1.3);
    // The suckers sit on the inside of the bend.
    kit.add(ball(r * 0.5, r * 0.5, r * 0.5, 10), PALE, {
      p: [p.x - side * 0.01, p.y - r * 0.86, p.z + (t < 0.62 ? -r * 0.6 : r * 0.12)],
    });
  }
  const pivot = new THREE.Group();
  const mesh = kit.mesh();
  // It turns around the place where it comes out of the water.
  mesh.position.set(-side * 0.46, 0.7, -out);
  pivot.add(mesh);
  pivot.position.set(side * 0.46, -0.7, out);
  return { group: group(pivot), pivot };
}

/** A floe with a carpet on it that somebody has measured by the herring. */
export function floe() {
  const kit = new Kit();
  const rim = (a) => 1.55 + 0.2 * Math.sin(a * 3 + 0.4) + 0.12 * Math.cos(a * 7) + 0.08 * Math.sin(a * 5);
  kit.add(
    grid(
      (u, v) => {
        const a = u * TAU;
        const r = rim(a) * (v < 0.34 ? 1 - 0.05 * v : v < 0.5 ? 0.99 - (v - 0.34) * 0.4 : (0.925 * (1 - v)) / 0.5);
        return V(
          Math.sin(a) * r,
          v < 0.34 ? -0.3 + v * 1.32 : v < 0.5 ? 0.149 + (v - 0.34) * 0.32 : 0.2,
          Math.cos(a) * r * 0.82,
        );
      },
      72,
      12,
    ),
    (x, y) => (y > 0.17 ? ['#FFFFFF', '#D9E6F8', 0.1] : ICE),
  );
  const RED = ['#E0476B', '#B9325A', 0.1];
  kit.add(board(0.4, 0.012, 0.19, 0.005), RED, { p: [0.02, 0.207, 0.3] });
  for (const s of [-1, 1]) {
    kit.add(board(0.4, 0.014, 0.014, 0.004), BRASS, { p: [0.02, 0.208, 0.3 + s * 0.082] });
    for (let i = 0; i < 9; i += 1)
      kit.add(
        limb(
          [0.02 + s * 0.198, 0.208, 0.215 + i * 0.0212],
          [0.02 + s * 0.222, 0.207, 0.214 + i * 0.0214],
          0.004,
          0.003,
          5,
        ),
        BRASS,
      );
  }
  // Two posts with a rope between them on either side. It is a state visit after all.
  for (const z of [0.12, 0.48]) {
    for (const x of [-0.27, 0.31])
      kit.add(
        turned(
          [
            [0, 0],
            [0.034, 0],
            [0.034, 0.014],
            [0.01, 0.024],
            [0.01, 0.2],
            [0.02, 0.21],
            [0.02, 0.24],
            [0, 0.25],
          ],
          16,
        ),
        BRASS,
        { p: [x, 0.2, z] },
      );
    kit.add(
      sweep(
        [
          [-0.27, 0.42, z],
          [-0.12, 0.35, z],
          [0.02, 0.33, z],
          [0.16, 0.35, z],
          [0.31, 0.42, z],
        ],
        0.0085,
        { rows: 24, seg: 8 },
      ),
      BERRY,
    );
  }
  return group(kit.mesh());
}
/** A flag so small that one needs a telescope for it. */
export function flaglet() {
  const kit = new Kit();
  kit
    .add(limb([0, 0, 0], [0, 0.62, 0], 0.011, 0.009, 8), ['#A56B42', '#8A5633'])
    .add(ball(0.018, 0.018, 0.018, 10), BRASS, { p: [0, 0.63, 0] });
  const cloth = new Kit();
  cloth
    .add(plate('M0,0 L0.3,-0.09 L0,-0.18 Z', 0.012, 0.004), ['#27BFB0', '#1FA79B'])
    .add(plate('M0.05,-0.09 m-0.03,0 a0.03,0.03 0 1 0 0.06,0 a0.03,0.03 0 1 0 -0.06,0 Z', 0.018, 0.003), [
      '#FFF3C4',
      '#E8CF8C',
    ]);
  const flies = cloth.mesh();
  flies.position.set(0.008, 0.43, 0);
  return { group: group(kit.mesh(), flies), flies };
}

/** What somebody lives in at the beach. Each kind stands with its opening to +z and is about 16 centimetres high. */
const HOUSES = {
  whelk(kit, [tone, stripe]) {
    const axis = V(0.34, 0.42, -0.84).normalize();
    const side = V(0, 1, 0).cross(axis).normalize();
    const up = axis.clone().cross(side).normalize();
    const mid = V(-0.004, 0.088, -0.012);
    const coil = (t) => {
      const k = 1 - t;
      const a = t * 3.6 * TAU - 0.9;
      return {
        c: mid
          .clone()
          .addScaledVector(axis, 0.175 * (1 - k ** 1.35))
          .addScaledVector(side, Math.cos(a) * 0.036 * k)
          .addScaledVector(up, Math.sin(a) * 0.036 * k),
        r: 0.056 * k ** 0.86 + 0.0025,
        out: side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)),
      };
    };
    for (const [paint, a0, a1, out, seg] of [
      [tone, 0, TAU, 0, 14],
      [stripe, -0.42, 0.1, 0.0014, 5],
    ])
      kit.add(
        grid(
          (u, v) => {
            const { c, r, out: o } = coil(v * 0.985);
            const a = a0 + (a1 - a0) * u;
            return c.addScaledVector(o, Math.cos(a) * (r + out)).addScaledVector(axis, Math.sin(a) * (r + out));
          },
          seg,
          80,
          { inside: true },
        ),
        paint,
      );
    kit.add(ring(0.045, 0.0125, 26, 9), tone, { p: [-0.006, 0.064, 0.05], r: [-14, 0, 0], s: [1.08, 1, 1] });
  },
  /** Nobody knows whose it was. The spout looks to the right. */
  pot(kit) {
    const CHINA = ['#FFFDF6', '#D9D6EA', 0.7];
    const BLUE = ['#6F8FE8', '#4F6CC8', 0.6];
    kit.add(
      turned(
        [
          [0, 0.012],
          [0.062, 0.012],
          [0.092, 0.05],
          [0.098, 0.085],
          [0.08, 0.128],
          [0.05, 0.146],
          [0.05, 0.15],
        ],
        34,
      ),
      CHINA,
      { p: [0, 0, -0.03] },
    );
    kit.add(ring(0.0975, 0.006, 34, 7), BLUE, { p: [0, 0.086, -0.03], r: [90, 0, 0] });
    for (let i = 0; i < 7; i += 1)
      kit.add(ball(0.013, 0.013, 0.005, 10), BLUE, {
        p: [Math.sin((i / 7) * TAU) * 0.0915, 0.055, -0.03 + Math.cos((i / 7) * TAU) * 0.0915],
        r: [0, (i / 7) * 360, 0],
      });
    kit.add(
      sweep(
        [
          [0.085, 0.06, -0.03],
          [0.13, 0.078, -0.03],
          [0.148, 0.12, -0.03],
          [0.172, 0.142, -0.03],
        ],
        [0.026, 0.02, 0.014, 0.013],
        { rows: 18, seg: 12 },
      ),
      CHINA,
    );
    kit.add(
      sweep(
        [
          [-0.085, 0.11, -0.03],
          [-0.142, 0.122, -0.03],
          [-0.146, 0.07, -0.03],
          [-0.09, 0.044, -0.03],
        ],
        0.009,
        { rows: 20, seg: 9 },
      ),
      CHINA,
    );
  },
  thimble(kit) {
    kit.add(
      turned(
        [
          [0.07, 0.03],
          [0.074, 0.04],
          [0.066, 0.06],
          [0.052, 0.15],
          [0.03, 0.168],
          [0, 0.17],
        ],
        26,
      ),
      BRASS,
      { p: [0, 0, -0.02], r: [-10, 0, 0] },
    );
    for (let k = 0; k < 3; k += 1)
      for (let i = 0; i < 11; i += 1) {
        const a = ((i + k / 2) / 11) * TAU;
        const r = 0.0635 - k * 0.004;
        kit.add(ball(0.0042, 0.0042, 0.0042, 6), ['#C98A1E', '#A66F12'], {
          p: [Math.sin(a) * r, 0.082 + k * 0.024, Math.cos(a) * r - 0.034 - k * 0.004],
        });
      }
  },
};
/** A hermit crab without a house, 14 centimetres high. It would rather not be seen like this. */
function lodger() {
  const BODY = ['#F2704E', '#C64C36', 0.5];
  const kit = new Kit();
  kit.add(ball(0.044, 0.042, 0.048, 20), BODY, { p: [0, 0.062, 0.062] });
  for (const s of [-1, 1]) {
    kit.add(limb([s * 0.018, 0.09, 0.094], [s * 0.026, 0.128, 0.106], 0.0068, 0.0062, 8), BODY);
    eye(kit, [s * 0.027, 0.142, 0.108], 0.0195, [s * 0.14, 0, 1]);
    kit.add(
      sweep(
        [
          [s * 0.011, 0.078, 0.106],
          [s * 0.034, 0.108, 0.15],
          [s * 0.082, 0.118, 0.17],
        ],
        [0.0032, 0.0026, 0.0018],
        { rows: 14, seg: 5 },
      ),
      BODY,
    );
    for (const [z, far] of [
      [0.066, 0.092],
      [0.046, 0.104],
      [0.026, 0.1],
    ])
      kit.add(
        sweep(
          [
            [s * 0.03, 0.042, z],
            [s * far * 0.7, 0.054, z + 0.008],
            [s * far, 0.003, z + 0.012],
          ],
          [0.0095, 0.008, 0.0038],
          { rows: 13, seg: 7 },
        ),
        BODY,
      );
  }
  smile(kit, [0, 0.066, 0.1085], 0.014, 0.0065, 0.003, ['#7C3550', '#5E2440'], 0.005);
  const claws = [-1, 1].map((s) => {
    const claw = new Kit();
    const big = s < 0 ? 1.12 : 0.85;
    claw.add(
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
    claw.add(ball(0.024 * big, 0.027 * big, 0.026 * big, 16), BODY, { p: [s * 0.05, -0.006, 0.066] });
    claw.add(
      plate(
        'M-0.016,0.002 C-0.026,-0.02 -0.016,-0.044 0.004,-0.05 C-0.004,-0.036 -0.004,-0.016 0.006,0 Z',
        0.018,
        0.006,
        6,
      ),
      BODY,
      { p: [s * 0.043, 0.014, 0.07], s: [s * big, big, 1], r: [22, 0, 0] },
    );
    claw.add(
      plate('M0.016,0.004 C0.025,-0.01 0.024,-0.03 0.012,-0.04 C0.012,-0.026 0.008,-0.012 0,-0.002 Z', 0.018, 0.006, 6),
      BODY,
      { p: [s * 0.047, 0.014, 0.07], s: [s * big, big, 1], r: [22, 0, 0] },
    );
    const joint = group(claw.mesh());
    joint.position.set(s * 0.034, 0.046, 0.08);
    return joint;
  });
  return { body: group(kit.mesh(), ...claws), claws };
}
/** Somebody with a house on the back. house: [kind, its colours]. */
export function hermit(house) {
  const { body, claws } = lodger();
  const g = group(body);
  const one = {
    group: g,
    claws,
    /** Moves in somewhere else. */
    move([kind, ...tones]) {
      one.house?.removeFromParent();
      one.house = home([kind, ...tones]);
      g.add(one.house);
    },
    live(t, wild = 0) {
      claws.forEach(
        (claw, n) =>
          (claw.rotation.x = -0.12 * Math.sin(t * 2.1 + n * 2) - wild * 0.7 * (0.5 + 0.5 * Math.sin(t * 13 + n * 2))),
      );
      g.rotation.z = 0.035 * Math.sin(t * 1.4) + wild * 0.07 * Math.sin(t * 15);
    },
  };
  if (house) one.move(house);
  return one;
}
export function home([kind, ...tones]) {
  const kit = new Kit();
  HOUSES[kind](kit, tones);
  return group(kit.mesh());
}
/** The lid of the pot. */
export function lid() {
  const kit = new Kit();
  kit
    .add(
      turned(
        [
          [0.056, 0],
          [0.05, 0.012],
          [0.02, 0.026],
          [0, 0.028],
        ],
        26,
      ),
      ['#FFFDF6', '#D9D6EA', 0.7],
    )
    .add(ball(0.012, 0.012, 0.012, 12), ['#6F8FE8', '#4F6CC8', 0.6], { p: [0, 0.036, 0] });
  return group(kit.mesh());
}

/** Dough. flat(k): from a ball to something that lies on a head. */
export function dough() {
  const DOUGH = ['#FBE7BC', '#E2C48C', 0.2];
  const kit = new Kit();
  kit.add(ball(0.17, 0.15, 0.17, 28), DOUGH);
  for (const [x, z, r] of [
    [0.06, 0.11, 0.03],
    [-0.08, 0.08, 0.036],
    [0.02, -0.12, 0.03],
  ])
    kit.add(ball(r, r * 0.5, r, 10), ['#FFF3D4', '#EBD3A2'], { p: [x, 0.12, z] });
  const lump = kit.mesh();
  const cap = new Kit();
  // What becomes of it later: it hangs down all around, and longest over the forehead.
  const hangs = (side) =>
    grid(
      (u, v) => {
        const a = side * u * TAU;
        const fold = Math.sin(a * 5 + 0.7);
        const r = (side > 0 ? 0.43 : 0.422) * Math.sin(v * 1.35) * (1 + 0.06 * fold * v);
        const down = v ** 2.6 * (0.3 + 0.075 * fold + 0.05 * Math.cos(a));
        return V(Math.sin(a) * r, 0.05 * Math.cos((v * Math.PI) / 2) - down - (side > 0 ? 0 : 0.01), Math.cos(a) * r);
      },
      60,
      18,
      { inside: true },
    );
  cap.add(hangs(1), DOUGH).add(hangs(-1), DOUGH);
  const flat = cap.mesh();
  flat.visible = false;
  return { group: group(lump, flat), lump, flat };
}

/** A hat with plans of its own. */
export function hat() {
  const STRAW = ['#F7DFA0', '#DDBB6C', 0.2];
  const kit = new Kit();
  kit.add(
    turned(
      [
        [0, 0.24],
        [0.1, 0.235],
        [0.15, 0.2],
        [0.168, 0.12],
        [0.175, 0.02],
        [0.24, 0.005],
        [0.33, 0.02],
        [0.345, 0.012],
        [0.33, 0],
        [0.24, -0.014],
        [0.165, 0],
        [0.155, 0.12],
        [0.14, 0.19],
        [0.09, 0.222],
        [0, 0.226],
      ],
      40,
    ),
    STRAW,
  );
  kit.add(ring(0.172, 0.026, 40, 8), ['#8E5BD0', '#6E42AC', 0.3], { p: [0, 0.055, 0], r: [90, 0, 0] });
  bow(kit, {
    wide: 40,
    high: 21,
    deep: 11,
    tail: 24,
    tones: [
      ['#9B6BD6', '#7C4DB8', 0.3],
      ['#7C4DB8', '#613A96'],
      ['#6E42AC', '#54308A'],
    ],
    place: { p: [0.06, 0.06, 0.185], r: [0, 14, 0], s: [0.0036, 0.0036, 0.0036] },
  });
  return group(kit.mesh());
}
/** The suitcase of somebody who means to stay. */
export function suitcase() {
  const kit = new Kit();
  kit.add(slab(0.5, 0.34, 0.17, 0.05, 0.03, 4, 3), ['#C9744E', '#9E5236', 0.3], { p: [0, 0.18, 0] });
  for (const x of [-0.14, 0.14]) kit.add(board(0.04, 0.348, 0.178, 0.008), ['#8A5633', '#6B4226'], { p: [x, 0.18, 0] });
  kit.add(
    sweep(
      [
        [-0.08, 0.34, 0],
        [-0.07, 0.4, 0],
        [0.07, 0.4, 0],
        [0.08, 0.34, 0],
      ],
      0.016,
      { rows: 18, seg: 8 },
    ),
    ['#6B4226', '#54331D'],
  );
  kit
    .add(ball(0.06, 0.06, 0.006, 16), SUN, { p: [0.02, 0.2, 0.086] })
    .add(ball(0.04, 0.026, 0.006, 12), BERRY, { p: [-0.18, 0.1, 0.086], r: [0, 0, 20] });
  return group(kit.mesh());
}
/** A buoy that means something: with a small flag at the start, with a large one at the finish. */
export function mark(tone = BERRY) {
  const kit = new Kit();
  kit
    .add(
      turned(
        [
          [0, -0.4],
          [0.4, -0.4],
          [0.46, 0],
          [0.4, 0.24],
          [0.1, 0.72],
          [0, 0.72],
        ],
        24,
      ),
      tone,
    )
    .add(
      turned(
        [
          [0.35, 0.29],
          [0.37, 0.31],
          [0.26, 0.5],
          [0.235, 0.5],
        ],
        24,
      ),
      CREAM,
    );
  kit
    .add(limb([0, 0.6, 0], [0, 2.1, 0], 0.03, 0.024, 8), ['#A56B42', '#8A5633'])
    .add(ball(0.05, 0.05, 0.05, 12), BRASS, { p: [0, 2.12, 0] });
  return group(kit.mesh());
}
/** The flag at the finish: squares, as it has to be. */
export function finish() {
  const kit = new Kit();
  for (let i = 0; i < 5; i += 1)
    for (let k = 0; k < 3; k += 1)
      kit.add(board(0.2, 0.2, 0.02, 0.004), (i + k) % 2 ? INK : ['#FFFFFF', '#D5DAF0'], {
        p: [0.13 + i * 0.198, 1.98 - k * 0.198, 0.02 * Math.sin(i * 1.4)],
      });
  return kit.mesh();
}
/** One of the many who write at night. They shine by themselves. */
export function lights(n) {
  const kit = new Kit();
  kit
    .add(ball(0.3, 0.2, 0.3, 16), ['#C9FBFF', '#8FF0F6', 0, 1])
    .add(ring(0.27, 0.07, 18, 6), ['#7FE3F2', '#59CBE4', 0, 0.9], { p: [0, -0.06, 0], r: [90, 0, 0] });
  const mesh = kit.mesh();
  const all = new THREE.InstancedMesh(mesh.geometry, mesh.material, n);
  Object.assign(all, { frustumCulled: false, castShadow: false, receiveShadow: false });
  return all;
}
