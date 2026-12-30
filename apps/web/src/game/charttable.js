/*
 * Hugo's table on the beach: sea charts that lead to islands which came later, and beside each of them a jar for the stars
 * that everybody throws in. The frame of the table: x to the right of whoever stands in front of it, z towards them, metres.
 */
import * as THREE from 'three';
import { picture, sheet, write } from '../bay.js';
import { ball, grid, Kit, limb, OPEN, ring, slab, sweep, toon, turned, VEIL } from '../kit.js';
import { heightAt, PLACES } from '../land.js';
import { thing } from '../voyage/flotsam.js';
import { chartSheet, TALL, WIDE } from './chartsheet.js';
import { canopy } from './held.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const WOOD = [
  ['#DDA56A', '#B97D48', 0.1],
  ['#CE9458', '#A9703E', 0.1],
];
const POST = ['#A56B42', '#7E4C2A', 0.1];
const HOOP = ['#8E93B8', '#6C7099', 0.5];
const NAVY = ['#4F5FCC', '#3A4390', 0.2];
const CREAM = ['#FFF8EC', '#E2D5BC'];
const ROPE = ['#F4E6C8', '#D8C296'];
const PAPER = ['#FBF0D9', '#DCC9A0'];
const BERRY = ['#E0527B', '#BC3A60', 0.3];
/** Like paper after dusk: it keeps its colour, and one sees from afar how much there is in a jar. */
const GOLD = ['#FFE27A', '#F8BF3C', 0.8, -2];
/** In a heap they are not all the same, or one could not tell one from the next. */
const GOLDS = [GOLD, ['#FFEDA0', '#FFD965', 0.8, -2], ['#FFC845', '#E9A32A', 0.8, -2]];
const GLASS = ['#DDF5F6', '#A5D3DF', 1.7];

const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const [LONG, DEEP, TOP] = [1.84, 0.68, 0.58];
/** Where one stands to look at it. */
export const FRONT = 1.02;

/* ------------------------------------------------------------------ stars */

/** Ten corners around the rim and one on each side in the middle. */
function gem(r) {
  const rim = Array.from({ length: 10 }, (_, i) => {
    const far = i % 2 ? r * 0.53 : r;
    return V(Math.sin((i / 10) * TAU) * far, Math.cos((i / 10) * TAU) * far, 0);
  });
  const corners = rim.flatMap((a, i) => {
    const b = rim[(i + 1) % 10];
    return [V(0, 0, r * 0.34), b, a, V(0, 0, -r * 0.34), a, b];
  });
  const geometry = new THREE.BufferGeometry().setFromPoints(corners);
  geometry.computeVertexNormals();
  return geometry;
}
/** One that is on its way into a jar. */
export const flyingStar = () => new Kit().add(gem(0.1), GOLD).mesh();

/** The inside of a jar: how wide it is, and from where to where stars lie in it. */
const [INNER, LOW, HIGH] = [0.088, 0.012, 0.19];
/** More than so many are not to be told apart. In a jar that takes more, one of them stands for several. */
const MOST = 48;
/** So many stars lie side by side, so big is each of them, and so far the next ones are above them. */
const PILES = [
  [1, 0.068, 0.044],
  [2, 0.058, 0.036],
  [3, 0.054, 0.034],
  [4, 0.049, 0.03],
  [5, 0.044, 0.0275],
  [7, 0.039, 0.0245],
];
/** All stars that a jar takes, from the bottom to the top, as one shape. */
function pile(many) {
  const [side, r] = PILES.find(([n, , up]) => n * Math.floor((HIGH - LOW) / up) >= many) ?? PILES.at(-1);
  const rows = Math.ceil(many / side);
  const kit = new Kit();
  for (let i = 0; i < many; i += 1) {
    const row = Math.floor(i / side);
    // In the widest pile one of them lies in the middle.
    const around = side > 5 ? side - 1 : side;
    const n = i % side;
    const far = n === around || side === 1 ? 0 : INNER - r * 0.8;
    const a = (n / around) * TAU + row * 0.93;
    kit.add(gem(r), GOLDS[(i + row) % 3], {
      p: [Math.sin(a) * far, LOW + ((row + 0.5) / rows) * (HIGH - LOW), Math.cos(a) * far],
      r: [-62 + ((i * 53) % 47), (a * 180) / Math.PI + ((i * 71) % 50), (i * 97) % 72],
    });
  }
  return kit.mesh([0, 0, 0], VEIL);
}

