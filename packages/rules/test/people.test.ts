import { describe, expect, it } from 'vitest';
import { answersFor } from '../scripts/bots.ts';
import { after, homeTalk, SHELF, skyOver, type Talk, whereabouts } from '../src/index.ts';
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
/** Morning, evening and night of many days in many worlds. */
const [DAY, EVENING, NIGHT] = [6, 18, 21].map((hour) => hour * 60);
function* days(table: Table, worlds = 30, length = 20) {
  for (let seed = 0; seed < worlds; seed += 1)
    for (let day = 1; day <= length; day += 1) yield Object.assign(table.world, { seed, day, time: DAY });
}

describe('the people of the bay', () => {
  it('are at home about half of the day, and never gone on the first day or for two days running', () => {
    const table = new Table();
    const count: Record<string, number> = { inside: 0, outside: 0, away: 0 };
    for (const { id } of HOUSED) {
      let before = '';
      for (const { day } of days(table)) {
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

  it('can be met indoors and out of doors on every day on which they are there and it stays dry', () => {
    const table = new Table();
    for (const world of days(table, 10, 28)) {
      if (skyOver(content, world, 'bay').weather === 'rain') continue;
      for (const { id } of HOUSED) {
        const seen = [DAY, EVENING].map((time) => whereabouts(content, { ...world, time: time ?? 0 }, id)?.place);
        if (seen[0] === 'inside') expect(seen[1]).toBe('outside');
        expect(seen.filter((place) => place === 'away')).toHaveLength(seen.includes('away') ? 2 : 0);
      }
    }
  });

  it('do something out of doors that suits the time of day, the season and the weather', () => {
    const table = new Table();
    const seen = new Set<string>();
    for (const world of days(table, 6, 56))
      for (const [phase, time] of [
        ['day', DAY],
        ['evening', EVENING],
        ['night', NIGHT],
      ] as const)
        for (const { id } of RESIDENTS) {
          const where = whereabouts(content, { ...world, time: time ?? 0 }, id);
          if (!where?.habit) continue;
          expect(where).toMatchObject({ place: 'outside', asleep: false });
          const habit = content.homes[id]?.habits.find((one) => one.id === where.habit);
          const { season, weather } = skyOver(content, world, 'bay');
          expect(habit?.when).toContain(phase);
          expect(habit?.seasons ?? [season]).toContain(season);
          expect(habit?.weathers ?? [weather]).toContain(weather);
          seen.add(`${id}.${where.habit}`);
        }
    const all = RESIDENTS.flatMap(({ id }) => content.homes[id]?.habits.map((habit) => `${id}.${habit.id}`) ?? []);
    expect([...seen].sort()).toEqual(all.sort());
  });

  it('sleep at night, all but those who like it better than the day', () => {
    const table = new Table();
    for (const world of days(table, 4, 28))
      for (const { id } of HOUSED) {
        world.time = NIGHT ?? 0;
        const { place, asleep } = whereabouts(content, world, id) ?? {};
        if (content.homes[id]?.nocturnal) expect(asleep).toBe(false);
        else expect([place, asleep]).toEqual(['inside', true]);
      }
  });

  it('are where they are for everybody, until the evening comes', () => {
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
      expect(whereabouts(content, table.world, 'flora')).toMatchObject({ plot: null, place: 'outside', asleep: false });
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

  it('finds nobody to talk to at night, but the door is open and a present is welcome', () => {
    const table = new Table().give({ rhubarb: 1 });
    table.world.time = NIGHT ?? 0;
    expect(next(table, 'bolle')).toBeUndefined();
    expect(table.why({ do: 'greet', who: 'bolle', answers: [] })).toBe('sleeps');
    table.do({ do: 'give', who: 'bolle', good: 'rhubarb' });
    expect(table.world.shelves.bolle).toHaveLength(1);
    expect(table.who().stars).toBe(1);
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

describe('somebody who is only there by day', () => {
  /** The same table at another time of day. */
  const by = (table: Table, time = 0) => {
    table.world.time = time;
    return whereabouts(content, table.world, 'night');
  };

  it('is gone in the evening and at night, and back in the morning', () => {
    const table = new Table();
    for (let day = 0; day < 3; day += 1, table.sleep()) {
      expect(by(table, DAY)).toMatchObject({ island: 'nightisle', plot: null, place: 'outside', asleep: false });
      for (const time of [EVENING, NIGHT])
        expect(by(table, time)).toMatchObject({ island: 'nightisle', place: 'away' });
    }
  });

  it('talks and takes presents as long as they are there', () => {
    const table = new Table();
    table.equip('nightisle').sail('nightisle');
    table.give({ blanket: 2 }, 'nightisle');
    const gift = { do: 'give', who: 'night', good: 'blanket' } as const;
    for (const time of [EVENING, NIGHT]) {
      by(table, time);
      expect(table.why(greeting(table, 'night'))).toBe('away');
      expect(table.why(gift)).toBe('away');
    }
    by(table, DAY);
    table.do(greeting(table, 'night'));
    expect(table.who().greeted).toContain('night');
    expect(table.do(gift)).toContainEqual(expect.objectContaining({ what: 'stars', who: 'mia' }));
  });
});

describe('somebody who comes to stay', () => {
  const { stays } = content.cast.aunt ?? {};
  const about = content.islands.norway;
  if (!stays || !about) throw new Error('The aunt stays away.');
  const last = about.lists.findIndex(({ id }) => id === stays.list);
  /** The visit is over, and nearly everything has been brought that she waits for. */
  const nearly = () => {
    const table = new Table(['mia', 'ben']);
    for (const who of ['mia', 'ben']) table.sail('norway', who);
    table.norway.traces.push(content.quests.aunt?.leaves ?? '');
    const [first, ...rest] = about.lists[last]?.orders ?? [];
    if (!first) throw new Error('Nothing is missing.');
    Object.assign(table.norway, {
      list: last,
      given: Object.fromEntries(rest.map(({ id, count }) => [id, { ben: count }])),
    });
    table.give({ [first.good]: first.count }, 'norway');
    return { table, finish: () => table.do({ do: 'deliver', order: first.id, count: first.count }) };
  };

  it('moves in over night as soon as the last thing has been brought, and once', () => {
    const { table, finish } = nearly();
    expect(table.sleep('mia', 'ben').some(({ what }) => what === 'stays')).toBe(false);
    expect(whereabouts(content, table.world, 'aunt')).toBeNull();
    expect(table.why({ do: 'greet', who: 'aunt', answers: [] })).toBe('unknown');
    expect(table.why({ do: 'give', who: 'aunt', good: 'blanket' })).toBe('unknown');
    finish();
    expect(whereabouts(content, table.world, 'aunt')).toBeNull();
    expect(table.sleep('mia', 'ben')).toContainEqual({ what: 'stays', who: 'aunt', island: 'norway' });
    expect(whereabouts(content, table.world, 'aunt')).toEqual(
      expect.objectContaining({ island: 'norway', plot: null, place: 'outside', asleep: false }),
    );
    // The first list comes round again, and she is still there.
    table.norway.list += about.lists.length;
    expect(table.sleep('mia', 'ben').some(({ what }) => what === 'stays')).toBe(false);
    expect(table.norway.traces.filter((trace) => trace === 'aunt')).toHaveLength(1);
  });

  it('waits until somebody has shown her around there, however much has been brought', () => {
    const { table, finish } = nearly();
    table.norway.traces = [];
    finish();
    table.sleep('mia', 'ben');
    table.sleep('mia', 'ben');
    expect(whereabouts(content, table.world, 'aunt')).toBeNull();
    table.norway.traces.push(content.quests.aunt?.leaves ?? '');
    expect(table.sleep('mia', 'ben')).toContainEqual({ what: 'stays', who: 'aunt', island: 'norway' });
  });

  it('can be visited, is given presents and is talked about from then on', () => {
    const { table, finish } = nearly();
    const says = (who: string) => {
      const all = new Set<string>();
      const { neighbours = {}, post = {} } = content.homes[who]?.talks.outside ?? {};
      const talk = who === 'norway' ? neighbours : post;
      for (let at: string | undefined = 'begin'; at && !all.has(at); ) {
        all.add(at);
        const node: Talk[string] | undefined = talk[at];
        at = node?.ask?.[0] ?? (node && after(node, table.norway.traces));
      }
      return [...all];
    };
    expect(says('norway')).toContain('soon');
    expect(says('herring')).toContain('home');
    finish();
    table.sleep('mia', 'ben');
    expect(says('norway')).toContain('has');
    expect(says('herring')).toContain('abroad');
    table.do(greeting(table, 'aunt'));
    expect(table.why(greeting(table, 'aunt'))).toBe('enough');
    table.give({ redgrits: 1 }, 'norway');
    expect(table.do({ do: 'give', who: 'aunt', good: 'redgrits' })).toContainEqual({
      what: 'stars',
      who: 'mia',
      count: 1,
    });
    expect(table.world.shelves.aunt).toEqual([expect.objectContaining({ good: 'redgrits', by: 'mia' })]);
    // Whoever is somewhere else cannot do either.
    table.sail('bay', 'ben');
    expect(table.why({ do: 'greet', who: 'aunt', answers: [] }, 'ben')).toBe('elsewhere');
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
