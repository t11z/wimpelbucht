import { type Files, LANGUAGES } from '@wimpelbucht/rules';

/*
 * Nothing goes out that nobody has read. This collects what there is to read in a pack, and makes a page of it on which
 * everything new stands out from what was there before.
 */

/** Something that people will read, and where it stands in its file. */
export interface Words {
  where: string;
  text: string;
  /** known: it was in this file before, maybe in another place. */
  what: 'new' | 'known';
  /** What has stood in this place until now, if it is gone. */
  instead?: string;
}
export interface Sheet {
  path: string;
  words: Words[];
}
/** What there is to read in the newer files. Those with nothing new in them are left out. */
export function toRead(before: Files, after: Files): Sheet[] {
  return Object.keys(after)
    .toSorted()
    .flatMap((path) => {
      const [old, now] = [before, after].map((files) => wordsIn(path, files[path])) as [Placed, Placed];
      const [known, still] = [old, now].map((placed) => new Set(placed.values())) as [Set<string>, Set<string>];
      const words = [...now].map(([where, text]): Words => {
        if (known.has(text)) return { where, text, what: 'known' };
        const instead = old.get(where);
        return { where, text, what: 'new', ...(instead && !still.has(instead) ? { instead } : {}) };
      });
      return words.some(({ what }) => what === 'new') ? [{ path, words }] : [];
    });
}

/** By the place where it stands. */
type Placed = Map<string, string>;

/** Everything that stands below the name of a language. Whatever else looks like words is told as well. */
function wordsIn(path: string, text = ''): Placed {
  const out: Placed = new Map();
  if (!path.endsWith('.json')) {
    for (const [at, part] of text.split(/\n{2,}/).entries()) if (part.trim()) out.set(String(at + 1), part.trim());
    return out;
  }
  // If two things have the same name, none of them may hide the other one.
  const put = (where: string, words: string): void => {
    let place = where;
    for (let nth = 2; out.has(place); nth += 1) place = `${where} (${nth})`;
    out.set(place, words);
  };
  const walk = (value: unknown, where: readonly string[], isText: boolean): void => {
    if (typeof value === 'string') {
      if (isText || SENTENCE.test(value)) put(where.join(' › '), value);
    } else if (Array.isArray(value)) {
      for (const [at, entry] of value.entries()) walk(entry, [...where, nameOf(entry) ?? String(at + 1)], isText);
    } else if (value && typeof value === 'object') {
      for (const [key, entry] of Object.entries(value)) {
        const isLanguage = (LANGUAGES as readonly string[]).includes(key);
        walk(entry, isLanguage || key === 'texts' ? where : [...where, key], isText || isLanguage);
      }
    }
  };
  walk(JSON.parse(text || 'null'), [], false);
  return out;
}
/** Two words with a blank between them. No name, no colour and no line of a drawing looks like that. */
const SENTENCE = /\p{L}{2,}[,.!?]? \p{L}{2,}/u;
const nameOf = (entry: unknown): string | null =>
  entry && typeof entry === 'object' && 'id' in entry && typeof entry.id === 'string' ? entry.id : null;

/** How much of it is new, and how long somebody will need who takes their time. */
export function howMuch(sheets: readonly Sheet[]): string {
  const fresh = sheets.flatMap((sheet) => sheet.words.filter(({ what }) => what === 'new'));
  if (!fresh.length) return 'nothing new to read';
  const words = fresh.reduce((sum, { text }) => sum + text.split(/\s+/).length, 0);
  const minutes = Math.ceil(words / 150);
  return `new texts: ${fresh.length}, with ${words} words, for about ${minutes} min`;
}

export interface Chapter {
  title: string;
  sheets: readonly Sheet[];
  /** Files that have changed as well, with nothing new to read in them. */
  others: readonly string[];
}
/** All of it as one page that needs nothing from anywhere. */
export function pageOf(title: string, chapters: readonly Chapter[]): string {
  const entry = ({ where, text, what, instead }: Words) =>
    `<div class="${what}"><small>${safe(where)}</small><p>${instead ? `<del>${safe(instead)}</del>` : ''}${safe(text)}</p></div>`;
  const chapter = ({ title: name, sheets, others }: Chapter) => {
    const files = sheets.map(({ path, words: all }) => `<h3>${safe(path)}</h3>${all.map(entry).join('\n')}`);
    const rest = others.length
      ? `<h3>Changed as well, with nothing to read</h3><p>${others.map(safe).join('<br>')}</p>`
      : '';
    return `<h2>${safe(name)}</h2><p>${howMuch(sheets)}</p>${files.join('\n')}${rest}`;
  };
  return `<!doctype html>
<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(title)}</title>
<style>
  :root { color-scheme: light dark }
  body { font: 18px/1.5 system-ui, sans-serif; max-width: 44rem; margin: 2rem auto; padding: 0 1rem }
  h2 { margin-top: 3rem; border-top: 3px solid; padding-top: 1rem }
  h3 { margin: 2rem 0 .5rem; font: 15px ui-monospace, monospace; opacity: .7 }
  div { border-left: 4px solid #2a9d8f; padding-left: .8rem; margin: .6rem 0 }
  div.known { border-color: transparent; opacity: .45 }
  small { opacity: .6 }
  p { margin: 0; white-space: pre-wrap }
  del { display: block; color: #c0392b }
</style>
<h1>${safe(title)}</h1>
<p>What stands beside a green line is new. What was there before is pale, and what is gone is struck out.</p>
${chapters.map(chapter).join('\n')}
</html>
`;
}
const safe = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
