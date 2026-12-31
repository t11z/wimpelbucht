import { describe, expect, it } from 'vitest';
import { answersFor } from '../scripts/bots.ts';
import { cratesOf, far, near, seaTalk, whereabouts } from '../src/index.ts';
import { content, Table } from './world.ts';

const { sea } = content;
const roaming = sea.encounters.filter(({ place }) => !place).map(({ id }) => id);

/** Says something to somebody at sea and answers whatever leads on. */
const meet = (table: Table, who: string) =>
  table.do({ do: 'meet', who, answers: answersFor(seaTalk(content, table.who(), who)?.talk ?? {}) });
const cast = (table: Table, by = 'mia') => table.do({ do: 'sail', crew: null }, by);

describe('the chart', () => {
  const { world } = sea;
  const [width, depth] = [world.right - world.left, world.bottom - world.top];

  it('comes in again at the opposite edge', () => {
    const west = { x: world.left + 10, z: 0 };
    const east = { x: world.right - 10, z: 0 };
    expect(far(world, west, east)).toBe(20);
    expect(near(world, east, west)).toEqual({ x: west.x - 20, z: 0 });
    expect(far(world, { x: 0, z: world.top + 1 }, { x: 0, z: world.bottom - 1 })).toBe(2);
  });

  it('is never further than half the world in any direction', () => {
    for (const x of [-590, -300, 0, 170, 590])
      for (const z of [-590, -120, 0, 350]) {
        expect(far(world, { x, z }, { x: 0, z: 0 })).toBeLessThanOrEqual(Math.hypot(width / 2, depth / 2));
        expect(far(world, { x, z }, { x, z })).toBe(0);
      }
  });
});

describe('the boat', () => {
  it('holds four crates to begin with, each with one kind of goods', () => {
    const table = new Table().give({ stone: 40, blanket: 1, reed: 40 });
    table.do({ do: 'load', goods: { stone: 12, blanket: 1 } });
    expect(cratesOf(table.who().hold, content.goods)).toBe(4);
    expect(table.why({ do: 'load', goods: { reed: 1 } })).toBe('no-room');
    expect(table.why({ do: 'load', goods: { stone: 1 } })).toBe('no-room');
    table.do({ do: 'unload', goods: { stone: 1 } });
    expect(table.why({ do: 'load', goods: { stone: 1 } })).toBeNull();
  });

  it('has a pocket for what needs no crate', () => {
    const table = new Table().give({ stone: 16, coconut: 90, boot: 7 });
    table.do({ do: 'load', goods: { stone: 16 } });
    table.do({ do: 'load', goods: { coconut: 90, boot: 7 } });
    expect(cratesOf(table.who().hold, content.goods)).toBe(4);
  });

  it('takes only what is there', () => {
    const table = new Table();
    table.bay.store = { stone: 2 };
    expect(table.why({ do: 'load', goods: { stone: 3 } })).toBe('missing');
    expect(table.why({ do: 'unload', goods: { stone: 1 } })).toBe('missing');
  });

  it('goes wherever it likes and lands on any island on the chart, also where it came from', () => {
    const table = new Table();
    expect(table.why({ do: 'land', at: 'norway' })).toBe('on-land');
    cast(table);
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 })).toBe('at-sea');
    expect(table.why({ do: 'sleep' })).toBe('at-sea');
    expect(table.why({ do: 'land', at: 'atlantis' })).toBe('unknown');
    table.do({ do: 'land', at: 'bay' });
    expect(table.who()).toMatchObject({ at: 'bay', voyage: null, routes: ['bay'] });
    table.sail('norway');
    expect(table.who()).toMatchObject({ at: 'norway', routes: ['bay', 'norway'] });
  });

  it('lands only where the chart leads', () => {
    const uncharted = { ...content, start: { ...content.start, charted: [] } };
    const table = new Table(['mia'], uncharted);
    cast(table);
    expect(table.why({ do: 'land', at: 'norway' })).toBe('unknown');
    expect(table.why({ do: 'land', at: 'bay' })).toBeNull();
  });
});

