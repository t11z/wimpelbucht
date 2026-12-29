import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readContent } from '@wimpelbucht/rules/files';
import { defineConfig, type Plugin } from 'vite';

/** The content as a module of its own, checked while it is packed. */
function content(folder: string): Plugin {
  const id = 'virtual:content';
  return {
    name: 'wimpelbucht:content',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(module) {
      if (module !== `\0${id}`) return undefined;
      // Whoever writes a sentence sees it at the next look at the page.
      for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }))
        if (file.endsWith('.json')) this.addWatchFile(join(folder, file));
      return `export const content = ${JSON.stringify(readContent(folder))};`;
    },
  };
}

/** Whoever passes the page on passes the licenses on with it. */
function licenses(packages: string[]): Plugin {
  const texts = packages.map((name) => {
    const file = resolve(import.meta.dirname, '../../node_modules', name, 'LICENSE');
    return `${name}\n\n${readFileSync(file, 'utf8').trim()}\n`;
  });
  return {
    name: 'wimpelbucht:licenses',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: texts.join(`\n${'-'.repeat(80)}\n\n`) });
    },
  };
}

export default defineConfig({
  // The page runs in whatever folder it is put.
  base: './',
  plugins: [
    content(resolve(import.meta.dirname, '../../content')),
    licenses(['three', '@fontsource/andika', '@fontsource/shantell-sans', '@fontsource/stardos-stencil']),
  ],
  build: { target: 'es2023', chunkSizeWarningLimit: 4096 },
});
