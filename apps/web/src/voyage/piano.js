/*
 * A grand piano adrift, and the gull that practises on it. The keyboard faces +z, y = 0 is the water.
 */
import * as THREE from 'three';
import { clamp, ease } from '../actors.js';
import { picture, sheet } from '../bay.js';
import { ball, bow, Kit, limb, plate, ring, slab, sweep, turned } from '../kit.js';

const LACQUER = ['#46365F', '#2F2446', 0.9];
const INNER = ['#5A4778', '#3E3059', 0.4];
const BRASS = ['#FFD66B', '#E0A52A', 0.8];
const BRONZE = ['#F0BE62', '#D0963C', 0.3];
const IVORY = ['#FFFDF6', '#DDD6E6', 0.3];
const EBONY = ['#2B2742', '#1D1930', 0.8];
const BERRY = ['#E0527B', '#C63E68', 0.3];
const WAX = ['#FFF8EC', '#E9DEC9'];
const WHITE = ['#FFFFFF', '#D3DAF0', 0.2];
const GREY = ['#9AA6CC', '#7480AD', 0.2];
const BLACK = ['#3A3F66', '#2A2E50', 0.4];
const BEAK = ['#FFC83A', '#E89F1C', 0.7];
const board = (w, h, d, edge = 0.012) => slab(w, h, d, edge * 1.5, edge, 1, 1);

/** The outline from above. The long side is where the low notes are. */
const OUTLINE =
  'M-0.84,0.3 L0.84,0.3 L0.84,-0.42 C0.84,-0.92 0.46,-0.98 0.32,-1.32 C0.18,-1.72 0.0,-2.02 -0.4,-2.02 C-0.7,-2.02 -0.84,-1.84 -0.84,-1.6 Z';
const FLAT = { r: [-90, 0, 0] };

/** A note that flies up: a head, a stem and a flag. */
function note(tone) {
  const kit = new Kit();
  kit
    .add(ball(0.085, 0.066, 0.05, 14), tone, { r: [0, 0, 22] })
    .add(limb([0.075, 0.02, 0], [0.075, 0.36, 0], 0.014, 0.014, 6), tone);
  kit.add(plate('M0,-0.36 C0.03,-0.26 0.14,-0.24 0.12,-0.1 C0.1,-0.2 0.03,-0.2 0,-0.22 Z', 0.03, 0.008), tone, {
    p: [0.075, 0, 0],
  });
  const mesh = kit.mesh();
  mesh.castShadow = false;
  mesh.visible = false;
  return mesh;
}

