/*
 * Luna and Sputnik as they stand there. Their pictures in the Plauderkiste are drawn in units of 3.1 millimetres, counted
 * from the ground between their feet, and so is everything in here: x to the right of the picture, y up, z towards us.
 *
 *   node packs/nightisle/workshop/figures.mjs && npx biome check --write packs/nightisle
 */
import { figure, near } from './shapes.mjs';

const UNIT = 0.0031;
const u = (v) => near(v * UNIT, 4);
const all = (list) => list.map(u);
const TAU = Math.PI * 2;

const orb = (r, at, tone, fine = 14, more = {}) => ({
  shape: 'ball',
  r: Array.isArray(r) ? all(r) : u(r),
  fine,
  tone,
  at: all(at),
  ...more,
});
const rod = (a, b, r, tone, fine = 8, more = {}) => ({
  shape: 'limb',
  a: all(a),
  b: all(b),
  r: Array.isArray(r) ? all(r) : u(r),
  fine,
  tone,
  ...more,
});
const line = (path, r, tone, more = {}) => ({
  shape: 'sweep',
  path: path.map(all),
  r: Array.isArray(r) ? all(r) : u(r),
  fine: 5,
  rows: 5,
  open: true,
  tone,
  ...more,
});
const spun = (profile, tone, fine = 32, more = {}) => ({
  shape: 'turned',
  profile: profile.map(all),
  fine,
  tone,
  ...more,
});
const board = ([w, h, d], round, at, tone, more = {}) => ({
  shape: 'slab',
  size: all([w, h, d]),
  round: u(round),
  edge: u(Math.min(d * 0.45, 3)),
  fine: 3,
  bevel: 1,
  tone,
  at: all(at),
  ...more,
});
const joint = (id, at, parts, more = {}) => ({ shape: 'joint', id, at: all(at), parts, ...more });
const group = (at, parts, more = {}) => ({ shape: 'group', at: all(at), parts, ...more });
const star = (r, inner = 0.45) =>
  `M${Array.from({ length: 10 }, (_, n) => {
    const [a, far] = [(n / 10) * TAU, u(n % 2 ? r * inner : r)];
    return `${near(Math.sin(a) * far, 4)},${near(-Math.cos(a) * far, 4)}`;
  }).join(' L')} Z`;

/* ------------------------------------------------------------------ Luna */

/** How far the front of something round and flattened is in front of its middle. */
const front = (x, y, [rx, ry, rz]) => rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2));

