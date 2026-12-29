import { describe, expect, it } from 'vitest';
import { bill, dryRows, ROWS, ripeRows, unpack } from '../src/index.ts';
import { content, Table } from './world.ts';

const PLENTY = {
  driftwood: 90,
  stone: 90,
  reed: 90,
  plank: 300,
  beam: 30,
  screw: 30,
  tile: 200,
  glass: 60,
  blanket: 20,
  meltwater: 9,
  paint: 30,
};
const modelOf = (id: string): string => content.houses[id]?.house ?? '';

describe('gathering', () => {
  it('puts what was found into the store and leaves the spot empty until it is due again', () => {
    const table = new Table();
    const before = table.bay.store.driftwood ?? 0;
    table.do({ do: 'gather', source: 'driftwood', spot: 0 });
    expect(table.bay.store.driftwood).toBe(before + 1);
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 })).toBe('picked');
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 1 })).toBeNull();
    table.sleep();
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 })).toBeNull();
  });

  it('lets stones take their two days', () => {
    const table = new Table();
    table.do({ do: 'gather', source: 'stones', spot: 0 });
    table.sleep();
    expect(table.why({ do: 'gather', source: 'stones', spot: 0 })).toBe('picked');
    table.sleep();
    expect(table.why({ do: 'gather', source: 'stones', spot: 0 })).toBeNull();
  });

  it('knows nothing of spots and sources that are not there', () => {
    const table = new Table();
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 99 })).toBe('unknown');
    expect(table.why({ do: 'gather', source: 'icicles', spot: 0 })).toBe('unknown');
  });
});

