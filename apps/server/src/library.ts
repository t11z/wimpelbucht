import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { join, open, type Pack } from '@wimpelbucht/packs';
import { readShipped } from '@wimpelbucht/packs/files';
import type { Catalogue } from '@wimpelbucht/rules';
import { readContent } from '@wimpelbucht/rules/files';
import type { Folders } from './config.ts';
import type { Db } from './db.ts';
import { sha256 } from './secrets.ts';
import * as store from './store.ts';

/** What everything in a pack looks like, as it is sent. The rules never see it. */
export interface Looks {
  /** The pack. */
  id: string;
  /** The sum of them. A page keeps them under this name and never has to ask twice. */
  sum: string;
  packed: Buffer;
}

/** All goods, islands and stories a household plays with, in one piece. */
export interface Volume {
  content: Catalogue;
  /** What the packs look like that have come to the household by themselves. The page has all others. */
  looks: readonly Looks[];
  /** The sum of all of this. A page that has loaded another one is an old one. */
  id: string;
  /** The content as it is sent. */
  packed: Buffer;
  /** The content and the rules. A logbook can only be read with the version it was written with. */
  version: string;
}

/** Where the content comes from: the game, and the packs that have come to this server after it. */
export interface Library {
  /** What a world plays with that has these packs, in the order in which they came. */
  volumeFor(packs: readonly string[]): Volume;
  /** These packs, and after them those that everybody gets as soon as they are there, because they have no price. */
  withGifts(packs: readonly string[]): readonly string[];
  /** Has a look at what has come to the server since the last time. */
  look(): void;
}

/** A world has a pack that is not there, or that this version of the game cannot read. */
export class Unreadable extends Error {}

export function bind(content: Catalogue, rules: string, looks: readonly Looks[] = []): Volume {
  const text = JSON.stringify(content);
  const sum = sha256(text).slice(0, 24);
  const id = looks.length ? sha256([sum, ...looks.map((one) => one.sum)].join()).slice(0, 24) : sum;
  return { content, looks, id, packed: gzipSync(text), version: `${rules}.${sum}` };
}

function looksOf({ about, art }: Pack): Looks {
  const text = JSON.stringify({ id: about.id, art });
  return { id: about.id, sum: sha256(text).slice(0, 24), packed: gzipSync(text) };
}

/** A pack that lies in the database, or what is wrong with it if this version of the game cannot read it. */
export type Kept = store.PackRow & ({ pack: Pack; looks: Looks } | { pack: null; problems: string[] });

/** The library of a server. The packs that ship with the game are a part of the game. */
export class Shelves implements Library {
  readonly game: Catalogue;
  readonly #db: Db;
  readonly #rules: string;
  /** Reads the packs that ship with the game, with all their pictures. */
  readonly #ships: () => readonly Pack[];
  #shipped: readonly Pack[] | null = null;
  /** In the order in which they have come to the server. */
  #kept: ReadonlyMap<string, Kept> = new Map();
  readonly #volumes = new Map<string, Volume>();

  constructor(db: Db, game: Catalogue, rules = rulesSum(), ships: () => readonly Pack[] = () => []) {
    this.#db = db;
    this.game = game;
    this.#rules = rules;
    this.#ships = ships;
    this.look();
  }

  get kept(): readonly Kept[] {
    return [...this.#kept.values()];
  }
  /** Every other pack that a world may have besides this one. Only whoever looks at a new pack wants to know. */
  besides(id: string): readonly Pack[] {
    this.#shipped ??= this.#ships();
    return [...this.#shipped, ...this.kept.flatMap(({ id: other, pack }) => (pack && other !== id ? [pack] : []))];
  }

  look(): void {
    const rows = store.listPacks(this.#db);
    const before = this.#kept;
    if (rows.length === before.size && rows.every(({ id, sum }) => before.get(id)?.sum === sum)) return;
    this.#kept = new Map(
      rows.map((row): [string, Kept] => {
        const known = before.get(row.id);
        return [row.id, known?.sum === row.sum ? known : this.#read(row)];
      }),
    );
    this.#volumes.clear();
  }
  #read(row: store.PackRow): Kept {
    const { pack, problems } = open(store.readPack(this.#db, row.id));
    return pack ? { ...row, pack, looks: looksOf(pack) } : { ...row, pack, problems };
  }

  withGifts(packs: readonly string[]): readonly string[] {
    const gifts = this.kept.filter(({ id, pack }) => pack && !pack.about.chart && !packs.includes(id));
    return gifts.length ? [...packs, ...gifts.map(({ id }) => id)] : packs;
  }

  volumeFor(packs: readonly string[]): Volume {
    // Somebody may have typed a command a moment ago.
    if (packs.some((id) => !this.#kept.has(id))) this.look();
    const key = packs.join();
    const there = this.#volumes.get(key);
    if (there) return there;
    const all = packs.map((id) => {
      const kept = this.#kept.get(id);
      if (!kept) throw new Unreadable(`The pack "${id}" is not on this server.`);
      if (!kept.pack) throw new Unreadable(`The pack "${id}" cannot be read: ${kept.problems.join(' ')}`);
      return kept;
    });
    const content = join(
      this.game,
      all.map(({ pack }) => pack),
    );
    const volume = bind(
      content,
      this.#rules,
      all.map(({ looks }) => looks),
    );
    this.#volumes.set(key, volume);
    return volume;
  }
}

export const openLibrary = (db: Db, { contentDir, packsDir }: Folders): Shelves =>
  new Shelves(db, readContent(contentDir, packsDir), rulesSum(), () => readShipped(packsDir));

/** The sum of the rules as they run. Whoever changes a line of them changes it. */
export function rulesSum(): string {
  const folder = dirname(fileURLToPath(import.meta.resolve('@wimpelbucht/rules')));
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.js'));
  return sha256(
    files
      .toSorted()
      .map((file) => readFileSync(path(folder, file), 'utf8'))
      .join('\n'),
  ).slice(0, 12);
}
