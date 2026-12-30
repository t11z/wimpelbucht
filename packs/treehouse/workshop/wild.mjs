/*
 * Whoever lives in the wild on the tree. Eight birds sit on the twigs that it puts out wherever there is some light, three
 * others live behind its bark and knock from the inside, and three more sit in the leaves and hope that nobody looks there.
 * Most of the birds are the same bird with other feathers on: a ball for the body, a ball for the head, and the rest is hair.
 *
 *   node packs/treehouse/workshop/wild.mjs && npx biome check --write packs/treehouse
 */
import { SEAT } from './haunts.mjs';
import { ball, dice, group, haunt, joint, limb, near, out, wild } from './shapes.mjs';

const [N, turn] = [near, (more) => ({ turn: more })];
/** Both sides of somebody: once as it is, and once in the mirror. */
const both = (make) => [1, -1].flatMap((side) => make(side, side > 0 ? 'left' : 'right'));
/** Something thin without ends, such as a leg. */
const thin = (path, r, tone, fine = 5, rows = path.length - 1) => ({
  shape: 'sweep',
  path: path.map((at) => at.map((v) => N(v))),
  r,
  fine,
  rows,
  open: true,
  tone,
});
const lying = (r, tone, at, by, fine = 12) => ({
  ...ball(
    r.map((v) => N(v)),
    tone,
    at.map((v) => N(v)),
    fine,
  ),
  turn: by,
});

/* ------------------------------------------------------------------ faces */

/**
 * An eye on something round: "at" is the middle of whatever it is on, "far" how far out it sits there, and it looks "side"
 * degrees to the side and "up" degrees up. "shut" is how much of it is never open, for whoever is tired.
 */
const eye = (id, [x, y, z], far, side, up, r, skin, { shut = 0.14, ink = 'coal' } = {}) =>
  group(
    [x, y, z].map((v) => N(v)),
    [
      group(
        [0, 0, N(far)],
        [
          ball([r, r, N(r * 0.4)], 'eye', [0, 0, 0], 15),
          // Both of them look a little to the front, or else nobody would ever feel looked at.
          joint(
            id,
            [N(-Math.sign(side) * r * 0.14), 0, N(r * 0.3)],
            [
              ball([N(r * 0.58), N(r * 0.64), N(r * 0.15)], ink, [0, 0, 0], 12),
              ball([N(r * 0.18), N(r * 0.18), N(r * 0.05)], 'spark', [N(-r * 0.2), N(r * 0.25), N(r * 0.13)], 7),
            ],
          ),
          { shape: 'lid', r: N(r * 1.05), shut, fine: 14, rows: 6, tone: skin, at: [0, 0, N(r * 0.5)] },
        ],
      ),
    ],
    turn([-up, side, 0]),
  );
const eyes = (at, far, side, up, r, skin, more) =>
  both((s, name) => [eye(`eye-${name}`, at, far, side * s, up, r, skin, more)]);
const looking = (r) =>
  ['left', 'right'].map((one) => ({ joint: `eye-${one}`, does: 'look', slide: [N(r * 0.32), N(r * 0.22), 0] }));

/* ------------------------------------------------------------------ birds */

/**
 * A bird, about a third of a metre high. The first letter of what it is painted with is enough to know where that goes.
 * more: whatever only this one has, on its body, on its head, and on its left wing.
 */