let clear = null;
function jar(price) {
  // Only the far wall of the glass is there, so that nothing dulls the stars in front of it.
  clear ??= Object.assign(toon({ transparent: true, side: THREE.BackSide }), { opacity: 0.34, depthWrite: false });
  const kit = new Kit().add(
    turned(
      [
        [0.001, 0],
        [0.092, 0],
        [0.1, 0.01],
        [0.1, 0.186],
        [0.093, 0.205],
        [0.084, 0.214],
        [0.084, 0.232],
      ],
      26,
    ),
    GLASS,
  );
  const glass = kit.mesh([0, 0, 0], clear);
  glass.castShadow = false;
  const rim = new Kit()
    .add(ring(0.086, 0.0065, 26, 6), CREAM, { p: [0, 0.234, 0], r: [90, 0, 0] })
    // A ribbon in the colour of whoever watches over it.
    .add(
      turned(
        [
          [0.0855, 0.214],
          [0.0905, 0.215],
          [0.0905, 0.227],
          [0.0855, 0.228],
        ],
        24,
      ),
      NAVY,
    )
    .add(ring(0.0935, 0.006, 26, 6), ['#CDEBEF', '#A3D0DC'], { p: [0, 0.006, 0], r: [90, 0, 0] });
  // Glass is drawn by what shines on it.
  for (const [a, wide, from, to] of [
    [-0.72, 0.13, 0.04, 0.168],
    [-0.48, 0.05, 0.1, 0.168],
    [0.8, 0.06, 0.03, 0.09],
  ])
    rim.add(
      grid((u, v) => V(Math.sin(a + u * wide) * 0.1008, from + (to - from) * v, Math.cos(a + u * wide) * 0.1008), 2, 1),
      ['#FFFFFF', '#F1FAFD'],
    );
  const many = Math.min(price, MOST);
  const stars = pile(many);
  const each = stars.geometry.index.count / many;
  const group = new THREE.Group().add(glass, rim.mesh([0, 0, 0], VEIL), stars);
  return {
    group,
    fill(count) {
      // Neither does a jar with one star look empty, nor one that lacks one look full.
      const shown =
        count <= 0 ? 0 : count >= price ? many : Math.min(many - 1, Math.max(1, Math.round((count / price) * many)));
      stars.visible = shown > 0;
      stars.geometry.setDrawRange(0, shown * each);
    },
  };
}

/* ------------------------------------------------------------------ what lies on the table */

