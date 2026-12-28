import { describe, expect, it } from 'vitest';
import { answersFor } from '../scripts/bots.ts';
import { homeTalk, SHELF, whereabouts } from '../src/index.ts';
import { content, Table } from './world.ts';

const RESIDENTS = Object.values(content.cast).filter(({ lives }) => lives === 'bay');
const HOUSED = RESIDENTS.filter(({ id }) => content.homes[id]?.house);

/** What somebody has to say right now, and answers that lead through it. */
const next = (table: Table, who: string) => homeTalk(table.content, table.world, table.who(), who);
const greeting = (table: Table, who: string) =>
  ({ do: 'greet', who, answers: answersFor(next(table, who)?.talk ?? {}) }) as const;
/** Sleeps until somebody is where the test needs them. */
const until = (table: Table, who: string, place: string) => {
  for (let day = 0; day < 60; day += 1, table.sleep())
    if (whereabouts(table.content, table.world, who)?.place === place) return;
  throw new Error(`${who} is never ${place}.`);
};

describe('the people of the bay', () => {
  it('are at home about half of the time, and never gone on the first day or for two days running', () => {
    const table = new Table();
    const count: Record<string, number> = { inside: 0, outside: 0, away: 0 };
    for (let seed = 0; seed < 30; seed += 1)
      for (const { id } of HOUSED) {
        let before = '';
        for (let day = 1; day <= 20; day += 1) {
          Object.assign(table.world, { seed, day });
          const place = whereabouts(content, table.world, id)?.place ?? '';
          count[place] = (count[place] ?? 0) + 1;
          if (day === 1 || before === 'away') expect(place).not.toBe('away');
          before = place;
        }
      }
    const all = 30 * 20 * HOUSED.length;
    expect((count.inside ?? 0) / all).toBeGreaterThan(0.4);
    expect((count.outside ?? 0) / all).toBeGreaterThan(0.3);
    expect((count.away ?? 0) / all).toBeGreaterThan(0.08);
    expect((count.away ?? 0) / all).toBeLessThan(0.2);
  });

  it('are where they are for everybody, all day long', () => {
    const table = new Table(['mia', 'ben']);
    const seen = () => RESIDENTS.map(({ id }) => whereabouts(content, table.world, id));
    const before = seen();
    table.do({ do: 'gather', source: 'driftwood', spot: 0 }, 'ben');
    table.sleep('ben');
    expect(seen()).toEqual(before);
  });

  it('stay out of doors if they have no house', () => {
    const table = new Table();
    for (let day = 0; day < 30; day += 1, table.sleep())
      expect(whereabouts(content, table.world, 'flora')).toEqual({ island: 'bay', plot: null, place: 'outside' });
  });

  it('move into the house that somebody built for them', () => {
    const table = new Table().give({ plank: 90, tile: 40, glass: 60, blanket: 5, reed: 90, stone: 90, paint: 5 });
    expect(whereabouts(content, table.world, 'mimi')).toBeNull();
    expect(table.why({ do: 'greet', who: 'mimi', answers: [] })).toBe('unknown');
    table.do({ do: 'settle', plot: 2, house: content.houses.booth?.house ?? '' });
    table.do({ do: 'invite', plot: 2, who: 'mimi' });
    expect(whereabouts(content, table.world, 'mimi')).toMatchObject({ island: 'bay', plot: 2 });
  });
});

