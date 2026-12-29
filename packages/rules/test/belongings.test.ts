import { describe, expect, it } from 'vitest';
import {
  addressOf,
  bill,
  chance,
  FURNITURE,
  FURNITURE_IDS,
  type Plan,
  pack,
  pick,
  renew,
  type Stock,
  sum,
  type Thing,
  trouble,
  unpack,
} from '../src/index.ts';
import { content, Table } from './world.ts';

const PLENTY = {
  plank: 400,
  stone: 90,
  tile: 200,
  glass: 90,
  blanket: 60,
  paint: 60,
  beam: 60,
  screw: 60,
  reed: 90,
  driftwood: 60,
};
const START = content.start.house;

const planOf = (text: string): Plan => {
  const plan = unpack(text);
  if (!plan) throw new Error(`No house "${text}".`);
  return plan;
};
/** The house one begins with, and these things in it. */
const withThings = (...things: Pick<Thing, 'what' | 'x' | 'z'>[]): string => {
  const plan = planOf(START);
  const [[i, k, j] = [0, 0, 0]] = plan.rooms();
  for (const { what, x, z } of things) {
    const thing = { what, i, k, j, x, z, turn: 0, tone: FURNITURE[what as keyof typeof FURNITURE].tone };
    if (trouble(plan, thing)) throw new Error(`The ${what} cannot stand at ${x}/${z}: ${trouble(plan, thing)}`);
    plan.things.push(thing);
  }
  return pack(plan);
};
const placeIn = (house: string, what: string, n = 0): string => {
  const thing = planOf(house).things.filter((one) => one.what === what)[n];
  if (!thing) throw new Error(`No ${what} in "${house}".`);
  return addressOf(thing);
};
/** Somebody at home with these things around. */
const furnished = (house: string, goods: Stock = {}, names = ['mia']): Table => {
  const table = new Table(names).give(PLENTY).give(goods);
  for (const name of names) table.do({ do: 'build', house }, name);
  return table;
};

