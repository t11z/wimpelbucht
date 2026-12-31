/*
 * The island as those have drawn it who have been there: for its own map, for the sea chart, and as a sign. In metres, x to
 * the right and y down, and whatever stands upright has its foot in 0, 0. island.mjs puts it where it belongs.
 */
import { near } from './shapes.mjs';

const INK = 'ink';
const POST = '#B97C4E';
const BEAM = '#9C6643';
const PLANK = '#E8BC82';
const PAPER = '#FFF8EC';
const NIGHT = '#4F55C4';
const SOFT = '#8286EA';
const PALE = '#E6E9FF';
const STAR = '#FFF7CE';
const MOON = '#FFF1B8';
const GOLD = '#F2B92E';
const RED = '#E0527B';
const SUIT = '#F4F6FA';
const STEEL = '#6D779A';
const NAVY = '#2E3A59';
const STEM = '#EFE8FF';

/* ------------------------------------------------------------------ with one pen */

const oval = (x, y, a, b, fill, wide = 0, line = INK) => ({
  oval: [near(x), near(y), near(a), near(b)],
  ...(fill && { fill }),
  ...(wide && { line, wide }),
});
const area = (points, fill, wide = 0, line = INK) => ({
  area: points.map((at) => at.map((v) => near(v))),
  ...(fill && { fill }),
  ...(wide && { line, wide }),
});
const stroke = (points, line, wide) => ({ stroke: points.map((at) => at.map((v) => near(v))), line, wide });
const box = (x, y, w, h, fill, wide) =>
  area(
    [
      [x - w / 2, y],
      [x - w / 2, y - h],
      [x + w / 2, y - h],
      [x + w / 2, y],
    ],
    fill,
    wide,
  );
/** Part of the way around something oval. In degrees: 0 is to the right, and 90 below. */
const arc = (x, y, a, b, from, to, many = 8) =>
  Array.from({ length: many + 1 }, (_, n) => {
    const turn = ((from + ((to - from) * n) / many) * Math.PI) / 180;
    return [x + a * Math.cos(turn), y + b * Math.sin(turn)];
  });
/** A cap: round above, and below it hangs through a little. */
const dome = (x, y, a, b, hang) => [...arc(x, y, a, b, 180, 360, 16), ...arc(x, y, a, hang, 0, 180, 10).slice(1, -1)];
/** A star with so many points. */
const star = (x, y, r, points = 4, inner = 0.34, turn = 0) =>
  Array.from({ length: points * 2 }, (_, n) => {
    const angle = ((turn - 90 + (n * 180) / points) * Math.PI) / 180;
    const far = n % 2 ? r * inner : r;
    return [x + far * Math.cos(angle), y + far * Math.sin(angle)];
  });

/* ------------------------------------------------------------------ what grows there */

const CAPS = {
  rose: ['#FF93CC', '#FFD0E8'],
  mint: ['#7CF0D4', '#CFFDF1'],
  violet: ['#B696FF', '#DCCBFF'],
  gold: ['#FFD774', '#FFF0C6'],
};
/** A mushroom as tall as a tree. lean: so far its cap stands to one side. */
function giant(kind, wide, high, lean) {
  const [cap, gill] = CAPS[kind];
  const y = -high * 0.5;
  const dot = (u, v, r) => oval(lean + u * wide, y - v * high * 0.5, r, r * 0.78, '#FFFFFF');
  return [
    area(
      [
        [-0.78, 0.2],
        [lean * 0.4 - 0.44, y * 0.55],
        [lean - 0.5, y],
        [lean + 0.5, y],
        [lean * 0.4 + 0.44, y * 0.55],
        [0.78, 0.2],
      ],
      STEM,
      0.2,
    ),
    oval(lean, y, wide, wide * 0.24, gill, 0.2),
    area(dome(lean, y - 0.04, wide, high * 0.5, wide * 0.08), cap, 0.22),
    dot(-0.55, 0.34, 0.36),
    dot(-0.12, 0.7, 0.44),
    dot(0.42, 0.5, 0.34),
    dot(0.7, 0.18, 0.24),
    dot(0.05, 0.22, 0.26),
  ];
}
const GIANTS = {
  'giant-rose': ['rose', 3, 6.4, 0.3],
  'giant-mint': ['mint', 2.6, 5.2, -0.25],
  'giant-violet': ['violet', 3.4, 7.4, 0.35],
  'giant-gold': ['gold', 2.3, 4.2, -0.2],
};
/** One that is not taller than a knee. */
const little = (x, y, kind) => [
  stroke(
    [
      [x, y],
      [x, y - 0.6],
    ],
    STEM,
    0.34,
  ),
  area(dome(x, y - 0.55, 0.62, 0.62, 0.12), CAPS[kind][0], 0.13),
];

