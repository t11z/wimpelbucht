/* 4: F. Ledermaus lives the other way round. */
import {
  ball,
  beats,
  board,
  boards,
  chair,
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
  ring,
  shakes,
  shows,
  sound,
  speaks,
  spot,
  table,
  trembles,
  turned,
} from '../puppets.mjs';
import { play, words } from '../shapes.mjs';

const skin = 'bat';
/** One stands on this, if one is a bat. */
const TOP = 0.98;
/** Somebody hangs from this rail. */
const RAIL = [0, 0.8, -1.4];
const over = (at, parts, turn = 0) => group(at, parts, { turn: [180, turn, 0] });
const CUP = [1.0, near(TOP - 0.68), -1.75];
const cup = [
  turned(
    [
      [0.06, 0],
      [0.1, 0.03],
      [0.11, 0.17],
      [0.095, 0.17],
      [0.09, 0.14],
      [0, 0.14],
    ],
    'berry',
    [0, 0.68, 0],
    { fine: 20 },
  ),
  ball([0.09, 0.008, 0.09], 'cocoa', [0, 0.825, 0], 16),
  ring(0.05, 0.014, 'berry', [0.13, 0.77, 0], { fine: 16 }),
];
const room = {
  walls: [
    ...hollow('dusk', { floor: 'dusk-deep' }),
    ...boards(['plank-pale', 'plank'], { y: TOP, up: -1 }),
    // Even the picture has the sky at the bottom.
    picture([-0.12, 0.1, -3.02], [0.6, 0.46], 'cut', 'glass', [
      board([0.5, 0.14, 0.02], 'leaf', [0, 0.11, 0.034], { round: 0 }),
      spot([0.07, 0.07, 0.012], 'brass', [0.12, -0.09, 0.034]),
      board([0.12, 0.09, 0.02], 'tile', [-0.1, 0.02, 0.04], { round: 0 }),
    ]),
    {
      shape: 'patch',
      r: [0.26, 0.13],
      waves: [[0.02, 5, 20]],
      tone: 'cocoa',
      at: [CUP[0], near(FLOOR + 0.012), -1.7],
    },
    { shape: 'patch', r: [0.09, 0.05], tone: 'cocoa', at: [0.62, near(FLOOR + 0.012), -1.5] },
  ],
  parts: [
    over([CUP[0], TOP, CUP[2]], [...table('plank-warm', 0.46), ...cup], 20),
    joint('chair', [-1.02, TOP, -1.5], [over([0, 0, 0], chair('post'), 150)]),
    // A lamp that hangs, as they do
    joint(
      'lamp',
      [-0.98, FLOOR, -2.35],
      [
        limb([0, 0, 0], [0, 0.5, 0], [0.014, 0.014], 'ink', 6),
        turned(
          [
            [0.03, 0.42],
            [0.24, 0.66],
            [0.22, 0.66],
            [0, 0.46],
          ],
          'brass',
        ),
        ball(0.085, 'wax', [0, 0.62, 0], 16),
      ],
    ),
    limb([-0.48, RAIL[1], RAIL[2]], [0.48, RAIL[1], RAIL[2]], [0.024, 0.024], 'cut', 10),
    ...[-0.42, 0.42].map((x) => limb([x, RAIL[1], RAIL[2]], [x, near(TOP + 0.02), RAIL[2]], [0.02, 0.02], 'cut', 8)),
  ],
  moves: [{ joint: 'lamp', does: 'sway', turn: [0, 0, 3] }],
};
const wing = (id, s) =>
  joint(
    id,
    [s * 0.17, 0.62, 0],
    [
      group(
        [0, 0, 0],
        [
          plate(
            'M0 -0.02C0.2 -0.16 0.44 -0.2 0.68 -0.1C0.6 0.04 0.6 0.16 0.64 0.3C0.52 0.26 0.44 0.3 0.4 0.46C0.32 0.38 0.22 0.4 0.16 0.52C0.1 0.4 0.02 0.36 0 0.34Z',
            0.025,
            'bat-wing',
            [0, 0, 0],
          ),
          hose(
            [
              [0, 0.02, 0.015],
              [0.3, 0.13, 0.02],
              [0.68, 0.1, 0.015],
            ],
            [0.03, 0.024, 0.014],
            skin,
            { fine: 8, rows: 12 },
          ),
          hose(
            [
              [0.3, 0.13, 0.015],
              [0.38, -0.1, 0.02],
              [0.4, -0.44, 0.015],
            ],
            [0.016, 0.013, 0.008],
            skin,
            { fine: 6, rows: 10 },
          ),
        ],
        { scale: [s, 1, 1] },
      ),
    ],
  );
