import { gunzipSync, gzipSync } from 'node:zlib';
import type { About, DeviceCard, Hour, PasskeyCard, PlayerCard } from '@wimpelbucht/protocol';
import { type Action, type Catalogue, type Files, replay, type World } from '@wimpelbucht/rules';
import { type Db, tx } from './db.ts';
import { humanCode, normalizeCode, randomId, randomToken, sha256 } from './secrets.ts';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const CODE_TTL = 15 * MINUTE;
export const DEVICE_TTL = 400 * DAY;
/** So long the host may go on after having shown a passkey. */
export const CONFIRMED_TTL = 15 * MINUTE;
/** How many days of the game one can go back. The logbook reaches as far. */
export const NIGHTS_KEPT = 60;

/* ------------------------------------------------------------------ households */

export interface HouseholdRow {
  id: string;
  name: string;
}

export function createHousehold(db: Db, name: string, now: number): string {
  const id = randomId();
  db.prepare('INSERT INTO households (id, name, created_at) VALUES (?, ?, ?)').run(id, name, now);
  return id;
}

export function listHouseholds(db: Db): (HouseholdRow & { players: number; devices: number; day: number | null })[] {
  return db
    .prepare(
      `SELECT h.id, h.name,
         (SELECT COUNT(*) FROM players p WHERE p.household = h.id) AS players,
         (SELECT COUNT(*) FROM devices d WHERE d.household = h.id) AS devices,
         (SELECT world ->> '$.day' FROM worlds w WHERE w.household = h.id) AS day
       FROM households h ORDER BY h.created_at, h.name`,
    )
    .all() as unknown as (HouseholdRow & { players: number; devices: number; day: number | null })[];
}

/* ------------------------------------------------------------------ codes and devices */

const codeHash = (code: string) => sha256(`code:${normalizeCode(code)}`);

/** ttl null: the code is good until it is used or replaced. */
export function createCode(db: Db, household: string, host: boolean, ttl: number | null, now: number): string {
  const code = humanCode(host ? 3 : 2);
  db.prepare('INSERT INTO codes (hash, household, host, expires_at) VALUES (?, ?, ?, ?)').run(
    codeHash(code),
    household,
    host ? 1 : 0,
    ttl === null ? null : now + ttl,
  );
  return code;
}

/**
 * As long as no device belongs to the only household there is, every start prints a fresh code and forgets the older
 * ones. Returns null once somebody has moved in.
 */
export function issueFirstCode(db: Db, now: number): string | null {
  return tx(db, () => {
    const [first, ...others] = listHouseholds(db);
    if (others.length || first?.devices) return null;
    const household = first?.id ?? createHousehold(db, 'home', now);
    db.prepare('DELETE FROM codes WHERE household = ?').run(household);
    return createCode(db, household, true, null, now);
  });
}

export interface Device {
  hash: string;
  id: string;
  household: string;
  host: boolean;
  /** When a passkey has been shown on it the last time. */
  confirmed: number | null;
}

/** What a code is good for, without using it up. */
export function lookUpCode(db: Db, code: string, now: number): { household: string; host: boolean } | null {
  const row = db
    .prepare('SELECT household, host FROM codes WHERE hash = ? AND (expires_at IS NULL OR expires_at > ?)')
    .get(codeHash(code), now) as { household: string; host: number } | undefined;
  return row ? { household: row.household, host: row.host === 1 } : null;
}

/** Uses up a code and returns the secret of the new device, or null if there is no such code. */
export function pairDevice(db: Db, code: string, label: string, now: number): string | null {
  return tx(db, () => {
    const row = db
      .prepare('DELETE FROM codes WHERE hash = ? AND (expires_at IS NULL OR expires_at > ?) RETURNING household, host')
      .get(codeHash(code), now) as { household: string; host: number } | undefined;
    return row ? addDevice(db, { household: row.household, host: row.host === 1, label, confirmed: null }, now) : null;
  });
}