describe('an island that is hard to find', () => {
  const { norway, bay } = content.islands;
  if (!norway || !bay) throw new Error('No islands.');
  const bell = {
    id: 'bell',
    price: 3,
    gear: 'bow' as const,
    texts: { de: { name: 'Glocke', note: 'Läutet, bevor man da ist.' } },
  };
  const hidden = {
    ...content,
    islands: { ...content.islands, norway: { ...norway, needs: { gear: 'bell', says: 'norway' } } },
    shop: { ...content.shop, bell },
  };

  it('shows itself to whoever has the gear for it', () => {
    const table = new Table(['mia'], hidden);
    cast(table);
    expect(table.why({ do: 'land', at: 'norway' })).toBe('gear');
    // Nobody is lost at sea because of that.
    table.do({ do: 'land', at: 'bay' });
    expect(table.why({ do: 'buy', ware: 'bell' })).toBe('stars');
    table.who().stars = bell.price;
    table.do({ do: 'buy', ware: 'bell' });
    expect(table.who()).toMatchObject({ stars: 0, owned: ['bell'] });
    table.sail('norway');
    expect(table.who().at).toBe('norway');
  });

  it('shows itself to a whole company as soon as one of them has it', () => {
    const table = new Table(['mia', 'ben'], hidden);
    table.who().owned.push('bell');
    table.do({ do: 'board', boat: 'mia' }, 'ben');
    table.sail('norway');
    expect(table.who('ben').at).toBe('norway');
    // Now Ben is at the helm, and the bell rings on the boat in tow.
    table.do({ do: 'board', boat: 'ben' });
    table.sail('bay', 'ben');
    table.do({ do: 'board', boat: 'ben' });
    table.sail('norway', 'ben');
    expect(table.who().at).toBe('norway');
  });

  it('lets everybody go, and turn round', () => {
    const table = new Table(['mia', 'ben'], hidden);
    table.who().owned.push('bell');
    table.do({ do: 'board', boat: 'mia' }, 'ben');
    table.sail('norway');
    // Ben has been taken along, and gets home without them, even if it takes two attempts.
    table.sail('norway', 'ben');
    table.sail('bay', 'ben');
    cast(table, 'ben');
    expect(table.why({ do: 'land', at: 'norway' }, 'ben')).toBe('gear');
  });
});

