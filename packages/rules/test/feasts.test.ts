import { describe, expect, it } from 'vitest';
import {
  type Catalogue,
  check,
  coloursOf,
  FEAST,
  feastNow,
  feastOn,
  flowerOf,
  flowersOf,
  guestsAtFire,
  nightsToFeast,
  phaseOf,
  renew,
  SEASONS,
  type Season,
  skyOver,
  stillNeeded,
  type World,
  whereabouts,
} from '../src/index.ts';
import { content, Table, weather } from './world.ts';

const DAYS = content.calendar.season;
const flowers = (plant: string) => flowersOf(content).filter((flower) => flower.plant === plant);
/** Goods that would do for an order, the first colours of a flower first. */
const fitting = (takes: readonly string[]): string[] =>
  takes.flatMap((one) => {
    const all = flowers(one).map(({ good }) => good);
    return all.length ? all : [one === 'dish' ? 'mash' : one];
  });

/** Somebody with full stores, on the first day of a season. */
function start(season: Season, who = ['mia'], from?: Catalogue): Table {
  const table = new Table(who, from).give(Object.fromEntries(Object.keys(content.goods).map((good) => [good, 99])));
  table.world.day = SEASONS.indexOf(season) * DAYS + 1;
  return table;
}
const now = (table: Table) => {
  const found = feastNow(table.content, table.world);
  if (!found) throw new Error('There is no feast.');
  return found;
};
/** Brings whatever is missing, each flower in another colour. */
function bringAll(table: Table, by = 'mia'): void {
  for (const order of now(table).about.orders) {
    const goods = fitting(order.takes);
    for (let n = 0; stillNeeded(now(table).feast, order) > 0; n += 1)
      table.do({ do: 'prepare', order: order.id, good: goods[n % goods.length] ?? '-', count: 1 }, by);
  }
}
const names = ({ world }: Table) => Object.keys(world.players);
const evening = (table: Table) => names(table).map((name) => table.do({ do: 'rest', until: 'evening' }, name));
const nextDay = (table: Table) => table.sleep(...names(table));

