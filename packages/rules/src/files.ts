import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { Catalogue } from './catalogue.ts';
import { check } from './check.ts';
import * as schemas from './schemas.ts';

/** Reads the content folder and refuses it as a whole if anything in it is wrong. Only for Node. */
export function readContent(folder: string): Catalogue {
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
  const content: Catalogue = {
    goods: one(schemas.goodSchema, 'goods.json', 'flowers.json'),
    crops: one(schemas.cropSchema, 'crops.json'),
    crafts: one(schemas.craftSchema, 'crafts.json'),
    shop: one(schemas.wareSchema, 'shop.json', 'looks.json'),
    houses: one(schemas.modelSchema, 'houses.json'),
    islands: many(schemas.islandSchema, 'islands'),
    cast: many(schemas.characterSchema, 'cast'),
    homes: many(schemas.homeSchema, 'homes'),
    quests: many(schemas.questSchema, 'quests'),
    chats: many(schemas.chatSchema, 'chats'),
    building: parse(schemas.buildingSchema, 'building.json'),
    garden: parse(schemas.gardenSchema, 'garden.json'),
    kitchen: parse(schemas.kitchenSchema, 'kitchen.json'),
    feasts: parse(schemas.feastsSchema, 'feasts.json'),
    gallery: parse(schemas.gallerySchema, 'gallery.json'),
    outdoors: parse(schemas.outdoorsSchema, 'outdoors.json'),
    sea: parse(schemas.seaSchema, 'sea.json'),
    calendar: parse(schemas.calendarSchema, 'calendar.json'),
    start: parse(schemas.startSchema, 'start.json'),
  };
  const problems = check(content);
  if (problems.length)
    throw new Error(`The content does not fit together.\n${problems.map((p) => `- ${p}`).join('\n')}`);
  return content;
}
