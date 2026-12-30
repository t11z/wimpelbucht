/* What all tests need: the real content of the game, the sample pack, and a way to break something in it. */
import { fileURLToPath } from 'node:url';
import type { Catalogue, Files } from '@wimpelbucht/rules';
import { readContent } from '@wimpelbucht/rules/files';
import { filesOf } from '../src/files.ts';
import { type Origin, open, type Pack } from '../src/index.ts';

const folder = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export const base: Catalogue = readContent(folder('../../../content'), folder('../../../packs'));
export const files: Files = filesOf(folder('../sample'));

/** The sample, or a pack made of other files. */
export function packOf(from: Files = files, origin?: Origin): Pack {
  const { pack, problems } = open(from, origin);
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
/** The sample as if it came with the game: nothing stands in front of its names, and nobody buys a chart for it. */
export const plain: Files = changed(
  'pack.json',
  (about) => Reflect.deleteProperty(about, 'chart'),
  Object.fromEntries(Object.entries(files).map(([path, text]) => [path, text.replaceAll('"sample.', '"')])),
);
/** The same files, and somebody who lives on the island. "prefix" is what stands in front of the names there. */
export function lived(from: Files, prefix: string): Files {
  const id = `${prefix}crab`;
  const talk = { sideways: { begin: { who: id } } };
  const crab = { id, voice: { pitch: 300, pace: 1, timbre: 'round' }, lives: `${prefix}isle` };
  const texts = { loved: { stone: 'Ein Stein! Darunter wohnt es sich gut.' }, thanks: ['Danke.'], later: 'Später.' };
  return {
    ...from,
    'cast/crab.json': JSON.stringify({ ...crab, texts: { de: { name: 'Krabbe' } } }),
    'homes/crab.json': JSON.stringify({
      id,
      loves: ['stone'],
      talks: { outside: talk },
      texts: { de: { ...texts, lines: { 'sideways.begin': 'Seitwärts ist auch vorwärts.' } } },
    }),
  };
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