describe('a feast', () => {
  it('is there in every season, and somebody of the bay calls for it', () => {
    for (const season of SEASONS) {
      const { about, stage } = now(start(season));
      expect(about.season).toBe(season);
      expect(stage).toBe('gathering');
      expect(content.cast[about.host]?.lives).toBe(content.start.home);
    }
  });

  it('takes any colour of a flower, and whatever was cooked or baked', () => {
    const table = start('spring');
    const [red, blue] = ['tulip-red', 'tulip-blue'];
    table.do({ do: 'prepare', order: 'ribbons', good: red, count: 2 });
    table.do({ do: 'prepare', order: 'ribbons', good: blue, count: 3 });
    expect(coloursOf(content, now(table).feast)).toEqual(['red', 'red', 'blue', 'blue', 'blue']);
    expect(table.bay.store[red]).toBe(97);
    expect(table.why({ do: 'prepare', order: 'ribbons', good: 'dahlia-red', count: 1 })).toBe('unknown');
    expect(table.why({ do: 'prepare', order: 'ribbons', good: 'stone', count: 1 })).toBe('unknown');
    expect(table.why({ do: 'prepare', order: 'glass', good: 'glass', count: 1 })).toBe('unknown');
    expect(table.why({ do: 'prepare', order: 'ribbons', good: red, count: 2 })).toBe('enough');
    for (const good of ['mash', 'doughnut'])
      expect(table.why({ do: 'prepare', order: 'food', good, count: 1 })).toBe(null);
    expect(table.why({ do: 'prepare', order: 'food', good: 'potato', count: 1 })).toBe('unknown');
    delete table.bay.store[red];
    expect(table.why({ do: 'prepare', order: 'ribbons', good: red, count: 1 })).toBe('missing');
  });

  it('begins on the evening of the day on which everything is there, and everybody comes', () => {
    for (const season of SEASONS) {
      const table = start(season, ['mia', 'ben']);
      bringAll(table, 'ben');
      expect(now(table).stage).toBe('ready');
      expect(nightsToFeast(table.content, table.world)).toBe(0);
      expect(feastOn(table.content, table.world)).toBeUndefined();
      expect(table.why({ do: 'celebrate' })).toBe('not-yet');
      evening(table);
      expect(feastOn(table.content, table.world)?.about.season).toBe(season);
      for (const [who, { lives }] of Object.entries(content.cast)) {
        if (lives !== content.start.home) continue;
        const at = whereabouts(table.content, table.world, who);
        expect(at && [at.place, at.habit, at.asleep], who).toEqual(['outside', FEAST, false]);
      }
      // There is enough to eat already.
      expect(guestsAtFire(table.content, table.world)).toEqual([]);
    }
  });

  it('is for whoever has come along in a boat as well', () => {
    const table = start('summer');
    table.sail('treehouse');
    table.sail('bay', 'mia', 'suri');
    bringAll(table);
    evening(table);
    expect(whereabouts(table.content, table.world, 'suri')).toMatchObject({ place: 'along', habit: FEAST });
    expect(whereabouts(table.content, table.world, 'zipp')?.island).toBe('treehouse');
  });

  it('has something for everybody who is there, once', () => {
    const table = start('summer', ['mia', 'ben']);
    bringAll(table);
    evening(table);
    const { about } = now(table);
    const before = table.who('ben').stars;
    const news = table.do({ do: 'celebrate' }, 'ben');
    expect(news).toContainEqual({ what: 'feast', who: 'ben', id: about.id });
    expect(table.who('ben').stars).toBe(before + about.stars);
    expect(table.bay.store.lampion).toBe(100);
    expect(table.why({ do: 'celebrate' }, 'ben')).toBe('enough');
    table.do({ do: 'celebrate' }, 'mia');
    expect(table.bay.store.lampion).toBe(101);
  });

  it('goes on until everybody sleeps, and comes again after a year in new colours', () => {
    const table = start('spring');
    bringAll(table);
    evening(table);
    table.do({ do: 'celebrate' });
    table.do({ do: 'rest', until: 'night' });
    expect(phaseOf(table.content, table.world)).toBe('night');
    expect(whereabouts(table.content, table.world, 'gigi')?.habit).toBe(FEAST);
    const colours = coloursOf(content, now(table).feast);
    nextDay(table);
    expect(now(table).stage).toBe('over');
    expect(coloursOf(content, now(table).feast)).toEqual(colours);
    expect(table.why({ do: 'prepare', order: 'ribbons', good: 'tulip-red', count: 1 })).toBe('over');
    table.world.day = DAYS + 1;
    expect(now(table).about.season).toBe('summer');
    expect(now(table).stage).toBe('gathering');
    table.world.day = 4 * DAYS + 1;
    expect(now(table)).toMatchObject({ stage: 'gathering', about: { season: 'spring' } });
    table.do({ do: 'prepare', order: 'ribbons', good: 'tulip-black', count: 1 });
    expect(coloursOf(content, now(table).feast)).toEqual([flowerOf(content, 'tulip-black')?.colour]);
  });

  it('cannot be missed', () => {
    // It is ready on the last day of spring, nobody goes there, and then it is summer.
    const table = start('spring');
    table.world.day = DAYS;
    bringAll(table);
    evening(table);
    nextDay(table);
    expect(skyOver(table.content, table.world, 'bay').season).toBe('summer');
    expect(now(table)).toMatchObject({ stage: 'ready', about: { season: 'spring' } });
    evening(table);
    table.do({ do: 'celebrate' });
    nextDay(table);
    expect(now(table)).toMatchObject({ stage: 'gathering', about: { season: 'summer' } });
    // What was brought for a feast that never came about is still there after a year.
    table.do({ do: 'prepare', order: 'lights', good: 'sunflower-red', count: 4 });
    table.world.day += 4 * DAYS;
    const [lights] = now(table).about.orders;
    expect(lights && stillNeeded(now(table).feast, lights)).toBe(2);
  });

  it('waits for a dry evening', () => {
    const wet = start('autumn', ['mia'], weather('rain'));
    bringAll(wet);
    evening(wet);
    expect(feastOn(wet.content, wet.world)).toBeUndefined();
    expect(wet.why({ do: 'celebrate' })).toBe('not-yet');
    expect(nightsToFeast(wet.content, wet.world)).toBe(DAYS);
    // Under a real sky the day that is foretold is the day on which it begins.
    for (let day = 1; day <= 4 * DAYS; day += 3) {
      const table = start('spring', ['mia'], content);
      table.world.day = day;
      bringAll(table);
      const nights = nightsToFeast(table.content, table.world);
      for (let n = 0; n < nights; n += 1) {
        evening(table);
        expect(feastOn(table.content, table.world), `day ${day}, ${n} of ${nights}`).toBeUndefined();
        nextDay(table);
      }
      evening(table);
      expect(feastOn(table.content, table.world), `day ${day}, after ${nights}`).toBeDefined();
    }
  });

  it('is only at home', () => {
    const table = start('spring');
    table.sail('norway');
    expect(table.why({ do: 'prepare', order: 'pole', good: 'driftwood', count: 1 })).toBe('elsewhere');
    expect(table.why({ do: 'celebrate' })).toBe('elsewhere');
  });

  it('comes to worlds that are older than it', () => {
    const { feasts, ...old } = new Table().world;
    expect(feasts).toEqual({});
    const world = renew(content, old as World);
    expect(feastNow(content, world)?.stage).toBe('gathering');
  });
});

describe('the check', () => {
  const complaints = (change: (feasts: typeof content.feasts) => unknown): string => {
    const feasts = structuredClone(content.feasts);
    change(feasts);
    return check({ ...content, feasts }).join('\n');
  };
  it('finds feasts that cannot be held', () => {
    expect(complaints(() => null)).toBe('');
    expect(complaints(([one]) => one && Object.assign(one, { host: 'herring' }))).toContain('does not live');
    expect(complaints(([one]) => one && Object.assign(one, { season: 'summer' }))).toContain('"summer" is there twice');
    expect(complaints(([one]) => one && Object.assign(one, { gift: { gold: 1 } }))).toContain('no good "gold"');
    expect(complaints(([one]) => one?.orders[0]?.takes.push('daisy'))).toContain('nobody knows "daisy"');
  });
});
