/* 3: H. Olzwurm has new furniture. */
import {
  ball,
  board,
  chair,
  cheeks,
  eyes,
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
  plate,
  ring,
  rug,
  shakes,
  shows,
  sound,
  speaks,
  spot,
  table,
  trembles,
} from '../puppets.mjs';
import { play } from '../shapes.mjs';

const skin = 'cream';
const BED = [-0.95, FLOOR, -2.35];
/** A cupboard from the front, y down: somebody has been at its upper right corner. */
const BITTEN = 'M-0.5 0L-0.5 -1.8L0.04 -1.8Q0.02 -1.66 0.16 -1.64Q0.14 -1.48 0.3 -1.48Q0.3 -1.3 0.5 -1.3L0.5 0Z';
const DOOR = 'M-0.21 -0.12L-0.21 -1.7L0.21 -1.7L0.21 -0.12Z';
const DOOR_TOO =
  'M-0.21 -0.12L-0.21 -1.62Q-0.15 -1.56 -0.12 -1.58Q-0.12 -1.42 0.03 -1.42Q0.03 -1.24 0.21 -1.24L0.21 -0.12Z';
const CRUMBS = ['one', 'two', 'three', 'four', 'five'];
const swept = CRUMBS.map((id) => ({ who: 'crumbs', joint: id, keys: [key(0, 0, { at: [0, -3, -1.4] })] }));
/** Somebody asks him something with his mouth full. */
const swallows = {
  line: 'asks',
  does: [{ who: 'worm', keys: [key(0.5, 0.85, { over: 0.1 })], feels: 'amazed', t: 0.5 }],
  sounds: sound('nibble', 0, 0.3),
};
play('woodworm', {
  set: {
    walls: [
      ...hollow('hollow'),
      ...rug([0, FLOOR, -1.4], [0.8, 0.42], 'tile', 'cream'),
      picture(
        [-0.62, 0.62, -2.78],
        [0.56, 0.44],
        'cut',
        'glass',
        [
          // His family: planks.
          board([0.09, 0.26, 0.02], 'plank', [-0.12, -0.02, 0.036]),
          board([0.09, 0.3, 0.02], 'post', [0, 0, 0.036]),
          board([0.09, 0.18, 0.02], 'plank-warm', [0.12, -0.06, 0.036]),
        ],
        { turn: [0, 0, 3] },
      ),
    ],
    parts: [
      joint('chair', [-0.98, FLOOR, -1.4], chair(), { turn: 32 }),
      joint('table', [1.0, FLOOR, -1.6], table()),
      group(
        BED,
        [
          board([0.8, 0.12, 1.1], 'post', [0, 0.24, 0], { round: 0.03 }),
          board([0.8, 0.62, 0.07], 'post', [0, 0.36, -0.55], { round: 0.1 }),
          board([0.76, 0.16, 1], 'white', [0, 0.36, 0.02], { round: 0.06, edge: 0.05 }),
          board([0.79, 0.1, 0.66], 'leaf', [0, 0.43, 0.22], { round: 0.05, edge: 0.04 }),
          ball([0.24, 0.09, 0.15], 'white', [0, 0.47, -0.34], 18),
          ...[-0.34, 0.34].flatMap((x) =>
            [-0.5, 0.5].map((z) => limb([x, 0.03, z], [x, 0.22, z], [0.035, 0.04], 'post', 8)),
          ),
        ],
        { turn: 18 },
      ),
      // The cupboard has been tried already.
      group(
        [0.46, FLOOR, -2.85],
        [
          plate(BITTEN, 0.5, 'post', [0, 0, 0]),
          plate(DOOR, 0.04, 'plank', [-0.24, 0, 0.26]),
          plate(DOOR_TOO, 0.04, 'plank', [0.24, 0, 0.26]),
          ball(0.035, 'brass', [-0.06, 0.95, 0.3], 10),
          ball(0.035, 'brass', [0.06, 0.95, 0.3], 10),
          spot([0.05, 0.055, 0.012], 'gape', [-0.33, 0.62, 0.28]),
          spot([0.036, 0.04, 0.012], 'gape', [-0.22, 0.47, 0.28]),
          spot([0.03, 0.03, 0.012], 'gape', [-0.36, 0.42, 0.28]),
        ],
      ),
    ],
  },
  cast: {
    worm: {
      at: [0, -0.02, -1.3],
      size: 0.95,
      voice: { pitch: 210, pace: 0.9, timbre: 'round' },
      parts: [
        hose(
          [
            [0.62, -0.84, -0.3],
            [0.3, -0.86, -0.1],
            [0, -0.8, 0.02],
            [-0.04, -0.48, 0],
            [0, -0.12, 0],
            [0, 0.1, 0],
          ],
          [0.1, 0.19, 0.23, 0.22, 0.21, 0.2],
          skin,
          { rows: 26, fine: 18 },
        ),
        ...[-0.62, -0.46, -0.3].map((y) => ring(0.222, 0.014, 'cream-deep', [-0.025, y, 0], { turn: [90, 0, 0] })),
        joint(
          'head',
          [0, 0.12, 0],
          [
            ball([0.34, 0.33, 0.31], skin, [0, 0.16, 0.02], 28),
            // The cap of an acorn
            ball([0.21, 0.1, 0.2], 'nut-deep', [0, 0.44, 0], 18),
            limb([0, 0.5, 0], [0.03, 0.62, 0], [0.025, 0.018], 'nut-deep', 8),
            ...eyes([0, 0.2, 0.265], 0.26, 0.105, skin),
            ...cheeks([0, 0.055, 0.275], 0.42, 0.055),
            mouth([0, 0.03, 0.305], [0.1, 0.075], skin, { tilt: -16, teeth: [-0.018, 0.018] }),
          ],
        ),
        // He means to eat, so he wears a napkin.
        ring(0.205, 0.035, 'berry', [0, -0.03, 0], { turn: [90, 0, 0] }),
        plate('M-0.19 0L0.19 0Q0.13 0.2 0 0.32Q-0.13 0.2 -0.19 0Z', 0.02, 'berry', [0, -0.03, 0.225], {
          turn: [-4, 0, 0],
        }),
        ...[
          [-0.08, -0.09],
          [0.08, -0.09],
          [0, -0.17],
        ].map(([x, y]) => spot([0.024, 0.024, 0.008], 'white', [x, y, near(0.243 + y * 0.07)], 10)),
      ],
      moves: [...looks(0.105), speaks(0.075), { joint: 'head', does: 'sway', turn: [0, 6, 3] }],
    },
    crumbs: {
      at: [0, 0, 0],
      parts: CRUMBS.map((id, n) =>
        joint(id, [0, 0, 0], [ball([0.04, 0.026, 0.034], n % 2 ? 'cut' : 'plank', [0, 0, 0], 8)]),
      ),
    },
  },
  dark: {
    line: 'dark',
    make: 'nibble',
    every: 1.1,
    does: swept,
  },
  beats: [
    {
      line: 'new',
      does: [{ who: 'worm', keys: [key(0.2, 0.7, { over: 0.12 })], feels: 'happy' }],
    },
    {
      line: 'chair',
      by: 'worm',
      does: [
        {
          who: 'worm',
          keys: [
            key(0, 0.7, { at: [-0.44, 0, 0], turn: [0, -20, 0] }),
            key(1, 1.12, { turn: [16, -20, 0] }),
            key(1.12, 1.4, { turn: [0, -20, 0] }),
            key(1.5, 1.62, { turn: [16, -20, 0] }),
            key(1.62, 1.9, { turn: [0, -20, 0] }),
            key(2, 2.12, { turn: [16, -20, 0] }),
            key(2.12, 2.9, { at: [-0.3, 0, 0], turn: [0, 0, 0] }),
          ],
        },
        {
          joint: 'chair',
          keys: [key(1.02, 1.1, { size: 0.74 }), key(1.52, 1.6, { size: 0.44 }), key(2.02, 2.1, { size: 0.01 })],
        },
        ...CRUMBS.map((id, n) => {
          const t = 1.05 + (n % 3) * 0.5;
          const side = (n - 2) * 0.16;
          return {
            who: 'crumbs',
            joint: id,
            keys: [
              key(t, t, { at: [-0.8, -0.3, -1.2] }),
              key(t, t + 0.55, {
                at: [near(-0.8 + side), near(FLOOR + 0.02), near(-1.05 + (n % 2) * 0.12)],
                turn: [0, 0, side * 400],
                over: 0.3,
                how: 'fall',
              }),
            ],
          };
        }),
      ],
      sounds: sound('crunch', 1, 1.5, 2),
    },
    {
      line: 'table',
      by: 'worm',
      does: [
        {
          who: 'worm',
          keys: [
            key(0, 0.8, { at: [0.4, 0, -0.05], turn: [0, 21, 0] }),
            key(1, 1.12, { turn: [18, 21, 0] }),
            key(1.12, 1.4, { turn: [0, 21, 0] }),
            key(2.2, 2.9, { at: [0.2, 0, 0], turn: [0, 0, 0] }),
          ],
        },
        { joint: 'table', keys: [key(1.05, 1.15, { turn: [0, 0, -8], at: [0, -0.05, 0] })] },
      ],
      sounds: sound('crunch', 1),
    },
    {
      line: 'bed',
      by: 'worm',
      does: [
        { who: 'worm', keys: [key(0, 0.9, { at: [-0.1, 0, 0.05], turn: [0, -8, 0] })] },
        { who: 'worm', looks: BED, t: 0.3 },
        { who: 'worm', looks: 'out', t: 1.8 },
      ],
    },
    { line: 'count', does: [{ who: 'worm', keys: [key(0.1, 0.5, { over: 0.08 })], feels: 'happy' }] },
  ],
  asked: {
    does: swept,
    // It has been laid the table for.
    gone: { at: [0.87, near(FLOOR + 0.68), -1.46], size: 0.68 },
    no: [
      swallows,
      { line: 'no', by: 'worm', does: [shakes('worm', 'head')] },
      {
        line: 'heard',
        by: 'worm',
        does: [{ who: 'worm', keys: [key(0, 0.7, { at: [-0.05, 0.02, 0.34], turn: [5, 0, 0] })] }],
      },
    ],
    yes: [
      swallows,
      {
        line: 'yes',
        by: 'worm',
        does: [
          { who: 'worm', keys: [key(0, 0.7, { at: [-0.26, 0, 0], turn: [0, 12, 0] })] },
          { who: 'worm', looks: [0.87, -0.1, -1.4], t: 0.3 },
          shows(0.7),
          { who: 'worm', looks: 'out', t: 2 },
        ],
        sounds: sound('pop', 0.7),
      },
      {
        line: 'why',
        by: 'worm',
        does: [
          { who: 'worm', keys: [key(0, 0.8, { at: [-0.06, 0, 0.02], turn: [0, 18, 0] })] },
          trembles(1.3),
          { who: 'worm', feels: 'happy', t: 0.3 },
        ],
      },
      {
        line: 'sorry',
        by: 'worm',
        does: [
          { who: 'worm', keys: [key(0, 0.6, { at: [-0.2, 0, 0], turn: [0, 0, 0] })] },
          { who: 'gone', keys: [key(0.3, 0.9, { at: [-0.12, 0.02, 0.36], turn: [0, 0, 0], over: 0.2 })] },
        ],
        sounds: sound('thud', 0.9),
      },
    ],
  },
});
