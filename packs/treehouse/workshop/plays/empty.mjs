/* 8: nobody lives there. Whoever has looked into all the others finds somebody after all. */
import {
  ball,
  board,
  eyes,
  FLOOR,
  gone,
  group,
  hollow,
  joint,
  key,
  limb,
  near,
  PLANKS,
  ring,
  sound,
} from '../puppets.mjs';
import { dice, play, words } from '../shapes.mjs';

const BACK = -2.7;
/** Fresh wood, with a few rings of the years in it. */
const room = [
  ...hollow('hollow', { floor: ['plank', 'plank-warm'] }),
  board([5.2, 3.8, 0.1], 'hollow', [0, 0.1, near(BACK - 0.05)], { round: 0 }),
  ...[0.24, 0.5, 0.82].map((r) =>
    ring(r, 0.012, 'plank', [-1.05, 0.75, near(BACK + 0.002)], { fine: 40, scale: [1, 0.86, 1] }),
  ),
];
const fluff = dice(3);
play('empty', {
  set: {
    walls: [
      ...room,
      // A hook, and a nail
      ball(0.03, 'brass', [0.72, 0.62, near(BACK + 0.03)], 10),
      ring(0.06, 0.016, 'brass', [0.72, 0.53, near(BACK + 0.06)], { arc: 220, turn: [0, 0, 160], fine: 14 }),
      ball(0.026, 'stone', [1.08, 0.3, near(BACK + 0.02)], 8),
    ],
    parts: [
      group(
        [-0.05, 0.12, near(BACK + 0.02)],
        [
          board([1.02, 0.5, 0.02], 'white', [0, 0, 0]),
          words('Nachmieter', [0.94, 0.19], 0.15, 'ink', [0, 0.1, 0.012]),
          words('gesucht!', [0.94, 0.19], 0.15, 'ink', [0, -0.1, 0.012]),
          ball(0.026, 'berry', [0, 0.2, 0.02], 10),
        ],
        { turn: [0, 0, -3] },
      ),
    ],
  },
  cast: {
    // What comes along in every empty town
    fluff: {
      at: [0, near(FLOOR + 0.13), -1.5],
      parts: [
        ball(0.1, 'fluff', [0, 0, 0], 12),
        ...Array.from({ length: 7 }, () => {
          const [a, b] = [fluff.between(0, 6.28), fluff.between(-1, 1)];
          const far = Math.sqrt(1 - b * b) * 0.075;
          return ball(
            near(fluff.between(0.045, 0.07)),
            'fluff',
            [near(Math.sin(a) * far), near(b * 0.075), near(Math.cos(a) * far)],
            8,
          );
        }),
      ],
    },
  },
  dark: { line: 'dark', does: [{ who: 'fluff', keys: [key(0, 0, { at: [-2.3, 0, 0] })] }] },
  beats: [
    {
      line: 'bare',
      does: [
        {
          who: 'fluff',
          keys: [
            key(0.8, 2.2, { at: [-0.5, 0, 0], turn: [0, 0, -220], how: 'even', over: 0.12 }),
            key(2.2, 3, { at: [0.1, 0, 0.1], turn: [0, 0, -300] }),
          ],
        },
      ],
      sounds: sound('whoosh', 0.9),
    },
    { line: 'wanted' },
    {
      line: 'nobody',
      does: [{ who: 'fluff', keys: [key(0.4, 2.2, { at: [2.3, 0, 0.1], turn: [0, 0, 330], how: 'fall', over: 0.1 })] }],
      sounds: sound('whoosh', 0.6),
    },
  ],
});

/** So high above the floor are the eyes of somebody of this size. */
const SMALL = 0.66;
const HOLE = [0.3, near(FLOOR + 1.0 * SMALL), near(BACK + 0.01)];
play('own', {
  set: {
    walls: [
      ...room,
      // There is a hole in this wall, too.
      ball([0.2, 0.2, 0.012], 'gape', HOLE, 28),
      ring(0.215, 0.05, 'post', [HOLE[0], HOLE[1], near(HOLE[2] + 0.01)], { fine: 30 }),
      board([0.92, 0.22, 0.03], 'white', [HOLE[0], near(HOLE[1] + 0.52), HOLE[2]]),
      words('Nicht gucken!', [0.84, 0.17], 0.13, 'ink', [HOLE[0], near(HOLE[1] + 0.52), near(HOLE[2] + 0.017)]),
      // One has made oneself at home.
      board([0.78, 0.2, 1.0], 'white', [1.15, near(FLOOR + 0.24), -2.05], { round: 0.07 }),
      board([0.8, 0.12, 0.66], 'teal', [1.15, near(FLOOR + 0.35), -1.9], { round: 0.05, edge: 0.04 }),
      ball([0.24, 0.08, 0.15], 'white', [1.15, near(FLOOR + 0.39), -2.4], 18),
      board([0.8, 0.5, 0.07], PLANKS[1], [1.15, near(FLOOR + 0.3), -2.58], { round: 0.06 }),
    ],
    parts: [
      group(
        [-1.15, FLOOR, -2.2],
        [
          board([0.5, 0.05, 0.4], 'post', [0, 0.4, 0]),
          ...[-0.19, 0.19].flatMap((x) =>
            [-0.14, 0.14].map((z) => limb([x, 0.02, z], [x, 0.38, z], [0.026, 0.022], 'post', 8)),
          ),
          ball([0.13, 0.03, 0.13], 'white', [0, 0.44, 0], 18),
          ball([0.09, 0.05, 0.09], 'cookie', [0, 0.48, 0], 14),
        ],
        { turn: 14 },
      ),
      joint('who', [HOLE[0], HOLE[1], near(HOLE[2] + 0.03)], eyes([0, 0, 0], 0.15, 0.058, 'gape', { shut: 0.05 })),
    ],
    moves: ['a', 'b'].map((one) => ({ joint: `eye-${one}`, does: 'look', slide: [0.02, 0.014, 0] })),
  },
  cast: { small: { you: true, at: [-0.14, FLOOR, -2.28], turn: 140, size: SMALL } },
  dark: { line: 'dark-own', does: gone(null, 'who') },
  beats: [
    { line: 'home' },
    { line: 'peeping', does: [{ who: 'small', act: 'peer', t: 0.1 }] },
    {
      line: 'turn',
      does: [
        { who: 'small', keys: [key(1.4, 2.1, { turn: [0, -140, 0], at: [-0.12, 0, 0.35] })] },
        { who: 'small', act: 'wave', t: 2.1 },
      ],
      sounds: sound('steps', 1.5, 1.8),
    },
    // Whoever has turned round does not see that.
    {
      line: 'behind',
      does: [{ joint: 'who', keys: [key(0.6, 0.85, { size: 1, how: 'pop' })] }],
      sounds: sound('squeak', 0.6),
      long: 1.6,
    },
  ],
});
