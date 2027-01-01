import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Db = DatabaseSync;

export const DB_FILE = 'wimpelbucht.sqlite';

export function openDb(file: string): Db {
  const db = new DatabaseSync(file);
  db.exec(
    'PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;',
  );
  return db;
}

/** Runs fn in one write transaction. One process and hardly ever a second writer, so IMMEDIATE never waits for long. */
export function tx<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Forward-only migrations. The position in this list is the schema version. Never edit a released entry. */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE households (
    id TEXT PRIMARY KEY,
    -- Only for whoever runs the server. The game never shows it.
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL
  ) STRICT;

  -- A bay that somebody brings along keeps the ids it has, so an id means something only within a household.
  CREATE TABLE players (
    household TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    -- What the others see: name, looks, pennant and boat, as JSON. NULL until somebody has been to the sewing room.
    about TEXT,
    -- What the page notes for the player, as JSON. Nobody else gets to see it.
    notes TEXT,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (household, id)
  ) STRICT;

  -- A device belongs to a household. Its secret is stored as a hash only. public_id is what the host sees and removes.
  CREATE TABLE devices (
    hash TEXT PRIMARY KEY,
    public_id TEXT NOT NULL UNIQUE,
    household TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    host INTEGER NOT NULL CHECK (host IN (0, 1)),
    label TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX devices_household ON devices(household);

  -- Codes that let a device into a household. Each of them works once.
  CREATE TABLE codes (
    hash TEXT PRIMARY KEY,
    household TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    host INTEGER NOT NULL CHECK (host IN (0, 1)),
    expires_at INTEGER
  ) STRICT;

  -- The world as it was after the deed "seq". Later deeds are in the table below and are done again at the start.
  CREATE TABLE worlds (
    household TEXT PRIMARY KEY REFERENCES households(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    world TEXT NOT NULL,
    -- The rules and the content it was played with.
    version TEXT NOT NULL,
    -- Goes up whenever the world is exchanged as a whole, so that a running server notices.
    epoch INTEGER NOT NULL
  ) STRICT;

  -- The logbook. It says on which day of the game something was done, and not at what time somebody was playing.
  CREATE TABLE deeds (
    household TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    day INTEGER NOT NULL,
    player TEXT NOT NULL,
    action TEXT NOT NULL,
    -- The page it came from and its number there. A deed that arrives twice is done once.
    run TEXT,
    n INTEGER,
    PRIMARY KEY (household, seq)
  ) STRICT, WITHOUT ROWID;

  -- The world as it was, to go back to: every morning, and whenever it changes by anything but a deed.
  CREATE TABLE snapshots (
    household TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    day INTEGER NOT NULL,
    why TEXT NOT NULL CHECK (why IN ('begin', 'night', 'update', 'back', 'brought', 'farewell')),
    version TEXT NOT NULL,
    -- JSON, packed with gzip.
    world BLOB NOT NULL,
    PRIMARY KEY (household, seq)
  ) STRICT;
  `,
  `
  -- Packs that have come to this server after the game, as they were delivered. A world that has one of them needs it for
  -- good, so they lie beside the worlds and not only in the folder in which they came.
  CREATE TABLE packs (
    -- In which order they came. A newer version takes the place of the older one.
    came INTEGER PRIMARY KEY,
    id TEXT NOT NULL UNIQUE,
    version INTEGER NOT NULL,
    -- The sum of all of its files.
    sum TEXT NOT NULL,
    -- The files by their paths, as JSON, packed with gzip.
    files BLOB NOT NULL
  ) STRICT;

  -- A pack that comes to a world is one more occasion.
  CREATE TABLE mornings (
    household TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    day INTEGER NOT NULL,
    why TEXT NOT NULL CHECK (why IN ('begin', 'night', 'update', 'back', 'brought', 'farewell', 'pack')),
    version TEXT NOT NULL,
    world BLOB NOT NULL,
    PRIMARY KEY (household, seq)
  ) STRICT;
  INSERT INTO mornings (household, seq, day, why, version, world)
    SELECT household, seq, day, why, version, world FROM snapshots;
  DROP TABLE snapshots;
  ALTER TABLE mornings RENAME TO snapshots;
  `,
  `
  -- Passkeys of the host. As soon as there is one, nobody is invited or sent away without it, and whoever has it comes
  -- in with any device.
  CREATE TABLE passkeys (
    -- The name the authenticator has given to it.
    id TEXT PRIMARY KEY,
    household TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    public_key BLOB NOT NULL,
    counter INTEGER NOT NULL,
    -- How a browser gets hold of it, as JSON: "usb", "internal" and the like.
    transports TEXT NOT NULL,
    label TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    last_used_at INTEGER
  ) STRICT;
  CREATE INDEX passkeys_household ON passkeys(household);
  -- When somebody has shown a passkey on it the last time.
  ALTER TABLE devices ADD COLUMN confirmed_at INTEGER;
  `,
  `
  -- Those who hand out packs, and what this server has heard from them.
  CREATE TABLE publishers (
    id TEXT PRIMARY KEY,
    -- The latest notice that counted, with every change of the keys that has led there. An older one never counts
    -- again, whoever shows it.
    notice TEXT,
    -- When each address was asked for the last time, and what it said, as JSON.
    asked TEXT NOT NULL,
    -- Packs that did not fit, by the sum of their file, with the game they did not fit and the reasons, as JSON.
    refused TEXT NOT NULL
  ) STRICT;
  `,
];

export function schemaVersion(db: Db): number {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
  return row.user_version;
}

export const LATEST_SCHEMA_VERSION = MIGRATIONS.length;

/** Writes a consistent copy of the running database. Safe while the server is serving requests. */
export function backupTo(db: Db, file: string): void {
  db.prepare('VACUUM INTO ?').run(file);
}

export function backupName(prefix: string, now: number): string {
  const stamp = new Date(now)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  return `${prefix}-${stamp}.sqlite`;
}

/**
 * Applies pending migrations. If the database already holds data, a backup is written first,
 * because migrations only go forward. The list is a parameter so tests can simulate a later release.
 */
export function migrate(
  db: Db,
  options: { backupDir?: string; now?: number; migrations?: readonly string[] } = {},
): { from: number; to: number; backup: string | null } {
  const migrations = options.migrations ?? MIGRATIONS;
  const from = schemaVersion(db);
  if (from > migrations.length) {
    throw new Error(
      `The database has schema version ${from}, this release only knows ${migrations.length}. Use a newer image.`,
    );
  }
  let backup: string | null = null;
  if (from > 0 && from < migrations.length && options.backupDir) {
    mkdirSync(options.backupDir, { recursive: true });
    backup = join(options.backupDir, backupName(`before-schema-${from + 1}`, options.now ?? Date.now()));
    backupTo(db, backup);
  }
  migrations.slice(from).forEach((sql, index) => {
    tx(db, () => {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${from + index + 1}`);
    });
  });
  return { from, to: migrations.length, backup };
}
