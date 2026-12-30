/*
 * What one sees of a state visit; how it is played is in visit.js. What people bring for it stays where it is: a jetty
 * of eight planks, and a carpet of three blankets that blushes as soon as somebody looks at it. The guest is a whale
 * with a hat. The anthem comes on its own, across the ice, with a piano. Places in here are counted in the frame of the
 * iceberg that is being visited: x to the right of its door, z away from it.
 */
import * as THREE from 'three';
import { clamp, ease } from '../actors.js';
import { ball, grid, ink, Kit, limb, plate, ring, slab, sweep, turned, VEIL } from '../kit.js';
import { grand, gull } from '../voyage/piano.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const CREAM = ['#FFF8EC', '#E0D6C4'];
const LINEN = ['#F6E3CB', '#DCC1A2'];
const RED = ['#E2574C', '#B93A38'];
const GOLD = ['#FFD66B', '#E0A52A', 0.8];
const WOOD = [
  ['#DDA56A', '#C98A52'],
  ['#D3985C', '#BC7E48'],
  ['#E4B078', '#CD9159'],
];
const TIMBER = ['#A56B42', '#8A5633'];
const NAVY = ['#3A4390', '#2C3370'];
const DARK = ['#1E2452', '#171B40', 0.9];
const SKIN = ['#9C86EE', '#7560D0', 0.5];
const BELLY = ['#FFF3E4', '#E4D2C6'];
const STRAW = ['#F7D98A', '#DDB45C', 0.1];
const SNOW = ['#FFFFFF', '#D8E8FA', 0.2];
const board = (w, h, d, edge = 0.015) => slab(w, h, d, edge * 1.5, edge, 1, 1);

/** The line from the mat to the guest: carpet first, then the jetty. */
const LINE = 4.16;
const CARPET = { from: 0.7, piece: 1.1, half: 0.44 };
const JETTY = { from: 3.9, plank: 0.3, many: 8, half: 0.5 };
/** Where the guest lies in the end, and where it comes from. */
const GUEST = { x: 9.4, y: 0.3, z: LINE - 0.75, turn: Math.PI + 0.32, from: 17.5 };
const PIANO = { x: -4.3, z: 7.7, turn: -0.12, from: [2.6, 15.4] };
/** The guest book lies where guests come ashore. */
export const BOOK = [3.72, 5.85];
/** Somebody small stands beside the door, and its head is this high above the snow. */
const HERRING = { x: -1.9, high: 1.12, z: 4.9 };

/* ------------------------------------------------------------------ the guest */

/** How far a guest who has set out so many seconds ago has come: along the way, and up out of the water. From 0 to 1. */
function swum(seconds) {
  const k = clamp(seconds / 3.1, 0, 1);
  return { come: 1 - (1 - k) ** 2.4, up: smooth(0.12, 0.62, k) };
}
/** She says that she is coming long before one sees her. */
function calls(sound) {
  sound.tone(98, { to: 147, seconds: 1.2, level: 0.12 });
  sound.tone(147, { to: 110, at: 1.1, seconds: 1.2, level: 0.1 });
}

