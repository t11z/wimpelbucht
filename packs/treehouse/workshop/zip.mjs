/*
 * The rope around the tree: from the crown out over the sea, once around everybody's house, and down to the meadow. It
 * writes what one sits in, what holds the rope, and art/slides/zipline.json with the way itself.
 *
 *   node packs/treehouse/workshop/zip.mjs && npx biome check --write packs/treehouse
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { footingOf, islandArtSchema } from '@wimpelbucht/packs';
import { tryOut, wayOf } from '@wimpelbucht/packs/ride';
import { ARRIVES, BACK, END, FRAME, GATES, HANG, LAND, LIFT, onward, POST, SETS_OFF, START, WIDE } from './route.mjs';
import { ball, limb, near, out, PLANKS, rafters, shingles, slab, words } from './shapes.mjs';

const RAD = Math.PI / 180;
/** Where everything else stands. Run island.mjs first. */
const { ground } = JSON.parse(readFileSync(new URL('../art/islands/treehouse.json', import.meta.url), 'utf8'));
const footing = footingOf(islandArtSchema.shape.ground.parse(ground));
const y = (at) => footing.high(at);
const sweep = (path, r, tone, more = {}) => ({ shape: 'sweep', path, r, fine: 7, rows: 12, tone, ...more });
const turned = (profile, tone, at, more = {}) => ({ shape: 'turned', profile, fine: 20, tone, at, ...more });

/* ------------------------------------------------------------------ half a walnut */

/** Its shell from the outside, by how high it is: so far from the middle. */
const SHELL = [
  [0, 0],
  [0.2, 0.016],
  [0.37, 0.085],
  [0.48, 0.21],
  [0.53, 0.35],
  [0.54, 0.45],
];
const shellAt = (y) => {
  const n = Math.max(
    1,
    SHELL.findIndex(([, high]) => high >= y),
  );
  const [[a, low], [b, high]] = [SHELL[n - 1], SHELL[n]];
  return a + ((b - a) * (y - low)) / (high - low);
};
/** It is longer than wide, and most of it is ahead of whoever sits in it. */
const [LONG, AHEAD] = [1.36, 0.12];
/** The furrows of a walnut run from below up to its rim, and none of them runs straight. */
const furrow = (turn, n) =>
  sweep(
    [0.03, 0.1, 0.19, 0.29, 0.38, 0.44].map((y, k) => {
      const at = (turn + Math.sin(k * 1.9 + n * 2.3) * 7) * RAD;
      const r = shellAt(y) + 0.004;
      return [near(Math.sin(at) * r), y, near(Math.cos(at) * r * LONG + AHEAD)];
    }),
    [0.006, 0.014, 0.017, 0.016, 0.013, 0.008],
    'nut-deep',
    { fine: 5, rows: 9 },
  );
/** From its rim up to the ends of the bar, and from there to the wheel. */
const [BAR, HIGH, TIED] = [0.53, 1.9, 0.42];
const cord = (a, b, r = 0.014) => limb(a, b, [r, r], 'rope', 6);
out('nutshell', {
  parts: [
    turned(
      [...SHELL, [0.52, 0.475], [0.485, 0.45], [0.47, 0.34], [0.4, 0.21], [0.26, 0.13], [0, 0.11]],
      'nut',
      [0, 0, AHEAD],
      { fine: 30, scale: [1, 1, LONG] },
    ),
    ...[14, 42, 74, 108, 140, 168, 194, 222, 252, 286, 318, 344].map(furrow),
    // Both halves of a walnut meet in a seam, and at one end that has a tip.
    ball([0.05, 0.05, 0.07], 'nut-deep', [0, 0.44, near(AHEAD + 0.54 * LONG + 0.02)], 8),
    // A cushion, because it is a long way.
    ball([0.33, 0.1, 0.34], 'berry', [0, 0.215, -0.02], 16),
    ball(0.03, 'lantern', [0, 0.312, -0.02], 7),
    ...[-1, 1].flatMap((s) => [
      ...[-1, 1].map((k) => cord([s * 0.5, 0.45, near(AHEAD + k * 0.28)], [s * TIED, HIGH, 0])),
      ball(0.034, 'brass', [s * 0.5, 0.455, near(AHEAD + 0.28)], 7),
      ball(0.034, 'brass', [s * 0.5, 0.455, near(AHEAD - 0.28)], 7),
      cord([s * TIED, HIGH, 0], [s * 0.05, HANG - 0.1, 0], 0.017),
    ]),
    limb([-BAR, HIGH, 0], [BAR, HIGH, 0], [0.036, 0.036], 'post', 9),
    ball([0.02, 0.052, 0.052], 'berry', [-BAR, HIGH, 0], 9),
    ball([0.02, 0.052, 0.052], 'berry', [BAR, HIGH, 0], 9),
    // The wheel runs on the rope, between two cheeks.
    ball([0.03, 0.105, 0.105], 'brass', [0, HANG + 0.13, 0], 14),
    ...[-1, 1].map((s) => slab([0.022, 0.42, 0.1], 'post', [s * 0.05, HANG + 0.04, 0])),
    limb([-0.075, HANG + 0.13, 0], [0.075, HANG + 0.13, 0], [0.022, 0.022], 'beam', 6),
  ],
});

