/*
 * Norwegen: an iceberg with a front door. The door is its mouth, two round windows are its eyes,
 * and its nose drips. It looks to +z, y = 0 is the surface of the water. Metres.
 */
import * as THREE from 'three';
import { clamp, ease } from '../actors.js';
import { picture, sheet, write } from '../bay.js';
import { ball, grid, Kit, limb, plate, ring, slab, sweep, turned } from '../kit.js';
import { herring } from './creatures.js';
import { crag } from './flotsam.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ICE = ['#CDEBFA', '#9CCBEA', 0.2];
const CRACK = ['#A9D5EE', '#86BADC'];
const SNOW = ['#FFFFFF', '#D8E8FA', 0.2];
const WET = ['#8FD3EA', '#69B6D6'];
const RED = ['#E2574C', '#C03A38', 0.4];
const DEEPRED = ['#B9322F', '#94252A', 0.2];
const CREAM = ['#FFF8EC', '#E0D6C4'];
const WOOD = [
  ['#DDA56A', '#C98A52'],
  ['#D3985C', '#BC7E48'],
  ['#E4B078', '#CD9159'],
];
const TIMBER = ['#A56B42', '#8A5633'];
const GOLD = ['#FFD66B', '#E0A52A', 0.9];
const NAVY = ['#3A4390', '#2C3370'];
const board = (w, h, d, edge = 0.02) => slab(w, h, d, edge * 1.5, edge, 1, 1);

/** The front is flat: z at the water, and how far it leans back with every metre. */
const FRONT = [3.5, 0.1];
const front = (y) => FRONT[0] - FRONT[1] * y;
const TILT = (Math.atan(FRONT[1]) * -180) / Math.PI;
/** The floe before the door (north.js) lies this high above the water. */
const DECK = 0.46;
const EYES = { x: 1.12, y: 4.55, r: 0.6 };
const DOOR = { w: 1.24, h: 2.14 };