describe('a voyage', () => {
  it('brings along only who gets into boats and is there', () => {
    const table = new Table(['mia', 'ben']);
    expect(table.why({ do: 'sail', crew: 'gull' })).toBe('unknown');
    expect(table.why({ do: 'sail', crew: 'bodo' })).toBe('unknown');
    table.do({ do: 'sail', crew: 'fluffi' });
    expect(table.who().voyage?.crew).toBe('fluffi');
    expect(table.why({ do: 'sail', crew: 'fluffi' }, 'ben')).toBe('away');
    expect(whereabouts(content, table.world, 'fluffi')).toMatchObject({ island: 'bay', place: 'away' });
  });

  it('keeps whoever came along with the boat until it is home again', () => {
    const table = new Table(['mia', 'ben']);
    table.sail('norway', 'mia', 'pixel');
    expect(whereabouts(content, table.world, 'pixel')).toMatchObject({ island: 'norway', plot: null, place: 'along' });
    expect(table.why({ do: 'greet', who: 'pixel', answers: [] })).toBe('away');
    expect(table.why({ do: 'sail', crew: 'bolle' })).toBe('away');
    expect(table.why({ do: 'sail', crew: 'pixel' }, 'ben')).toBe('away');
    table.sail('bay', 'mia', 'pixel');
    expect(whereabouts(content, table.world, 'pixel')?.island).toBe('bay');
  });

  it('tells every story before one comes twice, and then the oldest first', () => {
    const chats = Object.values(content.chats);
    const [chat] = chats;
    if (!chat) throw new Error('Nobody has a story.');
    const three = Object.fromEntries(['a', 'b', 'c'].map((id) => [id, { ...chat, id }]));
    const table = new Table(['mia'], { ...content, chats: three });
    const told: (string | null | undefined)[] = [];
    for (let n = 0; n < 7; n += 1) {
      table.do({ do: 'sail', crew: chat.who });
      told.push(table.who().voyage?.chat);
      table.do({ do: 'listen' });
      table.do({ do: 'land', at: n % 2 ? 'bay' : 'norway' });
    }
    expect(told).toEqual(['a', 'b', 'c', 'a', 'b', 'c', 'a']);
  });

  it('goes on with the next new story, and keeps the one that nobody listened to', () => {
    const [chat] = Object.values(content.chats);
    if (!chat) throw new Error('Nobody has a story.');
    const two = Object.fromEntries(['a', 'b'].map((id) => [id, { ...chat, id }]));
    const table = new Table(['mia'], { ...content, chats: two });
    table.sail('norway', 'mia', chat.who);
    expect(table.who().heard).toEqual([]);
    table.do({ do: 'sail', crew: chat.who });
    table.do({ do: 'listen' });
    expect(table.who().voyage?.chat).toBe('b');
    table.do({ do: 'listen' });
    expect(table.who().voyage?.chat).toBeNull();
    expect(table.why({ do: 'listen' })).toBe('over');
    expect(table.who().heard).toEqual(['a', 'b']);
  });

  it('has the same in store however often one looks, and something else the next time', () => {
    const drawn = (seed: number) => {
      const table = new Table();
      table.world.seed = seed;
      cast(table);
      return JSON.stringify(table.who().voyage);
    };
    expect(drawn(3)).toBe(drawn(3));
    expect(new Set(Array.from({ length: 40 }, (_, seed) => drawn(seed))).size).toBeGreaterThan(10);
  });

  it('gives up its finds, up to so many a day', () => {
    const table = new Table();
    let caught = 0;
    for (let n = 0; n < 6; n += 1) {
      cast(table);
      const [find] = table.who().voyage?.finds ?? [];
      if (find) {
        table.do({ do: 'catch', find });
        expect(table.why({ do: 'catch', find })).toBe('unknown');
        caught += 1;
      }
      table.do({ do: 'land', at: 'norway' });
    }
    expect(caught).toBe(sea.perDay);
    table.sleep();
    cast(table);
    expect(table.who().voyage?.finds).toHaveLength(sea.perDay);
  });

  it('tows what does not fit into the boat to the next jetty', () => {
    const find = sea.finds.find(({ gives }) => gives?.driftwood);
    if (!find?.gives) throw new Error('Nothing drifts by.');
    const table = new Table().give({ stone: 40 });
    table.do({ do: 'load', goods: { stone: 16 } });
    cast(table);
    const { voyage } = table.who();
    if (voyage) voyage.finds = [find.id];
    expect(table.do({ do: 'catch', find: find.id })).toContainEqual({ what: 'got', goods: find.gives, where: 'tow' });
    expect(table.who().hold).toEqual({ stone: 16 });
    const news = table.do({ do: 'land', at: 'norway' });
    expect(news).toContainEqual({ what: 'got', goods: find.gives, where: 'jetty' });
    expect(table.norway.store).toEqual(find.gives);
  });

  it('lets somebody turn up once a day', () => {
    const table = new Table();
    cast(table);
    const who = table.who().voyage?.encounter ?? '';
    expect(roaming).toContain(who);
    expect(table.why({ do: 'meet', who: roaming.find((other) => other !== who) ?? '', answers: [] })).toBe('unknown');
    meet(table, who);
    expect(table.who().stars).toBe(sea.encounters.find(({ id }) => id === who)?.stars);
    expect(table.why({ do: 'meet', who, answers: [] })).toBe('enough');
    table.do({ do: 'land', at: 'norway' });
    cast(table);
    expect(table.who().voyage?.encounter).toBeNull();
    table.do({ do: 'land', at: 'norway' });
    table.sleep();
    cast(table);
    expect(roaming).toContain(table.who().voyage?.encounter);
  });

  it('finds some at their place every time, and pays for what they have not told before', () => {
    const gull = sea.encounters.find(({ id }) => id === 'gull');
    if (!gull?.place) throw new Error('Nobody plays the piano.');
    const talks = Object.keys(gull.talks);
    const table = new Table();
    const heard: (string | undefined)[] = [];
    for (let n = 0; n < talks.length + 2; n += 1) {
      cast(table);
      heard.push(seaTalk(content, table.who(), 'gull')?.id);
      meet(table, 'gull');
      table.do({ do: 'land', at: 'bay' });
    }
    expect(heard).toEqual([...talks, ...talks].slice(0, talks.length + 2));
    expect(table.who().stars).toBe(talks.length * gull.stars);
  });

  it('earns stars for going around the world, once', () => {
    const table = new Table();
    expect(table.why({ do: 'achieve', feat: 'west' })).toBe('on-land');
    cast(table);
    table.do({ do: 'achieve', feat: 'west' });
    expect(table.why({ do: 'achieve', feat: 'west' })).toBe('over');
    table.do({ do: 'achieve', feat: 'north' });
    expect(table.who().stars).toBe(sea.feats.west.stars + sea.feats.north.stars);
  });
});
