import { nameOf, plainSchema } from '@wimpelbucht/rules';
import { z } from 'zod';

/*
 * Whose a name is. What the game brings along has plain names, such as "plank", and so has what comes with a pack
 * that ships with the game. What a pack brings along that comes later has the id of the pack in front of it, such
 * as "treehouse.rope". So two packs never argue about a name, and neither does a pack with anything the game thinks
 * of later.
 */

/** The id of a pack. It is short, because it stands in front of everything. */
export const packIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9]{1,15}$/)
  .refine((text) => !(text in {}), 'is a reserved word');

/** The pack that a name belongs to, or null if it is one of the game. */
export const ownerOf = (id: string): string | null => (id.includes('.') ? (id.split('.')[0] ?? null) : null);
export { nameOf };

/** Something to read, at most this long. */
export const line = (most: number) => plainSchema.min(1).max(most);
