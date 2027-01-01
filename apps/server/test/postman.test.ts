import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { FORMAT, type Manifest } from '@wimpelbucht/packs';
import { filesOf } from '@wimpelbucht/packs/files';
import {
  fileOf,
  type List,
  NOTICE,
  type Parcel,
  type Publisher,
  type Signed,
  textOfKeys,
  textOfList,
  wrap,
} from '@wimpelbucht/packs/post';
import { chartsFor, type Files, newWorld } from '@wimpelbucht/rules';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
// Signing is the same for everybody, so the hands are those from the tests of the packs.
import { type Hand, hand } from '../../../packages/packs/test/hands.ts';
import { runCommand } from '../src/commands.ts';
import { postFromEnv } from '../src/config.ts';
import { Shelves } from '../src/library.ts';
import { goRound, isTime } from '../src/postman.ts';
import * as store from '../src/store.ts';
import { LOOK } from '../src/tables.ts';
import { Bench, gather } from './bench.ts';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const packed = (name: string) => filesOf(resolve(import.meta.dirname, '../../../packages/packs', name));
const about = (files: Files): Manifest => JSON.parse(files['pack.json'] ?? '');
const withAbout = (files: Files, change: object): Files => ({
  ...files,
  'pack.json': JSON.stringify({ ...about(files), ...change }),
});
/** As little as a pack may be. It has no price, so everybody gets it. */
const small = (id: string, version = 1): Files =>
  withAbout({ 'LICENSE.md': 'MIT', 'pack.json': packed('story')['pack.json'] ?? '' }, { id, version });

const [mine, spare, thief] = [hand('mine'), hand('spare'), hand('thief')];

/** An address: a folder that answers whoever asks, and notes down what they have asked for. */
class Place {
  readonly files = new Map<string, Buffer>();
  asked: string[] = [];
  address = '';
  answer: RequestListener = ({ url = '' }, to) => {
    const file = this.files.get(url.slice(1));
    this.asked.push(url.slice(1));
    to.writeHead(file ? 200 : 404).end(file);
  };
  static async open(): Promise<Place> {
    const place = new Place();
    const server = createServer((from, to) => place.answer(from, to)).listen(0, '127.0.0.1');
    await once(server, 'listening');
    place.address = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    onTestFinished(() => {
      server.closeAllConnections();
      server.close();
    });
    return place;
  }
  /** What was asked for since the last time. */
  heard(): string[] {
    const { asked } = this;
    this.asked = [];
    return asked;
  }
}

/** Hangs out a list with these packs at some places. */
function hangOut(
  places: readonly Place[],
  number: number,
  packs: readonly Files[],
  { by = mine, addresses = [], changes = [], more = [] }: Partial<Hanging> = {},
): Parcel[] {
  const wrapped = packs.map((files) => wrap(files, about(files)));
  const parcels = [...wrapped.map(({ parcel }) => parcel), ...more];
  const list: List = { what: 'packs', number, day: '2027-01-05', addresses, packs: parcels };
  const text = textOfList(list);
  const notice = JSON.stringify({ changes, list: { text, approvals: [by.approve(text)] } });
  for (const { files } of places) {
    files.set(NOTICE, Buffer.from(notice));
    for (const { bytes, parcel } of wrapped) files.set(fileOf(parcel), bytes);
  }
  return parcels;
}
interface Hanging {
  by: Hand;
  addresses: string[];
  changes: Signed[];
  /** Packs that are on the list without a file. */
  more: Parcel[];
}

async function opened() {
  const bench = await Bench.open();
  const [near, far] = await Promise.all([Place.open(), Place.open()]);
  const publisher: Publisher = {
    id: 'test',
    trust: { number: 1, keys: [mine.key, spare.key] },
    addresses: [near.address, far.address],
  };
  const { db, library: shelves } = bench;
  /** Asks, and says in short what has come of it. */
  const round = async (daily = false, own: string[] = []) => {
    const post = { publishers: [publisher], own };
    const { arrivals } = await goRound({ db, shelves, post, now: bench.now, daily, patience: 300 });
    return arrivals.map(({ id, version, what }) => `${id} ${version} ${what}`);
  };
  const said = (place: Place) => store.readPublisher(db, 'test').asked[place.address]?.said;
  const here = () => shelves.kept.map(({ id, version }) => `${id} ${version}`);
  return { bench, near, far, publisher, round, said, here, shelves };
}

