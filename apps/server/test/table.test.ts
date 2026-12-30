import { BEAT } from '@wimpelbucht/protocol';
import { chance, renew } from '@wimpelbucht/rules';
import { describe, expect, it, vi } from 'vitest';
import { Game, whim } from '../../../packages/rules/scripts/bots.ts';
import { runCommand } from '../src/commands.ts';
import { bind } from '../src/library.ts';
import * as store from '../src/store.ts';
import { PATIENCE, SAVE_AFTER } from '../src/table.ts';
import { LOOK } from '../src/tables.ts';
import { ABOUT, Bench, type Browser, content, gather, Page } from './bench.ts';

const HOUSES = [content.start.house, ...Object.values(content.houses).map(({ house }) => house)];

async function twoPages(): Promise<{ bench: Bench; host: Browser; mia: Page; ben: Page }> {
  const bench = await Bench.open();
  const host = await bench.host();
  const mia = await host.open(await host.newPlayer());
  const ben = await host.open(await host.newPlayer());
  return { bench, host, mia, ben };
}
const theWorld = (bench: Bench) => {
  const [household] = store.listHouseholds(bench.db);
  const table = bench.app.tables.peek(household?.id ?? '');
  if (!table) throw new Error('Nobody plays.');
  return table.world;
};
const householdOf = (bench: Bench) => store.listHouseholds(bench.db)[0]?.id ?? '';

describe('two at one table', () => {
  it('see what the other does, and where the other is', async () => {
    const { bench, mia, ben } = await twoPages();
    expect(mia.do(gather(0)).ok).toBe(true);
    mia.say({ t: 'about', about: ABOUT });
    mia.say({ t: 'here', here: { where: 'bay', x: 1, z: 2, face: 0.5, pace: 5.2 } });
    await bench.settle();
    expect(ben.changes.map((change) => change.what)).toEqual(['deed']);
    expect(ben.mirror.world).toEqual(theWorld(bench));
    expect(mia.mirror.world).toEqual(theWorld(bench));
    expect(mia.mirror.isWaiting).toBe(false);
    expect(ben.members[mia.player]).toMatchObject({ about: ABOUT, on: true, here: { x: 1, z: 2 } });
    // Nobody hears about themselves.
    expect(mia.heard.some(({ t }) => t === 'about' || t === 'here')).toBe(false);
  });

  it('cannot both have the same thing', async () => {
    const { bench, mia, ben } = await twoPages();
    mia.do(gather(0));
    ben.do(gather(0));
    await bench.settle();
    expect(mia.changes.concat(ben.changes).filter(({ what }) => what === 'refused')).toHaveLength(1);
    expect(mia.mirror.world).toEqual(theWorld(bench));
    expect(ben.mirror.world).toEqual(theWorld(bench));
  });

  it('go to bed one after the other, and then it is morning', async () => {
    const { bench, mia, ben } = await twoPages();
    mia.do({ do: 'sleep' });
    await bench.settle();
    expect(ben.mirror.world.players[mia.player]?.asleep).toBe(true);
    ben.do({ do: 'sleep' });
    await bench.settle();
    expect([mia, ben].map((page) => page.mirror.world.day)).toEqual([2, 2]);
    expect(store.listSnapshots(bench.db, householdOf(bench)).map(({ day, why }) => [day, why])).toEqual([
      [2, 'night'],
      [1, 'begin'],
    ]);
  });

  it('do not wait for anybody who has closed the page a minute ago', async () => {
    const { bench, mia, ben } = await twoPages();
    mia.do({ do: 'sleep' });
    await ben.shut();
    expect(mia.heard.at(-1)).toEqual({ t: 'gone', who: ben.player });
    await bench.advance(PATIENCE - 1000);
    expect(mia.mirror.world.day).toBe(1);
    await bench.advance(1000);
    expect(mia.mirror.world.day).toBe(2);
    expect(mia.mirror.world.players[ben.player]?.present).toBe(false);
  });

  it('do not wait either for somebody who has the page open and has gone away', async () => {
    const { bench, mia, ben } = await twoPages();
    ben.say({ t: 'away', away: true });
    await bench.settle();
    mia.do({ do: 'sleep' });
    await bench.settle();
    expect(mia.mirror.world.day).toBe(2);
    // Whoever does something is back.
    ben.do(gather(3));
    await bench.settle();
    expect(mia.mirror.world.players[ben.player]?.present).toBe(true);
    expect(ben.mirror.world).toEqual(mia.mirror.world);
  });
});

