import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../src/index.ts';
import { content, Table, weather } from './world.ts';

const PLENTY = {
  driftwood: 90,
  stone: 90,
  reed: 90,
  plank: 200,
  tile: 40,
  glass: 60,
  blanket: 20,
  paint: 30,
  flax: 40,
};
const settled = (who: string, house: string, from?: Catalogue) => {
  const table = new Table(['mia'], from).give(PLENTY);
  table.do({ do: 'settle', plot: 0, house: content.houses[house]?.house ?? '' });
  table.do({ do: 'invite', plot: 0, who });
  return table;
};

describe('the night', () => {
  it('waits for everybody who is there', () => {
    const table = new Table(['mia', 'ben']);
    table.sleep('mia');
    expect(table.world.day).toBe(1);
    expect(table.who().asleep).toBe(true);
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 })).toBe('asleep');
    table.sleep('ben');
    expect(table.world.day).toBe(2);
    expect([table.who().asleep, table.who('ben').asleep]).toEqual([false, false]);
  });

  it('does not wait for anybody who has left, not even for the last to go', () => {
    const table = new Table(['mia', 'ben']);
    table.sleep('mia');
    table.do({ do: 'leave' }, 'ben');
    expect(table.world.day).toBe(2);
    table.do({ do: 'leave' });
    expect(table.world.day).toBe(2);
  });

  it('lets whoever cannot fall asleep get up again', () => {
    const table = new Table(['mia', 'ben']);
    expect(table.why({ do: 'wake' })).toBe('awake');
    table.sleep('mia');
    table.do({ do: 'wake' });
    table.do({ do: 'gather', source: 'driftwood', spot: 0 });
    table.sleep('ben');
    expect(table.world.day).toBe(1);
    table.sleep('mia');
    expect(table.world.day).toBe(2);
  });

  it('comes at once for whoever sits and waits, when the last of the others goes to bed or leaves', () => {
    for (const last of ['sleep', 'leave'] as const) {
      const table = new Table(['mia', 'ben']);
      table.do({ do: 'rest', until: 'night' });
      expect(table.who().resting).toBe('night');
      table.do({ do: last }, 'ben');
      expect(table.world).toMatchObject({ day: 1, time: content.calendar.hours.night * 60 });
      expect(table.who().resting).toBeNull();
    }
  });

  it('is not slept twice', () => {
    const table = new Table(['mia', 'ben']);
    table.sleep('mia');
    expect(table.why({ do: 'sleep' })).toBe('asleep');
  });

  it('passes on every island, wherever people sleep', () => {
    const table = new Table(['mia', 'ben']);
    table.sail('norway');
    table.do({ do: 'gather', source: 'driftwood', spot: 0 }, 'ben');
    table.sleep('mia', 'ben');
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 }, 'ben')).toBeNull();
  });
});

describe('whoever comes', () => {
  it('for the first time finds a crate, a boat and what lies in the store', () => {
    const table = new Table([]);
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 })).toBe('unknown');
    table.do({ do: 'come' });
    expect(table.who()).toMatchObject({ at: 'bay', house: content.start.house, crates: content.start.crates });
    expect(table.bay.store).toEqual(content.start.store);
  });

  it('again finds everything as it was', () => {
    const table = new Table();
    table.sail('norway');
    table.do({ do: 'leave' });
    table.do({ do: 'come' });
    expect(table.who()).toMatchObject({ at: 'norway', present: true });
  });
});

describe('residents', () => {
  it('water the fields in the morning', () => {
    // So far nobody who is looking for a home does it. A content pack may bring somebody who does.
    const clear = weather('sun');
    const { mimi } = clear.cast;
    if (!mimi?.moves) throw new Error('Mimi is not looking for a home.');
    const eager = { ...mimi, moves: { ...mimi.moves, gift: { waters: true as const } } };
    const table = settled('mimi', 'booth', { ...clear, cast: { ...clear.cast, mimi: eager } });
    table.do({ do: 'dig', plot: 1 });
    table.do({ do: 'sow', plot: 1, crop: 'flax' });
    for (let day = 0; day < 3; day += 1) table.sleep();
    expect(table.why({ do: 'harvest', plot: 1, row: 0 })).toBeNull();
  });

  it('walk along the beach before anybody is up', () => {
    const table = settled('theo', 'long');
    const before = table.bay.store.driftwood ?? 0;
    const news = table.sleep();
    expect(news).toContainEqual({ what: 'gift', who: 'theo', island: 'bay', goods: { driftwood: 6 } });
    expect(table.bay.store.driftwood).toBe(before + 6);
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 })).toBe('picked');
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 6 })).toBeNull();
  });

  it('lend a hand in a workshop', () => {
    const table = settled('mimi', 'booth');
    table.do({ do: 'install', plot: 1, craft: 'loom' });
    const most = (content.crafts.loom?.perDay ?? 0) + 2;
    expect(table.why({ do: 'make', plot: 1, times: most + 1 })).toBe('enough');
    expect(table.why({ do: 'make', plot: 1, times: most })).toBeNull();
  });
});