describe('a round', () => {
  it('brings what is new, and nothing twice', async () => {
    const { bench, near, far, round, said, here } = await opened();
    hangOut([near, far], 1, [small('one'), small('two')]);
    expect(await round()).toEqual(['one 1 new', 'two 1 new']);
    expect(here()).toEqual(['one 1', 'two 1']);
    expect(said(near)).toBe('list 1 of 2027-01-05, approved with "mine"');
    expect([near.heard(), far.heard()]).toEqual([[NOTICE, 'one-1.json.gz', 'two-1.json.gz'], [NOTICE]]);

    bench.now += DAY;
    hangOut([near, far], 2, [small('one'), small('two', 2)]);
    expect(await round()).toEqual(['two 2 new']);
    expect(here()).toEqual(['one 1', 'two 2']);
    expect(near.heard()).toEqual([NOTICE, 'two-2.json.gz']);
    expect(await round()).toEqual([]);
  });

  it('asks the second address only once a week, as long as the first one answers', async () => {
    const { bench, near, far, round } = await opened();
    hangOut([near, far], 1, []);
    const asked: number[] = [];
    for (let day = 0; day < 15; day += 1) {
      await round(true);
      expect(near.heard()).toEqual([NOTICE]);
      if (far.heard().length) asked.push(day);
      bench.now += DAY;
    }
    expect(asked).toEqual([0, 7, 14]);
    near.files.clear();
    await round(true);
    expect(far.heard()).toEqual([NOTICE]);
  });

  it('does not mind if an address is gone, stands still or belongs to somebody else', async () => {
    const { near, far, round, said, here } = await opened();
    hangOut([near, far], 4, [small('one')]);
    await round();
    // Only the other one is up to date.
    hangOut([far], 5, [small('one', 2)]);
    expect(await round()).toEqual(['one 2 new']);
    expect(said(near)).toContain('list 4');
    // It shows again what was true once. Nobody goes back.
    hangOut([near, far], 4, [small('one'), small('old')]);
    expect(await round()).toEqual([]);

    hangOut([far], 6, [small('one', 3)]);
    const page = Buffer.from('<!doctype html><title>This domain is for sale</title>');
    const answers: [string, RequestListener][] = [
      ['answers with 404', (_, to) => to.writeHead(404).end()],
      ['this is no notice', (_, to) => to.end(page)],
      ['does not answer', () => undefined],
      ['ECONNRESET', (_, to) => to.destroy()],
      ['sends more than it should', (_, to) => to.end(Buffer.alloc(5_000_000))],
      ['leads from one place to the next', (_, to) => to.writeHead(302, { location: '/again' }).end()],
      ['leads to ftp://127.0.0.1', (_, to) => to.writeHead(302, { location: 'ftp://127.0.0.1/' }).end()],
    ];
    for (const [what, answer] of answers) {
      near.answer = answer;
      await round();
      expect(said(near), what).toContain(what);
    }
    expect(here()).toEqual(['one 3']);
  });

  it('believes nobody but those who have a key', async () => {
    const { near, far, round, said, here } = await opened();
    hangOut([near], 9, [small('evil')], { by: thief });
    hangOut([far], 1, [small('one')]);
    expect(await round()).toEqual(['one 1 new']);
    expect(said(near)).toBe('nobody we know has approved this list');
    // The first place shows the right list, but the file is another one. There is one more place.
    const [parcel] = hangOut([near, far], 2, [small('one', 2)]) as [Parcel];
    near.files.set(fileOf(parcel), wrap(small('one', 2), about(small('two', 2))).bytes.subarray(1));
    expect(await round()).toEqual(['one 2 new']);
    far.files.delete('one-3.json.gz');
    const [next] = hangOut([near], 3, [small('one', 3)]) as [Parcel];
    near.files.set(fileOf(next), Buffer.from('nonsense'));
    expect(await round()).toEqual(['one 3 missing']);
    expect(here()).toEqual(['one 2']);
  });

  it('goes on with new keys, and forgets what a stolen one has approved', async () => {
    const { near, far, round, here } = await opened();
    // Whoever has stolen the key wants to be the last one ever heard.
    hangOut([near], 999_999, [small('evil')]);
    expect(await round()).toEqual(['evil 1 new']);
    const text = textOfKeys({ number: 2, keys: [spare.key] });
    const changes = [{ text, approvals: [spare.approve(text)] }];
    hangOut([far], 8, [small('one')], { by: spare, changes });
    expect(await round()).toEqual(['one 1 new']);
    hangOut([near], 1_000_000, [small('worse')], { changes });
    expect(await round()).toEqual([]);
    expect(here()).toEqual(['evil 1', 'one 1']);
  });

  it('takes a file as it is, even if whoever keeps it calls it packed', async () => {
    const { near, round, said } = await opened();
    hangOut([near], 1, [small('one')]);
    // Many servers do that with everything that ends in .gz, and then a browser unpacks it on the way.
    near.answer = ({ url = '' }, to) => {
      const isPacked = url.endsWith('.gz');
      to.writeHead(200, isPacked ? { 'content-encoding': 'x-gzip' } : {}).end(near.files.get(url.slice(1)));
    };
    expect(await round()).toEqual(['one 1 new']);
    expect(said(near)).toContain('list 1');
  });

  it('never takes back a key that has been struck off', async () => {
    const { near, far, publisher, round, said, here } = await opened();
    const change = (number: number, keys: Hand[], ...hands: Hand[]): Signed => {
      const text = textOfKeys({ number, keys: keys.map(({ key }) => key) });
      return { text, approvals: hands.map((who) => who.approve(text)) };
    };
    const strike = change(2, [spare], spare);
    hangOut([far], 1, [small('one')], { by: spare, changes: [strike] });
    expect(await round()).toEqual(['one 1 new']);
    // Whoever has stolen it can still sign other changes from the day when it counted, as many as they like.
    const forged = [2, 3, 4].map((number) => change(number, [mine, thief], mine, thief));
    const comeBack = async () => {
      for (const by of [mine, thief]) {
        hangOut([near], 1_000_000, [small('evil')], { by, changes: forged });
        expect(await round()).toEqual([]);
        expect(said(near)).toBe('nobody we know has approved this list');
      }
    };
    await comeBack();
    // It does not help to put one of them in front of a change that counts, either.
    const next = hand('next');
    const honest = change(3, [spare, next], spare, next);
    hangOut([near], 2, [small('two')], { by: next, changes: [forged[0] as Signed, honest] });
    expect(await round()).toEqual(['two 1 new']);
    await comeBack();
    expect(here()).toEqual(['one 1', 'two 1']);

    // Only the game itself comes before everything that was heard until then, even if the thief has been faster.
    publisher.trust = { number: 3, keys: [thief.key] };
    hangOut([near], 1_000_000, [small('evil')], { by: thief });
    expect(await round()).toEqual(['evil 1 new']);
    publisher.trust = { number: 3, keys: [spare.key, next.key] };
    hangOut([near], 3, [small('three')], { by: next, changes: [strike, honest] });
    expect(await round()).toEqual(['three 1 new']);
  });

  it('goes where the list says that everything has moved', async () => {
    const { near, far, round } = await opened();
    const [next, own] = await Promise.all([Place.open(), Place.open()]);
    hangOut([near], 1, [], { addresses: [next.address] });
    await round();
    expect(next.heard()).toEqual([]);
    hangOut([next], 2, [small('one')], { addresses: [next.address] });
    [near, far].forEach((place) => void place.heard());
    expect(await round()).toEqual(['one 1 new']);
    expect([near.heard(), far.heard()]).toEqual([[], []]);
    // If nobody is there any more, those from the beginning are.
    next.files.clear();
    await round();
    expect([near.heard(), far.heard()]).toEqual([[NOTICE], []]);
    // And whoever runs the server may name another one.
    hangOut([own], 3, [small('two')], { addresses: [next.address] });
    expect(await round(false, [own.address])).toEqual(['two 1 new']);
  });

  it('leaves outside what does not fit, and only tries again with another game', async () => {
    const { bench, near, far, publisher, round, shelves } = await opened();
    const wrong = withAbout(packed('sample'), { id: 'wrong' });
    const late = { ...(wrap(small('late'), about(small('late'))).parcel as Parcel), format: FORMAT + 1 };
    hangOut([near, far], 1, [wrong, small('one')], { more: [late] });
    expect(await round()).toEqual(['wrong 1 refused', 'one 1 new', 'late 1 later']);
    expect(near.heard()).toEqual([NOTICE, 'wrong-1.json.gz', 'one-1.json.gz']);
    expect(await round()).toEqual(['wrong 1 refused', 'late 1 later']);
    expect(near.heard()).toEqual([NOTICE]);
    await bench.stop();
    bench.rules = 'rules-2';
    await bench.start();
    const post = { publishers: [publisher], own: [] };
    const { arrivals } = await goRound({ db: bench.db, shelves: bench.library, post, now: bench.now });
    expect(arrivals.find(({ id }) => id === 'wrong')?.problems.length).toBeGreaterThan(0);
    expect(near.heard()).toEqual([NOTICE, 'wrong-1.json.gz']);
    expect(shelves.kept).toHaveLength(1);
  });
});

