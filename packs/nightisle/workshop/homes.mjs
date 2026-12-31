/*
 * The houses of Luna and Sputnik, tapped together with the same kit as every other house. texts.mjs of the tree writes them
 * into homes/ as short texts.
 */
import { build } from '../../../apps/web/src/house/examples.js';
import { trouble } from '../../../apps/web/src/house/things.js';

/** high: nine heights, back row first, each row from left to right. states: borders that are not shut. */
const RECIPES = {
  // Domes to look out of. In the middle one she sits, and in the two beside it is what she needs for sitting.
  luna: {
    high: '000121000',
    states: { z120: 1, x110: 2, x210: 2, y110: 1 },
    taste: {
      wand: 'lavendel',
      stoff: 'putz',
      ziegel: 'tinte',
      dach: 'kuppel',
      rahmen: 'creme',
      tuer: 'sonne',
      laden: 'tinte',
      fenster: 'rund',
      'fenster@r111': 'breit',
      'tapete@r010': 'creme',
      'boden@r010': 'dunkel',
      'tapete@r110': 'sterne',
      'boden@r110': 'teppich',
      'tapete@r210': 'mint',
      'boden@r210': 'dunkel',
      'tapete@r111': 'sterne',
      'boden@r111': 'dielen',
    },
    things: [
      ['regal', [0, 1, 0], [1, 0]],
      ['regal', [0, 1, 0], [3, 0]],
      ['sofa', [0, 1, 0], [2, 3], 'lavendel'],
      ['teppich', [1, 1, 0], [3, 3], 'tinte'],
      ['globus', [1, 1, 0], [0, 0]],
      ['uhr', [1, 1, 0], [4, 0]],
      ['bett', [2, 1, 0], [4, 1], 'tinte'],
      ['lampe', [2, 1, 0], [0, 0], 'sonne'],
      ['tisch', [1, 1, 1], [2, 2], 'holz'],
      ['stuhl', [1, 1, 1], [1, 3], 'lavendel'],
      ['pflanze', [1, 1, 1], [5, 5], 'tinte'],
    ],
  },
  // Three rooms on top of each other, and a point on top of that. It has not taken off so far.
  sputnik: {
    high: '000030000',
    states: { z120: 1, y110: 1, y111: 1 },
    taste: {
      wand: 'creme',
      stoff: 'latten',
      ziegel: 'beere',
      dach: 'zipfel',
      rahmen: 'beere',
      tuer: 'beere',
      laden: 'petrol',
      fenster: 'rund',
      'tapete@r110': 'creme',
      'boden@r110': 'schach',
      'tapete@r111': 'himmel',
      'boden@r111': 'blau',
      'tapete@r112': 'sterne',
      'boden@r112': 'dunkel',
    },
    things: [
      ['truhe', [1, 1, 0], [0, 4], 'beere'],
      ['lampe', [1, 1, 0], [0, 0], 'petrol'],
      ['herd', [1, 1, 0], [3, 0]],
      ['tisch', [1, 1, 1], [4, 3], 'petrol'],
      ['stuhl', [1, 1, 1], [3, 4], 'beere'],
      ['uhr', [1, 1, 1], [0, 4]],
      ['bett', [1, 1, 2], [4, 1], 'beere'],
      ['globus', [1, 1, 2], [0, 5]],
      ['regal', [1, 1, 1], [1, 0]],
      ['wanne', [1, 1, 2], [1, 1]],
    ],
  },
};

/** The finished houses. Whatever does not fit in is said out loud. */
export const HOUSES = Object.fromEntries(
  Object.entries(RECIPES).map(([id, recipe]) => {
    const plan = build(recipe);
    const flaws = plan.flaws();
    const bad = plan.things.filter((thing) => trouble(plan, thing)).length;
    const lost = recipe.things.length - plan.things.length;
    if (flaws.length || bad || lost)
      console.log(
        `the house of ${id}: flaws ${flaws.join(', ') || 'none'}, in the way ${bad}, without a place ${lost}`,
      );
    return [id, plan];
  }),
);
