/*
 * Where things lie on the bay: the places where something can be gathered, the ground one walks on,
 * and where everybody spends the day outside.
 */
import * as THREE from 'three';
import * as bay from '../bay.js';
import { BENCH, beachAt, fromShore, HOMES, heightAt, PLACES, PLOTS } from '../land.js';
import { MOORING } from '../voyage/harbour.js';
import { DECK } from '../voyage/sewing.js';
import { atOkto } from './curating.js';
import { seen } from './drawn.js';
import { PAINTER } from './gallery.js';
import { atStand } from './gardening.js';
import { RING } from './greenery.js';
import { bayHabits, visitsBay } from './habits.js';
import { FIRE } from './hearth.js';
import { HOME } from './mine.js';
import { atOldHome, atOven, hasMoved } from './offers.js';
import { SAND } from './spots.js';
import { SEAT } from './stall.js';
import { Terrain } from './terrain.js';
import { washedUp } from './tideline.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const west = (off, ...zs) => zs.map((z) => beachAt({ z }, off));
const wild = (...places) => places.map(([x, z]) => ({ x, z }));

/** One place for each spot of a source, in the order in which the rules count them. What the sea brings has none, see tideline.js. */
const SPOTS = {
  reeds: west(-0.25, 13.2, 15.4, 17.6, 19.8, 22, 24.2),
  // What grows wild on the meadows, each in its own season: free places beside the paths, clear of lots and trees.
  rhubarb: wild([5.4, 14.6], [12.4, -22.4], [32.4, 8], [36.4, -8.4], [0.8, -33.5]),
  berries: wild([22, 13.8], [5.4, -25.9], [26, 21.4], [17, -14.4], [43.3, -8.4]),
  nuts: wild([18.4, -12.4], [5, 38.6], [32.4, 28], [20.3, -28.6], [-6.9, -34.3]),
  rosehips: wild([22, 13.8], [36, 38.6], [30.1, -8.2], [28.7, -29.4], [6.6, -31.6]),
};

const { jetty } = PLACES;
/** The jetty, with its ramp. Its end is as far as one gets without a boat. */
const JETTY = {
  on: (x, z) => Math.abs(z - jetty.z) < 0.98 && x < jetty.x + jetty.ramp && x > jetty.x - jetty.length,
  high: (x) => bay.jettyHeight(jetty.x - x),
  keep(p) {
    p.z = clamp(p.z, jetty.z - 0.72, jetty.z + 0.72);
    p.x = Math.max(p.x, jetty.x - jetty.length + 1.35);
  },
};

/** solid: everything of the bay one bumps into, and stones: what lies on the meadows. gardens: their beds are a little higher than the ground, and they have fences. */
export function bayTerrain(solid, gardens, stones) {
  const terrain = new Terrain({
    height: (x, z) => heightAt(x, z) + gardens.raised(x, z),
    inside: fromShore,
    decks: [JETTY],
  });
  terrain.put('garden', gardens.solid);
  terrain.put('stones', stones);
  terrain.put('bay', {
    circles: [...solid.circles, { x: DECK.x, z: DECK.z, r: DECK.r - 0.1 }, { x: BENCH.x, z: BENCH.z, r: 0.5 }],
    boxes: solid.boxes,
  });
  return terrain;
}

/** From the frame of something that stands turned on the ground into the world. */
const beside = ({ x, z, turn = 0 }, u, v) => ({
  x: x + u * Math.cos(turn) + v * Math.sin(turn),
  z: z - u * Math.sin(turn) + v * Math.cos(turn),
});
/** Where somebody stands who does nothing special: places, the way they look, and how far above the ground. All others: habits.js. */
const OUTSIDE = {
  flora: [
    { x: 0.2, z: -26.6, face: 0.3 },
    { x: 0.6, z: -20.8, face: 0.8 },
  ],
  okto: [PAINTER],
  gigi: [{ ...beside(PLACES.stall, SEAT.x, SEAT.z), face: PLACES.stall.turn, lift: SEAT.high }],
};

