/*
 * The lie of the land, and where everything stands on it. It writes art/islands/nightisle.json:
 *
 *   node packs/nightisle/workshop/island.mjs && npx biome check --write packs/nightisle
 */
import { islandArtSchema } from '@wimpelbucht/packs';
import { footingOf, shoreAt } from '@wimpelbucht/packs/ground';
import { charted, landed, noted, sign } from './paper.mjs';
import { around, art, between, dice, near } from './shapes.mjs';

/* ------------------------------------------------------------------ the ground */

/** How far the meadow reaches, by the direction: 0 is south, and 90 is east. In the south-east lies the harbour. */
const reach = between([
  [-180, 31],
  [-160, 32.5],
  [-138, 34],
  [-114, 37],
  [-92, 36],
  [-72, 33.5],
  [-50, 33],
  [-30, 30],
  [-10, 28.5],
  [12, 28],
  [28, 25],
  [42, 22.6],
  [56, 24.5],
  [72, 30],
  [92, 37],
  [112, 42],
  [130, 39.5],
  [152, 34],
  [180, 31],
]);
const rim = Array.from({ length: 96 }, (_, n) => {
  const turn = (n / 96) * 360 - 180;
  return around(turn, reach(turn) + 0.45 * Math.sin((turn * Math.PI) / 30) + 0.3 * Math.sin((turn * Math.PI) / 18 + 1));
});
/** The Night lies here, and Luna's hill and Sputnik's base are to both sides of it. */
export const HOLLOW = [0, -14.5];
export const HILL = [-20, -7];
export const BASE = [20.5, -8];
/** Where one gets off the boat. */
export const QUAY = [19.4, 22.6];
/** Breakfast is going to be here, in the middle of everything. */
export const TABLE = [1.4, 3.5];
/** The moon is tied up here by day, beside the Night, and looks at whoever comes up from the shore. */
const MOORING = [[-9.6, -18.2], 28];
/** Where each of them stands, and which way it looks. */
const AT = {
  signal: [[-5.6, 1.9], 20],
  list: [[6.6, 4.8], -26.6],
  mailbox: [[-4.4, 8.2], 15],
  workbench: [[12.6, -1.2], 29],
  mast: [[-12.6, 14.8], 0],
  telescope: [[-15.4, -9.4], 105],
  rocket: [BASE, -20],
};
const LUNA = [[-21.6, -8.2], 50];
const SPUTNIK = [[28, -14], -50];
/** A place that is so far to the right and in front of something that stands there. */
const beside = ([[x, z], turn], right, ahead) => {
  const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
  return [near(x + right * c + ahead * s, 3), near(z - right * s + ahead * c, 3)];
};

/** Between the table and the Night, where both of them can see a sun go up. Its arm reaches to the west. */
const POLE = [[4.3, 0.3], 30];

/** Beside the Night, seen from the middle of her hollow. */
const inHollow = (x, z) => [near(HOLLOW[0] + x), near(HOLLOW[1] + z)];