export function grand() {
  const group = new THREE.Group();
  const raft = new THREE.Group();
  group.add(raft);
  const kit = new Kit();
  const top = 0.86;
  kit.add(plate(OUTLINE, 0.34, 0.03, 18), LACQUER, { p: [0, top - 0.17, 0], ...FLAT });
  // The frame and the strings, to be seen under the open lid.
  kit.add(plate(OUTLINE, 0.03, 0.008, 18), BRONZE, { p: [0, top - 0.002, -0.07], r: [-90, 0, 0], s: [0.9, 0.9, 1] });
  for (let i = 0; i < 13; i += 1) {
    const x = -0.68 + i * 0.105;
    const far = x < -0.1 ? -1.72 : x < 0.32 ? -1.72 + (x + 0.1) * 1.5 : -0.72 + (0.7 - x) * 0.55;
    kit.add(limb([x, top + 0.02, 0.05], [x - 0.02, top + 0.02, far], 0.005, 0.005, 4), ['#FFF3C4', '#E8CF8C']);
  }
  // Keyboard: a shelf, two cheeks, the lid of the keys and what is played.
  kit.add(board(1.68, 0.1, 0.4, 0.02), LACQUER, { p: [0, 0.6, 0.45] });
  for (const s of [-1, 1]) kit.add(board(0.12, 0.2, 0.4, 0.03), LACQUER, { p: [s * 0.78, 0.7, 0.45] });
  kit.add(board(1.44, 0.2, 0.03, 0.01), LACQUER, { p: [0, 0.79, 0.28], r: [-14, 0, 0] });
  const many = 14;
  const wide = 1.42 / many;
  for (let i = 0; i < many; i += 1) {
    const x = -0.71 + (i + 0.5) * wide;
    kit.add(board(wide - 0.008, 0.045, 0.31, 0.008), IVORY, { p: [x, 0.675, 0.47] });
    if (![2, 6, 9, 13].includes(i))
      kit.add(board(wide * 0.52, 0.04, 0.18, 0.008), EBONY, { p: [x + wide / 2, 0.712, 0.41] });
  }
  // Music stand with a sheet on which there is exactly one note.
  kit.add(board(0.78, 0.46, 0.02, 0.008), LACQUER, { p: [0, top + 0.24, 0.16], r: [-16, 0, 0] });
  kit.add(board(0.8, 0.03, 0.09, 0.01), LACQUER, { p: [0, top + 0.02, 0.23] });
  // Three legs, of which one sees the upper end.
  for (const [x, z] of [
    [-0.66, 0.2],
    [0.66, 0.2],
    [-0.46, -1.66],
  ])
    kit
      .add(
        turned(
          [
            [0.05, -0.75],
            [0.055, 0.1],
            [0.075, 0.3],
            [0.11, 0.42],
            [0.11, 0.54],
          ],
          20,
        ),
        LACQUER,
        { p: [x, 0, z] },
      )
      .add(
        turned(
          [
            [0.078, 0.29],
            [0.09, 0.31],
            [0.09, 0.35],
            [0.082, 0.37],
          ],
          20,
        ),
        BRASS,
        { p: [x, 0, z] },
      );
  // A candlestick at the side of the low notes. It is lit after dusk.
  const [cx, cz] = [-0.66, 0.12];
  kit.add(
    turned(
      [
        [0, 0],
        [0.12, 0],
        [0.12, 0.02],
        [0.03, 0.05],
        [0.02, 0.24],
        [0.03, 0.27],
        [0, 0.27],
      ],
      20,
    ),
    BRASS,
    { p: [cx, top, cz] },
  );
  kit.add(
    sweep(
      [
        [cx - 0.16, top + 0.36, cz],
        [cx - 0.14, top + 0.24, cz],
        [cx, top + 0.2, cz],
        [cx + 0.14, top + 0.24, cz],
        [cx + 0.16, top + 0.36, cz],
      ],
      0.016,
      { rows: 30, seg: 8 },
    ),
    BRASS,
  );
  for (const [dx, y] of [
    [-0.16, 0.36],
    [0, 0.27],
    [0.16, 0.36],
  ]) {
    kit
      .add(
        turned(
          [
            [0, 0],
            [0.045, 0.01],
            [0.045, 0.025],
            [0, 0.025],
          ],
          14,
        ),
        BRASS,
        { p: [cx + dx, top + y, cz] },
      )
      .add(limb([cx + dx, top + y + 0.03, cz], [cx + dx, top + y + 0.17, cz], 0.02, 0.02, 10), WAX);
    kit.add(ball(0.022, 0.045, 0.022, 10), ['#FFE9A0', '#FFB23C', 0, -1], { p: [cx + dx, top + y + 0.23, cz] });
  }
  raft.add(kit.mesh());
  const hems = new Kit();
  for (const [x, z] of [
    [-0.66, 0.2],
    [0.66, 0.2],
    [-0.46, -1.66],
  ])
    hems.add(ring(0.15, 0.022, 26, 5), ['#FFFFFF', '#DCEBFA'], { p: [x, 0.03, z], r: [90, 0, 0] });
  const foam = hems.mesh();
  foam.castShadow = false;
  group.add(foam);
  const paper = sheet(
    0.44,
    0.34,
    picture(
      0.44,
      0.34,
      (ctx, w, h) => {
        ctx.fillStyle = '#FFFDF6';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#4A5080';
        for (let r = 0; r < 2; r += 1)
          for (let i = 0; i < 5; i += 1) ctx.fillRect(0.04, 0.06 + r * 0.14 + i * 0.02, w - 0.08, 0.004);
        ctx.beginPath();
        ctx.ellipse(0.13, 0.112, 0.02, 0.014, -0.4, 0, 7);
        ctx.fill();
        ctx.fillRect(0.146, 0.05, 0.006, 0.062);
      },
      { scale: 420 },
    ),
    { shade: '#D5D0E4', transparent: false },
  );
  paper.position.set(0, top + 0.245, 0.176);
  paper.rotation.x = (-16 * Math.PI) / 180;
  raft.add(paper);

  // The lid turns around the long side and stands on a stick.
  const lid = new THREE.Group();
  const leaf = new Kit();
  leaf.add(plate(OUTLINE, 0.045, 0.014, 18), (x, y) => (y > 0.012 ? LACQUER : INNER), FLAT);
  const cover = leaf.mesh();
  cover.position.x = 0.84;
  lid.add(cover);
  lid.position.set(-0.84, top + 0.04, 0);
  lid.rotation.z = 0.72;
  raft.add(lid);
  const stick = new Kit();
  stick.add(limb([0.7, top, -0.36], [0.32, top + 0.98, -0.36], 0.018, 0.018, 8), BRASS);
  raft.add(stick.mesh());

  const notes = [
    ['#E0527B', '#C63E68', 0, 0.3],
    ['#27BFB0', '#1FA79B', 0, 0.3],
    ['#FFD24A', '#F0B32C', 0, 0.3],
    ['#8C9BF2', '#6F7FE0', 0, 0.3],
    ['#F2943A', '#D67A22', 0, 0.3],
  ].map(note);
  const flying = notes.map((mesh, i) => ({ mesh, from: -9, dx: (i - 2) * 0.32, x: 0 }));
  raft.add(...notes);
  let next = 0;
  return {
    group,
    raft,
    keys: 0.71,
    /** Lets a note fly up from a place on the keyboard, -1 is the lowest, 1 the highest. */
    sing(t, at = 0) {
      const n = flying[next++ % flying.length];
      Object.assign(n, { from: t, x: at * 0.6 });
    },
    move(t) {
      foam.scale.setScalar(1 + 0.012 * Math.sin(t * 1.1));
      raft.position.y = 0.05 * Math.sin(t * 1.1);
      raft.rotation.set(0.018 * Math.sin(t * 1.3), 0, 0.022 * Math.sin(t * 0.9 + 1));
      for (const { mesh, from, dx, x } of flying) {
        const k = (t - from) / 2.1;
        mesh.visible = k >= 0 && k < 1;
        if (!mesh.visible) continue;
        mesh.position.set(x + dx * k + 0.1 * Math.sin(k * 9), 1.0 + 2.1 * k, 0.52 + 0.3 * k);
        mesh.scale.setScalar(2 * Math.min(1, k * 7) * Math.min(1, (1 - k) * 4));
        mesh.rotation.set(0, 0.5 * Math.sin(k * 7 + x), 0.2 * Math.sin(k * 8));
      }
    },
  };
}

