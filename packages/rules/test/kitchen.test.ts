import { describe, expect, it } from 'vitest';
import {
  type Action,
  type Catalogue,
  check,
  dishCalled,
  dishOf,
  guestsAtFire,
  hasStove,
  newWorld,
  renew,
  whereabouts,
} from '../src/index.ts';
import { content, Table, weather } from './world.ts';

const { kitchen } = content;
const INGREDIENTS = kitchen.ingredients.map(({ id }) => id);
/** Three of the same. */
const thrice = (good: string): Action => ({ do: 'cook', of: [good, good, good] });
const isFavourite = (who: string, dish: string) => content.homes[who]?.loves.includes(dish) ?? false;

/** Somebody with a stove, and enough of everything to cook on it for a year. */
const cook = (names = ['mia'], from?: Catalogue): Table => {
  const table = new Table(names, from).give(Object.fromEntries(INGREDIENTS.map((good) => [good, 99])));
  const model = Object.values(content.houses).find(({ house }) => hasStove(house));
  if (!model) throw new Error('No house has a stove.');
  for (const name of names) table.who(name).house = model.house;
  return table;
};
/** Waits for an evening on which the fire burns. */
const evening = (table: Table, ...names: string[]): string[] => {
  const all = names.length ? names : ['mia'];
  for (let n = 0; n < 40; n += 1) {
    for (const name of all) table.do({ do: 'rest', until: 'evening' }, name);
    const guests = guestsAtFire(table.content, table.world);
    if (guests.length) return guests;
    table.sleep(...all);
  }
  throw new Error('Nobody ever sits at the fire.');
};

describe('the pot', () => {
  it('makes something to eat of any three things, in whatever order they go into it', () => {
    for (const one of INGREDIENTS)
      for (const two of INGREDIENTS)
        for (const three of INGREDIENTS) {
          const dish = dishOf(content, [one, two, three]);
          expect(dish, `${one} ${two} ${three}`).toBeDefined();
          expect(dishOf(content, [three, one, two])).toBe(dish);
          expect(dishOf(content, [two, one, three])).toBe(dish);
        }
    expect(dishOf(content, ['stone', 'pea', 'pea'])).toBeUndefined();
    expect(dishOf(content, ['pea', 'pea'])).toBeUndefined();
  });

  it('keeps to the first recipe that fits', () => {
    const name = (...of: string[]) => dishOf(content, of)?.id;
    expect(name('pea', 'pea', 'pea')).toBe('peasoup');
    expect(name('pea', 'tomato', 'pea')).toBe('stew');
    expect(name('potato', 'pea', 'potato')).toBe('mash');
    expect(name('berry', 'potato', 'potato')).toBe('heaven');
    expect(name('berry', 'berry', 'berry')).toBe('berryjam');
    expect(name('berry', 'rosehip', 'berry')).toBe('redgrits');
    expect(name('rosehip', 'meltwater', 'rosehip')).toBe('rosehiptea');
    expect(name('rosehip', 'meltwater', 'berry')).toBe('ice');
    expect(name('meltwater', 'pumpkin', 'nut')).toBe('stuffedpumpkin');
    expect(name('meltwater', 'kale', 'nut')).toBe('surprise');
  });

  it('needs a stove in the own house, and three things that are there', () => {
    const table = new Table().give({ pea: 2 });
    const soup = thrice('pea');
    expect(table.why(soup)).toBe('stove');
    table.who().house = cook().who().house;
    expect(table.why(soup)).toBe('missing');
    expect(table.why(thrice('stone'))).toBe('unknown');
    table.give({ pea: 1 });
    table.do(soup);
    expect(table.bay.store).toMatchObject({ peasoup: 1 });
    expect(table.bay.store.pea).toBeUndefined();
  });

  it('writes a dish into the book once, for whoever cooked it', () => {
    const table = cook(['mia', 'ole']);
    const soup = thrice('pea');
    const { stars = 0 } = dishCalled(content, 'peasoup') ?? {};
    expect(table.do(soup)).toContainEqual({ what: 'dish', who: 'mia', id: 'peasoup', fresh: true });
    expect(table.do(soup)).toContainEqual({ what: 'dish', who: 'mia', id: 'peasoup', fresh: false });
    expect(table.who()).toMatchObject({ cooked: ['peasoup'], stars });
    expect(table.who('ole')).toMatchObject({ cooked: [], stars: 0 });
    table.do(soup, 'ole');
    expect(table.who('ole')).toMatchObject({ cooked: ['peasoup'], stars });
    expect(table.bay.store.peasoup).toBe(3);
  });

  it('can fill every page of the book', () => {
    const table = cook();
    for (const one of INGREDIENTS)
      for (const two of INGREDIENTS)
        for (const three of INGREDIENTS)
          if (!table.who().cooked.includes(dishOf(content, [one, two, three])?.id ?? ''))
            table.do({ do: 'cook', of: [one, two, three] });
    expect(new Set(table.who().cooked)).toEqual(new Set(kitchen.dishes.map(({ id }) => id)));
    expect(table.who().stars).toBe(kitchen.dishes.reduce((all, { stars }) => all + stars, 0));
  });
});

