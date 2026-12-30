import { describe, expect, it } from 'vitest';
import {
  fileOf,
  isLater,
  type List,
  type Notice,
  type Parcel,
  read,
  type Signed,
  type Trust,
  textOfKeys,
  textOfList,
  trusted,
  unwrap,
  Worthless,
  wrap,
} from '../src/notice.ts';
import type { Key } from '../src/seal.ts';
import { type Hand, hand } from './hands.ts';
import { files, packOf } from './sample.ts';

const [one, two, three, thief] = [hand('one'), hand('two'), hand('three'), hand('thief')] as const;
const root: Trust = { number: 1, keys: [one.key, two.key] };

const by = (text: string, ...hands: Hand[]): Signed => ({ text, approvals: hands.map((who) => who.approve(text)) });
/** A change of the keys, approved by these. */
const change = (number: number, keys: readonly unknown[], ...hands: Hand[]): Signed =>
  by(textOfKeys({ number, keys: keys as Key[] }), ...hands);
const { parcel } = wrap(files, packOf().about);
const listOf = (number: number, packs: unknown[] = [parcel], more = {}): string =>
  textOfList({ what: 'packs', number, day: '2027-01-03', addresses: [], packs: packs as Parcel[], ...more } as List);
const notice = (list: Signed, ...changes: Signed[]): string => JSON.stringify({ changes, list } satisfies Notice);
const names = (trust: Trust) => trust.keys.map((key) => key.name).join(' ');

describe('a change of the keys', () => {
  it('counts if somebody who may do that has approved it, and every new key works', () => {
    const add = change(2, [one.key, two.key, three.key], one, three);
    expect(trusted(root, [add])).toMatchObject({ number: 2 });
    expect(names(trusted(root, [add]))).toBe('one two three');
    // Whoever strikes off a key needs no approval of that one.
    const strike = change(3, [two.key, three.key], three);
    expect(names(trusted(root, [add, strike]))).toBe('two three');
    // One of the old ones is gone for good, and another one takes its place.
    expect(names(trusted(root, [change(2, [two.key, three.key], two, three)]))).toBe('two three');
  });

  it('counts for nothing without that', () => {
    const wrong = {
      'by nobody': change(2, [one.key, two.key]),
      'by a stranger': change(2, [one.key, thief.key], thief),
      'the new key has never been tried': change(2, [one.key, three.key], one),
      'for a list much later': change(3, [one.key, two.key, three.key], one, three),
      'other words than those approved': {
        ...change(2, [one.key, three.key], one, three),
        text: textOfKeys({ number: 2, keys: [thief.key] }),
      },
      'a list of packs': by(listOf(2), one),
    };
    for (const [what, signed] of Object.entries(wrong)) expect(trusted(root, [signed]), what).toBe(root);
  });

  it('goes on from there, however many there have been, and never past one that is wrong', () => {
    const hands = Array.from({ length: 40 }, (_, at) => hand(`key ${at}`));
    // Year after year somebody takes in the next key and strikes off the one before.
    const years = hands.map((who, at) => {
      const before = at === 0 ? one : (hands[at - 1] as Hand);
      return change(at + 2, [before.key, who.key], before, who);
    });
    expect(trusted(root, years)).toMatchObject({ number: 41 });
    expect(names(trusted(root, years))).toBe('key 38 key 39');
    const gap = years.filter((_, at) => at !== 20);
    expect(trusted(root, gap)).toMatchObject({ number: 21 });
    // A newer game brings along a newer list, and goes on from that one.
    const newer: Trust = { number: 30, keys: [(hands[28] as Hand).key] };
    expect(names(trusted(newer, years))).toBe('key 38 key 39');
  });

  it('may name keys that this version cannot read', () => {
    const moon = { name: 'moon', lunar: 7 };
    // It cannot tell whether that one works. Whoever made the list has seen to it.
    expect(names(trusted(root, [change(2, [one.key, moon], one)]))).toBe('one');
    const all = trusted(root, [change(2, [moon], one)]);
    expect(all).toMatchObject({ number: 2, keys: [] });
    expect(() => read(notice(by(listOf(1), one), change(2, [moon], one)), root)).toThrow('nobody we know');
  });
});

