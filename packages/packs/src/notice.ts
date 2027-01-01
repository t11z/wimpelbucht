import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { Files } from '@wimpelbucht/rules';
import { z } from 'zod';
import { packIdSchema } from './names.ts';
import { LIMITS, type Manifest } from './pack.ts';
import { approvedBy, isSameKey, type Key, keysIn } from './seal.ts';

/*
 * What an address hangs out for everybody who asks for new packs: a notice, and beside it the packs, each of them as one
 * file. The notice lists all packs there are, with the sum of each file, and somebody has approved that list with a key
 * that the game knows. So it does not matter who keeps the files, or how they came here.
 *
 * Keys do not last as long as a game. Whoever has a valid one may approve another list of keys, and every key that is new
 * on it approves it as well, so that nobody brings one in that does not work. A notice tells all of these changes from the
 * very first one on, and a server that was off for years goes through them one after the other.
 *
 * Like the seal, all of this is a promise: servers that nobody looks after any more read it. Whatever else a list may say
 * one day they pass over. If that is ever not enough, there will be a notice with another number beside this one.
 */

export const NOTICE = 'notice-1.json';
/** So many bytes a notice may have, and one pack as it is sent. */
export const HEAVIEST = { notice: 4_000_000, parcel: 8_000_000 } as const;

/** Words that count because somebody has approved them, exactly as they stand there. */
export interface Signed {
  text: string;
  approvals: unknown[];
}
export interface Notice {
  /** Every list of keys there has ever been after the one in the game, the oldest first. */
  changes: Signed[];
  /** Which packs there are. */
  list: Signed;
}
const signed = z.object({ text: z.string(), approvals: z.array(z.unknown()).max(50) });
const noticeSchema: z.ZodType<Notice> = z.object({ changes: z.array(signed).max(1000), list: signed });

/* ------------------------------------------------------------------ keys */

/** The keys that count, and the number of their list. */
export interface Trust {
  number: number;
  keys: readonly Key[];
  /** The changes that have led to them from the list that the game brings along. */
  changes?: readonly Signed[];
}
const keysSchema = z.object({ what: z.literal('keys'), number: z.int(), keys: z.array(z.unknown()).max(50) });

/** The words that somebody has to approve so that these keys take the place of those before. */
export const textOfKeys = ({ number, keys }: Trust): string => JSON.stringify({ what: 'keys', number, keys });

/** Which keys count after everything that has changed since. From the first change on that nobody has allowed, none counts. */
export function trusted(known: Trust, changes: readonly Signed[]): Trust {
  let now = known;
  for (const { text, approvals } of changes) {
    const next = keysSchema.safeParse(parsed(text)).data;
    // Some of them are known already: the game brings along a list that is as new as itself, and a server goes on from there.
    if (next && next.number <= now.number) continue;
    const { number, keys: before } = now;
    const keys = keysIn(next?.keys ?? []);
    const fresh = keys.filter((key) => !before.some((old) => isSameKey(old, key)));
    const isAllowed = approvedBy(text, approvals, before) && fresh.every((key) => approvedBy(text, approvals, [key]));
    if (next?.number !== number + 1 || !isAllowed) break;
    now = { number: next.number, keys, changes: [...(now.changes ?? []), { text, approvals }] };
  }
  return now;
}

/* ------------------------------------------------------------------ packs */

/** Some words in every language they were written in, whether or not this game speaks it. */
const inLanguages = z.partialRecord(z.string(), z.object({ name: z.string().max(200), about: z.string().max(1000) }));

/** One pack as it is sent: its files in one, and what there is to say about it before anybody has it. */
const parcelSchema = z.object({
  id: packIdSchema,
  version: z.int().min(1).max(9999),
  /** Which format it needs. A game that does not know it yet leaves the file where it is. */
  format: z.int().min(0),
  /** Of the file: how many bytes, and their sum (sha256). */
  size: z.int().min(1),
  sum: z.string().regex(/^[0-9a-f]{64}$/),
  chart: z.object({ stars: z.int().min(1) }).optional(),
  texts: inLanguages,
});
export type Parcel = z.infer<typeof parcelSchema>;

const listSchema = z.object({
  what: z.literal('packs'),
  /** Goes up by one with every list. */
  number: z.int().min(1),
  /** The day on which it was made. Only for people. */
  day: z.iso.date(),
  /** Where all of this hangs, each of them a folder. So any of them can say that another one has moved. */
  addresses: z.array(z.string().max(500)).max(20),
  packs: z.array(z.unknown()).max(20_000),
});
export type List = Omit<z.infer<typeof listSchema>, 'packs'> & { packs: Parcel[] };

export const textOfList = (list: List): string => JSON.stringify(list);

export interface Read {
  notice: Notice;
  trust: Trust;
  list: List;
  /** The key that has approved the list. */
  by: Key;
}
/** Nobody can make sense of it, or nobody we know has approved it. */
export class Worthless extends Error {}

/** What a notice says. known: the keys that count until now. If nothing was heard before, those that the game brings along. */
export function read(text: string, known: Trust): Read {
  const notice = noticeSchema.safeParse(parsed(text)).data;
  if (!notice) throw new Worthless('this is no notice');
  const trust = trusted(known, notice.changes);
  const by = approvedBy(notice.list.text, notice.list.approvals, trust.keys);
  if (!by) throw new Worthless('nobody we know has approved this list');
  const list = listSchema.safeParse(parsed(notice.list.text)).data;
  if (!list) throw new Worthless('nobody can read this list without an update of the game');
  // Whatever this version does not understand it leaves alone. The others are there all the same.
  const packs = list.packs.flatMap((pack) => parcelSchema.safeParse(pack).data ?? []);
  return { notice, trust, list: { ...list, packs }, by };
}

/**
 * Whether one notice comes after the other. New keys come first: whoever has stolen one may have approved a list with a
 * very high number, and as soon as that key is struck off it does not count any more.
 */
export const isLater = (one: Read, other: Read): boolean =>
  one.trust.number === other.trust.number ? one.list.number > other.list.number : one.trust.number > other.trust.number;

/* ------------------------------------------------------------------ one file for each pack */

export const fileOf = ({ id, version }: Pick<Parcel, 'id' | 'version'>): string => `${id}-${version}.json.gz`;

const sumOf = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

/** All files of a pack in one, and what the list says about it. */
export function wrap(files: Files, { id, version, format, chart, texts }: Manifest): { bytes: Buffer; parcel: Parcel } {
  const inOrder = Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1));
  const bytes = gzipSync(JSON.stringify(Object.fromEntries(inOrder)), { level: 9 });
  if (bytes.length > HEAVIEST.parcel) throw new Error(`${id} is too large to be sent: ${bytes.length} bytes.`);
  const about = { id, version, format, size: bytes.length, sum: sumOf(bytes) };
  return { bytes, parcel: { ...about, ...(chart ? { chart } : {}), texts } };
}

const filesSchema: z.ZodType<Files> = z.record(z.string(), z.string());

/** The files of a pack. Nothing is looked into before it is certain that these are the bytes that somebody has approved. */
export function unwrap(bytes: Uint8Array, { size, sum }: Pick<Parcel, 'size' | 'sum'>): Files {
  if (bytes.length !== size || sumOf(bytes) !== sum) throw new Worthless('this is not the file that is on the list');
  // Most letters are one byte, and some of them are written with a backslash.
  const text = gunzipSync(bytes, { maxOutputLength: 4 * LIMITS.all }).toString('utf8');
  return filesSchema.parse(parsed(text));
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
