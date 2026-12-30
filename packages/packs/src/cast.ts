import { wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { hexSchema, long, metres, movesSchema, PARTS, partSchema, pointSchema, sketchSchema } from './art.ts';
import { ACTS, paceSchema } from './island.ts';

/*
 * Whoever comes with a pack, and what they look like: a thing that is alive, somebody with arms and legs, or a figure that
 * the game itself has. Some are never seen. One hears them all the same.
 *
 * Somebody with arms and legs is drawn as they stand there, with their arms down: everything counts from the ground between
 * their feet, x to the right, y up, z towards whoever looks at them. The drawing says where they bend, and how they walk,
 * sit, wave and sleep is up to the game, so everybody in it does it the same way. "Right" is the right side of the picture.
 */

/* ------------------------------------------------------------------ a face */

/** The shape of the eyes. A button has no white in it, and a sleepy one is half shut all day. */
export const EYES = ['round', 'cat', 'almond', 'button', 'sleepy'] as const;
export const PUPILS = ['round', 'slit', 'star', 'heart'] as const;
export const BROWS = ['thin', 'thick'] as const;
/** One bow, or the two that hang under a snout. */
export const MOUTHS = ['bow', 'snout'] as const;
export const TEETH = ['rabbit', 'fang', 'gap', 'braces'] as const;
export const CHEEKS = ['blush', 'circles', 'freckles'] as const;

/**
 * The picture that lies on the front of a head. It is what people read moods in, so it is drawn by the game: it blinks,
 * looks at whoever is near, talks, and is happy, amazed, thoughtful, caring or asleep. A pack says what belongs to it and
 * where. How thick its lines are goes with how wide the head is.
 */
export const faceSchema = z.strictObject({
  /** All lines: the mouth and the lashes. */
  ink: hexSchema,
  eyes: z.strictObject({
    /** The middle of the right one. The left one is its mirror image. */
    at: z.tuple([long, metres]),
    /** Half its width and half its height. */
    size: z.tuple([long, long]),
    look: z.enum(EYES).default('round'),
    /** What is around the pupil. A button is all of this colour. */
    iris: hexSchema,
    pupil: z.enum(PUPILS).default('round'),
    lashes: z.literal(true).optional(),
  }),
  brows: z.strictObject({ look: z.enum(BROWS).default('thin'), ink: hexSchema }).optional(),
  /** Left out for whoever has a beak, or something else in its place that speaks. */
  mouth: z
    .strictObject({
      /** How high it is, and half its width. */
      at: metres,
      wide: long,
      look: z.enum(MOUTHS).default('bow'),
      teeth: z.enum(TEETH).optional(),
    })
    .optional(),
  cheeks: z.strictObject({ look: z.enum(CHEEKS).default('blush'), ink: hexSchema }).optional(),
  /** Whatever else is drawn on it and never moves: a stripe, a patch around an eye. Here y goes up, as on the rest of the body. */
  marks: sketchSchema.optional(),
});
export type FaceArt = z.infer<typeof faceSchema>;

/* ------------------------------------------------------------------ a body */

const hung = z.array(partSchema).min(1).max(PARTS);
const limbSchema = z.strictObject({
  /** The place where it turns: the hips for a trunk, the neck for a head. */
  hinge: pointSchema,
  parts: hung,
});
/** Two of a kind. The right one is drawn, and the left one is its mirror image. */
const pairSchema = limbSchema.extend({
  /** What only one of them has: a glove, or something that is always in this hand. */
  left: hung.optional(),
  right: hung.optional(),
});
export type Limb = z.infer<typeof limbSchema>;
export type Pair = z.infer<typeof pairSchema>;

/** Somebody with arms and legs. Arms and head hang on the trunk and go with it. */
export const bodySchema = z.strictObject({
  legs: pairSchema,
  trunk: limbSchema,
  arms: pairSchema,
  head: z.strictObject({
    hinge: pointSchema,
    /** What the face lies on, seen from the front: one shape, or several that look like one. */
    skull: hung,
    face: faceSchema,
    /** Everything else up there: hair, ears, a nose, a hat. */
    parts: hung.optional(),
  }),
  /** What else can move: a tail, an ear, a feather. The joints are inside of the parts. */
  moves: movesSchema.optional(),
});
export type Body = z.infer<typeof bodySchema>;

/* ------------------------------------------------------------------ all of them */

/** How somebody is known on paper. */
const known = {
  /** The colour in which they write on maps. */
  pen: hexSchema.optional(),
  /** Their picture on the map of an island and in notes about them, half a metre to every side. */
  sign: sketchSchema.optional(),
  /**
   * Whoever comes along in a boat looks around where it lands: how fast they get from one place to the next, and what
   * they do there, by turns, whatever the island suggests. Left out, they walk and do as the island says.
   */
  visits: z
    .strictObject({ pace: paceSchema.optional(), acts: z.array(z.enum(ACTS)).min(1).max(4).optional() })
    .optional(),
};
export const castArtSchema = z.union([
  /** A thing that is alive: its joints are what they move. */
  z.strictObject({
    thing: wordSchema,
    /** Where their words come from, and where one looks while they speak. Both in the frame of the thing. */
    head: pointSchema,
    face: pointSchema,
    ...known,
  }),
  /** Somebody with a door of their own is known by their picture. */
  z.strictObject({ body: bodySchema, ...known, sign: sketchSchema }),
  /** A figure that the game itself has. Only for a pack that ships with it. */
  z.strictObject({ figure: wordSchema, ...known }),
  /** Whoever writes letters, or calls from far away. Their colour is all that one ever sees of them. */
  z.strictObject({ ...known, pen: hexSchema }),
]);
export type CastArt = z.infer<typeof castArtSchema>;