describe('a pack for a later game', () => {
  it('has its sea chart on the table all the same, if there is something to show on it', async () => {
    const { bench, near, publisher, round } = await opened();
    const [there] = hangOut([near], 1, [packed('sample')]);
    if (!there) throw new Error('nothing hangs there');
    const later = (id: string, change: object = {}): Parcel => ({ ...there, id, format: FORMAT + 1, ...change });
    const { chart: _, ...free } = later('free');
    const texts = { de: { name: 'Mondinsel', about: 'Ziemlich weit oben.' }, eo: { name: 'Luno', about: 'Alta.' } };
    const long = { de: { name: 'Eine Insel, deren Name länger ist als jede Karte breit', about: 'Ach.' } };
    hangOut([near], 2, [packed('sample')], { more: [later('moon', { texts }), later('long', { texts: long }), free] });
    expect(await round()).toEqual(['sample 1 new', 'moon 1 later', 'long 1 later', 'free 1 later']);
    const { rules, game, db } = bench;
    const shelves = new Shelves(db, game, { rules, publishers: [publisher] });
    const on = (packs: string[]) =>
      chartsFor(shelves.volumeFor(packs).content, { ...newWorld(game, 1), packs }).map(({ id, late }) => [id, late]);
    expect(on([])).toEqual([
      ['sample', undefined],
      ['moon', true],
    ]);
    expect(on(['sample'])).toEqual([['moon', true]]);
    expect(shelves.volumeFor([]).content.charts[1]).toEqual({
      id: 'moon',
      stars: 12,
      late: true,
      texts: { de: texts.de },
    });
    // Nobody believes that address any more.
    const others = new Shelves(db, game, { rules, publishers: [{ ...publisher, trust: { number: 1, keys: [] } }] });
    expect(others.volumeFor([]).content.charts.map(({ id }) => id)).toEqual(['sample']);

    // Another one is on the list, and nothing else has come.
    hangOut([near], 3, [packed('sample')], { more: [later('moon'), later('star')] });
    await round();
    shelves.look();
    expect(on(['sample'])).toEqual([
      ['moon', true],
      ['star', true],
    ]);
  });
});

