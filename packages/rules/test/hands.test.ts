import { describe, expect, it } from 'vitest';
import { goesLeft, renew, type World } from '../src/index.ts';
import { content, Table } from './world.ts';

/** Whatever a day gives is meant for one pair of hands, and four of them share a bay. */
describe('the hands of a day', () => {
  const driftwood = content.islands.bay?.sources.find(({ id }) => id === 'driftwood');
  const spots = driftwood?.spots ?? 0;
  const pick = (spot: number) => ({ do: 'gather', source: 'driftwood', spot }) as const;

  it('find as much on the beach as they can carry, everybody for themselves', () => {
    const table = new Table(['mia', 'ben']);
    expect(table.why(pick(spots))).toBe('unknown');
    table.do(pick(0));
    // Ben is there as well, but as long as he does nothing the sea does not go to any trouble.
    expect(table.why(pick(spots))).toBe('unknown');
    table.do(pick(spots), 'ben');
    expect(table.why(pick(2 * spots - 1))).toBeNull();
    expect(table.why(pick(2 * spots))).toBe('unknown');
    table.sleep('mia', 'ben');
    expect(table.world.today).toEqual([]);
    expect(table.why(pick(spots))).toBe('unknown');
  });

  it('do not count for getting up and going to bed', () => {
    const table = new Table(['mia', 'ben']);
    table.do({ do: 'leave' }, 'ben');
    table.do({ do: 'come' }, 'ben');
    table.sleep('ben');
    expect(table.world.today).toEqual([]);
  });

  it('get as many goes at a workshop as if it was their own', () => {
    const table = new Table(['mia', 'ben']).give({ driftwood: 90, stone: 9 });
    const most = content.crafts.saw?.perDay ?? 0;
    table.do({ do: 'install', plot: 0, craft: 'saw' });
    table.do({ do: 'make', plot: 0, times: most });
    expect(table.why({ do: 'make', plot: 0, times: 1 })).toBe('enough');
    table.do({ do: 'make', plot: 0, times: most }, 'ben');
    for (const name of ['mia', 'ben']) expect(table.why({ do: 'make', plot: 0, times: 1 }, name)).toBe('enough');
    const { use } = table.bay.plots[0] ?? {};
    if (use?.kind !== 'workshop') throw new Error('No saw.');
    expect(goesLeft(content, table.world, table.bay, use, 'ida')).toBe(most);
  });

  it('cut what they have looked after, whoever holds the sickle', () => {
    const [gives, fed] = [content.crops.flax?.gives.flax ?? 0, content.crops.flax?.fed.flax ?? 0];
    const table = new Table(['mia', 'ben']).give({ driftwood: 9, meltwater: 9 });
    const grow = (...days: string[][]) => {
      for (const names of days) {
        table.do({ do: 'water', plot: 0 }, names[0]);
        for (const name of names.slice(1)) table.do(pick(table.world.day % spots), name);
        table.sleep('mia', 'ben');
      }
    };
    const cut = () => {
      const before = table.bay.store.flax ?? 0;
      table.do({ do: 'harvest', plot: 0 });
      return (table.bay.store.flax ?? 0) - before;
    };
    table.do({ do: 'dig', plot: 0 });
    table.do({ do: 'sow', plot: 0, crop: 'flax' });
    grow(['mia', 'ben'], ['ben', 'mia']);
    expect(cut()).toBe(2 * gives);
    grow(['mia'], ['mia', 'ben']);
    expect(cut()).toBe(1.5 * gives);
    table.do({ do: 'feed', plot: 0 });
    grow(['mia'], ['ben']);
    expect(cut()).toBe(fed);
  });

  it('were not counted in the past, and nobody loses a harvest over it', () => {
    const table = new Table().give({ driftwood: 9 });
    table.do({ do: 'dig', plot: 0 });
    table.do({ do: 'sow', plot: 0, crop: 'flax' });
    for (let day = 0; day < 2; day += 1) {
      table.do({ do: 'water', plot: 0 });
      table.sleep();
    }
    const { today: _, ...old } = structuredClone(table.world);
    for (const { use } of old.islands.bay?.plots ?? [])
      if (use?.kind === 'field') Reflect.deleteProperty(use, 'tended');
    table.world = renew(content, old as World);
    expect(table.world.today).toEqual([]);
    table.do({ do: 'harvest', plot: 0 });
    expect(table.bay.store.flax).toBe(content.crops.flax?.gives.flax);
  });
});
