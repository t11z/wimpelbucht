import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Approval, type Key, PURPOSE } from '../../src/post.ts';

/*
 * Signing with ssh-keygen. It does not matter whether the key lies on this disk or has to be plugged in: ssh-keygen asks
 * for the PIN and waits for a finger, and the private half of a key is never seen by anybody, this program included.
 */

/** Windows brings along one that knows the keys made of metal. The one that comes with Git may be found first, and may not. */
function program(): string {
  const own = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'OpenSSH', 'ssh-keygen.exe');
  return process.env.SSH_KEYGEN ?? (process.platform === 'win32' && existsSync(own) ? own : 'ssh-keygen');
}

/** What ssh-keygen makes of the text, with the key in this file. */
export function sign(text: string, file: string): Approval {
  const folder = mkdtempSync(join(tmpdir(), 'wimpelbucht-'));
  try {
    const sheet = join(folder, 'sheet');
    writeFileSync(sheet, text);
    const { status, error } = spawnSync(program(), ['-Y', 'sign', '-f', file, '-n', PURPOSE, sheet], {
      stdio: 'inherit',
    });
    if (error) throw new Error(`There is no ssh-keygen here: ${error.message}`);
    if (status !== 0) throw new Error(`Nobody has signed with ${file}.`);
    return { ssh: readFileSync(`${sheet}.sig`, 'utf8') };
  } finally {
    // On Windows somebody else may still be looking at a new file.
    rmSync(folder, { recursive: true, maxRetries: 5 });
  }
}

/** The first two words of a file .pub. */
export const publicOf = (file: string): string => readFileSync(file, 'utf8').trim().split(/\s+/).slice(0, 2).join(' ');

/** Whether what lies in this file is one of these keys, as far as anybody can tell. */
export const isOneOf = (keys: readonly Key[], file: string): boolean =>
  !existsSync(`${file}.pub`) || keys.some((key) => 'ssh' in key && key.ssh === publicOf(`${file}.pub`));

/** Where on this computer these keys lie: the files that ssh-keygen has written, beside those that end in .pub. */
export function filesFor(keys: readonly Key[], folder = join(homedir(), '.ssh')): string[] {
  const names = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.pub')) : [];
  const files = names.map((name) => join(folder, name.slice(0, -'.pub'.length)));
  return files.filter((file) => existsSync(file) && isOneOf(keys, file));
}

/** What ssh-keygen -l says about a key, so that somebody can compare the two. */
export const printOf = (key: Key): string =>
  'ssh' in key
    ? `SHA256:${createHash('sha256')
        .update(Buffer.from(key.ssh.split(' ')[1] ?? '', 'base64'))
        .digest('base64')
        .replace(/=+$/, '')}`
    : `a passkey for ${key.site}`;
