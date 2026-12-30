/*
 * What drifts on the open sea: things to fish out, the foam behind the boat, and skerries that come
 * up over the horizon. Metres, y = 0 is the surface of the water.
 */
import * as THREE from 'three';
import { bottle, dice, picture, sheet, write } from '../bay.js';
import { ball, band, grid, Kit, limb, paint, plate, ring, slab, sweep, through, toon, turned } from '../kit.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const WOOD = [
  ['#DDA56A', '#C98A52'],
  ['#D3985C', '#BC7E48'],
  ['#E4B078', '#CD9159'],
];
const TIMBER = ['#A56B42', '#8A5633'];
const DARK = ['#6B4226', '#54331D'];
const SUN = ['#FFD24A', '#F0B32C', 0.9];
const GOLD = ['#FFD66B', '#E0A52A', 0.8, 0.25];
const BERRY = ['#E0527B', '#C63E68', 0.3];
const CREAM = ['#FFF8EC', '#E9DEC9'];
const LEAF = ['#5DBB78', '#3D9467', 0.2];
const STEEL = ['#DCE2EF', '#A9B4CF', 0.6];
const FOAM = ['#FFFFFF', '#DDF3FB'];
const board = (w, h, d, edge = 0.02) => slab(w, h, d, edge * 1.5, edge, 1, 1);

/* ------------------------------------------------------------------ things to fish out */

