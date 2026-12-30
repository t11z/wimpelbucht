import { describe, expect, it } from 'vitest';
import { farewell, hostOf, partyOf, unboxed, whereabouts } from '../src/index.ts';
import { content, Table } from './world.ts';

const { sea, calendar } = content;
/** Three at the jetty. Ben sits in the boat of Mia. */
const aboard = (...more: string[]) => {
  const table = new Table(['mia', 'ben', 'ida']);
  for (const who of ['ben', ...more]) table.do({ do: 'board', boat: 'mia' }, who);
  return table;
};
const cast = (table: Table, by = 'mia') => table.do({ do: 'sail', crew: null }, by);

describe('somebody in the boat of somebody else', () => {
  it('goes wherever it goes, and the own boat comes along', () => {
    const table = aboard();
    expect(hostOf(table.world, 'ben')).toBe('mia');
    expect(hostOf(table.world, 'mia')).toBeNull();
    cast(table);
    expect(table.who('ben').voyage).toMatchObject({ crew: null, chat: null });
    expect(table.who('ida').voyage).toBeNull();
    table.do({ do: 'land', at: 'norway' });
    for (const who of ['mia', 'ben'])
      expect(table.who(who), who).toMatchObject({ at: 'norway', voyage: null, guests: [], routes: ['bay', 'norway'] });
    // The own boat is there, so there is a way back without anybody.
    table.give({ stone: 3 }, 'norway').do({ do: 'load', goods: { stone: 3 } }, 'ben');
    table.sail('bay', 'ben');
    expect(table.who('ben')).toMatchObject({ at: 'bay', hold: { stone: 3 } });
    expect(table.who().at).toBe('norway');
  });

  it('is there to be found: awake, ashore and in the same place', () => {
    const table = new Table(['mia', 'ben', 'ida']);
    expect(table.why({ do: 'board', boat: 'nobody' }, 'ben')).toBe('unknown');
    expect(table.why({ do: 'board', boat: 'ben' }, 'ben')).toBe('unknown');
    expect(table.why({ do: 'board', boat: null }, 'ben')).toBe('over');
    table.sail('norway');
    expect(table.why({ do: 'board', boat: 'mia' }, 'ben')).toBe('away');
    cast(table);
    expect(table.why({ do: 'board', boat: 'mia' }, 'ben')).toBe('away');
    expect(table.why({ do: 'board', boat: 'ben' })).toBe('at-sea');
    table.do({ do: 'sleep' }, 'ben');
    expect(table.why({ do: 'board', boat: 'ida' }, 'ben')).toBe('asleep');
  });

  it('sits there until doing something else, and may hold something meanwhile', () => {
    const table = aboard().give({ doughnut: 2 });
    table.do({ do: 'carry', good: 'doughnut' }, 'ben');
    table.do({ do: 'eat' }, 'ben');
    expect(hostOf(table.world, 'ben')).toBe('mia');
    // Whoever the boat belongs to may well fetch something.
    table.do({ do: 'gather', source: 'driftwood', spot: 0 });
    expect(hostOf(table.world, 'ben')).toBe('mia');
    table.do({ do: 'gather', source: 'driftwood', spot: 1 }, 'ben');
    expect(hostOf(table.world, 'ben')).toBeNull();
    table.do({ do: 'board', boat: 'mia' }, 'ben');
    table.do({ do: 'board', boat: null }, 'ben');
    expect(hostOf(table.world, 'ben')).toBeNull();
    table.do({ do: 'board', boat: 'mia' }, 'ben');
    table.do({ do: 'leave' }, 'ben');
    expect(hostOf(table.world, 'ben')).toBeNull();
  });

  it('takes along whoever sits in the own boat, and nobody ever sits in two', () => {
    const table = new Table(['mia', 'ben', 'ida']);
    table.do({ do: 'board', boat: 'ben' }, 'ida');
    table.do({ do: 'board', boat: 'mia' }, 'ben');
    expect(partyOf(table.world, 'ida').map(([who]) => who)).toEqual(['mia', 'ben', 'ida']);
    expect(table.who('ben').guests).toEqual([]);
    // The boat of somebody who sits elsewhere is pulled as well, so it leads to the same place.
    table.do({ do: 'board', boat: null }, 'ida');
    table.do({ do: 'board', boat: 'ben' }, 'ida');
    expect(table.who().guests).toEqual(['ben', 'ida']);
    expect(table.why({ do: 'board', boat: 'ben' })).toBe('unknown');
    // Whoever casts off without the others does so in the own boat.
    cast(table, 'ben');
    expect(table.who().guests).toEqual(['ida']);
    expect(table.who('ida').voyage).toBeNull();
  });
});

