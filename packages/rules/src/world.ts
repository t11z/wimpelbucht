import { morning } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { firstLaw } from './law.ts';
import type { Stock } from './stock.ts';
import type { Phase } from './year.ts';

/*
 * The state of one world. It is plain data: what is saved, sent and compared is always the whole of it.
 * One household shares a world. Stores, plots and lists belong to everybody; the figure, the boat, the
 * house, the stars, the pennants and the progress in every quest belong to each player.
 */

/** Somebody is out at sea. Where the boat is and where it goes nobody writes down: that shows when it lands. */
export interface Voyage {
  /** Who sits on the other bench, and what they would tell next. */
  crew: string | null;
  chat: string | null;
  /** What drifts by. */
  finds: string[];
  /** Who turns up on the way. */
  encounter: string | null;
  /** Everybody one has talked to out there. */
  met: string[];
  /** What was pulled out of the water and did not fit into the boat. */
  tow: Stock;
}

/** How far somebody has come in a quest. */
export interface Run {
  /** The number of the next step. There is none left once the quest is over. */
  step: number;
  /** The day on which the last step was done. */
  since: number;
  /** Encounters since the last step. */
  met: string[];
  notes: string[];
}

/** Something that grows in the own garden. */
export interface Bed {
  plant: string;
  /** Flowers have one from the start. It shows once they bloom. */
  colour: string | null;
  grown: number;
  /** It has bloomed before, so its colour is no secret any more. */
  known?: boolean;
  /** Somebody has watered it today. */
  wet?: true;
}
export interface Garden {
  /** By number, row after row. What is not named is free. */
  beds: Record<number, Bed>;
  /** The rain has watered all of it today, and whatever is still planted. */
  wet: boolean;
}

/** So many of a good in one place. */
export interface Shelved {
  good: string;
  count: number;
}
/** What belongs to a piece of furniture in the own house. Whatever is not named is as it was in the beginning. */
export interface Used {
  /** What lies in it, by the number of the place. */
  holds?: Record<number, Shelved>;
  /** A lamp that has been switched off. */
  off?: true;
  /** The day on which a plant was watered last. */
  watered?: number;
}

/** How somebody has done on a slide so far: the best time in hundredths of a second, and the most bells on one ride. */
export interface Slid {
  time: number;
  bells: number;
}

/** How many cases somebody has solved on an island, and on which day the last one was. */
export interface Solved {
  solved: number;
  day: number;
}

export interface Player {
  /** Which lot of the bay their house stands on, by its number on the map. It stays theirs for good. */
  lot: number;
  /** Plays right now. The day ends when everybody who is present has gone to sleep. */
  present: boolean;
  asleep: boolean;
  /** Sits and waits until it is evening or night. */
  resting: Phase | null;
  /** The island one stands on. At sea it is the one that was left. */
  at: string;
  voyage: Voyage | null;
  /** Who came along on the last voyage. */
  crew: string | null;
  /** Who of the household sits in the own boat, in the order in which they got in. Their own boats come along in tow. */
  guests: string[];
  trips: number;
  /** Everything one was told, the latest last: chats, and talks as "bolle.oven". */
  heard: string[];
  hold: Stock;
  /** One thing they have in their hand. It is still theirs to build, plant or trade with. */
  hand: string | null;
  /** Crates that fit into the boat. */
  crates: number;
  stars: number;
  /** What was bought in the shop. */
  owned: string[];
  /** Lists and quests somebody had a hand in, by island. */
  lived: Record<string, string[]>;
  pennants: string[];
  /** Islands one has been to. The picture may shorten the way there. */
  routes: string[];
  feats: string[];
  /** The house as it stands and the one on the drawing table, both as short texts. */
  house: string;
  drawing: string | null;
  /** What lies in the own furniture, and more like that, by where the piece stands. */
  used: Record<string, Used>;
  garden: Garden;
  /** Flowers that were shown to whoever collects them. */
  shown: string[];
  /** Dishes that came out of the own pot, and those somebody has told the recipe of. */
  cooked: string[];
  recipes: string[];
  /** Creatures one has met: those who wait to be painted, and those whose picture hangs. */
  sitters: string[];
  portraits: string[];
  /** Whose books one has read. They stand on the own shelves as well. */
  read: string[];
  quests: Record<string, Run>;
  /** Kinds of presents that were given so far, by who got them. */
  presents: Record<string, string[]>;
  /** Slides one has been down on. */
  slides: Record<string, Slid>;
  /** Cases one has solved, by island. */
  cases: Record<string, Solved>;
  /** Today: spots where one has met somebody. */
  visited: string[];
  /** Today: finds that were pulled out of the water, whether somebody turned up at sea, who was talked to and who got a present. */
  caught: number;
  met: boolean;
  greeted: string[];
  gave: string[];
}

/** The rows of a field. Each of them is watered and reaped on its own. */
export const ROWS = 5;

export interface Field {
  kind: 'field';
  crop: string | null;
  /**
   * Days on which it was watered since it was sown or harvested, and how many hands there were on all of them. A day on
   * which only some of the rows were watered counts by their share.
   */
  grown: number;
  tended: number;
  /** The rows that have been watered today. */
  wet: number[];
  fed: boolean;
  /** Once it is ripe: the rows that have been reaped already. */
  reaped?: number[];
}
export interface Workshop {
  kind: 'workshop';
  craft: string;
  /** Goes that were made today. */
  made: number;
}
/** A house for somebody else. */
export interface Home {
  kind: 'home';
  house: string;
  who: string | null;
}
export type Use = Field | Workshop | Home;

export interface Plot {
  /** Who earned it and may build on it. Null means everybody. */
  owner: string | null;
  use: Use | null;
}

