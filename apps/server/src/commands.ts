import { accessSync, constants, copyFileSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { renew } from '@wimpelbucht/rules';
import { dataDirFromEnv } from './config.ts';
import { backupName, backupTo, DB_FILE, type Db, LATEST_SCHEMA_VERSION, openDb, schemaVersion, tx } from './db.ts';
import { openLibrary } from './library.ts';
import * as store from './store.ts';

const USAGE = `Usage: wimpelbucht <command>

  serve                        Start the server (default).
  code [household]             Print a code for a device that may invite others. Valid for 15 minutes.
                               Use it when no such device is left.
  households                   List all households of this server with their players, devices and days.
  household <name>             Make room for another household, with a world of its own, and print its first code.
  nights [household]           List the mornings one can go back to.
  back <number> [household]    Go back to one of them. What was done since stays in the list, so there is a way
                               forward again. Works while the server runs.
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
};

/** Runs an operator command and returns the exit code. */
export async function runCommand(command: string, args: string[], out: Out = console.log): Promise<number> {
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
        const folder = (name: string) => resolve(import.meta.dirname, '../../..', name);
        const { CONTENT_DIR = folder('content'), PACKS_DIR = folder('packs') } = process.env;
        const { content, version } = openLibrary(CONTENT_DIR, PACKS_DIR).volumeFor(id);
        tx(db, () => {
          const now = store.lastSeq(db, id);
          // The present is something to go back to as well.
          const present = store.presentWorld(db, id, content);
          if (present) store.writeSnapshot(db, id, { ...present, seq: now }, 'back');
          store.exchangeWorld(db, id, { seq: now + 1, world: renew(content, world), version }, 'back');
        });
        out(`It is the morning of day ${world.day} again.`);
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