describe('a voyage together', () => {
  it('is steered by one of them, and whoever has had enough climbs over into the own boat', () => {
    const table = aboard('ida');
    cast(table);
    expect(table.why({ do: 'land', at: 'norway' }, 'ben')).toBe('steered');
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 }, 'ben')).toBe('at-sea');
    // The captain has gone, and with them the way back. The own boat is still there.
    table.do({ do: 'leave' });
    expect(hostOf(table.world, 'ben')).toBe('mia');
    table.do({ do: 'board', boat: null }, 'ben');
    expect(table.who('ben').voyage?.finds).toHaveLength(sea.perDay);
    table.do({ do: 'land', at: 'bay' }, 'ben');
    expect(table.who('ben').at).toBe('bay');
    // Ida has stayed on board and lands with Mia one day.
    table.do({ do: 'come' });
    table.do({ do: 'land', at: 'norway' });
    expect(['mia', 'ben', 'ida'].map((who) => table.who(who).at)).toEqual(['norway', 'bay', 'norway']);
  });

  it('gives everybody what it finds, up to so many a day for each', () => {
    const table = aboard();
    // Mia has found enough for today already.
    Object.assign(table.who(), { caught: sea.perDay });
    cast(table);
    const [first, second] = table.who().voyage?.finds ?? [];
    expect(table.who().voyage?.finds).toHaveLength(sea.perDay);
    const find = sea.finds.find(({ id }) => id === first);
    if (!find || !second) throw new Error('Nothing drifts by.');
    const news = table.do({ do: 'catch', find: find.id });
    expect(table.why({ do: 'catch', find: find.id }, 'ben')).toBe('unknown');
    expect(table.who('ben')).toMatchObject({ caught: 1, stars: find.stars ?? 0, hold: find.gives ?? {} });
    expect(table.who()).toMatchObject({ caught: sea.perDay, stars: 0, hold: {} });
    if (find.gives) expect(news).toContainEqual({ what: 'got', goods: find.gives, where: 'hold', who: 'ben' });
    // Whoever does not steer has two hands free.
    const own = sea.finds.find(({ id }) => id === second);
    const more = table.do({ do: 'catch', find: second }, 'ben');
    if (own?.gives) expect(more).toContainEqual({ what: 'got', goods: own.gives, where: 'hold' });
    expect(table.who('ben').caught).toBe(2);
  });

  it('tows for everybody what does not fit into their boats', () => {
    const find = sea.finds.find(({ gives }) => gives?.driftwood);
    if (!find?.gives) throw new Error('Nothing drifts by.');
    const table = new Table(['mia', 'ben']).give({ stone: 40 });
    table.do({ do: 'load', goods: { stone: 16 } }, 'ben');
    table.do({ do: 'board', boat: 'mia' }, 'ben');
    cast(table);
    Object.assign(table.who().voyage ?? {}, { finds: [find.id] });
    expect(table.do({ do: 'catch', find: find.id })).toContainEqual({
      what: 'got',
      goods: find.gives,
      where: 'tow',
      who: 'ben',
    });
    const news = table.do({ do: 'land', at: 'norway' });
    expect(news).toContainEqual({ what: 'got', goods: find.gives, where: 'jetty', who: 'ben' });
    expect(table.norway.store).toEqual(find.gives);
    expect(table.who().hold).toEqual(find.gives);
    expect(table.who('ben').hold).toEqual({ stone: 16 });
  });

  it('lets everybody talk to whoever turns up, and be the first around the world', () => {
    const table = aboard();
    cast(table);
    expect(table.who('ben').voyage?.encounter).toBe(table.who().voyage?.encounter);
    expect(table.who('ben').voyage?.encounter).not.toBeNull();
    for (const who of ['mia', 'ben']) table.do({ do: 'achieve', feat: 'west' }, who);
    expect(table.who('ben').feats).toEqual(['west']);
  });

  it('takes two hours, not two for each and not less because they went together', () => {
    const hours = (start: Table, by: string[]) => {
      const { time } = start.world;
      for (const who of by) start.sail('norway', who);
      return start.world.time - time;
    };
    const together = new Table(['mia', 'ben']);
    together.do({ do: 'board', boat: 'mia' }, 'ben');
    const apart = new Table(['mia', 'ben']);
    expect(hours(together, ['mia'])).toBe(calendar.takes.land);
    expect(hours(apart, ['mia', 'ben'])).toBe(calendar.takes.land);
    // Both of them have been about today.
    expect(new Set(together.world.today)).toEqual(new Set(['mia', 'ben']));
  });

  it('brings home whoever came along on the way there', () => {
    const table = new Table(['mia', 'ben']);
    table.sail('norway', 'mia', 'pixel');
    table.sail('norway', 'ben', 'bolle');
    table.do({ do: 'board', boat: 'mia' }, 'ben');
    table.do({ do: 'sail', crew: 'pixel' });
    expect(table.who('ben').voyage?.crew).toBe('bolle');
    expect(whereabouts(content, table.world, 'bolle')?.place).toBe('away');
    table.do({ do: 'land', at: 'bay' });
    for (const who of ['pixel', 'bolle']) expect(whereabouts(content, table.world, who)?.island).toBe('bay');
    // At home they have other things to do, and nobody takes them along without asking.
    table.do({ do: 'board', boat: 'mia' }, 'ben');
    cast(table);
    expect(table.who('ben').voyage?.crew).toBeNull();
  });
});

describe('a boat with somebody in it', () => {
  it('stays with whoever is left when one of them moves away', () => {
    const table = aboard();
    cast(table);
    const gone = farewell(content, table.world, 'mia');
    expect(hostOf(gone, 'ben')).toBeNull();
    expect(gone.players.ben?.voyage).not.toBeNull();
    expect(farewell(content, table.world, 'ben').players.mia?.guests).toEqual([]);
  });

  it('is empty when a world moves house, unless it is out at sea', () => {
    const table = aboard();
    const moored = unboxed(content, table.world);
    expect(moored.ok && moored.world.players.mia?.guests).toEqual([]);
    cast(table);
    const afloat = unboxed(content, table.world);
    expect(afloat.ok && afloat.world.players.mia?.guests).toEqual(['ben']);
    Object.assign(table.who(), { guests: ['ben', 'nobody'] });
    expect(unboxed(content, table.world)).toEqual({ ok: false, why: 'broken' });
    Object.assign(table.who(), { guests: ['ida'] });
    expect(unboxed(content, table.world)).toEqual({ ok: false, why: 'broken' });
  });
});