/** A whale that looks to +x, with a hat, a string of pearls and eyeglasses on a chain. */
function guest() {
  const root = new THREE.Group();
  const trunk = new THREE.Group();
  root.add(trunk);
  const body = new Kit();
  const spine = [
    [-2.5, 0.52, 0],
    [-1.7, 0.1, 0],
    [-0.6, 0, 0],
    [0.6, 0.06, 0],
    [1.5, 0.04, 0],
    [2.0, 0, 0],
  ];
  body.add(sweep(spine, [0.1, 0.34, 0.88, 1.1, 0.98, 0.58], { rows: 44, seg: 44 }), (x, y) =>
    y < -0.24 ? BELLY : SKIN,
  );
  // The mouth is a line that both ends of are quite sure of themselves.
  for (const s of [-1, 1]) {
    body.add(ball(0.52, 0.09, 0.28, 18), SKIN, { p: [-2.75, 0.68, s * 0.36], r: [s * 14, s * 34, 12] });
    body.add(
      sweep(
        [
          [2.24, -0.13, s * 0.36],
          [1.95, -0.21, s * 0.7],
          [1.6, -0.18, s * 0.92],
          [1.42, -0.08, s * 0.99],
        ],
        0.024,
        { rows: 16, seg: 7 },
      ),
      NAVY,
    );
    body.add(ball(0.17, 0.1, 0.05, 14), ['#F9A9C0', '#E085A4'], { p: [1.24, -0.12, s * 1.03], r: [0, s * 10, 0] });
  }
  // Pearls, as many as fit around somebody of this size.
  for (let n = 0; n < 26; n += 1) {
    const a = (n / 26) * Math.PI * 2;
    body.add(ball(0.075, 0.075, 0.075, 12), ['#FFFDF8', '#DCD3EE', 1], {
      p: [0.52 + 0.16 * Math.sin(a), 0.06 + 1.1 * Math.sin(a), 1.1 * Math.cos(a)],
    });
  }
  trunk.add(body.mesh());

  const mouth = new Kit();
  mouth.add(ball(0.13, 0.17, 0.3, 18), ['#7E2342', '#5C1831'], { p: [2.42, -0.12, 0] });
  const lips = mouth.mesh([2.42, -0.12, 0]);
  lips.position.set(2.42, -0.12, 0);
  trunk.add(lips);
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    const kit = new Kit();
    kit
      .add(ball(0.18, 0.2, 0.07, 20), ['#FFFFFF', '#E3E6F8'])
      .add(ball(0.095, 0.115, 0.05, 16), DARK, { p: [0.05, -0.01, s * 0.045] })
      .add(ball(0.03, 0.034, 0.02, 10), ['#FFFFFF', '#FFFFFF', 0, 0.9], { p: [0.085, 0.045, s * 0.088] });
    eye.add(kit.mesh());
    eye.position.set(1.42, 0.26, s * 0.92);
    eye.rotation.y = s * 0.2;
    trunk.add(eye);
    // A lid that hangs a little, because this guest has seen a lot of countries.
    const lid = new Kit();
    lid.add(ball(0.215, 0.125, 0.095, 18), SKIN, { p: [0, 0.14, 0] });
    for (const [x, l] of [
      [0.1, 0.13],
      [0.17, 0.11],
      [0.22, 0.08],
    ])
      lid.add(limb([x * 0.8, 0.06, s * 0.09], [x + l * 0.7, 0.05 + l * 0.35, s * 0.14], 0.014, 0.006, 6), DARK);
    const shade = lid.mesh();
    shade.position.copy(eye.position);
    shade.rotation.y = eye.rotation.y;
    trunk.add(shade);
    const glass = new Kit();
    glass.add(ring(0.25, 0.022, 30, 8), GOLD).add(
      sweep(
        [
          [-0.24, -0.06, 0],
          [-0.44, -0.3, s * 0.06],
          [-0.66, -0.36, s * 0.1],
          [-0.86, -0.24, s * 0.12],
        ],
        0.013,
        { rows: 16, seg: 6 },
      ),
      GOLD,
    );
    const rim = glass.mesh();
    rim.position.set(1.43, 0.24, s * 1.0);
    rim.rotation.y = s * 0.2;
    trunk.add(rim);
    return { eye, shade };
  });
  const fins = [-1, 1].map((s) => {
    const kit = new Kit();
    kit.add(
      sweep(
        [
          [0, 0, 0],
          [-0.12, -0.12, s * 0.34],
          [-0.36, -0.16, s * 0.72],
          [-0.62, -0.12, s * 0.94],
        ],
        [0.2, 0.24, 0.17, 0.05],
        { rows: 20, seg: 16, flat: 0.4 },
      ),
      SKIN,
    );
    const fin = new THREE.Group();
    fin.add(kit.mesh());
    fin.position.set(0.72, -0.18, s * 1.0);
    trunk.add(fin);
    return fin;
  });

  const jet = new Kit();
  const WATER = ['#E9F8FF', '#BFE6F5', 0, 0.5];
  for (const [dx, dz] of [
    [-0.6, 0],
    [0.6, 0],
    [0, -0.6],
    [0, 0.6],
  ])
    jet.add(
      sweep(
        [
          [0, 0, 0],
          [dx * 0.12, 0.8, dz * 0.12],
          [dx * 0.5, 1.14, dz * 0.5],
          [dx, 0.78, dz],
        ],
        [0.075, 0.1, 0.085, 0.045],
        { rows: 16, seg: 10 },
      ),
      WATER,
    );
  const spout = jet.mesh();
  spout.castShadow = false;
  spout.position.set(0.62, 1.08, 0);
  trunk.add(spout);

  const hat = new THREE.Group();
  const straw = new Kit();
  straw.add(
    turned(
      [
        [0.001, -0.02],
        [0.5, -0.03],
        [0.68, -0.02],
        [0.7, 0.01],
        [0.68, 0.035],
        [0.4, 0.05],
        [0.36, 0.1],
        [0.34, 0.3],
        [0.26, 0.38],
        [0.001, 0.4],
      ].reverse(),
      40,
    ),
    STRAW,
  );
  straw.add(
    turned(
      [
        [0.372, 0.06],
        [0.372, 0.16],
        [0.35, 0.165],
        [0.35, 0.055],
      ].reverse(),
      36,
    ),
    RED,
  );
  for (let n = 0; n < 5; n += 1)
    straw.add(ball(0.085, 0.045, 0.075, 12), CREAM, {
      p: [0.33 + 0.02, 0.17 + 0.1 * Math.sin(n * 1.257), 0.12 + 0.1 * Math.cos(n * 1.257)],
      r: [0, 0, 80],
    });
  straw.add(ball(0.05, 0.05, 0.05, 12), GOLD, { p: [0.385, 0.17, 0.12] });
  straw.add(
    sweep(
      [
        [0.1, 0.12, -0.34],
        [-0.05, 0.42, -0.42],
        [-0.34, 0.66, -0.4],
        [-0.62, 0.62, -0.34],
      ],
      [0.02, 0.07, 0.09, 0.02],
      { rows: 20, seg: 10, flat: 0.28 },
    ),
    ['#F9A9C0', '#E085A4'],
  );
  hat.add(straw.mesh());
  trunk.add(hat);
  root.scale.setScalar(1.2);
  root.traverse((o) => {
    if (o.isMesh) o.material = VEIL;
  });

  const state = {
    t: 0,
    talkUntil: 0,
    mood: 'neutral',
    until: 0,
    blink: 2,
    open: 0,
    lid: 0.35,
    wave: 0,
    jet: 0,
    waveUntil: 0,
    asleep: false,
  };
  return {
    root,
    state,
    /** What a law makes everybody wear has its place on her as well, see worn.js. */
    made: { group: root, joints: new Map(Object.entries({ hat: { group: hat }, trunk: { group: trunk } })) },
    wears: {
      head: { joint: 'hat', at: [0, 0.34, 0], turn: [0, 90, 0], size: 0.74 },
      lip: { joint: 'trunk', at: [2.5, 0.03, 0], turn: [0, 90, 0], size: 1.3 },
    },
    talk: (seconds) => (state.talkUntil = state.t + seconds),
    hush: () => (state.talkUntil = 0),
    feel(mood, seconds = 3) {
      Object.assign(state, { mood, until: state.t + seconds });
    },
    wave: (seconds = 2) => (state.waveUntil = state.t + seconds),
    /** Shuts her eyes until somebody needs her. */
    doze: (on) => (state.asleep = on),
    /** share: how far it has come up out of the water, 0 to 1. */
    move(dt, share) {
      state.t += dt;
      const { t } = state;
      if (t > state.until) state.mood = 'neutral';
      const { mood } = state;
      const talking = t < state.talkUntil;
      state.open +=
        ((talking
          ? 0.25 + 0.75 * Math.abs(Math.sin(t * 8.1)) * (0.6 + 0.4 * Math.sin(t * 3.1))
          : mood === 'amazed'
            ? 0.75
            : 0.02) -
          state.open) *
        ease(16, dt);
      lips.scale.set(0.5 + 0.5 * state.open, 0.05 + 0.95 * state.open, 0.55 + 0.45 * state.open);
      if (t > state.blink + 0.26) state.blink = t + 2.6 + Math.random() * 3;
      const awake = { neutral: 0.4, happy: 0.55, amazed: 0, caring: 0.62, thinking: 0.5 }[mood] ?? 0.4;
      const rest = state.asleep ? 1 : awake;
      const shut =
        t > state.blink ? rest + (1 - rest) * Math.sin(clamp((t - state.blink) / 0.26, 0, 1) * Math.PI) : rest;
      state.lid += (shut - state.lid) * ease(30, dt);
      for (const { eye, shade } of eyes) {
        eye.scale.y = 1 - 0.55 * state.lid;
        shade.position.y = eye.position.y + 0.075 - 0.13 * state.lid;
      }
      const waving = t < state.waveUntil || mood === 'happy';
      state.wave += ((waving ? 1 : 0) - state.wave) * ease(5, dt);
      for (const [n, fin] of fins.entries()) {
        const s = n ? 1 : -1;
        fin.rotation.x = s * -state.wave * (0.95 + 0.4 * Math.sin(t * 8 + n));
        fin.rotation.y = s * 0.1 * Math.sin(t * 1.6);
      }
      // Whoever is delighted blows, and then the hat rides on top of the water.
      state.jet += ((mood === 'amazed' && share > 0.96 ? 1 : 0) - state.jet) * ease(mood === 'amazed' ? 7 : 4, dt);
      spout.visible = state.jet > 0.03;
      spout.scale.set(
        0.6 + 0.4 * state.jet,
        Math.max(0.01, state.jet * (1 + 0.07 * Math.sin(t * 23))),
        0.6 + 0.4 * state.jet,
      );
      const up = state.jet * (1.05 + 0.06 * Math.sin(t * 13));
      hat.position.set(0.62 + 0.03 * state.jet * Math.sin(t * 9), 1.1 + up, 0.02);
      hat.rotation.set(
        0.1 + 0.16 * state.jet * Math.sin(t * 7),
        t * 1.8 * 0 + 0.25,
        -0.12 + 0.14 * state.jet * Math.sin(t * 8 + 1),
      );
      trunk.rotation.z = 0.03 * Math.sin(t * 1.3) + (talking ? 0.018 * Math.sin(t * 8.1) : 0) + 0.26 * (1 - share);
      trunk.position.y = 0.05 * Math.sin(t * 1.5);
    },
  };
}

