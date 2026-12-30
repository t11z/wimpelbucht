import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { BOX_SIGN } from '@wimpelbucht/protocol';
import { chartsFor, newPlayer, newWorld } from '@wimpelbucht/rules';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCommand } from '../src/commands.ts';
import { DB_FILE, MIGRATIONS, migrate, openDb } from '../src/db.ts';
import { DELIVERIES } from '../src/delivery.ts';
import * as store from '../src/store.ts';
import { UNROLLING } from '../src/table.ts';
import { LOOK } from '../src/tables.ts';
import { update } from '../src/update.ts';
import { ABOUT, Bench, content, gather } from './bench.ts';

const SAMPLE = resolve(import.meta.dirname, '../../../packages/packs/sample');
/** No island of its own, but a story that happens on one of the game. */
const STORY = resolve(import.meta.dirname, '../../../packages/packs/story');

// biome-ignore lint/suspicious/noExplicitAny: whoever changes something in a pack does not stick to the types
type Change = (data: any) => void;
/** Puts the folder of a pack beside the database, with something changed in some of its files. */
function deliver(bench: Bench, folder = 'sample', changes: Record<string, Change | null> = {}, from = SAMPLE): void {
  const to = join(bench.dataDir, DELIVERIES, folder);
  mkdirSync(join(bench.dataDir, DELIVERIES), { recursive: true });
  cpSync(from, to, { recursive: true });
  for (const [path, change] of Object.entries(changes)) {
    const file = join(to, path);
    if (!change) rmSync(file);
    else {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      change(data);
      writeFileSync(file, JSON.stringify(data));
    }
  }
}
/** It is there for everybody. */
const asGift: Change = (about) => Reflect.deleteProperty(about, 'chart');

afterEach(() => void vi.unstubAllEnvs());
/** Types a command on the machine the server runs on. */
async function type(bench: Bench, ...words: string[]): Promise<string[]> {
  vi.stubEnv('DATA_DIR', bench.dataDir);
  const lines: string[] = [];
  const [command = '', ...args] = words;
  expect(await runCommand(command, args, (line) => lines.push(line))).toBe(0);
  return lines;
}

/** A server on which somebody has begun to play. */
async function played() {
  const bench = await Bench.open();
  const host = await bench.host();
  const mia = await host.open(await host.newPlayer());
  mia.do(gather(0));
  await bench.settle();
  return { bench, host, mia };
}

