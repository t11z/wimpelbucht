import { randomInt } from 'node:crypto';
import { accessSync, constants, copyFileSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { newWorld, received, type World } from '@wimpelbucht/rules';
import { dataDirFromEnv, foldersFromEnv, postFromEnv } from './config.ts';
import { backupName, backupTo, DB_FILE, type Db, LATEST_SCHEMA_VERSION, openDb, schemaVersion, tx } from './db.ts';
import { DELIVERIES, takeIn } from './delivery.ts';
import { heardBefore, isForLater } from './heard.ts';
import { type Library, openLibrary, type Shelves } from './library.ts';
import { goRound, type Round } from './postman.ts';
import * as store from './store.ts';

const USAGE = `Usage: wimpelbucht <command>

  serve                        Start the server (default).
  code [household]             Print a code for a device that may invite others. Valid for 15 minutes.
                               Use it when no such device is left.
  passkeys [household]         List the passkeys of the host.
  forget-passkeys [household]  Remove all of them. Use it when nobody has one any more: from then on every device that
                               may invite others does so without one, until there is a new passkey.
  households                   List all households of this server with their players, devices and days.
  household <name>             Make room for another household, with a world of its own, and print its first code.
  nights [household]           List the mornings one can go back to.
  back <number> [household]    Go back to one of them. What was done since stays in the list, so there is a way
                               forward again. Works while the server runs.
  packs                        Take in the packs that lie in the folder "packs" beside the database, say what is wrong
                               with those that do not fit, and list all there are. Works while the server runs.
  fetch                        Ask now whether there are new packs. The server does that once a day by itself.
  give <pack> [household]      Give a pack to a household, which keeps it for good. "back" is the only way back.
                               Packs without a price are there for everybody by themselves.
  backup [file]                Write a consistent copy of the database. Works while the server runs.
  restore [file]               Take a copy in the place of the database, or list the copies there are. The server has
                               to be stopped. What was there until now becomes a copy as well.
  status                       Show the version of the database and what is in it.
  health                       Exit with 0 if the server answers on its port.
`;

type Out = (line: string) => void;

const backupDir = (): string => join(dataDirFromEnv(), 'backups');

function openExisting(): Db {
  const file = join(dataDirFromEnv(), DB_FILE);
  if (!existsSync(file)) throw new Error(`No database at ${file}. Start the server once, or check DATA_DIR.`);
  const db = openDb(file);
  if (schemaVersion(db) === 0) {
    db.close();
    throw new Error(`The database at ${file} is empty. Start the server once.`);
  }
  return db;
}

async function health(): Promise<boolean> {
  const port = Number(process.env.PORT ?? 8080);
  try {
    const response = await fetch(`http://127.0.0.1:${port}/healthz`, { signal: AbortSignal.timeout(3000) });
    return response.ok;
  } catch {
    return false;
  }
}

/** Puts everything into the one file, for whoever wants to move it. Nobody else may have it open. */
function settle(file: string): void {
  const db = openDb(file);
  try {
    db.exec('PRAGMA busy_timeout = 0; PRAGMA journal_mode = DELETE;');
  } catch {
    throw new Error('The server is still running. Stop it first.');
  } finally {
    db.close();
  }
}

/** The version a copy was written with. It is only looked at and stays as it is. */
function versionOf(file: string): number {
  try {
    const copy = new DatabaseSync(file, { readOnly: true });
    const version = schemaVersion(copy);
    copy.close();
    return version;
  } catch {
    return 0;
  }
}

/** Returns where the database went that has been in use until now. */
function restore(file: string, now: number): string | null {
  if (!existsSync(file))
    throw new Error(`There is no ${file}. Without a name this command lists the copies there are.`);
  try {
    accessSync(file, constants.R_OK);
  } catch {
    // What is copied into a container belongs to somebody else there.
    throw new Error(`The server may not read ${file}. Let everybody read it (chmod a+r), and copy it there again.`);
  }
  const version = versionOf(file);
  if (version < 1) throw new Error(`${file} is no copy of a Wimpelbucht.`);
  if (version > LATEST_SCHEMA_VERSION)
    throw new Error(
      `${file} is from a newer version of the game (${version}, this one knows ${LATEST_SCHEMA_VERSION}).`,
    );
  const present = join(dataDirFromEnv(), DB_FILE);
  let kept: string | null = null;
  if (existsSync(present)) {
    settle(present);
    kept = join(backupDir(), backupName('before-restore', now));
    mkdirSync(backupDir(), { recursive: true });
    renameSync(present, kept);
  }
  copyFileSync(file, present);
  return kept;
}

/** By its name or its id. Whoever names none means the only one there is. */
function householdCalled(db: Db, name: string | undefined): store.HouseholdRow {
  const all = store.listHouseholds(db);
  const found = name === undefined ? all : all.filter((one) => one.id === name || one.name === name);
  const [only, ...others] = found;
  if (!only) throw new Error(name === undefined ? 'There is no household yet.' : `There is no household "${name}".`);
  if (others.length)
    throw new Error(`Which one? ${found.map(({ id, name: called }) => `${called} (${id})`).join(', ')}`);
  return only;
}

const WHY: Record<store.Occasion, string> = {
  begin: 'the very first morning',
  night: 'morning',
  update: 'around an update of the game',
  back: 'somebody went back',
  brought: 'a world was brought along',
  farewell: 'somebody moved away',
  pack: 'around a pack that came',
};

/**
 * Puts another world in the place of the present one, from outside of the game. A server that runs notices, and nobody
 * does anything meanwhile. packs: the ones that come to it with this.
 */
function exchange(
  db: Db,
  id: string,
  library: Library,
  why: store.Occasion,
  next: (present: World | null) => World,
  packs: readonly string[] = [],
): void {
  tx(db, () => {
    const now = store.lastSeq(db, id);
    const present = store.presentWorld(db, id, (some) => library.volumeFor(some).content);
    const world = next(present?.world ?? null);
    const { content, version } = library.volumeFor([...world.packs, ...packs]);
    // The present is something to go back to as well.
    if (present) store.writeSnapshot(db, id, { ...present, seq: now }, why);
    store.exchangeWorld(db, id, { seq: now + 1, world: received(content, world, packs), version }, why);
  });
}

/** What there is to say about the packs of this server. */
function* aboutPacks(db: Db, library: Shelves): Generator<string> {
  const homes = store.listHouseholds(db).map(({ id }) => library.packsFor(store.claimsOf(db, id)));
  for (const kept of library.kept) {
    const { id, version, pack } = kept;
    if (!pack) yield `${id} ${version}: cannot be read by this version of the game. ${kept.problems.join(' ')}`;
    else {
      const { chart, texts } = pack.about;
      const price = chart ? `${chart.stars} stars` : 'for everybody';
      const has = homes.filter((packs) => packs.includes(id)).length;
      yield `${id} ${version}: ${texts.de?.name}, ${price}, in ${has} of ${homes.length} households`;
    }
  }
}

/** Where packs come from, when the server has asked there, and what it still waits for. */
function* aboutPost(db: Db, library: Shelves): Generator<string> {
  for (const publisher of postFromEnv().publishers) {
    const { notice, asked, refused } = store.readPublisher(db, publisher.id);
    for (const [address, { at, said }] of Object.entries(asked))
      yield `Asked on ${new Date(at).toISOString().slice(0, 10)}: ${address} ${said}`;
    for (const parcel of heardBefore(notice, publisher)?.list.packs ?? []) {
      const { id, version, sum } = parcel;
      if (library.kept.some((kept) => kept.id === id && kept.version >= version)) continue;
      if (isForLater(parcel)) yield `${id} ${version} needs an update of the game.`;
      else if (refused[sum]) yield* outside(`${id} ${version}`, refused[sum].problems);
    }
  }
}
function* aboutRound({ asked, arrivals }: Round): Generator<string> {
  for (const { address, said } of asked) yield `${address} ${said}`;
  for (const { id, version, what, problems } of arrivals) {
    if (what === 'new') yield `${id} ${version} has come.`;
    else if (what === 'later') yield `${id} ${version} needs an update of the game.`;
    else if (what === 'refused') yield* outside(`${id} ${version}`, problems);
    else {
      yield `${id} ${version} is on the list, and nobody has the file:`;
      for (const problem of problems) yield `- ${problem}`;
    }
  }
  if (!arrivals.length && asked.some(({ isGood }) => isGood)) yield 'There is nothing new.';
}
function* outside(what: string, problems: readonly string[]): Generator<string> {
  yield `${what} stays outside:`;
  for (const problem of problems) yield `- ${problem}`;
}

/** Runs an operator command and returns the exit code. */
export async function runCommand(command: string, args: string[], out: Out = console.log): Promise<number> {
  const libraryOf = (db: Db): Shelves => openLibrary(db, foldersFromEnv(), postFromEnv().publishers);
  const withDb = (use: (db: Db) => void): number => {
    const db = openExisting();
    try {
      use(db);
    } finally {
      db.close();
    }
    return 0;
  };
  const address = process.env.PUBLIC_URL ?? 'the page of your Wimpelbucht';
  switch (command) {
    case 'code':
      return withDb((db) => {
        const { id } = householdCalled(db, args[0]);
        out(`Code:  ${store.createCode(db, id, true, store.CODE_TTL, Date.now())}`);
        out(`Valid for 15 minutes. Open ${address} on the new device and enter it there.`);
      });
    case 'passkeys':
      return withDb((db) => {
        const all = store.listPasskeys(db, householdCalled(db, args[0]).id);
        for (const { label, made, used } of all)
          out(`${label}: made ${made}, ${used ? `last used ${used}` : 'never used'}`);
        if (!all.length) out('There is no passkey. Every device that may invite others does so without one.');
      });
    case 'forget-passkeys':
      return withDb((db) => {
        const { id, name } = householdCalled(db, args[0]);
        out(`"${name}" has lost ${store.removePasskeys(db, id, null)} passkeys.`);
      });
    case 'households':
      return withDb((db) => {
        for (const { id, name, players, devices, day } of store.listHouseholds(db))
          out(`${name} (${id}): ${players} players, ${devices} devices, day ${day ?? 0}`);
      });
    case 'household':
      return withDb((db) => {
        const [name] = args;
        if (!name) throw new Error('How is it called? Only this list shows the name, the game never does.');
        if (store.listHouseholds(db).some((other) => other.name === name))
          throw new Error(`"${name}" is there already.`);
        const id = store.createHousehold(db, name, Date.now());
        out(`Code:  ${store.createCode(db, id, true, null, Date.now())}`);
        out(`It works once. Open ${address} on the first device of the household and enter it there.`);
      });
    case 'nights':
      return withDb((db) => {
        const { id } = householdCalled(db, args[0]);
        for (const { seq, day, why } of store.listSnapshots(db, id)) out(`${seq}: day ${day}, ${WHY[why]}`);
      });
    case 'back':
      return withDb((db) => {
        const seq = Number(args[0]);
        const { id } = householdCalled(db, args[1]);
        const world = Number.isInteger(seq) ? store.readSnapshot(db, id, seq) : null;
        if (!world) throw new Error('There is no such morning. "nights" lists them with their numbers.');
        exchange(db, id, libraryOf(db), 'back', () => world);
        out(`It is the morning of day ${world.day} again.`);
      });
    case 'packs':
      return withDb((db) => {
        const library = libraryOf(db);
        const folder = join(dataDirFromEnv(), DELIVERIES);
        for (const { what, folder: name, id, version, problems } of takeIn(db, library, folder)) {
          if (what === 'new') out(`${id} ${version} has come.`);
          if (what === 'refused') for (const line of outside(name, problems)) out(line);
        }
        for (const line of aboutPacks(db, library)) out(line);
        if (!library.kept.length) out(`No pack has come yet. Put the folder of one into ${folder}.`);
        for (const line of aboutPost(db, library)) out(line);
      });
    case 'fetch': {
      const post = postFromEnv();
      if (!post.publishers.length) {
        out('This server asks nobody for packs.');
        return 0;
      }
      const db = openExisting();
      try {
        const shelves = libraryOf(db);
        const round = await goRound({ db, shelves, post, now: Date.now(), daily: args[0] === '--daily' });
        for (const line of aboutRound(round)) out(line);
        return round.asked.some(({ isGood }) => isGood) ? 0 : 1;
      } finally {
        db.close();
      }
    }
    case 'give':
      return withDb((db) => {
        const [pack] = args;
        const { id, name } = householdCalled(db, args[1]);
        const library = libraryOf(db);
        const kept = library.kept.find((one) => one.id === pack);
        if (!kept) throw new Error(`There is no pack "${pack ?? ''}" on this server. "packs" lists them.`);
        const give = (world: World | null): World => {
          // Where nobody has played yet it is there from the first morning on.
          if (!world) return newWorld(library.volumeFor([kept.id]).content, randomInt(2 ** 31));
          if (world.packs.includes(kept.id)) throw new Error(`"${name}" has "${kept.id}" already.`);
          return world;
        };
        exchange(db, id, library, 'pack', give, [kept.id]);
        out(`"${name}" has "${kept.id}" from now on.`);
      });
    case 'backup':
      return withDb((db) => {
        const target = resolve(args[0] ?? join(backupDir(), backupName('manual', Date.now())));
        if (existsSync(target)) throw new Error(`${target} already exists. Choose another file name.`);
        mkdirSync(dirname(target), { recursive: true });
        backupTo(db, target);
        out(`Backup written to ${target}`);
      });
    case 'restore': {
      const [name] = args;
      if (name) {
        const kept = restore(resolve(backupDir(), name), Date.now());
        out(`${name} has taken the place of the database. Start the server again.`);
        if (kept) out(`What was there until now is in ${kept}`);
        return 0;
      }
      const copies = existsSync(backupDir()) ? readdirSync(backupDir()).filter((file) => file.endsWith('.sqlite')) : [];
      for (const file of copies.toSorted()) out(file);
      if (!copies.length) out(`There is no copy in ${backupDir()}.`);
      return 0;
    }
    case 'status':
      return withDb((db) => {
        const all = store.listHouseholds(db);
        const sum = (key: 'players' | 'devices') => all.reduce((total, one) => total + one[key], 0);
        out(`Schema version:  ${schemaVersion(db)} (this release: ${LATEST_SCHEMA_VERSION})`);
        out(`Households:      ${all.length}`);
        out(`Players:         ${sum('players')}`);
        out(`Devices:         ${sum('devices')}`);
      });
    case 'health':
      return (await health()) ? 0 : 1;
    case 'help':
    case '--help':
    case '-h':
      out(USAGE);
      return 0;
    default:
      out(`Unknown command: ${command}\n\n${USAGE}`);
      return 2;
  }
}