export function norway() {
  const group = new THREE.Group();
  const still = new Kit();
  const main = {
    rx: 5.1,
    rz: 4.7,
    h: 13.2,
    seed: 27,
    sides: 8,
    twist: 0.07,
    profile: [1.1, 1, 0.7, 0.26, 0.02],
    lean: [0.7, -0.8],
    front: FRONT,
    fine: 9,
    rows: 34,
  };
  const left = {
    rx: 3.1,
    rz: 3.0,
    h: 7.4,
    seed: 6,
    sides: 6,
    profile: [1.12, 1, 0.68, 0.32, 0.02],
    lean: [-0.4, 0],
    fine: 7,
    rows: 22,
  };
  const right = {
    rx: 2.7,
    rz: 2.7,
    h: 4.7,
    seed: 18,
    sides: 6,
    profile: [1.12, 1, 0.72, 0.4, 0.02],
    lean: [0.4, -0.2],
    fine: 7,
    rows: 18,
  };
  const hem = (a, n) => 0.03 * Math.sin(a * n + 1) + 0.018 * Math.sin(a * (n + 3));
  for (const [shape, at, cap] of [
    [main, [0, 0, 0], 0.63],
    [left, [-4.1, 0, -1.0], 0.66],
    [right, [4.4, 0, -1.2], 0.62],
  ]) {
    still.add(crag(shape), ICE, { p: at });
    still.add(crag({ ...shape, to: 0.7 / (shape.h + 0.7) + 0.045, grow: 0.04, rows: 4 }), WET, { p: at });
    still.add(crag({ ...shape, from: (a) => cap + hem(a, 4), grow: 0.09, rows: 14 }), SNOW, { p: at });
  }
  // Cracks in the front, each one a small step in the ice.
  for (const [x, y, d] of [
    [-2.5, 6.6, 'M0,0 L0.5,0.5 L0.3,1.0 L0.75,1.6 L0.2,1.05 L0.38,0.55 Z'],
    [2.0, 7.5, 'M0,0 L-0.35,0.6 L0.05,1.0 L-0.3,1.7 L-0.12,1.0 L-0.52,0.62 Z'],
    [-2.9, 2.9, 'M0,0 L0.3,0.45 L0.1,0.9 L0.4,1.3 L-0.02,0.92 L0.17,0.47 Z'],
    [2.35, 3.0, 'M0,0 L-0.25,0.4 L0.1,0.75 L-0.1,1.2 L0.0,0.76 L-0.37,0.42 Z'],
  ])
    still.add(plate(d, 0.05, 0.015, 3), CRACK, { p: [x, y, front(y - 0.7) + 0.015], r: [TILT, 0, 0] });
  // A pipe on the shoulder: somebody has the heating on.
  still.add(
    turned(
      [
        [0, 4.2],
        [0.24, 4.2],
        [0.24, 5.5],
        [0.33, 5.5],
        [0.33, 5.72],
        [0.17, 5.72],
        [0.17, 5.5],
      ],
      20,
    ),
    RED,
    { p: [4.5, 0, -1.2] },
  );

  /* The door. Behind it a warm light burns. */
  const step = [0, DECK, front(1.5) + 0.04];
  const frame = new Kit();
  frame.add(board(DOOR.w + 0.34, DOOR.h + 0.18, 0.12, 0.03), CREAM, { p: [0, DOOR.h / 2 + 0.05, 0] });
  frame.add(board(DOOR.w, DOOR.h - 0.02, 0.03, 0.004), ['#FFE29A', '#FFCF6B', 0, 0.8], { p: [0, DOOR.h / 2, 0.052] });
  for (const s of [-1, 1])
    frame.add(slab(1.06, 0.16, 0.5, 0.07, 0.035, 4), SNOW, { p: [s * 0.44, DOOR.h + 0.21, 0.16], r: [6, 0, s * -8] });
  frame.add(board(DOOR.w + 0.5, 0.1, 0.62, 0.025), WOOD[1], { p: [0, 0.04, 0.32] });
  // The bell, for guests.
  const [bx, by] = [1.12, 1.5];
  frame.add(
    sweep(
      [
        [bx - 0.1, by + 0.3, 0.05],
        [bx - 0.08, by + 0.42, 0.18],
        [bx, by + 0.42, 0.26],
        [bx + 0.01, by + 0.3, 0.27],
      ],
      0.022,
      { rows: 18, seg: 8 },
    ),
    NAVY,
  );
  // And a lamp, for guests who come late.
  const [lx, ly] = [-1.14, 1.72];
  frame.add(
    sweep(
      [
        [lx + 0.02, ly + 0.36, 0.02],
        [lx, ly + 0.46, 0.16],
        [lx, ly + 0.42, 0.32],
        [lx, ly + 0.3, 0.34],
      ],
      0.024,
      { rows: 18, seg: 8 },
    ),
    NAVY,
  );
  frame
    .add(
      turned(
        [
          [0.02, 0.3],
          [0.13, 0.2],
          [0.13, 0.17],
          [0, 0.17],
        ].reverse(),
        18,
      ),
      NAVY,
      { p: [lx, ly, 0.34] },
    )
    .add(
      turned(
        [
          [0, -0.1],
          [0.085, -0.1],
          [0.115, 0.17],
          [0, 0.17],
        ],
        18,
      ),
      ['#FFE9A0', '#FFD56B', 0, -1],
      { p: [lx, ly, 0.34] },
    )
    .add(
      turned(
        [
          [0, -0.14],
          [0.1, -0.14],
          [0.1, -0.1],
          [0, -0.1],
        ],
        18,
      ),
      NAVY,
      { p: [lx, ly, 0.34] },
    );
  const entry = new THREE.Group();
  entry.position.set(...step);
  entry.rotation.x = (TILT * Math.PI) / 180;
  entry.add(frame.mesh());
  const bell = new THREE.Group();
  const brass = new Kit();
  brass
    .add(
      turned(
        [
          [0, 0],
          [0.04, 0],
          [0.09, -0.06],
          [0.11, -0.2],
          [0.15, -0.26],
          [0.15, -0.29],
          [0, -0.29],
        ].reverse(),
        24,
      ),
      GOLD,
    )
    .add(ball(0.035, 0.035, 0.035, 10), NAVY, { p: [0, -0.31, 0] });
  brass
    .add(limb([0, -0.33, 0], [0, -0.56, 0.01], 0.008, 0.008, 6), CREAM)
    .add(ball(0.03, 0.03, 0.03, 10), RED, { p: [0, -0.58, 0.01] });
  bell.add(brass.mesh());
  bell.position.set(bx + 0.01, by + 0.3, 0.27);
  entry.add(bell);
  const hinge = new THREE.Group();
  hinge.position.set(-DOOR.w / 2, 0, 0.075);
  const leaf = new Kit();
  leaf.add(board(DOOR.w - 0.02, DOOR.h - 0.04, 0.07, 0.02), RED, { p: [DOOR.w / 2, DOOR.h / 2, 0.03] });
  for (const [x, y, w, h] of [
    [0.36, 0.62, 0.38, 0.78],
    [0.88, 0.62, 0.38, 0.78],
    [0.36, 1.55, 0.38, 0.66],
    [0.88, 1.55, 0.38, 0.66],
  ])
    leaf
      .add(slab(w, h, 0.03, 0.05, 0.012, 3), DEEPRED, { p: [x, y, 0.066] })
      .add(slab(w - 0.12, h - 0.12, 0.03, 0.04, 0.012, 3), RED, { p: [x, y, 0.074] });
  leaf
    .add(ball(0.055, 0.055, 0.055, 16), GOLD, { p: [DOOR.w - 0.12, 1.1, 0.13] })
    .add(slab(0.3, 0.07, 0.03, 0.025, 0.008, 3), GOLD, { p: [DOOR.w / 2, 1.1, 0.075] });
  hinge.add(leaf.mesh());
  entry.add(hinge);
  group.add(entry);
  const words = (w, h, text, font, ink, { back = null, scale = 200, glow = 0 } = {}) =>
    sheet(
      w,
      h,
      picture(
        w,
        h,
        (ctx, cw, ch) => {
          if (back) {
            ctx.fillStyle = back;
            ctx.fillRect(0, 0, cw, ch);
          }
          ctx.textBaseline = 'middle';
          ctx.fillStyle = ink;
          const [, size] = font.match(/([\d.]+)px/);
          write(ctx, text, cw / 2, ch * 0.54, Number(size), {
            most: cw * 0.96,
            align: 'center',
            font: font.replace(`${size}px`, '#'),
          });
        },
        { scale },
      ),
      { shade: '#D8D0E6', glow },
    );
  // The mat says hello in its own language.
  still.add(slab(1.24, 0.72, 0.05, 0.06, 0.02, 3), ['#C98A52', '#A56B42'], {
    p: [0, DECK + 0.025, step[2] + 1.05],
    r: [-90, 0, 0],
  });
  const mat = words(1.05, 0.5, 'HEI', '800 0.4px "Shantell Sans"', '#6B4226');
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(0, DECK + 0.056, step[2] + 1.05);
  group.add(mat);
  // The sign with the name of the country hangs over the door, where others have a moustache.
  const plaque = new Kit();
  plaque
    .add(slab(2.8, 0.6, 0.1, 0.12, 0.03, 4), WOOD[0])
    .add(slab(2.64, 0.46, 0.04, 0.08, 0.012, 4), RED, { p: [0, 0, 0.05] });
  const sign = new THREE.Group();
  const name = words(2.6, 0.46, 'NORWEGEN', '800 0.37px "Shantell Sans"', '#FFF8EC', { glow: 0.5 });
  name.position.z = 0.075;
  sign.add(plaque.mesh(), name);
  sign.position.set(0, 3.2, front(3.2) + 0.1);
  sign.rotation.x = (TILT * Math.PI) / 180;
  group.add(sign);

  /* Eyes: round windows with somebody's curtains as lids. */
  const pupils = [];
  const lids = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * EYES.x, EYES.y, front(EYES.y) + 0.02);
    eye.rotation.x = (TILT * Math.PI) / 180;
    const glass = new Kit();
    const disc = (r, z, tone) =>
      glass.add(
        turned(
          [
            [r, 0],
            [0, 0],
          ],
          40,
        ),
        tone,
        { p: [0, 0, z], r: [90, 0, 0] },
      );
    disc(EYES.r, 0.03, ['#FFFFFF', '#E7EEFA', 0, 0.35]);
    glass.add(ring(EYES.r + 0.05, 0.085, 48, 10), RED, { p: [0, 0, 0.05] });
    glass.add(slab(1.5, 0.12, 0.3, 0.04, 0.02, 3), SNOW, { p: [0, -EYES.r - 0.12, 0.12] });
    eye.add(glass.mesh());
    const dark = new Kit();
    dark
      .add(ball(0.27, 0.31, 0.05, 26), ['#1E2452', '#171B40', 0.6])
      .add(ball(0.085, 0.085, 0.03, 14), ['#FFFFFF', '#FFFFFF', 0, 0.9], { p: [0.09, 0.12, 0.05] });
    const pupil = dark.mesh();
    pupil.castShadow = false;
    pupil.position.set(0, -0.03, 0.05);
    eye.add(pupil);
    pupils.push(pupil);
    // The curtain hangs from the top of the frame. It is as wide as the window at every height.
    const cloth = grid(
      (u, v) => {
        const y = EYES.r * (1 - 2 * v);
        const half = Math.sqrt(Math.max(0, EYES.r ** 2 - y * y));
        return V((u * 2 - 1) * half, y, 0.1 + 0.014 * Math.sin(u * 34));
      },
      40,
      24,
      { inside: true, exact: true },
    );
    const kit = new Kit();
    kit.add(cloth, (x, y) =>
      Math.round((x + 9) * 5) % 2 === Math.round((y + 9) * 5) % 2 ? ['#F7A8A0', '#E2857E'] : ['#FFF8EC', '#EADFD0'],
    );
    const lid = kit.mesh();
    lid.castShadow = false;
    eye.add(lid);
    lids.push({ lid, rest: cloth.attributes.position.array.slice() });
    group.add(eye);
    // Brows of snow with icicles.
    still.add(
      sweep(
        [
          [s * 0.36, 5.44, front(5.4) + 0.05],
          [s * 1.0, 5.66, front(5.6) + 0.12],
          [s * 1.86, 5.5, front(5.5) - 0.02],
        ],
        [0.13, 0.23, 0.12],
        { rows: 26, seg: 16 },
      ),
      SNOW,
    );
    for (const [x, y, l] of [
      [0.74, 5.48, 0.26],
      [1.02, 5.48, 0.42],
      [1.34, 5.46, 0.3],
    ])
      still.add(limb([s * x, y, front(5.4) + 0.12], [s * x, y - l, front(5.4) + 0.12], 0.05, 0.006, 9), ICE);
  }

  /* The nose drips. */
  const nose = [0, 3.86, front(3.86)];
  still.add(
    sweep(
      [
        [0, nose[1] + 0.4, nose[2] - 0.12],
        [0, nose[1] + 0.12, nose[2] + 0.24],
        [0, nose[1] - 0.08, nose[2] + 0.4],
      ],
      [0.18, 0.26, 0.2],
      { rows: 24, seg: 22 },
    ),
    ['#F9B9C6', '#E88FA8', 0.7],
  );
  const drop = new Kit();
  drop.add(ball(0.06, 0.085, 0.06, 14), ['#8FD3F4', '#5FAFD8', 1]);
  const tear = drop.mesh();
  tear.castShadow = false;
  group.add(tear);

  /* The mast has been standing here for two hundred years, just in case. */
  const mast = [3.0, DECK, 5.0];
  still.add(
    turned(
      [
        [0, 0],
        [0.3, 0],
        [0.3, 0.12],
        [0.16, 0.2],
        [0.075, 0.2],
        [0.05, 6.4],
        [0, 6.4],
      ],
      18,
    ),
    (x, y) => (y < 0.24 ? TIMBER : CREAM),
    { p: mast },
  );
  still.add(ball(0.13, 0.13, 0.13, 16), GOLD, { p: [mast[0], DECK + 6.5, mast[2]] });
  still.add(limb([mast[0] - 0.09, DECK + 0.9, mast[2]], [mast[0] - 0.05, DECK + 6.2, mast[2]], 0.01, 0.01, 5), CREAM);
  const flying = new THREE.Group();
  flying.position.set(mast[0] + 0.05, DECK + 1.3, mast[2]);
  group.add(flying);

  /* One herring. It is everything that a country needs. */
  const fish = herring();
  const post = new THREE.Group();
  const cap = new Kit();
  cap
    .add(
      turned(
        [
          [0, 0.05],
          [0.066, 0.05],
          [0.075, 0.03],
          [0.062, 0],
          [0.058, -0.012],
        ].reverse(),
        24,
      ),
      NAVY,
    )
    .add(
      turned(
        [
          [0.0615, 0.0],
          [0.0635, 0.012],
        ],
        24,
      ),
      GOLD,
    );
  cap.add(plate('M-0.05,0 C-0.05,-0.05 0.05,-0.05 0.05,0 Z', 0.012, 0.004), NAVY, {
    p: [0, -0.004, 0.04],
    r: [104, 0, 0],
  });
  const hat = cap.mesh();
  hat.position.set(0, 0.006, 0.186);
  hat.rotation.x = Math.PI / 2;
  fish.group.add(hat);
  // It stands on its tail, so its head is up.
  fish.group.rotation.set(-Math.PI / 2, 0, 0);
  const upright = new THREE.Group();
  upright.add(fish.group);
  upright.position.y = 0.2;
  post.add(upright);
  post.scale.setScalar(2.7);
  post.position.set(-1.9, DECK, 4.9);
  group.add(post);

  group.add(still.mesh());

  const state = {
    t: 0,
    talkUntil: 0,
    fishUntil: 0,
    open: 0,
    lid: 0.26,
    blink: 3,
    gaze: [0, 0],
    mood: 'neutral',
    until: 0,
    ring: -9,
    hoist: null,
    jump: -9,
    shut: -1,
  };
  function drape(share) {
    // share: how much of the window the curtain covers.
    for (const { lid, rest } of lids) {
      const at = lid.geometry.attributes.position;
      for (let i = 0; i < at.count; i += 1) {
        const y = EYES.r - (EYES.r - rest[i * 3 + 1]) * share;
        const half = Math.sqrt(Math.max(0, EYES.r ** 2 - y * y));
        const own = Math.sqrt(Math.max(1e-6, EYES.r ** 2 - rest[i * 3 + 1] ** 2));
        at.setXY(i, own < 0.01 ? 0 : (rest[i * 3] / own) * half, y);
      }
      at.needsUpdate = true;
    }
    state.shut = share;
  }
  const world = (x, y, z) => () => group.localToWorld(V(x, y, z));
  return {
    group,
    flying,
    /** Round pieces of the island in its own coordinates: x, z, radius. The sea foams around them. */
    rounds: [
      [0, 0, 5.6],
      [0, 5.9, 4.9],
    ],
    /** The top of the head, for the bubble. */
    head: world(0, 6.1, 3),
    face: world(0, 3.2, 3.2),
    /** Where the player stands to hoist the pennant, and where the boat is made fast. */
    stand: world(2.25, DECK, 6.5),
    berth: world(6.7, 0, 7.9),
    mast: world(3.0, DECK + 5.6, 5.0),
    lantern: world(lx, DECK + ly, step[2] + 0.75),
    talk: (seconds) => (state.talkUntil = state.t + seconds),
    hush: () => (state.talkUntil = 0),
    feel(mood, seconds = 3) {
      state.mood = mood;
      state.until = state.t + seconds;
    },
    chime: () => (state.ring = state.t),
    jump: () => (state.jump = state.t),
    /** The herring, as somebody who speaks. */
    herring: {
      talk: (seconds) => (state.fishUntil = state.t + seconds),
      hush: () => (state.fishUntil = 0),
      feel: () => (state.jump = state.t),
    },
    /** Hoists a pennant. progress() tells how far it is up, from 0 to 1. */
    hoist(pennant) {
      flying.clear();
      pennant.rotation.set(0, 0, Math.PI / 2);
      pennant.scale.setScalar(1.15);
      pennant.position.y = -0.7;
      flying.add(pennant);
      state.hoist = state.t;
    },
    get up() {
      return state.hoist === null ? 0 : clamp((state.t - state.hoist) / 3, 0, 1);
    },
    reset() {
      flying.clear();
      state.hoist = null;
    },
    move(dt, look, wind = 1) {
      state.t += dt;
      const { t } = state;
      if (t > state.until) state.mood = 'neutral';
      const talking = t < state.talkUntil;
      const want = talking
        ? 0.12 + 0.5 * Math.abs(Math.sin(t * 7.3)) * (0.6 + 0.4 * Math.sin(t * 2.7))
        : state.mood === 'happy'
          ? 0.2
          : state.mood === 'amazed'
            ? 0.5
            : 0;
      state.open += (want - state.open) * ease(16, dt);
      hinge.rotation.y = -state.open;
      if (look) {
        const at = group.worldToLocal(V(look.x, look.y, look.z));
        const goal = [clamp((at.x / 9) * 0.24, -0.24, 0.24), clamp((at.y - 4.5) * 0.05, -0.2, 0.08)];
        state.gaze = state.gaze.map((v, i) => v + (goal[i] - v) * ease(4, dt));
      }
      for (const pupil of pupils) pupil.position.set(state.gaze[0], state.gaze[1] - 0.02, 0.05);
      if (t > state.blink + 0.3) state.blink = t + 2.4 + Math.random() * 3.5;
      const rest = { neutral: 0.3, happy: 0.42, amazed: 0.1, caring: 0.4, thinking: 0.45 }[state.mood];
      const shut =
        t > state.blink ? rest + (1 - rest) * Math.sin(clamp((t - state.blink) / 0.3, 0, 1) * Math.PI) : rest;
      state.lid += (shut - state.lid) * ease(t > state.blink ? 40 : 9, dt);
      if (Math.abs(state.lid - state.shut) > 0.004) drape(state.lid);
      bell.rotation.z = 0.5 * Math.exp(-2.2 * (t - state.ring)) * Math.sin((t - state.ring) * 15);
      // Every few seconds a drop falls from the nose. When it is moved, they follow each other.
      const every = state.mood === 'caring' ? 0.9 : 3.4;
      const k = (t % every) / every;
      const fall = Math.max(0, (k - 0.55) * every);
      tear.position.set(0, nose[1] - 0.3 - 4.6 * fall * fall, nose[2] + 0.44);
      tear.scale.setScalar(Math.min(1, k * 2.2));
      tear.visible = tear.position.y > DECK;
      const j = (t - state.jump) / 0.9;
      post.position.y = DECK + (j > 0 && j < 1 ? Math.sin(j * Math.PI) * 1.1 : 0);
      post.rotation.set(
        0,
        1.05 + 0.25 * Math.sin(t * 0.7) + (j > 0 && j < 1 ? j * Math.PI * 2 : 0),
        0.05 * Math.sin(t * 2.3),
      );
      fish.flap(t, j > 0 && j < 1 ? 1 : t < state.fishUntil ? 0.7 : 0.12);
      fish.group.rotation.set(-Math.PI / 2, 0, 0);
      flying.position.y = DECK + 1.3 + 4.75 * (1 - (1 - this.up) ** 2);
      flying.children[0]?.userData.flutter(t * 1.4, wind);
    },
  };
}
