/* What all tests need: the real content of the game, the sample pack, and a way to break something in it. */
import { fileURLToPath } from 'node:url';
import type { Catalogue } from '@wimpelbucht/rules';
import { readContent } from '@wimpelbucht/rules/files';
import { filesOf } from '../src/files.ts';
import { type Files, open, type Pack } from '../src/index.ts';

const folder = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export const base: Catalogue = readContent(folder('../../../content'));
export const files: Files = filesOf(folder('../sample'));

/** The sample, or a pack made of other files. */
export function packOf(from: Files = files): Pack {
  const { pack, problems } = open(from);
  if (!pack) throw new Error(problems.join('\n'));
  return pack;
}

// biome-ignore lint/suspicious/noExplicitAny: whoever breaks something does not stick to the types
export type Change = (data: any) => void;
/** The files with something changed in one of them, or without it. */
export function changed(path: string, change: Change | null, from: Files = files): Files {
  if (!change) return Object.fromEntries(Object.entries(from).filter(([name]) => name !== path));
  const data = JSON.parse(from[path] ?? 'null');
  change(data);
  return { ...from, [path]: JSON.stringify(data) };
}
/** The same pack under another name, somewhere else at sea. */
export function twin(id: string, x: number, z: number): Pack {
  const renamed = Object.entries(files).map(([path, text]) => [
    path,
    text.replaceAll('"sample.', `"${id}.`).replaceAll('"id": "sample"', `"id": "${id}"`),
  ]);
  return packOf(
    changed('islands/isle.json', (isle) => Object.assign(isle, { place: { x, z } }), Object.fromEntries(renamed)),
  );
}
