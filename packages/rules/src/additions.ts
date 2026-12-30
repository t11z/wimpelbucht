import { z } from 'zod';
import type { Catalogue } from './catalogue.ts';
import {
  type Character,
  type Chat,
  type Craft,
  type Crop,
  characterSchema,
  chatSchema,
  craftSchema,
  cropSchema,
  type GalleryContent,
  type Good,
  gallerySchema,
  goodSchema,
  type HomeContent,
  homeSchema,
  type IslandContent,
  islandSchema,
  type KitchenContent,
  kitchenSchema,
  LANGUAGES,
  type Model,
  type Moved,
  type MovedContent,
  modelSchema,
  movedSchema,
  type OutdoorsContent,
  outdoorsSchema,
  type Quest,
  questSchema,
  type Sea,
  seaSchema,
  type Ware,
  wareSchema,
  wordSchema,
} from './schemas.ts';

/*
 * What a content pack adds to the game. It comes in the shape of content/, but it is never all of it: everything
 * the game has only one of, such as the calendar, stays with the game. What any of it looks like is none of the
 * rules' business.
 */
export interface Additions {
  goods: Record<string, Good>;
  crops: Record<string, Crop>;
  crafts: Record<string, Craft>;
  shop: Record<string, Ware>;
  houses: Record<string, Model>;
  islands: Record<string, IslandContent>;
  cast: Record<string, Character>;
  homes: Record<string, HomeContent>;
  moved: Record<string, MovedContent>;
  quests: Record<string, Quest>;
  chats: Record<string, Chat>;
  gallery: Pick<GalleryContent, 'haunts' | 'creatures'>;
  kitchen: Pick<KitchenContent, 'ingredients' | 'dishes'>;
  outdoors: Pick<OutdoorsContent, 'pieces'>;
  sea: Pick<Sea, 'finds'>;
}

/* ------------------------------------------------------------------ out of files */

/** The files of a folder by their path, such as "quests/aunt.json". */
export type Files = Readonly<Record<string, string>>;

/** The name without the pack in front of it. Files are called after it. */
export const nameOf = (id: string): string => id.slice(id.indexOf('.') + 1);

/** Reads files, and writes down everything that is wrong with them instead of giving up at the first mistake. */
export class Reader {
  readonly problems: string[] = [];
  readonly files: Files;
  readonly paths: readonly string[];
  readonly #known = new Set<string>();
  readonly #most: number;

  /** most: so many letters one file may have. */
  constructor(files: Files, most = Number.POSITIVE_INFINITY) {
    this.files = files;
    this.paths = Object.keys(files).sort();
    this.#most = most;
  }

  refuse(problem: string): void {
    this.problems.push(problem);
  }
  /** Somebody has looked at this file, or does not need to. */
  knows(...paths: string[]): void {
    for (const path of paths) this.#known.add(path);
  }
  /** Files that nobody has asked for. */
  get strangers(): string[] {
    return this.paths.filter((path) => !this.#known.has(path));
  }

  /** What stands in a file. Null if there is anything wrong with it. */
  parse<T extends z.ZodType>(schema: T, path: string): z.output<T> | null {
    this.knows(path);
    const text = this.files[path];
    if (text === undefined) {
      this.refuse(`${path} is missing`);
      return null;
    }
    if (text.length > this.#most) {
      this.refuse(`${path} is too large`);
      return null;
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      this.refuse(`${path} is no JSON`);
      return null;
    }
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const { path: at, message } of result.error.issues)
      this.refuse(`${path}, ${at.join('.') || 'all of it'}: ${message}`);
    return null;
  }
  /** The same for a file that need not be there. */
  maybe<T extends z.ZodType>(schema: T, path: string): z.output<T> | null {
    this.knows(path);
    return this.files[path] === undefined ? null : this.parse(schema, path);
  }

  /** A file that holds a list, as a table by id. */
  table<T extends z.ZodType<{ id: string }>>(schema: T, path: string): Record<string, z.output<T>> {
    const out: Record<string, z.output<T>> = {};
    for (const entry of this.maybe(z.array(schema).max(200), path) ?? []) {
      const { id } = entry as { id: string };
      if (out[id]) this.refuse(`${path}: "${id}" is there twice`);
      out[id] = entry as z.output<T>;
    }
    return out;
  }
  /** The files of one folder by the name of each. */
  inside(folder: string): [name: string, path: string][] {
    return this.paths.flatMap((path): [string, string][] => {
      if (!path.startsWith(`${folder}/`) || !path.endsWith('.json')) return [];
      const name = path.slice(folder.length + 1, -5);
      return wordSchema.safeParse(name).success ? [[name, path]] : [];
    });
  }
  /** A folder with a file for each entry, named after it. */
  folder<T extends z.ZodType<{ id: string }>>(schema: T, folder: string): Record<string, z.output<T>> {
    const out: Record<string, z.output<T>> = {};
    for (const [file, path] of this.inside(folder)) {
      const entry = this.parse(schema, path);
      if (!entry) continue;
      const { id } = entry as { id: string };
      if (nameOf(id) !== file) this.refuse(`${path}: the id is "${id}"`);
      out[id] = entry;
    }
    return out;
  }
}

