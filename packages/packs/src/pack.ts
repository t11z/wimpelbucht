import {
  type Chat,
  type Craft,
  type Crop,
  chatSchema,
  craftSchema,
  cropSchema,
  type Good,
  goodSchema,
  type IslandContent,
  islandSchema,
  type KitchenContent,
  kitchenSchema,
  LANGUAGES,
  type Model,
  modelSchema,
  type OutdoorsContent,
  outdoorsSchema,
  type Quest,
  questSchema,
  type Sea,
  seaSchema,
  type Ware,
  wareSchema,
  wordSchema,
} from '@wimpelbucht/rules';
import { z } from 'zod';
import {
  type CraftArt,
  type CropArt,
  craftArtSchema,
  cropArtSchema,
  type Drawing,
  drawingSchema,
  type SourceArt,
  sourceArtSchema,
  type Tones,
  tonesSchema,
} from './art.ts';
import { type IslandArt, islandArtSchema, type QuestArt, questArtSchema } from './island.ts';
import { line, nameOf, packIdSchema } from './names.ts';

/*
 * A pack is a folder of data: what there is in it, in the shape of content/, and what that looks like, in art/.
 * It holds no program. Whoever opens one gets a pack or a list of everything that is wrong with it, and never
 * half a pack.
 */

/**
 * What the format can do, as one number. 0 is provisional: it may still change without notice. Once it reads 1
 * everything in it is a promise. Whatever is added later makes it one higher, and a game that does not know a
 * number yet says that it needs an update.
 */
export const FORMAT = 0;

export const manifestSchema = z.strictObject({
  format: z.literal(FORMAT),
  id: packIdSchema,
  /** Goes up by one with every delivery. A newer one may add something and never takes anything away. */
  version: z.int().min(1).max(9999),
  /** What its sea chart costs at the market. Left out if the pack is there for everybody as soon as it has arrived. */
  chart: z.strictObject({ stars: z.int().min(1).max(99) }).optional(),
  /** For the market, before anybody has it. */
  texts: z.record(z.enum(LANGUAGES), z.strictObject({ name: line(40), about: line(160) })),
});
export type Manifest = z.infer<typeof manifestSchema>;

/** What a pack brings along. Everything the game has only one of, such as the calendar, stays with the game. */
export interface Additions {
  goods: Record<string, Good>;
  crops: Record<string, Crop>;
  crafts: Record<string, Craft>;
  shop: Record<string, Ware>;
  houses: Record<string, Model>;
  islands: Record<string, IslandContent>;
  quests: Record<string, Quest>;
  chats: Record<string, Chat>;
  kitchen: Pick<KitchenContent, 'ingredients' | 'dishes'>;
  outdoors: Pick<OutdoorsContent, 'pieces'>;
  sea: Pick<Sea, 'finds'>;
}
/** What all of that looks like. Things and tones are for the pack itself, the rest goes by the id of what it shows. */
export interface Art {
  tones: Tones;
  things: Record<string, Drawing>;
  goods: Record<string, Drawing>;
  pieces: Record<string, Drawing>;
  crops: Record<string, CropArt>;
  crafts: Record<string, CraftArt>;
  sources: Record<string, SourceArt>;
  islands: Record<string, IslandArt>;
  quests: Record<string, QuestArt>;
}
export interface Pack {
  about: Manifest;
  content: Additions;
  art: Art;
}

/* ------------------------------------------------------------------ the folder */

const table = <T extends z.ZodType>(one: T) => z.array(one).max(200);
/** Files that hold a list. */
const TABLES = {
  goods: table(goodSchema),
  crops: table(cropSchema),
  crafts: table(craftSchema),
  shop: table(wareSchema),
  houses: table(modelSchema),
};
/** Folders with a file for each entry. */
const FOLDERS = { islands: islandSchema, quests: questSchema, chats: chatSchema };
/** Files that add to one of the game. */
const PARTS = {
  kitchen: kitchenSchema.pick({ ingredients: true, dishes: true }).partial(),
  outdoors: outdoorsSchema.pick({ pieces: true }).partial(),
  sea: seaSchema.pick({ finds: true }).partial(),
};
/** What things look like, a file for each. */
const ART = {
  things: drawingSchema,
  goods: drawingSchema,
  pieces: drawingSchema,
  crops: cropArtSchema,
  crafts: craftArtSchema,
  sources: sourceArtSchema,
  islands: islandArtSchema,
  quests: questArtSchema,
};

