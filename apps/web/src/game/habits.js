/*
 * What everybody does out of doors. The rules say which habit it is; here stands what it looks like: a few
 * places, how long somebody stays there and what they do meanwhile. folk.js takes them from one to the next.
 *
 *   places   { x, z, face, stay: [from, to] in seconds, act?, seat?: how high one sits, y? }
 *   pace     metres per second, if it is not the usual one
 *   swims    straight ways through the water
 *   orbit    a place that moves by itself: says where it is, which way it goes and how fast
 *   late     how far somebody has come at this time of day, for whoever takes all day for one way
 *
 * Whoever is here for a visit goes from one stop to the next. The content says what they are called, visitors.js who
 * goes where.
 */
import * as rules from '@wimpelbucht/rules/play';
import { beachAt, HOMES, PLACES, PLOTS } from '../land.js';
import { atFeast } from './crowd.js';
import { STUDIO } from './gallery.js';
import { FIRE, seatOf } from './hearth.js';
import { HOME, yardOf } from './mine.js';
import { isOpen } from './saving.js';
import { content, store } from './store.js';
import { bringerOf, visit } from './visitors.js';

const [NORTH, EAST, WEST] = [Math.PI, Math.PI / 2, -Math.PI / 2];
const at = (x, z, face, act = null, stay = [5, 9]) => ({ x, z, face, act, stay });
const turned = ({ x, z, turn = 0 }, u, v) => ({
  x: x + u * Math.cos(turn) + v * Math.sin(turn),
  z: z - u * Math.sin(turn) + v * Math.cos(turn),
});
/** In front of something, looking at it. */
const before = (place, u, v, act, stay) => {
  const { x, z } = turned(place, u, v);
  return at(x, z, Math.atan2(place.x - x, place.z - z), act, stay);
};
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The way from door to door, always to the nearest one that is left. */
function tour(from, stops) {
  const left = [...stops];
  const out = [];
  for (let here = from; left.length; ) {
    left.sort((a, b) => far(a, here) - far(b, here));
    here = left.shift();
    out.push(here);
  }
  return out;
}

/** Where a snow dragon grows, and where Bodo keeps his wood. */
export const DRAGON = { x: 58.6, z: 46.4 };
export const LUMBER = { x: 60.6, z: 19.2, turn: 0.6 };
/** The pile, the block and the draft, as { x, z, r }. */
export const LOGS = [
  [-0.35, -0.5, 0.62],
  [0.62, 0.1, 0.24],
  [1.5, -0.45, 0.42],
].map(([u, v, r]) => ({ ...turned(LUMBER, u, v), r }));

