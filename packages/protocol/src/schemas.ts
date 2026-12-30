import { actionSchema, idSchema, playerIdSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { BOX_MAX, type Box, NAME_MAX, NOTES_MAX, type Say } from './messages.ts';

/*
 * What the server lets in. Everything here comes from a browser and goes to the others in the household, so nothing
 * gets through that a page could take for more than what it is.
 */

const colour = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const word = z.string().regex(/^[a-z][a-z-]{0,23}$/);

export const nameSchema = z
  .string()
  .trim()
  .normalize()
  .min(1)
  .max(NAME_MAX)
  .regex(/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .’'-]*$/u, 'holds signs that no name has');

export const aboutSchema = z.strictObject({
  name: nameSchema,
  look: z.string().regex(/^[0-9A-Z-]{12,220}$/),
  voice: z.strictObject({
    timbre: word,
    pitch: z.number().min(60).max(1200),
    pace: z.number().min(0.5).max(2),
  }),
  flag: z.strictObject({ sign: word, a: colour, b: colour }),
  boat: z.strictObject({
    hull: word,
    a: colour,
    b: colour,
    sail: word,
    c: colour,
    d: colour,
    print: word,
    bow: word,
  }),
});

/** No place is farther away than this, not even at sea. */
const metres = z.number().min(-20_000).max(20_000);
/** An island, or a place on one: a house, or a room. What comes with a pack has its name in front, and a dot. */
const NAME = '[A-Za-z0-9][A-Za-z0-9_.-]{0,47}';
export const hereSchema = z.strictObject({
  where: z.string().regex(new RegExp(`^${NAME}(:${NAME})?$`)),
  x: metres,
  z: metres,
  y: z.number().min(-20).max(60).optional(),
  face: z.number().min(-1000).max(1000),
  pace: z.number().min(0).max(40),
  does: word.optional(),
  used: z.int().min(0).max(100_000).optional(),
  sees: z.strictObject({ what: word, x: metres, z: metres }).optional(),
});

/** Nobody looks into it but the page that wrote it. It only has to be small, and something JSON can say. */
const notesSchema = z
  .string()
  .max(NOTES_MAX)
  .refine((text) => {
    try {
      const notes: unknown = JSON.parse(text);
      return typeof notes === 'object' && notes !== null && !Array.isArray(notes);
    } catch {
      return false;
    }
  }, 'is no note');

export const saySchema: z.ZodType<Say> = z.discriminatedUnion('t', [
  z.strictObject({ t: z.literal('do'), n: z.int().min(1), action: actionSchema }),
  z.strictObject({ t: z.literal('about'), about: aboutSchema }),
  z.strictObject({ t: z.literal('notes'), notes: notesSchema }),
  z.strictObject({ t: z.literal('here'), here: hereSchema }),
  z.strictObject({ t: z.literal('away'), away: z.boolean() }),
  z.strictObject({ t: z.literal('whole') }),
]);

/** The number of a deed that is not understood otherwise, so that its page gets an answer. */
export const numberSchema = z.object({ t: z.literal('do'), n: z.int().min(1) });

/* ------------------------------------------------------------------ before the game */

/** What a device or a passkey is called in the list of the host. */
const label = z.string().trim().max(60).default('');
export const pairInput = z.strictObject({ code: z.string().min(1).max(40), label });
/** The answer to a ceremony. What the browser says is looked at by whoever knows how to read it. */
export const passkeyInput = z.strictObject({
  id: z.string().min(1).max(60),
  response: z.looseObject({ id: z.string().min(1).max(2048) }),
  label,
});
export const boxInput = z.strictObject({ box: z.string().max(BOX_MAX) });
/** The world in it is looked at by the rules. */
export const boxSchema: z.ZodType<Box> = z.strictObject({
  format: z.literal(1),
  world: z.unknown(),
  players: z.record(playerIdSchema, z.strictObject({ about: aboutSchema, notes: notesSchema })),
});
export const playQuery = z.strictObject({
  player: z.string().regex(/^[A-Za-z0-9_-]{1,31}$/),
  /** Drawn anew whenever a page is opened, so that the server knows whose numbers it hears. */
  run: z.string().regex(/^[A-Za-z0-9_-]{8,32}$/),
});
export { idSchema };
