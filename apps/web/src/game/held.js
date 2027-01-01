/*
 * What each of the goods looks like in the hand of a child: one of them, and not the pile that lies in the store. How
 * large it is there, how it is turned, and where the hand takes hold of it.
 */
import * as THREE from 'three';
import { ball, grid, Kit, limb, slab, sweep, turned } from '../kit.js';
import { art } from '../packs/art.js';
import { kite, paper, petal, streamer } from './festive.js';
import { picked } from './flowers.js';
import { pod, tomato, tuber } from './food.js';
import {
  BERRY,
  board,
  bolt,
  CREAM,
  DARK,
  good,
  HAZEL,
  hewn,
  leaf,
  pebble,
  REED,
  RHUBARB,
  STEEL,
  TEAL,
  WOOD,
} from './goods.js';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CATTAIL = ['#9A6238', '#784828'];

/**
 * The ways to carry something. palm: it stands on the open hand. fist: it is long and upright, the hand around it.
 * hang: it hangs from the hand. hug: both arms hold it in front of the belly. head: it stands on the head, and both arms
 * keep the balance: nobody here can reach that far up. The arms first the left one, as actors.js wants them.
 */
export const WAYS = {
  palm: [null, { x: -1.24, z: 0.26, out: [0, 0, 12] }],
  fist: [null, { x: -1.12, z: 0.44, out: [0, 0, 10] }],
  hang: [null, { x: -0.12, z: 0.62 }],
  // The sleeves point outwards by themselves, so both arms have to be brought together.
  hug: [
    { x: -1.2, z: -0.5, out: [-4, -8, 16] },
    { x: -1.2, z: -0.5, out: [-4, -8, 16] },
  ],
  head: [
    { x: 0, z: 1.75 },
    { x: 0, z: 1.75 },
  ],
};