const THINGS = {
  flasche() {
    const g = bottle();
    g.position.set(0, 0.06, 0);
    g.scale.setScalar(1.7);
    return g;
  },
  stiefel() {
    const kit = new Kit();
    kit.add(
      sweep(
        [
          [0, 0.6, -0.1],
          [0, 0.4, -0.1],
          [0, 0.17, -0.08],
          [0, 0.05, 0.05],
          [0, 0.03, 0.24],
          [0, 0.03, 0.34],
        ],
        [0.165, 0.15, 0.14, 0.15, 0.14, 0.12],
        { rows: 40, seg: 26 },
      ),
      SUN,
    );
    kit
      .add(
        turned(
          [
            [0.165, 0.58],
            [0.172, 0.86],
          ],
          30,
        ),
        SUN,
        { p: [0, 0, -0.1] },
      )
      .add(ring(0.17, 0.028, 34, 8), ['#F2943A', '#D67A22', 0.4], { p: [0, 0.86, -0.1], r: [90, 0, 0] });
    kit.add(
      turned(
        [
          [0.165, 0],
          [0, 0],
        ],
        26,
      ),
      ['#8A5633', '#6B4226'],
      { p: [0, 0.82, -0.1] },
    );
    kit.add(slab(0.27, 0.62, 0.07, 0.13, 0.02, 8), DARK, { p: [0, -0.1, 0.13], r: [90, 0, 0] });
    kit.add(ring(0.15, 0.014, 30, 6), ['#F0B32C', '#D09A1E'], { p: [0, 0.5, -0.1], r: [90, 0, 0] });
    const g = new THREE.Group();
    g.add(kit.mesh());
    g.rotation.set(-0.42, 0, 0.3);
    g.scale.setScalar(1.15);
    return g;
  },
  kiste() {
    const kit = new Kit();
    const [w, h, d] = [0.92, 0.62, 0.66];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i += 1)
        kit.add(board(w - 0.06, h / 3 - 0.012, 0.05, 0.01), WOOD[(i + (s > 0 ? 0 : 1)) % 3], {
          p: [0, -h / 3 + (i * h) / 3, s * (d / 2 - 0.03)],
        });
      for (let i = 0; i < 3; i += 1)
        kit.add(board(0.05, h / 3 - 0.012, d - 0.1, 0.01), WOOD[(i + 2) % 3], {
          p: [s * (w / 2 - 0.05), -h / 3 + (i * h) / 3, 0],
        });
      for (const q of [-1, 1])
        kit.add(board(0.09, h + 0.05, 0.09, 0.012), TIMBER, { p: [s * (w / 2 - 0.03), 0, q * (d / 2 - 0.02)] });
    }
    for (let i = 0; i < 4; i += 1)
      kit.add(board(w / 4 - 0.01, 0.05, d + 0.04, 0.012), WOOD[i % 3], {
        p: [-w / 2 + (w / 4) * (i + 0.5), h / 2 + 0.03, 0],
      });
    kit.add(slab(0.13, 0.15, 0.05, 0.03, 0.012, 3), GOLD, { p: [0, 0.2, d / 2 + 0.03] });
    const g = new THREE.Group();
    g.add(kit.mesh());
    const words = sheet(
      0.7,
      0.22,
      picture(
        0.7,
        0.22,
        (ctx, cw, ch) => {
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#54331D';
          write(ctx, 'NICHT ÖFFNEN', cw / 2, ch / 2, 0.098, {
            most: cw - 0.04,
            align: 'center',
            font: '700 # "Stardos Stencil"',
          });
        },
        { scale: 260 },
      ),
      { shade: '#FFFFFF' },
    );
    words.position.set(0, -0.1, d / 2 + 0.004);
    g.add(words);
    g.rotation.set(-0.16, 0.2, 0.2);
    g.position.y = 0.12;
    return g;
  },
  holz() {
    const kit = new Kit();
    const BARK = ['#C9A987', '#A58466'];
    kit.add(
      sweep(
        [
          [-0.86, 0.02, 0.05],
          [-0.4, 0.09, -0.05],
          [0.05, 0.05, 0.04],
          [0.5, 0.11, -0.02],
          [0.9, 0.05, 0.1],
        ],
        [0.07, 0.13, 0.14, 0.12, 0.06],
        { rows: 50, seg: 20 },
      ),
      BARK,
    );
    kit.add(
      sweep(
        [
          [0.1, 0.1, 0],
          [0.26, 0.36, 0.05],
          [0.24, 0.6, 0.02],
        ],
        [0.08, 0.06, 0.03],
        { rows: 18, seg: 12 },
      ),
      BARK,
    );
    kit.add(
      sweep(
        [
          [-0.4, 0.12, 0],
          [-0.58, 0.3, 0.12],
          [-0.7, 0.36, 0.26],
        ],
        [0.07, 0.05, 0.025],
        { rows: 16, seg: 12 },
      ),
      BARK,
    );
    for (const [x, y, z] of [
      [-0.88, 0.02, 0.05],
      [0.93, 0.05, 0.105],
    ])
      kit.add(ball(0.045, 0.045, 0.045, 12), ['#EBD6B8', '#CDB592'], { p: [x, y, z] });
    kit.add(plate('M0,0 C0.08,-0.1 0.24,-0.12 0.34,0 C0.24,0.1 0.08,0.1 0,0 Z', 0.02, 0.006), LEAF, {
      p: [0.24, 0.62, 0.03],
      r: [0, 24, 34],
    });
    kit.add(plate('M0,0 C0.06,-0.08 0.18,-0.09 0.26,0 C0.18,0.08 0.06,0.08 0,0 Z', 0.02, 0.006), LEAF, {
      p: [0.24, 0.52, 0.02],
      r: [0, -160, 20],
    });
    const g = new THREE.Group();
    g.add(kit.mesh());
    g.scale.setScalar(1.1);
    return g;
  },
  schirm() {
    const kit = new Kit();
    const n = 8;
    const R = 0.82;
    const at = (a, r) => {
      const inside = Math.abs(Math.sin((a * n) / 2));
      return V(
        Math.sin(a) * r * (1 - 0.1 * inside * (r / R) ** 3),
        -0.12 + 0.5 * (r / R) ** 2.1 - 0.05 * inside * (r / R),
        Math.cos(a) * r * (1 - 0.1 * inside * (r / R) ** 3),
      );
    };
    for (let k = 0; k < n; k += 1)
      for (const inside of [false, true])
        kit.add(
          grid(
            (u, v) =>
              at(((k + (inside ? 1 - u : u)) / n) * TAU, 0.02 + v * (R - 0.02)).add(V(0, inside ? 0 : 0.012, 0)),
            7,
            12,
          ),
          k % 2 ? CREAM : BERRY,
        );
    kit.add(limb([0, -0.16, 0], [0, 0.72, 0], 0.022, 0.022, 10), STEEL);
    kit.add(
      sweep(
        [
          [0, 0.7, 0],
          [0, 0.92, 0],
          [0.05, 1.03, 0],
          [0.14, 1.03, 0],
          [0.18, 0.93, 0],
        ],
        0.036,
        { rows: 26, seg: 12 },
      ),
      DARK,
    );
    const g = new THREE.Group();
    g.add(kit.mesh());
    g.rotation.set(0.1, 0, -0.16);
    return g;
  },
  nuss() {
    const kit = new Kit();
    kit.add(ball(0.3, 0.27, 0.3, 28), ['#A56B42', '#8A5633']);
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      kit.add(
        sweep(
          [-0.9, -0.3, 0.3, 0.9].map((q) => [
            Math.sin(a + q * 0.24) * Math.cos(q) * 0.3,
            Math.sin(q) * 0.274,
            Math.cos(a + q * 0.24) * Math.cos(q) * 0.3,
          ]),
          [0.004, 0.012, 0.012, 0.004],
          { rows: 16, seg: 5 },
        ),
        DARK,
      );
    }
    for (const [x, y] of [
      [-0.075, 0.05],
      [0.075, 0.05],
      [0, -0.06],
    ])
      kit.add(ball(0.035, 0.04, 0.02, 12), ['#3A2418', '#2A1810'], { p: [x, y, 0.282] });
    for (let i = 0; i < 3; i += 1) {
      const a = i * 2.1 + 0.4;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      kit.add(
        band(
          [
            [0, 0.24, 0],
            [s * 0.12, 0.46, c * 0.12],
            [s * 0.34, 0.5, c * 0.34],
            [s * 0.5, 0.36, c * 0.5],
          ],
          (t) => 0.075 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)),
          0.008,
          () => V(c, 0, -s),
          { rows: 18, seg: 8 },
        ),
        LEAF,
      );
    }
    const g = new THREE.Group();
    g.add(kit.mesh());
    g.rotation.set(-0.2, 0.3, 0.12);
    g.scale.setScalar(1.25);
    return g;
  },
};