{
  const BELLY = { at: [0, 116, 58], r: [73, 96, 41] };
  const feather = (x, y) => {
    const on = (dx, dy) => [x + dx, y + dy, BELLY.at[2] + front(x + dx, y + dy - BELLY.at[1], BELLY.r) + 0.6];
    return line([on(-7, 0), on(0, -5.5), on(7, 0)], 1.7, 'feather-line', { fine: 4, rows: 4 });
  };
  const rows = [
    [172, [-23, 0, 23]],
    [146, [-35, -12, 12, 35]],
    [120, [-23, 0, 23]],
    [94, [-35, -12, 12, 35]],
    [68, [-23, 0, 23]],
  ];
  const HEAD = [124, 106, 104];
  /** The rim of her glasses around one eye, turned as the head is there. */
  const rim = (side) =>
    group([side * 52, 334, 99], [{ shape: 'ring', r: u(38), thick: u(3.1), fine: 26, sides: 8, tone: 'glasses' }], {
      turn: [-1, side * 21, 0],
    });
  const face = [
    [0, 390],
    [-10, 397],
    [-26, 403],
    [-46, 405],
    [-66, 402],
    [-84, 393],
    [-100, 379],
    [-111, 360],
    [-115, 338],
    [-112, 314],
    [-102, 292],
    [-86, 275],
    [-64, 264],
    [-38, 257],
    [0, 254],
  ];
  const curl = (x, y) => ({
    stroke: [
      [x - 8, y],
      [x - 3, y - 5.4],
      [x + 3, y - 5.4],
      [x + 8, y],
    ].map(all),
    line: '#6C71C4',
    wide: u(3.4),
  });
  figure('luna', {
    pen: '#4B4F9C',
    visits: { pace: 0.9, acts: ['gaze', 'think'] },
    body: {
      legs: {
        hinge: all([34, 44, 0]),
        parts: [
          rod([34, 12, 0], [34, 44, 0], [9, 13], 'foot', 9),
          ...[18, 34, 50].flatMap((x, n) => [
            orb([9.5, 8.5, 18], [x, 8.5, n === 1 ? 18 : 14], 'foot', 9),
            orb([3, 3.4, 5], [x, 5, n === 1 ? 35 : 31], 'claw', 6),
          ]),
          orb([8, 7, 13], [34, 7, -10], 'foot', 8),
        ],
      },
      trunk: {
        hinge: all([0, 44, 0]),
        parts: [
          spun(
            [
              [0, 16],
              [38, 18],
              [68, 32],
              [94, 60],
              [108, 100],
              [111, 134],
              [106, 174],
              [90, 212],
              [62, 238],
              [30, 250],
              [0, 252],
            ],
            'feather',
            38,
            { scale: [1, 1, 0.86] },
          ),
          orb(BELLY.r, BELLY.at, 'cream', 30),
          ...rows.flatMap(([y, list]) => list.map((x) => feather(x, y))),
          // Her tail feathers.
          joint(
            'tail',
            [0, 66, -72],
            [
              orb([19, 50, 8], [-24, -22, -34], 'wing', 12, { turn: [50, 0, 14] }),
              orb([19, 50, 8], [24, -22, -34], 'wing', 12, { turn: [50, 0, -14] }),
              orb([21, 56, 9], [0, -22, -40], 'wing-dark', 12, { turn: [54, 0, 0] }),
              line(
                [
                  [0, -8, -20],
                  [0, -30, -50],
                  [0, -44, -72],
                ],
                1.8,
                'feather-blue',
                { fine: 4, rows: 4 },
              ),
            ],
          ),
        ],
      },
      arms: {
        hinge: all([92, 212, 0]),
        parts: [
          orb([17, 82, 47], [107, 142, 2], 'wing', 20, { turn: [0, 0, 8] }),
          orb([11, 38, 15], [119, 82, -24], 'wing-dark', 10, { turn: [-14, 0, 6] }),
          orb([11, 42, 16], [120, 76, 2], 'wing-dark', 10, { turn: [0, 0, 5] }),
          orb([11, 38, 15], [119, 82, 28], 'wing-dark', 10, { turn: [14, 0, 6] }),
          line(
            [
              [119, 178, 16],
              [126, 150, 20],
              [127, 124, 22],
            ],
            1.8,
            'feather-blue',
            { fine: 4, rows: 4 },
          ),
          line(
            [
              [119, 178, -12],
              [126, 150, -16],
              [127, 124, -18],
            ],
            1.8,
            'feather-blue',
            { fine: 4, rows: 4 },
          ),
        ],
        // The chart of the sky, rolled up, is always under this wing.
        right: [
          group(
            [96, 92, 22],
            [
              rod([0, -74, 0], [0, 74, 0], 13, 'paper', 14),
              spun(
                [
                  [13.6, -58],
                  [13.8, -56],
                  [13.8, 56],
                  [13.6, 58],
                ],
                'chart',
                16,
              ),
              ...[
                [40, 0.3, 3],
                [26, 1.1, 2.4],
                [-22, 0.2, 2.6],
                [-38, 0.9, 3],
                [-46, 0.1, 2.2],
              ].map(([y, a, r]) => orb(r, [Math.sin(a) * 13.6, y, Math.cos(a) * 13.6], 'star', 5)),
              spun(
                [
                  [14.2, -6],
                  [15.2, -5],
                  [15.2, 5],
                  [14.2, 6],
                ],
                'glasses',
                14,
              ),
            ],
            { turn: [62, 0, -38] },
          ),
        ],
      },
      head: {
        hinge: all([0, 236, 0]),
        skull: [orb(HEAD, [0, 336, 0], 'feather', 44)],
        face: {
          ink: '#2B2147',
          eyes: { at: all([52, 334]), size: all([30, 32]), iris: '#F2B92E' },
          brows: { ink: '#8A7A66' },
          cheeks: { ink: '#F4A6A0' },
          marks: [
            {
              area: [
                ...face,
                ...face
                  .slice(1, -1)
                  .reverse()
                  .map(([x, y]) => [-x, y]),
              ].map(all),
              fill: '#F6EEDF',
              line: '#E4D6C4',
              wide: u(5),
            },
            curl(-14, 424),
            curl(14, 424),
            curl(0, 412),
          ],
        },
        parts: [
          // Her ears, which are none.
          ...[-1, 1].map((side) =>
            joint(
              side < 0 ? 'ear-left' : 'ear-right',
              [side * 82, 398, -8],
              [
                rod([0, 0, 0], [side * 18, 82, -6], [30, 3], 'feather', 14),
                line(
                  [
                    [side * 3, 14, 27],
                    [side * 11, 44, 16],
                    [side * 16, 70, 4],
                  ],
                  2.2,
                  'feather-blue',
                  { fine: 4, rows: 4 },
                ),
              ],
            ),
          ),
          // The beak: only the lower half of it moves.
          orb([14, 19, 17], [0, 296, 103], 'beak', 16),
          joint('beak', [0, 290, 98], [orb([9.5, 11, 12], [0, -9, 4], 'beak-low', 12)]),
          rim(-1),
          rim(1),
          line(
            [
              [-16, 341, 111],
              [0, 345, 114],
              [16, 341, 111],
            ],
            3,
            'glasses',
            { fine: 6, rows: 5 },
          ),
          ...[-1, 1].map((side) =>
            line(
              [
                [side * 87, 340, 85],
                [side * 112, 345, 52],
                [side * 123, 346, 12],
              ],
              2.6,
              'glasses',
            ),
          ),
        ],
      },
      moves: [
        { joint: 'beak', does: 'speak', turn: [24, 0, 0] },
        { joint: 'ear-left', does: 'flick', turn: [0, 0, 13] },
        { joint: 'ear-right', does: 'flick', turn: [0, 0, -13] },
        { joint: 'tail', does: 'wag', turn: [5, 0, 0] },
        { joint: 'tail', does: 'step', turn: [0, 9, 0] },
      ],
    },
    sign: [
      {
        area: [
          [-0.36, -0.2],
          [-0.31, -0.45],
          [-0.14, -0.3],
        ],
        fill: '#4B4F9C',
        line: '#33366F',
        wide: 0.02,
      },
      {
        area: [
          [0.36, -0.2],
          [0.31, -0.45],
          [0.14, -0.3],
        ],
        fill: '#4B4F9C',
        line: '#33366F',
        wide: 0.02,
      },
      { oval: [0, 0.02, 0.4, 0.34], fill: '#4B4F9C', line: '#33366F', wide: 0.02 },
      { oval: [-0.16, 0.05, 0.19, 0.2], fill: '#F6EEDF' },
      { oval: [0.16, 0.05, 0.19, 0.2], fill: '#F6EEDF' },
      { oval: [-0.16, 0.03, 0.115, 0.12], fill: '#FFFFFF', line: '#E0527B', wide: 0.026 },
      { oval: [0.16, 0.03, 0.115, 0.12], fill: '#FFFFFF', line: '#E0527B', wide: 0.026 },
      { oval: [-0.15, 0.035, 0.055, 0.06], fill: '#2B2147' },
      { oval: [0.15, 0.035, 0.055, 0.06], fill: '#2B2147' },
      {
        area: [
          [-0.045, 0.12],
          [0.045, 0.12],
          [0, 0.23],
        ],
        fill: '#F2A33A',
      },
    ],
  });
}

