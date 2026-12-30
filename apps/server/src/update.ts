import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { backupName, backupTo, type Db } from './db.ts';
import type { Library } from './library.ts';
import * as store from './store.ts';
import type { Tables } from './tables.ts';

const PREFIX = 'before-update';
/** So many copies from before an update are kept. */
export const KEPT = 5;

/** The rules and the content that a household plays with from now on, or null if one of its packs cannot be read. */
function versionFor(library: Library, db: Db, household: string): string | null {
  try {
    return library.volumeFor(library.withGifts(store.packsOf(db, household) ?? [])).version;
  } catch {
    return null;
  }
}

/**
 * Brings every world that was played with other rules or another content up to date. If that goes wrong, it does so now
 * and not when the first child comes home from school.
 *
 * Everything is kept in a file as it was, because an older version of the game may not understand what a newer one has
 * written. Whoever wants to go back to the older one needs this file.
 */
export function update(
  db: Db,
  library: Library,
  tables: Tables,
  folder: string,
  now: number,
): { worlds: number; backup: string } | null {
  const old = store.listVersions(db).filter(({ household, version }) => {
    const now = versionFor(library, db, household);
    return now !== null && now !== version;
  });
  if (!old.length) return null;
  mkdirSync(folder, { recursive: true });
  const backup = join(folder, backupName(PREFIX, now));
  backupTo(db, backup);
  const copies = readdirSync(folder).filter((name) => name.startsWith(`${PREFIX}-`));
  for (const name of copies.toSorted().slice(0, -KEPT)) rmSync(join(folder, name));
  for (const { household } of old) tables.visit(household);
  return { worlds: old.length, backup };
}