/* ------------------------------------------------------------------ what has been put up there */

const signal = [
  stroke(
    [
      [0, 0],
      [0, -2.4],
    ],
    POST,
    0.34,
  ),
  area(
    [
      [-1.05, -0.72],
      [1.05, -0.56],
      [1.05, -1.24],
      [-1.05, -1.4],
    ],
    PLANK,
    0.14,
  ),
  ...[-160, -125, -90, -55, -20].map((turn) => {
    const [x, y] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    return stroke(
      [
        [x * 1.35, -3 + y * 1.35],
        [x * 1.85, -3 + y * 1.85],
      ],
      '#FFE88C',
      0.24,
    );
  }),
  oval(0, -3, 0.98, 0.98, NAVY, 0.16),
  oval(0, -3, 0.62, 0.62, '#FFE88C'),
];
const list = [
  ...[-0.8, 0.8].map((x) =>
    stroke(
      [
        [x, 0],
        [x, -2.6],
      ],
      BEAM,
      0.26,
    ),
  ),
  box(0, -0.75, 2.1, 1.6, PAPER, 0.15),
  ...[-2, -1.6, -1.2].map((y, n) =>
    stroke(
      [
        [-0.7, y],
        [[0.6, 0.35, 0.7][n], y],
      ],
      '#8C9BF2',
      0.14,
    ),
  ),
  area(dome(0, -2.5, 1.9, 1.3, 0.24), CAPS.gold[0], 0.2),
  oval(-0.95, -2.98, 0.24, 0.18, '#FFFFFF'),
  oval(-0.1, -3.4, 0.3, 0.2, '#FFFFFF'),
  oval(0.95, -3.05, 0.22, 0.17, '#FFFFFF'),
];
/** A mailbox that would rather be a rocket. */
const mailbox = [
  stroke(
    [
      [0, 0],
      [0, -1.4],
    ],
    STEEL,
    0.3,
  ),
  area(
    [
      [-0.8, -1.3],
      [-1.45, -0.95],
      [-1.15, -1.8],
    ],
    RED,
    0.13,
  ),
  oval(0, -1.85, 1.2, 0.72, SUIT, 0.16),
  area(
    [
      [-0.35, -2.4],
      [-0.15, -3.2],
      [0.35, -2.45],
    ],
    RED,
    0.13,
  ),
  oval(0.55, -1.85, 0.42, 0.5, NAVY),
  oval(0.55, -1.75, 0.1, 0.1, GOLD),
];
/** Three boxes on a table, and one never knows which of them is the right one. */
const workbench = [
  ...[-1.5, 1.5].map((x) =>
    stroke(
      [
        [x, 0],
        [x * 0.94, -1.1],
      ],
      BEAM,
      0.26,
    ),
  ),
  ...[-1.05, 0, 1.05].flatMap((x, n) => [
    ...[-0.24, 0.02, 0.26].map((dx, k) =>
      oval(x + dx, -2.1 - 0.1 * ((k + n) % 2), 0.19, 0.17, n === k ? '#C6CEE0' : GOLD),
    ),
    box(x, -1.3, 0.86, 0.72, '#F0CB96', 0.13),
  ]),
  box(0, -1.02, 3.9, 0.34, PLANK, 0.15),
];
const mast = [
  stroke(
    [
      [0, 0],
      [0, -6.6],
    ],
    POST,
    0.28,
  ),
  area(
    [
      [0.12, -6.3],
      [2.3, -5.55],
      [0.12, -4.8],
    ],
    'pennant',
    0.16,
  ),
  area(star(0, -7.1, 0.62, 5, 0.48), STAR, 0.12),
];
const telescope = [
  ...[-1.05, 0.25, 1.05].map((x) =>
    stroke(
      [
        [0.05, -2.5],
        [x, 0],
      ],
      BEAM,
      0.24,
    ),
  ),
  area(
    [
      [1.15, -1.75],
      [1.5, -2.2],
      [-1.2, -4.5],
      [-1.85, -3.75],
    ],
    '#FFC95E',
    0.16,
  ),
  area(
    [
      [-1.05, -4.62],
      [-2.05, -3.47],
      [-2.5, -3.85],
      [-1.5, -5],
    ],
    GOLD,
    0.16,
  ),
];
const rocket = [
  area(
    [
      [-1.35, -3],
      [-2.75, -0.7],
      [-2.7, 0.5],
      [-1.2, -0.9],
    ],
    RED,
    0.2,
  ),
  area(
    [
      [1.35, -3],
      [2.75, -0.7],
      [2.7, 0.5],
      [1.2, -0.9],
    ],
    RED,
    0.2,
  ),
  box(0, -0.2, 1.7, 0.9, STEEL, 0.18),
  area(
    [
      ...[
        [1.15, -0.85],
        [1.6, -2.4],
        [1.65, -4],
        [1.35, -5.6],
        [0.8, -6.8],
        [0, -7.9],
      ],
      ...[
        [-0.8, -6.8],
        [-1.35, -5.6],
        [-1.65, -4],
        [-1.6, -2.4],
        [-1.15, -0.85],
      ],
    ],
    SUIT,
    0.22,
  ),
  area(
    [
      [1.24, -5.9],
      [0.8, -6.85],
      [0, -7.95],
      [-0.8, -6.85],
      [-1.24, -5.9],
    ],
    RED,
    0.2,
  ),
  oval(0, -4.3, 0.72, 0.72, '#BFE9FF', 0.2, GOLD),
  // A ladder for whoever is not quite as tall as a rocket.
  ...[-0.42, 0.42].map((x) =>
    stroke(
      [
        [x, 0.5],
        [x, -2.3],
      ],
      GOLD,
      0.17,
    ),
  ),
  ...[0, -0.7, -1.4, -2.1].map((y) =>
    stroke(
      [
        [-0.42, y],
        [0.42, y],
      ],
      GOLD,
      0.15,
    ),
  ),
];

