import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check } from '@wimpelbucht/packs';
import { buildApp } from './app.ts';
import { loadConfig, postFromEnv } from './config.ts';
import { DB_FILE, migrate, openDb } from './db.ts';
import { DELIVERIES, takeIn } from './delivery.ts';
import { openLibrary } from './library.ts';
import { isTime } from './postman.ts';
import * as store from './store.ts';
import { update } from './update.ts';

const MINUTE = 60_000;
const PURGE_INTERVAL = 60 * MINUTE;
/** So often the server looks whether it is time to ask for new packs. */
const POST_INTERVAL = 10 * MINUTE;

/** The code goes to the log as plain text: whoever can read the log of the container owns the server. */
function printWelcome(origin: string, code: string): void {
  const lines = [
    'Nobody lives in this bay yet.',
    `Open:  ${origin}`,
    `Code:  ${code}`,
    'It works once, and there is a new one whenever the server starts.',
  ];
  const rule = '-'.repeat(Math.max(...lines.map((line) => line.length)) + 2);
  process.stdout.write(`\n${rule}\n${lines.map((line) => ` ${line}`).join('\n')}\n${rule}\n\n`);
}

/** The number the page got when it was built. A page with another one loads itself again. */
export function buildOf(webRoot: string | null): string | null {
  const file = webRoot === null ? null : join(webRoot, 'build.json');
  if (file === null || !existsSync(file)) return null;
  return (JSON.parse(readFileSync(file, 'utf8')) as { id: string }).id;
}

/**
 * Asks for new packs, in a process of its own: to look at them closely takes a few seconds, and until then nobody could
 * take a step here. As soon as it has written something down, the tables notice.
 */
function sendPostman(done: (code: number | null, said: string[]) => void): ChildProcess {
  const [program, main = ''] = process.argv as [string, string?];
  const options = process.execArgv.filter((option) => !option.startsWith('--watch'));
  const child = spawn(program, [...options, main, 'fetch', '--daily'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 10 * MINUTE,
  });
  let said = '';
  for (const stream of [child.stdout, child.stderr])
    stream.setEncoding('utf8').on('data', (text: string) => {
      said += text;
    });
  child.on('error', (error) => done(null, [error.message]));
  child.on('close', (code) => done(code, said.trim().split('\n')));
  return child;
}

export async function serve(): Promise<void> {
  const config = loadConfig();
  const post = postFromEnv();
  // The folder for copies is there from the first day on: one from another computer has to find its place in it.
  const backupDir = join(config.dataDir, 'backups');
  mkdirSync(backupDir, { recursive: true });
  const db = openDb(join(config.dataDir, DB_FILE));
  const migration = migrate(db, { backupDir });
  const library = openLibrary(db, config, post.publishers);
  const app = await buildApp({ config, db, library, build: buildOf(config.webRoot), now: Date.now, logger: true });
  if (migration.from !== migration.to)
    app.log.info({ from: migration.from, to: migration.to, backup: migration.backup }, 'database schema updated');
  // Whoever has a pack keeps it, even if this version of the game would not let it in any more.
  for (const kept of library.kept) {
    const problems = kept.pack ? check(library.game, kept.pack, library.besides(kept.id)) : kept.problems;
    const { id, version } = kept;
    if (problems.length) app.log.warn({ pack: id, version, problems }, 'a pack does not fit this version of the game');
  }
  const deliveries = join(config.dataDir, DELIVERIES);
  mkdirSync(deliveries, { recursive: true });
  for (const { what, folder, id, version, problems } of takeIn(db, library, deliveries)) {
    if (what === 'new') app.log.info({ pack: id, version }, 'a pack has come');
    if (what === 'refused') app.log.warn({ folder, pack: id, version, problems }, 'a pack stays outside');
  }
  const updated = update(db, library, app.tables, backupDir, Date.now());
  if (updated) app.log.info(updated, 'the game is a newer one, and so are the worlds now');
  if (!config.secure) app.log.warn('PUBLIC_URL is not encrypted. Anybody in the same net could read along.');

  store.purgeExpired(db, Date.now());
  const timer = setInterval(() => store.purgeExpired(db, Date.now()), PURGE_INTERVAL);
  timer.unref();

  let postman: ChildProcess | null = null;
  const lookForPacks = () => {
    if (postman || !isTime(db, post, Date.now(), app.tables.isQuiet)) return;
    postman = sendPostman((code, said) => {
      postman = null;
      app.log[code === 0 ? 'info' : 'warn']({ said }, 'the server has asked for new packs');
    });
  };
  const rounds = setInterval(lookForPacks, POST_INTERVAL);
  rounds.unref();

  let stopping = false;
  const stop = (signal: string) => {
    if (stopping) return;
    stopping = true;
    app.log.info({ signal }, 'shutting down');
    clearInterval(timer);
    clearInterval(rounds);
    postman?.kill();
    app.close().then(
      () => db.close(),
      (error) => {
        app.log.error(error);
        process.exitCode = 1;
      },
    );
  };
  process.once('SIGTERM', () => stop('SIGTERM'));
  process.once('SIGINT', () => stop('SIGINT'));

  await app.listen({ port: config.port, host: config.host });
  const code = store.issueFirstCode(db, Date.now());
  if (code) printWelcome(config.origin, code);
  lookForPacks();
}