/** Lets a device in and returns its secret. */
export function addDevice(
  db: Db,
  { household, host, label, confirmed }: Pick<Device, 'household' | 'host' | 'confirmed'> & { label: string },
  now: number,
): string {
  const secret = randomToken();
  db.prepare(
    `INSERT INTO devices (hash, public_id, household, host, label, created_at, last_seen_at, expires_at, confirmed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(sha256(secret), randomId(), household, host ? 1 : 0, label, now, now, now + DEVICE_TTL, confirmed);
  return secret;
}

/** Devices stay for good as long as they are used. The last-seen time moves at most once an hour to spare writes. */
export function useDevice(db: Db, secret: string, now: number): Device | null {
  const hash = sha256(secret);
  const row = db
    .prepare(
      'SELECT public_id, household, host, last_seen_at, confirmed_at FROM devices WHERE hash = ? AND expires_at > ?',
    )
    .get(hash, now) as
    | { public_id: string; household: string; host: number; last_seen_at: number; confirmed_at: number | null }
    | undefined;
  if (!row) return null;
  if (now - row.last_seen_at > 60 * MINUTE)
    db.prepare('UPDATE devices SET last_seen_at = ?, expires_at = ? WHERE hash = ?').run(now, now + DEVICE_TTL, hash);
  return { hash, id: row.public_id, household: row.household, host: row.host === 1, confirmed: row.confirmed_at };
}

const dayOf = (time: number): string => new Date(time).toISOString().slice(0, 10);

export function listDevices(db: Db, household: string, own: string, now: number): DeviceCard[] {
  const rows = db
    .prepare(
      `SELECT public_id, host, label, last_seen_at FROM devices WHERE household = ? AND expires_at > ?
       ORDER BY created_at`,
    )
    .all(household, now) as { public_id: string; host: number; label: string; last_seen_at: number }[];
  return rows.map((row) => ({
    id: row.public_id,
    label: row.label,
    host: row.host === 1,
    own: row.public_id === own,
    seen: dayOf(row.last_seen_at),
  }));
}

export function removeDevice(db: Db, household: string, id: string): boolean {
  return db.prepare('DELETE FROM devices WHERE household = ? AND public_id = ?').run(household, id).changes > 0;
}

/** Somebody has shown a passkey on it. */
export function confirmDevice(db: Db, { hash }: Device, now: number): void {
  db.prepare('UPDATE devices SET confirmed_at = ? WHERE hash = ?').run(now, hash);
}

export function purgeExpired(db: Db, now: number): void {
  db.prepare('DELETE FROM codes WHERE expires_at IS NOT NULL AND expires_at <= ?').run(now);
  db.prepare('DELETE FROM devices WHERE expires_at <= ?').run(now);
}

/* ------------------------------------------------------------------ passkeys */

export interface Passkey {
  id: string;
  household: string;
  publicKey: Uint8Array;
  counter: number;
  transports: string[];
}
type PasskeyRow = { id: string; household: string; public_key: Uint8Array; counter: number; transports: string };
const PASSKEY = 'SELECT id, household, public_key, counter, transports FROM passkeys';
const passkeyOf = ({ public_key: publicKey, transports, ...row }: PasskeyRow): Passkey => ({
  ...row,
  publicKey,
  transports: JSON.parse(transports) as string[],
});

export function addPasskey(
  db: Db,
  { id, household, publicKey, counter, transports }: Passkey,
  label: string,
  now: number,
): void {
  db.prepare(
    `INSERT INTO passkeys (id, household, public_key, counter, transports, label, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, household, publicKey, counter, JSON.stringify(transports), label, now);
}

export function findPasskey(db: Db, id: string): Passkey | null {
  const row = db.prepare(`${PASSKEY} WHERE id = ?`).get(id) as PasskeyRow | undefined;
  return row ? passkeyOf(row) : null;
}
export const passkeysOf = (db: Db, household: string): Passkey[] =>
  (db.prepare(`${PASSKEY} WHERE household = ? ORDER BY created_at, rowid`).all(household) as PasskeyRow[]).map(
    passkeyOf,
  );
export const isAnyPasskey = (db: Db): boolean => db.prepare('SELECT 1 FROM passkeys LIMIT 1').get() !== undefined;

export function listPasskeys(db: Db, household: string): PasskeyCard[] {
  const rows = db
    .prepare('SELECT id, label, created_at, last_used_at FROM passkeys WHERE household = ? ORDER BY created_at, rowid')
    .all(household) as { id: string; label: string; created_at: number; last_used_at: number | null }[];
  return rows.map(({ id, label, created_at: made, last_used_at: used }) => ({
    id,
    label,
    made: dayOf(made),
    used: used === null ? null : dayOf(used),
  }));
}

/** counter: how often it has been used, as the authenticator counts. Many of them always say 0. */
export function usePasskey(db: Db, id: string, counter: number, now: number): void {
  db.prepare('UPDATE passkeys SET counter = ?, last_used_at = ? WHERE id = ?').run(counter, now, id);
}
/** id null: all of them. Returns how many there were. */
export function removePasskeys(db: Db, household: string, id: string | null): number {
  return Number(
    db.prepare('DELETE FROM passkeys WHERE household = ?1 AND (?2 IS NULL OR id = ?2)').run(household, id).changes,
  );
}

/* ------------------------------------------------------------------ players */

export interface PlayerRow {
  id: string;
  about: About | null;
  notes: string | null;
}

export function listPlayers(db: Db, household: string): PlayerRow[] {
  const rows = db
    .prepare('SELECT id, about, notes FROM players WHERE household = ? ORDER BY created_at, rowid')
    .all(household) as { id: string; about: string | null; notes: string | null }[];
  return rows.map((row) => ({ ...row, about: row.about === null ? null : (JSON.parse(row.about) as About) }));
}

export const cardsOf = (players: PlayerRow[], isOn: (id: string) => boolean): PlayerCard[] =>
  players.map(({ id, about }) => ({ id, about, on: isOn(id) }));

/** Returns null if there is no room for anybody else. */
export function createPlayer(db: Db, household: string, room: number, now: number): string | null {
  return tx(db, () => {
    if (listPlayers(db, household).length >= room) return null;
    // It becomes a key of the world, so it must not look like a number.
    const id = `p${randomId()}`;
    db.prepare('INSERT INTO players (id, household, created_at) VALUES (?, ?, ?)').run(id, household, now);
    return id;
  });
}

/** Somebody who has lived elsewhere before, with the id they had there. */
export function moveIn(db: Db, household: string, { id, about, notes }: Required<PlayerRow>, now: number): void {
  db.prepare('INSERT INTO players (id, household, about, notes, created_at) VALUES (?, ?, ?, ?, ?)').run(
    id,
    household,
    JSON.stringify(about),
    notes,
    now,
  );
}

export function removePlayer(db: Db, household: string, id: string): boolean {
  return db.prepare('DELETE FROM players WHERE household = ? AND id = ?').run(household, id).changes > 0;
}

export function saveAbout(db: Db, household: string, id: string, about: About): void {
  db.prepare('UPDATE players SET about = ? WHERE household = ? AND id = ?').run(JSON.stringify(about), household, id);
}
export function saveNotes(db: Db, household: string, id: string, notes: string): void {
  db.prepare('UPDATE players SET notes = ? WHERE household = ? AND id = ?').run(notes, household, id);
}

/* ------------------------------------------------------------------ packs */

/** A pack that has come to this server after the game. */
export interface PackRow {
  id: string;
  version: number;
  /** The sum of all of its files. */
  sum: string;
}

/** In the order in which they came. */
export const listPacks = (db: Db): PackRow[] =>
  db.prepare('SELECT id, version, sum FROM packs ORDER BY came').all() as unknown as PackRow[];

export function readPack(db: Db, id: string): Files {
  const { files } = db.prepare('SELECT files FROM packs WHERE id = ?').get(id) as { files: Uint8Array };
  return JSON.parse(gunzipSync(files).toString('utf8')) as Files;
}

/** Whatever version of it was there before gives way, and it keeps the place of that one. */
export function keepPack(db: Db, { id, version, sum }: PackRow, files: Files): void {
  db.prepare(
    `INSERT INTO packs (id, version, sum, files) VALUES (?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET version = excluded.version, sum = excluded.sum, files = excluded.files`,
  ).run(id, version, sum, gzipSync(JSON.stringify(files)));
}

/** What the server has heard from somebody who hands out packs. */
export interface PublisherRow {
  /** The latest notice that counted, with every change of the keys that has led there. */
  notice: string | null;
  /** By address: when it was asked for the last time, and what it said. */
  asked: Record<string, { at: number; said: string; isGood: boolean }>;
  /** By the sum of a file: a pack that did not fit, which game it did not fit, and why. */
  refused: Record<string, { game: string; problems: string[] }>;
}
export function readPublisher(db: Db, id: string): PublisherRow {
  const row = db.prepare('SELECT notice, asked, refused FROM publishers WHERE id = ?').get(id) as
    | Record<'notice' | 'asked' | 'refused', string>
    | undefined;
  if (!row) return { notice: null, asked: {}, refused: {} };
  return { notice: row.notice, asked: JSON.parse(row.asked), refused: JSON.parse(row.refused) };
}
export function keepPublisher(db: Db, id: string, { notice, asked, refused }: PublisherRow): void {
  db.prepare('INSERT OR REPLACE INTO publishers (id, notice, asked, refused) VALUES (?, ?, ?, ?)').run(
    id,
    notice,
    JSON.stringify(asked),
    JSON.stringify(refused),
  );
}

/* ------------------------------------------------------------------ worlds */

export interface WorldRow {
  seq: number;
  world: World;
  version: string;
  epoch: number;
}
export interface DeedRow {
  seq: number;
  by: string;
  action: Action;
  run: string | null;
  n: number | null;
}
export type Occasion = 'begin' | 'night' | 'update' | 'back' | 'brought' | 'farewell' | 'pack';

export function readWorld(db: Db, household: string): WorldRow | null {
  const row = db.prepare('SELECT seq, world, version, epoch FROM worlds WHERE household = ?').get(household) as
    | { seq: number; world: string; version: string; epoch: number }
    | undefined;
  return row ? { ...row, world: withPacks(JSON.parse(row.world) as World) } : null;
}
/** A world from before there were packs does not say that it has none. */
const withPacks = (world: World): World => ({ ...world, packs: world.packs ?? [] });

/** What a world says about packs, or null if there is no world yet. Reading all of it would take a while. */
export function claimsOf(db: Db, household: string): Pick<World, 'packs' | 'charts'> | null {
  const row = db
    .prepare("SELECT world ->> '$.packs' AS packs, world ->> '$.charts' AS charts FROM worlds WHERE household = ?")
    .get(household) as { packs: string | null; charts: string | null } | undefined;
  return row ? { packs: JSON.parse(row.packs ?? '[]'), charts: JSON.parse(row.charts ?? '{}') } : null;
}

/** How late it is in a world in which nobody plays right now, or null if there is none yet. */
export function hourOf(db: Db, household: string): Hour | null {
  const row = db
    .prepare(
      "SELECT world ->> '$.seed' AS seed, world ->> '$.day' AS day, world ->> '$.time' AS time FROM worlds WHERE household = ?",
    )
    .get(household) as { seed: number; day: number; time: number } | undefined;
  return row ? { ...row } : null;
}

/**
 * The world after everything in the logbook. The last deeds may not have made it into the table of worlds.
 * contentFor: what one plays with who has these packs.
 */
export function presentWorld(
  db: Db,
  household: string,
  contentFor: (packs: readonly string[]) => Catalogue,
): (WorldRow & { dropped: number }) | null {
  const row = readWorld(db, household);
  if (!row) return null;
  const tail = deedsAfter(db, household, row.seq);
  const { world, dropped } = replay(contentFor(row.world.packs), row.world, tail);
  return { ...row, world, seq: tail.at(-1)?.seq ?? row.seq, dropped: dropped.length };
}

/** The rules and the content every world was played with last. */
export const listVersions = (db: Db): { household: string; version: string }[] =>
  db.prepare('SELECT household, version FROM worlds').all() as { household: string; version: string }[];

export const epochOf = (db: Db, household: string): number =>
  (db.prepare('SELECT epoch FROM worlds WHERE household = ?').get(household) as { epoch: number } | undefined)?.epoch ??
  -1;

export function deedsAfter(db: Db, household: string, seq: number): DeedRow[] {
  const rows = db
    .prepare('SELECT seq, player, action, run, n FROM deeds WHERE household = ? AND seq > ? ORDER BY seq')
    .all(household, seq) as { seq: number; player: string; action: string; run: string | null; n: number | null }[];
  return rows.map(({ player, action, ...row }) => ({ ...row, by: player, action: JSON.parse(action) as Action }));
}

export function writeDeed(db: Db, household: string, day: number, deed: DeedRow): void {
  db.prepare('INSERT INTO deeds (household, seq, day, player, action, run, n) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    household,
    deed.seq,
    day,
    deed.by,
    JSON.stringify(deed.action),
    deed.run,
    deed.n,
  );
}

/** The highest number a page has got through with. After a restart only the logbook knows it. */
export function lastOf(db: Db, household: string, by: string, run: string): number {
  const row = db
    .prepare('SELECT MAX(n) AS n FROM deeds WHERE household = ? AND player = ? AND run = ?')
    .get(household, by, run) as { n: number | null };
  return row.n ?? 0;
}

/** Keeps the world as it is after a deed. Returns false if somebody has exchanged it in the meantime. */
export function saveWorld(db: Db, household: string, seq: number, world: string, epoch: number): boolean {
  return (
    db
      .prepare('UPDATE worlds SET seq = ?, world = ? WHERE household = ? AND epoch = ?')
      .run(seq, world, household, epoch).changes > 0
  );
}

/** Puts another world in the place of the present one. The logbook goes on after it. */
export function exchangeWorld(
  db: Db,
  household: string,
  { seq, world, version }: { seq: number; world: World; version: string },
  why: Occasion,
): void {
  db.prepare(
    `INSERT INTO worlds (household, seq, world, version, epoch) VALUES (?, ?, ?, ?, 0)
     ON CONFLICT (household) DO UPDATE SET seq = excluded.seq, world = excluded.world, version = excluded.version,
       epoch = epoch + 1`,
  ).run(household, seq, JSON.stringify(world), version);
  writeSnapshot(db, household, { seq, world, version }, why);
}

export function writeSnapshot(
  db: Db,
  household: string,
  { seq, world, version }: { seq: number; world: World; version: string },
  why: Occasion,
): void {
  db.prepare(
    'INSERT OR REPLACE INTO snapshots (household, seq, day, why, version, world) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(household, seq, world.day, why, version, gzipSync(JSON.stringify(world)));
}

export interface SnapshotRow {
  seq: number;
  day: number;
  why: Occasion;
}

/** The latest first. */
export const listSnapshots = (db: Db, household: string): SnapshotRow[] =>
  db
    .prepare('SELECT seq, day, why FROM snapshots WHERE household = ? ORDER BY seq DESC')
    .all(household) as unknown as SnapshotRow[];

export function readSnapshot(db: Db, household: string, seq: number): World | null {
  const row = db.prepare('SELECT world FROM snapshots WHERE household = ? AND seq = ?').get(household, seq) as
    | { world: Uint8Array }
    | undefined;
  return row ? withPacks(JSON.parse(gunzipSync(row.world).toString('utf8')) as World) : null;
}

/** What is older than anybody can go back to. */
export function forgetOldDays(db: Db, household: string, today: number): void {
  const first = today - NIGHTS_KEPT;
  db.prepare('DELETE FROM snapshots WHERE household = ? AND day < ?').run(household, first);
  db.prepare('DELETE FROM deeds WHERE household = ? AND day < ?').run(household, first);
}

/** The number of the last thing that has happened, deed or not. */
export function lastSeq(db: Db, household: string): number {
  const row = db
    .prepare(
      `SELECT MAX(seq) AS seq FROM (
         SELECT seq FROM worlds WHERE household = ?1 UNION ALL
         SELECT MAX(seq) FROM deeds WHERE household = ?1 UNION ALL
         SELECT MAX(seq) FROM snapshots WHERE household = ?1)`,
    )
    .get(household) as { seq: number | null };
  return row.seq ?? 0;
}
