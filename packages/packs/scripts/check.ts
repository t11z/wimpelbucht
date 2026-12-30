/* node packages/packs/scripts/check.ts <folder> [<folder of the version before>]   says what is wrong with a pack */
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gather, readContent } from '@wimpelbucht/rules/files';
import { readPack, readShipped } from '../src/files.ts';
import { check, lost, type Pack, tryOut, wayOf } from '../src/index.ts';

const [folder, before] = process.argv.slice(2);
if (!folder) {
  console.error('Which folder?');
  process.exit(2);
}
const [content, packs] = ['content', 'packs'].map((name) =>
  fileURLToPath(new URL(`../../../${name}`, import.meta.url)),
) as [string, string];
// What lies in packs/ ships with the game. It is checked against the game without it.
const ships = dirname(resolve(folder)) === packs;
let pack: Pack;
let problems: string[];
try {
  pack = readPack(folder, { ships });
  const base = ships ? gather(content, packs, basename(resolve(folder))) : readContent(content, packs);
  const others = readShipped(packs).filter(({ about }) => about.id !== pack.about.id);
  problems = [...check(base, pack, others), ...(before ? lost(readPack(before, { ships }), pack) : [])];
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
// Whoever sets the times on a board wants to know what can be done.
for (const [id, slide] of Object.entries(pack.art.slides)) {
  const course = wayOf(slide);
  const { fast, bells, idle } = tryOut(slide, course);
  const [best, all, none] = [fast, bells, idle].map(({ time }) => `${time.toFixed(1)} s`);
  console.log(
    `${id}: ${Math.round(course.long)} m, ${best} for the time, ${all} for the bells, ${none} with hands off`,
  );
}
const { id, version, format } = pack.about;
for (const problem of problems) console.error(`- ${problem}`);
console.log(`${id} ${version}, format ${format}: ${problems.length ? `${problems.length} problems` : 'fits'}`);
process.exitCode = problems.length ? 1 : 0;