describe('a page', () => {
  it('goes on where it was after a break, and nothing happens twice', async () => {
    const { bench, mia } = await twoPages();
    mia.do(gather(0));
    await bench.settle();
    const { seq } = mia.whole;
    await mia.break();
    // Without a connection one can go on for a while.
    mia.do(gather(1));
    mia.do(gather(2));
    await mia.connect();
    expect(mia.mirror.isWaiting).toBe(false);
    expect(mia.mirror.world).toEqual(theWorld(bench));
    expect(mia.whole.seq).toBe(seq + 2);
    // It was away for less than a minute, so nobody has left and come back.
    expect(store.deedsAfter(bench.db, householdOf(bench), seq).map(({ action }) => action.do)).toEqual([
      'come',
      'gather',
      'gather',
      'gather',
    ]);
  });

  it('says a deed again whose answer was lost, and it is done once', async () => {
    const { bench, mia } = await twoPages();
    const action = gather(0);
    mia.say({ t: 'do', n: 1, action });
    mia.say({ t: 'do', n: 1, action });
    await bench.settle();
    expect(mia.heard.filter(({ t }) => t === 'done')).toHaveLength(2);
    // The number is in the logbook, so that a server that has started anew knows it as well.
    await bench.stop();
    await bench.start();
    await mia.connect();
    expect(mia.whole.n).toBe(1);
  });

  it('hands over to another one of the same player', async () => {
    const { bench, host, mia } = await twoPages();
    mia.say({ t: 'notes', notes: '{"seen":{"hello":true}}' });
    await bench.settle();
    const tablet = await host.open(mia.player);
    expect([mia.stopped, mia.closed]).toEqual(['elsewhere', 4001]);
    expect(tablet.whole.notes).toBe('{"seen":{"hello":true}}');
    mia.say({ t: 'do', n: 1, action: gather(0) });
    await bench.settle();
    expect(theWorld(bench).islands.bay?.store).toEqual(tablet.mirror.world.islands.bay?.store);
    await bench.advance(2 * PATIENCE);
    expect(theWorld(bench).players[mia.player]?.present).toBe(true);
  });

  it('is told that the server is alive, and closed if it is not alive itself', async () => {
    const { bench, mia, ben } = await twoPages();
    // Ben's tablet has fallen asleep: nothing closes the connection, and nothing answers either.
    await ben.break();
    await ben.connect({ autoPong: false });
    await bench.advance(2 * BEAT + 1000);
    expect(mia.heard.filter(({ t }) => t === 'beat')).toHaveLength(2);
    expect([mia.closed, ben.closed]).toEqual([null, 1006]);
    await bench.advance(PATIENCE);
    expect(mia.mirror.world.players[ben.player]?.present).toBe(false);
  });

  it('gets an answer to a deed that nobody understands, and plays on', async () => {
    const { bench, mia } = await twoPages();
    mia.socket?.send('{"t":"win"}');
    mia.socket?.send('{"t":"here","here":{"where":"../../etc"}}');
    mia.socket?.send('{"t":"do","n":1,"action":{"do":"win"}}');
    await bench.settle();
    expect(mia.heard.at(-1)).toEqual({ t: 'refused', n: 1, reason: 'unknown' });
    expect(theWorld(bench).day).toBe(1);
    expect(mia.closed).toBeNull();
  });

  it('does not get a word in with noise or with too much', async () => {
    const { bench, mia, ben } = await twoPages();
    mia.socket?.send('Mööp');
    await bench.settle();
    expect(mia.closed).toBe(1008);
    const here = { where: 'bay', x: 0, z: 0, face: 0, pace: 0 };
    for (let i = 0; i < 500; i += 1) ben.say({ t: 'here', here });
    await bench.settle();
    expect(ben.closed).toBe(1008);
    expect(theWorld(bench).day).toBe(1);
  });

  it('cannot come or leave for somebody', async () => {
    const { bench, mia } = await twoPages();
    mia.say({ t: 'do', n: 1, action: { do: 'leave' } });
    await bench.settle();
    expect(mia.heard.at(-1)).toEqual({ t: 'refused', n: 1, reason: 'unknown' });
  });
});