/** The wings are around her as long as she is asleep. k: 0 is shut, 1 is wide open. */
const wings = (begins, ends, k, how = 'soft') => [
  { who: 'bat', joint: 'wing-l', keys: [key(begins, ends, { turn: [0, 62 * (1 - k), 0], how })] },
  { who: 'bat', joint: 'wing-r', keys: [key(begins, ends, { turn: [0, -62 * (1 - k), 0], how })] },
];
const bat = {
  at: RAIL,
  turn: [0, 0, 180],
  size: 1.12,
  asleep: true,
  voice: { pitch: 540, pace: 0.95, timbre: 'reedy' },
  parts: [
    ...[-0.09, 0.09].flatMap((x) => [
      limb([x, 0.02, 0], [x, 0.24, 0], [0.026, 0.034], 'bat-wing', 8),
      ...[-0.03, 0, 0.03].map((v) =>
        limb([near(x + v), 0.02, 0.028], [near(x + v), -0.02, -0.012], [0.013, 0.01], 'bat-wing', 6),
      ),
    ]),
    ball([0.22, 0.29, 0.18], skin, [0, 0.44, 0], 24),
    ball([0.15, 0.21, 0.1], 'bat-light', [0, 0.43, 0.095], 20),
    wing('wing-l', -1),
    wing('wing-r', 1),
    joint(
      'head',
      [0, 0.7, 0.02],
      [
        ball([0.28, 0.255, 0.25], skin, [0, 0.17, 0.02], 28),
        ...[-1, 1].flatMap((s) => [
          group(
            [s * 0.19, 0.32, 0],
            [ball([0.1, 0.2, 0.05], skin, [0, 0.08, 0], 18), ball([0.062, 0.14, 0.03], 'blush', [0, 0.07, 0.034], 14)],
            { turn: [0, 0, s * -20] },
          ),
        ]),
        ...eyes([0, 0.2, 0.222], 0.24, 0.1, skin),
        ball([0.036, 0.026, 0.024], 'ink', [0, 0.12, 0.272], 12),
        ...cheeks([0, 0.08, 0.225], 0.36, 0.05),
        mouth([0, 0.045, 0.252], [0.085, 0.06], skin, { tilt: -18, teeth: [-0.045, 0.045], long: 0.7 }),
        // A night cap. Its tip hangs down, whatever that means here.
        turned(
          [
            [0.2, 0.36],
            [0.185, 0.41],
            [0.12, 0.52],
            [0.045, 0.7],
            [0, 0.74],
          ],
          'teal',
          [0, 0, 0],
          { fine: 22 },
        ),
        ring(0.195, 0.034, 'white', [0, 0.37, 0], { turn: [90, 0, 0], fine: 24 }),
        ball(0.055, 'white', [0, 0.75, 0], 12),
      ],
    ),
  ],
  moves: [...looks(0.1), speaks(0.06), { joint: 'head', does: 'sway', turn: [0, 5, 4] }],
};
/** Cocoa that finds its way out of a cup. */
const drops = {
  at: [CUP[0], near(CUP[1] - 0.17), CUP[2]],
  parts: ['one', 'two'].map((id) => joint(id, [0, 0, 0], [ball([0.026, 0.036, 0.026], 'cocoa', [0, 0, 0], 10)])),
};
const none = ['one', 'two'].map((id) => ({
  who: 'drops',
  joint: id,
  keys: [key(0, 0, { size: 0.01, at: [0, 0.05, 0] })],
}));
const falls = (id, t) => ({
  who: 'drops',
  joint: id,
  keys: [
    key(t, t + 0.35, { size: 1, at: [0, 0, 0] }),
    key(t + 0.35, t + 0.85, { at: [0, near(FLOOR - CUP[1] + 0.2), 0], how: 'fall' }),
    key(t + 0.85, t + 0.9, { size: 0.01 }),
    key(t + 0.9, t + 0.9, { at: [0, 0.05, 0] }),
  ],
});
/** She is up, and whoever asks her something does so the wrong way round. */
const awake = [...none, ...wings(0, 0, 0.55), { who: 'bat', asleep: false, t: 0 }];
const listens = {
  line: 'asks',
  does: [
    { who: 'bat', feels: 'amazed', t: 0.2 },
    { who: 'bat', joint: 'head', keys: [key(0.2, 0.6, { turn: [0, 0, 16] }), key(1.4, 1.8, { turn: [0, 0, 0] })] },
    ...wings(0.2, 0.6, 0.9),
  ],
  sounds: sound('flap', 0.25),
};
const asked = {
  does: awake,
  // It stands on what is a floor to her.
  gone: { at: [-0.86, TOP, -1.86], turn: [0, 0, 180], size: 0.66 },
  no: [
    listens,
    { line: 'no', by: 'bat', does: [shakes('bat', 'head'), ...wings(0.1, 0.5, 0.35)] },
    {
      line: 'heard',
      by: 'bat',
      does: [
        { who: 'bat', keys: [key(0, 0.7, { at: [0, 0, 0.3], turn: [-6, 0, 0] })] },
        ...wings(0, 0.6, 0.6),
        falls('one', 0.9),
      ],
      sounds: sound('drip', 1.75),
    },
  ],
  yes: [
    listens,
    {
      line: 'yes',
      by: 'bat',
      does: [
        ...wings(0, 0.5, 0.3),
        { joint: 'chair', keys: [key(0.3, 0.6, { size: 0.01 })] },
        { who: 'bat', looks: [-0.86, 0.5, -1.8], t: 0.3 },
        shows(0.7),
        { who: 'bat', looks: 'out', t: 2 },
      ],
      sounds: [...sound('creak', 0.3), ...sound('pop', 0.7)],
    },
    {
      line: 'why',
      by: 'bat',
      does: [...wings(0, 0.5, 0.5), trembles(1.4), { who: 'bat', feels: 'happy', t: 0.2 }],
      sounds: sound('flap', 0.1),
    },
    {
      line: 'sorry',
      by: 'bat',
      does: [
        // She lets go of it. For whoever is to have it, it falls to the floor, and stands the right way round there.
        {
          who: 'gone',
          keys: [
            key(0.1, 0.4, { at: [0.3, -0.06, 0.84], turn: [0, 0, 0] }),
            key(0.4, 0.95, { at: [0.3, near(FLOOR - TOP), 0.84], turn: [0, 0, 180], how: 'fall' }),
            key(0.95, 1.25, { over: 0.08 }),
          ],
        },
        ...wings(0.2, 0.8, 0.6),
        { who: 'bat', keys: [key(1, 1.3, { over: -0.08 })] },
      ],
      sounds: [...sound('flap', 0.3), ...sound('thud', 0.95)],
    },
  ],
};
/** Asleep, and there is a draught. */
const sways = [{ who: 'bat', ...beats(3.2, { turn: [0, 0, 5] }, { turn: [0, 0, -5] }) }];
play('bat', {
  set: room,
  cast: { bat, drops },
  dark: { line: 'dark', make: 'snore', every: 3.2, does: [...none, ...wings(0, 0, 0), ...sways] },
  beats: [
    {
      line: 'hangs',
      does: sways,
      sounds: sound('snore', 0.4),
    },
    {
      line: 'huh',
      by: 'bat',
      does: [
        { who: 'bat', asleep: false, feels: 'amazed', t: 0.25 },
        {
          who: 'bat',
          keys: [
            key(0, 0.25, { turn: [0, 0, 0] }),
            key(0.25, 0.4, { at: [0, 0.05, 0] }),
            key(0.4, 0.8, { at: [0, 0, 0], how: 'pop' }),
          ],
        },
        ...wings(0.25, 0.55, 1, 'pop'),
      ],
      sounds: sound('flap', 0.25, 0.4),
    },
    {
      line: 'sit',
      does: [
        {
          joint: 'chair',
          keys: [
            key(0.3, 0.6, { turn: [0, 0, 7] }),
            key(0.6, 1, { turn: [0, 0, -5] }),
            key(1, 1.4, { turn: [0, 0, 0] }),
          ],
        },
        { who: 'bat', looks: [-1, 0.4, -1.5], t: 0.1 },
        { who: 'bat', looks: 'out', t: 1.6 },
        ...wings(0.2, 0.9, 0.55),
      ],
      sounds: sound('creak', 0.35),
    },
    {
      line: 'cocoa',
      by: 'bat',
      does: [
        { who: 'bat', looks: CUP, feels: 'happy', t: 0.1 },
        { who: 'bat', looks: 'out', t: 2.4 },
        ...wings(0.1, 0.7, 0.8),
        falls('one', 0.5),
        falls('two', 1.6),
      ],
      sounds: sound('drip', 1.35, 2.45),
    },
    {
      line: 'night',
      by: 'bat',
      does: [
        ...wings(1.1, 2.2, 0),
        { who: 'bat', asleep: true, t: 2.2 },
        { who: 'bat', keys: [key(1.1, 2.2, { turn: [0, 0, 4] })] },
      ],
      sounds: sound('snore', 2.7),
    },
  ],
  asked,
});
/** Whoever wants to ask her something has luck: she has forgotten her cocoa. */
const comes = {
  line: 'home',
  by: 'bat',
  does: [
    { who: 'bat', keys: [key(0, 0.3, { size: 1, at: [0, 0.05, 0], how: 'pop' }), key(0.3, 0.6, { at: [0, 0, 0] })] },
    { who: 'bat', feels: 'amazed', t: 0.1 },
    ...wings(0, 0.4, 1, 'pop'),
  ],
  sounds: sound('flap', 0, 0.2),
};
play('bat-out', {
  set: {
    ...room,
    parts: [
      ...room.parts,
      // One has to turn one's head to read it.
      joint(
        'note',
        [0, near(RAIL[1] - 0.02), RAIL[2]],
        [
          board([0.78, 0.5, 0.012], 'white', [0, -0.29, 0], { round: 0.01, edge: 0.004 }),
          words('Bin nachts', [0.7, 0.17], 0.12, 'ink', [0, -0.37, 0.012], { turn: [0, 0, 180] }),
          words('außer Haus!', [0.7, 0.17], 0.12, 'ink', [0, -0.2, 0.012], { turn: [0, 0, 180] }),
          ...[-0.26, 0.26].map((x) => board([0.035, 0.12, 0.05], 'cut', [x, 0.01, 0])),
        ],
      ),
    ],
    moves: [...room.moves, { joint: 'note', does: 'sway', turn: [5, 0, 0] }],
  },
  // She is not there, unless somebody has a question.
  cast: { bat, drops },
  dark: { line: 'dark-out', does: [...none, { who: 'bat', keys: [key(0, 0, { size: 0.01 })] }] },
  beats: [{ line: 'note' }, { line: 'out', does: [falls('one', 0.4)], sounds: sound('drip', 1.25) }],
  asked: {
    ...asked,
    does: [...asked.does, ...gone(null, 'note'), { who: 'bat', keys: [key(0, 0, { size: 0.01 })] }],
    no: [comes, ...asked.no],
    yes: [comes, ...asked.yes],
  },
});