function bird({
  back,
  belly,
  head = back,
  wing = back,
  tip = wing,
  tail = tip,
  beak = 'brass',
  feet = 'nut',
  lid = head,
  size = 1,
  plump = 1,
  skull = 0.086,
  bill = 0.055,
  long = 0.07,
  pose = [36, 8, 0],
  onBody = [],
  onHead = [],
  onWing = [],
  onTail = [],
}) {
  const k = (v) => N(v * size);
  const at = (...all) => all.map(k);
  const [up, front] = [0.272, 0.052];
  const r = 0.027;
  const parts = [
    ...both((s) => [
      thin([at(0.036 * s, 0.075, 0), at(0.036 * s, 0.006 / size, 0.008)], k(0.0075), feet),
      thin([at(0.036 * s, 0.006 / size, -0.022), at(0.036 * s, 0.006 / size, 0.04)], 0.0065, feet),
      ...[-1, 1].map((side) =>
        thin([at(0.036 * s, 0.006 / size, 0.004), at(0.036 * s + 0.019 * side, 0.006 / size, 0.033)], 0.006, feet),
      ),
    ]),
    lying([0.105 * plump, 0.11 * plump, 0.125].map(k), back, at(0, 0.158, -0.004), [-22, 0, 0], 20),
    lying([0.09 * plump, 0.098 * plump, 0.098].map(k), belly, at(0, 0.146, 0.042), [-22, 0, 0], 22),
    ...onBody,
    joint('tail', at(0, 0.142, -0.1), [
      lying([0.036, 0.013, long].map(k), tail, at(0, -0.004, -long * 0.72), [-8, 0, 0], 10),
      ...onTail,
    ]),
    ...both((s, name) => [
      joint(`wing-${name}`, at(0.09 * plump * s, 0.21, 0.012), [
        lying([0.021, 0.064, 0.094].map(k), wing, at(0.01 * s, -0.045, -0.034), [-24, 0, 6 * s], 13),
        lying([0.014, 0.034, 0.074].map(k), tip, at(0.008 * s, -0.052, -0.098), [-14, 0, 4 * s], 10),
        ...onWing.map((make) => make(s)),
      ]),
    ]),
    joint('head', at(0, 0.215, 0.03), [
      group(at(0, up - 0.215, front - 0.03), [
        ball(k(skull), head, [0, 0, 0], 18),
        ...onHead,
        ...eyes([0, k(0.012), 0], k(skull * 0.93), 37, 6, k(r), lid),
        thin([at(0, -0.008, skull * 0.9), at(0, -0.013, skull * 0.94 + bill)], [k(0.019), k(0.003)], beak, 8, 2),
        joint('beak', at(0, -0.017, skull * 0.88), [
          thin([[0, 0, 0], at(0, 0.001, bill * 0.86)], [k(0.0145), k(0.003)], beak, 8, 2),
        ]),
      ]),
    ]),
  ];
  return {
    parts: [joint('bird', [0, 0, 0], parts)],
    moves: [
      { joint: 'bird', does: 'hop', slide: [0, k(0.07), 0] },
      { joint: 'beak', does: 'speak', turn: [24, 0, 0] },
      { joint: 'head', does: 'speak', turn: [-9, 0, 0] },
      { joint: 'head', does: 'sway', turn: [0, 13, 0] },
      { joint: 'tail', does: 'flick', turn: [-17, 0, 0] },
      { joint: 'wing-left', does: 'flap', turn: [0, 0, 118] },
      { joint: 'wing-right', does: 'flap', turn: [0, 0, -118] },
      ...looking(k(r)),
    ],
    goes: 'fly',
    pose,
  };
}
/** A patch of other feathers on a body, or on a head: a ball that looks out of the one below it. */
const patch = (r, tone, at, by = [0, 0, 0], fine = 12) => lying(Array.isArray(r) ? r : [r, r, r], tone, at, by, fine);
const cheeks = (tone, r = 0.034) =>
  both((s) => [patch([N(r * 0.62), r, r], tone, [0.048 * s, -0.028, 0.044], [0, 40 * s, 0], 14)]);