describe('the world', () => {
  it('is there again after the server was stopped', async () => {
    const { bench, mia } = await twoPages();
    mia.do(gather(0));
    mia.say({ t: 'notes', notes: '{"folded":true}' });
    await bench.settle();
    const before = structuredClone(theWorld(bench));
    await bench.stop();
    expect(mia.closed).toBe(1012);
    await bench.start();
    await mia.connect();
    expect(mia.whole.world).toEqual(before);
    expect(mia.whole.notes).toBe('{"folded":true}');
  });

  it('is there again after the server was killed, down to the last deed', async () => {
    const { bench, mia } = await twoPages();
    await bench.advance(SAVE_AFTER);
    mia.do(gather(0));
    mia.do(gather(1));
    await bench.settle();
    const before = structuredClone(theWorld(bench));
    await bench.kill();
    await bench.start();
    await mia.connect();
    expect(mia.whole.world).toEqual(before);
  });

  it('does not wait for ever for somebody who was there when the server stopped', async () => {
    const { bench, mia, ben } = await twoPages();
    mia.do({ do: 'sleep' });
    await bench.settle();
    await bench.stop();
    await bench.start();
    await mia.connect();
    await bench.advance(PATIENCE);
    expect(mia.mirror.world).toMatchObject({ day: 2, players: { [ben.player]: { present: false } } });
  });

  it('gets what has come since with an update, and there is a way back', async () => {
    const { bench, mia } = await twoPages();
    mia.do(gather(0));
    await bench.settle();
    const before = structuredClone(theWorld(bench));
    await bench.stop();
    // The update brings another island.
    const { norway } = content.islands;
    if (!norway) throw new Error('No Norway.');
    const more = { ...content, islands: { ...content.islands, denmark: { ...norway, id: 'denmark' } } };
    bench.volume = bind(more, 'rules-2');
    await bench.start();
    await mia.connect();
    expect(Object.keys(mia.whole.world.islands)).toEqual(['bay', 'norway', 'denmark']);
    // A page that has loaded another content than this one knows by it that it has to load itself again.
    expect(mia.whole.content).toBe(bench.volume.id);
    expect(mia.whole.world).toEqual(renew(more, before));
    const household = householdOf(bench);
    const [after, former] = store.listSnapshots(bench.db, household);
    expect([after?.why, former?.why]).toEqual(['update', 'update']);
    expect(store.readSnapshot(bench.db, household, former?.seq ?? 0)).toEqual(before);
    // And the game goes on.
    mia.do(gather(1));
    await bench.settle();
    expect(mia.mirror.world).toEqual(theWorld(bench));
  });

  it('can be set back to a morning while everybody plays, and forward again', async () => {
    const { bench, mia, ben } = await twoPages();
    vi.stubEnv('DATA_DIR', bench.dataDir);
    vi.stubEnv('CONTENT_DIR', new URL('../../../content', import.meta.url).pathname);
    vi.stubEnv('PACKS_DIR', new URL('../../../packs', import.meta.url).pathname);
    for (const page of [mia, ben]) page.do({ do: 'sleep' });
    await bench.settle();
    const morning = structuredClone(theWorld(bench));
    // Somebody empties the store.
    mia.do({ do: 'load', goods: { stone: 4 } });
    await bench.settle();
    const evening = structuredClone(theWorld(bench));
    const said: string[] = [];
    const run = (...args: string[]) => runCommand(args[0] ?? '', args.slice(1), (line) => said.push(line));
    expect(await run('nights')).toBe(0);
    const [night] = said.splice(0);
    expect(night).toMatch(/^\d+: day 2, morning$/);
    expect(await run('back', night?.split(':')[0] ?? '')).toBe(0);
    await bench.advance(LOOK);
    expect(mia.mirror.world).toEqual(morning);
    expect(ben.mirror.world).toEqual(morning);
    ben.do(gather(4));
    await bench.settle();
    expect(mia.mirror.world).toEqual(theWorld(bench));
    // The evening is something to go back to as well.
    said.length = 0;
    await run('nights');
    const former = said.find(
      (line) => line.includes('somebody went back') && !line.startsWith(`${said[0]?.split(':')[0]}:`),
    );
    await run('back', former?.split(':')[0] ?? '');
    await bench.advance(LOOK);
    expect(mia.mirror.world).toEqual(evening);
    await expect(run('back', '999')).rejects.toThrow('no such morning');
    vi.unstubAllEnvs();
  });

  it('of one household has nothing to do with that of another', async () => {
    const { bench, mia } = await twoPages();
    const next = store.createHousehold(bench.db, 'next door', bench.now);
    const neighbour = await bench.pair(store.createCode(bench.db, next, true, null, bench.now));
    const ida = await neighbour.open(await neighbour.newPlayer());
    mia.do(gather(0));
    await bench.settle();
    expect(ida.heard.filter(({ t }) => t === 'done')).toEqual([]);
    expect(Object.keys(ida.mirror.world.players)).toEqual([ida.player]);
    // Nobody plays as somebody from another house.
    expect(await new Page(neighbour, mia.player).connect()).toBe(404);
  });
});

