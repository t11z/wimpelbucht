/* 2: M. Otte falls in love. */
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
  ring,
  rug,
  shows,
  sound,
  speaks,
  spot,
  trembles,
} from '../puppets.mjs';
import { play } from '../shapes.mjs';

const skin = 'fluff';
/** Right beside the hole, where somebody holds up the light. */
const LIGHT = [0.9, 0.35, 0.4];
const wing = (id, s) =>
  joint(
    id,
    [s * 0.1, 0.12, -0.1],
    [
      group(
        [0, 0, 0],
        [
          plate('M0 0.06C0.1 -0.42 0.62 -0.62 0.78 -0.36C0.84 -0.2 0.56 0.04 0.06 0.12Z', 0.03, 'wing', [0, 0, 0]),
          plate(
            'M0.02 0.02C0.3 0.02 0.56 0.16 0.5 0.38C0.42 0.56 0.14 0.42 0.02 0.12Z',
            0.03,
            'wing-deep',
            [0, 0, -0.03],
          ),
          spot([0.11, 0.1, 0.012], 'cream', [0.5, 0.26, 0.016]),
          spot([0.055, 0.05, 0.012], 'berry', [0.5, 0.26, 0.026], 12),
          spot([0.06, 0.07, 0.012], 'cream', [0.33, -0.24, -0.012], 12),
        ],
        { scale: [s, 1, 1] },
      ),
    ],
  );
const flaps = (seconds, far = 46) => [
  { who: 'moth', joint: 'wing-l', ...beats(seconds, { turn: [0, far, 0] }) },
  { who: 'moth', joint: 'wing-r', ...beats(seconds, { turn: [0, -far, 0] }) },
];
const hovers = (at, back) => ({ who: 'moth', ...beats(1.6, { at }, { at: back }) });
/** Somebody asks her something, and she looks at the light. */
const listens = {
  line: 'asks',
  does: [{ who: 'moth', keys: [key(0, 0.7, { at: [0.1, 0.08, 0.15] })], feels: 'amazed', t: 0.3 }, ...flaps(0.5)],
};
const barbs = (s) =>
  [0.3, 0.48, 0.66, 0.84].flatMap((k) => {
    const at = [s * (0.08 + 0.2 * k), 0.24 + 0.34 * k - 0.06 * k * k, 0.04];
    return [
      limb(at, [near(at[0] + s * 0.1), near(at[1] - 0.005), 0.05], [0.012, 0.008], 'wing-deep', 6),
      limb(at, [near(at[0] - s * 0.02), near(at[1] + 0.1), 0.05], [0.012, 0.008], 'wing-deep', 6),
    ];
  });