const HABITS = {
  bolle: {
    oven: () => ({
      places: [
        at(8.3, -10.4, 0.4, null, [8, 14]),
        before(PLACES.oven, -0.55, 2.35, 'knead', [9, 15]),
        at(13.4, -9.2, 0, 'wave', [6, 10]),
      ],
    }),
    // One bag of rolls for every door.
    rounds({ doors, home }) {
      const stops = doors.map(({ who, door }) => {
        const [s, c] = [Math.sin(door.face), Math.cos(door.face)];
        return { who, ...at(door.at.x - c * 0.5, door.at.z + s * 0.5, door.face, 'knock', [4, 6]) };
      });
      return { places: tour(home, stops), pace: 1.5 };
    },
  },
  fluffi: {
    walk: () => ({ places: [at(0.9, 7.4, 0.9), at(0.4, 3.4, 1.1), at(-0.9, 0.4, WEST, 'think'), at(-0.6, 9, WEST)] }),
    swim() {
      const wet = [-0.6, 3.2, 8, 11.6].map((z) => ({ ...beachAt({ z }, -1.35), y: -0.5 }));
      return {
        places: wet.map(({ x, z, y }, n) => ({ ...at(x, z, EAST, n % 2 ? 'hop' : 'wave', [4, 9]), y })),
        pace: 1.1,
        swims: true,
      };
    },
    rain: () => ({
      places: [at(0.7, 7.2, EAST, 'hop', [5, 8]), at(0.2, 2.6, 0.6, 'hop', [5, 8]), at(1.9, 12.2, EAST, 'hop', [5, 8])],
      pace: 1.8,
    }),
  },
  pixel: {
    stroll: () => ({
      places: [
        at(43.8, -11.4, 0, 'think'),
        at(31.4, -10.8, NORTH),
        at(17.4, -9.2, 0.4),
        at(1.4, -7.2, 0.6, 'wave'),
        at(-0.4, -14.6, 0.8, 'think'),
        at(4.6, -21, 0.4),
      ],
    }),
    // Whoever counts waves cannot walk about.
    waves: () => ({ places: [{ ...beachAt({ z: -13.2 }, 0.75), face: WEST, act: 'count', stay: [1e9, 1e9] }] }),
    lamps: () => ({
      places: [
        at(0.9, -7.2, -1.77, 'gaze', [5, 8]),
        before(PLACES.gate, -1.2, 2.6, 'gaze', [5, 8]),
        at(12.6, -9.2, NORTH - 0.5, 'gaze', [5, 8]),
        before(PLACES.stall, 0.9, 3.2, 'gaze', [5, 8]),
      ],
    }),
  },
  bodo: {
    wood: () => ({
      places: [
        { ...before(LUMBER, 0.62, 0.86, 'knead', [10, 18]), face: LUMBER.turn + NORTH },
        { ...before(LUMBER, -0.6, 0.9, 'think', [6, 10]), face: LUMBER.turn + NORTH },
        at(59.6, 27.6, -0.3, null, [6, 10]),
      ],
    }),
    // He goes from plot to plot and looks along two of its sides.
    measure: ({ home }) => ({
      places: tour(
        home,
        PLOTS.slice(0, 4).map(({ x, z }) => ({ x: x - 4.4, z: z + 6.6 })),
      ).flatMap(({ x, z }) => [at(x, z, EAST, 'think', [4, 6]), at(x + 6.8, z, NORTH, 'knead', [4, 6])]),
    }),
    shovel: () => ({ places: [36, 40.5, 45.5, 50].map((x) => at(x, 41.7, EAST, 'knead', [6, 10])), pace: 1.1 }),
  },
  hugo: {
    collect: () => ({
      places: [
        ...[0.2, -14.3, -20.4].map((z) => ({ ...beachAt({ z }, 2.3), face: WEST, act: 'knead', stay: [4, 7] })),
        // Every now and then he puts his sea charts straight, from behind the table.
        ...(isOpen()
          ? [{ ...turned(PLACES.charts, -0.5, -0.86), face: PLACES.charts.turn, act: 'knead', stay: [9, 14] }]
          : []),
        at(9.4, -19, 0.3, 'think'),
        ...[12.4, 15].map((z) => ({ ...beachAt({ z }, 0.9), face: WEST, act: 'knead', stay: [4, 7] })),
      ],
      pace: 1.6,
    }),
    nuts: ({ spots }) => ({
      places: tour(HOMES.hugo, spots.nuts.slice(0, 4)).map(({ x, z }) =>
        at(x + 1.15, z + 0.5, Math.atan2(-1.15, -0.5), 'knead', [7, 12]),
      ),
      pace: 1.6,
    }),
    night: () => ({
      places: [
        at(24, -9.6, 0, 'knead'),
        at(9.4, -19, 0.3, 'knead'),
        { ...beachAt({ z: -20.4 }, 2.4), face: WEST, act: 'gaze', stay: [6, 10] },
        { ...beachAt({ z: 0.2 }, 2.3), face: WEST, act: 'knead', stay: [4, 7] },
        at(4.4, 6.2, 0.4, 'knead'),
      ],
      pace: 1.9,
    }),
  },
  funki: {
    // Up to the lighthouse, and back again.
    brave: () => ({
      places: [
        at(-6.2, -30.2, -2.4, 'think', [4, 7]),
        at(-8.5, -32.3, -2.4, 'hop', [3, 5]),
        at(-10.2, -34.1, -2.4, 'think', [3, 4]),
        at(-7.4, -31.4, 0.9, 'hop', [5, 8]),
      ],
      pace: 1.7,
    }),
    fly: () => ({
      places: [at(57.4, 58, 0, 'hop', [4, 6]), at(61.6, 57.6, WEST, 'hop', [4, 6]), at(59, 59.6, EAST, 'hop', [4, 6])],
      pace: 2.6,
    }),
    snow: () => ({
      places: [
        before(DRAGON, 1.35, 0.5, 'knead', [8, 13]),
        before(DRAGON, -1.1, 1, 'knead', [8, 13]),
        before(DRAGON, 0.2, 2.3, 'hop', [5, 7]),
      ],
    }),
  },
  flora: {
    watch: () => ({ places: [at(0.2, -26.6, 0.3, 'peer', [9, 16]), at(0.6, -20.8, 0.8, 'peer', [9, 16])] }),
    stars: () => ({ places: [at(0.4, -25.3, -0.5, 'gaze', [1e9, 1e9])] }),
  },
  mimi: {
    listen: () => ({ places: [at(12, 6.8, 0, 'listen', [16, 30]), at(19, 6.6, 0, 'listen', [16, 30])], pace: 0.95 }),
  },
  // From the own door to the beach takes until the evening, and the fire is a little further.
  theo: {
    beach: ({ home }) => ({ places: [home, at(0.9, 1.6, WEST)], pace: 0.42, late: (clock) => (clock - 360) / 780 }),
    fire: ({ home }) => ({
      places: [home, { ...seatOf('theo'), act: 'cosy', stay: [1e9, 1e9] }],
      pace: 0.42,
      late: (clock) => (clock - 330) / 900,
    }),
  },
};
/** By the fire everybody has a seat of their own. */
const fire = (who) => ({ places: [{ ...seatOf(who), act: 'cosy', stay: [1e9, 1e9] }] });

