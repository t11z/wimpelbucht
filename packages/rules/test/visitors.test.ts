import { describe, expect, it } from 'vitest';
import { guestsAtFire, visitorsOf, whereabouts } from '../src/index.ts';
import { content, Table, weather } from './world.ts';

const { home } = content.start;
const [DAY, EVENING, NIGHT] = [10, 19, 22].map((hour) => hour * 60) as [number, number, number];
const where = (table: Table, who: string) => whereabouts(table.content, table.world, who);
/** Somebody has fetched whoever lives on another island and is back with them. */
const fetched = (who = 'zipp', names: readonly string[] = ['mia'], from = weather('sun')): Table => {
  const table = new Table(names, from);
  table.sail(content.cast[who]?.lives ?? '');
  table.sail(home, 'mia', who);
  table.world.time = DAY;
  return table;
};

describe('whoever has come along to the home island', () => {
  it('looks around there, and is not in anybody’s house', () => {
    const table = fetched();
    expect(where(table, 'zipp')).toEqual({ island: home, plot: null, place: 'along', habit: null, asleep: false });
    expect(visitorsOf(table.content, table.world)).toEqual(['zipp']);
    // Whoever lives there and came home in the same way has other things to do.
    table.sail('norway', 'mia', 'bolle');
    table.sail(home, 'mia', 'bolle');
    expect(visitorsOf(table.content, table.world)).toEqual([]);
    expect(where(table, 'zipp')?.island).toBe('treehouse');
  });

  it('comes to the fire in the evening, unless it rains', () => {
    const table = fetched();
    table.world.time = EVENING;
    expect(where(table, 'zipp')).toMatchObject({ place: 'along', habit: content.kitchen.fire });
    expect(guestsAtFire(table.content, table.world)).toContain('zipp');
    table.world.time = NIGHT;
    expect(where(table, 'zipp')?.habit).toBeNull();
    const wet = fetched('zipp', ['mia'], weather('rain'));
    wet.world.time = EVENING;
    expect(where(wet, 'zipp')?.habit).toBeNull();
  });

  it('has gone home before anybody is up, and the morning says so', () => {
    const table = fetched('suri', ['mia', 'ben']);
    expect(table.sleep('mia')).toEqual([]);
    const news = table.sleep('ben');
    expect(news).toContainEqual({ what: 'gone', who: 'suri', island: home });
    expect(news.findIndex(({ what }) => what === 'gone')).toBeGreaterThan(
      news.findIndex(({ what }) => what === 'night'),
    );
    expect(table.who().crew).toBeNull();
    expect(where(table, 'suri')?.island).toBe('treehouse');
    // Nobody misses those who live there.
    table.sail('norway', 'mia', 'pixel');
    table.sail(home, 'mia', 'pixel');
    expect(table.sleep('mia', 'ben').some(({ what }) => what === 'gone')).toBe(false);
  });

  it('is at home at once if the boat leaves without them', () => {
    const table = fetched();
    table.do({ do: 'sail', crew: 'bolle' });
    expect(where(table, 'zipp')?.island).toBe('treehouse');
    expect(visitorsOf(table.content, table.world)).toEqual([]);
  });

  it('goes along with anybody who asks, and sits in one boat only', () => {
    const table = fetched('zipp', ['mia', 'ben']);
    table.sail('norway', 'ben', 'zipp');
    expect(table.who('mia').crew).toBeNull();
    expect(where(table, 'zipp')).toMatchObject({ island: 'norway', place: 'along' });
    // Without that somebody could wait at home and be at sea at the same time.
    table.sail(home, 'ben', 'zipp');
    table.sail('norway', 'mia', 'bolle');
    table.sail(home, 'mia', 'bolle');
    table.do({ do: 'sail', crew: 'bolle' }, 'ben');
    expect(where(table, 'bolle')?.place).toBe('away');
  });
});

describe('whoever has come along to another island', () => {
  it('waits there as long as somebody sleeps on board', () => {
    const table = new Table();
    table.sail('treehouse', 'mia', 'pixel');
    expect(table.sleep().some(({ what }) => what === 'gone')).toBe(false);
    expect(table.who().crew).toBe('pixel');
    expect(where(table, 'pixel')).toMatchObject({ island: 'treehouse', place: 'along', habit: null });
  });

  it('goes home as soon as somebody from there takes their seat', () => {
    const table = new Table();
    table.sail('treehouse', 'mia', 'pixel');
    table.do({ do: 'sail', crew: 'suri' });
    expect(where(table, 'pixel')?.island).toBe(home);
    expect(where(table, 'suri')).toMatchObject({ island: 'treehouse', place: 'away' });
  });
});
