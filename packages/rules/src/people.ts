/* The people of the islands: where they are, what they tell, and what stands on their shelves. */
import type { ActionOf } from './actions.ts';
import { skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, seedOf } from './chance.ts';
import { colourOf, flowerOf } from './garden.ts';
import type { Talk } from './schemas.ts';
import { freshest, hear } from './talk.ts';
import { ashore, demand, earnStars, pay, type Turn, told } from './turn.ts';
import type { Player, World } from './world.ts';

/** Presents that fit on one shelf. The oldest makes room for the newest. */
export const SHELF = 6;

export interface Whereabouts {
  island: string;
  /** The plot with their house, if it was built for them. */
  plot: number | null;
  /** In their house, somewhere on the island, on another one with somebody's boat, or gone for the day. */
  place: 'inside' | 'outside' | 'along' | 'away';
}

/** Where somebody is today. It is the same for everybody who asks, all day long. Null for those who live nowhere yet. */
export function whereabouts(content: Catalogue, world: World, who: string): Whereabouts | null {
  const home = homeOf(content, world, who);
  if (!home) return null;
  const host = Object.values(world.players).find((p) => p.present && (p.voyage ?? p).crew === who);
  if (host?.voyage) return { ...home, place: 'away' };
  // Whoever came along stays with the boat until it goes back.
  if (host && host.at !== home.island) return { island: host.at, plot: null, place: 'along' };
  const indoors = home.plot !== null || content.homes[who]?.house !== undefined;
  if (!indoors) return { ...home, place: 'outside' };
  const place = today(world, who);
  // When it rains, whoever has a roof is under it.
  const wet = place === 'outside' && skyOver(content, world, home.island).weather === 'rain';
  return { ...home, place: wet ? 'inside' : place };
}

function homeOf({ cast }: Catalogue, { islands }: World, who: string): Pick<Whereabouts, 'island' | 'plot'> | null {
  for (const [island, { plots }] of Object.entries(islands)) {
    const plot = plots.findIndex(({ use }) => use?.kind === 'home' && use.who === who);
    if (plot >= 0) return { island, plot };
  }
  const lives = cast[who]?.lives;
  return lives === undefined ? null : { island: lives, plot: null };
}

/** Half of the time somebody is in. Nobody is gone on the first day or for two days running. */
function today({ seed, day }: World, who: string): Whereabouts['place'] {
  const lot = chance(seedOf(seed, 'home', who, day))();
  if (lot < 0.3 && day > 1 && (day + seedOf(who)) % 2 === 0) return 'away';
  return lot < 0.62 ? 'inside' : 'outside';
}

/** What somebody would tell a player today. Only those who are at home on their island have the time. */
export function homeTalk(
  content: Catalogue,
  world: World,
  { heard }: Player,
  who: string,
): { id: string; talk: Talk } | undefined {
  const place = whereabouts(content, world, who)?.place;
  if (place !== 'inside' && place !== 'outside') return undefined;
  const talks = content.homes[who]?.talks[place] ?? {};
  const key = freshest(
    heard,
    Object.keys(talks).map((id) => `${who}.${id}`),
  );
  const id = key?.slice(who.length + 1) ?? '';
  return talks[id] && { id, talk: talks[id] };
}

/** One goes to see somebody, in the house or wherever they are on the island. */
export function visit(turn: Turn, who: string) {
  const { id } = ashore(turn);
  const home = turn.content.homes[who];
  const where = whereabouts(turn.content, turn.world, who);
  demand(home && where, 'unknown');
  demand(where.island === id, 'elsewhere');
  demand(where.place === 'inside' || where.place === 'outside', 'away');
  return home;
}

/** A talk with somebody, once a day. */
export function greet(turn: Turn, { who, answers }: ActionOf<'greet'>): void {
  visit(turn, who);
  const { content, world, player } = turn;
  demand(!player.greeted.includes(who), 'enough');
  const next = homeTalk(content, world, player, who);
  // What happens on one island is soon talked about on all of them.
  const news = Object.values(world.islands).flatMap(({ traces }) => traces);
  demand(next && hear(next.talk, answers, news), 'unknown');
  player.greeted.push(who);
  told(player, `${who}.${next.id}`);
}

/** A present, one a day. It stands on the shelf from now on. What somebody loves earns a star the first time. */
export function give(turn: Turn, { who, good }: ActionOf<'give'>): void {
  const { loves, flower } = visit(turn, who);
  const { world, by, player } = turn;
  demand(turn.content.goods[good], 'unknown');
  demand(!player.gave.includes(who), 'enough');
  pay(turn, { [good]: 1 });
  world.shelves[who] = [...(world.shelves[who] ?? []), { good, by, day: world.day }].slice(-SHELF);
  player.gave.push(who);
  // Of flowers in the right colour it does not matter which kind they are.
  const colour = flowerOf(turn.content, good)?.colour;
  const right = colour !== undefined && colour === flower;
  const kind = right ? 'flower' : good;
  const before = player.presents[who] ?? [];
  if (before.includes(kind)) return;
  player.presents[who] = [...before, kind];
  if (right || loves.includes(good)) earnStars(turn, by, 1);
}

/** Whoever collects the colours keeps one flower of each and gives stars for it. */
export function show(turn: Turn, { good }: ActionOf<'show'>): void {
  const { content, by, player } = turn;
  visit(turn, content.garden.by);
  const flower = flowerOf(content, good);
  demand(flower, 'unknown');
  demand(!player.shown.includes(good), 'shown');
  pay(turn, { [good]: 1 });
  player.shown.push(good);
  earnStars(turn, by, colourOf(content, flower.colour)?.stars ?? 0);
}