/** who, habit: as the rules say. isle: with everybody's houses. Null for whoever does nothing special. */
export function bayHabits(who, habit, isle) {
  if (habit === 'feast') return atFeast(who);
  const make = HABITS[who]?.[habit] ?? (habit === 'fire' && seatOf(who) ? () => fire(who) : null);
  if (!make) return null;
  const all = [...isle.homes, ...isle.plots.flatMap(({ home }) => (home?.who ? [[home.who, home]] : []))];
  const doors = [
    ...all.map(([one, { door }]) => ({ who: one, door })).filter((one) => one.who !== who),
    ...(isle.home ? [{ who: null, door: isle.home.door }] : []),
  ];
  const own = all.find(([one]) => one === who)?.[1].door.at ?? { x: HOME.x - 3.4, z: HOME.z + 8.1 };
  return make({ doors, home: { x: own.x, z: own.z }, spots: isle.site.spots });
}

/** In front of the door of whoever has brought somebody along, if they have a yard by now. */
function house(who) {
  const { x, z } = yardOf(store.world.players[bringerOf(who)] ?? store.me);
  return { ...at(x - 3.4, z + 8.1, NORTH, 'marvel', LONG), yours: true };
}
/** Nobody hurries who has all day. */
const LONG = [10, 18];
const STOPS = {
  jetty: at(-10.4, -8.9, WEST, 'gaze', LONG),
  sign: before(PLACES.sign, 0.2, 1.3, 'think', LONG),
  fire: before(FIRE, 1.8, -0.8, 'peer', LONG),
  stall: before(PLACES.stall, -0.9, 2.6, 'peer', LONG),
  oven: before(PLACES.oven, 0.6, 3.1, 'peer', LONG),
  board: before({ ...PLACES.board, turn: -0.42 }, 0.9, 1.9, 'think', LONG),
  tent: before(PLACES.tent, -1.2, 3, 'marvel', LONG),
  tower: before(PLACES.tower, 3.6, 2.3, 'gaze', LONG),
  lime: before(PLACES.lime, -2.6, 3.4, 'gaze', LONG),
  gallery: before(STUDIO, -2.4, 3.2, 'peer', LONG),
  beach: { ...beachAt({ z: 9.6 }, 1.2), face: WEST, act: 'gaze', stay: LONG },
};
/** Where whoever comes along gets off the boat, and where they spend the night: so far along the jetty, one after the other. */
const MATES = [-7.5, -5.1, -3.9, -2.7];
const BEDS = [-6.6, -4.3, -3.3, -2.3];
/** Those who could come along from elsewhere keep their order, whoever is here. */
const orderOf = (who) =>
  Object.values(content.cast)
    .filter(({ id, sails }) => sails && rules.homeOf(content, store.world, id)?.island !== 'bay')
    .findIndex(({ id }) => id === who);

/** What somebody does who lives on another island and is here until tomorrow. */
export function visitsBay(who, habit) {
  const n = Math.max(0, orderOf(who)) % MATES.length;
  const mate = at(MATES[n], -9.15, EAST);
  if (habit === 'feast') return { from: mate, ...atFeast(who) };
  if (habit === 'fire') return { from: mate, ...fire(who) };
  return visit(who, 'bay', { mate, bed: at(BEDS[n], -7.95, 0), stops: { ...STOPS, house: house(who) } });
}