/* ------------------------------------------------------------------ who sleeps there */

const TAIL = [
  [5.6, -2.2],
  [6.9, -0.6],
  [6.7, 1.3],
  [5, 2.6],
  [2.7, 3],
  [0.7, 2.7],
];
/** The Night, and what her fur has to show. */
const night = [
  // Her tail has the colours of a morning, the brightest at its tip.
  stroke(TAIL, INK, 2.5),
  stroke(TAIL, '#A872E6', 2),
  stroke(TAIL.slice(2), '#FF93B4', 2),
  stroke(TAIL.slice(3), '#FFBE93', 2),
  stroke(TAIL.slice(4), '#FFE3A6', 2),
  oval(0.9, -2.6, 6, 4.3, NIGHT, 0.26),
  // A few of the stars that she carries, and one of their pictures: it is a ring, and some say a doughnut.
  ...[
    [-1.8, -4.9, 0.5],
    [4.6, -4.2, 0.42],
    [2.2, -0.6, 0.36],
  ].map(([x, y, r]) => area(star(x, y, r), STAR)),
  ...arc(1.6, -3.7, 1.35, 1.1, 0, 300, 5).map(([x, y]) => oval(x, y, 0.17, 0.17, STAR)),
  ...[
    [3.9, -2.4],
    [5.2, -2.2],
    [-0.2, -5.9],
    [3.4, -5.6],
    [4.2, -0.4],
  ].map(([x, y]) => oval(x, y, 0.13, 0.13, PALE)),
  ...[-4.7, -0.7].flatMap((x) => [oval(x, -2.6, 1.15, 1.15, NIGHT, 0.24), oval(x, -2.5, 0.6, 0.6, SOFT)]),
  oval(-2.7, -0.1, 3.4, 2.7, NIGHT, 0.26),
  oval(-2.7, 1.3, 1.6, 0.95, SOFT),
  ...[-4.35, -1.05].map((x) => stroke(arc(x, -0.45, 0.72, 0.5, 165, 15, 6), PALE, 0.26)),
  oval(-2.7, 0.75, 0.5, 0.34, '#FFA6CB', 0.12),
  stroke(
    [
      [-3.1, 1.6],
      [-2.7, 1.74],
      [-2.3, 1.6],
    ],
    '#241E66',
    0.16,
  ),
  ...[-5.1, -0.6].map((x) => oval(x, 2.35, 1.15, 0.7, NIGHT, 0.24)),
  // Whoever sleeps like that can be heard on paper.
  ...[
    [-6.6, -4.6, 0.8],
    [-7.7, -6.1, 1.1],
  ].map(([x, y, s]) =>
    stroke(
      [
        [x - s / 2, y - s / 2],
        [x + s / 2, y - s / 2],
        [x - s / 2, y + s / 2],
        [x + s / 2, y + s / 2],
      ],
      NIGHT,
      0.3,
    ),
  ),
];
/** The moon on his rope. He goes when she goes. */
const moon = [
  stroke(
    [
      [0, -0.9],
      [0.35, -2.2],
      [-0.1, -3.6],
      [0.1, -5],
    ],
    '#F0DCAE',
    0.22,
  ),
  box(0, 0, 1.3, 0.55, NAVY, 0.14),
  box(0, -0.45, 0.7, 0.5, NAVY, 0.14),
  oval(0, -1.05, 0.72, 0.28, NAVY, 0.14),
  oval(0.1, -7.5, 2.55, 2.55, MOON, 0.24),
  oval(-1.1, -8.9, 0.5, 0.36, '#F0D48E'),
  oval(1.5, -8.6, 0.36, 0.42, '#F0D48E'),
  oval(1.1, -5.8, 0.42, 0.28, '#F0D48E'),
  ...[-0.85, 1.05].map((x) => stroke(arc(x, -7.8, 0.5, 0.36, 165, 15, 5), '#94643A', 0.2)),
  ...[-1.35, 1.55].map((x) => oval(x, -6.9, 0.36, 0.24, '#FFC59A')),
  stroke(arc(0.1, -7, 0.55, 0.36, 160, 20, 5), '#94643A', 0.18),
];

