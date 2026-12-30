import { get as askOpenly, type IncomingMessage } from 'node:http';
import { get as askSafely } from 'node:https';
import {
  fileOf,
  HEAVIEST,
  isLater,
  NOTICE,
  type Parcel,
  type Publisher,
  read,
  unwrap,
  Worthless,
} from '@wimpelbucht/packs/post';
import type { Files } from '@wimpelbucht/rules';
import { isAtHome, mayAsk, type Post } from './config.ts';
import type { Db } from './db.ts';
import { letIn } from './delivery.ts';
import { heardBefore, isForLater, toKeep } from './heard.ts';
import { programSum, type Shelves } from './library.ts';
import * as store from './store.ts';

/*
 * Nobody has to bring packs to a server by hand. Once a day it asks the addresses of those whom the game believes whether
 * there are new ones. Which address says so does not matter: it only counts if somebody has approved it with a key that
 * the game knows, and if it is later than everything heard before. So an address may be gone, stand still, or belong to
 * somebody else by now, and all that happens is that another one is asked.
 */

const DAY = 24 * 60 * 60_000;
/** As long as another address answers, this one is only asked so often. */
const SELDOM = 7 * DAY;
/** What has become of one pack on the list. */
export interface Arrival {
  id: string;
  version: number;
  /** later: it needs an update of the game. missing: nobody has the file. */
  what: 'new' | 'refused' | 'later' | 'missing';
  problems: string[];
}
export interface Round {
  asked: { address: string; said: string; isGood: boolean }[];
  arrivals: Arrival[];
}

export interface Errand {
  db: Db;
  shelves: Shelves;
  post: Post;
  now: number;
  /** Leaves out whom nobody has to ask every day. */
  daily?: boolean;
  /** So long one answer may take, in milliseconds. */
  patience?: number;
}

/** Asks everybody, and lets in what fits. */
export async function goRound(errand: Errand): Promise<Round> {
  const round: Round = { asked: [], arrivals: [] };
  for (const publisher of errand.post.publishers) await visit(publisher, errand, round);
  return round;
}

/** Whether it is time for a round. If somebody plays, that can wait for another day. */
export const isTime = (db: Db, { publishers }: Post, now: number, isQuiet: boolean): boolean =>
  publishers.some(({ id }) => {
    const answers = Object.values(store.readPublisher(db, id).asked);
    const last = Math.max(0, ...answers.map(({ at }) => at));
    // If nobody has answered, maybe the whole house was without a connection.
    const pause = answers.some(({ at, isGood }) => isGood && at === last) ? DAY : DAY / 4;
    // A clock that was wrong before must not keep the server waiting for years.
    return last > now || now - last >= (isQuiet ? pause : pause + DAY);
  });