const one = {
  stone: (kit) => pebble(kit, [0, 0.19, 0, 0.3, 0.19, 0.25, 14]),
  reed(kit) {
    kit.add(
      sweep(
        [
          [0, 0, 0],
          [0.012, 0.5, 0.01],
          [-0.01, 1.02, 0],
        ],
        [0.017, 0.015, 0.011],
        { rows: 12, seg: 8 },
      ),
      REED,
    );
    kit.add(
      sweep(
        [
          [0, 0.8, 0],
          [-0.006, 0.98, 0],
        ],
        0.046,
        { rows: 8, seg: 12 },
      ),
      CATTAIL,
    );
    for (const [turn, tip] of [
      [20, 26],
      [200, -30],
    ])
      leaf(kit, 0.07, 0.52, { p: [0, 0.16, 0], r: [0, turn, tip * 0.7] });
  },
  plank(kit) {
    kit.add(board(0.24, 1.2, 0.05, 0.014), WOOD[0], { p: [0, 0.6, 0] });
    for (const y of [0.09, 1.11])
      for (const x of [-0.06, 0.06]) kit.add(ball(0.016, 0.016, 0.008, 8), DARK, { p: [x, y, 0.026] });
  },
  beam: (kit) => hewn(kit, ['#C98F58', '#9A6A3E'], TEAL, { p: [0, 0.105, 0] }),
  screw: (kit) => bolt(kit, {}),
  tile(kit) {
    const curved = (down) =>
      grid(
        (u, v) =>
          V(
            ((down ? 0.5 : u) - (down ? u : 0.5)) * 0.44,
            0.075 * Math.sin(Math.PI * u) - (down ? 0.035 : 0),
            (v - 0.5) * 0.6,
          ),
        12,
        2,
      );
    kit
      .add(curved(false), ['#E9854F', '#C9623A'], { p: [0, 0.04, 0] })
      .add(curved(true), ['#B9532F', '#9A4326'], { p: [0, 0.04, 0] });
    for (const z of [-0.3, 0.3])
      kit.add(
        sweep(
          Array.from({ length: 9 }, (_, k) => [(k / 8 - 0.5) * 0.44, 0.075 * Math.sin((Math.PI * k) / 8) - 0.017, z]),
          0.02,
          { rows: 18, seg: 8 },
        ),
        ['#E2764A', '#BE5834'],
        { p: [0, 0.04, 0] },
      );
  },
  rhubarb(kit) {
    kit.add(
      sweep(
        [
          [0, 0, 0],
          [0.01, 0.3, 0],
          [0, 0.62, 0],
        ],
        [0.05, 0.046, 0.032],
        { rows: 8, seg: 10 },
      ),
      RHUBARB,
    );
    leaf(kit, 0.34, 0.44, { p: [0, 0.58, 0], r: [12, 0, 0] });
  },
  nut(kit) {
    kit
      .add(ball(0.135, 0.148, 0.135, 18), HAZEL, { p: [0, 0.15, 0] })
      .add(ball(0.112, 0.05, 0.112, 14), ['#E3C08B', '#BE9560'], { p: [0, 0.045, 0] })
      .add(ball(0.022, 0.03, 0.022, 8), ['#8F5729', '#6D3F1C'], { p: [0, 0.298, 0] });
    leaf(kit, 0.2, 0.24, { p: [0.03, 0.05, 0.05], r: [-70, 60, 0] }, ['#A9CF62', '#7FA645']);
  },
  potato: (kit) => tuber(kit, [0, 0.15, 0], [0.21, 0.15, 0.15], 24),
  tomato: (kit) => tomato(kit, 0.21, [0, 0.18, 0], undefined, 20),
  pea: (kit) => pod(kit, { p: [0, 0.06, 0], turn: 0, tip: 12, s: 1.5 }),
  // Without its cork, or it would not make a sound.
  bottle(kit) {
    kit.add(
      turned(
        [
          [0, 0],
          [0.11, 0],
          [0.125, 0.03],
          [0.125, 0.3],
          [0.05, 0.42],
          [0.045, 0.52],
          [0.058, 0.53],
          [0.058, 0.56],
          [0.036, 0.56],
          [0.034, 0.45],
          [0, 0.44],
        ],
        26,
      ),
      ['#A9E3D8', '#74BDB2', 1.6],
    );
    kit
      .add(
        turned(
          [
            [0.1265, 0.1],
            [0.129, 0.105],
            [0.129, 0.235],
            [0.1265, 0.24],
          ],
          26,
        ),
        CREAM,
      )
      .add(
        turned(
          [
            [0.1295, 0.15],
            [0.131, 0.153],
            [0.131, 0.187],
            [0.1295, 0.19],
          ],
          26,
        ),
        BERRY,
      );
  },
  rosehiptea(kit) {
    const POTTERY = ['#F6A8C4', '#D2769A', 0.7];
    kit
      .add(
        turned(
          [
            [0, 0],
            [0.075, 0],
            [0.08, 0.012],
            [0.14, 0.1],
            [0.155, 0.2],
            [0.14, 0.2],
            [0.125, 0.11],
            [0, 0.1],
          ],
          30,
        ),
        POTTERY,
      )
      .add(
        turned(
          [
            [0.143, 0.17],
            [0, 0.174],
          ],
          26,
        ),
        ['#E2624A', '#B33C38', 0.8],
      );
    kit.add(
      sweep(
        [
          [0.145, 0.16, 0],
          [0.22, 0.17, 0],
          [0.225, 0.08, 0],
          [0.125, 0.065, 0],
        ],
        0.017,
        { rows: 18, seg: 8 },
      ),
      POTTERY,
    );
  },
  ice(kit) {
    kit.add(slab(0.05, 0.26, 0.022, 0.02, 0.008, 3, 1), WOOD[0], { p: [0, 0.13, 0] });
    kit
      .add(slab(0.2, 0.2, 0.1, 0.03, 0.03, 4, 3), ['#FFE08A', '#E3B24A', 0.8], { p: [0, 0.3, 0] })
      .add(slab(0.2, 0.22, 0.102, 0.098, 0.03, 8, 3), ['#F28AAA', '#CB5C86', 0.8], { p: [0, 0.45, 0] });
  },
};