/* ------------------------------------------------------------------ what has been brought */

const table = [
  ...[-1.7, 1.7].map((x) =>
    stroke(
      [
        [x, 0],
        [x * 0.86, -1.3],
      ],
      BEAM,
      0.26,
    ),
  ),
  area(
    [
      [-2.5, -1.15],
      [-2.1, -2.35],
      [2.1, -2.35],
      [2.5, -1.15],
    ],
    PLANK,
    0.18,
  ),
];
const benches = [
  ...[-1.6, 1.6].map((x) =>
    stroke(
      [
        [x, 0.75],
        [x, 0.1],
      ],
      '#9C8F86',
      0.28,
    ),
  ),
  box(0, 0.2, 4.4, 0.42, '#C9BBA8', 0.16),
];
/** It has been tucked in, with a pillow. */
const cloth = [
  area(
    [
      [-1.55, -0.72],
      [-1.35, -2.35],
      [2.1, -2.35],
      [2.5, -1.15],
      [2.5, -0.72],
    ],
    '#5A62C9',
    0.16,
  ),
  area(
    [
      [-1.75, -0.72],
      [-1.5, -2.35],
      [-0.9, -2.35],
      [-1.05, -0.72],
    ],
    '#F6F1FF',
    0.12,
  ),
  oval(-1.95, -1.75, 0.34, 0.5, '#FFE9B8', 0.12),
];
const jars = [-0.3, 0.9, 1.8].flatMap((x, n) => [
  box(x, -2.1 + 0.14 * n, 0.5, 0.62, '#C8FBFF', 0.1),
  oval(x, -2.42 + 0.14 * n, 0.16, 0.13, '#FFE9A8'),
]);
/** Four of them, for three. */
const doughnuts = [0.1, 0.62, 1.14].flatMap((x, n) => [
  oval(x, -1.42 - 0.02 * n, 0.3, 0.22, '#E9A858', 0.09),
  oval(x, -1.48 - 0.02 * n, 0.15, 0.08, '#FFFFFF'),
]);
/** Something to hang a morning on. */
const pole = [
  stroke(
    [
      [0, 0],
      [0, -8.4],
    ],
    BEAM,
    0.34,
  ),
  stroke(
    [
      [0.5, -7.7],
      [-3, -7.7],
    ],
    BEAM,
    0.3,
  ),
  stroke(
    [
      [0, -6.4],
      [-1.4, -7.7],
    ],
    BEAM,
    0.2,
  ),
];
const sun = [
  stroke(
    [
      [-2.8, -7.6],
      [-2.8, -4.4],
    ],
    '#F0DCAE',
    0.2,
  ),
  area(star(-2.8, -3.2, 1.95, 12, 0.72), '#FF9F45', 0.13),
  oval(-2.8, -3.2, 1.28, 1.28, '#FFD84F', 0.13),
  ...[-3.22, -2.38].map((x) => oval(x, -3.4, 0.13, 0.16, '#A9552A')),
  stroke(arc(-2.8, -3.05, 0.5, 0.36, 160, 20, 5), '#A9552A', 0.15),
];
const rooster = [
  area(
    [
      [-0.75, -8.5],
      [-1.15, -9.6],
      [-0.45, -9.2],
      [0.35, -9.35],
      [0.5, -10],
      [0.95, -9.95],
      [1, -9.3],
      [0.7, -8.5],
    ],
    '#C6CEE0',
    0.14,
  ),
  oval(0.72, -10.15, 0.26, 0.2, RED, 0.1),
  area(
    [
      [1, -9.8],
      [1.42, -9.62],
      [1, -9.48],
    ],
    GOLD,
    0.08,
  ),
];

