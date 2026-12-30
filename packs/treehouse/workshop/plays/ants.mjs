/* 5: A. Meisen bring home a biscuit. */
import {
  ball,
  beats,
  board,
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
  shakes,
  shows,
  sound,
  speaks,
  trembles,
} from '../puppets.mjs';
import { play, words } from '../shapes.mjs';

const DOOR = [0.86, FLOOR, -2.62];
/** An ant from the side, and she looks at whoever looks in. */
const ant = (n) => [
  joint(`belly-${n}`, [-0.11, 0.155, 0], [ball([0.115, 0.088, 0.09], 'ant', [-0.07, 0.012, 0], 16)]),
  ball([0.07, 0.056, 0.055], 'ant', [0, 0.15, 0], 14),
  ball([0.105, 0.1, 0.092], 'ant', [0.13, 0.225, 0.02], 18),
  ...[-0.034, 0.05].flatMap((x) => [
    ball([0.036, 0.036, 0.018], 'eye', [near(0.13 + x), 0.24, 0.1], 12),
    ball([0.02, 0.022, 0.01], 'ink', [near(0.135 + x), 0.24, 0.116], 10),
  ]),
  ball([0.02, 0.009, 0.008], 'gape', [0.142, 0.182, 0.106], 8),
  ...[-0.03, 0.07].map((x) =>
    hose(
      [
        [near(0.13 + x), 0.31, 0.02],
        [near(0.15 + x * 1.6), 0.37, 0.05],
        [near(0.19 + x * 2), 0.38, 0.06],
      ],
      [0.009, 0.008, 0.007],
      'ant-deep',
      { fine: 5, rows: 6 },
    ),
  ),
  ...[-0.055, 0, 0.055].flatMap((x) =>
    [-1, 1].map((s) =>
      hose(
        [
          [x, 0.14, s * 0.04],
          [near(x * 1.7), 0.13, s * 0.095],
          [near(x * 2), 0.008, s * 0.11],
        ],
        [0.013, 0.012, 0.01],
        'ant-deep',
        { fine: 5, rows: 6 },
      ),
    ),
  ),
];
const TEAM = [
  [-0.36, -0.1],
  [0.0, 0.12],
  [0.34, -0.04],
];
const chips = [
  [-0.2, 0.2],
  [0.12, 0.28],
  [0.26, -0.02],
  [-0.02, 0.03],
  [-0.3, -0.1],
  [-0.1, -0.26],
  [0.16, -0.22],
];
const WHOLE =
  'M0 -0.44C0.25 -0.45 0.45 -0.24 0.44 0C0.45 0.25 0.24 0.45 0 0.44C-0.25 0.45 -0.45 0.24 -0.44 0C-0.45 -0.25 -0.24 -0.45 0 -0.44Z';
const HALF =
  'M-0.4 0.02Q-0.3 0.06 -0.22 -0.02Q-0.12 0.1 0 0Q0.1 0.12 0.2 0.02Q0.3 0.12 0.43 0.06C0.42 0.28 0.24 0.45 0 0.44C-0.25 0.45 -0.44 0.24 -0.4 0.02Z';
const biscuit = (id, path, keep) =>
  joint(
    id,
    [0, 0, 0],
    [
      plate(path, 0.1, 'cookie', [0, 0, 0], { edge: 0.02, fine: 14 }),
      ...chips.filter(keep).map(([x, y]) => ball([0.05, 0.045, 0.03], 'cocoa', [x, y, 0.055], 10)),
    ],
  );
const HIGH = 0.33;
const trips = (many = 3) =>
  Array.from({ length: many }, (_, n) => ({
    who: 'team',
    joint: `ant-${n}`,
    ...beats(0.34 + n * 0.03, { at: [0, 0.035, 0] }),
  }));
const steps = (from, to, every) =>
  Array.from({ length: Math.floor((to - from) / every) }, (_, n) => near(from + n * every, 2));