async function visit(
  publisher: Publisher,
  { db, shelves, post, now, daily = false, patience = 60_000 }: Errand,
  round: Round,
) {
  const { id, trust } = publisher;
  const row = store.readPublisher(db, id);
  let best = heardBefore(row.notice, publisher);
  let isAnswered = false;
  const answering: string[] = [];
  const ask = async (address: string) => {
    let said: string;
    let isGood = false;
    try {
      const text = (await get(address + NOTICE, HEAVIEST.notice, patience)).toString('utf8');
      // It has to go on from the keys that count here. Whoever has stolen one that is struck off by now can still sign
      // another change from the day when it counted.
      const found = read(text, best?.trust ?? trust);
      if (!best || isLater(found, best)) {
        best = found;
        row.notice = toKeep(found);
      }
      const { list, by } = found;
      said = `list ${list.number} of ${list.day}, approved with "${by.name}"`;
      isGood = true;
      isAnswered = true;
      answering.push(address);
    } catch (error) {
      said = reasonOf(error);
    }
    row.asked[address] = { at: now, said, isGood };
    round.asked.push({ address, said, isGood });
  };

  const told = best?.list.addresses ?? [];
  const named = new Set([...post.own, ...(told.length ? told : publisher.addresses)]);
  for (const address of named) {
    const last = row.asked[address]?.at ?? Number.NEGATIVE_INFINITY;
    if (daily && isAnswered && last <= now && now - last < SELDOM) continue;
    await ask(address);
  }
  // Those from which everybody has moved away are asked only if nobody else is there.
  for (const address of publisher.addresses) if (!isAnswered && !named.has(address)) await ask(address);
  for (const address of Object.keys(row.asked))
    if (!named.has(address) && !publisher.addresses.includes(address)) delete row.asked[address];
  store.keepPublisher(db, id, row);
  if (!best) return;

  const { packs, addresses } = best.list;
  const game = `${shelves.volumeFor([]).version}.${programSum('@wimpelbucht/packs')}`;
  row.refused = Object.fromEntries(
    packs.flatMap(({ sum }) => (row.refused[sum]?.game === game ? [[sum, row.refused[sum]]] : [])),
  );
  const places = new Set([...answering, ...post.own, ...addresses, ...publisher.addresses]);
  const say = ({ id: pack, version }: Parcel, what: Arrival['what'], problems: string[] = []) =>
    round.arrivals.push({ id: pack, version, what, problems });
  for (const parcel of packs) {
    const here = shelves.kept.find((kept) => kept.id === parcel.id);
    if (here && here.version >= parcel.version) continue;
    const before = row.refused[parcel.sum];
    if (isForLater(parcel)) say(parcel, 'later');
    else if (before) say(parcel, 'refused', before.problems);
    else {
      const { files, problems } = await fetchPack(parcel, places, patience);
      if (!files) say(parcel, 'missing', problems);
      else {
        const { what, problems: wrong } = letIn(db, shelves, files);
        if (what === 'refused') row.refused[parcel.sum] = { game, problems: wrong };
        say(parcel, what === 'refused' ? 'refused' : 'new', wrong);
      }
    }
  }
  store.keepPublisher(db, id, row);
}

type Fetched = { files?: Files; problems: string[] };
async function fetchPack(parcel: Parcel, places: Iterable<string>, patience: number): Promise<Fetched> {
  const problems: string[] = [];
  for (const place of places) {
    try {
      const files = unwrap(await get(place + fileOf(parcel), parcel.size, patience), parcel);
      const { id, version } = JSON.parse(files['pack.json'] ?? '{}') as Partial<Parcel>;
      if (id === parcel.id && version === parcel.version) return { files, problems: [] };
      problems.push(`${place}: there is "${id}" ${version} in this file`);
    } catch (error) {
      problems.push(`${place}: ${reasonOf(error)}`);
    }
  }
  return { problems };
}

/** What lies there, if there is no more of it than that. It may have moved, but nobody leads the server into a home. */
async function get(address: string, most: number, patience: number): Promise<Buffer> {
  let url = new URL(address);
  const isHome = isAtHome(url.hostname);
  const signal = AbortSignal.timeout(patience);
  try {
    for (let moves = 0; moves < 5; moves += 1) {
      if (!mayAsk(url) || (isAtHome(url.hostname) && !isHome)) throw new Worthless(`leads to ${url.origin}`);
      const answer = await answerFrom(url, signal);
      const { statusCode = 0, headers } = answer;
      if (statusCode === 200) return await bytesOf(answer, most);
      answer.destroy();
      if (statusCode < 300 || statusCode >= 400 || !headers.location) throw new Worthless(`answers with ${statusCode}`);
      url = new URL(headers.location, url);
    }
  } catch (error) {
    throw signal.aborted ? new Worthless('does not answer') : error;
  }
  throw new Worthless('leads from one place to the next');
}

/**
 * The answer exactly as it comes. Many servers say of a file that ends in .gz that it was only packed for the way, and
 * fetch would unpack it. Then nobody could tell any more whether these are the bytes on the list.
 */
const answerFrom = (url: URL, signal: AbortSignal): Promise<IncomingMessage> =>
  new Promise((resolve, reject) => {
    const ask = url.protocol === 'http:' ? askOpenly : askSafely;
    ask(url, { signal, headers: { 'user-agent': 'wimpelbucht' } }, resolve).on('error', reject);
  });

async function bytesOf(answer: IncomingMessage, most: number): Promise<Buffer> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of answer) {
    size += part.length;
    if (size > most) throw new Worthless('sends more than it should');
    parts.push(part);
  }
  return Buffer.concat(parts);
}

function reasonOf(error: unknown): string {
  const { message, code } = error as Error & { code?: string };
  return code ?? message;
}
