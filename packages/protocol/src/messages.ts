import type { Action, Reason, Stock, World } from '@wimpelbucht/rules';

/*
 * What a page and the server of a household say to each other. The server has the last word on the world: a page sends
 * deeds, never a state, and hears about every deed that has worked, in the order in which all of them have happened.
 */

/** What everybody in the household sees of a player. The rules of the game know nothing of it. */
export interface About {
  name: string;
  /** The sewing pattern of the child. Only the page can read it. */
  look: string;
  voice: { timbre: string; pitch: number; pace: number };
  flag: { sign: string; a: string; b: string };
  boat: { hull: string; a: string; b: string; sail: string; c: string; d: string; print: string; bow: string };
}

/** Where somebody is right now and what they are doing. It is passed on and forgotten. */
export interface Here {
  /** An island, "sea", a house as "home:" and whose it is, or a room on an island as "room:" and what it is called. */
  where: string;
  /** Metres to the east and to the south, and upwards if that is not the ground. */
  x: number;
  z: number;
  y?: number | undefined;
  /** Which way they look, in radians. */
  face: number;
  /** How fast they walk, in metres per second. */
  pace: number;
  /** What the body does, in a word, like "sit" or "water". */
  does?: string | undefined;
  /** What they do with the thing in their hand: 1 as long as it is on, or how often they have used it. */
  used?: number | undefined;
  /** At sea: what drifts there, or what somebody in the bow points at. Everybody on board sees the same. */
  sees?: { what: string; x: number; z: number } | undefined;
}

export interface Member {
  /** Nobody has been to the sewing room yet. */
  about: About | null;
  /** Not there: no page of theirs is open. */
  here: Here | null;
  on: boolean;
}

/** Everything a page needs to begin, or to begin anew. */
export interface Whole {
  t: 'world';
  /** The number of the last deed in this world. */
  seq: number;
  /** The last deed of this page that has been judged. Whatever came after it has to be sent again. */
  n: number;
  world: World;
  by: string;
  members: Record<string, Member>;
  /** What the page has noted for the player, as it was handed in. */
  notes: string | null;
  /** The page that belongs to this server. Another one loads itself again. */
  build: string | null;
  /** Everything this world is played with. A page that has loaded something else loads itself again as well. */
  content: string;
}

export interface Done {
  t: 'done';
  seq: number;
  by: string;
  action: Action;
  /** The sum of the world after it. Whoever comes to another one has lost the thread. */
  sum: number;
  /** The number under which the page has sent it. Without it the server has acted itself. */
  n?: number | undefined;
}

export interface Refusal {
  t: 'refused';
  n: number;
  reason: Reason;
  goods?: Stock | undefined;
}

/** Why a connection ends for good. Whoever has none of these to hear tries again. */
export type End =
  /** The same player goes on playing somewhere else. */
  | 'elsewhere'
  /** This device or this player does not belong to the household any more. */
  | 'removed';

export type Hear =
  | Whole
  | Done
  | Refusal
  | { t: 'about'; who: string; about: About }
  | { t: 'here'; who: string; here: Here }
  /** Somebody has closed their page. */
  | { t: 'gone'; who: string }
  /** Nothing has happened, and the connection is alive. */
  | { t: 'beat' }
  | { t: 'stop'; why: End };

export type Say =
  | { t: 'do'; n: number; action: Action }
  | { t: 'about'; about: About }
  | { t: 'notes'; notes: string }
  | { t: 'here'; here: Here }
  /** Nobody has touched the page for a while, or somebody has again. The night does not wait for whoever is away. */
  | { t: 'away'; away: boolean }
  | { t: 'whole' };

/** How long a player's name may be. */
export const NAME_MAX = 12;
/** How much a page may note for its player. */
export const NOTES_MAX = 64_000;
/** So often the server says that it is still there, in milliseconds. */
export const BEAT = 20_000;

/* ------------------------------------------------------------------ before the game */

export interface AppState {
  /** The address of the server as it knows it. Nothing works on a page that was opened under another one. */
  origin: string;
  /** Does a passkey open this server? null: there cannot be any under this address. */
  passkeys: boolean | null;
  /** What a device without a household gets to see is a field for a code. */
  household: Household | null;
}

export interface Household {
  /** Whoever set the household up may invite devices and send them away. */
  host: boolean;
  /** Everything this household plays with, by the sum of it. The goods, islands and stories go by this name. */
  content: string;
  /** What the packs look like that have come to it by themselves, in the order in which they came. */
  looks: LooksCard[];
  /** How many there can be. Everybody needs a lot for their house. */
  room: number;
  players: PlayerCard[];
  /** What it is like in the bay right now, or null as long as nobody has ever played. */
  now: Hour | null;
}

/** The sky over a bay, and how late it is there, follow from these. */
export interface Hour {
  /** The weather is drawn from it. */
  seed: number;
  day: number;
  /** Minutes since midnight. */
  time: number;
}

export interface LooksCard {
  /** The pack. */
  id: string;
  /** Whatever looks different has another one. */
  sum: string;
}

export interface PlayerCard {
  id: string;
  about: About | null;
  /** Plays right now, on whatever device. */
  on: boolean;
}

export interface Invitation {
  code: string;
  /** When it ends, in milliseconds since 1970. */
  until: number;
}

/** What a browser shall do with a passkey. The answer names the same id, and it is taken once. */
export interface Ceremony<Options = unknown> {
  id: string;
  options: Options;
}

export interface PasskeyCard {
  id: string;
  label: string;
  /** The days it was made and used last, like "2027-01-05". */
  made: string;
  used: string | null;
}

export interface DeviceCard {
  id: string;
  label: string;
  host: boolean;
  /** The one that asks. */
  own: boolean;
  /** The day it was last seen, like "2027-01-05". */
  seen: string;
}

/** A bay that somebody has played alone and takes along to a household. Packed, it is a text one can copy. */
export interface Box {
  format: 1;
  world: unknown;
  /** Everybody who lives in it, by the ids they have there. */
  players: Record<string, { about: About; notes: string }>;
}
/** What every such text begins with. After it comes the box as JSON, packed with gzip and written in base64url. */
export const BOX_SIGN = 'WIMPELBUCHT1.';
/** So long it may be. A year in the bay takes about a tenth of it. */
export const BOX_MAX = 900_000;