// Every pack that comes in is looked at from all sides, and that takes its time.
describe('a pack', { timeout: 30_000 }, () => {
  it('comes to a world that gets it, while somebody plays there', async () => {
    const { bench, host, mia } = await played();
    const before = await host.household();
    expect(await type(bench, 'packs')).toEqual([expect.stringContaining('No pack has come yet.')]);
    deliver(bench);
    expect(await type(bench, 'packs')).toEqual([
      'sample 1 has come.',
      'sample 1: Probierinsel, 12 stars, in 0 of 1 households',
    ]);
    // It has a price, so nobody gets it by themselves.
    await bench.advance(LOOK);
    expect(mia.whole.world.packs).toEqual([]);
    expect((await host.household()).looks).toEqual([]);

    expect(await type(bench, 'give', 'sample')).toEqual(['"home" has "sample" from now on.']);
    await bench.advance(LOOK);
    // Her page hears that it plays with something else now, and loads itself again.
    expect(mia.whole.world.packs).toEqual(['sample']);
    const { content: id, looks } = await host.household();
    expect(mia.whole.content).toBe(id);
    expect(id).not.toBe(before.content);
    expect(looks.map((one) => one.id)).toEqual(['sample']);

    const again = await host.open(mia.player);
    expect(again.mirror.world.islands.bay?.store.driftwood).toBe(5);
    again.do({ do: 'sail', crew: null });
    again.do({ do: 'land', at: 'sample.isle' });
    again.do(gather(1, 'sample.coil'));
    await bench.settle();
    expect(bench.app.tables.peek(store.listHouseholds(bench.db)[0]?.id ?? '')?.world.players[mia.player]).toMatchObject(
      {
        at: 'sample.isle',
        hold: { 'sample.rope': 1 },
      },
    );
    expect(again.heard.filter(({ t }) => t === 'refused')).toEqual([]);

    await expect(type(bench, 'give', 'sample')).rejects.toThrow('has "sample" already');
    await expect(type(bench, 'give', 'treehouse')).rejects.toThrow('There is no pack "treehouse"');
    expect(await type(bench, 'packs')).toEqual(['sample 1: Probierinsel, 12 stars, in 1 of 1 households']);
  });

  it('can be given before anybody has played', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    deliver(bench);
    await type(bench, 'packs');
    await type(bench, 'give', 'sample');
    const { mirror, heard, player } = await host.open(await host.newPlayer());
    expect(mirror.world).toMatchObject({ day: 1, packs: ['sample'] });
    expect(Object.keys(mirror.world.islands)).toContain('sample.isle');
    expect(Object.keys(mirror.world.players)).toEqual([player]);
    expect(heard.filter(({ t }) => t === 'world')).toHaveLength(1);
  });

  it('shows what it looks like to whoever has it, and to nobody else', async () => {
    const { bench, host } = await played();
    deliver(bench);
    await type(bench, 'packs');
    await type(bench, 'give', 'sample');
    await bench.advance(LOOK);
    const { looks } = await host.household();
    const url = `/api/looks/sample/${looks[0]?.sum}`;
    const response = await host.get(url);
    expect(response.headers['cache-control']).toContain('immutable');
    const { id, art } = JSON.parse(gunzipSync(response.rawPayload).toString('utf8'));
    expect(id).toBe('sample');
    expect(Object.keys(art.islands)).toEqual(['sample.isle']);
    expect((await host.get('/api/looks/sample/another')).statusCode).toBe(404);

    const [, code] = /Code: {2}(\S+)/.exec((await type(bench, 'household', 'Nebenan'))[0] ?? '') ?? [];
    const neighbour = await bench.pair(code ?? '');
    expect((await neighbour.household()).looks).toEqual([]);
    expect((await neighbour.get(url)).statusCode).toBe(404);
  });

  it('goes away with everything that has happened since, if a household goes back to a morning before', async () => {
    const { bench, host, mia } = await played();
    const before = structuredClone(mia.mirror.world);
    deliver(bench);
    await type(bench, 'packs');
    await type(bench, 'give', 'sample');
    const nights = await type(bench, 'nights');
    const former = nights.findLast((line) => line.endsWith('around a pack that came')) ?? '';
    await type(bench, 'back', former.split(':')[0] ?? '');
    await bench.advance(LOOK);
    const { packs, islands } = mia.whole.world;
    expect({ packs, islands }).toEqual({ packs: [], islands: before.islands });
    expect((await host.household()).looks).toEqual([]);
  });

  it('is there for everybody if it has no price, and in every new world from the beginning', async () => {
    const { bench, mia } = await played();
    deliver(bench, 'sample', { 'pack.json': asGift });
    await type(bench, 'packs');
    await bench.advance(LOOK);
    expect(mia.whole.world.packs).toEqual(['sample']);
    expect(Object.keys(mia.whole.world.islands)).toContain('sample.isle');

    const [, code] = /Code: {2}(\S+)/.exec((await type(bench, 'household', 'Nebenan'))[0] ?? '') ?? [];
    const neighbour = await bench.pair(code ?? '');
    const { content: id } = await neighbour.household();
    const ida = await neighbour.open(await neighbour.newPlayer());
    expect(ida.whole.content).toBe(id);
    expect(ida.whole.world.packs).toEqual(['sample']);
  });

  it('stays outside as long as anything in it is wrong, and says what', async () => {
    const { bench } = await played();
    deliver(bench, 'bare', { 'LICENSE.md': null });
    deliver(bench, 'poor', { 'art/goods/rope.json': null });
    deliver(bench, 'void', { 'pack.json': null });
    // An empty folder is no delivery. It is what remains when somebody has tidied up.
    mkdirSync(join(bench.dataDir, DELIVERIES, 'gone'));
    expect(await type(bench, 'packs')).toEqual([
      'bare stays outside:',
      '- LICENSE.md is missing: a pack says what may be done with it',
      'poor stays outside:',
      '- art/goods: there is no picture of "sample.rope"',
      'void stays outside:',
      '- pack.json is missing',
      expect.stringContaining('No pack has come yet.'),
    ]);
  });

  it('may tell a story on an island of the game, where there is room for what it leaves', async () => {
    const { bench, mia } = await played();
    const at =
      (...spot: [number, number]): Change =>
      (one) =>
        Object.assign(one.leaves, { at: spot });
    deliver(bench, 'sunk', { 'art/quests/wind.json': at(30, 0) }, STORY);
    expect((await type(bench, 'packs')).slice(0, 2)).toEqual([
      'sunk stays outside:',
      '- island norway: "story.cairn" stands in the water',
    ]);
    rmSync(join(bench.dataDir, DELIVERIES, 'sunk'), { recursive: true });

    deliver(bench, 'story', {}, STORY);
    expect(await type(bench, 'packs')).toEqual([
      'story 1 has come.',
      'story 1: Post vom Windamt, for everybody, in 1 of 1 households',
    ]);
    await bench.advance(LOOK);
    expect(mia.whole.world.packs).toEqual(['story']);

    // Whoever comes later finds the place taken.
    deliver(bench, 'other', {}, STORY);
    const other = join(bench.dataDir, DELIVERIES, 'other');
    for (const file of readdirSync(other, { recursive: true, encoding: 'utf8' }).filter((one) => one.endsWith('.json')))
      writeFileSync(join(other, file), readFileSync(join(other, file), 'utf8').replaceAll('"story', '"other'));
    expect((await type(bench, 'packs')).slice(0, 2)).toEqual([
      'other stays outside:',
      '- island norway: "other.cairn" has no room next to "story.cairn"',
    ]);
  });

  it('makes room for a newer version of itself, and for nothing else', async () => {
    const { bench, host, mia } = await played();
    deliver(bench);
    await type(bench, 'packs');
    await type(bench, 'give', 'sample');
    await bench.advance(LOOK);
    const { looks: old } = await host.household();

    // Somebody has changed something in it and has not said so.
    const greener: Change = (tones) => Object.assign(tones.moss ?? Object.values(tones)[0], { light: '#3E8E5A' });
    deliver(bench, 'greener', { 'art/tones.json': greener });
    expect(await type(bench, 'packs')).toEqual([
      'greener stays outside:',
      '- the version is 1 and has to be higher than 1',
      'sample 1: Probierinsel, 12 stars, in 1 of 1 households',
    ]);
    // Now they have. Only the looks are new, and the world stays as it is.
    const heard = mia.heard.length;
    deliver(bench, 'greener', {
      'art/tones.json': greener,
      'pack.json': (about) => Object.assign(about, { version: 3 }),
    });
    expect((await type(bench, 'packs'))[0]).toBe('sample 3 has come.');
    await bench.advance(LOOK);
    const { looks, content: id } = await host.household();
    expect(looks[0]?.sum).not.toBe(old[0]?.sum);
    expect(mia.heard.length).toBe(heard + 1);
    expect(mia.whole.content).toBe(id);
    expect(mia.whole.world.packs).toEqual(['sample']);
    // The older one still lies beside it. That is nothing to worry about.
    expect(await type(bench, 'packs')).toEqual(['sample 3: Probierinsel, 12 stars, in 1 of 1 households']);
  });

  it('does not come if its island lies where that of another one lies', async () => {
    const { bench } = await played();
    deliver(bench);
    await type(bench, 'packs');
    // The same pack under another name.
    deliver(bench, 'twin');
    const folder = join(bench.dataDir, DELIVERIES, 'twin');
    for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) =>
      /\.json$/.test(name),
    )) {
      const text = readFileSync(join(folder, file), 'utf8');
      writeFileSync(
        join(folder, file),
        text.replaceAll('"sample.', '"twin.').replaceAll('"id": "sample"', '"id": "twin"'),
      );
    }
    const lines = await type(bench, 'packs');
    expect(lines[0]).toBe('twin stays outside:');
    expect(lines[1]).toMatch(/^- with the other packs: .*lie too close together/);
  });

  it('is in every copy, and nobody needs its folder any more', async () => {
    const { bench, host, mia } = await played();
    deliver(bench);
    await type(bench, 'packs');
    await type(bench, 'give', 'sample');
    await type(bench, 'backup', join(bench.dataDir, 'backups', 'manual.sqlite'));
    await bench.stop();
    rmSync(join(bench.dataDir, DELIVERIES), { recursive: true });
    rmSync(join(bench.dataDir, DB_FILE));
    await type(bench, 'restore', 'manual.sqlite');
    await bench.start();
    const again = await host.open(mia.player);
    expect(again.whole.world.packs).toEqual(['sample']);
    expect((await host.household()).looks).toHaveLength(1);
  });

  it('that this version of the game cannot read closes the worlds that have it, and no others', async () => {
    const { bench, host, mia } = await played();
    deliver(bench);
    await type(bench, 'packs');
    await type(bench, 'give', 'sample');
    const [, code] = /Code: {2}(\S+)/.exec((await type(bench, 'household', 'Nebenan'))[0] ?? '') ?? [];
    await bench.stop();
    // As if a later version of the game had taken it in.
    const db = openDb(join(bench.dataDir, DB_FILE));
    const files = store.readPack(db, 'sample');
    store.keepPack(
      db,
      { id: 'sample', version: 2, sum: 'later' },
      { ...files, 'pack.json': (files['pack.json'] ?? '').replace('"format": 0', '"format": 9') },
    );
    db.close();
    await bench.start();
    expect(update(bench.db, bench.library, bench.app.tables, join(bench.dataDir, 'backups'), bench.now)).toBeNull();
    const answer = await host.get('/api/state');
    expect([answer.statusCode, answer.json().error]).toEqual([409, 'unreadable_pack']);
    expect(await mia.connect()).toBe(409);
    expect(await type(bench, 'packs')).toContainEqual(expect.stringContaining('needs an update of the game'));
    const neighbour = await bench.pair(code ?? '');
    const ida = await neighbour.open(await neighbour.newPlayer());
    expect(ida.whole.world.packs).toEqual([]);
  });

  it('that a bay needs which somebody brings along has to be on the server', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const world = { ...newWorld(content, 3), packs: ['sample'], players: { me: newPlayer(content, 0) } };
    const all = { format: 1, world, players: { me: { about: ABOUT, notes: '{}' } } };
    const box = BOX_SIGN + gzipSync(JSON.stringify(all)).toString('base64url');
    const move = async () => {
      const response = await host.post('/api/world', { box });
      return [response.statusCode, response.json().error];
    };
    expect(await move()).toEqual([409, 'missing_pack']);
    deliver(bench);
    await type(bench, 'packs');
    await bench.advance(LOOK);
    expect(await move()).toEqual([200, undefined]);
    const me = await host.open('me');
    expect(me.whole.world.packs).toEqual(['sample']);
    expect(Object.keys(me.whole.world.islands)).toContain('sample.isle');
  });
});

