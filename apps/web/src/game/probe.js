/*
 * A second bay to look around in. Everything is built there already, and one sets the season, the weather
 * and the hour by hand. It is a world like any other and goes by the same rules; it is only kept apart.
 */
import * as rules from '@wimpelbucht/rules/play';
import { build, EXAMPLES } from '../house/examples.js';
import { pack } from '../house/share.js';

const SEED = 2024;
/** What stands on the plots of the bay, in their order. The last one stays free. */
const PLOTS = [
  { home: 'mimi', house: 'booth' },
  { field: 'flax', grown: 2 },
  { home: 'theo', house: 'long' },
  { craft: 'saw' },
  { craft: 'loom' },
];
/** Two beds of each season side by side in every row, so that something is always in bloom somewhere. */
const ROWS = [
  [
    'tulip red',
    'sunflower yellow',
    'dahlia orange',
    'hellebore white',
    'tulip yellow',
    'sunflower orange',
    'dahlia purple',
    'hellebore pink',
  ],
  ['tulip black', 'sunflower blue', 'dahlia blue', 'pea', 'tomato', 'pumpkin', 'kale', 'potato'],
  ['tulip blue', 'sunflower red', 'dahlia red', 'hellebore blue', 'rhubarb', 'bramble', 'hazel', 'rose'],
];
const SHELVES = {
  bolle: ['berrytart', 'stone'],
  pixel: ['glass', 'reed'],
  bodo: ['plank'],
  hugo: ['glass', 'stone'],
  funki: ['paint'],
  fluffi: ['blanket', 'coconut'],
  mimi: ['blanket'],
  theo: ['driftwood'],
};
/*
 * What has been put up out of doors: [what, x, z, turn, tone, flower], and the paths as [paving, x, z, x, z, square]
 * from corner to corner. Only the ways between them are paved, or, if it is a square, the meadow too.
 */
const PATHS = [
  ['boards', 0, -7, 4, 27],
  ['bricks', 5, 9, 55, 12],
  ['stepping', 4, 39, 57, 43],
  ['bricks', 64, 1, 70, 7, true],
];
const YARD = [
  // Between the house and the trees: a table, a fire and somewhere to sit.
  ['chair', 19, 17, 0, 'berry'],
  ['lantern', 21, 17],
  ['table', 19, 19, 0, 'sun'],
  ['firebowl', 20, 22],
  ['stump', 19, 23],
  ['stump', 21, 23],
  ['stump', 21, 21],
  ...[18, 19, 20, 22, 23].map((z) => ['hedge', 22, z]),
  // Beside the door.
  ['birdbath', 10, 26],
  ['lantern', 11, 26],
  ['tub', 11, 27, 0, 'petrol', 'tulip-yellow'],
  ['pinwheel', 11, 28, 0, 'berry'],
  // On the beach, with a view of the sea.
  ['chair', -4, 17, 3, 'petrol'],
  ['castle', -6, 19],
  ['lantern', -2, 17],
  // Along the way.
  ['lantern', 7, 8],
  ['lantern', 13, 8],
  ['lantern', 19, 7],
  ['lantern', 27, 8],
  ['lantern', 1, -1],
  ['bench', 9, 8, 0, 'petrol'],
  ['tub', 12, 8, 0, 'berry', 'tulip-red'],
  ['tub', 8, 8, 0, 'berry', 'tulip-pink'],
  // Four lights around the old lime tree.
  ['lantern', 24, 37],
  ['lantern', 33, 36],
  ['lantern', 25, 46],
  ['lantern', 33, 46],
  // A square on the eastern meadow.
  ['fountain', 66, 3],
  ['mast', 63, 0, 0, 'sun'],
  ['mast', 71, 1, 0, 'sun'],
  ['mast', 63, 7, 0, 'sun'],
  ['mast', 70, 8, 0, 'sun'],
  ['bench', 70, 3, 3, 'sun'],
  ['bench', 66, 8, 2, 'petrol'],
  ['lantern', 68, 9],
  ['lantern', 65, 0],
  ['tub', 63, 4, 0, 'petrol', 'sunflower-yellow'],
  ['tub', 71, 6, 0, 'petrol', 'sunflower-orange'],
  // Some of the neighbours have already got what they wished for: Bolle, Hugo, Funki, Gigi and Okto.
  ['bench', 24, -14, 0, 'berry'],
  ['lantern', 41, -14],
  ['mast', 59, 53, 0, 'berry'],
  ['mast', 66, 53, 0, 'berry'],
  ['tub', 5, -16, 0, 'sun', 'tulip-purple'],
  ['tub', 7, -16, 0, 'sun', 'tulip-white'],
  ['stump', 35, 72],
  ['stump', 37, 72],
  ['stump', 39, 72],
  // What one keeps of the feasts.
  ['maypole', 19, 44],
  ['lampion', 10, 28, 0, 'sun'],
  ['startree', 24, 20],
  ['kite', -3, 20, 0, 'berry'],
];
/** The hour each time of day begins with here. */
const HOURS = { day: 10, evening: 19, night: 22 };

