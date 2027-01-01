import { existsSync, readFileSync } from 'node:fs';
import { isIP, isIPv4 } from 'node:net';
import { resolve } from 'node:path';
import { PUBLISHERS, type Publisher, publishersIn } from '@wimpelbucht/packs/post';

export type Config = {
  /** Origin the browser sees, for example https://bucht.example. */
  origin: string;
  port: number;
  host: string;
  dataDir: string;
  /** Whether to believe what the header X-Forwarded-For says about who is asking. */
  trustProxy: boolean;
  /** Whether the origin is encrypted. Without it anybody in the same net could read along. */
  secure: boolean;
  /** The name passkeys are made for, or null: they need an encrypted address with a name of its own. */
  passkeysFor: string | null;
  /** Directory with the built page, or null when it is served elsewhere (development). */
  webRoot: string | null;
  rateLimit: boolean;
} & Folders;

/** What the game is made of. */
export interface Folders {
  /** Directory with goods, islands and stories, and the one with the packs that ship with the game. */
  contentDir: string;
  packsDir: string;
}

type Env = Record<string, string | undefined>;

export function dataDirFromEnv(env: Env = process.env): string {
  return resolve(env.DATA_DIR ?? '/data');
}

export function foldersFromEnv(env: Env = process.env): Folders {
  const beside = (name: string) => resolve(import.meta.dirname, '../../..', name);
  return {
    contentDir: resolve(env.CONTENT_DIR ?? beside('content')),
    packsDir: resolve(env.PACKS_DIR ?? beside('packs')),
  };
}

/** Where the server looks for new packs. */
export interface Post {
  /** Those whom it believes. If there is nobody, nobody is asked. */
  publishers: readonly Publisher[];
  /** Addresses that whoever runs the server has named. They are asked before all others. */
  own: readonly string[];
}

export function postFromEnv(env: Env = process.env): Post {
  const words = (env.PACKS_FROM ?? '').split(/[\s,]+/).filter(Boolean);
  if (words.join() === 'nowhere') return { publishers: [], own: [] };
  const own = words.map((word) => {
    const url = URL.parse(word);
    if (!url || !mayAsk(url) || url.search || url.hash)
      throw new Error(`PACKS_FROM: "${word}" has to be "nowhere", or an address that starts with https://`);
    return url.href.replace(/\/?$/, '/');
  });
  // For trying out how packs are handed out, before anybody else gets them.
  const publishers = env.PACKS_PUBLISHERS ? publishersIn(readFileSync(env.PACKS_PUBLISHERS, 'utf8')) : PUBLISHERS;
  return { publishers, own };
}

/** Whether the server may ask there. Without https somebody on the way could read along, except at home. */
export const mayAsk = ({ protocol, hostname }: URL): boolean =>
  protocol === 'https:' || (protocol === 'http:' && isAtHome(hostname));

/** An address that only exists in somebody's home. */
export function isAtHome(hostname: string): boolean {
  if (hostname === 'localhost' || hostname === '[::1]' || /^\[f[cd]/.test(hostname)) return true;
  if (isIPv4(hostname)) return /^(127|10)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\./.test(hostname);
  return !hostname.includes('.') || /\.(local|lan|internal|home\.arpa|fritz\.box)$/.test(hostname);
}

/** Browsers make passkeys for a name only, and trust nothing that is not encrypted, except on the same computer. */
export function passkeysFor({ protocol, hostname }: URL): string | null {
  if (hostname === 'localhost') return hostname;
  return protocol === 'https:' && !isIP(hostname.replace(/^\[|\]$/g, '')) ? hostname : null;
}

export function loadConfig(env: Env = process.env): Config {
  const raw = env.PUBLIC_URL;
  if (!raw) {
    throw new Error(
      'PUBLIC_URL is not set. The server only listens to pages it has delivered itself, so it has to know its address.',
    );
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`PUBLIC_URL is not a valid address: ${raw}`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('PUBLIC_URL must start with https:// or http://');
  }
  if (url.protocol === 'http:' && !isAtHome(url.hostname)) {
    throw new Error('PUBLIC_URL must use https. Plain http only works for addresses within the own home.');
  }
  if (url.pathname !== '/' || url.search || url.hash) {
    throw new Error('PUBLIC_URL must not contain a path. Serving below a sub-path is not supported.');
  }
  const port = Number(env.PORT ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT is not a valid port: ${env.PORT}`);
  }
  const secure = url.protocol === 'https:';
  const defaultWebRoot = resolve(import.meta.dirname, '../../web/dist');
  const webRoot = env.WEB_ROOT ? resolve(env.WEB_ROOT) : existsSync(defaultWebRoot) ? defaultWebRoot : null;
  return {
    origin: url.origin,
    port,
    host: env.HOST ?? '0.0.0.0',
    dataDir: dataDirFromEnv(env),
    // The server speaks no https itself, so with such an address there is a proxy in front of it.
    trustProxy: env.TRUST_PROXY ? /^(1|true|yes)$/i.test(env.TRUST_PROXY) : secure,
    secure,
    passkeysFor: passkeysFor(url),
    webRoot,
    ...foldersFromEnv(env),
    rateLimit: true,
  };
}