const BIRDS = {
  /** Its belly is barred like that of a hawk, so that everybody else gets out of the way. */
  cuckoo: bird({
    back: 'slate',
    belly: {
      along: 'y',
      tones: ['fluff', 'slate-deep', 'fluff', 'slate-deep', 'fluff', 'slate'],
      at: [-0.074, -0.058, -0.03, -0.014, 0.014],
    },
    wing: 'slate',
    tip: 'slate-deep',
    beak: 'brass',
    feet: 'brass',
    size: 1.12,
    plump: 0.94,
    long: 0.1,
    onTail: both((s) => [patch([0.008, 0.006, 0.01], 'fluff', [0.02 * s, 0.001, -0.132], [0, 0, 0], 6)]),
    pose: [48, 8, 0],
  }),
  greattit: bird({
    back: 'soup',
    belly: 'yolk',
    head: 'coal',
    wing: 'slate',
    tip: 'slate-deep',
    beak: 'coal',
    feet: 'slate-deep',
    lid: 'coal',
    size: 0.94,
    bill: 0.036,
    onHead: cheeks('fluff', 0.036),
    onBody: [patch([0.02, 0.094, 0.098], 'coal', [0, 0.143, 0.044], [-22, 0, 0], 16)],
    onWing: [(s) => patch([0.009, 0.011, 0.04], 'fluff', [0.026 * s, -0.034, -0.03], [-60, 0, 0], 7)],
  }),
  /** The largest of them, with the smallest head. */
  woodpigeon: bird({
    back: 'slate',
    belly: 'rose',
    head: 'slate',
    wing: 'slate',
    tip: 'slate-deep',
    beak: 'fox',
    feet: 'berry',
    size: 1.3,
    plump: 1.05,
    skull: 0.07,
    bill: 0.036,
    long: 0.08,
    onBody: [
      ...both((s) => [patch([0.024, 0.03, 0.04], 'fluff', [0.088 * s, 0.297, 0.035], [0, 30 * s, 0], 10)]),
      patch([0.07, 0.05, 0.062], 'mint', [0, 0.282, 0.042], [-24, 0, 0], 14),
    ],
    onWing: [(s) => patch([0.012, 0.012, 0.062], 'fluff', [0.031 * s, -0.024, -0.03], [-20, 0, 0], 8)],
    pose: [44, 8, 0],
  }),
  yellowhammer: bird({
    back: 'nut',
    belly: 'yolk',
    head: 'yolk',
    wing: { along: 'y', tones: ['nut-deep', 'nut', 'nut-deep', 'nut'], at: [-0.03, 0, 0.03] },
    tip: 'nut-deep',
    beak: 'slate',
    feet: 'nut',
    size: 0.96,
    bill: 0.036,
    onHead: [
      patch([0.014, 0.022, 0.07], 'nut', [0, 0.068, -0.014], [0, 0, 0], 9),
      ...both((s) => [patch([0.012, 0.009, 0.036], 'nut', [0.077 * s, 0.004, -0.018], [0, -8 * s, 0], 9)]),
    ],
    pose: [34, 10, 0],
  }),
  blackbird: bird({
    back: 'coal',
    belly: 'coal-light',
    beak: 'carrot',
    feet: 'nut-deep',
    size: 1.06,
    bill: 0.062,
    long: 0.09,
    onHead: both((s) => [
      group(
        [0, 0.013, 0],
        [{ shape: 'ring', r: 0.03, thick: 0.0045, fine: 14, sides: 5, tone: 'carrot', at: [0, 0, 0.083] }],
        turn([-6, 37 * s, 0]),
      ),
    ]),
    pose: [40, 8, 0],
  }),
  oriole: bird({
    back: 'yolk',
    belly: 'yolk',
    wing: 'coal',
    tip: 'coal',
    tail: 'coal',
    beak: 'berry',
    feet: 'slate-deep',
    size: 1.04,
    bill: 0.058,
    onHead: both((s) => [patch([0.014, 0.0085, 0.018], 'coal', [0.023 * s, 0.013, 0.076], [0, 26 * s, 0], 8)]),
    onWing: [(s) => patch([0.009, 0.014, 0.026], 'yolk', [0.026 * s, -0.036, -0.052], [-20, 0, 0], 8)],
  }),
  robin: bird({
    back: 'tweed',
    belly: 'fluff',
    head: 'tweed',
    wing: 'tweed',
    tip: 'tweed-deep',
    beak: 'coal',
    feet: 'fox-deep',
    size: 0.92,
    plump: 1.06,
    bill: 0.06,
    onHead: [patch([0.061, 0.058, 0.056], 'carrot', [0, -0.022, 0.037], [0, 0, 0], 18)],
    onBody: [patch([0.088, 0.07, 0.09], 'carrot', [0, 0.19, 0.045], [-22, 0, 0], 16)],
    pose: [28, 8, 0],
  }),
  woodpecker: bird({
    back: 'coal',
    belly: 'fold',
    head: 'coal',
    beak: 'slate-deep',
    feet: 'slate-deep',
    size: 1.05,
    bill: 0.085,
    // Only the young ones wear their red on top. It suits everybody.
    onHead: [...cheeks('fluff', 0.036), patch([0.062, 0.043, 0.066], 'tile', [0, 0.05, 0.01], [-10, 0, 0], 16)],
    onBody: [patch([0.076, 0.045, 0.097], 'tile', [0, 0.083, 0.036], [-10, 0, 0], 16)],
    onWing: [(s) => patch([0.01, 0.034, 0.024], 'fluff', [0.026 * s, -0.032, -0.012], [-24, 0, 0], 9)],
    pose: [46, 6, 0],
  }),
  /** Runs down a trunk head first, and hangs in its picture just the same. */
  nuthatch: bird({
    back: 'slate',
    belly: 'cookie',
    tip: 'slate-deep',
    beak: 'slate-deep',
    feet: 'nut-deep',
    size: 0.96,
    plump: 1.03,
    bill: 0.066,
    long: 0.05,
    onHead: [
      patch([0.06, 0.044, 0.05], 'fluff', [0, -0.036, 0.04], [0, 0, 0], 14),
      ...both((s) => [
        patch([0.0145, 0.011, 0.052], 'coal', [0.07 * s, 0.013, -0.008], [0, -5 * s, 0], 10),
        patch([0.013, 0.007, 0.016], 'coal', [0.021 * s, 0.015, 0.069], [0, 26 * s, 0], 8),
      ]),
    ],
    pose: [44, 6, 180],
  }),
};
for (const [id, one] of Object.entries(BIRDS)) wild(id, one);

