import { z } from 'zod';
import type { Trust } from './notice.ts';
import { keysIn } from './seal.ts';

/** Somebody who hands out packs for the game: whose word counts, and where it hangs. */
export interface Publisher {
  /** Stays the same for good, because every server keeps what it has got from here under this name. */
  id: string;
  /** The keys at the time this version of the game came out. What has changed since stands in the notice. */
  trust: Trust;
  /** Folders on the internet, each of them with a notice and the packs in it, in the order in which they are asked. */
  addresses: readonly string[];
}

/**
 * Whom the game believes without being told. As long as nobody stands here it asks nobody, and packs are only given to it
 * by hand. With the first keys the sentence goes that says so in docs/OPERATIONS.md, section 7, and in docs/PACKS.md.
 */
export const PUBLISHERS: readonly Publisher[] = [];

const publishersSchema = z.array(
  z.object({
    id: z.string().regex(/^[a-z][a-z0-9-]{0,40}$/),
    trust: z.object({ number: z.int().min(1), keys: z.array(z.unknown()).transform(keysIn) }),
    addresses: z.array(z.url()),
  }),
);
/** The same list from a file, for somebody who tries out how packs are handed out. */
export const publishersIn = (text: string): Publisher[] => publishersSchema.parse(JSON.parse(text));