describe('a sea chart', { timeout: 30_000 }, () => {
  /** A table at the jetty with the chart of a pack on it, and two who have so many stars each. */
  async function saving(mias: number, bens: number) {
    const { bench, host, mia: first } = await played();
    const second = await host.open(await host.newPlayer());
    deliver(bench);
    await type(bench, 'packs');
    await bench.advance(LOOK);
    const table = tableOf(bench);
    const world = structuredClone(table.world);
    const stars = { [first.player]: mias, [second.player]: bens };
    for (const [who, count] of Object.entries(stars)) Object.assign(world.players[who] ?? {}, { stars: count });
    table.exchange(world, 'brought');
    const [mia, ben] = [await host.open(first.player), await host.open(second.player)];
    return { bench, host, mia, ben };
  }
  const tableOf = (bench: Bench) => {
    const table = bench.app.tables.peek(store.listHouseholds(bench.db)[0]?.id ?? '');
    if (!table) throw new Error('Nobody plays.');
    return table;
  };
  const some = (stars: number) => ({ do: 'pool', chart: 'sample', stars }) as const;

  it('lies on the table as soon as its pack is there, and that is no other version of the game', async () => {
    const { bench, host, mia } = await played();
    const before = tableOf(bench).volume;
    const mornings = await type(bench, 'nights');
    deliver(bench);
    await type(bench, 'packs');
    await bench.advance(LOOK);
    const { content: id } = await host.household();
    expect(id).not.toBe(before.id);
    expect(mia.whole.content).toBe(id);
    const { charts } = JSON.parse(gunzipSync((await host.get(`/api/content/${id}`)).rawPayload).toString('utf8'));
    expect(charts).toEqual([
      { id: 'sample', stars: 12, texts: { de: expect.objectContaining({ name: 'Probierinsel' }) } },
    ]);
    expect(tableOf(bench).volume.version).toBe(before.version);
    expect(await type(bench, 'nights')).toEqual(mornings);
    expect(update(bench.db, bench.library, bench.app.tables, join(bench.dataDir, 'backups'), bench.now)).toBeNull();
  });

  it('brings its pack once two have filled the jar, and everybody has had a moment to look at it', async () => {
    const { bench, host, mia, ben } = await saving(20, 6);
    ben.do(some(5));
    mia.do(some(6));
    await bench.settle();
    expect(mia.mirror.world.jars.sample).toEqual({ price: 12, stars: { [ben.player]: 5, [mia.player]: 6 } });
    // Both throw in the last one at the same moment. Whoever comes second keeps it.
    for (const page of [mia, ben]) expect(page.do(some(1)).ok).toBe(true);
    await bench.settle();
    const { world } = tableOf(bench);
    const [first, second] = world.charts.sample?.[mia.player] === 7 ? [mia, ben] : [ben, mia];
    const stars = [first, second].map(({ player }) => world.players[player]?.stars);
    expect(stars).toEqual(first === mia ? [13, 1] : [0, 14]);
    expect(second.heard.at(-1)).toMatchObject({ t: 'refused', reason: 'owned' });
    expect(second.changes).toContainEqual(
      expect.objectContaining({ what: 'deed', by: first.player, news: [{ what: 'chart', id: 'sample' }] }),
    );
    for (const page of [mia, ben]) expect(page.mirror.world).toEqual(world);

    const heard = mia.heard.length;
    await bench.advance(UNROLLING - 1);
    expect(mia.whole.world.packs).toEqual([]);
    expect(mia.heard.slice(heard).filter(({ t }) => t === 'world')).toEqual([]);
    await bench.advance(1);
    for (const page of [mia, ben]) expect(page.whole.world.packs).toEqual(['sample']);
    const { content: id, looks } = await host.household();
    expect(mia.whole.content).toBe(id);
    expect(looks).toHaveLength(1);
    // It is not for sale any more, but everybody still knows what it is called.
    const { content: shelf } = tableOf(bench).volume;
    expect(chartsFor(shelf, mia.whole.world)).toEqual([]);
    expect(shelf.charts.map(({ id: chart }) => chart)).toEqual(['sample']);
    const again = await host.open(ben.player);
    again.do({ do: 'sail', crew: null });
    again.do({ do: 'land', at: 'sample.isle' });
    await bench.settle();
    expect(tableOf(bench).world.players[ben.player]?.at).toBe('sample.isle');
  });

  it('brings its pack all the same if the server stops before that', async () => {
    const { bench, host, mia } = await saving(20, 0);
    mia.do(some(12));
    await bench.settle();
    await bench.kill();
    await bench.start();
    const again = await host.open(mia.player);
    expect(again.whole.world).toMatchObject({ packs: ['sample'], jars: {}, charts: { sample: { [mia.player]: 12 } } });
    expect(again.whole.world.players[mia.player]?.stars).toBe(8);
  });

  it('gives all stars back if the pack comes by hand, and the jar if a household goes back to the morning before', async () => {
    const { bench, mia, ben } = await saving(20, 5);
    mia.do(some(7));
    ben.do(some(2));
    await bench.settle();
    await type(bench, 'give', 'sample');
    await bench.advance(LOOK);
    const { packs, jars, charts, players } = mia.whole.world;
    expect({ packs, jars, charts }).toEqual({ packs: ['sample'], jars: {}, charts: {} });
    expect([players[mia.player]?.stars, players[ben.player]?.stars]).toEqual([20, 5]);

    const former = (await type(bench, 'nights')).findLast((line) => line.endsWith('around a pack that came')) ?? '';
    await type(bench, 'back', former.split(':')[0] ?? '');
    await bench.advance(LOOK);
    expect(mia.whole.world).toMatchObject({ packs: [], jars: { sample: { price: 12 } } });
    expect(mia.whole.world.players[mia.player]?.stars).toBe(13);
  });
});

describe('a database from before there were packs', () => {
  it('keeps all of its mornings', () => {
    const db = openDb(':memory:');
    migrate(db, { migrations: MIGRATIONS.slice(0, 1) });
    const id = store.createHousehold(db, 'home', 0);
    const { packs: _, ...old } = newWorld(content, 7);
    store.exchangeWorld(db, id, { seq: 0, world: old as ReturnType<typeof newWorld>, version: 'one' }, 'begin');
    expect(migrate(db)).toMatchObject({ from: 1, to: MIGRATIONS.length });
    expect(store.listSnapshots(db, id)).toEqual([{ seq: 0, day: 1, why: 'begin' }]);
    expect(store.readWorld(db, id)?.world.packs).toEqual([]);
    expect(store.readSnapshot(db, id, 0)?.packs).toEqual([]);
    expect(store.claimsOf(db, id)).toEqual({ packs: [], charts: {} });
    store.writeSnapshot(db, id, { seq: 1, world: newWorld(content, 7), version: 'two' }, 'pack');
    db.close();
  });
});