describe('four players with bad connections', () => {
  it.each([11, 12])('end up in the same world as the server (%i)', { timeout: 30_000 }, async (seed) => {
    const roll = chance(seed);
    const bench = await Bench.open();
    const host = await bench.host();
    const pages: Page[] = [];
    for (let i = 0; i < 4; i += 1) pages.push(await host.open(await host.newPlayer()));
    const games = pages.map((page) => new Game(content, page.player, page.mirror.world));
    let deeds = 0;
    let breaks = 0;
    for (let step = 0; step < 4000; step += 1) {
      const k = Math.floor(roll() * pages.length);
      const [page, game] = [pages[k], games[k]];
      if (!page || !game) throw new Error('Nobody there.');
      if (roll() < 0.01) {
        await page.break();
        breaks += 1;
        if (roll() < 0.3) await bench.advance(PATIENCE);
      } else if (!page.socket && roll() < 0.2) await page.connect();
      else if (roll() < 0.002) {
        await bench.stop();
        await bench.start();
      } else {
        game.world = page.mirror.world;
        if (page.do(whim(game, roll, HOUSES)).ok) deeds += 1;
      }
      if (roll() < 0.3) await bench.settle();
    }
    for (const page of pages) if (!page.socket) await page.connect();
    await bench.settle();
    for (const page of pages) {
      expect(page.mirror.isWaiting).toBe(false);
      expect(page.mirror.world).toEqual(theWorld(bench));
      expect(page.changes.filter(({ what }) => what === 'lost')).toEqual([]);
    }
    expect(deeds).toBeGreaterThan(200);
    expect(breaks).toBeGreaterThan(20);
    // Whatever is in the logbook leads to the same world from any morning on.
    const household = householdOf(bench);
    const [last] = store.listSnapshots(bench.db, household);
    expect(store.presentWorld(bench.db, household, content)?.seq).toBeGreaterThanOrEqual(last?.seq ?? 0);
  });
});