describe('a field', () => {
  const sown = () => {
    const table = new Table().give(PLENTY);
    table.do({ do: 'dig', plot: 0 });
    table.do({ do: 'sow', plot: 0, crop: 'flax' });
    return table;
  };

  it('grows on days on which it was watered, and only on those', () => {
    const table = sown();
    table.water(0);
    expect(table.why({ do: 'water', plot: 0, row: 0 })).toBe('wet');
    table.sleep();
    expect(table.why({ do: 'harvest', plot: 0, row: 0 })).toBe('unripe');
    table.sleep();
    expect(table.why({ do: 'harvest', plot: 0, row: 0 })).toBe('unripe');
    table.water(0);
    table.sleep();
    expect(table.why({ do: 'harvest', plot: 0, row: 0 })).toBeNull();
  });

  it('is watered row by row, and gives as much as its rows have been given', () => {
    const flax = content.crops.flax?.gives.flax ?? 0;
    const cut = (...rows: number[]) => {
      const table = sown();
      const before = table.bay.store.flax ?? 0;
      for (const many of rows) {
        for (let row = 0; row < many; row += 1) table.do({ do: 'water', plot: 0, row });
        const { use } = table.bay.plots[0] ?? {};
        expect(use?.kind === 'field' && dryRows(content, use)).toHaveLength(ROWS - many);
        table.sleep();
      }
      expect(table.why({ do: 'water', plot: 0, row: 0 })).toBe('ripe');
      table.reap(0);
      return (table.bay.store.flax ?? 0) - before;
    };
    expect(cut(ROWS, ROWS)).toBe(flax);
    expect(cut(ROWS, 1)).toBe(Math.round((flax * (1 + 1 / ROWS)) / 2));
    // Nobody goes home with nothing.
    expect(cut(1, 1)).toBe(1);
  });

  it('waits when it is ripe, however long nobody comes', () => {
    const table = sown();
    for (let day = 0; day < 2; day += 1) {
      table.water(0);
      table.sleep();
    }
    for (let day = 0; day < 60; day += 1) table.sleep();
    expect(table.why({ do: 'water', plot: 0, row: 0 })).toBe('ripe');
    table.reap(0);
    expect(table.bay.store.flax).toBe(content.crops.flax?.gives.flax);
  });

  it('gives more if it was fed, once', () => {
    const table = sown();
    table.do({ do: 'feed', plot: 0 });
    expect(table.why({ do: 'feed', plot: 0 })).toBe('fed');
    for (let day = 0; day < 2; day += 1) {
      table.water(0);
      table.sleep();
    }
    table.reap(0);
    expect(table.bay.store.flax).toBe(content.crops.flax?.fed.flax);
    expect(table.why({ do: 'feed', plot: 0 })).toBeNull();
  });

  it('is reaped row by row, and every row gives its share at once', () => {
    const table = sown();
    table.do({ do: 'feed', plot: 0 });
    for (let day = 0; day < 2; day += 1) {
      table.water(0);
      table.sleep();
    }
    const field = () => {
      const { use } = table.bay.plots[0] ?? {};
      if (use?.kind !== 'field') throw new Error('No field.');
      return use;
    };
    const whole = content.crops.flax?.fed.flax ?? 0;
    const store = () => table.bay.store.flax ?? 0;
    // From whichever end one starts, and with a night in between.
    const shares = [4, 0, 2].map((row) => {
      const before = store();
      table.do({ do: 'harvest', plot: 0, row });
      expect(table.why({ do: 'harvest', plot: 0, row })).toBe('empty');
      return store() - before;
    });
    expect(shares).toEqual([2, 1, 1]);
    expect(ripeRows(content, field())).toEqual([1, 3]);
    table.sleep();
    expect(ripeRows(content, field())).toEqual([1, 3]);
    expect(dryRows(content, field())).toEqual([]);
    // What has been spread on it is in the flax by now, and does not come back.
    const { store: before } = structuredClone(table.bay);
    table.do({ do: 'harvest', plot: 0, row: 1 });
    table.do({ do: 'harvest', plot: 0, row: 3 });
    expect(store()).toBe(whole);
    expect(table.bay.store.meltwater).toBe(before.meltwater);
    expect(field()).toMatchObject({ crop: 'flax', grown: 0, tended: 0, fed: false });
    expect(field()).not.toHaveProperty('reaped');
    expect(ripeRows(content, field())).toEqual([]);
  });

  it('gives no fertilizer back that is in the harvest already', () => {
    const table = sown();
    table.do({ do: 'feed', plot: 0 });
    for (let day = 0; day < 2; day += 1) {
      table.water(0);
      table.sleep();
    }
    table.do({ do: 'harvest', plot: 0, row: 0 });
    const before = table.bay.store.meltwater ?? 0;
    table.do({ do: 'clear', plot: 0 });
    expect(table.bay.store.meltwater ?? 0).toBe(before);
  });

  it('keeps what was sown after the harvest', () => {
    const table = sown();
    for (let round = 0; round < 3; round += 1) {
      for (let day = 0; day < 2; day += 1) {
        table.water(0);
        table.sleep();
      }
      table.reap(0);
    }
    expect(table.bay.store.flax).toBe(3 * (content.crops.flax?.gives.flax ?? 0));
  });

  it('grows frostflowers on Norwegen only, and never eats the seed', () => {
    const table = new Table().give({ ...PLENTY, frostseed: 1 });
    table.do({ do: 'dig', plot: 0 });
    expect(table.why({ do: 'sow', plot: 0, crop: 'frostflower' })).toBe('climate');
    table.do({ do: 'load', goods: { frostseed: 1, driftwood: 2 } });
    table.sail('norway');
    table.norway.plots.push({ owner: 'mia', use: null });
    table.do({ do: 'dig', plot: 0 });
    table.do({ do: 'sow', plot: 0, crop: 'frostflower' });
    expect(table.who().hold.frostseed).toBeUndefined();
    table.do({ do: 'clear', plot: 0 });
    expect(table.who().hold.frostseed).toBe(1);
  });
});

describe('a workshop', () => {
  it('works so many times a day and starts again in the morning', () => {
    const table = new Table().give(PLENTY);
    table.do({ do: 'install', plot: 0, craft: 'saw' });
    const most = content.crafts.saw?.perDay ?? 0;
    expect(table.why({ do: 'make', plot: 0, times: most + 1 })).toBe('enough');
    table.do({ do: 'make', plot: 0, times: most });
    expect(table.why({ do: 'make', plot: 0, times: 1 })).toBe('enough');
    table.sleep();
    expect(table.why({ do: 'make', plot: 0, times: 1 })).toBeNull();
  });

  it('names what is missing', () => {
    const table = new Table();
    table.bay.store = { driftwood: 1 };
    const outcome = table.why({ do: 'install', plot: 0, craft: 'saw' });
    expect(outcome).toBe('missing');
  });

  it('stands only where it can work', () => {
    const table = new Table().give(PLENTY);
    expect(table.why({ do: 'install', plot: 0, craft: 'icesaw' })).toBe('climate');
  });
});

