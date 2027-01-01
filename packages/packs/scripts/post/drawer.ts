import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Catalogue, Files } from '@wimpelbucht/rules';
import { filesOf } from '../../src/files.ts';
import { checkAll, lost, open, type Pack } from '../../src/index.ts';
import {
  type Approval,
  fileOf,
  type List,
  NOTICE,
  type Notice,
  type Parcel,
  type Publisher,
  type Read,
  read,
  type Signed,
  textOfList,
  unwrap,
  wrap,
} from '../../src/post.ts';

/*
 * A folder that somebody hands out packs from. In packs/ lie the packs as they are worked on, a folder for each. In post/
 * lies what hangs out at the addresses: the notice, and every pack in one file.
 */

const [PACKS, POST] = ['packs', 'post'];

/** What there is to check a pack against: the game, and the packs that ship with it. */
export interface Game {
  content: Catalogue;
  ships: readonly Pack[];
}
/** One pack that goes out, new or in a newer version. */
export interface Step {
  parcel: Parcel;
  bytes: Buffer;
  files: Files;
  /** What has gone out before. */
  before: { version: number; files: Files } | null;
}
export interface Plan {
  steps: Step[];
  /** These are as they were. */
  same: Parcel[];
  problems: string[];
}

/** What hangs out now, or null before the very first time. */
export function lastOf(folder: string, { trust }: Publisher): Read | null {
  const file = join(folder, POST, NOTICE);
  return existsSync(file) ? read(readFileSync(file, 'utf8'), trust) : null;
}

/** What is different from the last time, and what is wrong with it. without: packs that nobody shall get any more. */
export function planOf(folder: string, last: Read | null, game: Game, without: readonly string[] = []): Plan {
  const problems: string[] = [];
  const [steps, same]: [Step[], Parcel[]] = [[], []];
  const packs: Pack[] = [];
  const before = new Map(last?.list.packs.map((parcel) => [parcel.id, parcel]));
  for (const name of foldersIn(join(folder, PACKS))) {
    if (without.includes(name)) continue;
    const files = filesOf(join(folder, PACKS, name));
    const { pack, problems: wrong } = open(files);
    if (!pack) {
      problems.push(...wrong.map((problem) => `${name}, ${problem}`));
      continue;
    }
    const { id } = pack.about;
    if (id !== name) problems.push(`${name}: the pack in this folder is called "${id}"`);
    packs.push(pack);
    const old = before.get(id);
    before.delete(id);
    const sent = old && sentIn(folder, old);
    if (old && isSame(sent, files)) {
      same.push(old);
      continue;
    }
    const known = sent && open(sent).pack;
    if (known) problems.push(...lost(known, pack).map((problem) => `${id}: ${problem}`));
    const { bytes, parcel } = wrap(files, pack.about);
    steps.push({ bytes, parcel, files, before: old && sent ? { version: old.version, files: sent } : null });
  }
  for (const id of before.keys())
    if (!without.includes(id)) problems.push(`${id}: it is on the last list, and there is no folder for it any more`);
  problems.push(...checkAll(game.content, packs, game.ships));
  return { steps, same, problems };
}
/** The files of a pack as they have gone out. */
function sentIn(folder: string, parcel: Parcel): Files {
  const file = join(POST, fileOf(parcel));
  try {
    return unwrap(readFileSync(join(folder, file)), parcel);
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`);
  }
}
const foldersIn = (folder: string): string[] =>
  existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? [entry.name] : []))
    : [];
function isSame(a: Files | undefined, b: Files): boolean {
  if (!a) return false;
  const paths = Object.keys(a);
  return paths.length === Object.keys(b).length && paths.every((path) => a[path] === b[path]);
}

/** The list that comes next. */
export const nextList = (last: Read | null, { addresses }: Publisher, packs: readonly Parcel[], now: Date): List => ({
  what: 'packs',
  number: (last?.list.number ?? 0) + 1,
  day: now.toISOString().slice(0, 10),
  addresses: [...addresses],
  packs: packs.toSorted((a, b) => (a.id < b.id ? -1 : 1)),
});

/** Asks somebody with a key to approve these words. */
export type Ask = (text: string) => Approval;

/**
 * Hangs out another notice. The packs come first, so that at no moment a notice names a file that is not there. Whatever
 * a server would not believe is not written at all.
 */
export function hangOut(
  folder: string,
  { trust }: Publisher,
  notice: Notice,
  parcels: readonly Pick<Step, 'parcel' | 'bytes'>[] = [],
): Read {
  const text = `${JSON.stringify(notice, null, 2)}\n`;
  const done = read(text, trust);
  const post = join(folder, POST);
  mkdirSync(post, { recursive: true });
  for (const { parcel, bytes } of parcels) writeFileSync(join(post, fileOf(parcel)), bytes);
  writeFileSync(join(post, `.${NOTICE}`), text);
  renameSync(join(post, `.${NOTICE}`), join(post, NOTICE));
  return done;
}

export const approved = (list: List, ask: Ask): Signed => {
  const text = textOfList(list);
  return { text, approvals: [ask(text)] };
};