/** Something that was put up out of doors. */
export interface Piece {
  what: string;
  /** Quarter turns. */
  turn: number;
  tone: string | null;
  flower: string | null;
  /** Somebody has put out its light. */
  off?: true;
}
export interface Outdoors {
  /** Both by the metre on which something lies or stands, as "x,z". A piece counts from its north-western corner. */
  paving: Record<string, string>;
  pieces: Record<string, Piece>;
  /** Residents who have got what they wished for. */
  pleased: string[];
}

/** The law that holds on an island, and the vote on the one that comes after it. */
export interface Law {
  id: string;
  /** The day on which it began, 0 as long as nobody has ever been there. */
  since: number;
  /** How many were for it, and how many for the other one. Left out if nobody was asked. */
  won?: [number, number];
  /** One of these two comes next. By player, who wants which of them. */
  next: [string, string];
  votes: Record<string, string>;
  /** Everybody has been asked about these lately. They come again once all the others have been up. */
  asked: string[];
}

export interface Island {
  store: Stock;
  plots: Plot[];
  outdoors: Outdoors;
  /** The day on which a spot of a source was last picked. */
  picked: Record<string, Record<number, number>>;
  /** Trades that were made today. */
  traded: Record<string, number>;
  /** The number of the delivery list at the jetty, and who has brought how much of each order. */
  list: number;
  given: Record<string, Record<string, number>>;
  /** The dish that hangs over the fire tonight. */
  pot: string | null;
  /** What quests have left here for good. */
  traces: string[];
  /** Left out where there are no laws. */
  law?: Law;
}

/** How far everything is for a feast. */
export interface Feast {
  /** What was brought so far for each order. */
  given: Record<string, Stock>;
  /** The year in which all of it was there, until the feast is over. */
  ready: number | null;
  /** Players who were there tonight. */
  joined: string[];
  /** The last year it was held for, and the colours it was held in. */
  held: number;
  colours: string[];
}

/** Something that was given to somebody and stands on their shelf. */
export interface Present {
  good: string;
  by: string;
  day: number;
}

/** What stands beside a sea chart until it is full. */
export interface Jar {
  /** What the chart cost when the first star fell in. */
  price: number;
  /** Who has thrown in how many. */
  stars: Record<string, number>;
}

export interface World {
  format: 1;
  /** Draws the lots, so that no two worlds are alike. */
  seed: number;
  day: number;
  /** Minutes since midnight. The clock only moves when somebody does something. */
  time: number;
  /**
   * The packs that have come to this world by themselves, by their ids and in the order in which they came. It keeps them
   * for good. Those that ship with the game are not among them.
   */
  packs: string[];
  /** What the household saves up for: a jar for every pack whose chart somebody has thrown a star in for. */
  jars: Record<string, Jar>;
  /** The charts it has bought, by the pack, and who has given how much for them. The pack itself may take a moment longer. */
  charts: Record<string, Record<string, number>>;
  /** Who has done something today. */
  today: string[];
  players: Record<string, Player>;
  islands: Record<string, Island>;
  /** By whose shelf it is, the latest present last. */
  shelves: Record<string, Present[]>;
  feasts: Record<string, Feast>;
}

export function newWorld(content: Catalogue, seed: number): World {
  const { islands, start } = content;
  return {
    format: 1,
    seed,
    day: 1,
    time: morning(content),
    packs: [],
    jars: {},
    charts: {},
    today: [],
    players: {},
    islands: Object.fromEntries(
      Object.values(islands).map((about): [string, Island] => {
        const law = firstLaw(about, seed);
        return [
          about.id,
          {
            store: about.id === start.home ? { ...start.store } : {},
            plots: Array.from({ length: about.plots }, () => ({ owner: null, use: null })),
            outdoors: { paving: {}, pieces: {}, pleased: [] },
            picked: {},
            traded: {},
            list: 0,
            given: {},
            pot: null,
            traces: [],
            ...(law ? { law } : {}),
          },
        ];
      }),
    ),
    shelves: {},
    feasts: {},
  };
}

export function newPlayer({ start }: Catalogue, lot: number): Player {
  return {
    lot,
    present: true,
    asleep: false,
    resting: null,
    at: start.home,
    voyage: null,
    crew: null,
    guests: [],
    trips: 0,
    heard: [],
    hold: {},
    hand: null,
    crates: start.crates,
    stars: 0,
    owned: [],
    lived: {},
    pennants: [],
    routes: [start.home],
    feats: [],
    house: start.house,
    drawing: null,
    used: {},
    garden: { beds: {}, wet: false },
    shown: [],
    cooked: [],
    recipes: [],
    sitters: [],
    portraits: [],
    read: [],
    visited: [],
    quests: {},
    presents: {},
    slides: {},
    cases: {},
    caught: 0,
    met: false,
    greeted: [],
    gave: [],
  };
}

/**
 * How many hands there are today. Whatever the sea, the workshops and the traders give on a day is meant for one
 * of them, so that a household of four builds as fast as somebody on their own. Whoever asks counts as well.
 */
export const handsOf = ({ today }: World, by?: string): number =>
  Math.max(1, today.length + (by !== undefined && !today.includes(by) ? 1 : 0));

/** The first lot that nobody lives on, or null if the bay is full. */
export function freeLot({ islands, start }: Catalogue, { players }: World): number | null {
  const taken = new Set(Object.values(players).map(({ lot }) => lot));
  const lots = islands[start.home]?.map?.lots.length ?? 0;
  const free = Array.from({ length: lots }, (_, n) => n).find((n) => !taken.has(n));
  return free ?? null;
}
