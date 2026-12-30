import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { type Approval, approvedBy, type Key, PUBLISHERS, type Publisher, publishersIn } from '../../src/post.ts';
import { filesFor, isOneOf, sign } from './pen.ts';

/* What the commands for handing out packs have in common, all of it between a person and a keyboard. */

/** Who hands out these packs. A file with other ones is for trying things out. */
export function publisherIn(file?: string): Publisher {
  const [publisher] = file ? publishersIn(readFileSync(file, 'utf8')) : PUBLISHERS;
  if (!publisher)
    throw new Error('The game believes nobody yet. The first keys belong into packages/packs/src/root.ts.');
  return publisher;
}

/**
 * Whoever is at the computer signs with one of these keys. If the first one is not at hand, the next one is asked for.
 * file: the one to begin with.
 */
export const signedBy =
  (keys: readonly Key[], file?: string) =>
  (text: string): Approval => {
    const files = new Set([...(file && isOneOf(keys, file) ? [file] : []), ...filesFor(keys)]);
    if (!files.size)
      throw new Error(
        'None of the keys that count lies in .ssh in your own folder. Name its file with --key. For a key made of metal "ssh-keygen -K" writes that file again.',
      );
    for (const one of files) {
      console.log(`\nSigning with ${one}. A key made of metal has to be plugged in, and wants to be touched.`);
      try {
        const approval = sign(text, one);
        if (approvedBy(text, [approval], keys)) return approval;
        console.error('That one does not count, or it has not asked for what it has to ask for.');
      } catch (error) {
        console.error((error as Error).message);
      }
    }
    throw new Error('Nobody has signed, so nothing has changed.');
  };

/** One line that somebody types. Nothing if there is nobody. */
export async function ask(question: string): Promise<string> {
  const desk = createInterface({ input: process.stdin });
  process.stdout.write(question);
  for await (const line of desk) {
    desk.close();
    return line.trim();
  }
  return '';
}

/** Runs a command, and says in one line what has gone wrong. */
export function run(command: () => Promise<void> | void): void {
  Promise.resolve()
    .then(command)
    .catch((error: Error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
