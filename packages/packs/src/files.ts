import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { type Files, LIMITS, open, type Pack } from './pack.ts';

/** What belongs to the making of a pack and is never delivered: scripts, sketches, notes. */
const WORKSHOP = 'workshop';

/** All files of a folder that are part of the pack. Only for Node. */
export function filesOf(folder: string): Files {
  const out: Record<string, string> = {};
  const walk = (at: string): void => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const file = join(at, entry.name);
      const path = relative(folder, file).split(sep).join('/');
      if (path === WORKSHOP || entry.name.startsWith('.')) continue;
      // Nothing in a pack leads out of its folder.
      if (entry.isSymbolicLink()) throw new Error(`${path} is a link.`);
      if (entry.isDirectory()) walk(file);
      else if (statSync(file).size > LIMITS.file) throw new Error(`${path} is too large.`);
      else out[path] = readFileSync(file, 'utf8');
    }
  };
  walk(folder);
  return out;
}

/** Reads the folder of a pack and refuses it as a whole if anything in it is wrong. */
export function readPack(folder: string): Pack {
  const { pack, problems } = open(filesOf(folder));
  if (!pack) throw new Error(`${folder} is no pack.\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  return pack;
}