describe('a chest', () => {
  const house = withThings({ what: 'chest', x: 0, z: 0 });
  const at = placeIn(house, 'chest');

  it('keeps what one puts in and gives it back', () => {
    const table = furnished(house, { nut: 7 });
    table.do({ do: 'stash', at, good: 'nut', count: 5 });
    expect(table.bay.store.nut).toBe(2);
    expect(table.who().used[at]?.holds).toEqual({ 0: { good: 'nut', count: 5 } });
    table.do({ do: 'stash', at, good: 'nut', count: 2 });
    expect(table.who().used[at]?.holds).toEqual({ 0: { good: 'nut', count: 7 } });
    table.do({ do: 'fetch', at, place: 0, count: 3 });
    expect(table.bay.store.nut).toBe(3);
    table.do({ do: 'fetch', at, place: 0, count: 4 });
    expect(table.bay.store.nut).toBe(7);
    expect(table.who().used).toEqual({});
  });

  it('gives only what lies in it, and takes only what is there', () => {
    const table = furnished(house, { nut: 1 });
    expect(table.why({ do: 'stash', at, good: 'nut', count: 2 })).toBe('missing');
    expect(table.why({ do: 'fetch', at, place: 0, count: 1 })).toBe('empty');
    table.do({ do: 'stash', at, good: 'nut', count: 1 });
    expect(table.why({ do: 'fetch', at, place: 0, count: 2 })).toBe('missing');
    expect(table.why({ do: 'fetch', at, place: 1, count: 1 })).toBe('empty');
    expect(table.why({ do: 'stash', at: '22255', good: 'nut', count: 1 })).toBe('unknown');
  });

  it('has a place for each of eight kinds, however many there are of them', () => {
    const kinds = ['nut', 'berry', 'potato', 'pea', 'tomato', 'pumpkin', 'kale', 'boot'];
    const table = furnished(house, Object.fromEntries([...kinds, 'rosehip'].map((good) => [good, 20])));
    for (const good of kinds) table.do({ do: 'stash', at, good, count: 9 });
    expect(table.why({ do: 'stash', at, good: 'rosehip', count: 1 })).toBe('no-room');
    expect(table.why({ do: 'stash', at, good: 'kale', count: 11 })).toBeNull();
    table.do({ do: 'fetch', at, place: 2, count: 9 });
    table.do({ do: 'stash', at, good: 'rosehip', count: 1 });
    expect(table.who().used[at]?.holds?.[2]).toEqual({ good: 'rosehip', count: 1 });
  });

  it('keeps things away from everything that needs them', () => {
    const table = furnished(house);
    const [good = ''] = Object.keys(content.crafts.saw?.cost ?? {});
    const count = table.bay.store[good] ?? 0;
    table.do({ do: 'stash', at, good, count });
    expect(table.why({ do: 'install', plot: 0, craft: 'saw' })).toBe('missing');
    table.do({ do: 'fetch', at, place: 0, count });
    expect(table.why({ do: 'install', plot: 0, craft: 'saw' })).toBeNull();
  });

  it('belongs to whoever owns the house', () => {
    const table = furnished(house, { nut: 3 }, ['mia', 'ben']);
    table.do({ do: 'stash', at, good: 'nut', count: 3 }, 'mia');
    expect(table.why({ do: 'fetch', at, place: 0, count: 1 }, 'ben')).toBe('empty');
    expect(table.who('ben').used).toEqual({});
  });

  it('can only be opened by whoever is on the island', () => {
    const table = furnished(house, { nut: 3 });
    table.do({ do: 'sail', crew: null });
    expect(table.why({ do: 'stash', at, good: 'nut', count: 1 })).toBe('at-sea');
    table.do({ do: 'land', at: 'norway' });
    expect(table.why({ do: 'stash', at, good: 'nut', count: 1 })).toBe('elsewhere');
  });

  it('costs no time, and nobody has lent a hand by tidying up', () => {
    const table = furnished(house, { nut: 3 });
    table.sleep();
    const { time } = table.world;
    table.do({ do: 'stash', at, good: 'nut', count: 3 });
    expect(table.world.time).toBe(time);
    expect(table.world.today).toEqual([]);
  });
});

describe('a shelf and a table', () => {
  const house = withThings({ what: 'shelf', x: 0, z: 0 }, { what: 'table', x: 4, z: 0 });
  const [shelf, table] = [placeIn(house, 'shelf'), placeIn(house, 'table')];

  it('show one piece in each place, and every piece stays where it is', () => {
    const at = shelf;
    const game = furnished(house, { nut: 5, boot: 2 });
    game.do({ do: 'stash', at, good: 'nut', count: 2 });
    game.do({ do: 'stash', at, good: 'boot', count: 1 });
    expect(game.why({ do: 'stash', at, good: 'nut', count: 2 })).toBe('no-room');
    game.do({ do: 'fetch', at, place: 0, count: 1 });
    const one = (good: string) => ({ good, count: 1 });
    expect(game.who().used[at]?.holds).toEqual({ 1: one('nut'), 2: one('boot') });
    game.do({ do: 'stash', at, good: 'boot', count: 1 });
    expect(game.who().used[at]?.holds).toEqual({ 0: one('boot'), 1: one('nut'), 2: one('boot') });
  });

  it('have room for a single thing on the table', () => {
    const game = furnished(house, { nut: 1, boot: 1 });
    game.do({ do: 'stash', at: table, good: 'boot', count: 1 });
    expect(game.why({ do: 'stash', at: table, good: 'nut', count: 1 })).toBe('no-room');
  });
});