/**
 * On every island where one has not been yet everything on the lists has been brought, and the own pennant is up. Whoever has
 * looked around here before finds the islands like that which have come since.
 */
export function helped(content, before, me) {
  let world = structuredClone(before);
  const { at } = world.players[me];
  for (const { id, lists } of Object.values(content.islands)) {
    const player = world.players[me];
    if (player.routes.includes(id)) continue;
    player.routes.push(id);
    player.at = id;
    player.lived[id] = lists.map((list) => list.id);
    Object.assign(world.islands[id], { list: lists.length, given: {} });
    const outcome = rules.apply(content, world, me, { do: 'hoist' });
    if (outcome.ok) ({ world } = outcome);
    else console.warn(`probe: hoist ${id} ${outcome.reason}`);
  }
  world.players[me].at = at;
  return world;
}

/** Builds the world by doing everything in it, with a store that is never short of anything. */
export function furnished(content, me) {
  let world = rules.newWorld(content, SEED);
  const act = (action) => {
    const outcome = rules.apply(content, world, me, action);
    if (outcome.ok) ({ world } = outcome);
    else
      console.warn(
        `probe: ${action.do} ${action.what ?? ''} ${action.x ?? ''} ${action.z ?? ''} ${outcome.reason} ${JSON.stringify(outcome.goods ?? '')}`,
      );
  };
  const player = () => world.players[me];
  const plenty = (island, n) => {
    world.islands[island].store = Object.fromEntries(
      Object.keys(content.goods)
        .filter((good) => !rules.flowerOf(content, good))
        .map((good) => [good, n]),
    );
  };
  act({ do: 'come' });
  world.day = 21;
  plenty('bay', 300);
  player().stars = 200;

  act({ do: 'build', house: pack(build(EXAMPLES.find(({ id }) => id === 'strand'))) });
  PLOTS.forEach(({ home, house, field, grown, craft }, plot) => {
    if (home) {
      act({ do: 'settle', plot, house: content.houses[house].house });
      act({ do: 'invite', plot, who: home });
    } else if (craft) act({ do: 'install', plot, craft });
    else {
      act({ do: 'dig', plot });
      act({ do: 'sow', plot, crop: field });
      world.islands.bay.plots[plot].use.grown = grown;
    }
  });
  act({ do: 'buy', ware: 'garden-row' });
  ROWS.flat().forEach((what, n) => {
    const [plant, colour = null] = what.split(' ');
    player().garden.beds[n] = { plant, colour, grown: content.garden.bloom };
  });

  for (const ware of ['drawing-chair', 'drawing-firebowl', 'drawing-birdbath', 'drawing-fountain'])
    act({ do: 'buy', ware });
  // Every island can be found.
  for (const { id, gear } of Object.values(content.shop)) if (gear) act({ do: 'buy', ware: id });
  const land = rules.landOf(content, world, 'bay');
  for (const [what, x0, z0, x1, z1, square] of PATHS) {
    const metres = [];
    for (let x = x0; x <= x1; x += 1)
      for (let z = z0; z <= z1; z += 1)
        if (land(x, z) === 'way' || (square && land(x, z) === 'meadow')) metres.push([x, z]);
    for (let n = 0; n < metres.length; n += 64) act({ do: 'pave', what, metres: metres.slice(n, n + 64) });
  }
  for (const [what, x, z, turn = 0, tone = null, flower = null] of YARD) {
    if (rules.pieceOf(content, what).seasons) continue;
    if (flower) world.islands.bay.store[flower] = 3;
    act({ do: 'put', what, x, z, turn, tone, flower });
  }

  world = helped(content, world, me);
  player().at = 'norway';
  plenty('norway', 200);
  act({ do: 'dig', plot: 0 });
  act({ do: 'sow', plot: 0, crop: 'frostflower' });
  if (world.islands.norway.plots[0]?.use) world.islands.norway.plots[0].use.grown = 3;
  world.islands.norway.store = {};
  player().at = 'bay';

  const known = content.gallery.creatures.map(({ id }) => id);
  Object.assign(player(), {
    portraits: known.filter((_, n) => n % 3 !== 2),
    sitters: known.filter((_, n) => n % 9 === 2),
    stars: 150,
  });
  for (const [who, goods] of Object.entries(SHELVES)) {
    player().presents[who] = goods;
    world.shelves[who] = goods.map((good) => ({ good, by: me, day: 12 }));
  }
  // Half of the cookbook is known, two more recipes are written down.
  const menu = content.kitchen.dishes.map(({ id }) => id);
  Object.assign(player(), { cooked: menu.filter((_, n) => n % 2 === 0), recipes: menu.filter((_, n) => n % 8 === 1) });
  plenty('bay', 24);
  for (const id of menu) world.islands.bay.store[id] = 2;
  world.time = HOURS.day * 60;
  festive(content, world);
  return world;
}

