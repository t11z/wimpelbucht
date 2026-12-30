/* 6: G. Lühwurm shows what he can do, and then there is the matter of the fuse. */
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
  picture,
  plate,
  RAD,
  ring,
  rug,
  shakes,
  shows,
  sound,
  speaks,
  spot,
  trembles,
  turned,
} from '../puppets.mjs';
import { play, words } from '../shapes.mjs';

const skin = 'nut';
const coat = 'nut-deep';
const BOX = [1.14, 0.12, -2.45];

/** Glasses for somebody who shines. They sit on the nose, or up on the forehead. */
const glasses = joint(
  'glasses',
  [0, 0.21, 0.27],
  [
    ...[-0.125, 0.125].flatMap((x) => [
      board([0.21, 0.15, 0.035], 'ink', [x, 0, 0], { round: 0.055, edge: 0.012, fine: 6 }),
      // Whatever shines in them is not the sun.
      plate('M-0.05 -0.04L-0.015 -0.04L-0.055 0.03L-0.08 0.02Z', 0.006, 'dusk', [near(x + 0.01), 0.004, 0.019]),
    ]),
    board([0.08, 0.026, 0.03], 'ink', [0, 0.03, -0.004]),
    ...[-1, 1].map((s) => limb([s * 0.225, 0.02, -0.005], [s * 0.27, 0.03, -0.17], [0.012, 0.012], 'ink', 6)),
  ],
);
const up = { at: [0, 0.17, -0.055], turn: [-38, 0, 0] };
const down = { at: [0, 0, 0], turn: [0, 0, 0] };

/** What there is of him behind: two of them, and only one is there at a time. */
const belly = (id, tone, more) =>
  joint(
    id,
    [0, 0.42, 0.02],
    [
      ball([0.265, 0.275, 0.235], tone, [0, 0, 0], 26),
      ...[-0.13, 0.0, 0.13].map((y) =>
        ring(near(Math.sqrt(Math.max(0, 1 - (y / 0.275) ** 2)) * 0.262), 0.014, more, [0, y, 0], {
          turn: [90, 0, 0],
          scale: [1, 0.89, 1],
        }),
      ),
    ],
  );
/** A cover for a wing, from behind the shoulder. */
const cover = (s) => ({
  ...ball([0.13, 0.34, 0.07], 'tile', [s * 0.215, 0.55, -0.13], 18),
  turn: [8, s * 24, s * 14],
});

/** How far behind the hole the wall is, so far from its middle. */
const wallAt = (far) =>
  far < 0.9 ? -3.6 + far * 0.08 : far < 1.8 ? -3.53 + (far - 0.9) * 0.4 : -3.17 + (far - 1.8) * 1.4;
const DOTS = Array.from({ length: 24 }, (_, n) => {
  const turn = n * 137.5 * RAD;
  const far = 0.5 + 0.33 * Math.sqrt(n);
  return [
    near(Math.sin(turn) * far),
    near(Math.cos(turn) * far * 0.92),
    near(wallAt(far) + 0.03),
    0.045 + (n % 3) * 0.016,
  ];
});
const cools = { who: 'glow', joint: 'head', ...beats(1.6, { turn: [6, 0, 0] }) };
const shines = (begins, on) => [
  { who: 'glow', joint: 'lit', keys: [key(begins, begins + 0.06, { size: on ? 1 : 0.01 })] },
  { who: 'glow', shines: on, t: begins },
];
/** He takes them off for whoever has a question. */
const blinks = {
  line: 'asks',
  does: [
    { who: 'glow', joint: 'glasses', keys: [key(0.3, 0.55, up)] },
    { who: 'glow', feels: 'amazed', t: 0.3 },
  ],
  sounds: sound('click', 0.4),
};
const turns = { joint: 'mirror', ...beats(7, { turn: [0, 180, 0] }, { turn: [0, 360, 0] }) };

