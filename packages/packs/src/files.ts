import { join } from 'node:path';
import type { Files } from '@wimpelbucht/rules';
import { filesOf as all, shippedIn } from '@wimpelbucht/rules/files';
import { LIMITS, type Origin, open, type Pack } from './pack.ts';

/** What belongs to the making of a pack and is never delivered: scripts, sketches, notes. */
const WORKSHOP = 'workshop';

/** All files of a folder that are part of the pack. Only for Node. */
export const filesOf = (folder: string): Files => all(folder, { without: [WORKSHOP], most: LIMITS.file });

/** Reads the folder of a pack and refuses it as a whole if anything in it is wrong. */
export function readPack(folder: string, origin?: Origin): Pack {
  const { pack, problems } = open(filesOf(folder), origin);
  if (!pack) throw new Error(`${folder} is no pack.\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  return pack;
}

/** All packs that ship with the game. */
export function readShipped(folder: string): Pack[] {
  return shippedIn(folder).map((name) => {
    const pack = readPack(join(folder, name), { ships: true });
    if (pack.about.id !== name) throw new Error(`The pack in ${name} is called "${pack.about.id}".`);
    return pack;
  });
}
