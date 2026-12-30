/*
 * The knotholes along the stairs, as one sees them from outside: what a branch has left behind, a board for a name, and
 * something that gives away who lives in there. What goes on behind them is in scenes.mjs.
 *
 *   node packs/treehouse/workshop/knots.mjs && npx biome check --write packs/treehouse
 */
import { HOLE } from './holes.mjs';
import { ball, board, group, near, RAD, turned } from './puppets.mjs';
import { dice, limb, out, words } from './shapes.mjs';

/** A thick lip all around a hole. The bark goes far into the trunk, so that no gap shows. */
const lip = (bark = 'bark', wood = 'post', wide = 0.24) => {
  const [rim, edge] = [HOLE + wide * 0.42, HOLE - 0.008];
  const across = { turn: [90, 0, 0], fine: 22 };
  return [
    turned(
      [
        [HOLE + wide + 0.02, -0.34],
        [HOLE + wide, -0.03],
        [HOLE + wide * 0.7, 0.08],
        [rim, 0.115],
      ],
      bark,
      [0, 0, 0],
      across,
    ),
    turned(
      [
        [edge, -0.09],
        [rim, 0.114],
        [HOLE + 0.03, 0.105],
        [edge, 0.05],
        [edge, -0.09],
      ],
      wood,
      [0, 0, 0],
      across,
    ),
  ];
};
/** Above it a board for the name of whoever lives in there. */
const SIGN = { at: [0, 0.645, 0.106], size: [0.74, 0.2], tone: 'ink' };
const nail = (x, y, z = 0.105) => ball([0.016, 0.016, 0.01], 'brass', [x, y, z], 6);
/** off: so far away from the bark, where the trunk gets wider towards the top. Then it sits on two pegs. */
const sign = (tone = 'cut', off = 0) => [
  board([0.82, 0.27, 0.05], tone, [0, 0.645, 0.075 + off], { round: 0.03, edge: 0.01 }),
  ...[-0.375, 0.375].flatMap((x) => [
    nail(x, 0.645, 0.105 + off),
    ...(off ? [limb([x, 0.645, -0.1], [x, 0.645, 0.06 + off], [0.028, 0.028], 'post', 7)] : []),
  ]),
];
const knot = (id, parts, { tone, off = 0, lips = lip(), ...more } = {}) =>
  out(`knot-${id}`, {
    parts: [...lips, ...sign(tone, off), ...parts],
    hole: { at: [0, 0, 0], r: HOLE, name: { ...SIGN, at: [0, 0.645, near(0.106 + off)] } },
    ...more,
  });
/** A thin rod, a cord or a wire, without ends. */
const rod = (path, r, tone, more = {}) => ({
  shape: 'sweep',
  path: path.map((p) => p.map((v) => near(v))),
  r,
  fine: 5,
  rows: Math.max(1, (path.length - 1) * 3),
  open: true,
  tone,
  ...more,
});
/** Something small and flat with corners. */
const tile = (size, tone, at, more = {}) =>
  board(size, tone, at, { round: 0.008, edge: 0.004, fine: 1, bevel: 1, ...more });
/** On the lip, so far around it from the top. */
const onLip = (turn, far = HOLE + 0.13, z = 0.1) => [
  near(Math.sin(turn * RAD) * far),
  near(Math.cos(turn * RAD) * far),
  z,
];

// A bell to ring at, and a towel to dry.
knot('earwig', [
  rod(
    [
      [-0.47, 0.42, 0.02],
      [-0.52, 0.45, 0.14],
      [-0.52, 0.32, 0.15],
    ],
    0.012,
    'ink',
  ),
  turned(
    [
      [0.075, -0.07],
      [0.05, -0.02],
      [0.04, 0.03],
      [0, 0.06],
    ],
    'brass',
    [-0.52, 0.29, 0.15],
    { fine: 12 },
  ),
  ball(0.02, 'brass', [-0.52, 0.21, 0.15], 6),
  tile([0.2, 0.3, 0.022], 'berry', [0.26, -0.38, 0.12], { turn: [-8, 0, 4] }),
  tile([0.202, 0.05, 0.024], 'white', [0.254, -0.46, 0.133], { turn: [-8, 0, 4] }),
  tile([0.202, 0.02, 0.024], 'white', [0.257, -0.41, 0.126], { turn: [-8, 0, 4] }),
]);

// She has eaten of the curtain already.
knot(
  'moth',
  [
    {
      shape: 'plate',
      path: 'M-0.36 -0.02L0.36 -0.02L0.35 0.13L0.27 0.17L0.18 0.12L0.1 0.17L0 0.12L-0.09 0.17L-0.18 0.12L-0.28 0.18L-0.35 0.12Z',
      thick: 0.02,
      tone: 'rose',
      at: [0, 0.32, 0.12],
    },
    rod(
      [
        [-0.42, 0.335, 0.13],
        [0.42, 0.335, 0.13],
      ],
      0.014,
      'brass',
    ),
    ...[
      [-0.24, 0.245, 0.024],
      [-0.03, 0.27, 0.017],
      [0.2, 0.235, 0.028],
      [0.06, 0.215, 0.014],
    ].map(([x, y, r]) => ball([r, r, 0.004], 'gape', [x, y, 0.131], 8)),
  ],
  { tone: 'rose-light' },
);