/* ------------------------------------------------------------------ the sheets */

/** All that is drawn on the map of the island. Where it is comes from the island itself. */
export function landed({ hollow, base, at, giants, moored, meal, hung, rings, grown }) {
  const role = (of, spot, sketch) => ({ at: spot, of, sketch });
  const brought = (list_, order, spot, sketch) => ({ at: spot, brought: { list: list_, order }, sketch });
  /** So that the pictures at the same place come one after the other, the next one stands a hair in front. */
  const before = ([x, z], n) => [x, near(z + n * 0.01)];
  return {
    ground: [
      // Whatever shines lights up the meadow around it.
      ...giants.map(([, [x, z]]) => oval(x, z, 3.7, 1.7, '#B6F5E0')),
      // Nobody has ever seen them dance.
      ...rings.flatMap(([x, z]) =>
        arc(x, z, 1.2, 0.8, 20, 380, 8)
          .slice(1)
          .flatMap(([u, v]) => [
            oval(u, v + 0.12, 0.13, 0.2, STEM),
            oval(u, v - 0.1, 0.32, 0.22, '#F2FFFF', 0.07, '#4FA3B4'),
          ]),
      ),
      ...grown.slice(0, 18).flatMap(({ at: [x, z], kind }) => little(x, z, kind)),
    ],
    stands: [
      ...giants.map(([kind, spot]) => ({ at: spot, sketch: giant(...GIANTS[kind]) })),
      { at: hollow, who: 'night', sketch: night },
      { at: moored, who: 'night', sketch: moon },
      role('bell', at.signal, signal),
      role('list', at.list, list),
      role('mail', at.mailbox, mailbox),
      role('swap', at.workbench, workbench),
      role('mast', at.mast, mast),
      // It would stand behind Luna's house on paper, so it has stepped aside.
      { at: [near(at.telescope[0] + 2.6), at.telescope[1]], sketch: telescope },
      { at: [base[0], near(base[1] + 0.8)], sketch: rocket },
      brought('table', 'table', meal, table),
      brought('table', 'cloth', before(meal, 1), cloth),
      brought('table', 'lamps', before(meal, 2), jars),
      brought('food', 'doughnuts', before(meal, 3), doughnuts),
      brought('table', 'benches', before(meal, 4), benches),
      brought('morning', 'pole', hung, pole),
      brought('morning', 'sun', before(hung, 1), sun),
      brought('morning', 'rooster', before(hung, 2), rooster),
    ],
    notes: [
      { by: 'luna', at: [-1.2, -26.4], size: 2.1, turn: -3, lines: { de: ['Psst.'] } },
      { by: 'luna', at: [-22.8, -18.8], size: 1.4, turn: -4, lines: { de: ['Den Sternen', 'drei Meter', 'näher.'] } },
      // They look alike, and somebody has already been waiting for the house to take off.
      { by: 'sputnik', at: [34.4, -17.8], size: 1.35, turn: 3, lines: { de: ['Haus.', 'Rakete', 'ist links.'] } },
      { by: 'bolle', at: [-21, 37], size: 1.7, turn: 2, lines: { de: ['Mittags angelegt.', 'Nachts.'] } },
      { by: 'flora', at: [41, 12], size: 1.6, turn: -3, lines: { de: ['Hier sieht mich', 'keiner suchen.'] } },
      { by: 'fluffi', at: [29, -36], size: 1.6, turn: 3, lines: { de: ['Nachtblau.', 'Steht jedem.'] } },
    ],
  };
}