/** [how one carries it, the largest side in metres, { r: turned by, in degrees, grip: how far up the hand is, 0 to 1 }] */
const HELD = {
  driftwood: ['fist', 0.78, { r: [0, 0, 80], grip: 0.3 }],
  stone: ['palm', 0.17],
  reed: ['fist', 0.86, { grip: 0.26 }],
  flax: ['fist', 0.46, { grip: 0.36 }],
  plank: ['fist', 0.98, { r: [0, 0, -15], grip: 0.32 }],
  beam: ['hug', 1.02],
  screw: ['fist', 0.4, { grip: 0.45 }],
  blanket: ['palm', 0.38],
  tile: ['palm', 0.34],
  bottle: ['fist', 0.36, { grip: 0.3 }],
  boot: ['hang', 0.42],
  box: ['hug', 0.44],
  coconut: ['hug', 0.34],
  rhubarb: ['fist', 0.56, { grip: 0.24 }],
  berry: ['palm', 0.26],
  nut: ['palm', 0.13],
  rosehip: ['fist', 0.4, { grip: 0.12 }],
  potato: ['palm', 0.17],
  tomato: ['palm', 0.16],
  pea: ['palm', 0.24],
  pumpkin: ['hug', 0.38],
  kale: ['palm', 0.32],
  ice: ['fist', 0.36, { grip: 0.18 }],
  rosehiptea: ['palm', 0.19],
  maypole: ['fist', 0.72, { grip: 0.2 }],
  lampion: ['fist', 0.74, { grip: 0.3 }],
  startree: ['hug', 0.62],
};
const POTS = ['peasoup', 'tomatosoup', 'pumpkinsoup', 'kalestew', 'curry', 'stew', 'redgrits', 'mash'];
const ROOTS = ['rhubarbroot', 'brambleroot', 'hazelrod', 'rosestock'];

/** What is carried in which way, and how large it is. */
export function wayOf(id) {
  if (HELD[id]) return HELD[id];
  const { hold } = art.goods[id] ?? {};
  if (hold) return [hold.how, hold.size, { r: hold.turn, grip: hold.grip }];
  if (POTS.includes(id)) return ['hug', 0.34];
  if (ROOTS.includes(id)) return ['palm', 0.4];
  if (id.includes('-')) return ['fist', 0.42, { grip: 0.2 }];
  return ['palm', 0.28];
}
/** Where one holds it as long as one only carries it. */
export function holdAt(actor, { how, deep, high }) {
  const { at, turn, twist, rise, figure } = actor;
  if (how === 'head') return V(at.x, at.y + rise + figure.height + 0.02, at.z);
  if (how !== 'hug') return actor.palm();
  const mid = actor.palm().lerp(actor.palm(true), 0.5);
  const front = 0.2 + deep * 0.5;
  // What is flat lies on the hands, or one would not see it behind them.
  return mid.set(
    at.x + front * Math.sin(turn + twist),
    mid.y - high * 0.42 + 0.11 * Math.min(1, Math.max(0, 1 - high / 0.26)),
    at.z + front * Math.cos(turn + twist),
  );
}

/**
 * One of them, with the place where the hand is at its origin. high, wide: how large it has become. middle: how far up its
 * middle is, and foot: how far down its lowest place.
 */