/** So far away she is, in metres, when she sets out for the place where she wants to stay. */
const FAR = 9;
/** Her chin lies on the edge of the land, and the rest of her in the water. */
const TILT = 0.15;
/** Whoever comes closer than this is waved at, and once more only after they have been farther away than that. */
const [NEAR, GONE] = [9, 14];
/**
 * She has come to stay, at { x, y, z, turn }: that is how high the water carries her, and which way she looks. What
 * comes back is what residents.js wants of somebody who lives somewhere.
 */
export function swimmer({ sound, noise, splash, shore, wait }, { x, y, z, turn }) {
  const lady = guest();
  const root = new THREE.Group().add(lady.root);
  root.position.set(x, y, z);
  root.rotation.y = turn;
  // As a guest she looks along x, and whoever stands somewhere in a pack looks along z.
  lady.root.rotation.set(0, -Math.PI / 2, TILT, 'YXZ');
  const world = (u, v, w) => root.localToWorld(V(u, v, w));
  /** Seconds since she has set out, and until she is pleased about something again. */
  const now = { out: 99, joy: 12, near: false, hums: 0 };
  return {
    root,
    made: lady.made,
    wears: lady.wears,
    actor: { ...lady, jump: () => lady.wave(1.8) },
    head: () => world(0, 1.75, 1.9),
    face: () => world(0, 0.3, 2.2),
    /** She comes in from the sea. */
    async arrive() {
      now.out = 0;
      root.updateMatrixWorld(true);
      const [from, to] = [world(0, 0, -FAR), world(0, 0, -1)];
      splash.at(from.x, from.z, 2.4);
      calls(sound);
      await wait(1.5);
      splash.at(to.x, to.z, 1.8);
      await wait(1.2);
      noise.put();
      lady.feel('amazed', 1.8);
      lady.wave(2.4);
      now.near = true;
      await wait(1.2);
    },
    /** far: so many metres away whoever could look at her is. */
    move(dt, far) {
      now.out += dt;
      const { come, up } = swum(now.out);
      lady.root.position.set(0, -3.1 * (1 - up), -FAR * (1 - come));
      const { state } = lady;
      const talks = state.t < state.talkUntil;
      const sleeps = shore.dusk > 0.7 && far > 6 && !talks && now.out > 20;
      lady.doze(sleeps);
      if (sleeps) {
        // Asleep she hums, and one hears it from the plots.
        now.hums -= dt;
        if (now.hums < 0 && far < 20) {
          sound.tone(73, { to: 98, seconds: 2.2, level: 0.05 * (1 - far / 20) });
          sound.tone(98, { to: 73, at: 2.4, seconds: 2.4, level: 0.04 * (1 - far / 20) });
        }
        if (now.hums < 0) now.hums = 7;
      } else if (now.near ? far > GONE : far < NEAR) {
        now.near = !now.near;
        if (now.near) lady.feel('happy', 2.6);
      } else if (!talks) {
        now.joy -= dt;
        if (now.joy < 0) {
          now.joy = 14 + Math.random() * 12;
          // From far away one sees the water, and from nearby that she waves.
          if (far > NEAR) lady.feel('amazed', 1.6);
          else lady.wave(1.8);
        }
      }
      lady.move(dt, up);
    },
  };
}