/* ------------------------------------------------------------------ what holds the rope out at sea */

const FLAGS = ['berry', 'lantern', 'teal', 'white'];
/** A pennant that hangs from a cord. */
const flag = (at, tone, [w, h] = [0.3, 0.38]) => ({
  shape: 'plate',
  path: `M${-w / 2} 0L${w / 2} 0L0 ${h}Z`,
  thick: 0.012,
  edge: 0,
  tone,
  at,
});
const BEAM = 0.42;
const SPAN = WIDE / 2 + 0.34;
/** How far a cord with pennants hangs through between two places, seen from its middle. */
const slack = (share, much) => -much * (1 - share * share);
out('zip-gate', {
  parts: [
    limb([-SPAN, BEAM, 0], [SPAN, BEAM, 0], [0.12, 0.12], 'post', 9),
    ...[-1, 1].map((s) => ball([0.03, 0.14, 0.14], 'berry', [near(s * SPAN), BEAM, 0], 9)),
    // An arm reaches around the wheel and holds the rope from below.
    sweep(
      [
        [0, BEAM, 0],
        [0.2, 0.3, 0],
        [0.21, 0.02, 0],
        [0.1, -0.09, 0],
        [0, -0.05, 0],
      ],
      [0.05, 0.036, 0.034, 0.034, 0.045],
      'brass',
      { rows: 10, fine: 6 },
    ),
    ...[-1, 1].flatMap((s) => [
      sweep(
        [0, 0.5, 1].map((k) => [
          near(s * (0.42 + k * (WIDE / 2 - 0.62))),
          near(BEAM - 0.08 + slack(k * 2 - 1, 0.16)),
          0.12,
        ]),
        [0.01, 0.01, 0.01],
        'rope',
        { fine: 4, rows: 6 },
      ),
      ...[0, 1, 2, 3].map((n) => {
        const k = (n + 0.5) / 4;
        const at = [near(s * (0.42 + k * (WIDE / 2 - 0.62))), near(BEAM - 0.08 + slack(k * 2 - 1, 0.16)), 0.12];
        return flag(at, FLAGS[(n + (s > 0 ? 0 : 2)) % 4]);
      }),
    ]),
  ],
});

/* ------------------------------------------------------------------ where it begins, and where it ends */

