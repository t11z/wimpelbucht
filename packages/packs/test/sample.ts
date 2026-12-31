/* What all tests need: the real content of the game, the sample pack, and a way to break something in it. */
import { fileURLToPath } from 'node:url';
import type { Catalogue, Files } from '@wimpelbucht/rules';
import { gather, readContent } from '@wimpelbucht/rules/files';
import { filesOf, readShipped } from '../src/files.ts';
import { type Origin, open, type Pack } from '../src/index.ts';

const folder = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export const base: Catalogue = readContent(folder('../../../content'), folder('../../../packs'));
export const files: Files = filesOf(folder('../sample'));
/** The island with the tree, which ships with the game, and the game without it. People live there in houses. */
export const tree: Files = filesOf(folder('../../../packs/treehouse'));
export const treeless: Catalogue = gather(folder('../../../content'), folder('../../../packs'), 'treehouse');
/** The island where the Night sleeps by day, which ships with the game too, and the game without it. */
export const dark: Files = filesOf(folder('../../../packs/nightisle'));
export const nightless: Catalogue = gather(folder('../../../content'), folder('../../../packs'), 'nightisle');
/** A story that happens on an island of the game, and all packs which ship with it. */
export const story: Files = filesOf(folder('../story'));
export const ships: readonly Pack[] = readShipped(folder('../../../packs'));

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
/** Where one talks to somebody on the island of the sample, and where one looks meanwhile. */
export const seat = {
  at: [2.4, 5],
  reach: 1.5,
  body: { at: [2.4, 6], r: 0.4, tall: 1 },
  view: {
    shows: [
      [1, 0, 6],
      [4, 0, 6],
      [2.4, 1.4, 6],
    ],
    look: [2.4, 0.7, 6],
    turn: 180,
    tilt: 10,
    nearest: 4,
  },
};
/** What stands for somebody on a map. */
export const dot = [{ oval: [0, 0, 0.4, 0.4], fill: '#E2574C' }];
/** The same files, and somebody who lives on the island. "prefix" is what stands in front of the names there. */
export function lived(from: Files, prefix: string): Files {
  const id = `${prefix}crab`;
  const talk = { sideways: { begin: { who: id } } };
  const crab = { id, voice: { pitch: 300, pace: 1, timbre: 'round' }, lives: `${prefix}isle` };
  const texts = { loved: { stone: 'Ein Stein! Darunter wohnt es sich gut.' }, thanks: ['Danke.'], later: 'Später.' };
  return {
    ...changed('art/islands/isle.json', ({ people }) => Object.assign(people, { [id]: seat }), from),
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
