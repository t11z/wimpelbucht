import { idSchema, wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { degrees, long, pointSchema } from './art.ts';
import { spotSchema, whereSchema } from './island.ts';
import { line } from './names.ts';

/*
 * A way down across an island, for whoever wants to be fast: with bells on it, and a line at its end. There are two
 * kinds. One is a gutter in which one slides on something. The other is a rope from which one hangs, and along which one
 * swings from gate to gate. The game knows how one gets along on either of them, how one is thrown about in a bend, and
 * how the time is taken. Where the way leads, what it is made of and where its bells hang comes with the pack. How far,
 * how wide and how high is counted in metres, and the way in metres from its beginning. Sides are those of whoever rides:
 * -1 is as far left as one gets, and 1 as far right.
 */

/** Metres along the way. */
const along = z.number().min(0).max(1000);
const side = z.number().min(-1).max(1);
/** Where one is faster, and on which side one has to be for that. */
const stretch = z.strictObject({ from: along, to: along, side });

/** What both of them have. */
const common = {
  /** The time is taken so many metres before the end. From there on one gets to a stop. */
  line: z.number().min(3).max(40),
  /** Bells one rides against, and which tone each of them has, as a key of a piano: 60 is the c in the middle. */
  bells: z
    .array(z.strictObject({ at: along, side, tone: z.int().min(36).max(108) }))
    .max(24)
    .default([]),
  /**
   * What one sits on: a thing that looks ahead, how high its seat is, and where the pennant of whoever rides is tied to
   * it, if there is a stick for that.
   */
  seat: z.strictObject({ thing: wordSchema, high: z.number().min(0).max(1.5), flag: pointSchema.optional() }),
  /**
   * Where one asks to go down, and how one gets from there to where nobody sees one any more. If it is in a room, all of
   * that is counted in the frame of the room. A host with legs comes there as well.
   */
  start: whereSchema.extend({
    room: idSchema.optional(),
    way: z.array(pointSchema).min(2).max(8),
    comes: spotSchema.optional(),
  }),
  /**
   * Where one stands after the ride, which way one looks there, and from which side the camera sees it. A host with legs
   * is there before anybody else.
   */
  off: z.strictObject({ at: spotSchema, turn: degrees, camera: degrees, comes: spotSchema.optional() }),
  /** The board with the best times. The game writes on its sheet who was how fast. */
  board: whereSchema.extend({
    sheet: z.strictObject({
      at: pointSchema,
      turn: degrees.optional(),
      size: z.tuple([long, long]),
      title: z.record(z.literal('de'), line(24)),
    }),
  }),
};

const gutterSchema = z.strictObject({
  kind: z.literal('gutter'),
  /** The middle of its floor from the start to the end: x, metres above the sea, z. The game draws a soft line along it. */
  path: z.array(pointSchema).min(4).max(80),
  /** How wide it is between its rims, how high they are, and how thick it is below. */
  wide: z.number().min(1.4).max(4),
  rim: z.number().min(0.2).max(1),
  thick: z.number().min(0.05).max(1),
  /** On the last so many metres there are no rims, and whoever walks along there walks across. */
  open: z.number().min(0).max(40).default(0),
  /** Where something carries it, down to the ground or into the sea. */
  posts: z.array(along).max(60).default([]),
  /** Blank ice, polished wood: whoever gets onto it is faster. */
  gloss: z.array(stretch).max(24).default([]),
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
  ...common,
});
export type Gutter = z.infer<typeof gutterSchema>;

const ropeSchema = z.strictObject({
  kind: z.literal('rope'),
  /**
   * Where something holds the rope: x, metres above the sea, z. One begins at the first of these places and gets to a stop
   * at the last. At each of those in between stands a gate, and one swings through between its legs.
   */
  path: z.array(pointSchema).min(2).max(20),
  /** Where the rope is tied, before its beginning and behind its end. What it is tied to are things that stand there. */
  ties: z.tuple([pointSchema, pointSchema]),
  /** How far it hangs through between two of them, as a share of the distance. */
  sags: z.number().min(0).max(0.08).default(0.01),
  /** So far below the rope hangs the foot of what one sits on. The thing itself reaches up to the rope. */
  hang: z.number().min(1.2).max(4),
  /** How wide the gates are at the top, and what holds the rope there: a thing that looks to whoever comes. */
  gate: z.strictObject({ wide: z.number().min(3).max(9), head: wordSchema }),
  /** Where the wind blows the way one goes: whoever swings into it is faster. */
  gusts: z.array(stretch).max(24).default([]),
  /** The tones it is made of. */
  made: z.strictObject({
    rope: wordSchema,
    leg: wordSchema,
    gust: wordSchema,
    bell: wordSchema,
    arm: wordSchema,
  }),
  ...common,
});
export type Rope = z.infer<typeof ropeSchema>;

export const slideArtSchema = z.discriminatedUnion('kind', [gutterSchema, ropeSchema]);
export type SlideArt = z.infer<typeof slideArtSchema>;