/** An owl is all face. It hears with it, too. */
wild('owl', {
  parts: [
    joint(
      'bird',
      [0, 0, 0],
      [
        ...both((s) => [
          patch([0.034, 0.03, 0.04], 'fold', [0.05 * s, 0.032, 0.03], [0, 0, 0], 10),
          ...[-1, 0, 1].map((n) =>
            thin(
              [
                [0.05 * s + n * 0.017, 0.016, 0.052],
                [0.05 * s + n * 0.024, 0.007, 0.082],
              ],
              [0.008, 0.003],
              'coal',
            ),
          ),
        ]),
        ball([0.13, 0.15, 0.122], 'tweed', [0, 0.17, -0.004], 20),
        ball([0.112, 0.128, 0.108], 'fold', [0, 0.156, 0.026], 18),
        // Its breast is streaked like bark, so that by day it is a part of the tree.
        ...[
          [0, 0.2, 0.123],
          [-0.044, 0.182, 0.112],
          [0.044, 0.182, 0.112],
          [-0.02, 0.146, 0.127],
          [0.022, 0.142, 0.127],
          [-0.062, 0.13, 0.105],
          [0.062, 0.13, 0.105],
        ].map((at) => patch([0.0075, 0.017, 0.006], 'tweed-deep', at, [0, at[0] * 480, 0], 6)),
        joint('tail', [0, 0.09, -0.1], [lying([0.05, 0.014, 0.06], 'tweed-deep', [0, -0.006, -0.03], [24, 0, 0], 10)]),
        ...both((s, name) => [
          joint(
            `wing-${name}`,
            [N(0.112 * s), 0.238, 0],
            [
              lying([0.026, 0.098, 0.088], 'tweed', [0.014 * s, -0.076, -0.01], [-8, 0, 7 * s], 14),
              lying([0.016, 0.05, 0.05], 'tweed-deep', [0.022 * s, -0.128, -0.03], [-14, 0, 7 * s], 10),
            ],
          ),
        ]),
        joint(
          'head',
          [0, 0.272, 0.01],
          [
            ball([0.124, 0.1, 0.106], 'tweed', [0, 0.064, 0], 20),
            ...both((s) => [
              group(
                [0, 0.06, 0],
                [
                  {
                    shape: 'turned',
                    profile: [
                      [0.063, 0],
                      [0.058, 0.009],
                      [0, 0.004],
                    ],
                    fine: 20,
                    tone: 'fold',
                    at: [0, 0, 0.1],
                    turn: [90, 0, 0],
                  },
                ],
                turn([-2, 27 * s, 0]),
              ),
            ]),
            ...eyes([0, 0.064, 0], 0.103, 27, 2, 0.036, 'tweed', { shut: 0.28 }),
            patch([0.013, 0.03, 0.012], 'tweed-deep', [0, 0.1, 0.103], [-18, 0, 0], 8),
            joint('beak', [0, 0.05, 0.106], [lying([0.013, 0.021, 0.014], 'brass', [0, -0.008, 0.006], [14, 0, 0], 9)]),
          ],
        ),
      ],
    ),
  ],
  moves: [
    { joint: 'bird', does: 'hop', slide: [0, 0.05, 0] },
    { joint: 'beak', does: 'speak', slide: [0, -0.012, 0.002] },
    { joint: 'head', does: 'speak', slide: [0, 0.012, 0] },
    { joint: 'head', does: 'sway', turn: [0, 52, 0] },
    { joint: 'wing-left', does: 'flap', turn: [0, 0, 112] },
    { joint: 'wing-right', does: 'flap', turn: [0, 0, -112] },
    ...looking(0.036),
  ],
  goes: 'fly',
  pose: [20, 6, 0],
});

/* ------------------------------------------------------------------ whoever else is at home there */