const PHASES = Object.keys(HOURS);
const COLOURS = ['red', 'yellow', 'pink', 'blue', 'orange', 'white'];
/** Everything for the feast of the season has been brought, so that one can see each of them. */
function festive(content, world) {
  const { season, year } = rules.skyOver(content, world, content.start.home);
  world.feasts = {};
  const about = content.feasts.find((one) => one.season === season);
  if (!about) return;
  const given = {};
  for (const { id, takes, count } of about.orders) {
    const plant = content.garden.plants.find((one) => takes.includes(one.id));
    const goods = plant ? COLOURS.map((colour) => `${plant.id}-${colour}`) : takes.filter((one) => content.goods[one]);
    given[id] = {};
    for (let n = 0; n < count; n += 1)
      given[id][goods[n % goods.length]] = (given[id][goods[n % goods.length]] ?? 0) + 1;
  }
  world.feasts[about.id] = { given, ready: year, joined: [], held: 0, colours: [] };
}
/** The same world on another day: the next one with this season and this weather, or with this season alone. */
export function turned(content, before, { season, weather, phase }) {
  const world = structuredClone(before);
  const { at } = Object.values(world.players)[0];
  const { home } = content.start;
  const now = rules.skyOver(content, world, home);
  const year = content.calendar.season * 4;
  const days = Array.from({ length: year }, (_, n) => n + 2);
  const skies = days.map((day) => ({
    day,
    bay: rules.skyOver(content, { ...world, day }, home),
    here: rules.skyOver(content, { ...world, day }, at),
  }));
  const fits = skies.filter(({ bay }) => bay.season === (season ?? now.season));
  const wanted = weather ?? rules.skyOver(content, world, at).weather;
  const { day } =
    fits.find(({ here }) => here.weather === wanted) ?? fits.find(({ here }) => here.weather === 'sun') ?? fits[0];
  if (season || weather) {
    world.day = day;
    // What was picked on a day that has not come yet would never grow again.
    for (const island of Object.values(world.islands)) island.picked = {};
    festive(content, world);
  }
  if (phase) world.time = HOURS[phase] * 60;
  return world;
}
export { PHASES };
