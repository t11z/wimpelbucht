import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { z } from 'zod';
import { additionsIn, type Files, merge, Reader } from './additions.ts';
import type { Catalogue } from './catalogue.ts';
import { check } from './check.ts';
import * as schemas from './schemas.ts';

/** All files of a folder by their path, except for these and everything in them. Only for Node. */
export function filesOf(folder: string, { without = [], most = Number.POSITIVE_INFINITY }: Sieve = {}): Files {
  const out: Record<string, string> = {};
  const walk = (at: string): void => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const file = join(at, entry.name);
      const path = relative(folder, file).split(sep).join('/');
      if (without.includes(path) || entry.name.startsWith('.')) continue;
      // Nothing leads out of the folder.
      if (entry.isSymbolicLink()) throw new Error(`${path} is a link.`);
      if (entry.isDirectory()) walk(file);
      else if (statSync(file).size > most) throw new Error(`${path} is too large.`);
      // Git may have written other line ends on Windows. That does not make it another file.
      else out[path] = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
    }
  };
  walk(folder);
  return out;
}
export interface Sieve {
  without?: readonly string[];
  /** Bytes that one file may have. */
  most?: number;
}

/** The packs that ship with the game: every folder in here is one of them. They come in the order of their names. */
export const shippedIn = (packs: string): string[] =>
  existsSync(packs)
    ? readdirSync(packs, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => name)
        .sort()
    : [];

/**
 * The game as it is, which is its own content and that of the packs that ship with it. Nobody has checked yet whether
 * all of it fits together. "except" leaves one of the packs out.
 */
export function gather(folder: string, packs: string, except?: string): Catalogue {
  const parts = shippedIn(packs).filter((name) => name !== except);
  const adds = parts.map((name) => {
    // What it looks like is for the picture.
    const reader = new Reader(filesOf(join(packs, name), { without: ['art', 'workshop', 'pack.json', 'LICENSE.md'] }));
    const added = additionsIn(reader);
    const wrong = [...reader.problems, ...reader.strangers.map((path) => `${path}: nobody knows what this is`)];
    if (wrong.length) throw new Error(`Pack "${name}"\n${wrong.map((problem) => `- ${problem}`).join('\n')}`);
    return added;
  });
  return merge(own(folder), adds);
}

/** Reads the content of the game and refuses it as a whole if anything in it is wrong. */
export function readContent(folder: string, packs: string): Catalogue {
  const content = gather(folder, packs);
  const problems = check(content);
  if (problems.length)
    throw new Error(`The content does not fit together.\n${problems.map((p) => `- ${p}`).join('\n')}`);
  return content;
}

/** What stands in content/ alone. It relies on the packs, so by itself it does not fit together. */
function own(folder: string): Catalogue {
  const parse = <T extends z.ZodType>(schema: T, path: string): z.output<T> => {
    const result = schema.safeParse(JSON.parse(readFileSync(join(folder, path), 'utf8')));
    if (!result.success) throw new Error(`${path}\n${z.prettifyError(result.error)}`);
    return result.data;
  };
  const table = <T extends { id: string }>(list: readonly T[], where: string): Record<string, T> => {
    const out: Record<string, T> = {};
    for (const entry of list) {
      if (out[entry.id]) throw new Error(`${where}: "${entry.id}" is there twice.`);
      out[entry.id] = entry;
    }
    return out;
  };
  const one = <T extends z.ZodType<{ id: string }>>(schema: T, ...paths: string[]) =>
    table(
      paths.flatMap((path) => parse(z.array(schema), path) as z.output<T>[]),
      paths.join(' and '),
    );
  /** One file for each entry, named after it. */
  const many = <T extends z.ZodType<{ id: string }>>(schema: T, path: string) => {
    const files = readdirSync(join(folder, path)).filter((file) => file.endsWith('.json'));
    const list = files.sort().map((file) => {
      const entry = parse(schema, join(path, file));
      if (`${entry.id}.json` !== file) throw new Error(`${join(path, file)}: the id is "${entry.id}".`);
      return entry;
    });
    return table(list, path);
  };
  return {
    goods: one(schemas.goodSchema, 'goods.json', 'flowers.json'),
    crops: one(schemas.cropSchema, 'crops.json'),
    crafts: one(schemas.craftSchema, 'crafts.json'),
    shop: one(schemas.wareSchema, 'shop.json', 'looks.json'),
    houses: one(schemas.modelSchema, 'houses.json'),
    islands: many(schemas.islandSchema, 'islands'),
    cast: many(schemas.characterSchema, 'cast'),
    homes: many(schemas.homeSchema, 'homes'),
    moved: {},
    quests: existsSync(join(folder, 'quests')) ? many(schemas.questSchema, 'quests') : {},
    chats: many(schemas.chatSchema, 'chats'),
    building: parse(schemas.buildingSchema, 'building.json'),
    garden: parse(schemas.gardenSchema, 'garden.json'),
    kitchen: parse(schemas.kitchenSchema, 'kitchen.json'),
    feasts: parse(schemas.feastsSchema, 'feasts.json'),
    gallery: parse(schemas.gallerySchema, 'gallery.json'),
    outdoors: parse(schemas.outdoorsSchema, 'outdoors.json'),
    sea: parse(schemas.seaSchema, 'sea.json'),
    calendar: parse(schemas.calendarSchema, 'calendar.json'),
    charts: [],
    start: parse(schemas.startSchema, 'start.json'),
  };
}
