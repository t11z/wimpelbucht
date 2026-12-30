/*
 * npm run release -- <folder>   shows everything that is new in the packs of a folder, and has somebody sign for it
 *
 *   --check              only look whether it could go out, and sign nothing
 *   --without <pack>     do not hand out this one any more; whoever has it keeps it
 *   --key <file>         sign with this one, instead of any that lies in .ssh and counts
 *   --publishers <file>  who hands out packs, for trying things out
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readContent } from '@wimpelbucht/rules/files';
import { readShipped } from '../src/files.ts';
import { FORMAT } from '../src/index.ts';
import { ask, publisherIn, run, signedBy } from './post/desk.ts';
import { approved, hangOut, lastOf, nextList, planOf, type Step } from './post/drawer.ts';
import { type Chapter, howMuch, pageOf, toRead } from './post/words.ts';

const home = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

run(async () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      check: { type: 'boolean' },
      without: { type: 'string', multiple: true },
      key: { type: 'string' },
      publishers: { type: 'string' },
    },
  });
  const [folder, ...more] = positionals;
  if (!folder) throw new Error('Which folder?');
  // Without the two dashes npm keeps the options for itself, and only what they are about gets here.
  if (more.length) throw new Error(`Nobody knows what "${more[0]}" means here. Options come after "--".`);
  if (FORMAT < 1 && !values.publishers && !values.check)
    throw new Error('The format is provisional. It has to become 1 before the first pack goes out.');
  const publisher = publisherIn(values.publishers);
  const last = lastOf(folder, publisher);
  console.log(
    last
      ? `List ${last.list.number} of ${last.list.day} hangs out, approved with "${last.by.name}".`
      : 'Nothing hangs out yet.',
  );

  const ships = readShipped(home('packs'));
  const plan = planOf(folder, last, { content: readContent(home('content'), home('packs')), ships }, values.without);
  if (plan.problems.length)
    throw new Error(`This cannot go out.\n${plan.problems.map((problem) => `- ${problem}`).join('\n')}`);
  const { steps, same } = plan;
  if (!steps.length && same.length === (last?.list.packs.length ?? 0)) {
    console.log('Nothing is new.');
    return;
  }

  const chapters = steps.map(chapterOf);
  for (const { title, sheets, others } of chapters)
    console.log(`${title}: ${howMuch(sheets)}${others.length ? `, other files: ${others.length}` : ''}`);
  if (same.length) console.log(`As before: ${same.map(({ id, version }) => `${id} ${version}`).join(', ')}`);
  for (const id of values.without ?? [])
    console.log(`Not handed out any more: ${id}. Take its folder away, or it is on the next list again.`);
  if (values.check) return;

  if (steps.length) {
    const page = join(mkdtempSync(join(tmpdir(), 'wimpelbucht-')), 'read.html');
    writeFileSync(page, pageOf('What is new', chapters));
    console.log(`\nAll of it to read: ${page}`);
    show(page);
  }
  const next = nextList(last, publisher, [...same, ...steps.map(({ parcel }) => parcel)], new Date());
  const typed = await ask(
    `Have you read all of it, and may it go out? Then type ${next.number}, the number of this list: `,
  );
  if (typed !== String(next.number)) throw new Error('Then nothing goes out.');

  const { keys } = last?.trust ?? publisher.trust;
  const list = approved(next, signedBy(keys, values.key));
  const done = hangOut(folder, publisher, { changes: last?.notice.changes ?? [], list }, steps);
  console.log(`\nList ${done.list.number} is approved with "${done.by.name}". Commit packs/ and post/, and push both.`);
});

function chapterOf({ parcel: { id, version, texts }, files, before }: Step): Chapter {
  const sheets = toRead(before?.files ?? {}, files);
  const others = Object.keys(files).filter(
    (path) => files[path] !== before?.files[path] && !sheets.some((sheet) => sheet.path === path),
  );
  const name = Object.values(texts)[0]?.name ?? id;
  return { title: `${name} (${id}), ${before ? `version ${before.version} to ${version}` : 'new'}`, sheets, others };
}

/** In a browser, if there is one. */
function show(file: string): void {
  const program = { win32: 'explorer.exe', darwin: 'open' }[process.platform as string] ?? 'xdg-open';
  spawn(program, [file], { stdio: 'ignore', detached: true })
    .on('error', () => undefined)
    .unref();
}
