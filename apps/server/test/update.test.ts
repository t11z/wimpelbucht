import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCommand } from '../src/commands.ts';
import { LATEST_SCHEMA_VERSION, openDb } from '../src/db.ts';
import { bind } from '../src/library.ts';
import * as store from '../src/store.ts';
import { KEPT, update } from '../src/update.ts';
import { Bench, content, gather, volume } from './bench.ts';

/** Another version of the game starts on the data of this one. */
async function newVersion(bench: Bench, rules: string) {
  const { norway } = content.islands;
  if (!norway) throw new Error('No Norway.');
  await bench.stop();
  bench.volume = bind({ ...content, islands: { ...content.islands, denmark: { ...norway, id: 'denmark' } } }, rules);
  bench.now += 1000;
  await bench.start();
  return () =>
    update(bench.db, { volumeFor: () => bench.volume }, bench.app.tables, join(bench.dataDir, 'backups'), bench.now);
}

/** A server on which somebody has begun to play. */
async function played() {
  const bench = await Bench.open();
  const host = await bench.host();
  const mia = await host.open(await host.newPlayer());
  mia.do(gather(0));
  await bench.settle();
  return { bench, mia };
}

const theHousehold = (bench: Bench): string => store.listHouseholds(bench.db)[0]?.id ?? '';

describe('an update', () => {
  it('changes nothing as long as rules and content are the same', async () => {
    const { bench } = await played();
    const { tables } = bench.app;
    expect(update(bench.db, { volumeFor: () => volume }, tables, join(bench.dataDir, 'backups'), bench.now)).toBeNull();
    expect(readdirSync(bench.dataDir)).not.toContain('backups');
  });

  it('brings a world up to date before anybody comes, and leaves a copy of what was there', async () => {
    const { bench, mia } = await played();
    const before = structuredClone(mia.mirror.world);
    const id = theHousehold(bench);

    const run = await newVersion(bench, 'rules-2');
    const done = run();
    expect(done?.worlds).toBe(1);
    expect(store.readWorld(bench.db, id)?.version).toBe(bench.volume.version);
    expect(Object.keys(store.readWorld(bench.db, id)?.world.islands ?? {})).toContain('denmark');
    // Nobody plays, so no world is kept in the memory.
    expect(bench.app.tables.peek(id)).toBeUndefined();

    const copy = openDb(done?.backup ?? '');
    const old = store.presentWorld(copy, id, content);
    copy.close();
    expect(old?.version).toBe(volume.version);
    expect(old?.world).toEqual(before);

    bench.now += 1000;
    expect(run()).toBeNull();
    expect(readdirSync(join(bench.dataDir, 'backups'))).toHaveLength(1);
  });

  it('keeps the latest copies, and whatever somebody has put beside them', async () => {
    const { bench } = await played();
    const folder = join(bench.dataDir, 'backups');
    mkdirSync(folder);
    writeFileSync(join(folder, 'manual-20270101T120000Z.sqlite'), '');
    const made: string[] = [];
    for (let i = 0; i < KEPT + 2; i += 1) made.push((await newVersion(bench, `rules-${i + 2}`))()?.backup ?? '');
    expect(
      readdirSync(folder)
        .toSorted()
        .map((name) => join(folder, name)),
    ).toEqual([...made.slice(-KEPT), join(folder, 'manual-20270101T120000Z.sqlite')]);
  });
});

describe('a copy', () => {
  afterEach(() => void vi.unstubAllEnvs());

  /** Types a command on the machine the server runs on. */
  async function type(bench: Bench, ...words: string[]): Promise<string[]> {
    vi.stubEnv('DATA_DIR', bench.dataDir);
    const lines: string[] = [];
    const [command = '', ...args] = words;
    expect(await runCommand(command, args, (line) => lines.push(line))).toBe(0);
    return lines;
  }

  it('takes the place of the database, and what was there becomes a copy as well', async () => {
    const { bench, mia } = await played();
    const id = theHousehold(bench);
    const file = join(bench.dataDir, 'backups', 'manual.sqlite');
    expect(await type(bench, 'restore')).toEqual([`There is no copy in ${join(bench.dataDir, 'backups')}.`]);
    await type(bench, 'backup', file);
    const before = structuredClone(mia.mirror.world);
    mia.do(gather(1));
    await bench.settle();
    const after = structuredClone(mia.mirror.world);

    await expect(type(bench, 'restore', 'manual.sqlite')).rejects.toThrow('still running');
    await bench.stop();
    const [, kept] = await type(bench, 'restore', 'manual.sqlite');
    await bench.start();
    expect(store.presentWorld(bench.db, id, content)?.world).toEqual(before);
    expect(await type(bench, 'restore')).toEqual([
      expect.stringMatching(/^before-restore-\d+T\d+Z\.sqlite$/),
      'manual.sqlite',
    ]);

    const former = openDb(kept?.split(' is in ')[1] ?? '');
    expect(store.presentWorld(former, id, content)?.world).toEqual(after);
    former.close();
  });

  it('has to be one, and not from a newer version of the game', async () => {
    const { bench } = await played();
    const folder = join(bench.dataDir, 'backups');
    mkdirSync(folder);
    writeFileSync(join(folder, 'letter.sqlite'), 'Dear Knurr');
    const newer = openDb(join(folder, 'newer.sqlite'));
    newer.exec(`PRAGMA user_version = ${LATEST_SCHEMA_VERSION + 1}`);
    newer.close();
    await bench.stop();
    await expect(type(bench, 'restore', 'nothing.sqlite')).rejects.toThrow('There is no');
    await expect(type(bench, 'restore', 'letter.sqlite')).rejects.toThrow('is no copy');
    await expect(type(bench, 'restore', 'newer.sqlite')).rejects.toThrow('newer version');
    await bench.start();
    expect(store.readWorld(bench.db, theHousehold(bench))).not.toBeNull();
  });
});
