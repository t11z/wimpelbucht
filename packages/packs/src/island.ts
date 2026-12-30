import { idSchema, LANGUAGES, wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { degrees, long, metres, pointSchema } from './art.ts';
import { line } from './names.ts';

/*
 * What an island looks like as a whole: its ground, what stands on it, where one stands to do something, and
 * where a boat gets through. All of it is counted from the middle of the island, x to the east and z to the
 * south, as on the chart.
 *
 * What one can do on an island is up to the game. The island only says where.
 */

/** x and z. How high it is there follows from the ground. */
export const spotSchema = z.tuple([metres, metres]);
export type Spot = z.infer<typeof spotSchema>;
/** x, z and a radius. */
const circleSchema = z.tuple([metres, metres, z.number().min(0.1).max(200)]);
export type Circle = z.infer<typeof circleSchema>;

/* ------------------------------------------------------------------ the ground */

/** A sheet of ice that swims on the water: flat, with a hem of snow and an edge one looks down. */
const floeSchema = z.strictObject({
  kind: z.literal('floe'),
  /** How high it lies above the water. */
  high: z.number().min(0.1).max(5),
  /** Its rim, corner by corner. The game makes a smooth line of it. */
  rim: z.array(spotSchema).min(5).max(80),
  /** A place from which one sees the whole rim. */
  middle: spotSchema,
  tones: z.strictObject({ top: wordSchema, hem: wordSchema, shelf: wordSchema, edge: wordSchema, wall: wordSchema }),
});
/** So far there is one kind of ground. The next one comes with the first island that needs it. */
export const groundSchema = z.discriminatedUnion('kind', [floeSchema]);
export type Ground = z.infer<typeof groundSchema>;

/* ------------------------------------------------------------------ what stands there */

/** A drawing from art/things and its place. "above" is counted from the ground, so that below zero is under it. */
export const standSchema = z.strictObject({
  thing: wordSchema,
  at: spotSchema,
  turn: degrees.optional(),
  above: metres.optional(),
});
export type Stand = z.infer<typeof standSchema>;

/* ------------------------------------------------------------------ where something can be done */

/** What the camera shows while something is going on. How wide it is and how fast it gets there is up to the game. */
const viewSchema = z.strictObject({
  /** All of these are in the picture. */
  shows: z.array(pointSchema).min(3).max(8),
  look: pointSchema,
  /** From which side, in degrees around the island, and from how far above. */
  turn: degrees,
  tilt: z.number().min(0).max(80),
  /** Never closer than this. */
  nearest: z.number().min(3).max(60),
  /** What is different in a picture that is higher than it is wide. */
  upright: z.strictObject({ look: pointSchema.optional(), turn: degrees.optional() }).optional(),
});
export type View = z.infer<typeof viewSchema>;

/** Where one stands, from how far away it works, and what one touches for it: a post with a radius and a height. */
const placeSchema = z.strictObject({
  at: spotSchema,
  reach: z.number().min(0.5).max(6),
  body: z.strictObject({ at: spotSchema, r: long, tall: long }),
});
export type Place = z.infer<typeof placeSchema>;

const placesSchema = z.strictObject({
  /** Where one gets off the boat, which way one looks there, and from which side the camera sees all of that. */
  quay: z.strictObject({ at: spotSchema, turn: degrees, reach: z.number().min(0.5).max(6), camera: degrees }),
  /** Whoever has come along waits here. */
  mate: z.strictObject({ at: spotSchema, turn: degrees }),
  /** Where one rings to talk to whoever the island belongs to. */
  bell: placeSchema.extend({ view: viewSchema }).optional(),
  /** Letters begin a quest. */
  mail: placeSchema.optional(),
  /** The board with the delivery list. The game writes on its sheet what is still missing. */
  list: placeSchema
    .extend({
      sheet: z.strictObject({
        at: pointSchema,
        turn: degrees.optional(),
        size: z.tuple([long, long]),
        title: z.record(z.enum(LANGUAGES), line(24)),
      }),
    })
    .optional(),
  /** Where things are swapped. They fly over at this height. */
  swap: placeSchema.extend({ high: z.number().min(0).max(5) }).optional(),
  /** Where the pennant goes up. */
  mast: placeSchema.extend({ view: viewSchema }).optional(),
});
export type Places = z.infer<typeof placesSchema>;

/* ------------------------------------------------------------------ all of it */

export const islandArtSchema = z.strictObject({
  ground: groundSchema,
  stands: z.array(standSchema).min(1).max(300),
  places: placesSchema,
  /** Where the plots are: first those that belong to everybody, then those that come with a pennant. */
  plots: z.array(circleSchema).max(18).default([]),
  /** Where the things of a source lie, by the id of the source. */
  spots: z.record(idSchema, z.array(spotSchema).min(1).max(40)).default({}),
  /** Where somebody may turn up, by the kind of place. */
  haunts: z.record(idSchema, z.array(spotSchema).min(1).max(12)).default({}),
  /** What people have brought stays there, by the order. An order that is on two lists brings it only once. */
  brought: z.record(wordSchema, standSchema).default({}),
  sea: z.strictObject({
    /** How big it is on the chart. */
    r: z.number().min(2).max(120),
    /** No boat gets through here. */
    solid: z.array(circleSchema).min(1).max(40),
    /** The water foams around these. The sea can draw eight of them. */
    foam: z.array(circleSchema).min(1).max(8),
    /** Where the boat is made fast, and which way it looks there. */
    berth: z.strictObject({ at: spotSchema, turn: degrees }),
    /** Open water in front of the berth. */
    roads: spotSchema,
  }),
});
export type IslandArt = z.infer<typeof islandArtSchema>;

/** What a quest leaves behind for good, and where on its island that stands. */
export const questArtSchema = z.strictObject({ leaves: standSchema });
export type QuestArt = z.infer<typeof questArtSchema>;