/** Sleeps for seven months, and has only just got up. */
wild('dormouse', {
  parts: [
    joint(
      'all',
      [0, 0, 0],
      [
        ...both((s) => [
          patch([0.026, 0.014, 0.042], 'blush', [0.052 * s, 0.014, 0.05], [0, 14 * s, 0], 9),
          patch([0.044, 0.056, 0.06], 'mouse', [0.066 * s, 0.062, 0], [0, 0, 0], 12),
        ]),
        ball([0.096, 0.108, 0.09], 'mouse', [0, 0.118, -0.006], 18),
        ball([0.078, 0.09, 0.076], 'fluff', [0, 0.11, 0.022], 16),
        joint(
          'tail',
          [0, 0.06, -0.075],
          [
            {
              shape: 'sweep',
              path: [
                [0, 0, 0],
                [0.03, 0.01, -0.075],
                [0.075, 0.07, -0.115],
                [0.09, 0.15, -0.1],
                [0.072, 0.21, -0.075],
              ],
              r: [0.02, 0.036, 0.044, 0.042, 0.026],
              fine: 11,
              rows: 14,
              tone: 'mouse',
            },
          ],
        ),
        ...both((s, name) => [
          joint(
            `arm-${name}`,
            [0.07 * s, 0.158, 0.034],
            [
              limb([0, 0, 0], [-0.03 * s, -0.036, 0.052], [0.019, 0.014], 'mouse', 7),
              ball(0.0155, 'blush', [-0.034 * s, -0.04, 0.058], 8),
            ],
          ),
        ]),
        joint(
          'head',
          [0, 0.2, 0.012],
          [
            ball([0.092, 0.08, 0.084], 'mouse', [0, 0.058, 0], 18),
            ball([0.05, 0.038, 0.044], 'fluff', [0, 0.036, 0.058], 14),
            ball([0.014, 0.011, 0.01], 'berry', [0, 0.052, 0.101], 9),
            ...both((s, name) => [
              joint(
                `ear-${name}`,
                [0.062 * s, 0.11, -0.006],
                [
                  lying([0.034, 0.038, 0.012], 'mouse', [0.012 * s, 0.022, 0], [0, 12 * s, -24 * s], 12),
                  lying([0.022, 0.026, 0.008], 'blush', [0.013 * s, 0.022, 0.0075], [0, 12 * s, -24 * s], 10),
                ],
              ),
              ...[-1, 1].map((n) =>
                thin(
                  [
                    [0.03 * s, 0.036 + n * 0.006, 0.09],
                    [0.088 * s, 0.036 + n * 0.022, 0.094],
                  ],
                  0.0022,
                  'mouse-deep',
                  3,
                ),
              ),
            ]),
            ...eyes([0, 0.066, 0], 0.079, 36, 6, 0.031, 'mouse', { shut: 0.5 }),
            joint('lip', [0, 0.027, 0.09], [ball([0.013, 0.008, 0.009], 'gape', [0, 0, 0.004], 8)]),
          ],
        ),
      ],
    ),
  ],
  moves: [
    { joint: 'all', does: 'hop', slide: [0, 0.04, 0] },
    { joint: 'lip', does: 'speak', slide: [0, -0.009, 0] },
    { joint: 'head', does: 'sway', turn: [0, 0, 9] },
    { joint: 'tail', does: 'sway', turn: [0, 16, 0] },
    { joint: 'ear-left', does: 'flick', turn: [0, 0, -22] },
    { joint: 'ear-right', does: 'flick', turn: [0, 0, 22] },
    ...looking(0.031),
  ],
  goes: 'walk',
  pose: [30, 8, 0],
});

/** Eats first and thinks about wings later. It goes from the back to the front, and gets a little higher on the way. */
{
  const LINKS = [
    [0, 0.05, -0.17, 0.036],
    [0, 0.056, -0.115, 0.044],
    [0, 0.074, -0.056, 0.049],
    [0, 0.082, 0.006, 0.05],
    [0, 0.076, 0.066, 0.05],
  ];
  wild('caterpillar', {
    parts: [
      joint(
        'all',
        [0, 0, 0],
        [
          ...LINKS.flatMap(([x, y, z, r], n) => [
            joint(
              `link-${n}`,
              [x, y, z],
              [
                ball(r, n % 2 ? 'leaf-light' : 'soup', [0, 0, 0], 14),
                ...both((s) => [
                  ball([0.008, 0.012, 0.012], 'yolk', [N(r * 0.93 * s), N(r * 0.22), 0], 7),
                  thin(
                    [
                      [r * 0.45 * s, -r * 0.7, 0],
                      [r * 0.62 * s, 0.006 - y, 0.004],
                    ],
                    [0.012, 0.008],
                    'nut',
                    6,
                  ),
                ]),
              ],
            ),
          ]),
          joint(
            'head',
            [0, 0.1, 0.09],
            [
              ball([0.066, 0.062, 0.058], 'carrot', [0, 0.05, 0.03], 18),
              ...both((s, name) => [
                joint(
                  `feeler-${name}`,
                  [0.026 * s, 0.1, 0.022],
                  [
                    thin(
                      [
                        [0, 0, 0],
                        [0.012 * s, 0.03, 0],
                        [0.028 * s, 0.05, 0.012],
                      ],
                      0.0045,
                      'nut-deep',
                      5,
                      4,
                    ),
                    ball(0.0105, 'nut-deep', [0.03 * s, 0.054, 0.014], 8),
                  ],
                ),
              ]),
              ...eyes([0, 0.056, 0.03], 0.055, 32, 6, 0.027, 'carrot'),
              joint('lip', [0, 0.024, 0.081], [ball([0.017, 0.008, 0.007], 'gape', [0, 0, 0], 9)]),
            ],
          ),
        ],
      ),
    ],
    moves: [
      { joint: 'all', does: 'hop', slide: [0, 0.03, 0] },
      { joint: 'lip', does: 'speak', slide: [0, -0.007, 0.001] },
      { joint: 'head', does: 'sway', turn: [0, 14, 0] },
      { joint: 'link-2', does: 'wag', slide: [0, 0.012, 0] },
      { joint: 'link-1', does: 'wag', slide: [0, 0.007, 0] },
      { joint: 'feeler-left', does: 'flick', turn: [0, 0, -20] },
      { joint: 'feeler-right', does: 'flick', turn: [0, 0, 20] },
      ...looking(0.027),
    ],
    goes: 'walk',
    pose: [48, 14, 0],
  });
}