play('moth', {
  set: {
    walls: [
      ...hollow('rose', { floor: ['plank-pale', 'cream'] }),
      ...rug([0, FLOOR, -1.7], [0.95, 0.5], 'berry', 'rose-light'),
      // A line from wall to wall
      hose(
        [
          [-2.1, 0.86, -2.5],
          [0, 0.68, -2.6],
          [2.1, 0.9, -2.5],
        ],
        0.014,
        'rope',
        { fine: 6, rows: 20 },
      ),
    ],
    parts: [
      // It was like that already.
      joint(
        'pullover',
        [-0.92, 0.72, -2.54],
        [
          plate(
            'M-0.2 0L0.2 0L0.52 0.3L0.38 0.44L0.25 0.33L0.25 0.86L-0.25 0.86L-0.25 0.33L-0.38 0.44L-0.52 0.3Z',
            0.07,
            'teal',
            [0, 0, 0],
          ),
          board([0.5, 0.07, 0.085], 'cream', [0, -0.62, 0]),
          spot([0.075, 0.09, 0.02], 'gape', [-0.09, -0.27, 0.035]),
          spot([0.05, 0.045, 0.02], 'gape', [0.12, -0.42, 0.035]),
          spot([0.04, 0.045, 0.02], 'gape', [0.32, -0.27, 0.035]),
          spot([0.06, 0.05, 0.02], 'gape', [-0.13, -0.73, 0.035]),
          ...[-0.13, 0.13].map((x) => board([0.035, 0.13, 0.05], 'cut', [x, 0.01, 0.02])),
        ],
      ),
      joint(
        'sock',
        [0.86, 0.75, -2.54],
        [
          plate(
            'M-0.09 0L0.09 0L0.09 0.34L0.26 0.42Q0.3 0.56 0.14 0.56L0 0.52Q-0.09 0.48 -0.09 0.36Z',
            0.06,
            'brass',
            [0, 0, 0],
          ),
          spot([0.05, 0.045, 0.02], 'gape', [0.04, -0.42, 0.03]),
          board([0.035, 0.13, 0.05], 'cut', [0, 0.01, 0.02]),
        ],
      ),
      // A bed with a pillow, and a mirror with a heart.
      group(
        [1.12, FLOOR, -2.1],
        [
          board([0.75, 0.2, 1.1], 'white', [0, 0.26, 0], { round: 0.08 }),
          board([0.78, 0.12, 0.72], 'wing', [0, 0.38, 0.16], { round: 0.06, edge: 0.04 }),
          ball([0.24, 0.08, 0.16], 'white', [0, 0.42, -0.36], 18),
          ...[-0.3, 0.3].flatMap((x) => [-0.48, 0.48].map((z) => ball(0.06, 'cut', [x, 0.09, z], 10))),
        ],
        { turn: -16 },
      ),
    ],
    moves: [
      { joint: 'pullover', does: 'sway', turn: [0, 0, 3] },
      { joint: 'sock', does: 'sway', turn: [0, 0, -5] },
    ],
  },
  cast: {
    moth: {
      at: [0, -0.32, -1.45],
      voice: { pitch: 620, pace: 1, timbre: 'soft' },
      looks: LIGHT,
      parts: [
        ball([0.17, 0.34, 0.15], 'cream', [0, -0.16, -0.02], 20),
        ...[-0.08, -0.22, -0.35].map((y) =>
          ring(near(0.168 - Math.abs(y + 0.16) * 0.2), 0.016, 'wing-deep', [0, y, -0.02], {
            turn: [90, 0, 0],
            scale: [1, 0.88, 1],
          }),
        ),
        // A collar of fur
        ...Array.from({ length: 9 }, (_, n) => {
          const a = (n / 9) * Math.PI * 2;
          return ball(0.092, skin, [near(Math.sin(a) * 0.15), 0.12, near(Math.cos(a) * 0.12)], 12);
        }),
        wing('wing-l', -1),
        wing('wing-r', 1),
        joint(
          'head',
          [0, 0.18, 0.02],
          [
            ball([0.27, 0.24, 0.23], skin, [0, 0.16, 0], 26),
            ...eyes([0, 0.18, 0.18], 0.24, 0.112, skin),
            ...cheeks([0, 0.055, 0.2], 0.34, 0.05),
            mouth([0, 0.03, 0.222], [0.06, 0.045], skin, { tilt: -14 }),
            ...[-1, 1].flatMap((s) => [
              hose(
                [
                  [s * 0.08, 0.3, 0.02],
                  [s * 0.17, 0.46, 0.04],
                  [s * 0.3, 0.56, 0.05],
                ],
                [0.018, 0.014, 0.01],
                'wing-deep',
                { fine: 7, rows: 10 },
              ),
              ...barbs(s),
            ]),
          ],
        ),
        joint(
          'hand',
          [0.15, 0.02, 0.1],
          [
            limb([0, 0, 0], [0.13, -0.08, 0.06], [0.03, 0.026], 'cream', 8),
            ball(0.036, skin, [0.14, -0.085, 0.065], 10),
          ],
        ),
        limb([-0.15, 0.02, 0.1], [-0.04, -0.1, 0.16], [0.03, 0.026], 'cream', 8),
      ],
      moves: [...looks(0.112), speaks(0.045), { joint: 'head', does: 'sway', turn: [0, 6, 6] }],
    },
    hearts: {
      at: [0, 0.2, -1.2],
      parts: [
        joint(
          'heart',
          [0, 0, 0],
          [
            plate(
              'M0 0.16C-0.2 0 -0.13 -0.13 -0.05 -0.11C-0.02 -0.1 0 -0.07 0 -0.05C0 -0.07 0.02 -0.1 0.05 -0.11C0.13 -0.13 0.2 0 0 0.16Z',
              0.03,
              'berry',
              [0, 0, 0],
            ),
          ],
        ),
        joint(
          'small',
          [0.26, -0.12, 0.05],
          [
            plate(
              'M0 0.1C-0.13 0 -0.08 -0.08 -0.03 -0.07C-0.01 -0.06 0 -0.04 0 -0.03C0 -0.04 0.01 -0.06 0.03 -0.07C0.08 -0.08 0.13 0 0 0.1Z',
              0.03,
              'berry',
              [0, 0, 0],
            ),
          ],
        ),
      ],
    },
  },
  dark: {
    line: 'dark',
    make: 'flap',
    every: 1.4,
    does: [...gone('hearts', 'heart', 'small'), { who: 'moth', ...beats(1.6, { at: [0, 0.07, 0] }) }, ...flaps(0.5)],
  },
  beats: [
    {
      line: 'sees',
      does: [{ who: 'moth', ...beats(1.6, { at: [0, 0.07, 0] }), feels: 'amazed', t: 0.3 }, ...flaps(0.5)],
    },
    {
      line: 'shine',
      by: 'moth',
      does: [
        { who: 'moth', keys: [key(0, 1.1, { at: [0.18, 0.1, 0.35], turn: [0, 14, 0] })], feels: 'happy', t: 0.2 },
        {
          who: 'hearts',
          joint: 'heart',
          keys: [
            key(0.9, 1.2, { size: 1, how: 'pop' }),
            key(1.2, 2.8, { at: [0.12, 0.5, 0] }),
            key(2.8, 3, { size: 0.01 }),
          ],
        },
        {
          who: 'hearts',
          joint: 'small',
          keys: [
            key(1.3, 1.6, { size: 1, how: 'pop' }),
            key(1.6, 3.1, { at: [0.05, 0.6, 0] }),
            key(3.1, 3.3, { size: 0.01 }),
          ],
        },
        ...flaps(0.4),
      ],
      sounds: sound('chime', 0.9),
    },
    {
      line: 'pullover',
      by: 'moth',
      does: [
        {
          who: 'moth',
          keys: [
            key(0, 0.9, { at: [-0.45, 0.02, -0.2], turn: [0, -24, 0] }),
            key(2.2, 2.9, { at: [-0.3, 0, 0], turn: [0, 0, 0] }),
          ],
        },
        { who: 'moth', looks: [-0.92, 0.3, -2.5], t: 0.2 },
        { who: 'moth', looks: LIGHT, t: 2.3 },
        {
          joint: 'pullover',
          keys: [
            key(1, 1.25, { turn: [0, 0, 12] }),
            key(1.25, 1.6, { turn: [0, 0, -9] }),
            key(1.6, 2, { turn: [0, 0, 0] }),
          ],
        },
        ...flaps(0.4),
      ],
      sounds: sound('rustle', 1, 1.4),
    },
    {
      line: 'dance',
      does: [
        {
          who: 'moth',
          keys: [
            key(0, 0.7, { at: [0.55, 0.35, 0.1], turn: [0, 60, -14] }),
            key(0.7, 1.4, { at: [0.1, 0.62, -0.3], turn: [0, 180, 0] }),
            key(1.4, 2.1, { at: [-0.5, 0.3, 0], turn: [0, 300, 14] }),
            key(2.1, 2.7, { at: [0.34, 0.42, 0.95], turn: [0, 360, 0], how: 'fall' }),
            key(2.7, 3.3, { at: [0.12, 0.2, 0.25], turn: [0, 360, 0], how: 'pop' }),
          ],
        },
        { who: 'moth', feels: 'amazed', t: 2.7 },
        ...flaps(0.24, 60),
      ],
      sounds: [...sound('flap', 0, 0.7, 1.4, 2.1), ...sound('knock', 2.7)],
    },
    {
      line: 'soon',
      by: 'moth',
      does: [
        { who: 'moth', keys: [key(0, 0.8, { at: [0, 0.05, 0.1], turn: [0, 0, 0] })], feels: 'happy', t: 0.3 },
        ...flaps(0.5),
      ],
    },
    {
      line: 'waves',
      does: [
        { who: 'moth', ...beats(1.6, { at: [0, 0.12, 0.1] }, { at: [0, 0.05, 0.1] }) },
        { who: 'moth', joint: 'hand', ...beats(0.5, { turn: [0, 0, 95] }, { turn: [0, 0, 50] }) },
        ...flaps(0.5),
      ],
    },
  ],
  asked: {
    does: [...gone('hearts', 'heart', 'small'), hovers([0, 0.07, 0], [0, 0, 0]), ...flaps(0.5)],
    gone: { at: [-0.55, FLOOR, -1.16], size: 0.84 },
    no: [
      listens,
      {
        line: 'no',
        by: 'moth',
        does: [
          { who: 'moth', keys: [key(0, 0.9, { at: [0.24, 0.16, 0.4], turn: [0, 14, 0] })], feels: 'happy', t: 0.2 },
          ...flaps(0.4),
        ],
      },
      {
        line: 'heard',
        by: 'moth',
        does: [
          { who: 'moth', keys: [key(0, 0.8, { at: [0.02, 0.2, 0.6], turn: [6, 0, 0] })] },
          { who: 'moth', looks: 'out', t: 0.3 },
          ...flaps(0.5),
        ],
      },
    ],
    yes: [
      listens,
      {
        line: 'yes',
        by: 'moth',
        does: [
          { who: 'moth', keys: [key(0, 0.8, { at: [0.26, 0.12, 0], turn: [0, -14, 0] })] },
          { who: 'moth', looks: [-0.62, -0.7, -1.1], t: 0.3 },
          shows(0.7),
          { who: 'moth', looks: LIGHT, t: 2 },
          ...flaps(0.4),
        ],
        sounds: [...sound('rustle', 0.4), ...sound('pop', 0.7)],
      },
      {
        line: 'why',
        by: 'moth',
        does: [
          hovers([0.14, 0.24, 0.1], [0.14, 0.17, 0.1]),
          trembles(1.6),
          { who: 'moth', feels: 'happy', t: 0.2 },
          {
            who: 'hearts',
            joint: 'heart',
            keys: [
              key(0.4, 0.4, { at: [-0.5, -0.3, 0.1] }),
              key(0.5, 0.8, { size: 1, how: 'pop' }),
              key(0.8, 2.4, { at: [-0.42, 0.3, 0.1] }),
              key(2.4, 2.6, { size: 0.01 }),
            ],
          },
          ...flaps(0.5),
        ],
      },
      {
        line: 'sorry',
        by: 'moth',
        does: [
          { who: 'gone', keys: [key(0.2, 0.9, { at: [0.12, 0.1, 0.42], turn: [0, 0, 0] })] },
          { who: 'moth', joint: 'hand', ...beats(0.6, { turn: [0, 0, 80] }, { turn: [0, 0, 40] }) },
          ...flaps(0.5),
        ],
      },
    ],
  },
});
