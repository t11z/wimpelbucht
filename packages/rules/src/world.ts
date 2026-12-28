import type { Catalogue } from './catalogue.ts';
import type { Stock } from './stock.ts';

/*
 * The state of one world. It is plain data: what is saved, sent and compared is always the whole of it.
 * One household shares a world. Stores, plots and lists belong to everybody; the figure, the boat, the
 * house, the stars, the pennants and the progress in every quest belong to each player.
 */

export interface Voyage {
  to: string;
  /** Who sits on the other bench, and what they talk about. */
  crew: string | null;
  chat: string | null;
  /** What drifts by. */
  finds: string[];
  /** Who can be met, and the quest that made sure of it. */
  encounter: { who: string; quest: string | null } | null;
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

export interface Player {
  /** Plays right now. The day ends when everybody who is present has gone to sleep. */
  present: boolean;
  asleep: boolean;
  /** The island one stands on. At sea it is the one that was left. */
  at: string;
  voyage: Voyage | null;
  /** Who came along on the last voyage. */
  crew: string | null;
  /** Voyages so far, and the chats that were heard on them. */
  trips: number;
  heard: string[];
  hold: Stock;
  /** Crates that fit into the boat. */
  crates: number;
  stars: number;
  /** What was bought in the shop. */
  owned: string[];
  /** Lists and quests somebody had a hand in, by island. */
  lived: Record<string, string[]>;
  pennants: string[];
  /** Islands one has been to. The way there can be shortened. */
  routes: string[];
  /** The house as it stands and the one on the drawing table, both as short texts. */
  house: string;
  drawing: string | null;
  quests: Record<string, Run>;
  /** Finds that were pulled out of the water today, and whether somebody was met. */
  caught: number;
  met: boolean;
}

export interface Field {
  kind: 'field';
  crop: string | null;
  /** Days on which it was watered since it was sown or harvested. */
  grown: number;
  wet: boolean;
  fed: boolean;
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

export interface Island {
  store: Stock;
  plots: Plot[];
  /** The day on which a spot of a source was last picked. */
  picked: Record<string, Record<number, number>>;
  /** Trades that were made today. */
  traded: Record<string, number>;
  /** The number of the delivery list at the jetty, and who has brought how much of each order. */
  list: number;
  given: Record<string, Record<string, number>>;
  /** What quests have left here for good. */
  traces: string[];
}

export interface World {
  format: 1;
  /** Draws the lots, so that no two worlds are alike. */
  seed: number;
  day: number;
  players: Record<string, Player>;
  islands: Record<string, Island>;
}

export function newWorld({ islands, start }: Catalogue, seed: number): World {
  return {
    format: 1,
    seed,
    day: 1,
    players: {},
    islands: Object.fromEntries(
      Object.values(islands).map(({ id, plots }): [string, Island] => [
        id,
        {
          store: id === start.home ? { ...start.store } : {},
          plots: Array.from({ length: plots }, () => ({ owner: null, use: null })),
          picked: {},
          traded: {},
          list: 0,
          given: {},
          traces: [],
        },
      ]),
    ),
  };
}

export function newPlayer({ start }: Catalogue): Player {
  return {
    present: true,
    asleep: false,
    at: start.home,
    voyage: null,
    crew: null,
    trips: 0,
    heard: [],
    hold: {},
    crates: start.crates,
    stars: 0,
    owned: [],
    lived: {},
    pennants: [],
    routes: [],
    house: start.house,
    drawing: null,
    quests: {},
    caught: 0,
    met: false,
  };
}