/** Everybody asks about the weather. */
wild('treefrog', {
  parts: [
    joint(
      'all',
      [0, 0, 0],
      [
        lying([0.1, 0.072, 0.115], 'leaf-light', [0, 0.092, -0.014], [-20, 0, 0], 18),
        ball([0.086, 0.06, 0.09], 'fluff', [0, 0.082, 0.014], 16),
        ...both((s) => [
          // Its legs are folded, and one sees at once that it could.
          lying([0.036, 0.036, 0.072], 'leaf-light', [0.1 * s, 0.05, -0.034], [-14, 24 * s, 0], 12),
          limb([0.112 * s, 0.03, 0.02], [0.108 * s, 0.017, -0.07], [0.017, 0.013], 'leaf', 7),
          thin(
            [
              [0.108 * s, 0.014, -0.066],
              [0.132 * s, 0.01, 0.03],
            ],
            [0.013, 0.01],
            'leaf',
            6,
          ),
          limb([0.07 * s, 0.09, 0.066], [0.082 * s, 0.018, 0.098], [0.02, 0.013], 'leaf-light', 7),
          ...[-1, 0, 1].flatMap((n) => [
            thin(
              [
                [0.082 * s, 0.013, 0.098],
                [(0.082 + n * 0.024) * s, 0.009, 0.128],
              ],
              0.0055,
              'leaf-light',
              4,
            ),
            ball([0.011, 0.008, 0.011], 'leaf-light', [N((0.082 + n * 0.026) * s), 0.008, 0.131], 7),
          ]),
        ]),
        joint(
          'head',
          [0, 0.12, 0.05],
          [
            ball([0.094, 0.056, 0.076], 'leaf-light', [0, 0.026, 0.016], 18),
            ball([0.084, 0.03, 0.066], 'fluff', [0, 0.004, 0.022], 16),
            joint(
              'lip',
              [0, 0, 0],
              [
                thin(
                  [
                    [-0.062, 0.026, 0.072],
                    [-0.034, 0.013, 0.085],
                    [0, 0.007, 0.0895],
                    [0.034, 0.013, 0.085],
                    [0.062, 0.026, 0.072],
                  ],
                  [0.002, 0.0045, 0.0055, 0.0045, 0.002],
                  'gape',
                  6,
                  12,
                ),
              ],
            ),
            ...both((s) => [
              ball(0.036, 'leaf-light', [0.054 * s, 0.07, 0.018], 13),
              patch([0.008, 0.009, 0.05], 'cocoa', [0.083 * s, 0.03, 0.002], [0, -6 * s, 0], 8),
            ]),
            ...both((s, name) => [eye(`eye-${name}`, [0.054 * s, 0.072, 0.018], 0.03, 22 * s, 8, 0.028, 'leaf-light')]),
          ],
        ),
        joint('throat', [0, 0.1, 0.096], [ball([0.044, 0.03, 0.026], 'fluff', [0, 0, 0], 12)]),
      ],
    ),
  ],
  moves: [
    { joint: 'all', does: 'hop', slide: [0, 0.13, 0] },
    { joint: 'throat', does: 'wag', slide: [0, -0.002, 0.008] },
    { joint: 'throat', does: 'speak', slide: [0, 0.004, 0.022] },
    { joint: 'lip', does: 'speak', slide: [0, -0.006, 0.002] },
    { joint: 'head', does: 'sway', turn: [0, 9, 0] },
    ...looking(0.028),
  ],
  goes: 'hop',
  pose: [26, 14, 0],
});