const LEAN = -24;
const tilt = (LEAN * Math.PI) / 180;
/** A board that leans on a leg, with a sheet of paper on it. draw(ctx) draws it into WIDE by TALL. */
function easel(draw) {
  const [w, h] = [0.46, 0.35];
  const board = new Kit()
    .add(slab(w + 0.05, h + 0.045, 0.018, 0.014, 0.006, 2, 1), WOOD[1])
    .add(slab(w + 0.07, 0.022, 0.05, 0.008, 0.006, 1, 1), WOOD[0], { p: [0, -h / 2 - 0.026, 0.016] });
  for (const s of [-1, 1])
    board.add(
      limb(
        [-w / 2 - 0.012, s * (h / 2 + 0.004), 0.019],
        [w / 2 + 0.012, s * (h / 2 + 0.004), 0.019],
        0.0125,
        0.0125,
        8,
      ),
      PAPER,
    );
  const stand = new THREE.Group().add(board.mesh([0, 0, 0], VEIL));
  const drawn = (ctx) => {
    ctx.scale(w / WIDE, h / TALL);
    draw(ctx);
  };
  const texture = picture(w, h, drawn, { scale: (WIDE * 1.6) / w });
  const paper = sheet(w, h, texture, { transparent: false, shade: '#CFC2DA', veil: true });
  paper.position.z = 0.0125;
  stand.add(paper);
  stand.rotation.x = tilt;
  stand.position.set(-0.09, 0.005 + (h / 2 + 0.037) * Math.cos(tilt), 0.06 + (h / 2 + 0.037) * Math.sin(tilt));
  const leg = new Kit().add(limb([-0.09, 0.27, -0.075], [-0.09, 0.004, -0.17], 0.011, 0.011, 7), POST);
  return new THREE.Group().add(stand, leg.mesh([0, 0, 0], VEIL));
}
/** A chart for which the game is not new enough yet. It stays rolled up. */
function rolled() {
  const kit = new Kit();
  const [y, z] = [0.062, 0.03];
  kit.add(limb([-0.25, y, z], [0.25, y, z], 0.045, 0.045, 16), PAPER);
  for (const s of [-1, 1]) {
    kit.add(ring(0.031, 0.005, 16, 5), ROPE, { p: [s * 0.291, y, z], r: [0, 90, 0] });
    // Two wedges, or it would roll into the sea.
    for (const side of [-1, 1])
      kit.add(slab(0.05, 0.026, 0.024, 0.008, 0.005, 1, 1), WOOD[1], { p: [s * 0.17, 0.012, z + side * 0.047] });
  }
  for (const x of [-0.045, 0.045])
    kit.add(
      turned(
        [
          [0.0455, -0.011],
          [0.0485, -0.01],
          [0.0485, 0.01],
          [0.0455, 0.011],
        ],
        18,
      ),
      BERRY,
      { p: [x, y, z], r: [0, 0, 90] },
    );
  return new THREE.Group().add(kit.mesh([0, 0, 0], VEIL));
}
/** Nothing left. The table stays all the same. */
function soldOut(ctx) {
  ctx.fillStyle = '#FFFDF4';
  ctx.fillRect(0, 0, WIDE, TALL);
  ctx.strokeStyle = '#4F5FCC';
  ctx.lineWidth = 9;
  ctx.strokeRect(17, 17, WIDE - 34, TALL - 34);
  ctx.fillStyle = '#2F3878';
  write(ctx, 'Ausverkauft', WIDE / 2, 168, 68, { most: WIDE - 80, align: 'center' });
  ctx.fillStyle = '#7A5230';
  write(ctx, 'Ich halte die Augen offen.', WIDE / 2, 232, 31, { most: WIDE - 90, align: 'center' });
  write(ctx, 'Hugo', WIDE / 2, 282, 31, { align: 'center' });
}

/* ------------------------------------------------------------------ the table itself */

