import { z } from 'zod';

/*
 * Whose a name is. What the game brings along has plain names, such as "plank". What a pack brings along
 * has the id of the pack in front of it, such as "treehouse.rope". So two packs never argue about a name,
 * and neither does a pack with anything the game thinks of later.
 */

/** The id of a pack. It is short, because it stands in front of everything. */
export const packIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9]{1,15}$/)
  .refine((text) => !(text in {}), 'is a reserved word');

/** The pack that a name belongs to, or null if it is one of the game. */
export const ownerOf = (id: string): string | null => (id.includes('.') ? (id.split('.')[0] ?? null) : null);
/** The name without the pack. Files are called after it. */
export const nameOf = (id: string): string => id.slice(id.indexOf('.') + 1);

/** Something to read. It is shown on a page, so it must not hold anything that a page could take for more than text. */
export const line = (most: number) =>
  z
    .string()
    .min(1)
    .max(most)
    .regex(/^[^<>&]*$/, 'holds markup');
