import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { readShipped } from '@wimpelbucht/packs/files';
import { readContent } from '@wimpelbucht/rules/files';
import { defineConfig, type Plugin } from 'vite';

/** Which release this is. The page says so where it tells of itself. */
const { version } = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../package.json'), 'utf8')) as {
  version: string;
};
const CONTENT = resolve(import.meta.dirname, '../../content');
const PACKS = resolve(import.meta.dirname, '../../packs');

/** Something out of these folders as a module of its own, checked while it is packed. */
function written(name: string, folders: string[], read: () => string): Plugin {
  const id = `virtual:${name}`;
  return {
    name: `wimpelbucht:${name}`,
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(module) {
      if (module !== `\0${id}`) return undefined;
      // Whoever writes a sentence sees it at the next look at the page.
      for (const folder of folders)
        for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }))
          if (file.endsWith('.json')) this.addWatchFile(join(folder, file));
      return read();
    },
  };
}
/** The content of the game and of the packs that ship with it. The page of a household has none: its server knows it. */
const content = (alone: boolean) =>
  written(
    'content',
    alone ? [CONTENT, PACKS] : [],
    () => `export const content = ${alone ? JSON.stringify(readContent(CONTENT, PACKS)) : 'null'};`,
  );
/** What those packs look like. This belongs to the page, whoever keeps the world. */
const packs = () =>
  written(
    'packs',
    [PACKS],
    () =>
      `export const packs = ${JSON.stringify(readShipped(PACKS).map(({ about, art }) => ({ id: about.id, art })))};`,
  );

/** Whoever passes the page on passes the licenses on with it. */
function licenses(packages: string[]): Plugin {
  const texts = packages.map((name) => {
    const folder = resolve(import.meta.dirname, '../../node_modules', name);
    const file = readdirSync(folder).find((one) => /^LICENSE(\.md)?$/.test(one));
    if (!file) throw new Error(`${name} does not say under which license it comes.`);
    return `${name}\n\n${readFileSync(join(folder, file), 'utf8').trim()}\n`;
  });
  return {
    name: 'wimpelbucht:licenses',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: texts.join(`\n${'-'.repeat(80)}\n\n`) });
    },
  };
}

/** The server tells every page which one belongs to it. A tablet that has been asleep during an update loads itself again. */
function named(build: string): Plugin {
  return {
    name: 'wimpelbucht:build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'build.json', source: `${JSON.stringify({ id: build })}\n` });
    },
  };
}

/** What the page for a single player says about itself where it is one of many. */
function described(text: string): Plugin {
  return {
    name: 'wimpelbucht:described',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'claude:search', content: text }, injectTo: 'head' }],
  };
}

/** Text gets to the tablets at a quarter of its size. It is packed once, and not anew for everybody who asks. */
function packed(): Plugin {
  return {
    name: 'wimpelbucht:packed',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      for (const [name, file] of Object.entries(bundle)) {
        if (!dir || !/^assets\/.*\.(js|css|svg)$/.test(name)) continue;
        const source = file.type === 'chunk' ? file.code : file.source;
        writeFileSync(join(dir, `${name}.gz`), gzipSync(source, { level: 9 }));
        writeFileSync(join(dir, `${name}.br`), brotliCompressSync(source));
      }
    },
  };
}

const ABOUT =
  'Wimpelbucht für eine Person: durch die Bucht gehen, sammeln, Felder und Werkstätten bauen, handeln, das eigene Haus umbauen, die Bewohner in ihren Häusern besuchen und mit dem Boot nach Norwegen fahren.';

/**
 * There are two pages in here. The one of a household gets everything from its server. "--mode alone" makes the one for
 * a single player: it needs no server, and the content comes along with it.
 */
export default defineConfig(({ mode, command }) => {
  const alone = mode === 'alone';
  const build = command === 'build' && !alone ? randomBytes(9).toString('base64url') : null;
  return {
    // The page runs in whatever folder it is put.
    base: './',
    define: { __BUILD__: JSON.stringify(build), __VERSION__: JSON.stringify(version) },
    plugins: [
      content(alone),
      packs(),
      licenses([
        'three',
        '@fontsource/andika',
        '@fontsource/shantell-sans',
        '@fontsource/stardos-stencil',
        // Only the page of a household draws a code for the devices of the others, and asks the host for a passkey.
        ...(alone ? [] : ['lean-qr', '@simplewebauthn/browser']),
      ]),
      ...(build ? [named(build), packed()] : []),
      ...(alone ? [described(ABOUT)] : []),
    ],
    build: {
      target: 'es2023',
      chunkSizeWarningLimit: 4096,
      // The server of a household lets nothing in that is written into the page itself.
      assetsInlineLimit: 0,
      modulePreload: { polyfill: false },
    },
    server: {
      proxy: {
        '/api': { target: 'http://localhost:8080', ws: true },
      },
    },
  };
});
