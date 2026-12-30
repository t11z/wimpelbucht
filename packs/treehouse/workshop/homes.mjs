/*
 * The houses of everybody who lives in the tree, tapped together with the same kit as every other house. texts.mjs writes
 * them into homes/ as short texts.
 */
import { build } from '../../../apps/web/src/house/examples.js';
import { trouble } from '../../../apps/web/src/house/things.js';

/**
 * high: nine heights, back row first, each row from left to right. The trunk is on the left of every house, and the
 * camera comes around from there, so the lower half is there as well. states: borders that are not shut.
 */
const RECIPES = {
  // Three rooms without a wall between them are a race track, and the roof is another one.
  zipp: {
    high: '000112000',
    states: { z020: 1, x110: 2, x210: 2, y210: 1, x211: 1 },
    taste: {
      wand: 'creme',
      stoff: 'schindeln',
      ziegel: 'terrakotta',
      dach: 'zelt',
      rahmen: 'petrol',
      tuer: 'petrol',
      laden: 'petrol',
      fenster: 'breit',
      'tapete@r010': 'himmel',
      'boden@r010': 'gras',
      'tapete@r110': 'himmel',
      'boden@r110': 'gras',
      'tapete@r210': 'himmel',
      'boden@r210': 'gras',
      'tapete@r211': 'sonne',
      'boden@r211': 'dielen',
    },
    things: [
      ['regal', [0, 1, 0], [1, 0]],
      ['uhr', [0, 1, 0], [3, 0]],
      ['uhr', [1, 1, 0], [0, 0]],
      ['uhr', [1, 1, 0], [5, 0]],
      ['truhe', [1, 1, 0], [2, 0], 'holz'],
      ['teppich', [1, 1, 0], [2, 3], 'petrol'],
      ['truhe', [2, 1, 0], [1, 0], 'sonne'],
      ['bett', [2, 1, 1], [1, 0], 'petrol'],
      ['lampe', [2, 1, 1], [0, 5], 'sonne'],
    ],
  },
  // An office, above it the evidence, and at the very top nothing but windows.
  suri: {
    high: '000130000',
    states: { z020: 1, x110: 1, y110: 1, y111: 1 },
    taste: {
      wand: 'lavendel',
      stoff: 'schindeln',
      ziegel: 'tinte',
      dach: 'zipfel',
      rahmen: 'creme',
      tuer: 'sonne',
      laden: 'tinte',
      fenster: 'eins',
      'fenster@r112': 'breit',
      'tapete@r010': 'creme',
      'boden@r010': 'dunkel',
      'tapete@r110': 'bretter',
      'boden@r110': 'dunkel',
      'tapete@r111': 'creme',
      'boden@r111': 'teppich',
      'tapete@r112': 'sterne',
      'boden@r112': 'dielen',
    },
    things: [
      ['tisch', [0, 1, 0], [2, 2], 'holz'],
      ['stuhl', [0, 1, 0], [1, 2], 'tinte'],
      ['stuhl', [0, 1, 0], [4, 2], 'beere'],
      ['regal', [0, 1, 0], [1, 0]],
      ['lampe', [0, 1, 0], [5, 0], 'sonne'],
      ['pflanze', [0, 1, 0], [0, 5], 'petrol'],
      ['schrank', [1, 1, 0], [2, 0], 'lavendel'],
      ['truhe', [1, 1, 1], [1, 0], 'beere'],
      ['bett', [1, 1, 1], [0, 3], 'tinte'],
      ['globus', [1, 1, 2], [1, 1]],
      ['sofa', [1, 1, 2], [3, 0], 'lavendel'],
    ],
  },
  // One door to set out, one for whoever has forgotten something, and above it a dome to look for the way home.
  flora: {
    high: '000120000',
    states: { z020: 1, z010: 1, x110: 2, y110: 1 },
    taste: {
      wand: 'mint',
      stoff: 'schindeln',
      ziegel: 'petrol',
      dach: 'kuppel',
      rahmen: 'creme',
      tuer: 'beere',
      laden: 'holz',
      fenster: 'rund',
      'tapete@r010': 'sterne',
      'boden@r010': 'dielen',
      'tapete@r110': 'mint',
      'boden@r110': 'dielen',
      'tapete@r111': 'himmel',
      'boden@r111': 'teppich',
    },
    things: [
      ['tisch', [0, 1, 0], [3, 2], 'holz'],
      ['regal', [0, 1, 0], [0, 0]],
      ['pflanze', [0, 1, 0], [0, 5], 'beere'],
      ['herd', [1, 1, 0], [3, 0]],
      ['globus', [1, 1, 0], [1, 0]],
      ['lampe', [1, 1, 0], [5, 5], 'sonne'],
      ['bett', [1, 1, 1], [0, 3], 'petrol'],
      ['truhe', [1, 1, 1], [1, 0], 'holz'],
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