/* ------------------------------------------------------------------ the carpet */

/** One of three blankets, as a net whose colours can change. side: -1, 0 or 1, which of them. */
function piece(n) {
  const { piece: long, half } = CARPET;
  const surface = (y) =>
    grid(
      (u, v) => {
        const x = (v - 0.5) * long;
        const z = (u - 0.5) * 2 * half;
        return V(x, y + 0.012 * Math.sin((x + n * long) * 5.2 + 0.6) + 0.006 * Math.sin(z * 9), z);
      },
      20,
      26,
      { exact: true },
    );
  const under = grid((u, v) => V((u - 0.5) * long, 0.012, (v - 0.5) * 2 * half), 26, 20, { exact: true });
  const plain = new Kit();
  const cloth = (x, z, red) => {
    const edge = Math.abs(z) > half - 0.07;
    const band = Math.abs(((x + n * long + 99) % 0.275) - 0.1375) < 0.035;
    if (red) return edge ? GOLD : band ? ['#EE7A6C', '#C94B46'] : RED;
    return edge ? ['#C9D6EE', '#A5B6D8'] : band ? ['#E9D0B2', '#CDAE8B'] : LINEN;
  };
  // Two nets and a hem, so that it can hang over somebody.
  const hem = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
    .map(([a, b], i, all) => [[a, b], all[(i + 1) % 4]])
    .map(([[a, b], [c, d]]) =>
      grid(
        (u, v) => {
          const [x, z] = [(a + (c - a) * v) * (long / 2), (b + (d - b) * v) * half];
          return V(x, 0.012 + 0.04 * u, z);
        },
        1,
        20,
        { exact: true },
      ),
    );
  plain.add(surface(0.052), (x, y, z) => cloth(x, z, false)).add(under, (x, y, z) => cloth(x, z, false));
  for (const edge of hem) plain.add(edge, (x, y, z) => cloth(x, z, false));
  const mesh = plain.mesh([0, 0, 0], VEIL);
  const at = mesh.geometry.attributes;
  const corner = 1.5 * long;
  const [pale, dim] = [at.tone.array.slice(), at.shade.array.slice()];
  const goal = {
    tone: new Float32Array(pale.length),
    shade: new Float32Array(pale.length),
    far: new Float32Array(at.position.count),
  };
  for (let i = 0; i < at.position.count; i += 1) {
    const [x, z] = [at.position.getX(i), at.position.getZ(i)];
    const [light, shade] = cloth(x, z, true);
    goal.tone.set([ink(light).r, ink(light).g, ink(light).b], i * 3);
    goal.shade.set([ink(shade).r, ink(shade).g, ink(shade).b], i * 3);
    // It begins at the corners of the whole carpet and meets in the middle.
    const [dx, dz] = [corner - Math.abs(x + n * long), half - Math.abs(z)];
    goal.far[i] = Math.min(1, Math.hypot(dx, dz * 1.2) / 1.75);
  }
  const flat = at.position.array.slice();
  let hangs = 0;
  return {
    mesh,
    /** much: 0 lies flat, 1 hangs over somebody thin, down on all sides. */
    hang(much) {
      if (Math.abs(much - hangs) < 0.004) return;
      hangs = much;
      for (let i = 0; i < goal.far.length; i += 1) {
        const [x, y, z] = [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]];
        const r = Math.hypot(x, z);
        // Near the middle it lies on, further out it falls, in folds.
        const fall = Math.max(0, r - 0.13);
        const fold = 1 + 0.16 * Math.sin(Math.atan2(z, x) * 5) * Math.min(1, fall * 3);
        const out = r < 1e-4 ? 1 : ((Math.min(r, 0.13) + fall * 0.34) * fold) / r;
        at.position.array[i * 3] = x + (x * out - x) * much;
        at.position.array[i * 3 + 1] = y - fall * 0.94 * much;
        at.position.array[i * 3 + 2] = z + (z * out - z) * much;
      }
      at.position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    },
    /** much: 0 plain, 1 red all over. */
    blush(much) {
      for (let i = 0; i < goal.far.length; i += 1) {
        const k = smooth(goal.far[i] - 0.16, goal.far[i] + 0.16, much * 1.34 - 0.17);
        for (let c = i * 3; c < i * 3 + 3; c += 1) {
          at.tone.array[c] = pale[c] + (goal.tone[c] - pale[c]) * k;
          at.shade.array[c] = dim[c] + (goal.shade[c] - dim[c]) * k;
        }
      }
      at.tone.needsUpdate = true;
      at.shade.needsUpdate = true;
    },
  };
}