/** For the sea chart: a piece of night on the water, with all that sleeps in it. */
export const charted = [
  oval(0, 3, 47, 33, '#93A6DE'),
  oval(0, 3, 40, 27.5, '#6C7AC8'),
  oval(0, 3, 33.5, 22.5, '#4A56A3'),
  ...[
    [-36, -2, 1.7],
    [35, 6, 1.5],
    [22, -16, 1.9],
    [-19, 21, 1.4],
    [27, 19, 1.3],
    [3, -23.5, 1.6],
  ].map(([x, y, r]) => area(star(x, y, r), STAR)),
  oval(0, 13, 25, 6.4, '#86DCC4', 1.1),
  // Two mushrooms.
  area(
    [
      [15.4, 14.5],
      [15.9, 5],
      [18.3, 5],
      [18.8, 14.5],
    ],
    STEM,
    0.9,
  ),
  area(dome(17.1, 4.6, 7.6, 9, 1.6), CAPS.rose[0], 1.1),
  ...[
    [14, 0.6, 1.2],
    [18.4, -1.4, 1.3],
    [21.4, 2, 0.9],
  ].map(([x, y, r]) => oval(x, y, r, r * 0.8, '#FFFFFF')),
  area(
    [
      [-19.6, 15],
      [-19.2, 9],
      [-17.2, 9],
      [-16.8, 15],
    ],
    STEM,
    0.9,
  ),
  area(dome(-18.2, 8.8, 5, 5.6, 1.1), CAPS.gold[0], 1),
  // She sleeps between them.
  oval(1.2, 7.4, 11.4, 8, NIGHT, 1.1),
  oval(-8.4, 5.4, 2.2, 2.2, NIGHT, 0.9),
  oval(-0.8, 4.6, 2.2, 2.2, NIGHT, 0.9),
  oval(-4.7, 10, 6.4, 5, NIGHT, 1),
  ...[-7.5, -1.9].map((x) => stroke(arc(x, 9.2, 1.4, 1, 165, 15, 5), PALE, 0.7)),
  oval(-4.7, 11.6, 1, 0.7, '#FFA6CB'),
  ...[
    [5, 2.4, 1],
    [9, 6, 0.8],
    [5.4, 8.6, 0.7],
  ].map(([x, y, r]) => area(star(x, y, r), STAR)),
  // The moon hangs above her on his rope.
  stroke(
    [
      [-13.5, 13],
      [-12.6, 5],
      [-14.2, -3],
      [-13.6, -8],
    ],
    '#F0DCAE',
    0.8,
  ),
  oval(-13.6, -12.4, 5.6, 5.6, MOON, 1.1),
  ...[-15.6, -11.6].map((x) => stroke(arc(x, -13, 1, 0.7, 165, 15, 5), '#94643A', 0.6)),
  stroke(arc(-13.6, -11.2, 1.2, 0.8, 160, 20, 5), '#94643A', 0.6),
];
export const noted = [
  { by: 'luna', at: [0, 46], size: 7.5, lines: { de: ['(bitte leise)'] } },
  { by: 'sputnik', at: [4, -44], size: 7.5, turn: -2, lines: { de: ['Licht mitbringen!'] } },
];

/** For wherever there is only room for a sign. */
export const sign = [
  oval(0, 0, 0.42, 0.42, '#4A56A3', 0.035),
  area([...arc(0, 0, 0.4, 0.4, 25, 155, 12)], '#86DCC4'),
  oval(-0.06, -0.12, 0.17, 0.17, MOON, 0.028),
  ...[-0.12, 0].map((x) => stroke(arc(x, -0.13, 0.036, 0.026, 165, 15, 4), '#94643A', 0.018)),
  stroke(
    [
      [-0.06, 0.05],
      [-0.04, 0.22],
    ],
    '#F0DCAE',
    0.03,
  ),
  area(star(0.23, -0.17, 0.075), STAR),
  area(star(-0.29, 0.02, 0.05), STAR),
];