/** So large a pack may be at most: files, letters in one file, and letters in all of them. */
export const LIMITS = { files: 2000, file: 1_000_000, all: 12_000_000 } as const;

/** The files of a pack by their path, such as "art/goods/rope.json". */
export type Files = Readonly<Record<string, string>>;
export type Opened = { pack: Pack; problems: [] } | { pack: null; problems: string[] };

/** Makes a pack of its files. Knows nothing about the game yet: that is what the check is for. */
export function open(files: Files): Opened {
  const problems: string[] = [];
  const refuse = (problem: string) => void problems.push(problem);
  const paths = Object.keys(files).sort();
  const sum = paths.reduce((all, path) => all + (files[path]?.length ?? 0), 0);
  if (paths.length > LIMITS.files || sum > LIMITS.all) return { pack: null, problems: ['The pack is too large.'] };

  const parse = <T extends z.ZodType>(schema: T, path: string): z.output<T> | null => {
    const text = files[path];
    if (text === undefined) {
      refuse(`${path} is missing`);
      return null;
    }
    if (text.length > LIMITS.file) {
      refuse(`${path} is too large`);
      return null;
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      refuse(`${path} is no JSON`);
      return null;
    }
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const { path: at, message } of result.error.issues)
      refuse(`${path}, ${at.join('.') || 'all of it'}: ${message}`);
    return null;
  };

  // A pack for a later game has things in it that this one cannot even name. So this comes before everything else.
  const head = parse(z.object({ format: z.int().min(0) }), 'pack.json');
  if (!head) return { pack: null, problems };
  if (head.format > FORMAT)
    return { pack: null, problems: [`The pack has format ${head.format} and needs an update of the game.`] };
  const about = parse(manifestSchema, 'pack.json');
  if (!about) return { pack: null, problems };

  const done = new Set(['pack.json', 'LICENSE.md']);
  if (!files['LICENSE.md']?.trim()) refuse('LICENSE.md is missing: a pack says what may be done with it');
  const maybe = <T extends z.ZodType>(schema: T, path: string): z.output<T> | null => {
    done.add(path);
    return files[path] === undefined ? null : parse(schema, path);
  };
  /** The files of one folder by the name of each. */
  const inside = (folder: string): [name: string, path: string][] =>
    paths.flatMap((path): [string, string][] => {
      if (!path.startsWith(`${folder}/`) || !path.endsWith('.json')) return [];
      const name = path.slice(folder.length + 1, -5);
      return wordSchema.safeParse(name).success ? [[name, path]] : [];
    });

  const content: Record<string, unknown> = {};
  for (const [name, schema] of Object.entries(TABLES)) {
    const list = (maybe(schema, `${name}.json`) ?? []) as { id: string }[];
    const by: Record<string, unknown> = {};
    for (const entry of list) {
      if (by[entry.id]) refuse(`${name}.json: "${entry.id}" is there twice`);
      by[entry.id] = entry;
    }
    content[name] = by;
  }
  for (const [name, schema] of Object.entries(FOLDERS)) {
    const by: Record<string, unknown> = {};
    for (const [file, path] of inside(name)) {
      const entry = maybe(schema as z.ZodType<{ id: string }>, path);
      if (!entry) continue;
      if (nameOf(entry.id) !== file) refuse(`${path}: the id is "${entry.id}"`);
      by[entry.id] = entry;
    }
    content[name] = by;
  }
  const { ingredients = [], dishes = [] } = maybe(PARTS.kitchen, 'kitchen.json') ?? {};
  content.kitchen = { ingredients, dishes };
  content.outdoors = { pieces: maybe(PARTS.outdoors, 'outdoors.json')?.pieces ?? [] };
  content.sea = { finds: maybe(PARTS.sea, 'sea.json')?.finds ?? [] };

  const art: Record<string, unknown> = { tones: maybe(tonesSchema, 'art/tones.json') ?? {} };
  for (const [name, schema] of Object.entries(ART)) {
    const by: Record<string, unknown> = {};
    // A thing belongs to the pack alone. Everything else is a picture of something, and goes by its id.
    const prefix = name === 'things' ? '' : `${about.id}.`;
    for (const [file, path] of inside(`art/${name}`)) {
      const drawn = maybe(schema, path);
      if (drawn) by[prefix + file] = drawn;
    }
    art[name] = by;
  }
  for (const path of paths) if (!done.has(path)) refuse(`${path}: nobody knows what this is`);
  if (problems.length) return { pack: null, problems };
  return { pack: { about, content, art } as unknown as Pack, problems: [] };
}
