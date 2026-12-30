/*
 * Plays the game without a picture and prints what comes out: npm run days
 *
 * It answers four questions before anybody sits down to play. Do the list and the quest take about the
 * same time? How long does a house take? How long do the residents have something new to say? And what
 * piles up that nobody needs?
 */
import { fileURLToPath } from 'node:url';
import { readContent } from '../src/files.ts';
import { chance, newWorld, type Stock, sum, towards, unpack } from '../src/index.ts';
import { builder, collector, Game, Household, lister, quester, rounds, wayTo, whim } from './bots.ts';

const folder = (name: string) => fileURLToPath(new URL(`../../../${name}`, import.meta.url));
const content = readContent(folder('content'), folder('packs'));

const minutes = (seconds: number) => (seconds / 60).toFixed(0);
/** The hour at which half of the days were over earlier and half of them later. */
const bedtime = ({ evenings }: Game) =>
  `${Math.round(evenings.toSorted((a, b) => a - b)[evenings.length >> 1] ?? 0)} o'clock`;
const show = (stock: Stock) =>
  Object.entries(stock)
    .sort((a, b) => b[1] - a[1])
    .map(([good, n]) => `${good} ${n}`)
    .join(', ') || '-';

console.log('Days until the own pennant hangs over Norwegen');
for (const [name, play] of [
  ['list', lister],
  ['quest', quester],
] as const)
  for (const fields of [1, 2, 3]) {
    const game = new Game(content);
    let most = 0;
    while (!game.me.pennants.length && game.world.day < 40) {
      const before = game.seconds;
      play(game, fields);
      most = Math.max(most, game.seconds - before);
    }
    const days = game.world.day - 1;
    console.log(
      `  ${name.padEnd(5)} with ${fields} fields: ${String(days).padStart(2)} days, ${game.me.trips / 2} trips,` +
        ` ${minutes(game.seconds / days)} minutes a day, ${minutes(most)} at most, to bed at ${bedtime(game)},` +
        ` ${game.me.stars} stars`,
    );
  }

console.log('\nHouses, one step after the other: the day on which a room was finished, and the last day');
for (const { id, house } of Object.values(content.houses))
  for (const fields of [2, 3]) {
    const game = new Game(content);
    const days: number[] = [];
    let rooms = 1;
    const target = unpack(house);
    while (game.world.day < 200) {
      const now = unpack(game.me.house);
      if (!now || !target || !towards(now, target)) break;
      builder(game, { fields }, wayTo(house), house);
      for (const more = unpack(game.me.house)?.rooms().length ?? 0; rooms < more; rooms += 1)
        days.push(game.world.day - 1);
    }
    console.log(
      `  ${id.padEnd(12)}${fields} fields: ${days.join(' ') || '-'} | ${game.world.day - 1}, ${game.me.trips / 2} trips,` +
        ` ${minutes(game.seconds / (game.world.day - 1))} minutes a day, to bed at ${bedtime(game)}; left over: ${show(game.world.islands.bay?.store ?? {})}`,
    );
  }

console.log(
  '\nHouseholds in which everybody builds all 27 rooms: the days on which room 2, 9, 18 and 27 were finished',
);
for (const [names, farm] of [
  [['mia'], { fields: 1 }],
  [['mia'], { fields: 2 }],
  [['mia'], { fields: 2, saws: 2 }],
  [['mia', 'ben'], { fields: 2 }],
  [['mia', 'ben', 'ida', 'tom'], { fields: 2 }],
] as const) {
  const household = new Household(content, names);
  while (!household.isFull && household.day < 200) household.play(farm);
  const days = household.rooms.map((all) => [2, 9, 18, 27].map((n) => all[n - 1] ?? '-').join(' '));
  const spent = household.games.map(({ seconds }) => minutes(seconds / (household.day - 1))).join(' ');
  console.log(
    `  players ${names.length}, fields ${farm.fields}, saws ${'saws' in farm ? farm.saws : 1}: ${days.join(' | ')}; ${spent} minutes a day` +
      `; left over: ${show(household.games[0]?.world.islands.bay?.store ?? {})}`,
  );
}

console.log(
  '\nSomebody who drops in on everybody every day: the day on which there was nothing new for the first time',
);
{
  const game = new Game(content);
  const mute: Record<string, number> = {};
  const people = Object.values(content.homes).filter(({ id }) => content.cast[id]?.lives === content.start.home);
  let spent = 0;
  while (Object.keys(mute).length < people.length && game.world.day < 200) {
    const [before, seconds] = [new Set(game.me.heard), game.seconds];
    rounds(game);
    spent += game.seconds - seconds;
    for (const who of game.me.greeted)
      if (before.has(game.me.heard.findLast((key) => key.startsWith(`${who}.`)) ?? '')) mute[who] ??= game.world.day;
    game.must({ do: 'sleep' });
  }
  console.log(`  ${show(mute)}; ${minutes(spent / (game.world.day - 1))} minutes a day`);
}

console.log('\nThe gallery: days until so many of the portraits hang, on average over 20 worlds');
{
  const all = content.gallery.creatures.length;
  const goals = [content.gallery.you, all / 2, all * 0.75, all - 2, all];
  for (const [late, abroad] of [
    ['day', 0],
    ['day', 7],
    ['evening', 7],
    ['night', 7],
  ] as const) {
    const sums = goals.map(() => 0);
    let spent = 0;
    let days = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const game = new Game(content, 'mia', newWorld(content, seed));
      const bloom = { plant: 'tulip', colour: 'red', grown: content.garden.bloom };
      game.me.garden.beds = { 0: { ...bloom }, 1: { ...bloom } };
      goals.forEach((goal, n) => {
        while (game.me.portraits.length < goal && game.world.day <= 224) collector(game, late, abroad);
        sums[n] = (sums[n] ?? 0) + game.world.day - 1;
      });
      spent += game.seconds;
      days += game.world.day - 1;
    }
    console.log(
      `  up until ${late.padEnd(7)}, ${abroad ? `abroad every ${abroad} days` : 'never abroad'}: ` +
        goals.map((goal, n) => `${goal} after ${Math.round((sums[n] ?? 0) / 20)}`).join(', ') +
        `; ${minutes(spent / days)} minutes a day`,
    );
  }
}

console.log('\nSomebody who presses everything, for 1000 days');
const roll = chance(5);
const game = new Game(content);
const worked: Record<string, number> = {};
let pressed = 0;
const houses = [content.start.house, ...Object.values(content.houses).map(({ house }) => house)];
while (game.world.day <= 1000 && pressed < 400_000) {
  pressed += 1;
  const action = whim(game, roll, houses);
  if (game.try(action)) worked[action.do] = (worked[action.do] ?? 0) + 1;
}
console.log(`  ${pressed} times pressed, what worked: ${show(worked)}`);
console.log(
  `  lying around: ${show(sum(...Object.values(game.world.islands).map(({ store }) => store), game.me.hold))}`,
);
console.log(`  ${game.me.stars} stars, the world as text: ${JSON.stringify(game.world).length} letters`);