export function held(id) {
  const [how, size, { r = [0, 0, 0], grip = how === 'hang' ? 0.98 : 0 } = {}] = wayOf(id);
  const make = one[id] ?? (id.includes('-') ? (kit) => picked(kit, ...id.split('-')) : null);
  let what = null;
  if (make) {
    const kit = new Kit();
    make(kit);
    what = kit.mesh();
  } else what = good(id);
  const inner = new THREE.Group();
  inner.add(what);
  inner.rotation.set(...r.map((v) => (v * Math.PI) / 180));
  const box = new THREE.Box3().setFromObject(inner);
  const [span, middle] = [box.getSize(V()), box.getCenter(V())];
  const s = size / Math.max(span.x, span.y, span.z);
  const group = new THREE.Group();
  group.add(inner);
  inner.scale.setScalar(s);
  inner.position.set(-middle.x * s, -(box.min.y + span.y * grip) * s, -middle.z * s);
  return {
    group,
    how,
    high: span.y * s,
    wide: span.x * s,
    deep: span.z * s,
    middle: span.y * s * (0.5 - grip),
    foot: span.y * s * grip,
    lean: inner.rotation.z,
  };
}

/* ------------------------------------------------------------------ what moves in the hand */

/**
 * The roof of an umbrella with its middle at the origin. r: how far it reaches, deep: how much lower its rim is.
 * at(a, r): a place on it.
 */
export function canopy({ r: R, deep: DEEP, tones, wire = 0.006 }) {
  const RIBS = 8;
  const cloth = new Kit();
  const at = (a, r) => {
    const inside = Math.abs(Math.sin((a * RIBS) / 2));
    const wide = r * (1 - 0.1 * inside * (r / R) ** 3);
    return V(Math.sin(a) * wide, -DEEP * (r / R) ** 2.1 + 0.05 * inside * (r / R), Math.cos(a) * wide);
  };
  for (let k = 0; k < RIBS; k += 1)
    for (const under of [false, true])
      cloth.add(
        grid(
          (u, v) =>
            at(((k + (under ? 1 - u : u)) / RIBS) * TAU, 0.02 + v * (R - 0.02)).add(V(0, under ? -0.012 : 0, 0)),
          7,
          12,
        ),
        tones[k % 2],
      );
  // The ribs, which one only sees from below.
  const ribs = new Kit();
  for (let k = 0; k < RIBS; k += 1) {
    const a = (k / RIBS) * TAU;
    ribs.add(
      sweep(
        [0.07, 0.36, 0.67, 0.97].map((r) => {
          const p = at(a, r * R);
          return [p.x, p.y - 0.022, p.z];
        }),
        wire,
        { rows: 8, seg: 5 },
      ),
      STEEL,
    );
  }
  return { top: cloth.mesh(), rods: ribs.mesh(), at };
}
/**
 * The umbrella, with the hand at its origin. open(k): from 0, folded, to 1. flip(k): from 0 to 1 the wind has turned it
 * inside out. The one that drifts in the sea lies upside down, this one is the right way up.
 */
export function umbrella() {
  // Wide and high enough for a big head with a lot of hair, or a hat, although the hand is beside it.
  const R = 0.86;
  const HIGH = 0.97;
  const stick = new Kit();
  stick
    .add(limb([0, -HIGH - 0.04, 0], [0, 0.1, 0], 0.017, 0.017, 10), STEEL)
    .add(ball(0.024, 0.03, 0.024, 10), DARK, { p: [0, 0.11, 0] });
  stick.add(
    sweep(
      [
        [0, 0.1],
        [0, -0.12],
        [0.05, -0.21],
        [0.13, -0.21],
        [0.17, -0.12],
      ].map(([z, y]) => [0, y - HIGH, z]),
      0.03,
      { rows: 26, seg: 12 },
    ),
    DARK,
  );
  const group = new THREE.Group();
  const { top, rods, at } = canopy({ r: R, deep: 0.37, tones: [BERRY, CREAM] });
  const roof = new THREE.Group().add(top, rods);
  group.add(roof, stick.mesh());
  // The hand is where the wood begins.
  for (const part of group.children) part.position.y = HIGH;
  const state = { open: 0, flip: 0 };
  const set = () => {
    const k = state.open;
    const wide = 0.075 + 0.925 * k;
    const tall = (1.95 - 0.95 * k) * (1 - 1.9 * state.flip);
    roof.scale.set(wide, Math.abs(tall) < 0.03 ? 0.03 : tall, wide);
  };
  set();
  return {
    group,
    R,
    HIGH,
    open(k) {
      state.open = k;
      set();
    },
    flip(k) {
      state.flip = k;
      set();
    },
    /** A place on it, in its own frame: which way, and how far out from 0 to 1. */
    top: (a, r) => at(a, r * R).add(V(0, HIGH, 0)),
  };
}

