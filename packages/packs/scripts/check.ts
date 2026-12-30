/* node packages/packs/scripts/check.ts <folder> [<folder of the version before>]   says what is wrong with a pack */
import { fileURLToPath } from 'node:url';
import { readContent } from '@wimpelbucht/rules/files';
import { readPack } from '../src/files.ts';
import { check, lost, type Pack } from '../src/index.ts';

const [folder, before] = process.argv.slice(2);
if (!folder) {
  console.error('Which folder?');
  process.exit(2);
}
let pack: Pack;
let problems: string[];
try {
  pack = readPack(folder);
  const base = readContent(fileURLToPath(new URL('../../../content', import.meta.url)));
  problems = [...check(base, pack), ...(before ? lost(readPack(before), pack) : [])];
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
const { id, version, format } = pack.about;
for (const problem of problems) console.error(`- ${problem}`);
console.log(`${id} ${version}, format ${format}: ${problems.length ? `${problems.length} problems` : 'fits'}`);
process.exitCode = problems.length ? 1 : 0;