/* ------------------------------------------------------------------ the gull */

/** A gull in a bow tie. It stands on its feet at y = 0, looks to +z and is 95 centimetres tall. */
export function gull() {
  const root = new THREE.Group();
  const hop = new THREE.Group();
  const trunk = new THREE.Group();
  const head = new THREE.Group();
  root.add(hop);
  hop.add(trunk);
  trunk.add(head);
  const legs = new Kit();
  for (const s of [-1, 1]) {
    legs.add(limb([s * 0.085, 0.02, 0.02], [s * 0.1, 0.24, -0.02], 0.02, 0.022, 9), BEAK);
    legs.add(plate('M0,0 L-0.075,-0.13 L-0.03,-0.115 L0,-0.14 L0.03,-0.115 L0.075,-0.13 Z', 0.025, 0.008), BEAK, {
      p: [s * 0.09, 0.015, -0.03],
      r: [90, 0, s * -10],
      s: [1, 1, 1],
    });
  }
  hop.add(legs.mesh());
  const body = new Kit();
  body.add(
    sweep(
      [
        [0, 0.3, -0.27],
        [0, 0.32, -0.16],
        [0, 0.38, -0.02],
        [0, 0.46, 0.06],
        [0, 0.6, 0.06],
      ],
      [0.07, 0.17, 0.225, 0.2, 0.12],
      { rows: 34, seg: 28 },
    ),
    WHITE,
  );
  body.add(plate('M-0.07,0 L-0.1,-0.24 L0,-0.27 L0.1,-0.24 L0.07,0 Z', 0.03, 0.01), BLACK, {
    p: [0, 0.3, -0.24],
    r: [-74, 0, 0],
  });
  bow(body, {
    wide: 40,
    high: 21,
    deep: 11,
    tail: 0,
    tones: [BERRY, ['#C63E68', '#A32F55'], ['#A32F55', '#7E2342']],
    place: { p: [0, 0.6, 0.165], r: [-8, 0, 0], s: [0.0034, 0.0034, 0.0034] },
  });
  trunk.add(body.mesh());
  const wings = [-1, 1].map((s) => {
    const kit = new Kit();
    kit.add(
      sweep(
        [
          [0, 0, 0.04],
          [s * 0.05, -0.08, -0.06],
          [s * 0.045, -0.16, -0.22],
          [s * 0.01, -0.2, -0.4],
        ],
        [0.05, 0.12, 0.1, 0.015],
        { rows: 26, seg: 16, flat: 0.42 },
      ),
      (x, y, z) => (z < -0.27 ? BLACK : GREY),
    );
    const wing = new THREE.Group();
    wing.add(kit.mesh());
    wing.position.set(s * 0.18, 0.53, 0.02);
    trunk.add(wing);
    return wing;
  });
  head.position.set(0, 0.62, 0.06);
  const skull = new Kit();
  skull.add(ball(0.158, 0.155, 0.16, 28), WHITE, { p: [0, 0.12, 0.02] });
  for (const s of [-1, 1]) {
    skull.add(ball(0.05, 0.056, 0.03, 18), ['#FFFFFF', '#E3E6F8'], {
      p: [s * 0.072, 0.155, 0.146],
      r: [-10, s * 24, 0],
    });
    skull.add(limb([s * 0.03, 0.232, 0.145], [s * 0.118, 0.225, 0.118], 0.011, 0.009, 8), BLACK);
    skull.add(ball(0.03, 0.02, 0.012, 12), ['#F9B3C7', '#E58FAB'], { p: [s * 0.112, 0.085, 0.118], r: [0, s * 42, 0] });
  }
  // Two hairs that will not lie down.
  for (const s of [-1, 1])
    skull.add(
      sweep(
        [
          [s * 0.012, 0.26, 0],
          [s * 0.03, 0.32, -0.02],
          [s * 0.07, 0.35, -0.05],
        ],
        [0.012, 0.01, 0.004],
        { rows: 10, seg: 7 },
      ),
      WHITE,
    );
  skull.add(
    sweep(
      [
        [0, 0.1, 0.15],
        [0, 0.103, 0.24],
        [0, 0.092, 0.31],
        [0, 0.066, 0.335],
      ],
      [0.047, 0.04, 0.028, 0.008],
      { rows: 20, seg: 14 },
    ),
    BEAK,
  );
  head.add(skull.mesh());
  const pupils = [-1, 1].map((s) => {
    const kit = new Kit();
    kit
      .add(ball(0.025, 0.029, 0.012, 14), ['#1E2452', '#171B40', 0.9])
      .add(ball(0.008, 0.008, 0.006, 8), ['#FFFFFF', '#FFFFFF', 0, 0.9], { p: [0.008, 0.012, 0.01] });
    const mesh = kit.mesh();
    mesh.position.set(s * 0.078, 0.153, 0.175);
    mesh.rotation.y = s * 0.36;
    head.add(mesh);
    return mesh;
  });
  const jaw = new THREE.Group();
  const chin = new Kit();
  chin
    .add(
      sweep(
        [
          [0, 0, 0],
          [0, -0.004, 0.08],
          [0, 0, 0.14],
        ],
        [0.036, 0.028, 0.008],
        { rows: 14, seg: 12 },
      ),
      BEAK,
    )
    .add(ball(0.015, 0.012, 0.012, 10), ['#E2574C', '#C03A38'], { p: [0, -0.02, 0.1] });
  jaw.add(chin.mesh());
  jaw.position.set(0, 0.068, 0.15);
  head.add(jaw);
  const lids = [-1, 1].map((s) => {
    const kit = new Kit();
    kit.add(ball(0.054, 0.06, 0.036, 16), WHITE);
    const mesh = kit.mesh();
    mesh.position.set(s * 0.072, 0.155, 0.147);
    mesh.rotation.set(-0.17, s * 0.42, 0);
    mesh.visible = false;
    mesh.castShadow = false;
    head.add(mesh);
    return mesh;
  });

  const state = {
    t: 0,
    talkUntil: 0,
    mood: 'neutral',
    until: 0,
    hopFrom: -9,
    flapUntil: 0,
    blink: 2,
    x: 0,
    to: 0,
    gaze: 0,
  };
  return {
    root,
    height: 1.05,
    /** What a talk asks of anybody who speaks. */
    talk: (seconds) => (state.talkUntil = state.t + seconds),
    hush: () => (state.talkUntil = 0),
    feel(mood, seconds = 3) {
      state.mood = mood;
      state.until = state.t + seconds;
      if (mood === 'amazed') state.flapUntil = state.t + 1.3;
    },
    /** Hops along the keyboard: -1 is the low end, 1 the high one. */
    hopTo(x) {
      state.to = x * 0.6;
      state.hopFrom = state.t;
    },
    move(dt, look) {
      state.t += dt;
      const { t } = state;
      if (t > state.until) state.mood = 'neutral';
      const talking = t < state.talkUntil;
      const k = (t - state.hopFrom) / 0.34;
      state.x += (state.to - state.x) * ease(9, dt);
      root.position.x = state.x;
      hop.position.y = k < 1 ? Math.sin(k * Math.PI) * 0.17 : 0;
      const squash = k >= 1 && k < 1.6 ? 1 - 0.12 * Math.sin(((k - 1) / 0.6) * Math.PI) : 1;
      hop.scale.set(1 / squash ** 0.5, squash, 1 / squash ** 0.5);
      const flap = clamp((state.flapUntil - t) * 3, 0, 1);
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1;
        wing.rotation.set(
          0.1 * Math.sin(t * 2) * (1 - flap),
          0,
          s * (0.08 + 0.05 * Math.sin(t * 1.9) + flap * (1.35 + 0.45 * Math.sin(t * 19))),
        );
      });
      if (look) {
        const at = root.getWorldPosition(new THREE.Vector3());
        const turn = root.getWorldDirection(new THREE.Vector3());
        const want = Math.atan2(look.x - at.x, look.z - at.z) - Math.atan2(turn.x, turn.z);
        state.gaze += (clamp(Math.atan2(Math.sin(want), Math.cos(want)), -1.2, 1.2) - state.gaze) * ease(6, dt);
      }
      head.rotation.set(
        (talking ? 0.05 * Math.sin(t * 9) : 0.03 * Math.sin(t * 1.4)) - (state.mood === 'amazed' ? 0.12 : 0),
        state.gaze * 0.8,
        state.mood === 'thinking' ? 0.16 : 0.05 * Math.sin(t * 0.8),
      );
      trunk.rotation.set(0.03 * Math.sin(t * 1.7), 0, 0.02 * Math.sin(t * 1.1));
      jaw.rotation.x = talking
        ? 0.16 + 0.34 * Math.abs(Math.sin(t * 13))
        : state.mood === 'amazed'
          ? 0.4
          : state.mood === 'happy'
            ? 0.16
            : 0.02;
      const wide = state.mood === 'amazed' ? 1.25 : 1;
      pupils.forEach(
        (p, i) => p.scale.setScalar(1 / wide) && p.position.setX((i ? 1 : -1) * 0.078 + state.gaze * 0.012),
      );
      if (t > state.blink + 0.14) state.blink = t + 1.8 + Math.random() * 3;
      const shut = t > state.blink;
      for (const lid of lids) lid.visible = shut;
    },
  };
}