/** So high above the deck the rope is tied, on a frame in the middle of the crown. */
const TIE = 2.92;
const ROOF = { long: 2.7, deep: 0.62, high: 0.42, at: [0, 3.02, 0], many: 6, rows: 2 };
out('zip-start', {
  parts: [
    ...[-1, 1].flatMap((s) => [
      limb([s * 1.12, -0.05, 0.32], [s * 0.86, 3, 0], [0.09, 0.08], 'beam', 10),
      limb([s * 1.12, -0.05, -0.62], [s * 0.86, 3, 0], [0.09, 0.08], 'beam', 10),
      limb([s * 1.04, 0.95, 0.18], [s * 1.04, 0.95, -0.4], [0.045, 0.045], 'post', 7),
    ]),
    limb([-1.2, TIE, 0], [1.2, TIE, 0], [0.1, 0.1], 'post', 10),
    // Where the rope is tied.
    ...[-0.05, 0.03, 0.11].map((x) => ({
      shape: 'ring',
      r: 0.12,
      thick: 0.03,
      fine: 14,
      sides: 6,
      tone: 'rope',
      at: [x, TIE, 0],
      turn: 90,
    })),
    ...shingles(ROOF),
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.86, TIE, 0], [s * 0.86, 3.35, 0], [0.07, 0.06], 'beam'),
      ...rafters(ROOF, s * 1.02),
    ]),
    // A step, to the right of what waits there.
    slab([0.5, 0.07, 0.56], 'plank-warm', [-0.86, 0.225, near(-BACK)]),
    ...[-1, 1].map((s) => slab([0.44, 0.2, 0.06], 'beam', [-0.86, 0.1, near(-BACK + s * 0.2)])),
    limb([-1.4, 3.47, 0], [1.4, 3.47, 0], [0.04, 0.04], 'beam', 7),
    // The sign hangs beside the rope, and looks to whoever comes up the stairs.
    ...[0, 1].map((n) => slab([1.5, 0.2, 0.045], PLANKS[n], [0, near(2.46 - n * 0.205), -0.1])),
    ...[-0.6, 0.6].map((x) => cord([x, TIE - 0.06, -0.1], [x, 2.54, -0.1])),
    words('ZIPPLINE', [1.42, 0.36], 0.28, 'berry', [0, 2.357, -0.127], { turn: 180 }),
    slab([0.96, 0.16, 0.035], 'plank-pale', [0.1, 2.12, -0.1], { turn: [0, 0, -4] }),
    words('MIT ZWEI P', [0.9, 0.14], 0.1, 'ink', [0.1, 2.12, -0.121], { turn: [0, 180, 4] }),
  ],
  solid: {
    round: [
      { x: -1.1, z: 0.3, r: 0.16 },
      { x: 1.1, z: 0.3, r: 0.16 },
      { x: -1.1, z: -0.6, r: 0.16 },
      { x: 1.1, z: -0.6, r: 0.16 },
    ],
    boxes: [{ x: -0.86, z: near(-BACK), w: 0.25, d: 0.28 }],
  },
});

/** How high the rope is above the ground at the post. */
const HELD = near(y(END) + LAND + HANG - y(POST) - 0.02, 2);
/** Which way its board looks, seen from the way one arrives. */
const LOOKS = -16;
const PILLOWS = ['berry', 'white', 'teal', 'lantern', 'berry'];
out('zip-end', {
  parts: [
    // It leans away a little from everybody who comes.
    limb([0, -0.3, 0.1], [0, near(HELD + 0.34), 0.02], [0.24, 0.17], 'bark', 14),
    ball([0.165, 0.03, 0.165], 'cut', [0, near(HELD + 0.34), 0.02], 14),
    limb([0, -0.2, 1.5], [0, near(HELD - 0.5), 0.1], [0.1, 0.09], 'post', 9),
    ...[-0.05, 0.02, 0.09].map((h) => ({
      shape: 'ring',
      r: 0.19,
      thick: 0.03,
      fine: 14,
      sides: 6,
      tone: 'rope',
      at: [0, near(HELD + h), 0.03],
      turn: [90, 0, 0],
    })),
    // The brake: pillows, with the rope through the middle of them.
    ...PILLOWS.map((tone, n) => ball([0.27, 0.27, 0.1], tone, [0, near(HELD + 0.004 * n), near(-0.36 - n * 0.17)], 16)),
    // Who was how fast.
    {
      shape: 'group',
      at: [0, 0, 0],
      turn: near(LOOKS - ARRIVES, 1),
      parts: [
        ...[0, 1, 2, 3, 4].map((n) =>
          slab([1.5, 0.232, 0.045], PLANKS[n % 3], [near((n % 2) * 0.03 - 0.015), near(0.92 + n * 0.24), 0.26]),
        ),
        ...[-0.6, 0.6].map((x) => slab([0.09, 1.26, 0.035], 'beam', [x, 1.4, 0.224])),
        // A stopwatch on top of it.
        ball([0.2, 0.2, 0.05], 'brass', [0, 2.2, 0.26], 20),
        ball([0.158, 0.158, 0.05], 'white', [0, 2.2, 0.272], 20),
        limb([0, 2.2, 0.33], [0.055, 2.3, 0.33], [0.012, 0.012], 'ink', 5),
        limb([0, 2.2, 0.33], [0, 2.08, 0.33], [0.009, 0.009], 'berry', 5),
        limb([0, 2.38, 0.26], [0, 2.46, 0.26], [0.026, 0.026], 'brass', 7),
        ball([0.05, 0.024, 0.05], 'brass', [0, 2.47, 0.26], 9),
      ],
    },
  ],
  solid: {
    round: [
      { x: 0, z: 0, r: 0.3 },
      { x: 0, z: 1.4, r: 0.2 },
    ],
    boxes: [
      {
        x: near(Math.sin((LOOKS - ARRIVES) * RAD) * 0.26),
        z: near(Math.cos((LOOKS - ARRIVES) * RAD) * 0.26),
        turn: near(LOOKS - ARRIVES, 1),
        w: 0.78,
        d: 0.12,
      },
    ],
  },
});