/** Everything a pack adds, out of its files. The reader knows what was wrong with it. */
export function additionsIn(reader: Reader): Additions {
  const gallery = reader.maybe(gallerySchema.pick({ haunts: true, creatures: true }).partial(), 'gallery.json');
  const kitchen = reader.maybe(kitchenSchema.pick({ ingredients: true, dishes: true }).partial(), 'kitchen.json');
  const outdoors = reader.maybe(outdoorsSchema.pick({ pieces: true }).partial(), 'outdoors.json');
  const sea = reader.maybe(seaSchema.pick({ finds: true }).partial(), 'sea.json');
  return {
    goods: reader.table(goodSchema, 'goods.json'),
    crops: reader.table(cropSchema, 'crops.json'),
    crafts: reader.table(craftSchema, 'crafts.json'),
    shop: reader.table(wareSchema, 'shop.json'),
    houses: reader.table(modelSchema, 'houses.json'),
    islands: reader.folder(islandSchema, 'islands'),
    cast: reader.folder(characterSchema, 'cast'),
    homes: reader.folder(homeSchema, 'homes'),
    moved: reader.folder(movedSchema, 'moved'),
    quests: reader.folder(questSchema, 'quests'),
    chats: reader.folder(chatSchema, 'chats'),
    gallery: { haunts: gallery?.haunts ?? [], creatures: gallery?.creatures ?? [] },
    kitchen: { ingredients: kitchen?.ingredients ?? [], dishes: kitchen?.dishes ?? [] },
    outdoors: { pieces: outdoors?.pieces ?? [] },
    sea: { finds: sea?.finds ?? [] },
  };
}

/* ------------------------------------------------------------------ put together */

/** Metres of water between an island and the edge of the chart. */
const SHORE = 60;
/** The chart grows by whole squares, because small islands are strewn square by square. */
const SQUARE = 240;

type Edges = Catalogue['sea']['world'];
/** The chart with room for these places. Nothing on it moves, only the way around the back gets longer. */
export function grown(edges: Edges, places: readonly { x: number; z: number }[]): Edges {
  const out = (edge: number, needs: number) =>
    edge >= needs ? edge : edge + Math.ceil((needs - edge) / SQUARE) * SQUARE;
  return places.reduce(
    ({ left, right, top, bottom }, { x, z }) => ({
      left: -out(-left, SHORE - x),
      right: out(right, x + SHORE),
      top: -out(-top, SHORE - z),
      bottom: out(bottom, z + SHORE),
    }),
    edges,
  );
}

/** What it is like at somebody's once they have come home. Whatever the pack says nothing about stays as it was. */
function movedInto(home: HomeContent | undefined, one: MovedContent): Moved {
  if (!home) throw new Error(`moved: "${one.id}" has lived nowhere before.`);
  const texts = LANGUAGES.map((language) => {
    const { loved, thanks, later } = home.texts[language];
    return [language, { loved, thanks, later, ...one.texts[language] }];
  });
  const { loves, flower } = home;
  return { loves, ...(flower !== undefined && { flower }), ...one, texts: Object.fromEntries(texts) };
}

type Table = Readonly<Record<string, unknown>>;
const TABLES = [
  'goods',
  'crops',
  'crafts',
  'shop',
  'houses',
  'islands',
  'cast',
  'homes',
  'quests',
  'chats',
] as const satisfies (keyof Additions & keyof Catalogue)[];

/**
 * The game with everything that is added to it, in this order. Whatever is added only ever adds: nothing takes the
 * place of anything else, and a name that is there twice is refused, whoever brings it. What comes first in a list
 * counts first, so the order matters.
 */
export function merge(base: Catalogue, adds: readonly Additions[]): Catalogue {
  const merged = (what: string, tables: readonly Table[]): Table => {
    const out: Record<string, unknown> = {};
    for (const table of tables)
      for (const [id, entry] of Object.entries(table)) {
        if (out[id]) throw new Error(`${what}: "${id}" is there twice.`);
        out[id] = entry;
      }
    return out;
  };
  const listed = <T extends { id: string }>(what: string, lists: readonly (readonly T[])[]): T[] => {
    merged(
      what,
      lists.map((list) => Object.fromEntries(list.map((one) => [one.id, one]))),
    );
    return lists.flat();
  };
  const tables = Object.fromEntries(
    TABLES.map((name) => [name, merged(name, [base[name], ...adds.map((one) => one[name])])]),
  ) as unknown as Pick<Catalogue, (typeof TABLES)[number]>;
  const islands = adds.flatMap((one) => Object.values(one.islands));
  const moved = merged('moved', [base.moved, ...adds.map((one) => one.moved)]) as Record<string, MovedContent>;

  return {
    ...base,
    ...tables,
    moved: Object.fromEntries(Object.entries(moved).map(([id, one]) => [id, movedInto(tables.homes[id], one)])),
    gallery: {
      ...base.gallery,
      haunts: listed('gallery', [base.gallery.haunts, ...adds.map((one) => one.gallery.haunts)]),
      creatures: listed('gallery', [base.gallery.creatures, ...adds.map((one) => one.gallery.creatures)]),
    },
    kitchen: {
      ...base.kitchen,
      ingredients: listed('kitchen', [base.kitchen.ingredients, ...adds.map((one) => one.kitchen.ingredients)]),
      // The first dish that fits counts, and one of the game fits always. A dish of a pack asks for something only the
      // pack has, so it can stand in front of them all without taking anything out of a pot that has worked before.
      dishes: listed('kitchen', [...adds.map((one) => one.kitchen.dishes), base.kitchen.dishes]),
    },
    outdoors: {
      ...base.outdoors,
      pieces: listed('outdoors', [base.outdoors.pieces, ...adds.map((one) => one.outdoors.pieces)]),
    },
    sea: {
      ...base.sea,
      world: grown(
        base.sea.world,
        islands.map(({ place }) => place),
      ),
      finds: listed('sea', [base.sea.finds, ...adds.map((one) => one.sea.finds)]),
    },
    // A world has a pack only if it has its chart.
    start: { ...base.start, charted: [...base.start.charted, ...islands.map(({ id }) => id)] },
  };
}