describe('a pot at the evening fire', () => {
  it('is for whoever sits there, and for nobody by day or in the rain', () => {
    const table = cook().give({ stew: 3 });
    const pot = { do: 'serve', good: 'stew' } as const;
    expect(table.why(pot)).toBe('fire');
    const guests = evening(table);
    for (const who of guests) expect(whereabouts(table.content, table.world, who)?.habit).toBe('fire');
    expect(table.why({ do: 'serve', good: 'stone' })).toBe('unknown');
    expect(table.do(pot)).toContainEqual(expect.objectContaining({ what: 'meal', who: 'mia', good: 'stew', guests }));
    expect(table.bay).toMatchObject({ pot: 'stew', store: { stew: 2 } });
    const wet = cook(['mia'], weather('rain')).give({ stew: 1 });
    wet.do({ do: 'rest', until: 'evening' });
    expect(wet.why(pot)).toBe('fire');
  });

  it('is put up once an evening, by whoever comes first', () => {
    const table = cook(['mia', 'ole']).give({ stew: 3 });
    evening(table, 'mia', 'ole');
    table.do({ do: 'serve', good: 'stew' });
    expect(table.why({ do: 'serve', good: 'stew' }, 'ole')).toBe('enough');
    table.sleep('mia', 'ole');
    expect(table.bay.pot).toBeNull();
    evening(table, 'mia', 'ole');
    expect(table.why({ do: 'serve', good: 'stew' }, 'ole')).toBeNull();
  });

  it('earns a star from everybody whose favourite it is, the first time', () => {
    const table = cook().give(Object.fromEntries(kitchen.dishes.map(({ id }) => [id, 9])));
    const guests = evening(table);
    const dish = kitchen.dishes.find(({ id }) => guests.some((who) => isFavourite(who, id)))?.id ?? '';
    const glad = guests.filter((who) => isFavourite(who, dish));
    expect(glad.length).toBeGreaterThan(0);
    const { stars } = table.who();
    expect(table.do({ do: 'serve', good: dish })).toContainEqual(expect.objectContaining({ what: 'meal', glad }));
    expect(table.who().stars).toBe(stars + glad.length);
    // The same dish as a present is not news any more, and neither is it at the next fire.
    const [who = ''] = glad;
    table.do({ do: 'give', who, good: dish });
    expect(table.who().stars).toBe(stars + glad.length);
  });

  it('brings a recipe that is not in the book yet, until all of them are', () => {
    const table = cook().give({ stew: 99 });
    const all = kitchen.dishes.map(({ id }) => id);
    table.who().cooked = all.slice(0, -3);
    const told: (string | null)[] = [];
    for (let n = 0; n < 4; n += 1) {
      const guests = evening(table);
      const meal = table.do({ do: 'serve', good: 'stew' }).find(({ what }) => what === 'meal');
      if (meal?.what !== 'meal') throw new Error('Nobody ate.');
      expect(guests).toContain(meal.teller);
      told.push(meal.recipe);
      table.sleep();
    }
    expect(new Set(told)).toEqual(new Set([...all.slice(-3), null]));
    expect(told.at(-1)).toBeNull();
    expect(table.who().recipes).toHaveLength(3);
  });
});

describe('the vegetables', () => {
  it('grow in the garden, one kind in every season and one all year round', () => {
    const all = kitchen.ingredients.filter(({ kind }) => kind === 'vegetable').map(({ id }) => id);
    const plants = content.garden.plants.filter(({ fruit }) => all.some((good) => fruit?.[good]));
    expect(plants).toHaveLength(all.length);
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const)
      expect(plants.filter(({ seasons }) => seasons.includes(season))).toHaveLength(2);
  });
});

describe('a kitchen from somebody else', () => {
  const broken = (change: Partial<Catalogue['kitchen']>) =>
    check({ ...content, kitchen: { ...kitchen, ...change } }).filter((line) => line.startsWith('kitchen'));

  it('is refused if a pot stays empty or a page can never be filled', () => {
    expect(broken({})).toEqual([]);
    expect(broken({ dishes: kitchen.dishes.slice(0, -1) })).toContain(
      'kitchen: something goes into the pot and nothing comes out',
    );
    expect(broken({ dishes: [...kitchen.dishes].reverse() })).toContain('kitchen: nobody can ever cook "peasoup"');
    expect(broken({ fire: 'yodel' })).toContain('kitchen: nobody sits at "yodel"');
    expect(broken({ ingredients: [...kitchen.ingredients, { id: 'unicorn' }] })).toContain(
      'kitchen: there is no good "unicorn"',
    );
  });
});

describe('a world from before there was a kitchen', () => {
  it('gets an empty book and a fire without a pot', () => {
    const table = new Table();
    const { cooked: _cooked, recipes: _recipes, ...old } = table.who();
    const { pot: _pot, ...island } = table.bay;
    const saved = { ...table.world, players: { mia: old }, islands: { ...table.world.islands, bay: island } };
    const world = renew(content, saved as unknown as typeof table.world);
    expect(world.players.mia).toMatchObject({ cooked: [], recipes: [] });
    expect(world.islands.bay?.pot).toBeNull();
    expect(newWorld(content, 1).islands.bay?.pot).toBeNull();
  });
});
