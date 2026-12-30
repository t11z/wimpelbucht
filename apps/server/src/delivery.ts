import { existsSync, readdirSync } from 'node:fs';
import { join as path } from 'node:path';
import { check, join, lost, open, type Pack } from '@wimpelbucht/packs';
import { filesOf } from '@wimpelbucht/packs/files';
import { type Files, check as fits } from '@wimpelbucht/rules';
import type { Db } from './db.ts';
import type { Shelves } from './library.ts';
import { sha256 } from './secrets.ts';
import * as store from './store.ts';

/*
 * How a pack gets onto a server: it comes by itself (postman.ts), or whoever runs the server puts the folder of the pack
 * beside the database. What fits is taken into the database, and from then on nobody needs the folder any more. So a copy
 * of the database holds everything that the worlds in it need, and nobody can take an island away from a world by tidying
 * up.
 */

/** Where packs are put, in the folder with the data. */
export const DELIVERIES = 'packs';

export interface Delivery {
  /** The folder it lies in. */
  folder: string;
  /** Which one it is, as far as one can tell. */
  id: string | null;
  version: number | null;
  /** new: it has come just now. here: it was here before, or a newer version of it is. refused: it does not fit. */
  what: 'new' | 'here' | 'refused';
  problems: string[];
}

/** Takes in what lies in the folder and is not here yet. An empty folder is what remains when somebody tidies up. */
export function takeIn(db: Db, shelves: Shelves, folder: string): Delivery[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(({ name }) => name)
    .sort()
    .flatMap((name) => {
      const found = accept(db, shelves, path(folder, name));
      return found ? [{ folder: name, ...found }] : [];
    });
}

function accept(db: Db, shelves: Shelves, folder: string): Omit<Delivery, 'folder'> | null {
  let files: Files;
  try {
    files = filesOf(folder);
  } catch (error) {
    return { id: null, version: null, what: 'refused', problems: [closed(error) ?? (error as Error).message] };
  }
  return Object.keys(files).length ? letIn(db, shelves, files) : null;
}

/** Looks whether a pack fits the game and everything else that is here, and keeps it if it does. */
export function letIn(db: Db, shelves: Shelves, files: Files): Omit<Delivery, 'folder'> {
  const sum = sumOf(files);
  const same = shelves.kept.find((one) => one.sum === sum);
  if (same) return { id: same.id, version: same.version, what: 'here', problems: [] };
  const { pack, problems } = open(files);
  if (!pack) return { id: null, version: null, what: 'refused', problems };
  const { id, version } = pack.about;
  const before = shelves.kept.find((one) => one.id === id);
  if (before && before.version > version) return { id, version, what: 'here', problems: [] };
  const wrong = [
    ...check(shelves.game, pack, shelves.besides(id)),
    ...(before?.pack ? lost(before.pack, pack) : []),
    ...quarrels(shelves, pack),
  ];
  if (wrong.length) return { id, version, what: 'refused', problems: wrong };
  store.keepPack(db, { id, version, sum }, files);
  shelves.look();
  return { id, version, what: 'new', problems: [] };
}

/** What is copied into a container belongs to somebody else there, so it has to be readable for everybody. */
const closed = (error: unknown): string | null =>
  (error as NodeJS.ErrnoException).code === 'EACCES'
    ? 'the server may not read it. Let everybody read the folder (chmod -R a+rX), and put it there again'
    : null;

/** What is wrong if a world has this pack and all others that are here. No two islands may lie in the same place. */
function quarrels({ game, kept }: Shelves, pack: Pack): string[] {
  const others = kept.flatMap((one) => (one.pack && one.id !== pack.about.id ? [one.pack] : []));
  if (!others.length) return [];
  const alone = new Set(problemsOf(() => join(game, [pack])));
  return problemsOf(() => join(game, [...others, pack]))
    .filter((problem) => !alone.has(problem))
    .map((problem) => `with the other packs: ${problem}`);
}
function problemsOf(make: () => Parameters<typeof fits>[0]): string[] {
  try {
    return fits(make());
  } catch (error) {
    return [(error as Error).message];
  }
}

/** The same for the same files, in whatever order the disk names them. */
const sumOf = (files: Files): string =>
  sha256(JSON.stringify(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)))).slice(0, 24);
