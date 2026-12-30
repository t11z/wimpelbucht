/* 7: S. Chnecke is moving in. Whoever comes back after a few days sees that she has got on. */
import {
  ball,
  board,
  cheeks,
  eye,
  FLOOR,
  group,
  hollow,
  hose,
  joint,
  key,
  limb,
  looks,
  mouth,
  near,
  picture,
  rug,
  shakes,
  shows,
  sound,
  speaks,
  trembles,
  turned,
} from '../puppets.mjs';
import { play } from '../shapes.mjs';

const skin = 'mint';
/** From one end of the hall to the other in so many days, and then there are three on which she is in. */
const [FROM, WAY, DAYS] = [-1.42, 1.62, 25];
const HERE = [near(FROM + WAY), FLOOR, -1.6];

const wire = (path, r, tone) => ({
  shape: 'sweep',
  path: path.map((p) => p.map((v) => near(v))),
  r,
  fine: 5,
  rows: (path.length - 1) * 2,
  open: true,
  tone,
});
/** One tube, wound up. */
const shell = (() => {
  const many = 46;
  const at = (k) => {
    const a = k * 2.55 * Math.PI * 2;
    const far = 0.31 * Math.exp(-0.165 * a);
    return { a, far };
  };
  const path = Array.from({ length: many }, (_, n) => {
    const { a, far } = at(n / (many - 1));
    // It opens to the front and at the bottom.
    const turn = a - Math.PI * 0.42;
    return [Math.cos(turn) * far, Math.sin(turn) * far, 0.012 * a];
  });
  const r = Array.from({ length: 12 }, (_, n) => near(at(n / 11).far * 0.53 + 0.004));
  return [hose(path, r, 'tile', { fine: 16, rows: 92 })];
})();
const SHELL = [-0.1, 0.5, 0];

/** Her whole household, tied on. */
const luggage = joint(
  'load',
  [near(SHELL[0] - 0.02), 0.94, 0],
  [
    board([0.62, 0.05, 0.36], 'post', [0, 0.02, 0]),
    board([0.36, 0.28, 0.28], 'plank', [-0.1, 0.19, 0], { round: 0.015 }),
    board([0.37, 0.05, 0.285], 'plank-warm', [-0.1, 0.21, 0.001], { round: 0.01 }),
    board([0.2, 0.15, 0.26], 'teal', [0.19, 0.125, 0], { round: 0.03 }),
    board([0.07, 0.03, 0.05], 'brass', [0.19, 0.215, 0]),
    // A lamp, in case it gets dark before she is there.
    limb([-0.18, 0.33, -0.02], [-0.18, 0.66, -0.02], [0.013, 0.013], 'brass', 6),
    turned(
      [
        [0.13, 0.6],
        [0.06, 0.76],
        [0, 0.76],
      ],
      'rose',
      [-0.18, 0, -0.02],
      { fine: 18 },
    ),
    // A plant that was a seed when she set out.
    turned(
      [
        [0, 0.33],
        [0.05, 0.33],
        [0.068, 0.43],
        [0, 0.43],
      ],
      'tile-warm',
      [0.02, 0, 0.03],
      { fine: 14 },
    ),
    ...[
      [-0.05, 0.13, 20],
      [0.02, 0.2, -4],
      [0.09, 0.12, -28],
    ].map(([x, long, turn]) => ({
      ...ball([0.03, near(long * 0.62), 0.02], 'leaf', [near(0.02 + x), near(0.43 + long * 0.55), 0.03], 10),
      turn: [0, 0, turn],
    })),
    // Somebody has had the time to spin something between them.
    ...[0, 1, 2].map((n) =>
      wire(
        [
          [-0.17, 0.4 + n * 0.07, 0.0],
          [-0.09, 0.38 + n * 0.05, 0.02],
          [-0.02, 0.41 + n * 0.04, 0.03],
        ],
        0.003,
        'white',
      ),
    ),
    wire(
      [
        [-0.17, 0.4, 0],
        [-0.06, 0.52, 0.02],
      ],
      0.003,
      'white',
    ),
    // Two ropes, all the way around
    ...[-0.2, 0.02].map((x) =>
      hose(
        [
          [x, 0.345, 0.15],
          [x, 0.1, 0.19],
          [x, -0.3, 0.2],
          [x, -0.62, 0.13],
        ],
        0.014,
        'rope',
        { fine: 6, rows: 14 },
      ),
    ),
  ],
);
/** Parts of her that are there with luggage and without it. */
const body = [
  hose(
    [
      [-0.74, 0.03, 0],
      [-0.42, 0.07, 0],
      [0, 0.09, 0],
      [0.34, 0.1, 0],
      [0.5, 0.24, 0],
      [0.55, 0.48, 0.01],
    ],
    [0.02, 0.09, 0.13, 0.145, 0.125, 0.115],
    skin,
    { fine: 18, rows: 34 },
  ),
  // Where she touches the floor
  ball([0.62, 0.035, 0.16], 'cream', [-0.12, 0.02, 0.012], 24),
  group(SHELL, shell),
  joint(
    'head',
    [0.56, 0.5, 0.02],
    [
      group(
        [0, 0, 0],
        [
          ball([0.2, 0.17, 0.17], skin, [0, 0.1, 0], 26),
          ...cheeks([0, 0.065, 0.135], 0.29, 0.042),
          mouth([0, 0.055, 0.158], [0.075, 0.05], skin, { tilt: -14 }),
          ...[
            ['eye-a', -0.105, 0.42],
            ['eye-b', 0.105, 0.47],
          ].flatMap(([id, x, y]) => [
            limb([near(x * 0.6), 0.2, 0.01], [x, near(y - 0.05), 0.02], [0.036, 0.032], skin, 10),
            ball(0.088, skin, [x, y, 0.0], 18),
            ...eye(id, [x, y, 0.048], 0.076, skin),
          ]),
          ...[-0.07, 0.07].map((x) => limb([x, -0.02, 0.14], [near(x * 1.5), -0.06, 0.19], [0.017, 0.015], skin, 7)),
        ],
        { turn: 24 },
      ),
    ],
  ),
];
const moves = [...looks(0.076), speaks(0.05), { joint: 'head', does: 'sway', turn: [0, 5, 3] }];
const voice = { pitch: 330, pace: 0.55, timbre: 'soft' };

