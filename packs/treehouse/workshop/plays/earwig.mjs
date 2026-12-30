/* 1: O. Hrwurm sits in the tub and sings. */
import {
  ball,
  beats,
  board,
  cheeks,
  eyes,
  FLOOR,
  gone,
  group,
  hollow,
  hose,
  joint,
  key,
  limb,
  looks,
  mouth,
  near,
  plate,
  RAD,
  ring,
  shows,
  sound,
  speaks,
  trembles,
  turned,
} from '../puppets.mjs';
import { play } from '../shapes.mjs';

const skin = 'earwig';
const TUB = [-0.05, FLOOR, -1.5];
/** A note that rises out of the foam and is gone. */
const note = (id, x, tone, more = []) =>
  joint(
    id,
    [x, 0.7, 0],
    [
      ball([0.075, 0.056, 0.03], tone, [0, 0, 0], 14),
      limb([0.066, 0.01, 0], [0.066, 0.26, 0], [0.013, 0.013], tone, 7),
      ...more,
    ],
  );
const flag = (tone) => plate('M0 0Q0.11 0.02 0.1 0.16Q0.08 0.08 0 0.07Z', 0.02, tone, [0.066, 0.262, 0]);
const rises = (joint, begins, long, side) => ({
  who: 'notes',
  joint,
  every: 3,
  keys: [
    key(0, 0, { at: [0, 0, 0], size: 0.01 }),
    key(begins, begins + 0.3, { size: 1, at: [side * 0.3, 0.12, 0] }),
    key(begins + 0.3, begins + long, { at: [side, 0.72, 0], turn: [0, 0, side * -60], how: 'even' }),
    key(begins + long, begins + long + 0.25, { size: 0.01, at: [side * 1.2, 0.82, 0] }),
  ],
});
const sings = [
  rises('one', 0, 1.7, 0.24),
  rises('two', 1, 1.6, -0.2),
  rises('three', 0.5, 1.8, -0.42),
  { who: 'earwig', joint: 'beat', ...beats(1.5, { turn: [0, 0, -46] }) },
  { who: 'earwig', joint: 'tail', ...beats(3, { turn: [0, 0, 16] }) },
];
const silent = gone('notes', 'one', 'two', 'three');
/** Somebody has asked something, so the song has to wait. */
const stops = {
  line: 'asks',
  does: [
    ...silent,
    { who: 'earwig', joint: 'beat', keys: [key(0, 0.3, { turn: [0, 0, 10] })] },
    { who: 'earwig', joint: 'tail', keys: [key(0, 0.3, { turn: [0, 0, 0] })] },
    { who: 'earwig', feels: 'amazed', t: 0.3 },
  ],
  sounds: sound('drip', 0.5, 1.3),
};
play('earwig', {
  set: {
    walls: [
      ...hollow('mint', { floor: ['tile-blue', 'white'] }),
      // The mirror has steamed up.
      ...[
        ring(0.36, 0.045, 'brass', [-0.95, 0.42, -2.86]),
        ball([0.35, 0.35, 0.02], 'glass', [-0.95, 0.42, -2.87], 28),
        ball([0.13, 0.19, 0.012], 'white', [-1.02, 0.44, -2.85], 18),
      ],
      // A towel on a hook.
      board([0.42, 0.62, 0.05], 'berry', [1.02, 0.1, -2.72], { round: 0.03 }),
      board([0.42, 0.07, 0.055], 'white', [1.02, -0.06, -2.715], { round: 0.01 }),
      board([0.42, 0.04, 0.055], 'white', [1.02, -0.15, -2.715], { round: 0.01 }),
      ball(0.04, 'brass', [1.02, 0.44, -2.7], 12),
    ],
    parts: [
      group(TUB, [
        // Half a walnut shell.
        turned(
          [
            [0.12, 0.1],
            [0.42, 0.13],
            [0.62, 0.27],
            [0.74, 0.5],
            [0.76, 0.66],
            [0.71, 0.68],
            [0.68, 0.56],
            [0, 0.55],
          ],
          'nut',
          [0, 0, 0],
          { scale: [1.32, 1, 0.78], fine: 34 },
        ),
        ...[-40, 0, 40].map((turn) =>
          hose(
            [0.14, 0.27, 0.4, 0.52].map((y, n) => {
              const r = [0.5, 0.635, 0.705, 0.752][n];
              const a = turn * RAD + 0.12 * Math.sin(n * 2 + turn);
              return [Math.sin(a) * r * 1.32, y, Math.cos(a) * r * 0.78];
            }),
            0.013,
            'nut-deep',
            { fine: 6, rows: 8 },
          ),
        ),
        ...[-1, 1].map((s) => ball([0.1, 0.09, 0.09], 'nut-deep', [s * 0.62, 0.07, 0.24], 12)),
        // Foam
        ...[
          [-0.62, 0.05, 0.13],
          [-0.42, 0.2, 0.15],
          [-0.2, 0.28, 0.13],
          [0.02, 0.3, 0.16],
          [0.62, 0.22, 0.14],
          [0.78, 0.02, 0.12],
          [0.28, 0.33, 0.12],
          [-0.32, -0.12, 0.17],
          [0.68, -0.18, 0.15],
          [-0.02, -0.05, 0.15],
          [-0.72, -0.12, 0.11],
          [0.47, 0.32, 0.11],
        ].map(([x, z, r]) => ball(r, 'white', [x, near(0.61 + r * 0.25), z], 16)),
      ]),
      // Not an earwig, a duck.
      joint(
        'duck',
        TUB.map((v, n) => near(v + [-0.42, 0.79, 0.2][n])),
        [
          group(
            [0, 0, 0],
            [
              ball([0.12, 0.085, 0.09], 'brass', [0, 0, 0], 16),
              ball(0.068, 'brass', [0.07, 0.11, 0], 14),
              ball([0.045, 0.018, 0.03], 'tile', [0.14, 0.1, 0], 10),
              ball(0.012, 'ink', [0.1, 0.13, 0.055], 6),
              ball([0.05, 0.03, 0.02], 'brass', [-0.11, 0.05, 0], 8),
            ],
            { turn: -24 },
          ),
        ],
      ),
    ],
  },
  cast: {
    earwig: {
      at: TUB,
      voice: { pitch: 300, pace: 0.8, timbre: 'round' },
      parts: [
        ball([0.24, 0.3, 0.2], skin, [0.34, 0.72, 0], 22),
        ...[0.6, 0.72, 0.84].map((y) =>
          ring(near(0.225 - Math.abs(y - 0.72) * 0.25), 0.014, 'earwig-deep', [0.34, y, 0.01], {
            turn: [90, 0, 0],
            scale: [1, 0.84, 1],
          }),
        ),
        joint(
          'head',
          [0.34, 0.98, 0],
          [
            ball([0.31, 0.28, 0.27], skin, [0, 0.17, 0.02], 28),
            ...eyes([0, 0.21, 0.235], 0.24, 0.095, skin),
            ...cheeks([0, 0.08, 0.24], 0.4, 0.052),
            mouth([0, 0.055, 0.262], [0.1, 0.07], skin, { tilt: -16 }),
            ...[-1, 1].map((s) =>
              hose(
                [
                  [s * 0.1, 0.4, 0.04],
                  [s * 0.2, 0.62, 0.1],
                  [s * 0.42, 0.66, 0.14],
                ],
                [0.022, 0.018, 0.014],
                'earwig-deep',
                { fine: 8, rows: 12 },
              ),
            ),
            // Foam on the head keeps one warm.
            ball(0.12, 'white', [0, 0.44, -0.02], 14),
            ball(0.09, 'white', [0.11, 0.41, 0], 12),
            ball(0.085, 'white', [-0.1, 0.42, 0.03], 12),
          ],
        ),
        // One hand holds the brush, and the other one keeps time.
        joint(
          'beat',
          [0.55, 0.84, 0.08],
          [
            limb([0, 0, 0], [0.2, 0.16, 0.08], [0.045, 0.035], skin, 10),
            limb([0.2, 0.16, 0.08], [0.27, 0.42, 0.1], [0.016, 0.012], 'cut', 8),
            ball([0.075, 0.12, 0.05], 'cut', [0.285, 0.48, 0.1], 14),
          ],
        ),
        joint(
          'tail',
          [-0.7, 0.62, -0.02],
          [
            hose(
              [
                [0.2, -0.12, 0],
                [0, 0.02, 0],
                [-0.14, 0.26, 0],
              ],
              [0.15, 0.13, 0.09],
              skin,
              { fine: 14 },
            ),
            ...[-1, 1].map((s) =>
              hose(
                [
                  [-0.14 + s * 0.03, 0.28, 0],
                  [-0.17 + s * 0.12, 0.42, 0],
                  [-0.2 + s * 0.02, 0.56, 0],
                ],
                [0.036, 0.03, 0.012],
                'earwig-deep',
                { fine: 8, rows: 12 },
              ),
            ),
          ],
        ),
      ],
      moves: [...looks(0.095), speaks(0.07), { joint: 'head', does: 'sway', turn: [0, 8, 5] }],
    },
    notes: {
      at: [near(TUB[0] + 0.34), near(TUB[1] + 0.1), near(TUB[2] + 0.28)],
      parts: [
        // None of them goes up in front of the face.
        note('one', 0.42, 'brass', [flag('brass')]),
        note('two', -0.48, 'teal-deep', [flag('teal-deep')]),
        note('three', -0.36, 'ink', [flag('ink')]),
      ],
    },
  },
  dark: { line: 'dark', make: 'tune', every: 6, does: [...silent, ...sings.slice(3)] },
  tune: [
    [79, 1],
    [76, 2],
    [79, 1],
    [76, 2],
    [74, 1],
    [72, 1],
    [74, 1],
    [72, 3],
  ],
  catching: true,
  beats: [
    { line: 'tub', does: [...sings, { who: 'earwig', feels: 'happy', t: 0.2 }], sounds: sound('tune', 0.2) },
    { line: 'song', by: 'earwig', does: sings, sounds: sound('tune', 0.2) },
    { line: 'jump', by: 'earwig', does: [...silent, ...sings.slice(3)], sounds: sound('drip', 0.6, 1.5) },
    { line: 'again', by: 'earwig', does: sings, sounds: sound('tune', 0.4) },
    { line: 'catch', does: sings },
  ],
  asked: {
    does: [...silent, ...sings.slice(3)],
    // Out of the foam, where nobody would have looked.
    gone: { at: [-0.5, -0.35, -1.56], size: 0.72 },
    no: [
      stops,
      { line: 'no', by: 'earwig', does: sings, sounds: sound('tune', 0.3) },
      {
        line: 'heard',
        by: 'earwig',
        does: [
          ...silent,
          { who: 'earwig', keys: [key(0, 0.6, { at: [-0.06, 0.06, 0.2], turn: [5, -6, 0] })] },
          { who: 'earwig', joint: 'beat', keys: [key(0, 0.3, { turn: [0, 0, 24] })] },
        ],
        sounds: sound('drip', 0.6),
      },
    ],
    yes: [
      stops,
      {
        line: 'yes',
        by: 'earwig',
        does: [
          { who: 'earwig', joint: 'tail', keys: [key(0.1, 0.5, { at: [0.05, -0.55, -0.1] })] },
          { who: 'earwig', looks: [-0.44, -0.1, -1.4], t: 0.4 },
          shows(0.6),
          // Somebody else was sitting right above it.
          {
            joint: 'duck',
            keys: [
              key(0.6, 0.8, { at: [0.1, 0.62, 0.06], turn: [0, 0, 30] }),
              key(0.8, 1.2, { at: [0.36, 0.01, 0.12], turn: [0, 0, 0], how: 'fall' }),
              key(1.2, 1.5, { over: 0.05 }),
            ],
          },
          { who: 'earwig', looks: 'out', t: 1.9 },
        ],
        sounds: [...sound('drip', 0.6, 1.2), ...sound('pop', 0.6), ...sound('squeak', 0.7)],
      },
      {
        line: 'why',
        by: 'earwig',
        does: [...sings.slice(3, 4), trembles(1.5, 7), { who: 'earwig', feels: 'happy', t: 0.2 }],
      },
      {
        line: 'sorry',
        by: 'earwig',
        does: [
          { who: 'gone', keys: [key(0.2, 0.9, { at: [0.12, 0.1, 0.5], turn: [0, 0, 0] })] },
          { who: 'earwig', joint: 'beat', ...beats(0.7, { turn: [0, 0, 30] }, { turn: [0, 0, 0] }) },
          { who: 'earwig', feels: 'happy', t: 0.2 },
        ],
        sounds: sound('drip', 0.8),
      },
    ],
  },
});