describe('a visit', () => {
  it('has other things to talk about than a walk outside', () => {
    const table = new Table();
    const home = content.homes.pixel;
    if (!home) throw new Error('Pixel lives nowhere.');
    until(table, 'pixel', 'inside');
    const indoors = next(table, 'pixel')?.id ?? '';
    expect(Object.keys(home.talks.inside)).toContain(indoors);
    table.do(greeting(table, 'pixel'));
    until(table, 'pixel', 'outside');
    expect(Object.keys(home.talks.outside)).toContain(next(table, 'pixel')?.id);
    expect(table.who().heard).toEqual([`pixel.${indoors}`]);
  });

  it('brings one talk a day, and nobody hears the same twice before everything was told', () => {
    const table = new Table();
    const all = Object.keys(content.homes.bolle?.talks.inside ?? {});
    const told: (string | undefined)[] = [];
    while (told.length < all.length + 1) {
      until(table, 'bolle', 'inside');
      told.push(next(table, 'bolle')?.id);
      table.do(greeting(table, 'bolle'));
      expect(table.why(greeting(table, 'bolle'))).toBe('enough');
      table.sleep();
    }
    expect(told).toEqual([...all, all[0]]);
  });

  it('finds the door shut if nobody is at home', () => {
    const table = new Table();
    until(table, 'hugo', 'away');
    expect(table.why({ do: 'greet', who: 'hugo', answers: [] })).toBe('away');
    expect(table.why({ do: 'give', who: 'hugo', good: 'driftwood' })).toBe('away');
  });

  it('takes a boat to those who live elsewhere', () => {
    const table = new Table();
    expect(table.why({ do: 'greet', who: 'norway', answers: [] })).toBe('elsewhere');
    table.sail('norway');
    expect(table.why(greeting(table, 'norway'))).toBeNull();
    expect(table.why({ do: 'greet', who: 'bolle', answers: [] })).toBe('elsewhere');
  });

  it('knows what has happened on the other islands', () => {
    const { flora } = content.homes;
    if (!flora) throw new Error('Flora lives nowhere.');
    const gossip = {
      begin: { who: 'flora', noted: { guestbook: 'ask' } },
      ask: { who: 'flora', ask: ['end'] },
      end: { who: 'flora' },
    };
    const talks = { inside: {}, outside: { gossip } };
    const table = new Table(['mia'], { ...content, homes: { ...content.homes, flora: { ...flora, talks } } });
    expect(table.why({ do: 'greet', who: 'flora', answers: [0] })).toBe('unknown');
    table.norway.traces.push('guestbook');
    expect(table.why({ do: 'greet', who: 'flora', answers: [0] })).toBeNull();
  });
});

describe('a present', () => {
  it('stands on the shelf from then on, and the oldest makes room', () => {
    const table = new Table(['mia', 'ben']).give({ driftwood: 20, boot: 1 });
    const { flora } = content.homes;
    expect(flora?.loves).not.toContain('boot');
    table.do({ do: 'give', who: 'flora', good: 'boot' }, 'ben');
    expect(table.world.shelves.flora).toEqual([{ good: 'boot', by: 'ben', day: 1 }]);
    for (let day = 0; day < SHELF; day += 1) {
      table.do({ do: 'give', who: 'flora', good: 'driftwood' });
      table.sleep('mia', 'ben');
    }
    expect(table.world.shelves.flora).toHaveLength(SHELF);
    expect(table.world.shelves.flora?.some(({ good }) => good === 'boot')).toBe(false);
    expect(table.who().stars).toBe(0);
  });

  it('is given once a day, comes out of the store or the boat and has to be there', () => {
    const table = new Table();
    expect(table.why({ do: 'give', who: 'flora', good: 'coconut' })).toBe('missing');
    expect(table.why({ do: 'give', who: 'flora', good: 'gold' })).toBe('unknown');
    const before = table.bay.store.driftwood ?? 0;
    table.do({ do: 'give', who: 'flora', good: 'driftwood' });
    expect(table.bay.store.driftwood).toBe(before - 1);
    expect(table.why({ do: 'give', who: 'flora', good: 'driftwood' })).toBe('enough');
    table.sleep();
    expect(table.why({ do: 'give', who: 'flora', good: 'driftwood' })).toBeNull();
  });

  it('earns a star if it is something they love, the first time', () => {
    const table = new Table().give({ bottle: 2 });
    expect(content.homes.flora?.loves).toContain('bottle');
    expect(table.do({ do: 'give', who: 'flora', good: 'bottle' })).toContainEqual({
      what: 'stars',
      who: 'mia',
      count: 1,
    });
    table.sleep();
    table.do({ do: 'give', who: 'flora', good: 'bottle' });
    expect(table.who().stars).toBe(1);
  });
});
