import { describe, expect, it } from 'vitest';
import {
  type Catalogue,
  dryRows,
  isThere,
  newWorld,
  phaseOf,
  ROWS,
  renew,
  SEASONS,
  type Source,
  skiesOf,
  skyOver,
  type Weather,
  whereabouts,
} from '../src/index.ts';
import { content, Table, weather } from './world.ts';

const world = (seed = 7, day = 1) => ({ ...newWorld(content, seed), day });
const lasting = (season: number): Catalogue => ({ ...content, calendar: { ...content.calendar, season } });
const source = (id: string, at = 'bay'): Source => {
  const found = content.islands[at]?.sources.find((one) => one.id === id);
  if (!found) throw new Error(`There is no source ${id}.`);
  return found;
};

describe('the seasons', () => {
  it('follow the days of the game, one after the other', () => {
    const { season } = content.calendar;
    expect(skyOver(content, world(), 'bay')).toMatchObject({ season: 'spring', date: 1, year: 1 });
    expect(skyOver(content, world(7, season), 'bay')).toMatchObject({ season: 'spring', date: season });
    expect(skyOver(content, world(7, season + 1), 'bay')).toMatchObject({ season: 'summer', date: 1 });
    expect(skyOver(content, world(7, 3 * season + 1), 'bay')).toMatchObject({ season: 'winter', year: 1 });
    expect(skyOver(content, world(7, 4 * season + 1), 'bay')).toMatchObject({ season: 'spring', date: 1, year: 2 });
  });

  it('are as long as the content says', () => {
    for (const days of [3, 7, 28]) {
      const seen = Array.from({ length: days * 4 }, (_, n) => skyOver(lasting(days), world(7, n + 1), 'bay').season);
      expect(seen).toEqual(SEASONS.flatMap((season) => Array<string>(days).fill(season)));
    }
  });

  it('do not come to an island with a climate of its own', () => {
    for (let day = 1; day <= 60; day += 1) expect(skyOver(content, world(7, day), 'norway').season).toBe('winter');
  });

  it('know what tomorrow will be like', () => {
    for (let day = 1; day <= 60; day += 1)
      expect(skyOver(content, world(3, day), 'bay', 1)).toEqual(skyOver(content, world(3, day + 1), 'bay'));
  });
});

describe('the weather', () => {
  const dealt = (from: Catalogue, seed: number, part: number, island = 'bay') => {
    const days = from.calendar.season;
    return Array.from({ length: days }, (_, n) => skyOver(from, world(seed, part * days + n + 1), island).weather);
  };

  it('gives every season its full share of every kind, in another order each time', () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1)
      for (const [part, season] of [...SEASONS, ...SEASONS].entries()) {
        const days = dealt(content, seed, part);
        for (const [kind, count] of Object.entries(content.calendar.weather[season]))
          expect(
            days.filter((day) => day === kind),
            `${season}, ${kind}`,
          ).toHaveLength(count);
        orders.add(days.join());
      }
    expect(orders.size).toBe(160);
  });

  it('keeps the shares about right in seasons of any length', () => {
    for (const days of [7, 28]) {
      const rain = dealt(lasting(days), 5, 0).filter((day) => day === 'rain').length;
      expect(Math.abs(rain - (3 / 14) * days)).toBeLessThanOrEqual(1);
    }
  });

  it('never brings an island what it is spared, and deals out the rest', () => {
    const { spared = [] } = content.islands.nightisle ?? {};
    expect(spared).toEqual(['cloud', 'rain', 'fog']);
    for (const [part, season] of SEASONS.entries()) {
      const comes = Object.keys(skiesOf(content, 'nightisle', season)).sort();
      expect(comes).toEqual(season === 'winter' ? ['snow', 'sun', 'wind'] : ['sun', 'wind']);
      for (let seed = 1; seed <= 10; seed += 1)
        expect([...new Set(dealt(content, seed, part, 'nightisle'))].sort(), `${season}, ${seed}`).toEqual(comes);
      expect(skiesOf(content, 'bay', season)).toEqual(content.calendar.weather[season]);
    }
  });

  it('is sunny on the first day, everywhere and for everybody', () => {
    for (let seed = 1; seed <= 40; seed += 1)
      for (const island of Object.keys(content.islands)) expect(dealt(content, seed, 0, island)[0]).toBe('sun');
  });

  it('is not the same on two islands', () => {
    expect(dealt(content, 7, 3, 'bay')).not.toEqual(dealt(content, 7, 3, 'norway'));
  });

  it('waters the fields when it rains, and only then', () => {
    const field = (kind: 'rain' | 'sun') => {
      const table = new Table(['mia'], weather(kind));
      table.do({ do: 'dig', plot: 0 });
      table.do({ do: 'sow', plot: 0, crop: 'flax' });
      table.sleep();
      const { use } = table.bay.plots[0] ?? {};
      return use?.kind === 'field' ? dryRows(content, use).length : null;
    };
    expect(field('rain')).toBe(0);
    expect(field('sun')).toBe(ROWS);
  });

  it.each<[Weather, string]>([
    ['wind', 'driftwood'],
    ['rain', 'reeds'],
    ['fog', 'bottles'],
  ])('brings twice as much of something: %s and %s', (kind, id) => {
    const [plain, rich] = (['sun', kind] as const).map((one) => {
      const table = new Table(['mia'], weather(one as 'sun'));
      const [news] = table.do({ do: 'gather', source: id, spot: 0 });
      return news?.what === 'got' ? Object.values(news.goods)[0] : 0;
    });
    expect(rich).toBe((plain ?? 0) * 2);
  });

  it('sends everybody under their roof when it rains, all but those who have waited for it', () => {
    const table = new Table(['mia'], weather('rain'));
    for (let day = 0; day < 20; day += 1) {
      for (const { id, house, habits } of Object.values(content.homes)) {
        const { island = 'bay', place, habit } = whereabouts(table.content, table.world, id) ?? {};
        const rain = habits.find(({ weathers }) => weathers?.includes('rain'))?.id;
        // On an island that is spared the rain nobody has to go in.
        if (content.islands[island]?.spared?.includes('rain')) expect(place).toBeDefined();
        else if (house && place !== 'away') expect([place, habit]).toEqual(rain ? ['outside', rain] : ['inside', null]);
      }
      table.sleep();
    }
  });
});