const X0 = -0.12;
/** They have come to a halt, and nobody says a word. */
const falls = {
  line: 'asks',
  does: [
    ...[0, 1, 2].map((n) => ({
      who: 'team',
      joint: `ant-${n}`,
      keys: [key(0.1 + n * 0.12, 0.35 + n * 0.12, { over: 0.09 })],
    })),
    { who: 'boss', keys: [key(0.4, 0.7, { over: 0.12 })], feels: 'amazed', t: 0.4 },
  ],
  sounds: sound('hop', 0.1, 0.22, 0.34, 0.4),
};
play('ants', {
  set: {
    walls: [
      ...hollow('sand', { floor: ['earth', 'sand'] }),
      board([5.2, 3.6, 0.1], 'sand', [0, 0.1, -2.8], { round: 0 }),
      // The door is right for ants.
      plate('M-0.24 0L-0.24 -0.34Q-0.24 -0.58 0 -0.58Q0.24 -0.58 0.24 -0.34L0.24 0Z', 0.03, 'gape', [
        DOOR[0],
        FLOOR,
        -2.75,
      ]),
      hose(
        [
          [-0.26, 0, 0],
          [-0.27, 0.36, 0],
          [-0.17, 0.56, 0],
          [0, 0.61, 0],
          [0.17, 0.56, 0],
          [0.27, 0.36, 0],
          [0.26, 0, 0],
        ].map(([x, y, z]) => [x + DOOR[0], y + FLOOR, z - 2.73]),
        0.04,
        'post',
        { fine: 10, rows: 30 },
      ),
      board([0.98, 0.32, 0.04], 'cut', [DOOR[0], near(FLOOR + 0.86), -2.72]),
      words('Bitte alle sechs', [0.9, 0.13], 0.095, 'ink', [DOOR[0], near(FLOOR + 0.93), -2.694]),
      words('Füße abputzen!', [0.9, 0.13], 0.095, 'ink', [DOOR[0], near(FLOOR + 0.79), -2.694]),
      board([0.5, 0.03, 0.2], 'tile', [DOOR[0], near(FLOOR + 0.015), -2.5]),
      // A shelf with what they have brought home before
      board([1.0, 0.05, 0.22], 'post', [-0.72, 0.36, -2.65]),
      ball([0.13, 0.12, 0.1], 'berry', [-1.02, 0.5, -2.62], 16),
      ball([0.05, 0.02, 0.04], 'leaf', [-1.02, 0.62, -2.62], 10),
      board([0.18, 0.16, 0.14], 'white', [-0.72, 0.47, -2.62], { round: 0.02 }),
      ball([0.12, 0.08, 0.09], 'cookie', [-0.42, 0.46, -2.62], 12),
    ],
    parts: [
      // Roots of the tree come through the ceiling.
      ...[
        [-1.3, 0.5, 0.18],
        [-0.2, 0.32, -0.1],
        [1.25, 0.46, -0.16],
      ].map(([x, long, side]) =>
        hose(
          [
            [x, 1.9, -2.2],
            [x + side * 0.3, 1.55 - long * 0.4, -2.15],
            [x + side, 1.45 - long, -2.1],
          ],
          [0.07, 0.045, 0.012],
          'bark',
          { fine: 8, rows: 12 },
        ),
      ),
    ],
  },
  cast: {
    team: {
      at: [X0, FLOOR, -1.6],
      size: 1.05,
      parts: TEAM.map(([x, z], n) => joint(`ant-${n}`, [x, 0, z], ant(n))),
    },
    load: {
      at: [X0, near(FLOOR + HIGH + 0.42), -1.62],
      parts: [
        biscuit('whole', WHOLE, () => true),
        biscuit('half', HALF, ([, y]) => y < -0.05),
        joint(
          'crumb',
          [0, -0.42, 0],
          [ball([0.075, 0.05, 0.05], 'cookie', [0, 0, 0], 10), ball(0.022, 'cocoa', [0.02, 0.03, 0.035], 8)],
        ),
      ],
    },
    boss: {
      at: [1.12, FLOOR, -1.45],
      turn: [0, 180, 0],
      size: 1.2,
      voice: { pitch: 760, pace: 1.25, timbre: 'bright' },
      parts: [
        group(
          [0, 0, 0],
          [
            joint('belly', [-0.11, 0.155, 0], [ball([0.115, 0.088, 0.09], 'ant', [-0.07, 0.012, 0], 16)]),
            ball([0.07, 0.056, 0.055], 'ant', [0, 0.15, 0], 14),
            ...[-0.055, 0].flatMap((x) =>
              [-1, 1].map((s) =>
                hose(
                  [
                    [x, 0.14, s * 0.04],
                    [near(x * 1.7), 0.13, s * 0.095],
                    [near(x * 2), 0.008, s * 0.11],
                  ],
                  [0.013, 0.012, 0.01],
                  'ant-deep',
                  { fine: 5, rows: 6 },
                ),
              ),
            ),
            joint(
              'head',
              [0.1, 0.2, 0],
              [
                group(
                  [0.03, 0.03, 0],
                  [
                    ball([0.11, 0.105, 0.1], 'ant', [0, 0, 0], 18),
                    ...eyes([0.01, 0.02, 0.085], 0.09, 0.04, 'ant'),
                    mouth([0.01, -0.042, 0.094], [0.036, 0.026], 'ant', { tilt: -18 }),
                    // A cap, because somebody has to be in charge.
                    ball([0.095, 0.05, 0.085], 'teal', [0, 0.085, 0], 16),
                    ball([0.07, 0.012, 0.05], 'teal-deep', [0, 0.07, 0.085], 12),
                    ...[-0.05, 0.05].map((x) =>
                      hose(
                        [
                          [x, 0.1, 0.02],
                          [near(x * 1.6), 0.18, 0.03],
                          [near(x * 2.6), 0.19, 0.04],
                        ],
                        [0.009, 0.008, 0.007],
                        'ant-deep',
                        { fine: 5, rows: 6 },
                      ),
                    ),
                  ],
                  { turn: 180 },
                ),
              ],
            ),
            joint(
              'arm',
              [0.05, 0.15, -0.05],
              [
                limb([0, 0, 0], [0.15, 0.09, 0], [0.013, 0.012], 'ant-deep', 6),
                ball(0.018, 'ant-deep', [0.155, 0.095, 0], 8),
              ],
            ),
          ],
        ),
      ],
      moves: [...looks(0.04), speaks(0.026)],
    },
    crumbs: {
      at: [X0, FLOOR, -1.45],
      parts: ['one', 'two', 'three', 'four'].map((id, n) =>
        joint(id, [near((n - 1.5) * 0.22), 0.02, 0.1], [ball([0.026, 0.017, 0.022], 'cookie', [0, 0, 0], 7)]),
      ),
    },
  },
  dark: {
    line: 'dark',
    make: 'steps',
    every: 0.9,
    does: [
      { who: 'team', keys: [key(0, 0, { at: [-2.2, 0, 0] })] },
      { who: 'load', keys: [key(0, 0, { at: [-2.2, 0, 0] })] },
      ...gone('load', 'half', 'crumb'),
      ...gone('crumbs', 'one', 'two', 'three', 'four'),
    ],
  },
  beats: [
    {
      line: 'carry',
      does: [
        { who: 'team', keys: [key(0.1, 3, { at: [0, 0, 0], how: 'even' })] },
        { who: 'load', keys: [key(0.1, 3, { at: [0, 0, 0], how: 'even' })] },
        { who: 'load', joint: 'whole', ...beats(0.7, { turn: [0, 0, 5] }, { turn: [0, 0, -5] }) },
        ...trips(),
      ],
      sounds: sound('steps', ...steps(0.1, 3, 0.45)),
    },
    {
      line: 'halt',
      by: 'boss',
      does: [
        { who: 'boss', joint: 'arm', ...beats(0.5, { turn: [0, 0, 50] }) },
        { who: 'boss', feels: 'amazed', t: 0.1 },
        { who: 'boss', keys: [key(0, 0.16, { at: [0, 0.1, 0] }), key(0.16, 0.34, { at: [0, 0, 0], how: 'fall' })] },
        {
          who: 'load',
          joint: 'whole',
          keys: [key(0, 0.12, { turn: [0, 0, 14] }), key(0.12, 0.6, { turn: [0, 0, 0], how: 'pop' })],
        },
      ],
      sounds: sound('thud', 0.1),
    },
    {
      line: 'left',
      by: 'boss',
      does: [
        {
          who: 'load',
          keys: [key(0.2, 1, { at: [-0.3, 0, 0] }), key(1, 2, { at: [0.24, 0, 0] }), key(2, 2.8, { at: [0, 0, 0] })],
        },
        {
          who: 'load',
          joint: 'whole',
          keys: [
            key(0.2, 1, { turn: [0, 50, -40] }),
            key(1, 2, { turn: [0, -60, 60] }),
            key(2, 2.8, { turn: [0, 0, 0] }),
          ],
        },
        {
          who: 'team',
          keys: [key(0.2, 1, { at: [-0.3, 0, 0] }), key(1, 2, { at: [0.24, 0, 0] }), key(2, 2.8, { at: [0, 0, 0] })],
        },
        { who: 'boss', joint: 'arm', ...beats(0.4, { turn: [0, 70, 30] }) },
        ...trips(),
      ],
      sounds: sound('steps', ...steps(0.2, 2.8, 0.3)),
    },
    {
      line: 'idea',
      does: [
        ...[0, 1, 2].map((n) => ({
          who: 'team',
          joint: `ant-${n}`,
          keys: [key(0.7 + n * 0.2, 0.95 + n * 0.2, { over: 0.1 })],
        })),
        { who: 'boss', keys: [key(1.4, 1.7, { over: 0.14 })] },
        { who: 'boss', feels: 'happy', t: 1.4 },
      ],
      sounds: [...sound('hop', 0.7, 0.9, 1.1), ...sound('chime', 1.4)],
    },
    {
      line: 'fits',
      by: 'boss',
      does: [
        { who: 'load', joint: 'whole', keys: [key(0.5, 0.55, { size: 0.01 })] },
        { who: 'load', joint: 'half', keys: [key(0.5, 0.55, { size: 1 }), key(1.3, 1.35, { size: 0.01 })] },
        { who: 'load', joint: 'crumb', keys: [key(1.3, 1.45, { size: 1, how: 'pop' })] },
        { who: 'load', keys: [key(1.35, 1.7, { at: [0, 0, 0] })] },
        ...[0, 1, 2].map((n) => ({
          who: 'team',
          joint: `belly-${n}`,
          keys: [key(0.55, 0.8, { size: 1.45, how: 'pop' }), key(1.35, 1.65, { size: 2, how: 'pop' })],
        })),
        { who: 'boss', joint: 'belly', keys: [key(1.35, 1.65, { size: 1.9, how: 'pop' })] },
        ...['one', 'two', 'three', 'four'].map((id, n) => ({
          who: 'crumbs',
          joint: id,
          keys: [
            key(0.5 + (n % 2) * 0.8, 0.5 + (n % 2) * 0.8, { at: [0, 0.5, 0] }),
            key(0.52 + (n % 2) * 0.8, 1 + (n % 2) * 0.8, { size: 1, at: [0, 0, 0], how: 'fall' }),
          ],
        })),
        { who: 'boss', feels: 'happy', t: 1.7 },
      ],
      sounds: sound('crunch', 0.4, 0.55, 1.2, 1.35),
    },
    {
      line: 'door',
      does: [
        { who: 'team', keys: [key(0.1, 1.1, { at: [0.42, 0, -0.2] }), key(1.1, 1.25, { at: [0.32, 0, -0.2] })] },
        { who: 'load', keys: [key(0.1, 1.1, { at: [0.42, 0, -0.2] }), key(1.1, 1.25, { at: [0.32, 0, -0.2] })] },
        ...trips(),
      ],
      sounds: [...sound('steps', 0.1, 0.5, 0.9), ...sound('thud', 1.1)],
    },
  ],
  asked: {
    does: [...gone('load', 'whole', 'half', 'crumb'), ...gone('crumbs', 'one', 'two', 'three', 'four')],
    // Three of them carry it, and the others steer.
    gone: { at: [X0, near(FLOOR + HIGH), -1.6], size: 0.86 },
    no: [
      falls,
      {
        line: 'no',
        by: 'boss',
        does: [
          { who: 'boss', joint: 'arm', ...beats(0.4, { turn: [0, 0, 50] }) },
          ...[0, 1, 2].map((n) => shakes('team', `ant-${n}`, n % 2 ? 24 : -24)),
        ],
      },
      {
        line: 'heard',
        by: 'boss',
        does: [
          { who: 'boss', keys: [key(0, 0.6, { at: [-0.12, 0, 0.3] })] },
          { who: 'team', keys: [key(0.2, 0.9, { at: [-0.1, 0, 0.16] })] },
          ...trips(),
        ],
        sounds: sound('steps', 0.1, 0.4, 0.7),
      },
    ],
    yes: [
      falls,
      {
        line: 'yes',
        by: 'boss',
        does: [
          { who: 'boss', joint: 'arm', ...beats(0.7, { turn: [0, 0, 50] }) },
          { who: 'boss', looks: [X0, -0.3, -1.6], t: 0.3 },
          shows(0.7),
          ...[0, 1, 2].map((n) => ({
            who: 'team',
            joint: `ant-${n}`,
            keys: [
              key(0.7, 0.85, { at: [0, -0.03, 0], size: 0.96 }),
              key(0.85, 1.2, { at: [0, 0, 0], size: 1, how: 'pop' }),
            ],
          })),
          { who: 'boss', looks: 'out', t: 2 },
        ],
        sounds: [...sound('pop', 0.7), ...sound('thud', 0.85)],
      },
      {
        line: 'why',
        by: 'boss',
        does: [
          trembles(0.8, 4),
          ...trips(),
          { who: 'boss', joint: 'arm', ...beats(0.5, { turn: [0, 0, 40] }) },
          { who: 'boss', feels: 'happy', t: 0.2 },
        ],
        sounds: sound('steps', 0.2, 0.6, 1),
      },
      {
        line: 'sorry',
        by: 'boss',
        does: [
          { who: 'team', keys: [key(0.2, 1.4, { at: [0.02, 0, 0.42], how: 'even' })] },
          { who: 'gone', keys: [key(0.2, 1.4, { at: [0.02, 0, 0.42], turn: [0, 0, 0], how: 'even' })] },
          ...trips(),
          { who: 'boss', joint: 'arm', ...beats(0.4, { turn: [0, 70, 30] }) },
        ],
        sounds: sound('steps', ...steps(0.2, 1.4, 0.3)),
      },
    ],
  },
});