/* ------------------------------------------------------------------ the way */

const TOP = y(START);
const path = [
  [START[0], near(TOP + LIFT + HANG, 2), START[1]],
  ...GATES,
  [END[0], near(y(END) + LAND + HANG, 2), END[1]],
];
/** To the front and to the right of the board, and of where one begins. */
const board = (front, right) => {
  const [x, z] = onward(POST, LOOKS, front);
  return onward([x, z], LOOKS - 90, right);
};
const slide = {
  kind: 'rope',
  path,
  ties: [
    [FRAME[0], near(y(FRAME) + TIE, 2), FRAME[1]],
    [POST[0], near(y(POST) + HELD, 2), POST[1]],
  ],
  sags: 0.012,
  hang: HANG,
  gate: { wide: WIDE, head: 'zip-gate' },
  line: 7,
  // Wind and bells never want one on two sides at once, so whoever knows the way gets both on one ride.
  gusts: [
    { from: 42, to: 50, side: -0.6 },
    { from: 60, to: 67, side: 0.58 },
    { from: 77, to: 84, side: -0.62 },
    { from: 104, to: 111, side: 0.6 },
    { from: 120, to: 127, side: -0.6 },
    { from: 132, to: 139, side: 0.5 },
    { from: 149, to: 156, side: -0.6 },
    { from: 163, to: 170, side: 0.58 },
  ],
  bells: [
    // Whoever hits all of them has played the first line of "Kuckuck, Kuckuck, ruft's aus dem Wald". The first gate
    // throws everybody on to the first two, so that one finds out what they are for. All of them hang well behind a gate:
    // the rope turns at every gate, and only behind it one sees on which side something hangs.
    { at: 30.3, side: 0.72, tone: 79 },
    { at: 34, side: 0.7, tone: 76 },
    { at: 92.5, side: -0.72, tone: 79 },
    { at: 97.5, side: -0.7, tone: 76 },
    { at: 179, side: -0.7, tone: 74 },
    { at: 183, side: -0.7, tone: 72 },
    { at: 191.8, side: 0.7, tone: 74 },
    { at: 195.8, side: 0.7, tone: 72 },
  ],
  made: { rope: 'rope', leg: 'post', gust: 'gust', bell: 'brass', arm: 'beam' },
  seat: { thing: 'nutshell', high: 0.32, flag: [0.53, 1.93, 0] },
  start: {
    at: onward(onward(START, SETS_OFF, 0.1), SETS_OFF - 90, 1.35),
    reach: 1.7,
    body: { at: START, r: 0.7, tall: 2.5 },
    way: [
      [onward(START, SETS_OFF - 90, 0.86), 0.26],
      [START, LIFT],
    ].map(([[x, z], high]) => [x, high, z]),
    comes: onward(onward(START, SETS_OFF, -1.15), SETS_OFF + 90, 1.5),
  },
  off: { at: [-8, 19], turn: 172, camera: -24, comes: [-9.1, 15.8] },
  board: {
    at: board(1.75, 0),
    reach: 1.5,
    body: { at: POST, r: 0.9, tall: 2.7 },
    sheet: {
      at: (([x, z]) => [x, 1.41, z])(board(0.292, 0)),
      turn: LOOKS,
      size: [1.34, 1.02],
      title: { de: 'BESTZEITEN' },
    },
  },
};
const file = new URL('../art/slides/zipline.json', import.meta.url);
mkdirSync(new URL('.', file), { recursive: true });
writeFileSync(file, `${JSON.stringify(slide, null, 2)}\n`);

const course = wayOf(slide);
const { idle, bells, fast } = tryOut(slide, course);
console.log(
  `long ${course.long.toFixed(1)}, idle ${idle.time.toFixed(1)}, fast ${fast.time.toFixed(1)}, for the bells ${bells.time.toFixed(1)} with ${bells.rung.length} of ${slide.bells.length}`,
  `missed at ${slide.bells
    .filter((_, n) => !bells.rung.includes(n))
    .map(({ at }) => at)
    .join(' ')}`,
);