describe('what grows only for a while', () => {
  it('is there in its season and waits for the next one', () => {
    const { season } = content.calendar;
    const rhubarb = source('rhubarb');
    const spring = [1, season, 4 * season + 1];
    const others = [season + 1, 2 * season + 1, 4 * season];
    for (const day of spring) expect(isThere(content, world(7, day), 'bay', rhubarb, 0)).toBe(true);
    for (const day of others) expect(isThere(content, world(7, day), 'bay', rhubarb, 0)).toBe(false);
    expect(new Table().why({ do: 'gather', source: 'berries', spot: 0 })).toBe('season');
  });

  it('leaves no season without something of its own', () => {
    for (const season of SEASONS)
      expect(
        content.islands.bay?.sources.some(({ seasons }) => seasons?.includes(season)),
        season,
      ).toBe(true);
  });
});

describe('the clock', () => {
  it('moves with what somebody does and not with what they read or plan', () => {
    const table = new Table();
    const { time } = table.world;
    table.do({ do: 'draw', house: table.who().house });
    expect(table.world.time).toBe(time);
    table.do({ do: 'gather', source: 'driftwood', spot: 0 });
    expect(table.world.time).toBe(time + (content.calendar.takes.gather ?? 0));
  });

  it('is shared: two people get twice as much done in the same time', () => {
    const [alone, both] = [new Table(), new Table(['mia', 'ben'])];
    for (let spot = 0; spot < 4; spot += 1) {
      alone.do({ do: 'gather', source: 'driftwood', spot });
      both.do({ do: 'gather', source: 'driftwood', spot }, spot % 2 ? 'mia' : 'ben');
    }
    const start = new Table().world.time;
    expect(both.world.time - start).toBeCloseTo((alone.world.time - start) / 2, -1);
  });

  it('stops at night and forbids nothing', () => {
    const table = new Table().give({ driftwood: 400, stone: 400 });
    table.do({ do: 'rest', until: 'night' });
    for (let n = 0; n < 40; n += 1) {
      table.do({ do: 'dig', plot: 0 });
      table.do({ do: 'clear', plot: 0 });
    }
    expect(table.world.time).toBe(content.calendar.hours.late * 60);
    expect(phaseOf(content, table.world)).toBe('night');
    table.sleep();
    expect(table.world.time).toBe(content.calendar.hours.morning * 60);
    expect(phaseOf(content, table.world)).toBe('day');
  });

  it('can be waited for, but not backwards', () => {
    const table = new Table();
    expect(table.do({ do: 'rest', until: 'evening' })).toEqual([{ what: 'time', phase: 'evening' }]);
    expect(table.why({ do: 'rest', until: 'evening' })).toBe('over');
    table.do({ do: 'rest', until: 'night' });
    expect(phaseOf(content, table.world)).toBe('night');
  });

  it('waits until everybody sits down', () => {
    const table = new Table(['mia', 'ben']);
    expect(table.do({ do: 'rest', until: 'night' }, 'mia')).toEqual([]);
    expect(phaseOf(content, table.world)).toBe('day');
    table.do({ do: 'rest', until: 'evening' }, 'ben');
    expect(phaseOf(content, table.world)).toBe('evening');
    // Whoever gets up again does not hold the others to it.
    table.do({ do: 'rest', until: 'night' }, 'mia');
    table.do({ do: 'gather', source: 'driftwood', spot: 0 }, 'mia');
    expect(table.do({ do: 'rest', until: 'night' }, 'ben')).toEqual([]);
  });

  it('lets go of whoever does not want to wait any longer', () => {
    const table = new Table(['mia', 'ben']);
    table.do({ do: 'rest', until: 'evening' }, 'mia');
    expect(table.who('mia').resting).toBe('evening');
    table.do({ do: 'wake' }, 'mia');
    expect(table.who('mia').resting).toBeNull();
    expect(table.why({ do: 'wake' }, 'mia')).toBe('awake');
    // Nobody but ben is sitting now.
    expect(table.do({ do: 'rest', until: 'evening' }, 'ben')).toEqual([]);
  });
});

describe('a world that was saved a while ago', () => {
  it('gets what it lacks and keeps what it has', () => {
    const table = new Table();
    table.do({ do: 'gather', source: 'driftwood', spot: 0 });
    const { time: _, ...old } = structuredClone(table.world);
    const { mia } = old.players;
    if (mia) Reflect.deleteProperty(mia, 'resting');
    Reflect.deleteProperty(old.islands, 'norway');
    const world = renew(content, old as typeof table.world);
    expect(world.time).toBe(content.calendar.hours.morning * 60);
    expect(world.players.mia).toEqual(table.who());
    expect(world.islands.bay).toEqual(table.bay);
    expect(world.islands.norway).toEqual(newWorld(content, 7).islands.norway);
  });
});