/* ------------------------------------------------------------------ Sputnik */

{
  const DEEP = 0.86;
  const suit = [
    [0, 46],
    [48, 48],
    [74, 64],
    [88, 98],
    [92, 146],
    [87, 188],
    [70, 222],
    [46, 240],
    [18, 247],
    [0, 247],
  ];
  /** The front of his suit, at some height. */
  const chest = 92 * DEEP;
  const shell = (r, from, to) =>
    Array.from({ length: 11 }, (_, n) => {
      const a = ((from + ((to - from) * n) / 10) * Math.PI) / 180;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  figure('sputnik', {
    pen: '#B8325C',
    visits: { pace: 1.15, acts: ['peer', 'wave'] },
    body: {
      legs: {
        hinge: all([42, 68, 0]),
        parts: [
          rod([42, 24, 0], [42, 68, 0], [27, 27], 'suit', 18),
          spun(
            [
              [27.4, 34],
              [29, 35.5],
              [29, 42.5],
              [27.4, 44],
            ],
            'red',
            20,
            { at: all([42, 0, 0]) },
          ),
          orb([33, 21, 41], [44, 18, 10], 'navy', 18),
          board([74, 96, 13], 34, [44, 6.5, 8], 'sole', { turn: [-90, 0, 0], fine: 6 }),
        ],
      },
      trunk: {
        hinge: all([0, 68, 0]),
        parts: [
          spun(suit, 'suit', 36, { scale: [1, 1, DEEP] }),
          spun(
            [
              [73, 59],
              [79, 62],
              [87, 80],
              [84, 86],
            ],
            'navy',
            32,
            { scale: [1.015, 1, DEEP * 1.015] },
          ),
          board([25, 19, 8], 4, [0, 73, chest - 5], 'gold', { turn: [-16, 0, 0] }),
          rod([0, 214, 66], [0, 184, chest - 2], 2, 'seam', 6),
          // What he has on his chest: it beeps, and nobody knows why.
          group(
            [0, 146, chest],
            [
              board([82, 64, 13], 11, [0, 0, 0], 'navy', { fine: 4 }),
              board([41, 27, 4], 5, [-12, 11, 7], 'screen'),
              line(
                [
                  [-28, 9, 9.6],
                  [-21, 9, 9.6],
                  [-17, 17, 9.6],
                  [-11, 3, 9.6],
                  [-7, 9, 9.6],
                  [4, 9, 9.6],
                ],
                1.3,
                'screen-line',
                { fine: 4, rows: 10 },
              ),
              orb([6, 6, 4], [23, 16, 6.5], 'red-lamp', 8),
              orb([5, 5, 3.6], [23, -1, 6.5], 'gold-lamp', 8),
              board([14, 10, 5], 3, [-25, -16, 7], 'suit'),
              board([14, 10, 5], 3, [-6, -16, 7], 'sole'),
              board([26, 10, 5], 3, [19, -16, 7], 'blue'),
            ],
            { turn: [2, 0, 0] },
          ),
          // The ring that the helmet is screwed to.
          {
            shape: 'ring',
            r: u(61),
            thick: u(10),
            fine: 28,
            sides: 9,
            tone: 'navy',
            at: all([0, 243, 0]),
            turn: [90, 0, 0],
          },
          {
            shape: 'ring',
            r: u(69.5),
            thick: u(2.2),
            fine: 28,
            sides: 5,
            tone: 'blue',
            at: all([0, 246, 0]),
            turn: [90, 0, 0],
          },
          ...[-42, 0, 42].map((turn) => {
            const a = (turn * Math.PI) / 180;
            return orb(4.4, [Math.sin(a) * 70, 239, Math.cos(a) * 70], 'gold', 6);
          }),
          // Everything on his back, which gives way as soon as he lies down.
          joint(
            'pack',
            [0, 160, -84],
            [
              board([176, 148, 52], 28, [0, 0, -14], 'pack', { fine: 5, bevel: 2, edge: u(10) }),
              board([70, 60, 10], 12, [0, -14, -42], 'pack-dark', { fine: 4 }),
              ...[-1, 1].map((side) => rod([side * 96, -40, -14], [side * 96, 34, -14], 15, 'pack-dark', 12)),
              // The helmet, open.
              group(
                [0, 180, 36],
                [
                  spun([...shell(115, 90, -4), ...shell(125, -4, 90)], 'helmet', 40),
                  {
                    shape: 'ring',
                    r: u(120),
                    thick: u(5.4),
                    fine: 40,
                    sides: 8,
                    tone: 'seam',
                    at: all([0, -8, 0]),
                    turn: [90, 0, 0],
                  },
                ],
                { turn: [-90, 0, 0] },
              ),
              // The visor, pushed up out of the way.
              {
                shape: 'band',
                path: [-52, -34, -17, 0, 17, 34, 52].map((turn) => {
                  const a = (turn * Math.PI) / 180;
                  return all([Math.sin(a) * 129, 180 + Math.cos(a) * 129, 22]);
                }),
                wide: [u(14), u(40), u(52), u(56), u(52), u(40), u(14)],
                thick: u(5),
                across: [0, 0, 1],
                fine: 6,
                rows: 18,
                tone: 'gold',
              },
              joint(
                'antenna',
                [84, 60, -6],
                [
                  rod([0, 0, 0], [40, 164, -4], [3.4, 2.4], 'steel', 6),
                  rod([7, 28, 0], [20, 26, 0], 2.4, 'steel', 6),
                  orb(10, [41, 170, -4], 'red-lamp', 10),
                ],
              ),
            ],
          ),
          // The tail has a hole of its own in the suit.
          orb([19, 19, 10], [0, 78, -76], 'navy', 12),
          joint(
            'tail',
            [0, 76, -80],
            [
              line(
                [
                  [0, 0, 0],
                  [0, -14, -34],
                  [0, -4, -66],
                  [0, 28, -84],
                  [0, 52, -86],
                ],
                [12, 15, 16, 14, 4],
                { along: 'y', tones: ['fur', 'fur-light'], at: [u(32)] },
                { fine: 10, rows: 14, open: undefined },
              ),
            ],
          ),
        ],
      },
      arms: {
        hinge: all([76, 214, 0]),
        parts: [
          rod([80, 208, 0], [103, 136, 4], [23, 19], 'suit', 16),
          line(
            [
              [107, 171, 20],
              [120, 170, 8],
              [122, 172, -8],
            ],
            1.7,
            'seam',
            { fine: 4, rows: 4 },
          ),
          rod([104, 134, 4], [107, 122, 5], 21, 'red', 16),
          orb([18, 22, 21], [109, 101, 8], 'glove', 14),
          orb([7, 12, 8], [95, 104, 21], 'glove', 8, { turn: [0, 0, -20] }),
        ],
        left: [
          group(
            [-108, 184, 2],
            [
              spun(
                [
                  [15, 0],
                  [15, 3],
                  [0, 3.6],
                ],
                'blue',
                18,
              ),
              { shape: 'plate', path: star(11), thick: u(2.4), tone: 'gold', at: all([0, 4.4, 0]), turn: [-90, 0, 0] },
            ],
            { turn: [0, 0, 74] },
          ),
        ],
      },
      head: {
        hinge: all([0, 250, 0]),
        skull: [orb([92, 86, 86], [0, 334, 0], 'fur', 42), orb([55, 41, 42], [0, 296, 62], 'fur-light', 30)],
        face: {
          ink: '#5A3A22',
          eyes: { at: all([41, 351]), size: all([20, 23]), iris: '#3A2418' },
          brows: { ink: '#6B4526' },
          mouth: { at: u(287), wide: u(22), look: 'snout' },
          cheeks: { ink: '#F4A6A0' },
          marks: [
            { oval: all([42, 350, 35, 37]), fill: '#8A5A33' },
            {
              area: [
                [0, 420],
                [8, 402],
                [12, 380],
                [13, 356],
                [11, 334],
                [0, 326],
                [-11, 334],
                [-13, 356],
                [-12, 380],
                [-8, 402],
              ].map(all),
              fill: '#FFF8EC',
            },
            ...[-1, 1].flatMap((side) =>
              [
                [30, 292],
                [22, 282],
                [36, 280],
              ].map(([x, y]) => ({ oval: all([side * x, y, 2.6, 2.6]), fill: '#C9B8A0' })),
            ),
          ],
        },
        parts: [
          orb([17, 11.5, 12], [0, 306, 101], 'nose', 16),
          orb([5, 2.6, 2.4], [-5.5, 312, 110.5], 'suit', 6),
          ...[-1, 1].map((side) =>
            joint(
              side < 0 ? 'ear-left' : 'ear-right',
              [side * 70, 398, -4],
              [
                orb([25, 63, 15], [side * 29, -54, 4], side < 0 ? 'ear' : 'ear-dark', 18, {
                  turn: [0, side * 12, side * 19],
                }),
                line(
                  [
                    [side * 34, -24, 20],
                    [side * 42, -56, 20],
                    [side * 42, -86, 17],
                  ],
                  2,
                  'ear-line',
                  { fine: 4, rows: 4 },
                ),
              ],
            ),
          ),
        ],
      },
      moves: [
        { joint: 'tail', does: 'wag', turn: [0, 26, 0] },
        { joint: 'ear-left', does: 'flick', turn: [0, 0, -14] },
        { joint: 'ear-right', does: 'flick', turn: [0, 0, 14] },
        { joint: 'ear-left', does: 'step', turn: [0, 0, -5] },
        { joint: 'ear-right', does: 'step', turn: [0, 0, -5] },
        { joint: 'antenna', does: 'sway', turn: [3, 0, 3] },
      ],
    },
    sign: [
      { oval: [0, 0, 0.45, 0.43], fill: '#E3E8F1', line: '#8791AB', wide: 0.022 },
      { oval: [0, 0.06, 0.33, 0.31], fill: '#D39A5B' },
      { oval: [0.15, 0, 0.12, 0.13], fill: '#8A5A33' },
      { oval: [0, 0.2, 0.2, 0.15], fill: '#FFF8EC' },
      { oval: [-0.145, 0.01, 0.045, 0.055], fill: '#3A2418' },
      { oval: [0.145, 0.01, 0.045, 0.055], fill: '#2B1810' },
      { oval: [0, 0.14, 0.065, 0.045], fill: '#2B2330' },
      { oval: [-0.33, 0.04, 0.075, 0.2], fill: '#8A5A33' },
      { oval: [0.33, 0.04, 0.075, 0.2], fill: '#7A4E2B' },
    ],
  });
}