/* The hall. Every day since then has been written on the wall. */
const tally = Array.from({ length: 5 }, (_, n) => {
  const [x, y] = [-0.98 + (n % 3) * 0.36, 0.62 - Math.floor(n / 3) * 0.27];
  return [
    ...[0, 1, 2, 3].map((k) =>
      wire(
        [
          [x + k * 0.055, y - 0.075, -2.735],
          [x + k * 0.055 + 0.008, y + 0.075, -2.735],
        ],
        0.009,
        'ink',
      ),
    ),
    ...(n < 4
      ? [
          wire(
            [
              [x - 0.035, y - 0.045, -2.73],
              [x + 0.2, y + 0.045, -2.73],
            ],
            0.009,
            'ink',
          ),
        ]
      : []),
  ];
}).flat();
const hall = [
  ...hollow('cream-deep', { floor: ['plank-warm', 'plank'] }),
  board([5.2, 3.6, 0.1], 'cream', [0, 0.1, -2.8], { round: 0 }),
  ...Array.from({ length: 9 }, (_, n) =>
    board([0.13, 2.6, 0.02], 'rose-light', [near(-2.1 + n * 0.525), 0.4, -2.745], { round: 0 }),
  ),
  board([5.2, 0.16, 0.05], 'white', [0, near(FLOOR + 0.08), -2.73], { round: 0 }),
  // This is where she wants to go.
  ...rug([0.42, FLOOR, -1.72], [0.86, 0.42], 'teal', 'tile-blue'),
];
/** What she has left behind on the floor. */
const trail = {
  shape: 'band',
  path: [
    [-0.55, 0.012, 0],
    [-0.9, 0.012, 0.012],
    [-1.4, 0.012, -0.02],
    [-2.1, 0.012, 0.02],
    [-3, 0.012, 0],
  ],
  wide: 0.24,
  thick: 0.008,
  across: [0, 0, 1],
  fine: 6,
  rows: 24,
  tone: 'glass',
};
const days = { every: 28, keys: [key(0, DAYS, { at: [WAY, 0, 0], how: 'even' })] };
/** So far she has got by the end of a beat. Nobody sees her move, but she does. */
const crawls = (seconds, x) => ({
  who: 'snail',
  joint: 'all',
  keys: [key(0, seconds, { at: [x, 0, 0], how: 'even' })],
});

/** She has something with her, and whoever asks has to wait for the answer a little. */
const turnsTo = {
  line: 'asks',
  does: [
    { who: 'snail', joint: 'head', keys: [key(0.4, 2.2, { turn: [0, 0, 8] })] },
    { who: 'snail', feels: 'amazed', t: 2 },
  ],
  sounds: sound('squeak', 0.8),
};
const asked = {
  does: [],
  // She pushes it along, so it is where she is.
  gone: { at: [0.66, 0.012, 0.5], size: 0.52, on: 'snail' },
  no: [
    turnsTo,
    { line: 'no', by: 'snail', does: [shakes('snail', 'head', 12)] },
    {
      line: 'heard',
      by: 'snail',
      does: [{ who: 'snail', joint: 'head', keys: [key(0, 1, { at: [0.04, -0.06, 0.12], turn: [10, 0, -6] })] }],
    },
  ],
  yes: [
    turnsTo,
    {
      line: 'yes',
      by: 'snail',
      does: [
        shows(0.8),
        { who: 'snail', joint: 'head', keys: [key(0, 0.7, { at: [-0.04, 0.02, 0], turn: [0, 0, 6] })] },
      ],
      sounds: sound('pop', 0.8),
    },
    {
      line: 'why',
      by: 'snail',
      does: [trembles(2.2, 4), { who: 'snail', feels: 'happy', t: 0.4 }],
    },
    {
      line: 'sorry',
      by: 'snail',
      does: [
        // That is as fast as she gets.
        { who: 'gone', keys: [key(0.2, 3.4, { at: [0.08, 0, 0.16], turn: [0, 0, 0], how: 'even' })] },
        { who: 'snail', joint: 'head', keys: [key(0, 3, { at: [0.05, -0.05, 0.08], turn: [6, 0, -6], how: 'even' })] },
      ],
      sounds: sound('squeak', 0.4, 1.8),
    },
  ],
};