/** The thing alone, without foam and star. */
export const thing = (id) => THINGS[id]();

/** One thing that drifts by, with a star above it that says: come here. */
export function flotsam(id) {
  const group = new THREE.Group();
  const thing = THINGS[id]();
  const sway = new THREE.Group();
  sway.add(thing);
  const hoop = new Kit();
  hoop.add(ring(0.92, 0.03, 44, 5), FOAM, { r: [90, 0, 0] });
  const foam = hoop.mesh();
  foam.position.y = 0.035;
  foam.castShadow = false;
  const star = new Kit();
  const d = Array.from(
    { length: 10 },
    (_, i) =>
      `${i ? 'L' : 'M'}${(Math.sin((i * TAU) / 10) * (i % 2 ? 0.13 : 0.28)).toFixed(3)},${(-Math.cos((i * TAU) / 10) * (i % 2 ? 0.13 : 0.28)).toFixed(3)}`,
  ).join(' ');
  star.add(plate(`${d} Z`, 0.1, 0.03, 4), ['#FFDC63', '#FFC642', 0, 0.45]);
  const sign = star.mesh();
  group.add(sway, foam, sign);
  return {
    id,
    group,
    sign,
    /** far: metres to the boat, yaw: where the camera looks from. The star always shows its face. */
    move(t, far, yaw = 0) {
      sway.position.y = 0.06 * Math.sin(t * 1.5);
      sway.rotation.set(0.1 * Math.sin(t * 1.2 + 1), 0.25 * Math.sin(t * 0.4), 0.09 * Math.sin(t * 1.7));
      foam.scale.setScalar(1 + 0.08 * Math.sin(t * 2.1));
      sign.position.y = 1.5 + 0.12 * Math.sin(t * 2.4) + Math.max(0, far - 16) * 0.05;
      sign.rotation.y = yaw - group.rotation.y + 0.75 * Math.sin(t * 1.7);
      // From afar the star is all there is to see, so it is bigger there.
      sign.scale.setScalar(Math.min(3, Math.max(1, far / 13)));
    },
  };
}

/* ------------------------------------------------------------------ the wake */