/** Has been taken for a twig since Tuesday, and has not said anything about it. */
wild('stickinsect', {
  parts: [
    joint(
      'all',
      [0, 0, 0],
      [
        {
          shape: 'sweep',
          path: [
            [0, 0.062, -0.27],
            [0.004, 0.085, -0.15],
            [-0.004, 0.118, -0.03],
            [0.002, 0.14, 0.07],
            [0, 0.168, 0.16],
          ],
          r: [0.009, 0.017, 0.014, 0.018, 0.015, 0.019],
          fine: 8,
          rows: 20,
          tone: 'nut',
        },
        // Two buds and a leaf, for whoever still has doubts.
        lying([0.007, 0.007, 0.016], 'nut-deep', [0.014, 0.1, -0.13], [-30, 30, 0], 6),
        lying([0.007, 0.007, 0.015], 'nut-deep', [-0.015, 0.134, 0.0], [-30, -34, 0], 6),
        joint(
          'leaf',
          [0, 0.088, -0.22],
          [
            thin(
              [
                [0, -0.02, 0],
                [0.004, 0.034, -0.02],
              ],
              0.0035,
              'nut-deep',
              4,
            ),
            lying([0.022, 0.006, 0.04], 'leaf-light', [0.008, 0.052, -0.045], [40, -12, 14], 9),
          ],
        ),
        ...[
          [0.128, 0.1, 0.13],
          [0.112, 0.02, 0.124],
          [0.09, -0.12, 0.116],
        ].flatMap(([y, z, wide]) =>
          both((s) => [
            thin(
              [
                [0, y, z],
                [wide * 0.62 * s, y + 0.055, z + (z > 0.05 ? 0.05 : z < 0 ? -0.045 : 0)],
                [wide * s, 0.006, z + (z > 0.05 ? 0.085 : z < 0 ? -0.08 : 0)],
              ],
              0.0058,
              'nut-deep',
              4,
              6,
            ),
          ]),
        ),
        joint(
          'head',
          [0, 0.17, 0.166],
          [
            ball([0.034, 0.032, 0.036], 'nut', [0, 0.012, 0.016], 14),
            ...both((s, name) => [
              joint(
                `feeler-${name}`,
                [0.014 * s, 0.036, 0.034],
                [
                  thin(
                    [
                      [0, 0, 0],
                      [0.03 * s, 0.05, 0.05],
                      [0.05 * s, 0.062, 0.11],
                    ],
                    0.0032,
                    'nut-deep',
                    4,
                    6,
                  ),
                ],
              ),
            ]),
            ...eyes([0, 0.018, 0.016], 0.031, 40, 8, 0.023, 'nut'),
            joint('lip', [0, -0.006, 0.047], [ball([0.01, 0.0045, 0.006], 'gape', [0, 0, 0], 8)]),
          ],
        ),
      ],
    ),
  ],
  moves: [
    { joint: 'all', does: 'sway', turn: [0, 0, 5] },
    { joint: 'all', does: 'hop', slide: [0, 0.03, 0] },
    { joint: 'lip', does: 'speak', slide: [0, -0.006, 0] },
    { joint: 'leaf', does: 'flick', turn: [0, 18, 0] },
    { joint: 'feeler-left', does: 'sway', turn: [0, 14, 0] },
    { joint: 'feeler-right', does: 'sway', turn: [0, -14, 0] },
    ...looking(0.023),
  ],
  goes: 'walk',
  pose: [62, 16, 0],
});

/* ------------------------------------------------------------------ where they turn up */

