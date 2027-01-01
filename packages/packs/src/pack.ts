import { type Additions, additionsIn, type Files, LANGUAGES, Reader } from '@wimpelbucht/rules';
import { z } from 'zod';
import {
  type CraftArt,
  type CropArt,
  craftArtSchema,
  cropArtSchema,
  type GoodArt,
  goodArtSchema,
  type PieceArt,
  pieceArtSchema,
  type SourceArt,
  sourceArtSchema,
  type Thing,
  type Tones,
  thingSchema,
  tonesSchema,
} from './art.ts';
import { type CastArt, castArtSchema } from './cast.ts';
import { type IslandArt, islandArtSchema, type QuestArt, questArtSchema } from './island.ts';
import { line, packIdSchema } from './names.ts';
import { type SceneArt, sceneArtSchema } from './peep.ts';
import { type RoomArt, roomArtSchema } from './room.ts';
import { type SlideArt, slideArtSchema } from './slide.ts';
import { type CreatureArt, creatureArtSchema, type HauntArt, hauntArtSchema } from './wild.ts';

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

/** What all of that looks like. Things and tones are for the pack itself, the rest goes by the id of what it shows. */
export interface Art {
  tones: Tones;
  things: Record<string, Thing>;
  goods: Record<string, GoodArt>;
  pieces: Record<string, PieceArt>;
  crops: Record<string, CropArt>;
  crafts: Record<string, CraftArt>;
  sources: Record<string, SourceArt>;
  islands: Record<string, IslandArt>;
  rooms: Record<string, RoomArt>;
  slides: Record<string, SlideArt>;
  scenes: Record<string, SceneArt>;
  cast: Record<string, CastArt>;
  quests: Record<string, QuestArt>;
  haunts: Record<string, HauntArt>;
  creatures: Record<string, CreatureArt>;
}
export interface Pack {
  about: Manifest;
  /**
   * Whether it ships with the game. Then the two of them change together, the game may rely on it, and its names have
   * nothing in front. Whoever opens a pack knows where it comes from. The pack itself is never asked.
   */
  ships: boolean;
  content: Additions;
  art: Art;
}
export type Origin = Partial<Pick<Pack, 'ships'>>;

/* ------------------------------------------------------------------ the folder */

/** What things look like, a file for each. */
const ART = {
  things: thingSchema,
  goods: goodArtSchema,
  pieces: pieceArtSchema,
  crops: cropArtSchema,
  crafts: craftArtSchema,
  sources: sourceArtSchema,
  islands: islandArtSchema,
  rooms: roomArtSchema,
  slides: slideArtSchema,
  scenes: sceneArtSchema,
  cast: castArtSchema,
  quests: questArtSchema,
  haunts: hauntArtSchema,
  creatures: creatureArtSchema,
};

/** So large a pack may be at most: files, letters in one file, and letters in all of them. */
export const LIMITS = { files: 2000, file: 1_000_000, all: 12_000_000 } as const;

export type Opened = { pack: Pack; problems: [] } | { pack: null; problems: string[] };

/** Makes a pack of its files. Knows nothing about the game yet: that is what the check is for. */
export function open(files: Files, { ships = false }: Origin = {}): Opened {
  const reader = new Reader(files, LIMITS.file);
  const { problems, paths } = reader;
  const sum = paths.reduce((all, path) => all + (files[path]?.length ?? 0), 0);
  if (paths.length > LIMITS.files || sum > LIMITS.all) return { pack: null, problems: ['The pack is too large.'] };

  // A pack for a later game has things in it that this one cannot even name. So this comes before everything else.
  const head = reader.parse(z.object({ format: z.int().min(0) }), 'pack.json');
  if (!head) return { pack: null, problems };
  if (head.format > FORMAT)
    return { pack: null, problems: [`The pack has format ${head.format} and needs an update of the game.`] };
  const about = reader.parse(manifestSchema, 'pack.json');
  if (!about) return { pack: null, problems };
  if (ships && about.chart) reader.refuse('pack.json: it ships with the game, so nobody needs to buy a chart for it');

  reader.knows('LICENSE.md');
  if (!files['LICENSE.md']?.trim()) reader.refuse('LICENSE.md is missing: a pack says what may be done with it');

  const content = additionsIn(reader);
  if (about.chart && !Object.keys(content.islands).length)
    reader.refuse('pack.json: a sea chart leads to an island, and there is none in this pack');
  const art: Record<string, unknown> = { tones: reader.maybe(tonesSchema, 'art/tones.json') ?? {} };
  for (const [name, schema] of Object.entries(ART)) {
    const by: Record<string, unknown> = {};
    // A thing belongs to the pack alone. Everything else is a picture of something, and goes by its id.
    const prefix = ships || name === 'things' ? '' : `${about.id}.`;
    for (const [file, path] of reader.inside(`art/${name}`)) {
      const drawn = reader.parse(schema, path);
      if (drawn) by[prefix + file] = drawn;
    }
    art[name] = by;
  }
  for (const path of reader.strangers) reader.refuse(`${path}: nobody knows what this is`);
  if (problems.length) return { pack: null, problems };
  return { pack: { about, ships, content, art: art as unknown as Art }, problems: [] };
}