describe('the server', () => {
  afterEach(() => void vi.unstubAllEnvs());
  /** Types a command on the machine the server runs on. */
  async function type(bench: Bench, ...words: string[]) {
    vi.stubEnv('DATA_DIR', bench.dataDir);
    const lines: string[] = [];
    const [command = '', ...args] = words;
    const code = await runCommand(command, args, (line) => lines.push(line));
    return { code, lines };
  }

  it('brings a pack to somebody who plays, from an address on the internet', async () => {
    const { bench, near, far, publisher } = await opened();
    const host = await bench.host();
    const mia = await host.open(await host.newPlayer());
    mia.do(gather(0));
    await bench.settle();
    const file = join(bench.dataDir, 'publishers.json');
    writeFileSync(file, JSON.stringify([publisher]));
    vi.stubEnv('PACKS_PUBLISHERS', file);
    hangOut([near], 1, [small('one')]);
    expect(await type(bench, 'fetch')).toEqual({
      code: 0,
      lines: [
        `${near.address} list 1 of 2027-01-05, approved with "mine"`,
        `${far.address} answers with 404`,
        'one 1 has come.',
      ],
    });
    await bench.advance(LOOK);
    expect(mia.whole.world.packs).toEqual(['one']);
    const { lines } = await type(bench, 'packs');
    expect(lines).toContain('one 1: Post vom Windamt, for everybody, in 1 of 1 households');
    expect(lines.join('\n')).toContain(`${near.address} list 1 of 2027-01-05`);
    near.files.clear();
    expect((await type(bench, 'fetch')).code).toBe(1);
  });

  it('asks nobody if there is nobody to believe, or if nobody wants it to', async () => {
    const { bench } = await opened();
    expect(await type(bench, 'fetch')).toEqual({ code: 0, lines: ['This server asks nobody for packs.'] });
    expect(postFromEnv({ PACKS_FROM: '' }).own).toEqual([]);
    expect(postFromEnv({ PACKS_FROM: 'nowhere' })).toEqual({ publishers: [], own: [] });
    expect(postFromEnv({ PACKS_FROM: 'https://a.example/x, http://bucht.local:81/' }).own).toEqual([
      'https://a.example/x/',
      'http://bucht.local:81/',
    ]);
    for (const wrong of ['http://a.example/', 'a.example', 'file:///packs/', 'https://a.example/?x=1'])
      expect(() => postFromEnv({ PACKS_FROM: wrong }), wrong).toThrow('PACKS_FROM');
  });

  it('goes once a day, and rather when nobody plays', async () => {
    const { bench, near, publisher, round } = await opened();
    const post = { publishers: [publisher], own: [] };
    const ask = (after: number, isQuiet = true) => isTime(bench.db, post, bench.now + after, isQuiet);
    expect(ask(0)).toBe(true);
    expect(ask(0, false)).toBe(true);
    // Nobody has answered: maybe there is no connection yet.
    await round();
    expect([ask(5 * HOUR), ask(6 * HOUR)]).toEqual([false, true]);
    hangOut([near], 1, []);
    await round();
    expect([ask(23 * HOUR), ask(DAY)]).toEqual([false, true]);
    expect([ask(DAY, false), ask(2 * DAY, false)]).toEqual([false, true]);
    // The clock of the computer was wrong.
    expect(ask(-HOUR)).toBe(true);
    expect(isTime(bench.db, { publishers: [], own: [] }, bench.now, true)).toBe(false);
  });
});
