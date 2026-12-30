import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { DB_FILE, migrate, openDb } from './db.ts';
import { openLibrary } from './library.ts';
import * as store from './store.ts';
import { update } from './update.ts';

const PURGE_INTERVAL = 60 * 60_000;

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

export async function serve(): Promise<void> {
  const config = loadConfig();
  // The folder for copies is there from the first day on: one from another computer has to find its place in it.
  const backupDir = join(config.dataDir, 'backups');
  mkdirSync(backupDir, { recursive: true });
  const db = openDb(join(config.dataDir, DB_FILE));
  const migration = migrate(db, { backupDir });
  const library = openLibrary(config.contentDir, config.packsDir);
  const app = await buildApp({ config, db, library, build: buildOf(config.webRoot), now: Date.now, logger: true });
  if (migration.from !== migration.to)
    app.log.info({ from: migration.from, to: migration.to, backup: migration.backup }, 'database schema updated');
  const updated = update(db, library, app.tables, backupDir, Date.now());
  if (updated) app.log.info(updated, 'the game is a newer one, and so are the worlds now');
  if (!config.secure) app.log.warn('PUBLIC_URL is not encrypted. Anybody in the same net could read along.');

  store.purgeExpired(db, Date.now());
  const timer = setInterval(() => store.purgeExpired(db, Date.now()), PURGE_INTERVAL);
  timer.unref();

  let stopping = false;
  const stop = (signal: string) => {
    if (stopping) return;
    stopping = true;
    app.log.info({ signal }, 'shutting down');
    clearInterval(timer);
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
}
