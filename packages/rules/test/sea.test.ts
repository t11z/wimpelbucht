import { describe, expect, it } from 'vitest';
import { answersFor } from '../scripts/bots.ts';
import { cratesOf } from '../src/index.ts';
import { content, Table } from './world.ts';

const { sea } = content;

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

  it('takes only what is there', () => {
    const table = new Table();
    table.bay.store = { stone: 2 };
    expect(table.why({ do: 'load', goods: { stone: 3 } })).toBe('missing');
    expect(table.why({ do: 'unload', goods: { stone: 1 } })).toBe('missing');
  });

  it('sails to islands on the chart, not to where it is', () => {
    const table = new Table();
    expect(table.why({ do: 'sail', to: 'bay', crew: null, rest: false })).toBe('unknown');
    expect(table.why({ do: 'sail', to: 'atlantis', crew: null, rest: false })).toBe('unknown');
    table.do({ do: 'sail', to: 'norway', crew: null, rest: false });
    expect(table.why({ do: 'gather', source: 'driftwood', spot: 0 })).toBe('at-sea');
    expect(table.why({ do: 'sleep' })).toBe('at-sea');
    table.do({ do: 'land' });
    expect(table.who().at).toBe('norway');
    expect(table.why({ do: 'land' })).toBe('on-land');
  });
});

describe('a voyage', () => {
  it('brings along only who gets into boats', () => {
    const table = new Table();
    expect(table.why({ do: 'sail', to: 'norway', crew: 'gull', rest: false })).toBe('unknown');
    table.do({ do: 'sail', to: 'norway', crew: 'fluffi', rest: false });
    expect(table.who().voyage?.crew).toBe('fluffi');
  });

  it('tells every story before one comes twice, and then the oldest first', () => {
    const chats = Object.values(content.chats);
    const [chat] = chats;
    if (!chat) throw new Error('Nobody has a story.');
    const three = Object.fromEntries(['a', 'b', 'c'].map((id) => [id, { ...chat, id }]));
    const table = new Table(['mia'], { ...content, chats: three });
    const told: (string | null | undefined)[] = [];
    for (let n = 0; n < 7; n += 1) {
      table.do({ do: 'sail', to: n % 2 ? 'bay' : 'norway', crew: chat.who, rest: false });
      told.push(table.who().voyage?.chat);
      table.do({ do: 'land' });
    }
    expect(told).toEqual(['a', 'b', 'c', 'a', 'b', 'c', 'a']);
  });

  it('can be slept through once the way is known', () => {
    const table = new Table();
    expect(table.why({ do: 'sail', to: 'norway', crew: null, rest: true })).toBe('unknown');
    table.sail('norway');
    table.sail('bay');
    table.do({ do: 'sail', to: 'norway', crew: 'bolle', rest: true });
    expect(table.who().voyage).toEqual({ to: 'norway', crew: 'bolle', chat: null, finds: [], encounter: null });
  });

  it('has the same in store however often one looks, and something else the next time', () => {
    const drawn = (seed: number) => {
      const table = new Table();
      table.world.seed = seed;
      table.do({ do: 'sail', to: 'norway', crew: null, rest: false });
      return JSON.stringify(table.who().voyage);
    };
    expect(drawn(3)).toBe(drawn(3));
    expect(new Set(Array.from({ length: 40 }, (_, seed) => drawn(seed))).size).toBeGreaterThan(10);
  });

  it('gives up its finds, up to so many a day', () => {
    const table = new Table();
    let caught = 0;
    for (let n = 0; n < 6; n += 1) {
      table.do({ do: 'sail', to: n % 2 ? 'bay' : 'norway', crew: null, rest: false });
      for (const find of table.who().voyage?.finds ?? []) {
        table.do({ do: 'catch', find });
        expect(table.why({ do: 'catch', find })).toBe('unknown');
        caught += 1;
      }
      table.do({ do: 'land' });
    }
    expect(caught).toBe(sea.perDay);
    table.sleep();
    table.do({ do: 'sail', to: 'norway', crew: null, rest: false });
    expect(table.who().voyage?.finds).toHaveLength(sea.perTrip);
  });

  it('tows what does not fit into the boat to the next jetty', () => {
    const find = sea.finds.find(({ gives }) => gives && !gives.stone);
    if (!find?.gives) throw new Error('Nothing drifts by.');
    const table = new Table().give({ stone: 40 });
    table.do({ do: 'load', goods: { stone: 16 } });
    table.do({ do: 'sail', to: 'norway', crew: null, rest: false });
    const { voyage } = table.who();
    if (voyage) voyage.finds = [find.id];
    table.do({ do: 'catch', find: find.id });
    expect(table.who().hold).toEqual({ stone: 16 });
    expect(table.norway.store).toEqual(find.gives);
  });

  it('lets one meet somebody once a day', () => {
    const table = new Table();
    table.do({ do: 'sail', to: 'norway', crew: null, rest: false });
    const who = table.who().voyage?.encounter?.who;
    const encounter = sea.encounters.find(({ id }) => id === who);
    if (!encounter) throw new Error('Nobody on the horizon.');
    table.do({ do: 'meet', answers: answersFor(encounter.talk) });
    expect(table.who().stars).toBe(encounter.stars);
    expect(table.why({ do: 'meet', answers: [] })).toBe('unknown');
    table.do({ do: 'land' });
    table.do({ do: 'sail', to: 'bay', crew: null, rest: false });
    expect(table.who().voyage?.encounter).toBeNull();
    table.do({ do: 'land' });
    table.sleep();
    table.do({ do: 'sail', to: 'norway', crew: null, rest: false });
    expect(table.who().voyage?.encounter).not.toBeNull();
  });
});