/** A leaf of the tree: r is how long it is, and it lies with its stalk at "at" and looks along z before it is turned. */
const leaf = (at, long, by, tone = 'leaf-light', fine = 8) => ({
  shape: 'group',
  at,
  turn: by,
  parts: [
    { ...ball([N(long * 0.36), N(long * 0.06), N(long * 0.5)], tone, [0, 0, N(long * 0.46)], fine), matter: 'leaf' },
  ],
});
const { between } = dice(11);
/** The tree has put it out on its own account, where a little light falls on the bark. Somebody sits across it. */
{
  const [x, y, z] = SEAT;
  const wood = (path, r, fine = 6, rows = 8) => ({ ...thin(path, r, 'bark', fine, rows), open: undefined });
  const at = (points, tones) =>
    points.map(([where, by, long = 0.2], n) =>
      leaf(where, near(long * between(0.9, 1.12)), by, tones[n % tones.length]),
    );
  const TONES = ['leaf-light', 'leaf', 'leaf-light', 'soup'];
  out('haunt-twig', {
    parts: [
      ball([0.13, 0.12, 0.07], 'bark', [0, -0.05, 0.0], 9),
      wood(
        [
          [0, -0.12, -0.24],
          [0, -0.02, 0.16],
          [0.1, 0.09, 0.5],
          [x, y - 0.026, z],
          [0.62, 0.2, 0.72],
          [0.82, 0.29, 0.7],
        ],
        [0.066, 0.05, 0.034, 0.027, 0.018, 0.006],
        8,
        18,
      ),
      wood(
        [
          [0.01, 0.01, 0.24],
          [-0.18, 0.12, 0.42],
          [-0.36, 0.27, 0.46],
        ],
        [0.028, 0.018, 0.006],
      ),
      wood(
        [
          [0.6, 0.2, 0.72],
          [0.7, 0.2, 0.86],
          [0.76, 0.24, 0.98],
        ],
        [0.014, 0.009, 0.005],
        5,
        5,
      ),
      ...at(
        [
          [[0.82, 0.29, 0.7], [-24, 100, 0], 0.24],
          [
            [0.8, 0.27, 0.71],
            [10, 40, 12],
          ],
          [[0.72, 0.24, 0.71], [-30, 168, 0], 0.17],
          [[0.76, 0.24, 0.98], [-8, 20, 0], 0.22],
          [[0.73, 0.22, 0.92], [14, 84, -10], 0.17],
          [[-0.36, 0.27, 0.46], [-20, -80, 0], 0.24],
          [
            [-0.32, 0.24, 0.46],
            [6, -24, 14],
          ],
          [[-0.24, 0.17, 0.44], [-34, -140, 0], 0.17],
          [[0.03, 0.02, 0.3], [30, -52, 0], 0.16],
        ],
        TONES,
      ),
    ],
  });
}
/** A bit of bark that is not as firm as the rest. Below it grows a mushroom, which is the doorstep. */
out('haunt-bark', {
  parts: [
    {
      shape: 'turned',
      profile: [
        [0.2, 0],
        [0.19, 0.02],
        [0, 0.018],
      ],
      fine: 20,
      tone: 'coal',
      at: [0, 0, 0.012],
      turn: [90, 0, 0],
      scale: [1, 1, 1.32],
    },
    {
      shape: 'ring',
      r: 0.205,
      thick: 0.034,
      fine: 20,
      sides: 6,
      tone: 'post',
      at: [0, 0, 0.012],
      scale: [1, 1.32, 1],
    },
    joint(
      'flap',
      [-0.225, 0, 0.05],
      [
        {
          shape: 'plate',
          path: 'M0,-0.24 L0.07,-0.31 L0.2,-0.29 L0.33,-0.32 L0.45,-0.21 L0.43,-0.07 L0.47,0.05 L0.44,0.2 L0.34,0.31 L0.2,0.29 L0.09,0.33 L0,0.22 L0.02,0.02 Z',
          thick: 0.045,
          edge: 0.008,
          fine: 1,
          tone: 'bark',
          at: [0, 0, 0.012],
        },
        ...[
          [0.1, -0.05, 0.36, -4],
          [0.2, 0.06, 0.3, 5],
          [0.31, -0.08, 0.34, -3],
          [0.38, 0.1, 0.2, 7],
        ].map(([x, y, long, by]) => lying([0.013, long / 2, 0.012], 'groove', [x, y, 0.034], [0, 0, by], 6)),
        // Somebody has worn it smooth where it is pushed.
        ball([0.026, 0.03, 0.022], 'post', [0.405, -0.06, 0.042], 8),
      ],
    ),
    lying([0.24, 0.05, 0.2], 'cream', [0, -0.345, 0.03], [4, 0, 0], 16),
    lying([0.225, 0.045, 0.185], 'cookie', [0, -0.366, 0.025], [4, 0, 0], 14),
    lying([0.11, 0.03, 0.1], 'cream', [-0.19, -0.45, 0.01], [6, 0, 0], 10),
    lying([0.1, 0.028, 0.09], 'cookie', [-0.19, -0.464, 0.008], [6, 0, 0], 9),
  ],
  moves: [{ joint: 'flap', does: 'part', turn: [0, -124, 0] }],
});
/** Big leaves around a small seat. Whoever sits there believes that they are well hidden. */
{
  const HIGH = 0.4;
  const big = (by, up, long, tone, far = 0.03) => {
    const a = (by * Math.PI) / 180;
    return [
      thin(
        [
          [0, -0.02, 0],
          [Math.sin(a) * 0.05, up * 0.6, Math.cos(a) * 0.05],
          [Math.sin(a) * (0.08 + far), up, Math.cos(a) * (0.08 + far)],
        ],
        [0.014, 0.009],
        'leaf-deep',
        4,
        4,
      ),
      leaf([N(Math.sin(a) * (0.06 + far)), N(up - 0.01), N(Math.cos(a) * (0.06 + far))], long, [16, by, 0], tone, 11),
    ];
  };
  out('haunt-leaves', {
    parts: [
      ...[
        [20, 0.15, 0.5, 'leaf'],
        [82, 0.22, 0.54, 'leaf-light'],
        [146, 0.3, 0.56, 'leaf'],
        [208, 0.34, 0.6, 'leaf-light'],
        [266, 0.24, 0.55, 'leaf'],
        [322, 0.18, 0.5, 'leaf-light'],
      ].flatMap((one) => big(...one)),
      thin(
        [
          [0, -0.02, 0],
          [0.02, 0.2, 0.01],
          [0, HIGH, 0],
        ],
        [0.022, 0.014],
        'leaf-deep',
        5,
        4,
      ),
      { ...lying([0.2, 0.02, 0.23], 'soup', [0, HIGH, 0.03], [2, 0, 0], 16), matter: 'leaf' },
    ],
  });
  haunt('leaves', { thing: 'haunt-leaves', at: [0, HIGH + 0.02, 0.03], wash: ['primrose', 'leaf-light'] });
}
haunt('twigs', { thing: 'haunt-twig', at: SEAT, wash: ['mint', 'leaf-light'] });
haunt('bark', { thing: 'haunt-bark', at: [0, -0.298, 0.13], wash: ['cream', 'cookie'] });