/** A barrel with its own staves, a good piece of which stands in the sand. */
function barrel(kit, x) {
  const [low, high, staves] = [-0.3, TOP - 0.095, 12];
  const wide = (y) => 0.2 + 0.045 * Math.sin(Math.PI * Math.min(1, Math.max(0, (y + 0.08) / (high + 0.1))));
  for (let k = 0; k < staves; k += 1)
    kit.add(
      grid(
        (u, v) => {
          const [a, y] = [((k + u) / staves) * TAU, low + (high - low) * v];
          return V(x + Math.sin(a) * wide(y), y, Math.cos(a) * wide(y));
        },
        2,
        7,
        { exact: true },
      ),
      k % 2 ? POST : ['#B5794A', '#8C5733', 0.1],
    );
  for (const y of [0.07, 0.37])
    kit.add(
      turned(
        [
          [wide(y) - 0.004, y],
          [wide(y) + 0.009, y + 0.002],
          [wide(y + 0.035) + 0.009, y + 0.033],
          [wide(y + 0.035) - 0.004, y + 0.035],
        ],
        20,
      ),
      HOOP,
      { p: [x, 0, 0] },
    );
}
function wood() {
  const kit = new Kit();
  for (const x of [-0.6, 0.6]) {
    barrel(kit, x);
    kit.add(slab(0.1, 0.055, DEEP - 0.08, 0.014, 0.01, 1, 1), POST, { p: [x, TOP - 0.07, 0] });
  }
  for (let n = 0; n < 4; n += 1)
    kit.add(slab(LONG - (n % 2) * 0.05, 0.045, DEEP / 4 - 0.008, 0.013, 0.01, 1, 1), WOOD[n % 2], {
      p: [(n % 2 ? 1 : -1) * 0.013, TOP - 0.0225, ((n - 1.5) * DEEP) / 4],
    });
  // The sign hangs from the edge of the table.
  const z = DEEP / 2 + 0.022;
  kit.add(slab(1.02, 0.2, 0.03, 0.05, 0.01, 3, 1), WOOD[0], { p: [0, 0.385, z] });
  for (const x of [-0.4, 0.4])
    kit.add(
      sweep(
        [
          [x, TOP + 0.004, z - 0.12],
          [x, TOP + 0.007, z - 0.03],
          [x, TOP - 0.03, z - 0.002],
          [x, 0.46, z],
        ],
        0.008,
        { rows: 12, seg: 6 },
      ),
      ROPE,
    );
  const mesh = kit.mesh([0, 0, 0], VEIL);
  const words = sheet(
    0.94,
    0.17,
    picture(
      0.94,
      0.17,
      (ctx) => {
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#5A3418';
        write(ctx, 'Hugos Seekarten', 0.47, 0.092, 0.125, { most: 0.9, align: 'center' });
      },
      { scale: 420 },
    ),
    { shade: '#C0A890', veil: true },
  );
  words.position.set(0, 0.385, z + 0.0165);
  mesh.add(words);
  return mesh;
}
/** The pole of the sunshade stands behind the table, and its cloth leans over it a little. */
const POLE = { x: 0.03, z: -0.56 };
function sunshade() {
  const [foot, head] = [
    [POLE.x, -0.45, POLE.z],
    [0, 2.06, -0.47],
  ];
  const pole = new Kit().add(limb(foot, head, 0.028, 0.028, 10), CREAM);
  for (const t of [0.3, 0.52, 0.74])
    pole.add(limb(between(foot, head, t), between(foot, head, t + 0.1), 0.0295, 0.0295, 10), NAVY);
  const { top, rods } = canopy({ r: 1.1, deep: 0.37, tones: [NAVY, CREAM], wire: 0.008 });
  const knob = new Kit().add(ball(0.045, 0.05, 0.045, 12), BERRY, { p: [0, 0.03, 0] });
  const roof = new THREE.Group().add(top, rods, knob.mesh([0, 0, 0], OPEN));
  top.material = OPEN;
  // So close to each other its two sides would throw stripes of shadow onto themselves.
  top.receiveShadow = false;
  rods.material = VEIL;
  roof.position.set(...head);
  roof.rotation.set(0.1, 0.2, 0);
  return [pole.mesh([0, 0, 0], VEIL), roof];
}
/** One of the right rubber boots, of which Hugo has eleven. It is good for something after all. */
const BOOT = { x: -1.2, z: 0.16 };
function boot() {
  const group = new THREE.Group();
  const shoe = thing('stiefel');
  shoe.rotation.set(0, 0, 0);
  shoe.scale.setScalar(0.58);
  shoe.position.set(0, 0.075, 0.058);
  const rolls = new Kit();
  for (const [from, to, r, ribbon] of [
    [[-0.035, 0.46, 0.03], [-0.165, 0.86, 0.08], 0.027, NAVY],
    [[0.04, 0.46, -0.01], [0.16, 0.94, -0.04], 0.03, BERRY],
    [[0, 0.46, -0.045], [-0.01, 0.79, -0.165], 0.025, NAVY],
  ])
    rolls
      .add(limb(from, to, r, r, 10), PAPER)
      .add(limb(between(from, to, 0.72), between(from, to, 0.78), r + 0.003, r + 0.003, 10), ribbon);
  group.add(shoe, rolls.mesh());
  group.traverse((o) => {
    if (o.isMesh) o.material = OPEN;
  });
  group.rotation.y = 0.5;
  return group;
}

