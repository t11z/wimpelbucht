import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Files } from '@wimpelbucht/rules';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { approved, hangOut, lastOf, nextList, planOf } from '../scripts/post/drawer.ts';
import { howMuch, pageOf, toRead } from '../scripts/post/words.ts';
import { filesOf } from '../src/files.ts';
import { fileOf, isLater, type Publisher, textOfKeys, unwrap, Worthless } from '../src/post.ts';
import { hand } from './hands.ts';
import { base, changed, files, ships, story } from './sample.ts';

const [one, two] = [hand('one'), hand('two')];
const publisher: Publisher = {
  id: 'test',
  trust: { number: 1, keys: [one.key, two.key] },
  addresses: ['https://packs.example.org/'],
};
const game = { content: base, ships };
const day = new Date('2027-01-03T12:00:00Z');

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'release-'));
});
afterEach(() => rmSync(folder, { recursive: true }));

/** Puts a pack into the folder, as somebody does who works on it. */
function put(name: string, pack: Files): void {
  rmSync(join(folder, 'packs', name), { recursive: true, force: true });
  for (const [path, text] of Object.entries(pack)) {
    const file = join(folder, 'packs', name, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}
/** All that a release does, without anybody at the keyboard. */
function release(ask = one.approve, without: string[] = []) {
  const last = lastOf(folder, publisher);
  const { steps, same, problems } = planOf(folder, last, game, without);
  if (problems.length) throw new Error(problems.join('\n'));
  const packs = [...same, ...steps.map(({ parcel }) => parcel)];
  const list = approved(nextList(last, publisher, packs, day), ask);
  return hangOut(folder, publisher, { changes: last?.notice.changes ?? [], list }, steps);
}
const newer = (from: Files, version: number) =>
  changed('pack.json', (about) => Object.assign(about, { version }), from);
/** As little as a pack may be. Without an island nobody can buy a chart to it. */
const tiny = changed('pack.json', (about) => Object.assign(about, { id: 'tiny', chart: undefined }), {
  'pack.json': files['pack.json'] as string,
  'LICENSE.md': 'MIT',
});

// All packs are checked together every time, as they are before a real release, and that takes a while.
describe('a release', { timeout: 60_000 }, () => {
  it('hangs out a list and one file for each pack', () => {
    put('sample', files);
    put('tiny', tiny);
    const { list, by } = release();
    expect(list).toMatchObject({ number: 1, day: '2027-01-03', addresses: publisher.addresses });
    expect(list.packs.map(({ id, version }) => `${id} ${version}`)).toEqual(['sample 1', 'tiny 1']);
    expect(by.name).toBe('one');
    expect(readdirSync(join(folder, 'post')).sort()).toEqual(['notice-1.json', 'sample-1.json.gz', 'tiny-1.json.gz']);
    for (const parcel of list.packs)
      expect(unwrap(readFileSync(join(folder, 'post', fileOf(parcel))), parcel)).toEqual(
        parcel.id === 'sample' ? files : tiny,
      );
  });

  it('takes along only what has changed, and only with a higher number', () => {
    put('sample', files);
    put('tiny', tiny);
    const first = release();
    expect(planOf(folder, first, game)).toEqual({ steps: [], problems: [], same: first.list.packs });

    const other = changed('goods.json', (goods) => Object.assign(goods[0].texts.de, { one: 'Tau' }));
    put('sample', other);
    expect(planOf(folder, first, game).problems).toEqual(['sample: the version is 1 and has to be higher than 1']);
    put('sample', newer(other, 2));
    const second = release(two.approve);
    expect(second.list.packs.map(({ id, version }) => `${id} ${version}`)).toEqual(['sample 2', 'tiny 1']);
    expect(second.list.packs[1]).toEqual(first.list.packs[1]);
    expect(isLater(second, first)).toBe(true);
    expect(second.by.name).toBe('two');
    // The older file stays. Somebody may be fetching it at this moment.
    expect(readdirSync(join(folder, 'post'))).toContain('sample-1.json.gz');
  });

  it('never takes a pack away unless somebody says so', () => {
    put('sample', files);
    put('tiny', tiny);
    release();
    rmSync(join(folder, 'packs', 'tiny'), { recursive: true });
    expect(() => release()).toThrow('tiny: it is on the last list');
    expect(release(one.approve, ['tiny']).list.packs.map(({ id }) => id)).toEqual(['sample']);
  });

  it('finds what is wrong with a pack before anybody signs', () => {
    put('other', files);
    put('tiny', { ...tiny, 'pack.json': '{' });
    const { problems } = planOf(folder, null, game);
    expect(problems).toContain('other: the pack in this folder is called "sample"');
    expect(problems.join('\n')).toContain('tiny, pack.json');
  });

  it('writes nothing that a server would not believe', () => {
    put('sample', files);
    expect(() => release(hand('stranger').approve)).toThrow(Worthless);
    expect(readdirSync(folder)).toEqual(['packs']);
    // And nobody has changed anything in it by hand.
    release();
    const file = join(folder, 'post', 'notice-1.json');
    writeFileSync(file, readFileSync(file, 'utf8').replace('\\"number\\":1', '\\"number\\":2'));
    expect(() => release()).toThrow('nobody we know');
  });

  it('says which file is not the one that has gone out', () => {
    put('tiny', tiny);
    release();
    const file = join(folder, 'post', 'tiny-1.json.gz');
    writeFileSync(file, readFileSync(file).subarray(1));
    expect(() => release()).toThrow(/tiny-1\.json\.gz: this is not the file/);
    rmSync(file);
    expect(() => release()).toThrow(/tiny-1\.json\.gz: ENOENT/);
  });

  it('goes on after the keys have changed', () => {
    put('sample', files);
    const { notice } = release();
    const three = hand('three');
    const text = textOfKeys({ number: 2, keys: [two.key, three.key] });
    const change = { text, approvals: [two.approve(text), three.approve(text)] };
    // The list was approved with the key that has gone, so it needs somebody else.
    expect(() => hangOut(folder, publisher, { ...notice, changes: [change] })).toThrow(Worthless);
    const last = lastOf(folder, publisher);
    const list = approved(nextList(last, publisher, last?.list.packs ?? [], day), three.approve);
    expect(hangOut(folder, publisher, { list, changes: [change] }).by.name).toBe('three');
    put('sample', newer(files, 2));
    expect(() => release(one.approve)).toThrow(Worthless);
    expect(release(two.approve)).toMatchObject({ trust: { number: 2 }, list: { number: 3 } });
  });
});

/** Everything that stands below the name of a language. */
const below = (value: unknown, isText = false): string[] =>
  typeof value === 'string'
    ? [value].filter(() => isText)
    : Object.entries(value ?? {}).flatMap(([key, inner]) => below(inner, isText || key === 'de'));

describe('what there is to read', () => {
  it('is all of a pack that is new', () => {
    const sheets = toRead({}, story);
    expect(sheets.map(({ path }) => path)).toContain('LICENSE.md');
    const words = sheets.flatMap((sheet) => sheet.words);
    expect(words.every(({ what }) => what === 'new')).toBe(true);
    const texts = Object.entries(story).flatMap(([path, text]) =>
      path.endsWith('.json') ? below(JSON.parse(text)) : [],
    );
    expect(texts.length).toBeGreaterThan(10);
    for (const text of texts) expect(words.map((word) => word.text)).toContain(text);
    expect(howMuch(sheets)).toContain(`new texts: ${words.length}, `);
  });

  it('is only what has changed in the next version, among what stands around it', () => {
    const later = changed(
      'goods.json',
      (goods) => {
        goods[0].texts.de.many = 'Dicke Taue';
        // The other one only has another place in the list.
        goods.reverse();
      },
      newer(files, 2),
    );
    const sheets = toRead(files, later);
    expect(sheets.map(({ path }) => path)).toEqual(['goods.json']);
    const fresh = sheets.flatMap((sheet) => sheet.words).filter(({ what }) => what === 'new');
    expect(fresh).toEqual([{ where: 'sample.rope › many', text: 'Dicke Taue', what: 'new', instead: 'Seile' }]);
    const page = pageOf('Neu', [{ title: 'Probierinsel', sheets, others: ['pack.json'] }]);
    expect(page).toContain('<del>Seile</del>Dicke Taue');
    expect(page).toContain('pack.json');
  });

  it('is told as often as it is there, even if two things have the same name', () => {
    const twice = ['Hier steht etwas', 'Und hier noch etwas'].map((text) => ({ id: 'same', texts: { de: { text } } }));
    const [sheet] = toRead({}, { 'goods.json': JSON.stringify(twice) });
    expect(sheet?.words).toEqual([
      { where: 'same › text', text: 'Hier steht etwas', what: 'new' },
      { where: 'same › text (2)', text: 'Und hier noch etwas', what: 'new' },
    ]);
  });

  it('is told even where nobody expects it, and shown as it stands there', () => {
    const odd = changed('pack.json', (about) => Object.assign(about, { note: 'Hier steht <b>etwas</b>' }));
    const sheets = toRead(files, odd);
    expect(sheets[0]?.words.some(({ text }) => text.includes('etwas'))).toBe(true);
    expect(pageOf('Neu', [{ title: '', sheets, others: [] }])).toContain('Hier steht &lt;b&gt;etwas&lt;/b&gt;');
  });
});

it('does not matter which system has written the files', () => {
  put('sample', Object.fromEntries(Object.entries(files).map(([path, text]) => [path, text.replaceAll('\n', '\r\n')])));
  expect(filesOf(join(folder, 'packs', 'sample'))).toEqual(files);
});
