/* Houses to begin with. Each is an ordinary plan that anybody could have tapped together. */
import { Plan } from './plan.js';
import { findPlace } from './things.js';

/*
 * high: nine heights, back row first, each row from west to east.
 * states: borders that are not shut. taste: colours and forms. things: what, room, the tile it wants to be near.
 */
export const EXAMPLES = [
  {
    id: 'strand',
    name: 'Strandhaus',
    high: '110120011',
    states: { z130: 1, y010: 1, x111: 1, x120: 2, z120: 1, z220: 1, z230: 2, x110: 1, z110: 1, x100: 2, y110: 1 },
    taste: {
      wand: 'sonne',
      ziegel: 'petrol',
      laden: 'beere',
      tuer: 'petrol',
      'tapete@r120': 'mint',
      'tapete@r110': 'rosa',
      'boden@r110': 'schach',
      'tapete@r220': 'himmel',
    },
    things: [
      ['herd', [1, 1, 0], [5, 0]],
      ['tisch', [1, 1, 0], [4, 4], 'sonne'],
      ['stuhl', [1, 1, 0], [3, 5]],
      ['stuhl', [1, 1, 0], [5, 3], 'petrol'],
      ['sofa', [2, 2, 0], [5, 3]],
      ['teppich', [2, 2, 0], [3, 3]],
      ['regal', [2, 2, 0], [1, 0]],
      ['lampe', [2, 2, 0], [5, 0]],
      ['pflanze', [1, 2, 0], [0, 5]],
      ['uhr', [1, 2, 0], [0, 1]],
      ['wanne', [0, 0, 0], [1, 1]],
      ['pflanze', [0, 0, 0], [0, 5], 'petrol'],
      ['truhe', [0, 1, 0], [0, 2]],
      ['schrank', [1, 0, 0], [5, 2]],
      ['bett', [1, 1, 1], [5, 1]],
      ['lampe', [1, 1, 1], [3, 0], 'beere'],
      ['globus', [1, 1, 1], [5, 5]],
    ],
  },
  {
    id: 'bude',
    name: 'Bude',
    high: '000010000',
    states: { z120: 2, x210: 1 },
    taste: {
      wand: 'himmel',
      stoff: 'bretter',
      ziegel: 'reet',
      dach: 'zelt',
      rahmen: 'holz',
      tuer: 'sonne',
      laden: 'sonne',
      'tapete@r110': 'bretter',
    },
    things: [
      ['bett', [1, 1, 0], [0, 1], 'beere'],
      ['herd', [1, 1, 0], [5, 0], 'sonne'],
    ],
  },
  {
    id: 'warte',
    name: 'Sternwarte',
    high: '010131010',
    states: { z130: 1, z120: 2, y110: 1, y111: 1, y010: 1, y210: 1, x111: 1, x211: 1, x110: 1, x210: 1, z110: 1 },
    taste: {
      wand: 'lavendel',
      'dach@r112': 'kuppel',
      ziegel: 'tinte',
      fenster: 'rund',
      laden: 'sonne',
      'tapete@r112': 'sterne',
      'tapete@r110': 'himmel',
    },
    things: [
      ['globus', [1, 1, 2], [3, 3]],
      ['regal', [1, 1, 2], [4, 0]],
      ['klavier', [1, 0, 0], [3, 0]],
      ['bett', [1, 1, 1], [5, 1], 'lavendel'],
      ['tisch', [1, 2, 0], [4, 1]],
    ],
  },
  {
    id: 'wichtel',
    name: 'Wichtelturm',
    high: '000230010',
    states: { z130: 1, y010: 1, x110: 1, x111: 1, z120: 1, y110: 1, y111: 1 },
    taste: { wand: 'koralle', stoff: 'klinker', 'dach@r112': 'zipfel', ziegel: 'tinte', 'tapete@r112': 'apfel' },
    things: [
      ['truhe', [1, 1, 0], [0, 0]],
      ['truhe', [0, 1, 0], [0, 0], 'beere'],
      ['schrank', [0, 1, 1], [0, 1]],
      ['bett', [1, 1, 2], [0, 1], 'sonne'],
      ['herd', [0, 1, 0], [1, 5]],
      ['tisch', [0, 1, 0], [3, 2]],
    ],
  },
  {
    id: 'hof',
    name: 'Hofhaus',
    high: '121111111',
    states: {
      z130: 1,
      z120: 1,
      y110: 2,
      y000: 1,
      y200: 1,
      x101: 1,
      x201: 1,
      x110: 1,
      x210: 1,
      z110: 1,
      x100: 1,
      x200: 1,
      z010: 1,
      z210: 1,
      z020: 1,
      z220: 1,
      x120: 2,
      x220: 2,
      y100: 1,
    },
    taste: { wand: 'creme', ziegel: 'terrakotta', laden: 'tinte', tuer: 'tinte', rahmen: 'holz', 'boden@r110': 'gras' },
    things: [
      ['tisch', [1, 1, 0], [1, 1], 'sonne'],
      ['pflanze', [1, 1, 0], [5, 0]],
      ['pflanze', [1, 1, 0], [0, 5], 'petrol'],
      ['pflanze', [1, 1, 0], [5, 5], 'sonne'],
      ['klavier', [0, 1, 0], [0, 2]],
      ['bett', [2, 1, 0], [5, 2]],
      ['wanne', [2, 0, 0], [4, 1]],
      ['sofa', [0, 2, 0], [1, 3], 'petrol'],
    ],
  },
  {
    id: 'boot',
    name: 'Bootshaus',
    high: '000222010',
    states: {
      z130: 2,
      z120: 2,
      x110: 2,
      x210: 2,
      y110: 2,
      y010: 1,
      x111: 1,
      x211: 1,
      x010: 1,
      x011: 1,
      z211: 0,
      x311: 2,
      y210: 1,
    },
    taste: {
      wand: 'holz',
      stoff: 'latten',
      ziegel: 'reet',
      rahmen: 'creme',
      laden: 'tinte',
      fenster: 'breit',
      'dach@r120': 'pult',
    },
    things: [
      ['truhe', [0, 1, 0], [2, 0], 'petrol'],
      ['bett', [2, 1, 1], [5, 1]],
      ['uhr', [1, 1, 0], [2, 0]],
      ['herd', [2, 1, 0], [4, 0], 'beere'],
    ],
  },
];

export function build({ high, states = {}, taste = {}, things = [] }) {
  const plan = new Plan();
  plan.high = [...high].map(Number);
  for (const [key, state] of Object.entries(states)) plan.put(key, state);
  plan.settle();
  for (const [key, value] of Object.entries(taste)) plan.taste.set(key, value);
  for (const [what, room, near, tone] of things) {
    const thing = findPlace(plan, what, room, { near, tone });
    if (thing) plan.things.push(thing);
  }
  return plan;
}