const forget = (group) => {
  group.traverse((o) => {
    o.geometry?.dispose();
    if (!o.material?.map) return;
    o.material.map.dispose();
    o.material.dispose();
  });
  group.removeFromParent();
};

export function chartTable() {
  const { x, z, turn } = PLACES.charts;
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const at = (u, v) => ({ x: x + u * c + v * s, z: z - u * s + v * c });
  const ground = heightAt(x, z);
  const group = new THREE.Group();
  group.position.set(x, ground, z);
  group.rotation.y = turn;
  const shoe = boot();
  const beside = at(BOOT.x, BOOT.z);
  shoe.position.set(BOOT.x, heightAt(beside.x, beside.z) - ground - 0.01, BOOT.z);
  const goods = new THREE.Group();
  goods.position.set(0, TOP, 0);
  group.add(wood(), ...sunshade(), shoe, goods);
  /** What lies on the table now, by the chart. */
  const places = new Map();
  let shown = '';
  return {
    group,
    at,
    /** What one bumps into, as terrain.js wants it. */
    solid: {
      boxes: [{ place: PLACES.charts, x: 0, z: 0, w: LONG / 2 - 0.02, d: DEEP / 2 + 0.02, high: ground + TOP + 0.4 }],
      circles: [
        { ...at(POLE.x, POLE.z), r: 0.1 },
        { ...beside, r: 0.2 },
      ],
    },
    /** offers: { id, name, price, late }, no more than four of them. */
    show(offers) {
      const key = JSON.stringify(offers);
      if (key === shown) return;
      shown = key;
      for (const { group: old } of places.values()) forget(old);
      places.clear();
      const many = Math.max(1, offers.length);
      const size = [1.5, 1.2, 0.88, 0.67][many - 1];
      const put = (id, n, all, own) => {
        const one = new THREE.Group().add(...all);
        one.scale.setScalar(size);
        one.position.set((n - (many - 1) / 2) * 0.67 * size, 0, 0);
        goods.add(one);
        places.set(id, { group: one, ...own });
      };
      offers.forEach(({ id, name, price, late }, n) => {
        if (late) {
          put(id, n, [rolled()], {});
          return;
        }
        const glass = jar(price);
        glass.group.position.set(0.235, 0, 0.02);
        put(id, n, [easel((ctx) => chartSheet(ctx, { id, name })), glass.group], { jar: glass });
      });
      if (!offers.length) put('', 0, [easel(soldOut)], {});
      group.updateMatrixWorld(true);
    },
    /** How many stars lie in a jar. */
    fill(id, stars) {
      places.get(id)?.jar?.fill(stars);
    },
    /** Right above a jar, for what is thrown into it. */
    mouth(id) {
      const { group: one, jar: glass } = places.get(id) ?? {};
      return (glass?.group ?? one ?? goods).localToWorld(V(0, glass ? 0.2 : 0.1, 0));
    },
    /** The corners of all that is worth looking at, for the camera. id: only that one. */
    corners(id = null) {
      const one = id === null ? null : places.get(id);
      if (!one)
        return [
          [-1.02, 0.15, 0.36],
          [1.02, 0.15, 0.36],
          [-1.02, 1.35, -0.1],
          [1.02, 1.35, -0.1],
        ].map((p) => group.localToWorld(V(...p)).toArray());
      return [
        [-0.36, 0, 0.1],
        [0.36, 0, 0.1],
        [-0.36, 0.44, 0],
        [0.36, 0.44, 0],
      ].map((p) => one.group.localToWorld(V(...p)).toArray());
    },
  };
}