play('snail', {
  set: {
    walls: [...hall, ...tally],
    parts: [
      // A nail, and nothing hangs from it so far.
      ball(0.026, 'brass', [0.78, 0.6, -2.7], 10),
      // The door she has come in by has fallen shut meanwhile.
      ...[
        board([0.05, 1.5, 0.75], 'post', [-2.02, near(FLOOR + 0.75), -1.75]),
        ball(0.035, 'brass', [-1.96, -0.35, -1.5], 10),
      ],
    ],
  },
  cast: {
    snail: {
      at: [FROM, FLOOR, HERE[2]],
      voice,
      days,
      parts: [joint('all', [0, 0, 0], [...body, luggage, trail])],
      moves: [...moves, { joint: 'load', does: 'sway', turn: [0, 0, 1.5] }],
    },
    crumb: {
      at: [near(FROM + 0.5), FLOOR, near(HERE[2] + 0.24)],
      days,
      parts: [
        ball([0.05, 0.03, 0.036], 'cookie', [0, 0.026, 0], 10),
        ball([0.018, 0.012, 0.014], 'cookie', [0.09, 0.012, 0.03], 6),
      ],
    },
  },
  dark: { line: 'dark' },
  beats: [
    { line: 'moves', does: [crawls(2, 0.012)] },
    {
      line: 'since',
      does: [
        crawls(2, 0.024),
        { who: 'snail', looks: [-0.7, 0.5, -2.7], t: 0.2 },
        { who: 'snail', looks: 'out', t: 2 },
      ],
    },
    { line: 'soon', by: 'snail', does: [crawls(2, 0.036), { who: 'snail', feels: 'happy', t: 0.1 }] },
    {
      line: 'crumb',
      does: [
        crawls(4, 0.1),
        { who: 'snail', looks: [near(HERE[0]), -0.6, 0.5], t: 0.3 },
        { who: 'snail', looks: 'out', t: 3.4 },
      ],
      sounds: sound('squeak', 1.6),
    },
    { line: 'later', does: [crawls(3, 0.118)] },
  ],
  asked,
});

play('snail-home', {
  set: {
    walls: [...hall, ...tally],
    parts: [
      // All of it is where it belongs.
      picture([0.78, 0.46, -2.7], [0.42, 0.34], 'cut', 'glass', [
        ball([0.1, 0.07, 0.012], 'leaf', [0, -0.05, 0.036], 14),
        ball([0.04, 0.04, 0.012], 'brass', [0.09, 0.07, 0.036], 10),
      ]),
      group(
        [1.36, FLOOR, -2.4],
        [
          board([0.42, 0.34, 0.34], 'plank', [0, 0.17, 0], { round: 0.015 }),
          board([0.43, 0.05, 0.345], 'plank-warm', [0, 0.19, 0.001], { round: 0.01 }),
          limb([-0.05, 0.34, 0], [-0.05, 0.72, 0], [0.013, 0.013], 'brass', 6),
          turned(
            [
              [0.15, 0.66],
              [0.07, 0.84],
              [0, 0.84],
            ],
            'rose',
            [-0.05, 0, 0],
            { fine: 18 },
          ),
          ball(0.05, 'firefly', [-0.05, 0.7, 0], 12),
        ],
        { turn: -14 },
      ),
      board([0.05, 1.5, 0.75], 'post', [-2.02, near(FLOOR + 0.75), -1.75]),
    ],
    lamps: [{ at: [1.3, -0.3, -2.15], r: 1.6 }],
  },
  cast: {
    snail: {
      at: HERE,
      voice,
      parts: [joint('all', [0, 0, 0], [...body, trail])],
      moves,
    },
  },
  dark: { line: 'dark-home' },
  beats: [
    {
      line: 'here',
      by: 'snail',
      does: [
        { who: 'snail', feels: 'happy', t: 0.1 },
        { shines: true, t: 0 },
      ],
    },
    {
      line: 'again',
      by: 'snail',
      does: [
        { who: 'snail', looks: [1, 0.2, -2.4], t: 0.1 },
        { who: 'snail', looks: 'out', t: 1.5 },
        // Off she goes.
        { who: 'snail', joint: 'all', keys: [key(1.5, 5, { turn: [0, 9, 0], how: 'even' })] },
      ],
    },
  ],
  asked: { ...asked, gone: { ...asked.gone, at: [0.2, 0.012, 0.52] } },
});
