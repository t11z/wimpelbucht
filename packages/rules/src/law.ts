/*
 * The laws of an island: which one holds today, which two may come next, and who wants which of them. A new one begins
 * as soon as somebody is there on another day. As long as nobody is there, nothing changes and nobody misses anything.
 */
import type { ActionOf } from './actions.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, seedOf } from './chance.ts';
import type { IslandContent, LawContent, Trade } from './schemas.ts';
import { isEmpty, sum } from './stock.ts';
import { ashore, demand, type Turn } from './turn.ts';
import type { Law, World } from './world.ts';

/** The law that holds there. */
export function lawAt({ islands }: Catalogue, world: World, id: string): LawContent | undefined {
  const { law } = world.islands[id] ?? {};
  return law && islands[id]?.laws.find((one) => one.id === law.id);
}

/** What is traded there today. A law may put something on top, and let everybody trade more often. */
export function offersAt(content: Catalogue, world: World, id: string): readonly Trade[] {
  const { trades = [] } = content.islands[id] ?? {};
  const { adds = {}, goes = 0 } = lawAt(content, world, id) ?? {};
  if (isEmpty(adds) && !goes) return trades;
  return trades.map((offer) => ({ ...offer, gives: sum(offer.gives, adds), perDay: offer.perDay + goes }));
}

/** How many are for each of the two that may come next. */
export const votesFor = ({ next, votes }: Law): [number, number] => {
  const all = Object.values(votes);
  const count = (id: string) => all.filter((vote) => vote === id).length;
  return [count(next[0]), count(next[1])];
};

/* ------------------------------------------------------------------ one after the other */

/**
 * The next two to vote on. They are dealt out like a pack of cards: whoever has lost comes again, but only after all the
 * others have been asked about. The law that holds is never one of them.
 */
function dealt({ id, laws }: IslandContent, { seed, day }: Pick<World, 'seed' | 'day'>, now: string, asked: string[]) {
  const roll = chance(seedOf(seed, 'laws', id, day));
  const others = laws.flatMap((law) => (law.id === now ? [] : [law.id]));
  const left = others.filter((law) => !asked.includes(law));
  const drawn: string[] = [];
  const again = left.length < 2;
  for (const cards of [left, others]) {
    const open = cards.filter((law) => !drawn.includes(law));
    while (open.length && drawn.length < 2) drawn.push(...open.splice(Math.floor(roll() * open.length), 1));
  }
  const [one = now, two = now] = drawn;
  return { next: [one, two] satisfies Law['next'], asked: again ? drawn : [...asked, ...drawn], votes: {} };
}

/** The law everybody finds there the first time. Nobody has voted for it. */
export function firstLaw(about: IslandContent, seed: number): Law | undefined {
  const [first] = about.laws;
  return first && { id: first.id, since: 0, ...dealt(about, { seed, day: 0 }, first.id, []) };
}

/** Somebody is there. If a new day has begun since the last law did, the one that most have voted for holds from now on. */
export function enact({ content, world, news }: Turn, id: string): void {
  const [about, island] = [content.islands[id], world.islands[id]];
  const law = island?.law;
  if (!about || !law || law.since >= world.day) return;
  if (!law.since) {
    law.since = world.day;
    news.push({ what: 'law', island: id, id: law.id, won: null });
    return;
  }
  const [one, two] = votesFor(law);
  // If there are as many for either, or nobody has voted at all, the lot decides.
  const isFirst = one === two ? chance(seedOf(world.seed, 'lot', id, world.day))() < 0.5 : one > two;
  const now = law.next[isFirst ? 0 : 1];
  const won: [number, number] = isFirst ? [one, two] : [two, one];
  island.law = { id: now, since: world.day, won, ...dealt(about, world, now, law.asked) };
  news.push({ what: 'law', island: id, id: now, won });
}

/** The law of a world that was saved a while ago. What has been struck out since holds no longer. */
export function renewed(about: IslandContent, world: Pick<World, 'seed' | 'day'>, law: Law | undefined) {
  const first = firstLaw(about, world.seed);
  if (!first || !law) return first;
  const isThere = (id: string) => about.laws.some((one) => one.id === id);
  if (isThere(law.id) && law.next.every(isThere)) return law;
  const now = isThere(law.id) ? law.id : first.id;
  return { ...law, id: now, ...dealt(about, world, now, law.asked) };
}

/** Everybody has one vote and may change their mind until the next law begins. */
export function vote(turn: Turn, { law: id }: ActionOf<'vote'>): void {
  const { law } = ashore(turn).island;
  demand(law, 'unknown');
  demand(law.next.includes(id), 'unknown');
  law.votes[turn.by] = id;
}
