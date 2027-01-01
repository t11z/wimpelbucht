import type { Catalogue } from './catalogue.ts';
import type { Plan } from './house/plan.ts';
import { unpack } from './house/share.ts';
import type { Good, IslandContent } from './schemas.ts';
import { amount, isEmpty, lacking, minus, plus, type Stock, sum } from './stock.ts';
import type { Island, Player, Plot, World } from './world.ts';
import type { Phase } from './year.ts';

/** Why something does not work. The game has a sentence for each of them and shows it before the click. */
// biome-ignore format: one list
export const REASONS = [
  'unknown', 'asleep', 'awake', 'at-sea', 'on-land', 'elsewhere', 'not-yours', 'taken', 'empty', 'picked', 'climate', 'season',
  'missing', 'no-room', 'enough', 'ripe', 'unripe', 'wet', 'fed', 'no-house', 'wish', 'housed', 'stars', 'owned',
  'not-yet', 'over', 'broken-off', 'nothing-lived', 'hoisted', 'away', 'sleeps', 'colour', 'shown', 'way', 'ground',
  'house', 'drawing', 'pennant', 'flower', 'stove', 'fire', 'full', 'inedible', 'steered',
] as const;
export type Reason = (typeof REASONS)[number];

export class Refused extends Error {
  readonly reason: Reason;
  /** The goods that are missing, if that is the reason. */
  readonly goods: Stock | undefined;

  constructor(reason: Reason, goods?: Stock) {
    super(reason);
    this.reason = reason;
    this.goods = goods;
  }
}

/** Refuses unless something is there or true. */
export function demand(condition: unknown, reason: Reason): asserts condition {
  if (!condition) throw new Refused(reason);
}

/** What happened besides what was asked for. The picture shows it and forgets it. */
export type News =
  /** who: somebody else than the one who did it, as when two in one boat find something. */
  | { what: 'got'; goods: Stock; where: 'store' | 'hold' | 'jetty' | 'tow'; who?: string }
  | { what: 'paid'; goods: Stock }
  | { what: 'stars'; who: string; count: number }
  | { what: 'lived'; who: string; island: string; id: string }
  | { what: 'plot'; island: string; plot: number }
  | { what: 'gift'; who: string; island: string; goods: Stock }
  /** Somebody has come to stay there for good. */
  | { what: 'stays'; who: string; island: string }
  /** Somebody had come along to see that island, and has gone home before anybody was up. */
  | { what: 'gone'; who: string; island: string }
  | { what: 'garden'; who: string; blooms: number; sprouts: number }
  | { what: 'creature'; who: string; id: string; fresh: boolean }
  | { what: 'portraits'; who: string; ids: string[] }
  | { what: 'pleased'; who: string; island: string }
  | { what: 'dish'; who: string; id: string; fresh: boolean }
  | {
      what: 'meal';
      who: string;
      good: string;
      /** Who sat there, whose favourite it was, and who told which recipe. */
      guests: string[];
      glad: string[];
      teller: string;
      recipe: string | null;
    }
  /** All that was missing for a feast is there, and in so many days there is a dry evening. */
  | { what: 'ready'; id: string; nights: number }
  | { what: 'feast'; who: string; id: string }
  /**
   * Somebody is down again. first: they have never been down before. best: they have never been faster. lead: nobody has.
   * full: all bells on one ride, for the first time.
   */
  | { what: 'slid'; who: string; id: string; first: boolean; best: boolean; lead: boolean; full: boolean }
  /** Somebody has found what had gone. solved: how many cases that makes. rank: which title they have now, if it is a new one. */
  | { what: 'solved'; who: string; island: string; thing: string; solved: number; rank: number | null }
  /** A new law holds. won: how many were for it and how many against, null if it is the first one there. */
  | { what: 'law'; island: string; id: string; won: [number, number] | null }
  /** A jar is full, and the sea chart belongs to everybody. id: the pack that it leads to. */
  | { what: 'chart'; id: string }
  | { what: 'night'; day: number }
  | { what: 'time'; phase: Phase };

/** One action as it is carried out. The world is a copy that may be changed freely. */
export interface Turn {
  readonly content: Catalogue;
  readonly world: World;
  readonly by: string;
  readonly player: Player;
  readonly news: News[];
  /** How many of those who are up have done it together. It takes each of them their time. */
  hands: number;
}

/** The island somebody stands on, awake. */
export function ashore({ content, world, player }: Turn): { id: string; island: Island; about: IslandContent } {
  demand(!player.asleep, 'asleep');
  demand(!player.voyage, 'at-sea');
  const island = world.islands[player.at];
  const about = content.islands[player.at];
  demand(island, 'unknown');
  demand(about, 'unknown');
  return { id: player.at, island, about };
}