/* ------------------------------------------------------------------ all of it */

/**
 * parent: the scene. host: the iceberg, as somebody who speaks. herring: the one beside its door. floor: how high the
 * snow lies. What stays is put there with stay(), what happens is played by the other functions.
 */
export function visit(parent, { game, host, herring, floor }) {
  const { sound, noise, splash } = game;
  const root = new THREE.Group();
  host.group.getWorldPosition(root.position);
  root.rotation.y = host.group.rotation.y;
  parent.add(root);
  /** On top of the herring, as something in here. */
  const crown = V(HERRING.x, floor + HERRING.high, HERRING.z);
  root.updateMatrixWorld(true);
  const world = (x, y, z) => root.localToWorld(V(x, y, z));

  const frame = new Kit();
  const long = JETTY.plank * JETTY.many;
  for (const s of [-1, 1]) {
    frame.add(
      limb(
        [JETTY.from - 0.1, floor - 0.03, LINE + s * 0.34],
        [JETTY.from + long, floor - 0.03, LINE + s * 0.34],
        0.05,
        0.05,
        8,
      ),
      TIMBER,
    );
    for (const x of [JETTY.from + 1.2, JETTY.from + long - 0.12])
      frame
        .add(limb([x, -0.9, LINE + s * 0.42], [x, floor + 0.34, LINE + s * 0.42], 0.06, 0.055, 10), TIMBER)
        .add(ball(0.09, 0.05, 0.09, 12), SNOW, { p: [x, floor + 0.36, LINE + s * 0.42] });
  }
  const beams = frame.mesh([0, 0, 0], VEIL);
  const planks = Array.from({ length: JETTY.many }, (_, n) => {
    const kit = new Kit();
    kit.add(board(JETTY.plank - 0.03, 0.06, JETTY.half * 2 - (n % 3) * 0.05), WOOD[n % 3]);
    const mesh = kit.mesh([0, 0, 0], VEIL);
    mesh.position.set(JETTY.from + (n + 0.5) * JETTY.plank, floor + 0.04, LINE + 0.02 * (n % 2));
    mesh.rotation.y = 0.02 * Math.sin(n * 7);
    return mesh;
  });
  const pieces = [-1, 0, 1].map((n) => {
    const one = piece(n);
    one.home = V(CARPET.from + (n + 1.5) * CARPET.piece, floor + 0.012, LINE);
    one.mesh.position.copy(one.home);
    return one;
  });
  const ground = new THREE.Group();
  ground.add(beams, ...planks, ...pieces.map(({ mesh }) => mesh));
  root.add(ground);

  const lectern = new Kit();
  lectern.add(
    turned(
      [
        [0.001, 0],
        [0.2, 0],
        [0.2, 0.05],
        [0.07, 0.1],
        [0.05, 0.16],
        [0.045, 0.74],
        [0.001, 0.74],
      ].reverse(),
      18,
    ),
    TIMBER,
  );
  lectern.add(ball(0.26, 0.09, 0.24, 14), SNOW);
  lectern.add(board(0.6, 0.05, 0.44), WOOD[0], { p: [0, 0.8, 0], r: [26, 0, 0] });
  lectern.add(board(0.6, 0.06, 0.05), WOOD[1], { p: [0, 0.74, 0.21], r: [26, 0, 0] });
  lectern.add(slab(0.54, 0.03, 0.37, 0.02, 0.008, 2), RED, { p: [0, 0.843, 0.014], r: [26, 0, 0] });
  for (const s of [-1, 1])
    lectern.add(slab(0.25, 0.035, 0.33, 0.015, 0.012, 2), CREAM, { p: [s * 0.126, 0.868, 0.024], r: [26, 0, s * 3] });
  for (let n = 0; n < 3; n += 1)
    lectern.add(board(0.17 - n * 0.03, 0.006, 0.012, 0.001), NAVY, {
      p: [-0.13 - n * 0.012, 0.915 - n * 0.03, -0.03 + n * 0.062],
      r: [26, 0, -3],
    });
  lectern.add(plate('M-0.015,0 L0.015,0 L0.015,0.2 L0,0.18 L-0.015,0.2 Z', 0.006, 0.001), RED, {
    p: [0.02, 0.8, 0.22],
    r: [10, 0, 0],
  });
  const book = lectern.mesh([0, 0, 0], VEIL);
  book.position.set(BOOK[0], floor, BOOK[1]);
  book.rotation.y = 0.3;
  root.add(book);

  const bag = new Kit();
  bag
    .add(slab(0.44, 0.32, 0.2, 0.08, 0.05, 4), ['#27A89B', '#1B8378', 0.4], { p: [0, 0.16, 0] })
    .add(ball(0.035, 0.035, 0.035, 10), GOLD, { p: [0, 0.27, 0.11] });
  bag.add(slab(0.45, 0.04, 0.21, 0.015, 0.012, 2), GOLD, { p: [0, 0.28, 0] }).add(
    sweep(
      [
        [-0.13, 0.31, 0],
        [-0.1, 0.5, 0],
        [0.1, 0.5, 0],
        [0.13, 0.31, 0],
      ],
      0.018,
      { rows: 18, seg: 7 },
    ),
    ['#1B8378', '#13665E'],
  );
  const purse = bag.mesh([0, 0, 0], VEIL);
  purse.position.set(JETTY.from + long - 0.42, floor + 0.07, LINE + 0.12);
  purse.rotation.y = 0.35;
  const lady = guest();
  lady.root.rotation.y = GUEST.turn;
  root.add(purse, lady.root);
  const piano = grand();
  const bird = gull();
  piano.raft.add(bird.root);
  bird.root.position.set(0, piano.keys, 0.46);
  root.add(piano.group);

  /** When each thing began to happen, on the clock of the game. null: it is there already. */
  const run = {
    clock: 0,
    laid: false,
    blush: 0,
    blushTo: 0,
    guest: null,
    piano: null,
    slide: 1,
    fly: [null, null, null],
    drop: planks.map(() => null),
    book: 1,
  };
  ground.visible = false;
  book.visible = false;
  lady.root.visible = false;
  purse.visible = false;
  piano.group.visible = false;

  /* ---------------------------------------------------------------- sounds of an anthem */

  const key = (hz, at = 0, level = 0.09) => {
    sound.tone(hz, { at, seconds: 1.4, level, type: 'triangle' });
    sound.tone(hz * 2, { at, seconds: 0.7, level: level * 0.3 });
    sound.tone(hz * 3, { at, seconds: 0.35, level: level * 0.12 });
  };
  async function strike(hz, where, seconds, level) {
    bird.hopTo(where);
    await game.wait(0.16);
    for (const one of [hz].flat()) key(one, 0, level);
    piano.sing(run.clock, where);
    await game.wait(Math.max(0.02, seconds - 0.16));
  }

  const self = {
    lady,
    piano,
    bird,
    book,
    root,
    get here() {
      return lady.root.visible;
    },
    head: {
      aunt: () => world(GUEST.x - 2.1, 2.5, LINE),
      gull: () => bird.root.getWorldPosition(V(0, 0, 0)).add(V(0, bird.height, 0)),
    },
    at: {
      aunt: world(GUEST.x - 2.4, 1, LINE),
      herring: world(...crown),
      gull: world(PIANO.x, 1.2, PIANO.z),
    },
    /** Puts there what belongs there: laid, after the carpet has been brought. here: the visit is on this day. */
    stay({ laid, here, written }) {
      run.laid = laid;
      ground.visible = laid;
      book.visible = written;
      if (!run.playing) for (const mesh of [lady.root, purse, piano.group]) mesh.visible = here;
      if (here && !run.playing) Object.assign(run, { guest: null, piano: null, slide: 1, blush: 1, blushTo: 1 });
      else if (laid && !run.playing) run.blush = run.blushTo = 0.34;
      for (const one of pieces) one.blush(run.blush);
    },
    playing(on) {
      run.playing = on;
    },
    /** Eight planks and three blankets. The last one lands on the herring first. */
    async lay() {
      run.blush = run.blushTo = 0;
      for (const one of pieces) {
        one.blush(0);
        one.mesh.visible = false;
      }
      for (const mesh of planks) mesh.visible = false;
      ground.visible = true;
      for (const [n, mesh] of planks.entries()) {
        run.drop[n] = run.clock;
        mesh.visible = true;
        sound.tone(200 + n * 26, { to: 120 + n * 14, at: 0.12, seconds: 0.09, level: 0.1, type: 'triangle' });
        await game.wait(0.13);
      }
      await game.wait(0.35);
      for (const [n, one] of pieces.entries()) {
        run.fly[n] = {
          from: run.clock,
          a: V(1.4, 1.6, 5.6),
          b: n < 2 ? one.home : crown.clone().add(V(0, 0.2, 0)),
          lies: n === 2,
        };
        one.mesh.visible = true;
        sound.tone(330 + n * 60, { to: 520 + n * 60, seconds: 0.2, level: 0.05, type: 'triangle' });
        await game.wait(0.42);
      }
      herring.jump();
      await game.wait(0.5);
    },
    /** Not on the herring, then. */
    async mend() {
      const [, , last] = pieces;
      if (!run.fly[2]?.lies) return;
      run.fly[2] = { from: run.clock, a: last.mesh.position.clone(), b: last.home, lies: false, hung: true };
      noise.put();
      herring.jump();
      await game.wait(0.6);
    },
    /** The carpet is shy. */
    blush(much) {
      run.blushTo = much;
      [0, 0.12, 0.24].forEach((at, n) =>
        sound.tone(330 + n * 70, { to: 380 + n * 80, at, seconds: 0.2, level: 0.035 }),
      );
    },
    /** The guest comes up beside the jetty, and the anthem comes across the ice. */
    async arrive() {
      run.guest = run.clock;
      lady.root.visible = true;
      const wide = world(GUEST.from - 1, 0, LINE);
      splash.at(wide.x, wide.z, 2.4);
      calls(sound);
      await game.wait(1.1);
      run.piano = run.clock;
      run.slide = 0;
      piano.group.visible = true;
      sound.tone(900, { to: 300, seconds: 1.9, level: 0.02 });
      await game.wait(1.6);
      const nose = world(GUEST.x - 2.8, 0, LINE);
      splash.at(nose.x, nose.z, 1.4);
      await game.wait(0.8);
      purse.visible = true;
      noise.put();
      lady.feel('amazed', 1.8);
      lady.wave(2.4);
      await game.wait(1.3);
    },
    /** Everybody gets up. notes: what was picked for the middle of the song. */
    async anthem(notes) {
      bird.feel('happy', 9);
      sound.bell(1318.5, 0, 0.07);
      sound.bell(1046.5, 0.35, 0.07);
      host.chime();
      await game.wait(0.75);
      for (const [hz, where, long] of [
        [523.3, 0, 0.34],
        [659.3, 0.2, 0.34],
        [784, 0.4, 0.34],
        [1046.5, 0.6, 0.6],
      ])
        await strike(hz, where, long);
      if (notes.includes('deep')) {
        await strike([98, 147], -1, 1);
        sound.tone(118, { to: 176, seconds: 0.9, level: 0.12 });
        sound.tone(176, { to: 131, at: 0.85, seconds: 1, level: 0.1 });
        lady.feel('caring', 3);
        await game.wait(1.1);
      } else if (notes.includes('high')) {
        for (const hz of [2093, 2349, 2093]) await strike(hz, 1, 0.3, 0.05);
        [2637, 3136, 2794, 3520].forEach((hz, n) => sound.bell(hz, n * 0.09, 0.02));
        lady.feel('amazed', 1.6);
        await game.wait(0.7);
      } else {
        await strike([261.6, 329.6, 392, 493.9, 587.3], 0, 0.9, 0.06);
        lady.feel('amazed', 2);
        await game.wait(0.4);
      }
      for (const [hz, where, long] of [
        [784, 0.4, 0.3],
        [698.5, 0.3, 0.3],
        [[523.3, 784, 1046.5], 0, 1],
      ])
        await strike(hz, where, long);
      herring.jump();
    },
    /** The book is opened on its first page. */
    open() {
      book.visible = true;
      run.book = 0;
      [0, 0.12, 0.26].forEach((at) => sound.tone(900, { to: 500, at, seconds: 0.09, level: 0.03 }));
    },
    move(t, dt) {
      run.clock = t;
      if (!ground.visible && !book.visible && !lady.root.visible) return;
      for (const [n, mesh] of planks.entries()) {
        const k = run.drop[n] === null ? 1 : clamp((t - run.drop[n]) / 0.24, 0, 1);
        mesh.position.y = floor + 0.04 + 1.3 * (1 - k) ** 2;
        mesh.rotation.z = 0.5 * (1 - k) * (n % 2 ? 1 : -1);
        if (k >= 1) run.drop[n] = null;
      }
      for (const [n, one] of pieces.entries()) {
        const way = run.fly[n];
        if (!way) {
          one.mesh.position.copy(one.home);
          one.mesh.rotation.set(0, 0, 0);
          one.hang(0);
          continue;
        }
        const k = clamp((t - way.from) / 0.5, 0, 1);
        const e = k * k * (3 - 2 * k);
        one.mesh.position.lerpVectors(way.a, way.b, e);
        one.mesh.position.y += Math.sin(k * Math.PI) * 0.8;
        // On top of a herring a blanket hangs askew.
        one.hang(way.lies ? smooth(0.55, 1, k) : way.hung ? 1 - smooth(0, 0.7, k) : 0);
        const tilt = way.lies ? e : 0;
        one.mesh.rotation.set(0.06 * tilt * Math.sin(t * 9), 0.5 * tilt + (1 - e) * 1.4, 0.12 * tilt);
        if (k >= 1 && !way.lies) run.fly[n] = null;
      }
      if (Math.abs(run.blush - run.blushTo) > 0.003) {
        run.blush += (run.blushTo - run.blush) * ease(1.5, dt);
        for (const one of pieces) one.blush(run.blush);
      }
      if (run.book < 1) {
        run.book = Math.min(1, run.book + dt * 2.2);
        const k = run.book - 1;
        book.scale.setScalar(Math.max(0.01, 1 + 2.6 * k ** 3 + 1.6 * k ** 2));
      }
      if (lady.root.visible) {
        const { come, up } = swum(run.guest === null ? 99 : t - run.guest);
        lady.root.position.set(GUEST.from + (GUEST.x - GUEST.from) * come, -3.1 + (3.1 + GUEST.y) * up, GUEST.z);
        lady.move(dt, up);
      }
      if (piano.group.visible) {
        if (run.piano !== null) run.slide = clamp((t - run.piano) / 2.3, 0, 1);
        const e = 1 - (1 - run.slide) ** 2.6;
        piano.group.position.set(
          PIANO.from[0] + (PIANO.x - PIANO.from[0]) * e,
          floor + 0.02,
          PIANO.from[1] + (PIANO.z - PIANO.from[1]) * e,
        );
        piano.group.rotation.y = PIANO.turn + (1 - e) * 5.4;
        piano.move(t);
        // On ice nothing rocks.
        piano.raft.position.y = 0;
        piano.raft.rotation.set(0, 0, 0);
        bird.move(dt, null);
      }
    },
  };
  return self;
}
