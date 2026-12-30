/*
 * Where everything stands on the island, counted around the trunk. It writes art/islands/treehouse.json and the parts of
 * the crown in art/things, so whoever wants to change those changes this and runs it again:
 *
 *   node packs/treehouse/workshop/island.mjs && npx biome check --write packs/treehouse
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { footingOf, islandArtSchema } from '@wimpelbucht/packs';
import { branchesOf } from '@wimpelbucht/packs/ground';
import { haunts, portraits } from './haunts.mjs';
import { peeps } from './holes.mjs';
import { ARRIVES, FRAME, GATES, onward, POST, SETS_OFF, START, WIDE } from './route.mjs';

const RAD = Math.PI / 180;
/** Up to this height of the rope no boat gets through below it, so there it has to sail around the whole of it. */
const PASSES = 9;
const out = (path, data) => {
  const file = new URL(`../art/${path}.json`, import.meta.url);
  mkdirSync(new URL('.', file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
};
const near = (v, digits = 3) => Number(v.toFixed(digits));
/** A place around the trunk: 0 degrees is south of it, and 90 is east. */
const around = (turn, far) => [near(Math.sin(turn * RAD) * far), near(Math.cos(turn * RAD) * far)];
const point = (turn, far, y) => {
  const [x, z] = around(turn, far);
  return [x, y, z];
};
/** The same dice every time. */
let seed = 7;
const roll = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
/** A smooth line through some values, all the way around: the last one is the first one again. */
const between = (list) => {
  const many = list.length - 1;
  const one = (n) => {
    const [turn, value] = list[((n % many) + many) % many];
    return [turn + 360 * Math.floor(n / many), value];
  };
  const slope = (n) => {
    const [[a, low], [b, up]] = [one(n - 1), one(n + 1)];
    return (up - low) / (b - a);
  };
  return (at) => {
    const n = Math.max(0, list.findIndex(([to]) => to >= at) - 1);
    const [[a, low], [b, up]] = [one(n), one(n + 1)];
    const [wide, t] = [b - a, (at - a) / (b - a)];
    const [t2, t3] = [t * t, t * t * t];
    return (
      low * (2 * t3 - 3 * t2 + 1) +
      up * (3 * t2 - 2 * t3) +
      wide * (slope(n) * (t3 - 2 * t2 + t) + slope(n + 1) * (t3 - t2))
    );
  };
};

/* ------------------------------------------------------------------ the ground */

/** How far the meadow reaches, by the direction. */
const reach = between([
  [-180, 6.1],
  [-98, 6.1],
  [-80, 6.5],
  [-70, 8.2],
  [-60, 12.4],
  [-48, 16.6],
  [-34, 20],
  [-16, 22.2],
  [4, 22.6],
  [22, 21.6],
  [36, 19.4],
  [50, 16],
  [62, 12.2],
  [74, 8.4],
  [86, 6.6],
  [100, 6.1],
  [180, 6.1],
]);
/** More corners where the meadow is far away from the trunk, so that they are the same distance apart. */
const rim = [];
for (let turn = -180; turn < 179.5; turn += (1.15 / reach(turn)) * (180 / Math.PI)) rim.push(around(turn, reach(turn)));
const TOP = 12.6;
const HIGH = { zipp: 4.6, one: 6.2, suri: 7.8, two: 9.4, flora: 11 };
const TURN = { zipp: 85, one: 125, suri: 165, two: 205, flora: 245 };
/** A landing in front of every deck, and steps between them. */
const way = [
  [-25, 1.05],
  ...Object.keys(TURN).flatMap((who) => [
    [TURN[who] - 7, HIGH[who]],
    [TURN[who] + 7, HIGH[who]],
  ]),
  [275, TOP],
  [292, TOP],
];
const FAR = 8.3;
const HOUSE = { zipp: { at: 17.9, r: 6.9 }, suri: { at: 16.6, r: 5.7 }, flora: { at: 16.6, r: 5.7 } };
const PLOT = { at: 23.2, r: 6.7 };
const house = (who) => ({ at: around(TURN[who], HOUSE[who].at), r: HOUSE[who].r, high: HIGH[who], turn: TURN[who] });
const plot = (who) => ({ at: around(TURN[who], PLOT.at), r: PLOT.r, high: HIGH[who], sides: 4 });
const bridge = (who, far) => ({ from: point(TURN[who], FAR - 0.4, HIGH[who]), to: point(TURN[who], far, HIGH[who]) });
const toHouse = (who) => ({ ...bridge(who, HOUSE[who].at - HOUSE[who].r + 0.4), wide: 2, sags: 0.14 });
/**
 * Everything on a deck looks to where one has come up from. out: metres farther away from the trunk than the middle of
 * the deck, to the right of whoever looks at the house. front: metres to the front.
 */
const onDeck = (who, out, front) => {
  const far = (HOUSE[who] ?? PLOT).at;
  const [[x, z], [u, v], [p, q]] = [around(TURN[who], far), around(TURN[who], out), around(TURN[who] - 90, front)];
  return [near(x + u + p, 2), near(z + v + q, 2)];
};
const front = (who, more = 0) => TURN[who] - 90 + more;
/** Where one runs to on Zipp's lane: along his deck, and a little to the front of it. */
const LANE = TURN.zipp - 8;
const ground = {
  kind: 'tree',
  high: [0.55, 1.05],
  rim,
  middle: [0, 5],
  beach: [[11.6, 16, 6.2]],
  paths: [
    [
      [12.4, 16.2],
      [8.4, 14.6],
      [3, 13.6],
      [-2.4, 12.4],
      [-5, 9.6],
      [-5.4, 7.6],
    ],
    [
      [-2.4, 12.4],
      [-6.6, 14.4],
      [-9.6, 14.2],
    ],
  ],
  trunk: {
    r: [6.2, 5.5, 5.15, 5, 5.05, 5.2, 5.5],
    high: TOP,
    roots: [
      [-78, 9, 0.75],
      [-52, 11.5, 0.8],
      [4, 11.2, 0.75],
      [34, 12.6, 0.85],
      [66, 10.4, 0.7],
      [100, 9.4, 0.7],
      [138, 9, 0.7],
      [180, 9.4, 0.75],
      [222, 8.8, 0.65],
      [256, 9, 0.7],
    ],
  },
  stairs: [{ far: FAR, way }],
  decks: [
    house('zipp'),
    plot('one'),
    house('suri'),
    plot('two'),
    house('flora'),
    { at: [0, 0], r: 5.2, high: TOP, sides: 18 },
  ],
  // Where the rope leaves the crown.
  open: [[...onward(START, SETS_OFF, 1.9), 1.35]],
  bridges: [
    toHouse('zipp'),
    { ...bridge('one', PLOT.at - PLOT.r - 0.6), wide: 2, sags: 0.3 },
    toHouse('suri'),
    { ...bridge('two', PLOT.at - PLOT.r - 0.2), wide: 2, sags: 0.3 },
    toHouse('flora'),
    { from: [9, 0.42, 15.6], to: [19, 0.72, 17.2], wide: 2.4, rails: false },
  ],
  tones: {
    earth: 'earth',
    bark: 'bark',
    groove: 'groove',
    planks: ['plank', 'plank-warm', 'plank-pale'],
    beam: 'beam',
    post: 'post',
    rope: 'rope',
    lantern: 'lantern',
  },
};
/** With everything that may be left out in a pack. */
const whole = islandArtSchema.shape.ground.parse(ground);
const footing = footingOf(whole);

/* ------------------------------------------------------------------ the crown */

const LEAVES = ['leaf', 'leaf', 'leaf-deep'];
const ball = (at, r, tone, fine = 22) => ({
  shape: 'ball',
  r: [near(r), near(r * 0.86), near(r)],
  fine,
  tone,
  matter: 'leaf',
  at: at.map((v) => near(v, 2)),
});
/** A clump of leaves: one ball after the other, each with a few lighter spots where the sun gets to it. */
function leaves(clumps, spots = 2) {
  const parts = clumps.map(([x, y, z, r], n) => ball([x, y, z], r, LEAVES[n % 3], r > 2.6 ? 22 : 20));
  for (const [x, y, z, r] of clumps)
    for (let n = 0; n < spots; n += 1) {
      const [turn, up] = [roll() * 360, 0.25 + roll() * 0.6];
      const flat = Math.sqrt(1 - up * up);
      const [u, v] = around(turn, flat * r * 0.8);
      const size = 0.42 + r * 0.13;
      parts.push(ball([x + u, y + up * r * 0.74, z + v], size, 'leaf-light', 12));
    }
  return { parts };
}
const dome = [];
/** Rings of the dome: how high, how far out, how many, how large. */
for (const [y, far, many, r, from] of [
  [26.4, 0.4, 1, 5.2, 0],
  [25, 5.6, 6, 4.4, 20],
  [22.6, 9.6, 9, 4.3, 0],
  [19.6, 12.6, 12, 3.9, 14],
  [17, 14.2, 13, 2.9, 4],
])
  for (let n = 0; n < many; n += 1) {
    const turn = from + (n / many) * 360 + (roll() - 0.5) * 12;
    const [x, z] = around(turn, far + (roll() - 0.5) * 1.2);
    dome.push([x, y + (roll() - 0.5) * 1.1, z, r * (0.92 + roll() * 0.2)]);
  }
out('things/crown', leaves(dome));
/** Boughs that carry the crown: from where on the trunk, and to where. The stairs need room below them. */
const boughs = [
  [-46, 8.6, -40],
  [12, 7.8, 8],
  [58, 9, 54],
  [104, 10, 100],
  [146, 11, 146],
  [186, 11.8, 192],
];
out('things/boughs', {
  parts: boughs.flatMap(([turn, y, to]) => {
    const line = [
      point(turn, 4.4, y - 1),
      point(turn, 7.4, y + 1.2),
      point((turn + to) / 2, 9.8, y + 5),
      point(to, 11.2, 19.4),
    ];
    const twig = (side, from, far, high) => ({
      shape: 'sweep',
      path: [
        from,
        from.map((v, n) => near(v + (point(to + side, far, high)[n] - v) * 0.5 + (n === 1 ? 0.5 : 0))),
        point(to + side, far, high),
      ],
      r: [0.34, 0.24, 0.12],
      fine: 9,
      rows: 10,
      tone: 'bark',
    });
    return [
      { shape: 'sweep', path: line, r: [1.05, 0.86, 0.6, 0.3], fine: 14, rows: 20, tone: 'bark' },
      twig(18, line[2], 13, 18.4),
      twig(-20, line[2], 12, 19),
      twig(4, line[2], 7.6, 20.6),
    ];
  }),
});
/** Leaves beside a deck, on the ends of its branch. */
const beside = (who, { at: far, r }, size) => {
  const turn = TURN[who];
  const [x, z] = around(turn, far);
  const all = [
    [-38, 1.12, -0.9, 1],
    [0, 1.2, -1.5, 1.15],
    [36, 1.14, -0.8, 0.95],
    [-14, 1.3, -0.4, 0.75],
    [70, 1.12, -1.6, 0.7],
    [-74, 1.1, -1.5, 0.75],
  ];
  return all.map(([side, k, down, s]) => {
    const [u, v] = around(turn + side, r * k);
    return [x + u, HIGH[who] + down, z + v, size * s];
  });
};
const LOW = [
  ...beside('zipp', HOUSE.zipp, 1.7),
  ...beside('suri', HOUSE.suri, 1.7),
  ...beside('flora', HOUSE.flora, 1.7),
  ...beside('one', { ...PLOT, r: PLOT.r * 1.12 }, 1.9),
  ...beside('two', { ...PLOT, r: PLOT.r * 1.12 }, 1.9),
];
/** Places along all the branches that the game draws below the decks. */
const WOOD = branchesOf(whole)
  .flat()
  .flatMap(({ path }) =>
    path
      .slice(1)
      .flatMap((to, n) => [0.25, 0.5, 0.75, 1].map((k) => to.map((v, i) => path[n][i] + (v - path[n][i]) * k))),
  );
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** A clump that does not lie on a branch hangs on a twig of its own. */
const hung = LOW.flatMap(([x, y, z, r]) => {
  const at = [x, y, z];
  const from = WOOD.reduce((a, b) => (far(b, at) < far(a, at) ? b : a));
  if (far(from, at) < r) return [];
  const path = [from, from.map((v, n) => (v + at[n]) / 2 + (n === 1 ? 0.12 : 0)), at];
  return [
    {
      shape: 'sweep',
      path: path.map((p) => p.map((v) => near(v, 2))),
      r: [0.12, 0.05],
      fine: 6,
      rows: 4,
      open: true,
      tone: 'bark',
    },
  ];
});
out('things/twigs', { parts: [...leaves(LOW, 1).parts, ...hung] });

/* ------------------------------------------------------------------ the island */

const y = (at) => near(footing.high(at), 2);
const MAST = [-2.6, -2.2];
const BELL = [-7.2, 10.4];
const LIST = [4.4, 12.2];
const SAW = [-10.4, 14.6];
/** Beside the foot of the stairs, where everybody comes past who goes up. */
const MAIL = [-2.2, 9.7];
/** It looks to the bay. */
const SCOPE = { at: onDeck('flora', 2.7, 3.2), turn: 135 };
/** So far behind something, seen from where it looks to. */
const behind = ({ at: [x, z], turn }, far) => {
  const [u, v] = around(turn, far);
  return [near(x - u, 2), near(z - v, 2)];
};
/** Big leaves for whoever does not want to be found: one lot between the paths, and one up at the railing. */
const LEAFY = [
  { at: [6.7, 11.6], turn: 55 },
  { at: [-1.6, 4], turn: 165 },
];
const before = (x, z, turn, far) => {
  const [u, v] = around(turn, far);
  return [near(x + u, 2), near(z + v, 2)];
};
/**
 * What comes of the deliveries, see brought.mjs. The south of the meadow is for sports, with the sea behind the goal, and
 * Suri has her corner behind the bell. Whoever arrives walks through the arch.
 */
const BROUGHT = {
  light: {
    lanterns: { thing: 'lanterns', at: [0.7, 14.5], turn: 12 },
    wicks: { thing: 'wicks', at: [-1.9, 14.8], turn: -6 },
    mats: { thing: 'mats', at: [-7.2, 17], turn: 20 },
    goal: { thing: 'goal', at: [5.7, 18.2], turn: -86 },
  },
  games: {
    line: { thing: 'line', at: [7.4, 14.42], turn: 79.5 },
    bench: { thing: 'bench', at: [2.9, 16.7], turn: 8 },
    // It swings around the trunk, from the meadow out over the water.
    swing: { thing: 'swing', at: around(50, 11.1), turn: 147 },
    soup: { thing: 'soup', at: [2.9, 10.3], turn: 18 },
  },
  clues: {
    board: { thing: 'wanted', at: [-10.2, 8.9], turn: 50 },
    hideout: { thing: 'hideout', at: [-3.6, 17.9], turn: 14 },
    proof: { thing: 'proof', at: [-11.5, 11], turn: 58 },
    roof: { thing: 'dry', at: MAIL, turn: -8 },
  },
};
/** So far to the right of the middle of Suri's board, and so far in front of it. */
const BOARD = BROUGHT.clues.board;
const besideBoard = (right, out) => {
  const [[u, v], [p, q]] = [around(BOARD.turn + 90, right), around(BOARD.turn, out)];
  return [near(BOARD.at[0] + u + p), near(BOARD.at[1] + v + q)];
};
/** A sheet on its planks, so high above its foot. */
const onBoard = (right, high, size) => {
  const [x, z] = besideBoard(right, 0.066);
  return { at: [x, near(high + footing.high(BOARD.at) - footing.high([x, z])), z], turn: BOARD.turn, size };
};
/** Everything that a trace can tell about somebody, and everything that can have gone, see texts.txt. */
const { suspects, things: GOING } = JSON.parse(
  readFileSync(new URL('../islands/treehouse.json', import.meta.url), 'utf8'),
).cases;
const TRAITS = [...new Set(Object.values(suspects).flatMap(({ is }) => is))].sort();
const GONE = GOING.map(({ id }) => id);
out('islands/treehouse', {
  ground,
  stands: [
    { thing: 'crown', at: [0, 0], above: -TOP },
    { thing: 'boughs', at: [0, 0], above: -TOP },
    { thing: 'twigs', at: [0, 0], above: -TOP },
    { thing: 'mast', at: MAST },
    { thing: 'bell', at: BELL, turn: -34 },
    { thing: 'list', at: LIST, turn: 14 },
    { thing: 'saw', at: SAW, turn: 62 },
    { thing: 'mailbox', at: MAIL, turn: -8 },
    { thing: 'telescope', at: SCOPE.at, turn: SCOPE.turn },
    { thing: 'zip-start', at: FRAME, turn: near(SETS_OFF, 1) },
    { thing: 'zip-end', at: POST, turn: near(ARRIVES, 1) },
    // Zipp's lane goes along the front of his house, from the bridge to where everybody comes first.
    { thing: 'finish', at: onDeck('zipp', -4.6, 2.45), turn: LANE },
    ...[
      [-2.55, 2.74],
      [-0.1, 3.08],
      [2.35, 3.43],
    ].map((at) => ({ thing: 'hurdle', at: onDeck('zipp', ...at), turn: LANE })),
    { thing: 'podium', at: onDeck('zipp', 4.3, 1.05), turn: front('zipp', 20) },
    { thing: 'biscuit', at: onDeck('suri', 2.5, 1.7), turn: front('suri') },
    // Its boards point to where all of that really is, so it must not be turned.
    { thing: 'signpost', at: onDeck('flora', -2.7, 3.9) },
  ],
  places: {
    quay: {
      at: [16.8, 16.7],
      turn: -120,
      reach: 2.6,
      camera: 30,
      view: {
        shows: [
          [-9, 0.5, 14],
          [18, 0.6, 16],
          [0, 24, 0],
          [-14, 12, -6],
          [22, 6, -8],
        ],
        look: [1, 8, 2],
        turn: 24,
        tilt: 7,
        nearest: 24,
      },
    },
    mate: { at: [14.2, 16.6], turn: -110 },
    bell: {
      at: [-6.2, 11.8],
      reach: 2,
      body: { at: BELL, r: 0.9, tall: 3 },
      view: {
        shows: [
          [-8.2, 0, 11],
          [-3, 0, 12.6],
          [-7.2, 3.2, 10.4],
        ],
        look: [-5.4, 1.3, 11.4],
        turn: 8,
        tilt: 9,
        nearest: 6.5,
      },
      takes: [-7.2, 1.4, 10.4],
      comes: [-4.3, 11.5],
    },
    mail: {
      at: [-3.5, 10.9],
      reach: 1.9,
      body: { at: MAIL, r: 0.7, tall: 1.6 },
      view: {
        shows: [
          [-5, 0, 11],
          [0.9, 0, 11.4],
          [-2.2, 2.7, 9.7],
        ],
        look: [-1.7, 1.1, 10.4],
        turn: 6,
        tilt: 10,
        nearest: 6.2,
      },
      comes: { zipp: [-4.6, 10.3], suri: [0.3, 11.2], flora: [-0.9, 10.5] },
    },
    list: {
      at: [4.8, 13.6],
      reach: 2,
      body: { at: LIST, r: 0.9, tall: 2.2 },
      sheet: { at: [4.415, 1.14, 12.262], turn: 14, size: [0.9, 0.98], title: { de: 'WIR SUCHEN' } },
    },
    swap: { at: [-8.6, 14.6], reach: 2.2, body: { at: SAW, r: 1.3, tall: 1.3 }, high: 1 },
    mast: {
      at: [near(MAST[0] + 0.9), near(MAST[1] + 1.3)],
      reach: 2,
      comes: [0.1, -0.7],
      body: { at: MAST, r: 0.5, tall: 6 },
      view: {
        shows: [
          [-5, TOP - TOP, -2],
          [1, 0, -2],
          [-2.6, 6, -2.2],
        ],
        look: [-2.4, 2.6, -2],
        turn: 24,
        tilt: 8,
        nearest: 8,
      },
      pennant: { at: [near(MAST[0] + 0.05), 1.3, MAST[1]], high: 4, turn: 20 },
    },
  },
  plots: [
    [...plot('one').at, 6.1, front('one')],
    [...plot('two').at, 6.1, front('two')],
  ],
  homes: {
    zipp: {
      at: onDeck('zipp', 0, -2),
      turn: front('zipp'),
      flag: 'berry',
      habits: {
        laps: {
          pace: 3.3,
          places: [
            { at: [-9.6, 16.9], turn: 60, act: 'hop', stay: [2, 4] },
            { at: [3, 18.1], turn: 90, act: 'cheer', stay: [2, 3] },
            { at: [14.4, 16.4], turn: 80, act: 'count', stay: [3, 5] },
            // Through the finish, over three hurdles, and there he is.
            { at: onDeck('zipp', -5.6, 2.2), turn: LANE, act: 'hop', stay: [1, 2] },
            { at: onDeck('zipp', 3.9, 3.7), turn: front('zipp', 40), act: 'cheer', stay: [3, 5] },
            { at: [3.1, -1.9], turn: 60, act: 'cheer', stay: [2, 4] },
          ],
        },
        sunset: {
          places: [{ at: [-3.6, 1.4], turn: -90, act: 'count', stay: [60, 120] }],
        },
        rain: {
          pace: 4,
          places: [
            { at: [-6.4, 14], turn: 90, act: 'hop', stay: [1, 2] },
            { at: [2, 18.6], turn: 0, act: 'cheer', stay: [1, 2] },
            { at: [9.4, 13.2], turn: -90, act: 'hop', stay: [1, 2] },
          ],
        },
      },
    },
    suri: {
      at: onDeck('suri', 0, -1.9),
      turn: front('suri'),
      flag: 'lantern',
      habits: {
        clues: {
          pace: 1.1,
          places: [
            { at: [7.6, 10], turn: 140, act: 'peer', stay: [8, 14] },
            { at: besideBoard(-0.95, 1.35), turn: BOARD.turn + 146, act: 'think', stay: [8, 14] },
            { at: [0.8, 19.4], turn: 10, act: 'peer', stay: [6, 12] },
            { at: [11.6, 14.4], turn: 60, act: 'listen', stay: [6, 10] },
            { at: onDeck('suri', 0.6, 2), turn: TURN.suri + 9, act: 'think', stay: [6, 10] },
          ],
        },
        leaves: {
          pace: 0.9,
          places: [
            { at: [-2, 16.6], turn: -49, act: 'peer', stay: [8, 14] },
            { at: [9.9, 8.6], turn: 120, act: 'listen', stay: [8, 14] },
            { at: [8.6, 17.5], turn: 100, act: 'peer', stay: [8, 14] },
          ],
        },
        watch: {
          places: [{ at: onDeck('suri', 3.2, 3.2), turn: TURN.suri - 30, act: 'gaze', stay: [60, 120] }],
        },
      },
    },
    flora: {
      at: onDeck('flora', 0, -0.6),
      turn: front('flora'),
      flag: 'fox',
      habits: {
        paths: {
          pace: 1.3,
          places: [
            { at: [-0.4, 16.8], turn: 20, act: 'gaze', stay: [6, 11] },
            { at: [8.9, 12.3], turn: 160, act: 'peer', stay: [8, 13] },
            { at: [-6.9, 13], turn: -100, act: 'think', stay: [6, 11] },
            { at: [8.8, 16.6], turn: 60, act: 'peer', stay: [6, 11] },
          ],
        },
        steps: {
          pace: 1.2,
          places: [
            { at: around(TURN.zipp, FAR), turn: TURN.zipp, act: 'count', stay: [4, 7] },
            { at: around(TURN.one, FAR), turn: TURN.one, act: 'think', stay: [4, 7] },
            { at: around(TURN.two, FAR), turn: TURN.two, act: 'count', stay: [4, 7] },
          ],
        },
        view: {
          places: [{ at: behind(SCOPE, 0.86), turn: SCOPE.turn, act: 'gaze', stay: [60, 120] }],
        },
        rain: {
          pace: 2.6,
          places: [
            { at: onDeck('flora', -1.8, 2.7), turn: front('flora', 180), act: 'peer', stay: [2, 4] },
            { at: onDeck('flora', -1.8, -3.9), turn: front('flora'), act: 'peer', stay: [2, 4] },
          ],
        },
      },
    },
  },
  brought: BROUGHT,
  // Beside the ways, so that nobody who looks at something stands in front of whoever wants to do something there.
  stops: {
    shore: { at: [-3.2, 20.6], turn: 4, act: 'peer', stay: [12, 20] },
    list: { at: [3.2, 14.6], turn: 153, act: 'think', stay: [10, 16] },
    bell: { at: [-5, 13], turn: -140, act: 'listen', stay: [10, 16] },
    saw: { at: [-8.2, 13.3], turn: -59, act: 'peer', stay: [10, 16] },
    stairs: { at: [-3.9, 9.2], turn: 170, act: 'peer', stay: [10, 16] },
    crown: { at: [2.4, 2.2], turn: 45, act: 'peer', stay: [14, 24] },
  },
  peeps: peeps(ground.trunk, footing.high),
  haunts: haunts(ground.trunk, footing.high, {
    leaves: LEAFY.map(({ at: [x, z], turn }) => ({
      at: [x, near(footing.high([x, z])), z],
      turn,
      stand: before(x, z, turn, 1.1),
    })),
    meadow: [
      [-9.9, 12.5],
      [3.1, 20.4],
    ],
    // On the other side of the quay from where the boats are.
    jetty: [{ at: [15.2, 0.07, 19.35], turn: 9, stand: [15.45, 17.55] }],
  }),
  portraits: portraits(ground.trunk, footing.high),
  cases: {
    signs: ['case-1', 'case-2', 'case-3'],
    traces: Object.fromEntries(TRAITS.map((trait) => [trait, `trace-${trait}`])),
    gone: Object.fromEntries(GONE.map((thing) => [thing, `gone-${thing}`])),
    // Beside the ways, and never where somebody has to stand for something else.
    spots: {
      saw: { at: [-10.35, 16.2], turn: 40 },
      soup: { at: [5.5, 10.5], turn: 20 },
      goal: { at: [4.2, 18.4], turn: 0 },
      mats: { at: [-6.6, 19.1], turn: -30 },
      bench: { at: [0.7, 17.3], turn: -20 },
      swing: { at: [10.8, 9.8], turn: 40 },
      mail: { at: [-0.4, 9.2], turn: 0 },
      zipp: { at: onDeck('zipp', 0.2, 4.9), turn: front('zipp') },
      suri: { at: onDeck('suri', -1.2, 3.6), turn: front('suri') },
      top: { at: [0.6, -3.4], turn: 0 },
    },
    board: {
      at: besideBoard(0, 1.45),
      reach: 2,
      body: { at: BOARD.at, r: 1.15, tall: 2.2 },
      sheet: onBoard(0, 1.36, [0.56, 0.74]),
      pictures: [
        [-0.68, 1.62],
        [0.68, 1.62],
        [-0.68, 1.04],
        [0.68, 1.04],
      ].map(([right, high]) => onBoard(right, high, [0.44, 0.5])),
    },
  },
  spots: {
    boughs: [
      [9.2, 18],
      [-0.9, 20.6],
      [-7.9, 12.3],
      [9.6, 11.2],
      [-4.5, 15.2],
      [-5.6, 19.9],
    ],
  },
  sea: {
    r: 30,
    solid: [
      [0, 10, 13.4],
      [0, 0, 10],
      ...['zipp', 'suri', 'flora'].map((who) => [...house(who).at, HOUSE[who].r + 2.4]),
      ...['one', 'two'].map((who) => [...plot(who).at, PLOT.r * 1.3 + 1.6]),
      // What holds the rope out at sea.
      ...GATES.map(([x, high, z]) => [x, z, high > PASSES ? near(WIDE / 2 + 1.5, 2) : 10.4]),
      [-13, 18.4, 6.6],
    ],
    foam: [
      [0, 10.2, 12.3],
      [0, 0, 6.2],
    ],
    berth: { at: [17.6, 13.9], turn: -99 },
    roads: [48, 18],
  },
  paper: {
    chart: [
      { oval: [0, 9, 13, 5], fill: '#93D98F', line: 'ink', wide: 0.8 },
      {
        area: [
          [-5, 10],
          [-3.6, -6],
          [3.6, -6],
          [5, 10],
        ],
        fill: '#A56B42',
        line: 'ink',
        wide: 0.8,
      },
      { oval: [0, -12, 14, 9], fill: '#5DBB78', line: 'ink', wide: 0.8 },
      { oval: [-4, -15, 6, 3.6], fill: '#76CC8C' },
    ],
    sign: [
      { oval: [0, 0.16, 0.3, 0.1], fill: '#93D98F', line: 'ink', wide: 0.02 },
      {
        area: [
          [-0.09, 0.18],
          [-0.07, -0.1],
          [0.07, -0.1],
          [0.09, 0.18],
        ],
        fill: '#A56B42',
        line: 'ink',
        wide: 0.02,
      },
      { oval: [0, -0.2, 0.3, 0.2], fill: '#5DBB78', line: 'ink', wide: 0.02 },
    ],
    land: {
      stands: [
        {
          at: [0, 2],
          sketch: [
            {
              area: [
                [-6, 2],
                [-5, -6],
                [5, -6],
                [6, 2],
              ],
              fill: '#A56B42',
              line: 'ink',
              wide: 0.3,
            },
            { oval: [0, -9, 9, 5], fill: '#5DBB78', line: 'ink', wide: 0.3 },
          ],
        },
      ],
    },
  },
});
/** Letters lie around the mailbox until somebody comes home. Then her address is written up where the stairs begin. */
out('quests/address', {
  leaves: { thing: 'address', at: [-6.5, 8.7], turn: -14 },
  until: { thing: 'letters', at: MAIL, turn: -8 },
  at: 'mail',
});
console.log('deck', y([0, 0]), 'jetty', y([16.8, 16.7]), 'corners', rim.length);
