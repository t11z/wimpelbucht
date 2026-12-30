/* What is done at the jetty of an island: trading, delivering, quests and the pennant. */
import type { ActionOf } from './actions.ts';
import { inSeason, skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { fulfils, type HouseWish } from './house/facts.ts';
import { offersAt } from './law.ts';
import { whereabouts } from './people.ts';
import type { DeliveryList, IslandContent, Need, Order, Quest, Step, Trade } from './schemas.ts';
import { times as multiply } from './stock.ts';
import { hear } from './talk.ts';
import { ashore, bring, demand, earnStars, houseOf, pay, remember, type Turn } from './turn.ts';
import { handsOf, type Island, type Player, type Run, type World } from './world.ts';

export function trade(turn: Turn, { trade: id, times }: ActionOf<'trade'>): void {
  const { id: at, island } = ashore(turn);
  const offer = offersAt(turn.content, turn.world, at).find((t) => t.id === id);
  demand(offer, 'unknown');
  demand(inSeason(offer.seasons, skyOver(turn.content, turn.world, at).season), 'season');
  demand(times <= tradesLeft(turn.world, island, offer, turn.by), 'enough');
  pay(turn, multiply(offer.takes, times));
  island.traded[id] = (island.traded[id] ?? 0) + times;
  bring(turn, multiply(offer.gives, times));
}

/** How often somebody can still be traded with today. */
export const tradesLeft = (world: World, { traded }: Island, { id, perDay }: Trade, by?: string): number =>
  perDay * handsOf(world, by) - (traded[id] ?? 0);

/* ------------------------------------------------------------------ delivery lists */

/** The list that hangs at the jetty. After the last one the first comes again. */
export const listAt = (island: Island, about: IslandContent): DeliveryList | undefined =>
  about.lists[island.list % about.lists.length];

/** What is still missing of an order. */
export const missingOf = (island: Island, { id, count }: Order): number =>
  count - Object.values(island.given[id] ?? {}).reduce((sum, n) => sum + n, 0);

export const isWorkedOff = (island: Island, list: DeliveryList): boolean =>
  list.orders.every((order) => missingOf(island, order) <= 0);

/** Has an order been brought at some time? The next list hangs as soon as everything on the one before is there. */
export function hasBrought(island: Island, { lists }: IslandContent, after: { list: string; order: string }): boolean {
  const n = lists.findIndex(({ id }) => id === after.list);
  const order = lists[n]?.orders.find(({ id }) => id === after.order);
  return Boolean(order) && (island.list > n || (island.list === n && missingOf(island, order as Order) <= 0));
}

export function deliver(turn: Turn, { order: id, count }: ActionOf<'deliver'>): void {
  const { id: at, island, about } = ashore(turn);
  const list = listAt(island, about);
  const order = list?.orders.find((o) => o.id === id);
  demand(list, 'unknown');
  demand(order, 'unknown');
  demand(count <= missingOf(island, order), 'enough');
  pay(turn, { [order.good]: count });
  const given = island.given[id] ?? {};
  island.given[id] = { ...given, [turn.by]: (given[turn.by] ?? 0) + count };
  if (missingOf(island, order)) return;
  for (const who of Object.keys(island.given[id])) earnStars(turn, who, order.stars);
  if (!isWorkedOff(island, list)) return;
  const all = new Set(Object.values(island.given).flatMap((by) => Object.keys(by)));
  for (const who of all) remember(turn, who, at, list.id);
}

/* ------------------------------------------------------------------ quests */

export const newRun = (day: number): Run => ({ step: 0, since: day, met: [], notes: [] });

/** The step somebody has reached in a quest, or undefined if there is none left. */
export const stepOf = (quest: Quest, run: Run | undefined): Step | undefined => quest.steps[run?.step ?? 0];

/** Is there what a step of a quest needs? For the player, on the island where they are. */
export function isMet(content: Catalogue, world: World, player: Player, need: Need, run: Run): boolean {
  if ('nights' in need) return world.day - run.since >= need.nights;
  if ('met' in need) return run.met.includes(need.met);
  if ('crew' in need) {
    // Whoever lives there by now does not have to be brought any more.
    const { island, place } = whereabouts(content, world, need.crew) ?? {};
    return player.crew === need.crew || (island === player.at && place !== 'away');
  }
  return fulfils(houseOf(player.house), need.house as HouseWish[]);
}

export function step(turn: Turn, { quest: id, answers }: ActionOf<'step'>): void {
  const { id: at, island } = ashore(turn);
  const { content, player, world } = turn;
  const quest = content.quests[id];
  demand(quest, 'unknown');
  const run = player.quests[id] ?? newRun(world.day);
  const next = stepOf(quest, run);
  demand(next, 'over');
  demand(at === (next.at ?? quest.island), 'elsewhere');
  demand(
    next.needs.every((need) => isMet(content, world, player, need, run)),
    'not-yet',
  );
  const heard = hear(quest.talks[next.talk] ?? {}, answers, [...run.notes, ...island.traces]);
  demand(heard, 'unknown');
  demand(!heard.stopped, 'broken-off');
  pay(turn, next.takes);
  player.quests[id] = {
    step: run.step + 1,
    since: world.day,
    met: [],
    notes: [...new Set([...run.notes, ...heard.notes])],
  };
  if (run.step + 1 < quest.steps.length) return;
  earnStars(turn, turn.by, quest.reward.stars);
  bring(turn, quest.reward.goods);
  const stage = quest.island === at ? island : world.islands[quest.island];
  if (stage && !stage.traces.includes(quest.leaves)) stage.traces.push(quest.leaves);
  // Whoever has come home stays there, and nobody has to take them back.
  for (const one of Object.values(world.players))
    if (one.at === quest.island && content.moved[one.crew ?? '']?.after === id) one.crew = null;
  remember(turn, turn.by, quest.island, id);
}

/* ------------------------------------------------------------------ the pennant */

/** Whoever has lived through something on an island hoists the own pennant there and gets a plot. */
export function hoist(turn: Turn): void {
  const { id, island, about } = ashore(turn);
  const { player } = turn;
  demand(id !== turn.content.start.home, 'elsewhere');
  demand(!player.pennants.includes(id), 'hoisted');
  demand(player.lived[id]?.length, 'nothing-lived');
  player.pennants.push(id);
  if (island.plots.length < about.plots + about.earned) {
    island.plots.push({ owner: turn.by, use: null });
    turn.news.push({ what: 'plot', island: id, plot: island.plots.length - 1 });
  } else bring(turn, about.full);
}