/** A small kite for one who runs with it. The cloth looks to the front, its tail hangs down. */
export function flyer() {
  const [a, b] = [petal('red'), petal('yellow')];
  const [body, tail] = [new Kit(), new Kit()];
  kite(body, a, { s: 0.86 });
  streamer(tail, [b, CREAM, a], { long: 1.15, s: 0.86 });
  const group = body.mesh();
  const ribbon = tail.mesh();
  ribbon.position.y = -0.74 * 0.86;
  group.add(ribbon);
  const line = new Kit().add(limb([0, 0, 0], [0, 0, 1], 0.0075, 0.0075, 5), ['#FFFDF6', '#D9D3E6']).mesh();
  line.castShadow = false;
  return { group, tail: ribbon, line };
}

/** A paper lantern that hangs from the end of a stick, dark and lit. swing: what hangs there and can swing. */
export function lantern() {
  const group = new THREE.Group();
  const stick = new Kit();
  stick
    .add(
      sweep(
        [
          [0, -0.15, -0.05],
          [0.004, 0.1, 0.02],
          [-0.004, 0.36, 0.13],
          [0, 0.5, 0.29],
        ],
        [0.017, 0.016, 0.014, 0.01],
        { rows: 18, seg: 8 },
      ),
      WOOD[2],
    )
    .add(ball(0.016, 0.016, 0.016, 8), WOOD[2], { p: [0, 0.5, 0.29] });
  const swing = new THREE.Group();
  swing.position.set(0, 0.5, 0.29);
  const papers = [petal('orange'), ['#FFD27A', '#FFB552']].map((tone, lit) => {
    const kit = new Kit();
    kit.add(limb([0, 0, 0], [0, -0.1, 0], 0.006, 0.006, 5), CREAM);
    paper(kit, tone, 0.135, { p: [0, -0.37, 0] });
    kit
      .add(ball(0.016, 0.017, 0.016, 8), CREAM, { p: [0, -0.395, 0] })
      .add(limb([0, -0.4, 0], [0, -0.48, 0], 0.009, 0.02, 8), BERRY);
    const mesh = kit.mesh();
    // The paper itself goes by the hour. This one goes by whoever carries it.
    const { fx } = mesh.geometry.attributes;
    for (let i = 0; i < fx.count; i += 1) if (fx.getY(i) < -1.5) fx.setY(i, lit);
    return mesh;
  });
  swing.add(...papers);
  group.add(stick.mesh(), swing);
  return { group, swing, light: (on) => papers.forEach((mesh, n) => (mesh.visible = Boolean(n) === on)) };
}
/** A cup or a spoon that is only there while one eats. */
export function spoon() {
  const kit = new Kit();
  kit.add(
    sweep(
      [
        [0, 0.17, -0.02],
        [0, 0.06, 0],
        [0, 0.012, 0.025],
      ],
      [0.009, 0.008, 0.007],
      { rows: 10, seg: 7 },
    ),
    WOOD[1],
  );
  kit.add(ball(0.03, 0.013, 0.038, 14), WOOD[0], { p: [0, 0, 0.055], r: [14, 0, 0] });
  return kit.mesh();
}
/** What is thrown up and caught with the mouth, or what one of three jugglers' balls is. */
export function piece(tone, r = 0.03, flat = 1) {
  const kit = new Kit();
  kit.add(ball(r, r * flat, r, 12), tone);
  return kit.mesh();
}