describe('a plot', () => {
  it('gives everything back when it is cleared', () => {
    const table = new Table().give(PLENTY);
    const before = structuredClone(table.bay.store);
    table.do({ do: 'dig', plot: 0 });
    table.do({ do: 'sow', plot: 0, crop: 'flax' });
    table.do({ do: 'feed', plot: 0 });
    table.do({ do: 'install', plot: 1, craft: 'saw' });
    table.do({ do: 'install', plot: 2, craft: 'loom' });
    table.do({ do: 'settle', plot: 3, house: modelOf('beach') });
    expect(table.bay.store).not.toEqual(before);
    for (const plot of [0, 1, 2, 3]) table.do({ do: 'clear', plot });
    expect(table.bay.store).toEqual(before);
    expect(table.bay.plots.every(({ use }) => use === null)).toBe(true);
  });

  it('holds one thing at a time', () => {
    const table = new Table().give(PLENTY);
    table.do({ do: 'dig', plot: 0 });
    expect(table.why({ do: 'dig', plot: 0 })).toBe('taken');
    expect(table.why({ do: 'install', plot: 0, craft: 'saw' })).toBe('taken');
    expect(table.why({ do: 'settle', plot: 0, house: modelOf('booth') })).toBe('taken');
    expect(table.why({ do: 'dig', plot: 6 })).toBe('unknown');
  });

  it('that somebody earned is changed by nobody else, but everybody may lend a hand there', () => {
    const table = new Table(['mia', 'ben']).give(PLENTY);
    table.bay.plots.push({ owner: 'mia', use: null });
    expect(table.why({ do: 'dig', plot: 6 }, 'ben')).toBe('not-yours');
    table.do({ do: 'dig', plot: 6 });
    table.do({ do: 'sow', plot: 6, crop: 'flax' });
    expect(table.why({ do: 'clear', plot: 6 }, 'ben')).toBe('not-yours');
    expect(table.why({ do: 'water', plot: 6, row: 0 }, 'ben')).toBeNull();
  });
});

describe('a house for somebody else', () => {
  it('is lived in only by those who like it, and by each only once', () => {
    const table = new Table().give(PLENTY);
    table.do({ do: 'settle', plot: 0, house: modelOf('long') });
    expect(table.why({ do: 'invite', plot: 0, who: 'mimi' })).toBe('wish');
    expect(table.why({ do: 'invite', plot: 0, who: 'bolle' })).toBe('unknown');
    table.do({ do: 'invite', plot: 0, who: 'theo' });
    expect(table.why({ do: 'invite', plot: 0, who: 'theo' })).toBe('taken');
    table.do({ do: 'settle', plot: 1, house: modelOf('long') });
    expect(table.why({ do: 'invite', plot: 1, who: 'theo' })).toBe('housed');
  });

  it('may change as long as the wish is still met', () => {
    const table = new Table().give(PLENTY);
    table.do({ do: 'settle', plot: 0, house: modelOf('booth') });
    table.do({ do: 'invite', plot: 0, who: 'mimi' });
    expect(table.why({ do: 'settle', plot: 0, house: modelOf('tall') })).toBe('wish');
    expect(table.why({ do: 'settle', plot: 0, house: content.start.house })).toBeNull();
  });
});

describe('the own house', () => {
  it('costs the difference and gives the rest back', () => {
    const table = new Table().give(PLENTY);
    const before = structuredClone(table.bay.store);
    table.do({ do: 'build', house: modelOf('beach') });
    const plan = unpack(modelOf('beach'));
    const start = unpack(content.start.house);
    if (!plan || !start) throw new Error('No house.');
    const [now, then] = [bill(plan, content.building), bill(start, content.building)];
    for (const good of Object.keys(content.goods))
      expect((before[good] ?? 0) - (table.bay.store[good] ?? 0)).toBe((now[good] ?? 0) - (then[good] ?? 0));
    table.do({ do: 'build', house: content.start.house });
    expect(table.bay.store).toEqual(before);
  });

  it('is planned for nothing and built only at home', () => {
    const table = new Table();
    table.bay.store = {};
    table.do({ do: 'draw', house: modelOf('courtyard') });
    expect(table.who().drawing).toBe(modelOf('courtyard'));
    expect(table.why({ do: 'build', house: modelOf('courtyard') })).toBe('missing');
    table.sail('norway');
    expect(table.why({ do: 'build', house: content.start.house })).toBe('elsewhere');
  });

  it('has to be able to stand', () => {
    const table = new Table().give(PLENTY);
    for (const house of ['?', 'AAAA', '!!!', 'constructor']) expect(table.why({ do: 'build', house })).toBe('no-house');
  });
});

describe('the shop', () => {
  it('sells a crate for stars, once', () => {
    const table = new Table();
    expect(table.why({ do: 'buy', ware: 'crate-five' })).toBe('stars');
    table.who().stars = 7;
    table.do({ do: 'buy', ware: 'crate-five' });
    expect(table.who()).toMatchObject({ crates: 5, stars: 1, owned: ['crate-five'] });
    expect(table.why({ do: 'buy', ware: 'crate-five' })).toBe('owned');
  });
});