/** Round puffs of foam that grow, thin out and vanish. */
export function wake(scene) {
  const many = 170;
  const geometry = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  geometry.deleteAttribute('uv');
  paint(geometry, ['#FFFFFF', '#CDE7F6']);
  const material = toon();
  // Far away the water lies so close below that both would flicker.
  Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const mesh = new THREE.InstancedMesh(geometry, material, many);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const puffs = Array.from({ length: many }, () => ({ from: -99, life: 1, x: 0, z: 0, dx: 0, dz: 0, size: 0 }));
  let next = 0;
  const m = new THREE.Matrix4();
  return {
    mesh,
    drop(t, x, z, { dx = 0, dz = 0, size = 0.4, life = 1.8 } = {}) {
      Object.assign(puffs[next++ % many], { from: t, x, z, dx, dz, size, life });
    },
    shift(dx, dz) {
      for (const puff of puffs) {
        puff.x += dx;
        puff.z += dz;
      }
    },
    move(t) {
      puffs.forEach(({ from, life, x, z, dx, dz, size }, i) => {
        const k = (t - from) / life;
        const s = k < 0 || k >= 1 ? 0 : size * (k < 0.25 ? 1 - (1 - k / 0.25) ** 2 : 1 - ((k - 0.25) / 0.75) ** 1.7);
        m.makeScale(s, 1, s).setPosition(x + dx * (t - from), 0.045, z + dz * (t - from));
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ------------------------------------------------------------------ the own pennant at sea */

/** A buoy with a pole. It stands where somebody has put their pennant on the chart. */
export function marker() {
  const group = new THREE.Group();
  const float = new THREE.Group();
  const kit = new Kit();
  kit.add(
    turned(
      [
        [0, -0.62],
        [0.3, -0.58],
        [0.5, -0.3],
        [0.56, 0],
        [0.5, 0.24],
        [0.26, 0.44],
        [0.1, 0.52],
      ],
      36,
    ),
    BERRY,
  );
  kit.add(ring(0.555, 0.07, 40, 10), CREAM, { p: [0, 0.02, 0], r: [90, 0, 0] });
  kit
    .add(limb([0, 0.44, 0], [0, 3.3, 0], 0.055, 0.042, 12), WOOD[0])
    .add(ball(0.1, 0.1, 0.1, 16), GOLD, { p: [0, 3.36, 0] });
  float.add(kit.mesh());
  const flying = new THREE.Group();
  flying.position.set(0, 2.72, 0);
  float.add(flying);
  group.add(float);
  group.visible = false;
  let cloth = null;
  return {
    group,
    set(pennant) {
      flying.clear();
      cloth = pennant;
      pennant.rotation.set(0, 0, Math.PI / 2);
      pennant.scale.setScalar(0.86);
      flying.add(pennant);
    },
    /** yaw: from where one looks, so that the pennant always shows its broad side. */
    move(t, wind, yaw = 0) {
      float.position.y = 0.07 * Math.sin(t * 1.3);
      float.rotation.set(0.07 * Math.sin(t * 1.1), 0, 0.09 * Math.sin(t * 0.9 + 1));
      flying.rotation.y = yaw + 0.25 + 0.12 * Math.sin(t * 0.7);
      cloth?.userData.flutter(t * 1.4, 0.6 + 0.3 * wind);
    },
  };
}

/* ------------------------------------------------------------------ skerries */

const ROCK = ['#B9B2CE', '#8F87AE'];
const WET = ['#8A83A8', '#6D668C'];
const GRASS = ['#8FD070', '#62AE58'];
const SAND = ['#FFE9BD', '#EBCB93'];

/**
 * A lump of rock or ice with facets that run from the ground to the top. "from" cuts off what lies
 * lower, given as a share of the height for every place around it, "grow" makes a hat of the same
 * shape that fits over it, "front" makes it flat there: z at the water and how far it leans back.
 */
export function crag({
  rx,
  rz = rx,
  h,
  seed,
  sides = 7,
  profile = [1.06, 1, 0.78, 0.47, 0.02],
  twist = 0.1,
  lean = [0, 0],
  from = null,
  to = 1,
  grow = 0,
  front = null,
  fine = 8,
  rows = 24,
}) {
  const roll = dice(seed);
  const out = Array.from({ length: sides }, () => 0.84 + roll() * 0.3);
  const line = through([0, 0.2, 0.62, 0.9, 1], profile);
  return grid(
    (u, q) => {
      const low = from ? from(u * TAU) : 0;
      const v = low + (to - low) * q;
      // Corners lie on the columns of the net, so the borders between light and shade are straight.
      const k = Math.min(sides - 1e-6, u * sides);
      const i = Math.floor(k);
      const f = k - i;
      const facet = Math.cos(Math.PI / sides) / Math.cos(((f - 0.5) * TAU) / sides);
      const w = (out[i] * (1 - f) + out[(i + 1) % sides] * f) * (0.12 + 0.88 * facet) * line(v);
      const a = (u + twist * v) * TAU;
      const y = -0.7 + (h + 0.7) * Math.min(1, v * 1.03);
      let z = Math.cos(a) * (rz * w + grow) + lean[1] * v * v;
      if (front) z = Math.min(z, front[0] - front[1] * Math.max(0, y) + grow);
      return V(Math.sin(a) * (rx * w + grow) + lean[0] * v * v, y + grow * v, z);
    },
    sides * fine,
    rows,
    { exact: true },
  );
}
/** Rock with a dark hem at the water and a green cap. */
function rock(kit, { cap = 0.72, at = [0, 0, 0], ground = ROCK, ...shape }) {
  const place = { p: at };
  kit.add(crag(shape), ground, place);
  kit.add(
    crag({ ...shape, to: 0.7 / (shape.h + 0.7) + 0.05, grow: 0.03, rows: 4 }),
    ground === ROCK ? WET : ['#EBCB93', '#D1AE74'],
    place,
  );
  if (cap < 1)
    kit.add(
      crag({ ...shape, from: (a) => cap + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 5), grow: 0.07, rows: 12 }),
      GRASS,
      place,
    );
}

function palm(kit, x, y, z, h, lean) {
  const top = [x + lean, y + h, z];
  kit.add(
    sweep(
      [[x, y - 0.3, z], [x + lean * 0.15, y + h * 0.4, z], [x + lean * 0.55, y + h * 0.78, z], top],
      [0.17, 0.13, 0.11, 0.1],
      { rows: 28, seg: 12 },
    ),
    WOOD[1],
  );
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU + 0.3;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    kit.add(
      band(
        [
          top,
          [top[0] + s * 0.6, top[1] + 0.42, z + c * 0.6],
          [top[0] + s * 1.3, top[1] + 0.2, z + c * 1.3],
          [top[0] + s * 1.75, top[1] - 0.45, z + c * 1.75],
        ],
        (t) => 0.28 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)),
        0.03,
        () => V(c, 0, -s),
        { rows: 20, seg: 8 },
      ),
      i % 2 ? LEAF : ['#74C98B', '#4BAA6B', 0.2],
    );
  }
  for (const [dx, dz] of [
    [0.14, 0.1],
    [-0.12, 0.12],
    [0, -0.15],
  ])
    kit.add(ball(0.13, 0.14, 0.13, 12), TIMBER, { p: [top[0] + dx, top[1] - 0.12, z + dz] });
}

/** Four small islands. Nobody lands here yet, but one sees that there is more out there. */
const FLAT = [1.1, 1, 0.9, 0.66, 0.02];
const SKERRIES = [
  // A hill with a palm and a deck chair.
  () => {
    const kit = new Kit();
    rock(kit, { rx: 4.6, rz: 3.8, h: 1.55, seed: 3, sides: 11, profile: FLAT, cap: 0.62, ground: SAND, fine: 6 });
    palm(kit, -1.1, 1.35, -0.3, 4.4, 1.3);
    for (const s of [-1, 1])
      kit
        .add(limb([0.9, 1.35, 0.5 + s * 0.34], [2.15, 2.1, 0.5 + s * 0.34], 0.035, 0.035, 7), WOOD[0])
        .add(limb([1.9, 1.3, 0.5 + s * 0.34], [1.3, 2.0, 0.5 + s * 0.34], 0.035, 0.035, 7), WOOD[0]);
    kit.add(
      band(
        [
          [0.98, 1.46, 0.5],
          [1.35, 1.6, 0.5],
          [2.1, 2.1, 0.5],
        ],
        0.32,
        0.02,
        () => V(0, 0, 1),
        { rows: 12, seg: 8 },
      ),
      BERRY,
    );
    return { kit, r: 4.7 };
  },
  // A gate of rock.
  () => {
    const kit = new Kit();
    const arch = [
      [-3.1, -0.8, 0],
      [-2.9, 2.6, 0.1],
      [-1.7, 5.0, 0],
      [0.5, 5.7, -0.1],
      [2.3, 4.5, 0],
      [2.9, 2, 0.1],
      [3.0, -0.8, 0],
    ];
    const thick = through([0, 0.16, 0.34, 0.5, 0.66, 0.84, 1], [1.5, 1.15, 1.2, 1.25, 1.1, 1.05, 1.5]);
    kit.add(sweep(arch, thick, { rows: 60, seg: 14, caps: false }), ROCK);
    for (const [a, b] of [
      [0, 0.085],
      [0.925, 1],
    ])
      kit.add(
        sweep(arch, (t) => thick(t) + 0.04, { from: a, to: b, rows: 6, seg: 14, caps: false }),
        WET,
      );
    // Moss only where it can lie.
    kit.add(
      sweep(
        arch.map(([x, y, z]) => [x * 0.97, y + 0.42, z]),
        (t) => thick(t) * 0.86,
        { from: 0.36, to: 0.63, rows: 24, seg: 16 },
      ),
      GRASS,
    );
    rock(kit, { rx: 1.5, rz: 1.3, h: 1.5, seed: 8, cap: 1, at: [-5.2, 0, 0.9] });
    return { kit, r: 4.4 };
  },
  // A tower with a nest on it.
  () => {
    const kit = new Kit();
    rock(kit, { rx: 2.6, rz: 2.4, h: 6.6, seed: 14, sides: 6, profile: [1.1, 1, 0.78, 0.56, 0.02], cap: 0.82 });
    rock(kit, { rx: 1.7, rz: 1.6, h: 2.3, seed: 21, at: [2.7, 0, 0.8] });
    for (let i = 0; i < 3; i += 1)
      kit.add(ring(0.62 - i * 0.05, 0.1, 24, 7), WOOD[i % 3], { p: [0, 6.66 + i * 0.13, 0], r: [90, 0, 0] });
    kit
      .add(ball(0.4, 0.36, 0.5, 20), ['#FFFFFF', '#D5DAF0'], { p: [0, 7.06, 0] })
      .add(ball(0.24, 0.23, 0.24, 18), ['#FFFFFF', '#D5DAF0'], { p: [0.04, 7.4, 0.34] });
    kit.add(limb([0.04, 7.37, 0.54], [0.04, 7.34, 0.82], 0.06, 0.02, 10), SUN);
    return { kit, r: 3.0 };
  },
  // Three stones that lean together, and a pennant somebody else has left there.
  () => {
    const kit = new Kit();
    rock(kit, { rx: 2.7, rz: 2.2, h: 2.6, seed: 5, sides: 8, at: [-1.9, 0, 0], profile: [1.1, 1, 0.82, 0.6, 0.02] });
    rock(kit, { rx: 2.0, rz: 1.9, h: 4.1, seed: 9, at: [1.4, 0, -0.5] });
    rock(kit, { rx: 1.2, h: 1.2, seed: 12, at: [0.5, 0, 2.0] });
    kit
      .add(limb([1.4, 3.9, -0.5], [1.4, 6.3, -0.5], 0.05, 0.035, 8), CREAM)
      .add(plate('M0,0 L1.0,0.36 L0,0.72 Z', 0.03, 0.008), BERRY, { p: [1.43, 6.2, -0.5], r: [0, 16, 0] });
    return { kit, r: 4.2 };
  },
];
export function skerries() {
  return SKERRIES.map((make) => {
    const { kit, r } = make();
    const mesh = kit.mesh();
    mesh.visible = false;
    return { mesh, r };
  });
}