export const ground = {
  kind: 'land',
  high: [0.62, 1.75],
  rim,
  middle: [0, 0],
  beach: [[15.6, 18, 8.6]],
  paths: [
    // From the jetty past the table in the middle, and on to Luna.
    [
      [12.8, 15.2],
      [9.4, 11.6],
      [5.6, 8.4],
      [2.4, 7.2],
      [-0.6, 6.8],
      [-3.2, 5.3],
      [-6.4, 3.2],
      [-10.6, 0.2],
      [-14.4, -2.2],
      [-18.2, -3.6],
    ],
    // To Sputnik.
    [
      [9.4, 11.6],
      [12.4, 7.4],
      [15.4, 2.6],
      [18, -1.2],
    ],
    // Around the launch pad to his door.
    [
      [18, -1.2],
      [23.4, -1.8],
      [26.6, -5.2],
      [26.6, -9.4],
      [25.9, -11.2],
    ],
    // To the edge of the hollow, and no farther.
    [
      [-2.1, 6.1],
      [-2.7, 3.6],
      [-1.6, 0.4],
      [-0.4, -2.2],
      [0, -4.4],
    ],
    // Along the shore in the south to the mast.
    [
      [5.6, 8.4],
      [0.6, 12.4],
      [-5.8, 13.5],
      [-10.6, 13.9],
    ],
  ],
  hills: [
    { at: HOLLOW, r: 10.4, flat: 6, high: -1.2 },
    { at: HILL, r: 13.6, flat: 7.6, high: 2.9 },
    { at: [-7, -27.5], r: 8.5, flat: 1.5, high: 2 },
    { at: [10.5, -26], r: 9, flat: 1.5, high: 2.4 },
    { at: [27, 6], r: 7, flat: 0.5, high: 1.5 },
  ],
  decks: [{ at: BASE, r: 4.6, high: 2.05, sides: 16 }],
  // Nothing stands between the launch pad and whoever comes from the south.
  open: [[BASE[0] - 1.2, BASE[1] + 4.6, 3.2]],
  bridges: [{ from: [12.4, 0.5, 14.9], to: [22.8, 0.8, 26.3], wide: 2.4, rails: false }],
  tones: {
    earth: 'earth',
    grass: ['grass', 'grass-deep'],
    hem: 'hem',
    path: 'path',
    sand: 'sand',
    glimmer: 'glimmer',
    planks: ['plank', 'plank-warm', 'plank-pale'],
    beam: 'beam',
    post: 'post',
    rope: 'rope',
    lantern: 'lantern',
  },
};
/** With everything that may be left out in a pack. */
const whole = islandArtSchema.shape.ground.parse(ground);
export const footing = footingOf(whole);

/* ------------------------------------------------------------------ what grows there */

/** Mushrooms as tall as trees. */
const GIANTS = [
  ['giant-rose', [9.4, -21.4], 20],
  ['giant-violet', [11.6, -7.2], -40],
  ['giant-mint', [27.6, 3.2], 60],
  ['giant-gold', [-6.8, 9.6], 10],
  ['giant-mint', [-28.6, 4.4], -30],
  ['giant-rose', [-17.2, 21.6], 100],
  ['giant-violet', [21.6, -22.6], 30],
  ['giant-gold', [12.2, -13.2], 140],
  ['giant-gold', [3.4, 21.2], -20],
];
/** Nothing grows where one walks, where something is put up, or where the Night lies. */
const PLOTS = [
  [-21.4, 13.4, 6.4, 40],
  [-6.6, 20.7, 6.1, 10],
];
const KEEP = [
  [...HOLLOW, 9.4],
  [...HILL, 7.4],
  [...MOORING[0], 2.4],
  [...BASE, 6.4],
  [...TABLE, 4.6],
  [...POLE[0], 2.6],
  [15.6, 18.6, 6],
  ...Object.values(AT).map(([[x, z]]) => [x, z, 1.9]),
  [...SPUTNIK[0], 4.4],
  [...beside(SPUTNIK, 0, 3.4), 2.4],
  ...PLOTS.map(([x, z, r]) => [x, z, r + 1]),
];
/** Where one picks the mushrooms that shine the most. They grow in rings, and nobody has ever seen them dance. */
const RINGS = [
  [6.8, 14.8],
  [-10.6, 6.4],
  [-15.6, 2.6],
  [-26.6, 1.8],
  [15.6, 7.6],
  [21.8, 3.2],
  [-3.2, 17.2],
  [7.4, 0.6],
];
const lines = ground.paths.flatMap((path) => path.slice(1).map((to, n) => [path[n], to]));
const toPath = ([x, z]) =>
  Math.min(
    ...lines.map(([[ax, az], [bx, bz]]) => {
      const [dx, dz] = [bx - ax, bz - az];
      const k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - ax - dx * k, z - az - dz * k);
    }),
  );