describe('lamps, plants and everything else', () => {
  const house = withThings({ what: 'lamp', x: 0, z: 0 }, { what: 'plant', x: 5, z: 0 }, { what: 'stove', x: 0, z: 2 });

  it('switches a lamp off and on again', () => {
    const table = furnished(house);
    const at = placeIn(house, 'lamp');
    table.do({ do: 'flip', at });
    expect(table.who().used).toEqual({ [at]: { off: true } });
    table.do({ do: 'flip', at });
    expect(table.who().used).toEqual({});
  });

  it('waters a plant once a day', () => {
    const table = furnished(house);
    const at = placeIn(house, 'plant');
    table.do({ do: 'tend', at });
    expect(table.why({ do: 'tend', at })).toBe('wet');
    table.sleep();
    expect(table.why({ do: 'tend', at })).toBeNull();
    expect(table.who().used[at]).toEqual({ watered: 1 });
  });

  it('does not mix them up', () => {
    const table = furnished(house, { nut: 1 });
    const stove = placeIn(house, 'stove');
    expect(table.why({ do: 'flip', at: placeIn(house, 'plant') })).toBe('unknown');
    expect(table.why({ do: 'tend', at: placeIn(house, 'lamp') })).toBe('unknown');
    expect(table.why({ do: 'stash', at: stove, good: 'nut', count: 1 })).toBe('unknown');
  });
});