play('glowworm', {
  set: {
    walls: [
      ...hollow('dusk-deep', { floor: ['bat-wing', 'dusk'] }),
      ...rug([0, FLOOR, -1.5], [0.92, 0.5], 'berry', 'rose'),
      // His great example
      picture([-0.72, 0.52, -2.76], [0.74, 0.62], 'brass', 'glass', [
        ball([0.13, 0.13, 0.02], 'brass', [0, 0.02, 0.036], 20),
        ...Array.from({ length: 9 }, (_, n) => {
          const a = (n / 9) * Math.PI * 2;
          return board(
            [0.026, 0.08, 0.014],
            'brass',
            [near(Math.sin(a) * 0.19), near(0.02 + Math.cos(a) * 0.19), 0.036],
            {
              turn: [0, 0, near(-a / RAD, 1)],
            },
          );
        }),
      ]),
      board([0.6, 0.15, 0.03], 'cut', [-0.72, 0.09, -2.76]),
      words('Mein Vorbild', [0.54, 0.11], 0.085, 'ink', [-0.72, 0.09, -2.74]),
      hose(
        [
          [BOX[0], BOX[1] - 0.3, -2.5],
          [BOX[0] - 0.04, -0.6, -2.52],
          [0.4, FLOOR + 0.06, -2.5],
          [-0.7, FLOOR + 0.03, -2.45],
          [-1.12, FLOOR + 0.03, -2.2],
        ],
        0.017,
        'ink',
        { fine: 6, rows: 30 },
      ),
      // The box with the fuses, and it is said to be a good one.
      group(BOX, [
        board([0.52, 0.62, 0.16], 'stone', [0, 0, 0], { round: 0.04 }),
        plate('M0.05 -0.13L-0.08 0.03L0 0.03L-0.05 0.14L0.08 -0.03L0.01 -0.03Z', 0.012, 'brass', [0, 0.14, 0.084]),
        ...[-0.14, 0, 0.14].map((x) => board([0.08, 0.16, 0.04], 'fold', [x, -0.13, 0.08])),
      ]),
      limb([0.6, 1.13, -1.95], [0.6, 2.3, -1.95], [0.01, 0.01], 'stone', 6),
    ],
    parts: [
      joint(
        'switch',
        [near(BOX[0] + 0.14), near(BOX[1] - 0.13), near(BOX[2] + 0.1)],
        [board([0.05, 0.08, 0.05], 'berry', [0, 0.02, 0.01])],
      ),
      joint(
        'puff',
        [BOX[0] - 0.05, BOX[1] + 0.1, near(BOX[2] + 0.3)],
        [
          [0, 0, 0.15],
          [0.15, 0.08, 0.11],
          [-0.14, 0.07, 0.12],
          [0.03, 0.17, 0.12],
        ].map(([x, y, r]) => ball(r, 'fluff', [x, y, 0], 14)),
      ),
      // The bulb in this one is gone.
      joint(
        'lamp',
        [-1.14, FLOOR, -2.1],
        [
          turned(
            [
              [0.2, 0],
              [0.2, 0.02],
              [0.03, 0.05],
              [0.018, 0.08],
              [0.018, 1.08],
              [0, 1.08],
            ],
            'brass',
            [0, 0, 0],
            { fine: 16 },
          ),
          turned(
            [
              [0.27, 0.98],
              [0.13, 1.28],
              [0, 1.28],
            ],
            'teal',
          ),
          ball(0.075, 'bat-wing', [0, 1.0, 0], 14),
        ],
      ),
      // A ball of mirrors
      joint(
        'mirror',
        [0.6, 0.95, -1.95],
        [
          ball(0.19, 'stone', [0, 0, 0], 18),
          ...Array.from({ length: 26 }, (_, n) => {
            const y = 1 - ((n + 0.5) / 26) * 2;
            const r = Math.sqrt(1 - y * y);
            const a = n * 137.5 * RAD;
            return {
              ...board([0.062, 0.062, 0.012], n % 4 ? 'glass' : 'white', [
                near(Math.sin(a) * r * 0.19),
                near(y * 0.19),
                near(Math.cos(a) * r * 0.19),
              ]),
              turn: [near((-Math.asin(y) * 180) / Math.PI, 1), near((a / RAD) % 360, 1), 0],
            };
          }),
        ],
      ),
      joint(
        'sparks',
        [0, 0.25, -3.5],
        DOTS.map(([x, y, z, r]) => spot([near(r), near(r), 0.006], 'spark', [x, y, near(z + 3.5)], 10)),
      ),
    ],
  },
  cast: {
    glow: {
      at: [0, FLOOR, -1.45],
      voice: { pitch: 195, pace: 0.85, timbre: 'warm' },
      lamps: [{ at: [0, 0.45, 0.35], r: 2.6 }],
      parts: [
        ...[-0.1, 0.1].flatMap((x) => [
          limb([x, 0.05, 0], [x, 0.22, 0], [0.045, 0.05], coat, 10),
          ball([0.08, 0.045, 0.11], coat, [near(x * 1.15), 0.045, 0.04], 14),
        ]),
        belly('dim', 'wax', 'cream-deep'),
        joint('lit', [0, 0.42, 0.02], [ball([0.272, 0.282, 0.242], 'firefly', [0, 0, 0], 26)]),
        cover(-1),
        cover(1),
        ball([0.2, 0.17, 0.165], coat, [0, 0.74, 0], 20),
        // A chain, and what hangs from it
        ring(0.125, 0.018, 'brass', [0, 0.82, 0.075], { turn: [62, 0, 0] }),
        ball([0.034, 0.042, 0.03], 'brass', [0, 0.72, 0.185], 12),
        joint(
          'arm',
          [0.17, 0.78, 0.03],
          [limb([0, 0, 0], [0.2, -0.1, 0.09], [0.042, 0.036], coat, 10), ball(0.047, skin, [0.21, -0.105, 0.1], 12)],
        ),
        limb([-0.17, 0.78, 0.03], [-0.3, 0.6, 0.1], [0.042, 0.036], coat, 10),
        limb([-0.3, 0.6, 0.1], [-0.2, 0.54, 0.2], [0.036, 0.034], coat, 10),
        ball(0.047, skin, [-0.19, 0.54, 0.21], 12),
        joint(
          'head',
          [0, 0.88, 0.01],
          [
            ball([0.29, 0.26, 0.25], skin, [0, 0.17, 0.02], 28),
            ...eyes([0, 0.21, 0.222], 0.25, 0.095, skin),
            ...cheeks([0, 0.085, 0.23], 0.38, 0.05),
            mouth([0, 0.06, 0.255], [0.105, 0.062], skin, { tilt: -14, teeth: [0.03] }),
            glasses,
            // It took him a while in front of the mirror.
            ...[
              [-0.11, 0.41, 0.08, 0.1],
              [0.02, 0.45, 0.1, 0.115],
              [0.13, 0.42, 0.09, 0.085],
              [0.05, 0.4, -0.03, 0.12],
            ].map(([x, y, z, r]) => ball([r, near(r * 0.72), r], 'ink', [x, y, z], 14)),
            ...[-1, 1].flatMap((s) => [
              hose(
                [
                  [s * 0.15, 0.38, 0],
                  [s * 0.26, 0.55, 0.03],
                  [s * 0.4, 0.58, 0.06],
                ],
                [0.016, 0.014, 0.011],
                coat,
                { fine: 7, rows: 10 },
              ),
              ball(0.03, 'brass', [s * 0.41, 0.58, 0.06], 10),
            ]),
          ],
        ),
      ],
      moves: [...looks(0.095), speaks(0.06), { joint: 'head', does: 'sway', turn: [0, 6, 3] }],
    },
  },
  dark: {
    line: 'dark',
    make: 'click',
    every: 1.5,
    does: [
      ...gone(null, 'puff', 'sparks'),
      ...gone('glow', 'lit'),
      { who: 'glow', joint: 'glasses', keys: [key(0, 0, up)] },
    ],
  },
  beats: [
    {
      line: 'glasses',
      does: [
        { who: 'glow', feels: 'amazed', t: 0 },
        { who: 'glow', joint: 'glasses', keys: [key(0.55, 0.75, { ...down, how: 'fall' })] },
        { who: 'glow', feels: 'happy', t: 1.1 },
      ],
      sounds: sound('click', 0.72),
    },
    {
      line: 'nice',
      by: 'glow',
      does: [
        // He looks over the rim of them.
        {
          who: 'glow',
          joint: 'glasses',
          keys: [key(0.2, 0.5, { at: [0, -0.075, 0.025], turn: [10, 0, 0] }), key(2, 2.2, down)],
        },
        { who: 'glow', joint: 'head', keys: [key(0.2, 0.5, { turn: [8, 0, 0] }), key(2, 2.2, { turn: [0, 0, 0] })] },
      ],
    },
    {
      line: 'one',
      by: 'glow',
      light: 1.15,
      does: [
        {
          who: 'glow',
          joint: 'arm',
          keys: [key(0.4, 0.7, { turn: [0, 0, 70] }), key(0.95, 1.05, { turn: [0, 0, 30] })],
        },
        { who: 'glow', keys: [key(0.95, 1.1, { over: 0.05 })] },
        ...shines(1, true),
      ],
      sounds: sound('click', 1),
    },
    {
      line: 'two',
      by: 'glow',
      light: 1.55,
      does: [
        { who: 'glow', joint: 'arm', keys: [key(0, 0.3, { turn: [0, 0, 105] })] },
        { who: 'glow', joint: 'lit', ...beats(0.24, { size: 1.09 }, { size: 1 }) },
        cools,
        turns,
        {
          joint: 'sparks',
          keys: [key(0.25, 0.7, { size: 1, how: 'pop' }), key(0.7, 9, { turn: [0, 0, 60], how: 'even' })],
        },
        { joint: 'lamp', ...beats(0.24, { turn: [0, 0, 1.6] }, { turn: [0, 0, -1.6] }) },
      ],
      sounds: [...sound('buzz', 0, 0.7, 1.4), ...sound('chime', 0.3)],
      long: 1.8,
    },
    {
      line: 'fuse',
      by: 'glow',
      light: 0.16,
      does: [
        ...gone(null, 'sparks'),
        ...shines(0, false),
        { joint: 'switch', keys: [key(0, 0.05, { at: [0, -0.07, 0], turn: [50, 0, 0] })] },
        {
          joint: 'puff',
          keys: [
            key(0.02, 0.3, { size: 1, how: 'pop' }),
            key(0.3, 1.9, { size: 1.5, at: [0, 0.6, 0] }),
            key(1.9, 2.1, { size: 0.01 }),
          ],
        },
        { joint: 'lamp', keys: [key(0, 0.2, { turn: [0, 0, 0] })] },
        { who: 'glow', joint: 'arm', keys: [key(0.3, 0.8, { turn: [0, 0, 0] })] },
        { who: 'glow', joint: 'glasses', keys: [key(0.5, 0.8, up)] },
        { who: 'glow', feels: 'amazed', t: 0.5 },
      ],
      sounds: [...sound('pop', 0), ...sound('puff', 0.1)],
    },
    {
      line: 'cosy',
      light: 0.1,
      does: [
        { who: 'glow', joint: 'lit', keys: [key(0.3, 0.9, { size: 1 })] },
        { who: 'glow', shines: true, t: 0.4 },
        { who: 'glow', feels: 'happy', t: 0.9 },
      ],
    },
  ],
  asked: {
    does: [...gone(null, 'puff', 'sparks'), ...gone('glow', 'lit')],
    gone: { at: [0.72, FLOOR, -1.34], size: 0.74 },
    no: [
      blinks,
      {
        line: 'no',
        by: 'glow',
        light: 1.2,
        does: [shakes('glow', 'head'), ...shines(0.9, true), { who: 'glow', keys: [key(0.9, 1.1, { over: 0.05 })] }],
        sounds: sound('click', 0.9),
      },
      {
        line: 'heard',
        by: 'glow',
        light: 1.2,
        does: [
          { who: 'glow', keys: [key(0, 0.7, { at: [0, 0, 0.3], turn: [5, 0, 0] })] },
          { who: 'glow', joint: 'arm', keys: [key(0.2, 0.6, { turn: [0, 0, 60] })] },
        ],
      },
    ],
    yes: [
      blinks,
      {
        line: 'yes',
        by: 'glow',
        does: [
          { who: 'glow', keys: [key(0, 0.7, { at: [-0.2, 0, 0], turn: [0, 10, 0] })] },
          { who: 'glow', looks: [0.8, -0.7, -1.3], t: 0.3 },
          shows(0.7),
          { who: 'glow', looks: 'out', t: 2 },
        ],
        sounds: sound('pop', 0.7),
      },
      {
        // Now everybody can see it.
        line: 'why',
        by: 'glow',
        light: 1.2,
        does: [
          ...shines(0.3, true),
          trembles(1.3),
          { who: 'glow', joint: 'arm', keys: [key(0.2, 0.6, { turn: [0, 0, 40] })] },
          { who: 'glow', feels: 'happy', t: 0.4 },
        ],
        sounds: sound('click', 0.3),
      },
      {
        line: 'sorry',
        by: 'glow',
        light: 1.2,
        does: [
          { who: 'gone', keys: [key(0.2, 0.9, { at: [-0.2, 0.1, 0.44], turn: [0, 0, 0] })] },
          { who: 'glow', joint: 'arm', ...beats(0.6, { turn: [0, 0, 80] }, { turn: [0, 0, 40] }) },
        ],
        sounds: sound('hop', 0.3),
      },
    ],
  },
});
