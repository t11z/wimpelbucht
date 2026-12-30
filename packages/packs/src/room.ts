import { idSchema, wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { degrees, hexSchema, long, pointSchema } from './art.ts';
import { ROLES, spotSchema, standSchema, viewSchema, votesSchema, whereSchema } from './island.ts';

/*
 * A room that one enters on an island and that is there only once: what its floor and its walls are like, what stands
 * in it, and where one can do something. It has a frame of its own. x goes to the right for whoever stands outside in
 * front of its door, z towards them, and all heights are counted from its floor. It may be much larger inside than what
 * it is in. Nobody has ever minded.
 *
 * What one can do in a room is up to the game. The room only says where.
 */

/* ------------------------------------------------------------------ the floor and the walls */

/** Something above the floor that one can walk on. What it looks like is up to what stands there. */
const deckSchema = z.strictObject({ corners: z.array(spotSchema).min(3).max(12), high: long });
/** A way up from one height to another: both ends with their height, and how wide it is. Stairs have steps, a slope has none. */
const rampSchema = z.strictObject({
  from: pointSchema,
  to: pointSchema,
  wide: z.number().min(1.2).max(6),
  steps: z.int().min(1).max(60).optional(),
});

/** A cave that somebody has cut out of ice: walls made of large facets that lean towards each other high above. */
const hallSchema = z.strictObject({
  kind: z.literal('hall'),
  /** Its floor, corner by corner. */
  floor: z.array(spotSchema).min(5).max(24),
  /** A place from which one sees all of the floor, and where the walls meet above it. */
  middle: spotSchema,
  top: spotSchema,
  /** How the walls go up: a height, and how much of the floor is left there. */
  walls: z
    .array(z.tuple([z.number().min(0).max(30), z.number().min(0).max(1.5)]))
    .min(2)
    .max(8),
  /** Every seed breaks the ice in another way, up to so many metres out of its line. */
  seed: z.int().min(1).max(9999),
  rough: z.number().min(0).max(1.5),
  decks: z.array(deckSchema).max(8).default([]),
  ramps: z.array(rampSchema).max(8).default([]),
  tones: z.strictObject({
    floor: wordSchema,
    /** Along the walls the floor is darker. */
    rim: wordSchema,
    crack: wordSchema,
    /** From the bottom to the top. */
    walls: z.array(wordSchema).min(1).max(6),
    edge: wordSchema,
  }),
});
export type Hall = z.infer<typeof hallSchema>;
/** So far there is one kind of room. The next one comes with the first island that needs it. */
export const roomGroundSchema = z.discriminatedUnion('kind', [hallSchema]);
export type RoomGround = z.infer<typeof roomGroundSchema>;

/** What something white looks like there in the light and in the shade, and how much of the light comes from the lamps. */
const tintSchema = z.strictObject({ lit: hexSchema, dark: hexSchema, lamps: z.number().min(0).max(1).default(1) });

/* ------------------------------------------------------------------ where something can be done */

export const roomPlacesSchema = z.strictObject({
  /** Where one stands to go out. One has come in from "from", looks to "turn" then, and the camera looks from "camera". */
  door: whereSchema.extend({ from: spotSchema, turn: degrees, camera: degrees }),
  /**
   * Round windows, and where the light that comes in through each of them falls on the floor. Whoever looks out of them
   * stands on the island at "eyes" and can turn by "wide". "lids": whose eyes they are, so that it gets dark when they
   * blink. "sights": where there is something to be seen on the island, by the name the content has for it.
   */
  windows: whereSchema
    .extend({
      panes: z
        .array(z.strictObject({ at: pointSchema, r: z.number().min(0.2).max(4), turn: degrees, falls: spotSchema }))
        .min(1)
        .max(4),
      turn: degrees,
      lids: idSchema.optional(),
      eyes: pointSchema,
      wide: z.number().min(10).max(170),
      sights: z.record(wordSchema, pointSchema).default({}),
    })
    .optional(),
  /** Where presents are shown: each place for one of them, and how large it may be there. */
  museum: whereSchema
    .extend({
      spots: z.array(pointSchema).min(1).max(24),
      room: z.tuple([long, long, long]),
      turn: degrees,
    })
    .optional(),
  votes: votesSchema.optional(),
});
export type RoomPlaces = z.infer<typeof roomPlacesSchema>;

/** Somebody who is there: which of the things there they are, once, and what one sees while one talks to them. */
const inhabitantSchema = whereSchema.extend({
  thing: wordSchema,
  /** Where their words come from, and where one looks while they speak. Both in the frame of the thing. */
  head: pointSchema,
  face: pointSchema,
  view: viewSchema.optional(),
});

/* ------------------------------------------------------------------ all of it */

export const roomArtSchema = z.strictObject({
  /** Which way its front looks on the island, in degrees. So the sun stands where it stood outside. */
  turn: degrees.default(0),
  /**
   * The way in, from the place on the island where one is asked whether one wants to: x, z and a height above the ground,
   * step by step. The second of them is the threshold: whoever walks against it for a moment goes in as well. "mouth":
   * whose mouth the door is. It stays open for as long as it takes.
   */
  entry: z.strictObject({
    by: z.enum(ROLES),
    way: z.array(pointSchema).min(2).max(6),
    mouth: idSchema.optional(),
  }),
  ground: roomGroundSchema,
  light: z.strictObject({ day: tintSchema, evening: tintSchema, night: tintSchema, around: hexSchema }),
  stands: z.array(standSchema).min(1).max(120),
  /**
   * More round windows than those that one looks out of: a hatch, a porthole. Behind each of them are the sky and the sea.
   * "tilt": so many degrees it leans over, as in a roof. "falls": where on the floor the light lies that comes in through it.
   */
  panes: z
    .array(
      z.strictObject({
        at: pointSchema,
        r: z.number().min(0.1).max(4),
        turn: degrees,
        tilt: z.number().min(-80).max(80).default(0),
        falls: spotSchema.optional(),
      }),
    )
    .max(8)
    .default([]),
  places: roomPlacesSchema,
  people: z.record(idSchema, inhabitantSchema).default({}),
  /** What else one can touch, by the name the content has for it. "swings": the thing does, once somebody touches it. */
  curios: z.record(wordSchema, whereSchema.extend({ swings: wordSchema.optional() })).default({}),
});
export type RoomArt = z.infer<typeof roomArtSchema>;
