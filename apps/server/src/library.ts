import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import type { Catalogue } from '@wimpelbucht/rules';
import { readContent } from '@wimpelbucht/rules/files';
import { sha256 } from './secrets.ts';

/** All goods, islands and stories a household plays with, in one piece. */
export interface Volume {
  content: Catalogue;
  /** The sum of the content. A page keeps it under this name and never has to ask twice. */
  id: string;
  /** As it is sent. */
  packed: Buffer;
  /** The content and the rules. A logbook can only be read with the version it was written with. */
  version: string;
}

/**
 * Where the content comes from. So far there is one folder for everybody. Packs of islands and stories will add to it,
 * and then every household gets what it has bought sea charts for.
 */
export interface Library {
  volumeFor(household: string): Volume;
}

export function bind(content: Catalogue, rules = rulesSum()): Volume {
  const text = JSON.stringify(content);
  const id = sha256(text).slice(0, 24);
  return { content, id, packed: gzipSync(text), version: `${rules}.${id}` };
}

/** packs: the folder with those that ship with the game. */
export function openLibrary(folder: string, packs: string): Library {
  const volume = bind(readContent(folder, packs));
  return { volumeFor: () => volume };
}

/** The sum of the rules as they run. Whoever changes a line of them changes it. */
export function rulesSum(): string {
  const folder = dirname(fileURLToPath(import.meta.resolve('@wimpelbucht/rules')));
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.js'));
  return sha256(
    files
      .toSorted()
      .map((file) => readFileSync(join(folder, file), 'utf8'))
      .join('\n'),
  ).slice(0, 12);
}