export function atHome(turn: Turn): Island {
  const { id, island } = ashore(turn);
  demand(id === turn.content.start.home, 'elsewhere');
  return island;
}

/** A plot on the island somebody stands on. Everybody may work on it, only some may change what stands there. */
export function plotAt(turn: Turn, n: number, change = false): Plot {
  const plot = ashore(turn).island.plots[n];
  demand(plot, 'unknown');
  if (change) demand(plot.owner === null || plot.owner === turn.by, 'not-yours');
  return plot;
}

/** A house that can stand, from its short text. */
export function houseOf(text: string): Plan {
  const plan = unpack(text);
  demand(plan && !plan.flaws().length, 'no-house');
  return plan;
}

/* ------------------------------------------------------------------ goods in and out */

export const cratesOf = (hold: Stock, goods: Catalogue['goods']): number =>
  Object.entries(hold).reduce((sum, [good, count]) => {
    const { crate } = goods[good] ?? {};
    return crate ? sum + Math.ceil(count / crate) : sum;
  }, 0);

/** How many more of a good fit into a hold with so many crates. */
export function roomFor(hold: Stock, crates: number, good: Good, goods: Catalogue['goods']): number {
  if (!good.crate) return Number.POSITIVE_INFINITY;
  const { [good.id]: there = 0, ...others } = hold;
  return Math.max(0, (crates - cratesOf(others, goods)) * good.crate - there);
}

/** What somebody has in their hand, as a stock like any other. */
export const inHand = ({ hand }: Player): Stock => (hand === null ? {} : { [hand]: 1 });

/** Everything at hand: what lies on the island, what is in the hold, and what they have in their hand. */
export const reach = (turn: Turn): Stock => sum(ashore(turn).island.store, turn.player.hold, inHand(turn.player));

/** Takes a price from the island first and then from the hold. The hand gives away what is nowhere else. */
export function pay(turn: Turn, price: Stock): void {
  if (isEmpty(price)) return;
  const { store } = ashore(turn).island;
  const missing = lacking(reach(turn), price);
  if (missing) throw new Refused('missing', missing);
  for (const [good, count] of Object.entries(price)) {
    const near = Math.min(count, amount(store, good));
    const far = Math.min(count - near, amount(turn.player.hold, good));
    minus(store, { [good]: near });
    minus(turn.player.hold, { [good]: far });
    if (near + far < count) turn.player.hand = null;
  }
  turn.news.push({ what: 'paid', goods: price });
}

/** Puts goods where they belong: into the store at home, elsewhere into the hold and what is too much onto the jetty. */
export function bring(turn: Turn, more: Stock): void {
  if (isEmpty(more)) return;
  const { id, island } = ashore(turn);
  if (id !== turn.content.start.home) stow(turn, turn.by, more, island.store, 'jetty');
  else {
    plus(island.store, more);
    turn.news.push({ what: 'got', goods: more, where: 'store' });
  }
}

/** Fills the hold with as much as fits. The rest goes elsewhere. */
export function stow(
  { content, world, by, news }: Turn,
  who: string,
  more: Stock,
  elsewhere: Stock,
  where: 'jetty' | 'tow',
): void {
  const player = world.players[who];
  if (!player) return;
  const rest: Stock = {};
  for (const [id, count] of Object.entries(more)) {
    const good = content.goods[id];
    demand(good, 'unknown');
    const fits = Math.min(count, roomFor(player.hold, player.crates, good, content.goods));
    if (fits) plus(player.hold, { [id]: fits });
    if (fits < count) rest[id] = count - fits;
  }
  plus(elsewhere, rest);
  const stowed = minus({ ...more }, rest);
  const other = who === by ? {} : { who };
  if (!isEmpty(stowed)) news.push({ what: 'got', goods: stowed, where: 'hold', ...other });
  if (!isEmpty(rest)) news.push({ what: 'got', goods: rest, where, ...other });
}

export function earnStars(turn: Turn, who: string, count: number): void {
  const player = turn.world.players[who];
  if (!player || !count) return;
  player.stars += count;
  turn.news.push({ what: 'stars', who, count });
}

/** Whatever one was told goes to the end of the list, so that it takes longest until it comes again. */
export function told(player: Player, key: string): void {
  player.heard = [...player.heard.filter((other) => other !== key), key];
}

/** Somebody had a hand in something on an island. From now on they may hoist their pennant there. */
export function remember(turn: Turn, who: string, island: string, id: string): void {
  const player = turn.world.players[who];
  if (!player) return;
  const lived = player.lived[island] ?? [];
  if (lived.includes(id)) return;
  player.lived[island] = [...lived, id];
  turn.news.push({ what: 'lived', who, island, id });
}