describe('when the house changes', () => {
  const twice = withThings({ what: 'chest', x: 0, z: 0 }, { what: 'chest', x: 4, z: 0 });
  const [west, east] = [placeIn(twice, 'chest', 0), placeIn(twice, 'chest', 1)];
  const packed = () => {
    const table = furnished(twice, { nut: 3, boot: 2 });
    table.do({ do: 'stash', at: west, good: 'nut', count: 3 });
    table.do({ do: 'stash', at: east, good: 'boot', count: 2 });
    return table;
  };
  const inside = (table: Table, at: string) => Object.values(table.who().used[at]?.holds ?? {}).map(({ good }) => good);

  it('leaves everything in a chest that stays where it is', () => {
    const table = packed();
    const plan = planOf(twice);
    plan.taste.set('wall', 'sun');
    table.do({ do: 'build', house: pack(plan) });
    expect([inside(table, west), inside(table, east)]).toEqual([['nut'], ['boot']]);
  });

  it('carries along what lies in a chest that is moved or turned', () => {
    const table = packed();
    const moved = withThings({ what: 'chest', x: 0, z: 2 }, { what: 'chest', x: 4, z: 0 });
    table.do({ do: 'build', house: moved });
    expect([inside(table, placeIn(moved, 'chest', 0)), inside(table, east)]).toEqual([['nut'], ['boot']]);
    expect(table.who().used[west]).toBeUndefined();
  });

  it('does not take the empty new one for the full old one', () => {
    const table = packed();
    const three = withThings(
      { what: 'chest', x: 2, z: 0 },
      { what: 'chest', x: 0, z: 0 },
      { what: 'chest', x: 4, z: 0 },
    );
    table.do({ do: 'build', house: three });
    expect([inside(table, west), inside(table, east)]).toEqual([['nut'], ['boot']]);
    expect(inside(table, placeIn(three, 'chest', 0))).toEqual([]);
  });

  it('goes by the colour when two are moved at once', () => {
    const table = packed();
    const plan = planOf(twice);
    const [first, second] = plan.things;
    if (first && second) [first.tone, second.tone] = ['berry', 'leaf'];
    table.do({ do: 'build', house: pack(plan) });
    const swapped = planOf(table.who().house);
    for (const thing of swapped.things) Object.assign(thing, { x: thing.tone === 'berry' ? 4 : 0, z: 1 });
    table.do({ do: 'build', house: pack(swapped) });
    const now = planOf(table.who().house).things;
    const where = (tone: string) =>
      addressOf(now.find((thing) => thing.tone === tone) ?? { i: 0, k: 0, j: 0, x: 0, z: 0 });
    expect([inside(table, where('berry')), inside(table, where('leaf'))]).toEqual([['nut'], ['boot']]);
  });

  it('brings back into the store what lay in a chest that is gone', () => {
    const table = packed();
    const news = table.do({ do: 'build', house: withThings({ what: 'chest', x: 4, z: 0 }) });
    expect(table.bay.store.nut).toBe(3);
    expect(inside(table, east)).toEqual(['boot']);
    expect(news).toContainEqual({ what: 'got', goods: { nut: 3 }, where: 'store' });
  });

  it('never loses anything, whatever is rebuilt', () => {
    const roll = chance(5);
    const goods = ['nut', 'boot', 'berry', 'potato', 'coconut', 'pumpkin'];
    const table = furnished(START, Object.fromEntries(goods.map((good) => [good, 30])));
    /** Everything there is: in the store, in the house itself and in its furniture. */
    const all = () => {
      const { house, used } = table.who();
      const kept = Object.values(used).flatMap(({ holds = {} }) => Object.values(holds));
      const inside = kept.map(({ good, count }) => ({ [good]: count }));
      return sum(table.bay.store, bill(planOf(house), content.building), ...inside);
    };
    const before = all();
    const holding = FURNITURE_IDS.filter((id) => 'places' in FURNITURE[id]);
    let [built, put, left] = [0, 0, 0];
    for (let n = 0; n < 400; n += 1) {
      const plan = planOf(table.who().house);
      if (roll() < 0.4) {
        // Something comes, goes, or is pushed around, and often several of them at once.
        for (let times = 1 + Math.floor(roll() * 3); times > 0; times -= 1) {
          const thing = plan.things.length ? pick(roll, plan.things) : undefined;
          if (thing && roll() < 0.3) plan.things.splice(plan.things.indexOf(thing), 1);
          else if (thing && roll() < 0.6) {
            const to = { ...thing, x: Math.floor(roll() * 6), z: Math.floor(roll() * 6), turn: Math.floor(roll() * 4) };
            const others = plan.things.filter((one) => one !== thing);
            if (!trouble(plan, to, others)) Object.assign(thing, to);
          } else {
            const [i, k, j] = pick(roll, plan.rooms());
            const what = pick(roll, holding);
            const more = {
              what,
              i,
              k,
              j,
              x: Math.floor(roll() * 6),
              z: Math.floor(roll() * 6),
              turn: 0,
              tone: FURNITURE[what].tone,
            };
            if (!trouble(plan, more)) plan.things.push(more);
          }
        }
        const house = pack(plan);
        if (table.why({ do: 'build', house })) continue;
        left += table
          .do({ do: 'build', house })
          .some((one) => one.what === 'got' && goods.some((good) => one.goods[good]))
          ? 1
          : 0;
        built += 1;
      } else if (plan.things.length) {
        const at = addressOf(pick(roll, plan.things));
        const good = pick(roll, goods);
        const place = Math.floor(roll() * 8);
        const action =
          roll() < 0.6
            ? { do: 'stash' as const, at, good, count: 1 + Math.floor(roll() * 5) }
            : { do: 'fetch' as const, at, place, count: 1 };
        if (table.why(action)) continue;
        table.do(action);
        put += 1;
      }
      expect(all()).toEqual(before);
      const places = new Set(planOf(table.who().house).things.map(addressOf));
      expect(Object.keys(table.who().used).filter((at) => !places.has(at))).toEqual([]);
    }
    expect(built).toBeGreaterThan(60);
    expect(put).toBeGreaterThan(80);
    expect(left).toBeGreaterThan(5);
  });
});

describe('books', () => {
  it('are read where whoever wrote them lives, and counted once', () => {
    const table = new Table();
    const writer = Object.values(content.homes).find(
      ({ id, texts }) => texts.de?.book && content.cast[id]?.lives === 'bay',
    );
    if (!writer) throw new Error('Nobody in the bay has written a book.');
    table.do({ do: 'read', who: writer.id });
    table.do({ do: 'read', who: writer.id });
    expect(table.who().read).toEqual([writer.id]);
    expect(table.why({ do: 'read', who: 'whale' })).toBe('away');
    table.sail('norway');
    expect(table.why({ do: 'read', who: writer.id })).toBe('away');
  });
});

it('gives a world from before empty furniture', () => {
  const table = new Table();
  const { used: _used, read: _read, ...old } = table.who();
  const saved = { ...table.world, players: { mia: old } } as unknown as typeof table.world;
  const { mia } = renew(content, saved).players;
  expect([mia?.used, mia?.read]).toEqual([{}, []]);
});