/* Nobody walks through a ring, so none may be in the way. */
for (const ring of RINGS) if (toPath(ring) < 2.2) throw new Error(`the ring at ${ring} is on a path`);

/** How steep the ground is there: metres up on every metre ahead. */
const steep = ([x, z]) => {
  const high = (u, v) => footing.high([x + u, z + v]);
  return Math.hypot(high(0.4, 0) - high(-0.4, 0), high(0, 0.4) - high(0, -0.4)) / 0.8;
};
const free = (spot, room) =>
  shoreAt({ rim }, spot) > room + 0.5 &&
  steep(spot) < 0.42 &&
  toPath(spot) > room + 1.3 &&
  KEEP.every(([x, z, r]) => Math.hypot(spot[0] - x, spot[1] - z) > r + room) &&
  GIANTS.every(([, [x, z]]) => Math.hypot(spot[0] - x, spot[1] - z) > 1.6 + room) &&
  RINGS.every(([x, z]) => Math.hypot(spot[0] - x, spot[1] - z) > 1.5 + room);
const grown = [];
function strew(things, many, room, seed, apart = 1.6) {
  const { roll } = dice(seed);
  let n = 0;
  for (let tries = 0; n < many && tries < 4000; tries += 1) {
    const at = around(roll() * 360, 37 * Math.sqrt(roll())).map((v) => near(v, 2));
    if (!free(at, room) || grown.some((one) => Math.hypot(one.at[0] - at[0], one.at[1] - at[1]) < apart)) continue;
    grown.push({ thing: things[n % things.length], at, turn: Math.round(roll() * 360 - 180) });
    n += 1;
  }
}
strew(['stone'], 7, 1.1, 41, 3);
strew(['shrooms-rose', 'shrooms-violet', 'shrooms-gold'], 26, 0.6, 7, 2);
strew(['fern', 'fern-low', 'fern'], 40, 0.7, 13, 1.7);
strew(['moonflowers'], 16, 0.4, 29, 1.5);
strew(['stone-small'], 12, 0.4, 57, 1.5);
strew(['tuft'], 60, 0.3, 71, 1.1);

/* ------------------------------------------------------------------ the island */

