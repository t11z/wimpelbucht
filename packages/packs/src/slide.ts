import { idSchema, wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { degrees, long, pointSchema } from './art.ts';
import { spotSchema, whereSchema } from './island.ts';
import { line } from './names.ts';

/*
 * A slide: a gutter that leads down across an island, with bells along the way and a line at the end. The game knows how
 * one rides on it, how it leans in a bend, and how the time is taken. Where it leads, what it is made of and where its
 * bells hang comes with the pack. How far, how wide and how high is counted in metres, and the way in metres from its
 * beginning. Sides are those of whoever rides: -1 is as far left as one gets, and 1 as far right.
 */

/** Metres along the way. */
const along = z.number().min(0).max(1000);
const side = z.number().min(-1).max(1);

export const slideArtSchema = z.strictObject({
  /** The middle of its floor from the start to the end: x, metres above the sea, z. The game draws a soft line along it. */
  path: z.array(pointSchema).min(4).max(80),
  /** How wide it is between its rims, how high they are, and how thick it is below. */
  wide: z.number().min(1.4).max(4),
  rim: z.number().min(0.2).max(1),
  thick: z.number().min(0.05).max(1),
  /** The time is taken so many metres before the end. From there on one slides to a stop. */
  line: z.number().min(3).max(40),
  /** On the last so many metres there are no rims, and whoever walks along there walks across. */
  open: z.number().min(0).max(40).default(0),
  /** Where something carries it, down to the ground or into the sea. */
  posts: z.array(along).max(60).default([]),
  /** Blank ice, polished wood: whoever gets onto it is faster. */
  gloss: z
    .array(z.strictObject({ from: along, to: along, side }))
    .max(24)
    .default([]),
  /** Bells one rides against, and which tone each of them has, as a key of a piano: 60 is the c in the middle. */
  bells: z
    .array(z.strictObject({ at: along, side, tone: z.int().min(36).max(108) }))
    .max(24)
    .default([]),
  /** The tones it is made of. */
  made: z.strictObject({
    floor: wordSchema,
    gloss: wordSchema,
    /** Piece by piece along the rims, one after the other, and those on the outside of a sharp bend. */
    rims: z.array(wordSchema).min(1).max(6),
    bends: z.array(wordSchema).min(1).max(6),
    below: wordSchema,
    post: wordSchema,
    bell: wordSchema,
    arm: wordSchema,
  }),
  /**
   * What one sits on: a thing that looks ahead, how high its seat is, and where the pennant of whoever rides is tied to
   * it, if there is a stick for that.
   */
  seat: z.strictObject({ thing: wordSchema, high: z.number().min(0).max(1.5), flag: pointSchema.optional() }),
  /**
   * Where one asks to go down, and how one gets from there to where nobody sees one any more. If it is in a room, all of
   * that is counted in the frame of the room.
   */
  start: whereSchema.extend({ room: idSchema.optional(), way: z.array(pointSchema).min(2).max(8) }),
  /** Where one stands after the ride, which way one looks there, and from which side the camera sees it. */
  off: z.strictObject({ at: spotSchema, turn: degrees, camera: degrees }),
  /** The board with the best times. The game writes on its sheet who was how fast. */
  board: whereSchema.extend({
    sheet: z.strictObject({
      at: pointSchema,
      turn: degrees.optional(),
      size: z.tuple([long, long]),
      title: z.record(z.literal('de'), line(24)),
    }),
  }),
});
export type SlideArt = z.infer<typeof slideArtSchema>;