describe('a notice', () => {
  it('says which packs there are, and who has approved that', () => {
    const { list, by: key, trust } = read(notice(by(listOf(7), two)), root);
    expect(list).toMatchObject({ number: 7, day: '2027-01-03' });
    expect(list.packs).toEqual([parcel]);
    expect(key.name).toBe('two');
    expect(trust).toBe(root);
  });

  it('is worth nothing if nobody we know has approved it', () => {
    const good = by(listOf(7), one);
    const worthless = [
      '',
      '<!doctype html><title>This domain is for sale</title>',
      '{}',
      JSON.stringify({ changes: [], list: { text: listOf(7) } }),
      notice(by(listOf(7), thief)),
      notice({ ...good, text: good.text.replace('"number":7', '"number":8') }),
      notice(by(textOfKeys({ number: 7, keys: [one.key] }), one)),
      notice(by('Something else', one)),
      // The thief has struck off everybody else, but nobody has allowed that.
      notice(by(listOf(9), thief), change(2, [thief.key], thief)),
    ];
    for (const text of worthless) expect(() => read(text, root), text.slice(0, 60)).toThrow(Worthless);
  });

  it('may say more than this version understands', () => {
    const later = {
      ...parcel,
      id: 'later',
      format: 9,
      parts: ['one', 'two'],
      texts: { ...parcel.texts, nn: { name: 'Hei', about: '' } },
    };
    const strange = [{ id: 'moon', moon: true }, null, { ...parcel, id: '../up' }, later];
    const text = listOf(3, [...strange, parcel], { mood: 'good' });
    const { list } = read(JSON.stringify({ list: by(text, one), changes: [], about: 'For people' }), root);
    expect(list.packs.map((pack) => pack.id)).toEqual(['later', parcel.id]);
    // It can still say what that one is called, and that it needs an update of the game.
    expect(list.packs[0]).toMatchObject({ format: 9, texts: { nn: { name: 'Hei' } } });
  });

  it('comes later with new keys, or else with a higher number', () => {
    const strike = change(2, [two.key], two);
    const [seven, eight, stolen, after] = [
      read(notice(by(listOf(7), one)), root),
      read(notice(by(listOf(8), one)), root),
      // Somebody has stolen the first key and wants to be the last one ever heard.
      read(notice(by(listOf(999_999), one)), root),
      read(notice(by(listOf(9), two), strike), root),
    ];
    expect(isLater(eight, seven)).toBe(true);
    expect(isLater(seven, eight)).toBe(false);
    expect(isLater(seven, seven)).toBe(false);
    expect(isLater(stolen, eight)).toBe(true);
    expect(isLater(after, stolen)).toBe(true);
    expect(isLater(stolen, after)).toBe(false);
    // And with the change in it, nothing that the stolen key has approved counts any more.
    expect(() => read(notice(by(listOf(999_999), one), strike), root)).toThrow(Worthless);
  });

  it('goes on from the keys that somebody knows, and tells by which changes', () => {
    const strike = change(2, [two.key], two);
    const add = change(3, [two.key, three.key], two, three);
    const { trust } = read(notice(by(listOf(1), two), strike), root);
    expect(trust.changes).toEqual([strike]);
    // The first key was stolen, and whoever has it signs another change from the day when it counted.
    const forged = change(2, [one.key, thief.key], one, thief);
    expect(names(read(notice(by(listOf(2), thief), forged), root).trust)).toBe('one thief');
    expect(() => read(notice(by(listOf(2), thief), forged), trust)).toThrow('nobody we know');
    // What is not needed any more is left out, so the same changes lead to the same keys from the beginning on.
    const later = read(notice(by(listOf(2), three), forged, add), trust);
    expect(later.trust.changes).toEqual([strike, add]);
    expect(trusted(root, later.trust.changes ?? [])).toEqual(later.trust);
  });
});

describe('a pack in one file', () => {
  const { bytes } = wrap(files, packOf().about);

  it('comes out as it went in', () => {
    expect(unwrap(bytes, parcel)).toEqual(files);
    expect(fileOf(parcel)).toBe('sample-1.json.gz');
    expect(parcel).toMatchObject({ id: 'sample', version: 1, chart: { stars: 12 }, size: bytes.length });
    expect(Object.keys(parcel.texts)).toEqual(['de']);
    // It does not matter in which order somebody has found the files.
    expect(wrap(Object.fromEntries(Object.entries(files).reverse()), packOf().about).bytes).toEqual(bytes);
  });

  it('is not even opened if it is not the one on the list', () => {
    const other = Buffer.from(bytes);
    other[bytes.length - 1] = 1;
    expect(() => unwrap(other, parcel)).toThrow(Worthless);
    expect(() => unwrap(bytes.subarray(1), parcel)).toThrow(Worthless);
    expect(() => unwrap(bytes, { ...parcel, size: 5 })).toThrow(Worthless);
  });
});