const go = (act, label, icon) => () => ({ buttons: [{ act, label, icon, main: true }] });
/** What only this island has. body: where one can point at it. */
const EXTRAS = [
  {
    id: 'oven',
    large: true,
    ...beside(PLACES.oven, 1.6, 2.05),
    r: 3.1,
    stop: 0.6,
    body: { ...beside(PLACES.oven, 1.5, 0.2), r: 2.9, tall: 3.8 },
    offer: atOven,
  },
  {
    id: 'stall',
    large: true,
    ...beside(PLACES.stall, 0, 1.5),
    r: 2.7,
    stop: 0.4,
    body: { ...PLACES.stall, r: 1.9, tall: 2.6 },
    offer: atStand,
  },
  {
    id: 'board',
    ...beside({ ...PLACES.board, turn: -0.42 }, 0, 1.35),
    r: 1.9,
    stop: 0.3,
    look: true,
    body: { ...PLACES.board, r: 1, tall: 2.3 },
    offer: go('board', 'Schwarzes Brett lesen', 'board'),
  },
  {
    id: 'tent',
    ...beside(PLACES.tent, 0, 2.1),
    r: 1.9,
    stop: 0.4,
    look: true,
    body: { ...PLACES.tent, r: 1.4, tall: 1.9 },
    when: () => hasMoved('flora'),
    offer: () => atOldHome('flora'),
  },
  {
    id: 'deck',
    large: true,
    x: DECK.x + DECK.r + 0.55,
    z: DECK.z + 0.8,
    r: 2.2,
    stop: 0.3,
    body: { x: DECK.x, z: DECK.z, r: DECK.r, tall: 3.6 },
    offer: go('sew', 'In die Nähstube', 'needle'),
  },
  {
    id: 'jetty',
    large: true,
    x: jetty.x - 8,
    z: jetty.z,
    r: 2.5,
    stop: 0.4,
    body: { x: MOORING.x, z: MOORING.z, r: 2.4, tall: 5.4 },
    offer: go('moor', 'Zum Boot', 'sail'),
  },
];

/** The pennants beside the doors, in the colour of who lives there. */
export const TONES = {
  bolle: ['#E98A3A', '#CC6F25', 0.3],
  fluffi: ['#9B6BD6', '#7C4DB8', 0.3],
  pixel: ['#27BFB0', '#1FA79B', 0.3],
  bodo: ['#A56B42', '#8A5633', 0.3],
  hugo: ['#4F5FCC', '#3A4390', 0.3],
  funki: ['#E2574C', '#BF3E36', 0.3],
  mimi: ['#F28AAA', '#D9648B', 0.3],
  theo: ['#5DBB78', '#3D9467', 0.3],
  gigi: ['#FFD24A', '#F0B32C', 0.3],
  okto: ['#8C9BF2', '#6877CE', 0.3],
  flora: ['#D9683F', '#B9532F', 0.3],
};

/** The bench around the old lime tree has a place for everybody who wants to look somewhere else. */
const round = Array.from({ length: RING.seats }, (_, n) => {
  const face = ((n + 0.5) / RING.seats) * Math.PI * 2;
  const far = (RING.near + RING.far) / 2 + 0.06;
  const at = { x: PLACES.lime.x + Math.sin(face) * far, z: PLACES.lime.z + Math.cos(face) * far };
  return {
    key: `lime${n}`,
    what: 'bench',
    ...at,
    y: heightAt(PLACES.lime.x, PLACES.lime.z) + RING.high + 0.035,
    face,
    middle: at,
  };
});

/** One can also sit where nobody has put a chair: on the end of the jetty with the feet over the water, and on the log at Flora's fire. */
const end = { x: jetty.x - jetty.length + 0.16, z: jetty.z - 0.42 };
const edge = {
  key: 'jetty',
  what: 'bench',
  ...end,
  y: bay.jettyHeight(0),
  face: -Math.PI / 2,
  middle: end,
  view: { yaw: 1.05, pitch: 0.15, dist: 6.4 },
};
const wood = beside(PLACES.tent, 1.45, 3.58);
const log = {
  key: 'log',
  what: 'bench',
  ...wood,
  y: heightAt(PLACES.tent.x, PLACES.tent.z) + 0.33,
  face: 2.64 + PLACES.tent.turn,
  middle: wood,
};

export const BAY = {
  id: 'bay',
  seats: [
    ...round,
    edge,
    log,
    {
      key: 'beach',
      what: 'bench',
      ...BENCH,
      y: heightAt(BENCH.x, BENCH.z) + 0.52,
      middle: { x: (BENCH.x + FIRE.x) / 2 - 0.2, z: (BENCH.z + FIRE.z) / 2 },
      view: { yaw: 0.52, pitch: 0.2, dist: 7.6 },
      fire: FIRE,
    },
  ],
  spots: SPOTS,
  plots: PLOTS,
  homes: HOMES,
  home: { ...HOME, turn: 0, whole: true },
  yard: [0, 0],
  height: heightAt,
  outside: OUTSIDE,
  habits: bayHabits,
  visits: visitsBay,
  extras: EXTRAS.map(seen),
  /** Where the sea puts what it brings, and where it had better not. */
  wash: washedUp,
  keep: [{ ...FIRE, r: 3.7 }, { ...PLACES.charts, r: 1.7 }, ...SAND.map((at) => ({ ...at, r: 1.1 }))],
  /** Who does more than talk where they stand. */
  hosts: { gigi: atStand, okto: atOkto },
  /** Where one leaves things for them while they are out. */
  counters: Object.fromEntries(
    [
      ['bolle', PLACES.oven],
      ['gigi', PLACES.stall],
    ].map(([who, { x, z }]) => [who, { x, y: heightAt(x, z) + 1, z }]),
  ),
  /** Where one gets off the boat, and where one wakes up. */
  landing: new THREE.Vector3(jetty.x - 2.4, 0, jetty.z),
};