art('islands/nightisle', {
  ground,
  stands: [
    // She is not there after dusk. The content says so.
    { thing: 'night', at: HOLLOW },
    { thing: 'moon', at: MOORING[0], turn: MOORING[1], when: ['day'], dozes: true },
    { thing: 'mooring', at: MOORING[0], turn: MOORING[1] },
    ...GIANTS.map(([thing, at, turn]) => ({ thing, at, turn })),
    ...Object.entries(AT).map(([thing, [at, turn]]) => ({ thing, at, turn })),
    ...grown,
  ],
  places: {
    quay: {
      at: QUAY,
      turn: -135,
      reach: 2.6,
      camera: 24,
      view: {
        shows: [
          [-16, 1, 4],
          [20, 0.6, 21],
          [0, 8, -14],
          [22, 6, -8],
        ],
        look: [2, 3, 0],
        turn: 22,
        tilt: 14,
        nearest: 26,
      },
    },
    mate: { at: [16.4, 19.3], turn: -138 },
    // One pulls at the star, and the lamp on the post opens its eye.
    bell: {
      at: [-5, 3.7],
      reach: 2,
      body: { at: AT.signal[0], r: 0.6, tall: 2.2 },
      view: {
        shows: [
          [-7.6, 0, 3.2],
          [-3.2, 0, 4.4],
          [-5.6, 2.5, 1.9],
        ],
        look: [-5.4, 1.2, 2.9],
        turn: 10,
        tilt: 9,
        nearest: 6.2,
      },
      takes: [-6.5, 1.1, 3.5],
      comes: [-6.5, 3.5],
    },
    mail: {
      at: [-3.9, 9.8],
      reach: 1.9,
      body: { at: AT.mailbox[0], r: 0.55, tall: 1.8 },
      view: {
        shows: [
          [-6.8, 0, 9.8],
          [-1.2, 0, 10.2],
          [-4.4, 2.4, 8.2],
        ],
        look: [-4, 1.1, 9.2],
        turn: 4,
        tilt: 10,
        nearest: 6.2,
      },
      comes: { sputnik: [-6, 9.6], luna: [-2.2, 10] },
    },
    list: {
      at: [5.7, 6.6],
      reach: 2,
      body: { at: AT.list[0], r: 0.95, tall: 2.4 },
      sheet: {
        at: beside(AT.list, 0, 0.066).toSpliced(1, 0, 1.14),
        turn: AT.list[1],
        size: [1.02, 0.98],
        title: { de: 'FRÜHSTÜCK' },
      },
    },
    swap: { at: [13.6, 0.6], reach: 2.2, body: { at: AT.workbench[0], r: 1.25, tall: 1.4 }, high: 1 },
    mast: {
      at: [-11, 15.2],
      reach: 2,
      comes: [-9.6, 13.7],
      body: { at: AT.mast[0], r: 0.5, tall: 6.2 },
      view: {
        shows: [
          [-15, 0, 15],
          [-9, 0, 15.4],
          [-12.6, 6.4, 14.8],
        ],
        look: [-12, 2.8, 15],
        turn: 12,
        tilt: 8,
        nearest: 8.5,
      },
      pennant: { at: [-12.5, 1.2, 14.84], high: 4.4, turn: 14 },
    },
  },
  // Whatever people bring for breakfast. All of it belongs to one table.
  brought: {
    food: Object.fromEntries(
      ['plates', 'doughnuts', 'potatoes', 'tea'].map((id) => [id, { thing: id, at: TABLE, turn: -8 }]),
    ),
    morning: {
      pole: { thing: 'pole', at: POLE[0], turn: POLE[1] },
      rope: {
        thing: 'hoist',
        at: POLE[0],
        turn: POLE[1],
        on: { order: 'pole', until: { thing: 'rope-coil', at: [5.5, -0.5], turn: 40 } },
      },
      // Right below the end of the arm.
      sun: { thing: 'sun', at: beside(POLE, -1.25, 0), turn: -10 },
      rooster: {
        thing: 'rooster',
        at: POLE[0],
        turn: POLE[1],
        on: { order: 'pole', until: { thing: 'rooster-waits', at: [5.9, 1.3], turn: 200 } },
      },
    },
    table: {
      table: { thing: 'table', at: TABLE, turn: -8 },
      benches: { thing: 'benches', at: TABLE, turn: -8 },
      cloth: {
        thing: 'cloth',
        at: TABLE,
        turn: -8,
        on: { order: 'table', until: { thing: 'cloth-folded', at: [3.6, 4.4], turn: 24 } },
      },
      lamps: {
        thing: 'lamps',
        at: TABLE,
        turn: -8,
        on: { order: 'table', until: { thing: 'lamps-waiting', at: [3.4, 3.2], turn: -14 } },
      },
    },
  },
  // The three of them sit on the front bench then, with the sun and the Night in front of them.
  dawn: {
    at: beside(POLE, 0.03, 0.74),
    reach: 2,
    // One may as well touch the sun itself.
    body: { at: beside(POLE, -0.62, 0), r: 1.1, tall: 2.1 },
    grip: beside(POLE, 0.03, 0.46).toSpliced(1, 0, 0.9),
    view: {
      shows: [
        [2.2, 0, 1.3],
        [5.4, 0, 1.3],
        [3.2, 5.8, 0.9],
        [5.4, 5.6, 0.3],
      ],
      look: [3.7, 2.3, 0.8],
      turn: -3,
      tilt: 5,
      nearest: 7.6,
    },
    up: {
      shows: [
        [-0.6, 0, 5],
        [4.8, 0, 5],
        [3.2, 5.8, 0.9],
        [-5.2, 4.6, -12.4],
        [5.2, 4.6, -12.4],
      ],
      look: [1.8, 2.2, 2.4],
      turn: 0,
      tilt: 6,
      nearest: 9,
    },
    close: {
      shows: [
        [-0.2, 0, 4.4],
        [2.8, 0, 4.7],
        [-0.2, 1.8, 4.4],
        [2.8, 1.8, 4.7],
      ],
      look: [1.3, 1, 4.2],
      turn: 170,
      tilt: 12,
      nearest: 4.6,
    },
    comes: {
      // The table is in front of them, so each of them comes from an end of the bench.
      luna: { at: beside([TABLE, -8], -0.84, 1.02), turn: 172, seat: 0.42, from: beside([TABLE, -8], -1.8, 1.02) },
      sputnik: { at: beside([TABLE, -8], 0.84, 1.02), turn: 172, seat: 0.42, from: beside([TABLE, -8], 1.8, 1.02) },
    },
    sits: beside([TABLE, -8], 0, 1.02),
  },
  people: {
    // One talks to her beside her paw. The way to her nose leads between the two of them, and that is where she is ticklish.
    night: {
      at: inHollow(-4.15, 5.1),
      reach: 2.2,
      body: { at: HOLLOW, r: 6.6, tall: 5.6 },
      dozes: true,
      hush: 13.5,
      view: {
        shows: [
          [-5.9, 0, -8.8],
          [0.9, 0, -8.4],
          [-5, 4.4, -11.6],
          [0.6, 4.4, -11.6],
        ],
        look: [-2.3, 1.9, -10.6],
        turn: -9,
        tilt: 9,
        nearest: 9,
      },
      touches: {
        stroke: { does: 'purr' },
        tickle: {
          does: 'sneeze',
          place: {
            at: inHollow(-1.5, 5.62),
            reach: 1.3,
            body: { at: inHollow(-1.36, 4.98), r: 0.42, tall: 0.6, above: 1.38 },
          },
        },
      },
      parting: {
        view: {
          shows: [
            [-6.8, 0, -7.4],
            [7, 0, -7.4],
            [-5.4, 9.4, -14.5],
            [5.4, 9.4, -14.5],
          ],
          look: [0, 4.4, -13],
          turn: 12,
          tilt: 5,
          nearest: 19,
        },
        // She rises over all of them and grows, and one looks after her from below.
        sky: {
          shows: [
            [-0.6, 0, -3.4],
            [7.4, 0, -4.6],
            [-17, 10, -44],
            [19, 10, -44],
            [0, 17, -44],
          ],
          look: [2, 4.6, -9],
          turn: 6,
          tilt: -9,
          nearest: 15,
          // On an upright screen the board with the list would stand in front of it.
          upright: { turn: -4 },
        },
        // Not in front of the tail, where nobody would tell one dark blue from the other.
        comes: { luna: [7.2, -5.6] },
      },
      // What she gets lies around her like toys in a bed.
      shelf: {
        spots: [
          [-5.75, 3.9],
          [-6.1, 2.6],
          [-5.05, 6.2],
          [-3.75, 6.75],
          [0.2, 6.9],
          [-6.65, 1.3],
        ].map(([x, z]) => inHollow(x, z).toSpliced(1, 0, 0.02)),
        room: [0.7, 0.7, 0.7],
        turn: -20,
      },
    },
  },
  homes: {
    luna: {
      at: LUNA[0],
      turn: LUNA[1],
      flag: 'cap-gold',
      habits: {
        // Whoever looks through it stands behind it.
        stars: { pace: 0.8, places: [{ at: beside(AT.telescope, 0, -1.1), turn: 105, act: 'gaze', stay: [60, 120] }] },
        guard: {
          pace: 0.8,
          places: [
            // She looks after the moon, too. Beside the nose of the Night she would be in the way of whoever tickles it.
            { at: beside(MOORING, -0.4, 1.5), turn: 206, act: 'gaze', stay: [30, 60] },
            { at: [0.2, -3.4], turn: 180, act: 'gaze', stay: [20, 40] },
            { at: [5.8, -5.4], turn: -152, act: 'listen', stay: [30, 60] },
          ],
        },
        snow: { pace: 0.9, places: [{ at: [-8, 11], turn: 20, act: 'listen', stay: [40, 80] }] },
      },
    },
    sputnik: {
      at: SPUTNIK[0],
      turn: SPUTNIK[1],
      flag: 'red',
      habits: {
        check: {
          pace: 1.5,
          places: [
            { at: beside(AT.rocket, 0.5, 2.7), turn: 172, act: 'count', stay: [6, 10] },
            { at: beside(AT.rocket, -2.2, 0.3), turn: 78, act: 'knock', stay: [5, 9] },
            { at: beside(AT.rocket, 0.3, -2.3), turn: -24, act: 'peer', stay: [6, 10] },
            { at: beside(AT.rocket, 2.3, 0.1), turn: -112, act: 'think', stay: [6, 10] },
            { at: [14, 1.2], turn: -145, act: 'peer', stay: [8, 14] },
          ],
        },
        radio: { places: [{ at: [17.7, -5.5], turn: -58, act: 'listen', stay: [60, 120] }] },
        snow: {
          pace: 2.2,
          places: [
            { at: beside(AT.rocket, -1.6, 2.4), turn: 10, act: 'cheer', stay: [3, 6] },
            { at: [24.6, -4.4], turn: -30, act: 'hop', stay: [2, 4] },
          ],
        },
      },
    },
  },
  stops: {
    shore: { at: [11.9, 18.7], turn: 50, act: 'peer', stay: [12, 20] },
    list: { at: [4.6, 7], turn: 150, act: 'think', stay: [10, 16] },
    // In the evening it is empty, and whatever they have to say about it is about her.
    hollow: { at: [2.4, -4.2], turn: -170, act: 'gaze', stay: [16, 26], when: ['day'] },
    screws: { at: [12.2, 1.2], turn: 165, act: 'peer', stay: [10, 16] },
    rocket: { at: beside(AT.rocket, -0.6, 3.2), turn: 165, act: 'peer', stay: [10, 16] },
    telescope: { at: beside(AT.telescope, 1.2, -0.6), turn: 60, act: 'peer', stay: [12, 20] },
  },
  plots: PLOTS,
  spots: { glowcaps: RINGS },
  // A bit farther than one can see from the shore.
  night: { r: 72, moon: 'moon' },
  sea: {
    r: 45,
    solid: [
      [-7, -5, 31],
      [15, -11, 28],
      [-8, 6, 24],
      [14, -6, 20],
      // The jetty.
      [16.2, 19, 1.5],
      [19.2, 22.3, 1.5],
      [21.8, 25.2, 1.5],
    ],
    foam: [
      [-7, -5, 30],
      [9, -9, 24],
      [-8, 6, 23],
      [14, -6, 19],
    ],
    berth: { at: [21.9, 20.3], turn: -138 },
    roads: [43, 43],
  },
  paper: {
    chart: charted,
    notes: noted,
    sign,
    land: landed({
      hollow: HOLLOW,
      base: BASE,
      at: Object.fromEntries(Object.entries(AT).map(([id, [at]]) => [id, at])),
      giants: GIANTS,
      moored: MOORING[0],
      meal: TABLE,
      hung: POLE[0],
      rings: RINGS,
      grown: grown.flatMap(({ thing, at }) => (thing.startsWith('shrooms-') ? { at, kind: thing.slice(8) } : [])),
    }),
  },
});
const y = (at) => near(footing.high(at), 2);
console.log(
  'hollow',
  y(HOLLOW),
  'hill',
  y(HILL),
  'table',
  y(TABLE),
  'quay',
  y(QUAY),
  'pad',
  y(BASE),
  'grown',
  grown.length,
);
