import { describe, expect, it } from 'vitest';
import { isWorkedOff, listAt, missingOf } from '../src/index.ts';
import { content, Table } from './world.ts';

const about = content.islands.norway;
if (!about) throw new Error('There is no Norwegen.');

/** Two people on Norwegen with everything at the jetty that anybody could ask for. */
const landed = (...names: string[]) => {
  const all = names.length ? names : ['mia'];
  const table = new Table(all);
  for (const name of all) table.sail('norway', name);
  return table.give(Object.fromEntries(Object.keys(content.goods).map((good) => [good, 200])), 'norway');
};

const workOff = (table: Table, by = 'mia') => {
  for (const order of listAt(table.norway, about)?.orders ?? []) {
    const count = missingOf(table.norway, order);
    if (count) table.do({ do: 'deliver', order: order.id, count }, by);
  }
};

describe('trading', () => {
  it('swaps goods, so many times a day for everybody who is about', () => {
    const table = landed('mia', 'ben');
    const glass = about.trades.find(({ id }) => id === 'glass');
    if (!glass) throw new Error('No glass.');
    table.do({ do: 'trade', trade: 'glass', times: 1 });
    table.do({ do: 'trade', trade: 'glass', times: glass.perDay }, 'ben');
    expect(table.why({ do: 'trade', trade: 'glass', times: glass.perDay })).toBe('enough');
    table.do({ do: 'trade', trade: 'glass', times: glass.perDay - 1 });
    expect(table.why({ do: 'trade', trade: 'glass', times: 1 })).toBe('enough');
    table.sleep('mia', 'ben');
    expect(table.why({ do: 'trade', trade: 'glass', times: 1 })).toBeNull();
  });

  it('puts into the hold what fits and leaves the rest at the jetty', () => {
    const table = landed();
    table.do({ do: 'load', goods: { stone: 14 } });
    const before = table.norway.store.glass ?? 0;
    table.do({ do: 'trade', trade: 'glass', times: 4 });
    expect(table.who().hold).toEqual({ stone: 14 });
    expect(table.norway.store.glass).toBe(before + 12);
    table.do({ do: 'unload', goods: { stone: 14 } });
    table.sleep();
    table.do({ do: 'trade', trade: 'glass', times: 4 });
    expect(table.who().hold).toEqual({ glass: 12 });
  });

  it('knows only what is offered here', () => {
    expect(landed().why({ do: 'trade', trade: 'oven', times: 1 })).toBe('unknown');
  });
});

describe('a delivery list', () => {
  it('pays every order to all who had a hand in it, in full', () => {
    const table = landed('mia', 'ben');
    const order = listAt(table.norway, about)?.orders.find(({ count }) => count > 1);
    if (!order) throw new Error('No order for two.');
    table.do({ do: 'deliver', order: order.id, count: 1 });
    expect(table.who().stars).toBe(0);
    table.do({ do: 'deliver', order: order.id, count: order.count - 1 }, 'ben');
    expect([table.who().stars, table.who('ben').stars]).toEqual([order.stars, order.stars]);
    expect(table.why({ do: 'deliver', order: order.id, count: 1 })).toBe('enough');
  });

  it('lets everybody who helped hoist a pennant, and nobody else', () => {
    const table = landed('mia', 'ben', 'zoe');
    const first = listAt(table.norway, about)?.orders[0];
    if (!first) throw new Error('The list is empty.');
    table.do({ do: 'deliver', order: first.id, count: 1 }, 'ben');
    workOff(table);
    expect(isWorkedOff(table.norway, about.lists[0] as (typeof about.lists)[number])).toBe(true);
    expect(table.why({ do: 'hoist' }, 'zoe')).toBe('nothing-lived');
    for (const name of ['mia', 'ben']) table.do({ do: 'hoist' }, name);
    expect(table.norway.plots.map(({ owner }) => owner)).toEqual(['mia', 'ben']);
  });

  it('makes room for the next one over night, and after the last the first comes again', () => {
    const table = landed();
    const seen: (string | undefined)[] = [];
    for (let n = 0; n <= about.lists.length; n += 1) {
      seen.push(listAt(table.norway, about)?.id);
      workOff(table);
      expect(listAt(table.norway, about)?.id).toBe(seen.at(-1));
      table.sleep();
      expect(table.norway.given).toEqual({});
    }
    expect(seen).toEqual([...about.lists.map(({ id }) => id), about.lists[0]?.id]);
  });

  it('stays as it is until it is worked off, however long that takes', () => {
    const table = landed();
    const first = listAt(table.norway, about)?.orders[0];
    if (!first) throw new Error('The list is empty.');
    table.do({ do: 'deliver', order: first.id, count: 1 });
    for (let day = 0; day < 40; day += 1) table.sleep();
    expect(missingOf(table.norway, first)).toBe(first.count - 1);
  });
});

describe('the pennant', () => {
  it('hangs once, and never at home', () => {
    const table = landed();
    workOff(table);
    table.do({ do: 'hoist' });
    expect(table.who().pennants).toEqual(['norway']);
    expect(table.why({ do: 'hoist' })).toBe('hoisted');
    table.sail('bay');
    expect(table.why({ do: 'hoist' })).toBe('elsewhere');
  });

  it('gives something else where every plot is taken', () => {
    const names = ['mia', 'ben', 'zoe'];
    const table = landed(...names);
    for (const name of names) table.do({ do: 'deliver', order: 'drift', count: 1 }, name);
    workOff(table);
    for (const name of names) table.do({ do: 'hoist' }, name);
    expect(table.norway.plots).toHaveLength(about.plots + about.earned);
    expect(table.who('zoe').hold).toEqual(about.full);
  });
});