// He has begun with his own front door.
{
  const crumbs = dice(5);
  knot('woodworm', [
    ...[
      [150, 0.38, 0.045],
      [118, 0.42, 0.034],
      [-18, 0.4, 0.05],
      [-42, 0.36, 0.034],
      [62, 0.38, 0.03],
    ].map(([turn, far, r]) => ball([r, r, 0.03], 'gape', onLip(turn, far, 0.085), 7)),
    ...Array.from({ length: 5 }, () =>
      ball([0.03, 0.018, 0.026], 'cut', [crumbs.between(-0.15, 0.15), -0.262, crumbs.between(0.02, 0.07)], 6),
    ),
  ]);
}

// A flower in a pot, the other way up like everything in there. It hangs below, because portraits hang on both sides.
knot('bat', [
  tile([0.26, 0.035, 0.2], 'post', [0, -0.42, 0.09], { turn: [0, 0, 0] }),
  group(
    [0.01, -0.435, 0.115],
    [
      turned(
        [
          [0, 0],
          [0.055, 0],
          [0.075, 0.12],
          [0.085, 0.12],
          [0.085, 0.15],
          [0, 0.15],
        ],
        'tile',
        [0, 0, 0],
        { fine: 10 },
      ),
      rod(
        [
          [0, 0.14, 0],
          [0.02, 0.24, 0.01],
          [0, 0.32, 0.03],
        ],
        0.01,
        'leaf-deep',
      ),
      ...[0, 72, 144, 216, 288].map((turn) =>
        ball(
          [0.034, 0.034, 0.012],
          'wing',
          [near(Math.sin(turn * RAD) * 0.042), near(0.34 + Math.cos(turn * RAD) * 0.042), 0.045],
          6,
        ),
      ),
      ball([0.026, 0.026, 0.016], 'brass', [0, 0.34, 0.054], 7),
    ],
    { turn: [0, 0, 180] },
  ),
]);

// A ladder for those with short legs, which they do not need.
knot('ants', [
  ...[-0.05, 0.05].map((x) =>
    rod(
      [
        [-0.2 + x, -0.86, 0.2],
        [-0.13 + x, -0.22, 0.13],
      ],
      0.012,
      'cut',
    ),
  ),
  ...[0.12, 0.27, 0.42, 0.57, 0.72, 0.87].map((k) => {
    const [x, y, z] = [-0.2 + 0.07 * k, -0.86 + 0.64 * k, 0.2 - 0.07 * k];
    return rod(
      [
        [x - 0.05, y, z],
        [x + 0.05, y, z],
      ],
      0.009,
      'cut',
    );
  }),
  // Somebody has lost a crumb of a cookie.
  ball([0.05, 0.035, 0.045], 'cookie', [0.16, -0.255, 0.04], 8),
  ball([0.03, 0.02, 0.026], 'cookie', [0.08, -0.262, 0.075], 6),
]);

// The switch for the light is outside, so that one can see whether anybody is in.
knot(
  'glowworm',
  [
    tile([0.17, 0.21, 0.03], 'white', [0.5, 0.02, 0.05], { round: 0.02, turn: [0, 8, 0] }),
    tile([0.07, 0.11, 0.03], 'fold', [0.502, 0.025, 0.066], { turn: [-14, 8, 0] }),
    rod(
      [
        [0.5, 0.11, 0.05],
        [0.49, 0.26, 0.05],
        [0.36, 0.38, 0.09],
        [0.2, 0.42, 0.14],
      ],
      0.01,
      'ink',
    ),
    turned(
      [
        [0.1, -0.05],
        [0.035, 0.035],
        [0, 0.045],
      ],
      'teal',
      [0.16, 0.42, 0.17],
      { fine: 12, turn: [18, 0, 0] },
    ),
    ball(0.036, 'fold', [0.16, 0.37, 0.185], 8),
  ],
  { tone: 'cream' },
);

// One sees where she came up, and that she means to be in soon.
knot('snail', [
  {
    shape: 'band',
    path: [
      [0.34, -1.0, 0.03],
      [0.2, -0.86, 0.04],
      [0.3, -0.7, 0.05],
      [0.12, -0.56, 0.06],
      [0.05, -0.44, 0.11],
      [0.02, -0.33, 0.135],
      [0.01, -0.262, 0.1],
    ],
    wide: 0.09,
    thick: 0.008,
    across: [1, 0, 0],
    fine: 4,
    rows: 22,
    tone: 'glass',
  },
  rod(
    [
      [-0.5, 0.2, 0.1],
      [-0.58, 0.1, 0.11],
    ],
    0.007,
    'rope',
  ),
  rod(
    [
      [-0.5, 0.2, 0.1],
      [-0.42, 0.1, 0.11],
    ],
    0.007,
    'rope',
  ),
  nail(-0.5, 0.2, 0.09),
  group(
    [-0.5, 0.03, 0.1],
    [
      tile([0.3, 0.17, 0.025], 'white', [0, 0, 0]),
      words('Komme', [0.28, 0.07], 0.062, 'ink', [0, 0.034, 0.0145]),
      words('gleich.', [0.28, 0.07], 0.062, 'ink', [0, -0.034, 0.0145]),
    ],
    { turn: [0, -6, -5] },
  ),
]);

// Fresh wood, and nobody yet.
knot('empty', [], { lips: lip('bark', 'cut'), off: 0.12 });
