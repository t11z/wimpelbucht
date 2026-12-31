/* The people of the islands: where they are, what they tell, and what stands on their shelves. */
import type { ActionOf } from './actions.ts';
import { inSeason, phaseOf, skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, seedOf } from './chance.ts';
import { FEAST, feastOn } from './feasts.ts';
import { colourOf, flowerOf } from './garden.ts';
import type { HomeContent, Moved, Talk } from './schemas.ts';
import { freshest, hear } from './talk.ts';
import { ashore, demand, earnStars, pay, type Turn, told } from './turn.ts';
import type { Island, Player, World } from './world.ts';
import type { Phase } from './year.ts';

/** Presents that fit on one shelf. The oldest makes room for the newest. */
export const SHELF = 6;

export interface Whereabouts {
  island: string;
  /** The plot with their house, if it was built for them. */
  plot: number | null;
  /** In their house, somewhere on the island, on another one with somebody's boat, or gone for the day. */
  place: 'inside' | 'outside' | 'along' | 'away';
  /** What they are doing out of doors, one of their habits. */
  habit: string | null;
  asleep: boolean;
}

/**
 * Where somebody is at this time of day. It is the same for everybody who asks, until evening comes or night
 * falls. Null for those who live nowhere yet.
 */
export function whereabouts(content: Catalogue, world: World, who: string): Whereabouts | null {
  const home = homeOf(content, world, who);
  if (!home) return null;
  const at = { ...home, habit: null, asleep: false };
  const { home: start } = content.start;
  const host = Object.values(world.players).find((p) => p.present && (p.voyage ?? p).crew === who);
  if (host?.voyage) return { ...at, place: 'away' };
  // Whoever came along stays until the boat goes back.
  if (host && host.at !== home.island) {
    const habit = host.at === start ? joins(content, world) : null;
    return { ...at, island: host.at, plot: null, place: 'along', habit };
  }
  // To a feast everybody comes, wherever they wanted to go. Whoever has lived there before comes back for it.
  if ((home.island === start || content.cast[who]?.lives === start) && feastOn(content, world))
    return { ...at, island: start, plot: home.island === start ? home.plot : null, place: 'outside', habit: FEAST };
  const habit = habitOf(content, world, who, home.island);
  const { house, nocturnal = false, there } = homeNow(content, world, who) ?? {};
  const phase = phaseOf(content, world);
  // Whoever has no roof is always somewhere out there, or not there at all at this time of day.
  if (home.plot === null && house === undefined)
    return there && !there.includes(phase) ? { ...at, place: 'away' } : { ...at, place: 'outside', habit };
  if (phase === 'night') {
    if (nocturnal && habit) return { ...at, place: 'outside', habit };
    return { ...at, place: 'inside', asleep: !nocturnal };
  }
  // Whoever a whole island belongs to is never gone: somebody has to answer the bell.
  const hosts = content.islands[home.island]?.host === who;
  const plan = plans(world, who)[phase];
  const place = plan === 'away' && hosts ? 'outside' : plan;
  if (place === 'away') return { ...at, place };
  // Whoever loves the rain drops everything for it. All others are under their roof.
  const wet = skyOver(content, world, home.island).weather === 'rain';
  return habit && (place === 'outside' || wet) ? { ...at, place: 'outside', habit } : { ...at, place: 'inside' };
}

/** Whoever has come to see the island on which everybody begins is asked to whatever is going on there. */
function joins(content: Catalogue, world: World): string | null {
  if (feastOn(content, world)) return FEAST;
  const dry = skyOver(content, world, content.start.home).weather !== 'rain';
  return dry && phaseOf(content, world) === 'evening' ? content.kitchen.fire : null;
}

/**
 * Whoever has come along to the island on which everybody begins, and lives on another one. They stay for one night, and
 * nobody has to take them back.
 */
export const visitorsOf = (content: Catalogue, world: World): string[] =>
  Object.keys(content.cast).filter((who) => {
    const { island, place } = whereabouts(content, world, who) ?? {};
    return island === content.start.home && place === 'along';
  });

/** The home that somebody has come back to, if they live there by now. */
export function movedOf({ moved, quests }: Catalogue, { islands }: World, who: string): Moved | undefined {
  const one = moved[who];
  return one && islands[one.island]?.traces.includes(quests[one.after]?.leaves ?? '') ? one : undefined;
}
/** What it is like to come and see somebody, wherever they live by now. */
export const homeNow = (content: Catalogue, world: World, who: string): HomeContent | undefined =>
  movedOf(content, world, who) ?? content.homes[who];

/** Where somebody lives, and on which plot if the house was built for them. Null for those who live nowhere yet. */
export function homeOf(content: Catalogue, world: World, who: string): Pick<Whereabouts, 'island' | 'plot'> | null {
  const { islands } = world;
  for (const [island, { plots }] of Object.entries(islands)) {
    const plot = plots.findIndex(({ use }) => use?.kind === 'home' && use.who === who);
    if (plot >= 0) return { island, plot };
  }
  const moved = movedOf(content, world, who);
  if (moved) return { island: moved.island, plot: null };
  const { cast } = content;
  const { lives, stays } = cast[who] ?? {};
  if (lives !== undefined) return { island: lives, plot: null };
  return stays && islands[stays.island]?.traces.includes(who) ? { island: stays.island, plot: null } : null;
}

/**
 * Whoever has waited for a list to be worked off comes to stay during the night. That leaves a trace on the island, as a
 * quest does, so that everybody can talk about it.
 */
export function moveIn({ content, news }: Turn, id: string, island: Island): void {
  const lists = content.islands[id]?.lists ?? [];
  for (const { id: who, stays } of Object.values(content.cast)) {
    if (stays?.island !== id || island.traces.includes(who)) continue;
    const list = lists.findIndex((one) => one.id === stays.list);
    if (list < 0 || island.list <= list) continue;
    if (stays.after !== undefined && !island.traces.includes(content.quests[stays.after]?.leaves ?? '')) continue;
    island.traces.push(who);
    news.push({ what: 'stays', who, island: id });
  }
}

/**
 * What a day has in store for somebody. Whoever is in for the day is out in the evening, so that everybody can
 * be met in both places. Nobody is gone on the first day or for two days running.
 */
function plans({ seed, day }: World, who: string): Record<Exclude<Phase, 'night'>, Whereabouts['place']> {
  const roll = chance(seedOf(seed, 'home', who, day));
  if (roll() < 0.3 && day > 1 && (day + seedOf(who)) % 2 === 0) return { day: 'away', evening: 'away' };
  if (roll() < 0.5) return { day: 'inside', evening: 'outside' };
  return { day: 'outside', evening: roll() < 0.4 ? 'inside' : 'outside' };
}

/** What somebody does out of doors at this time of day. What waits for a certain weather goes first. */
function habitOf(content: Catalogue, world: World, who: string, island: string): string | null {
  const { season, weather } = skyOver(content, world, island);
  const phase = phaseOf(content, world);
  const all = (homeNow(content, world, who)?.habits ?? []).filter(
    ({ when, seasons, weathers }) =>
      when.includes(phase) && inSeason(seasons, season) && (weathers?.includes(weather) ?? weather !== 'rain'),
  );
  const rare = all.filter(({ weathers }) => weathers);
  const habits = rare.length ? rare : all;
  const lot = chance(seedOf(world.seed, 'habit', who, world.day, phase))();
  return habits[Math.floor(lot * habits.length)]?.id ?? null;
}

/** What somebody would tell a player now. Only those who are awake on their own island have the time. */
export function homeTalk(
  content: Catalogue,
  world: World,
  { heard }: Player,
  who: string,
): { id: string; talk: Talk } | undefined {
  const { place, asleep } = whereabouts(content, world, who) ?? {};
  if (asleep || (place !== 'inside' && place !== 'outside')) return undefined;
  const talks = homeNow(content, world, who)?.talks[place] ?? {};
  const key = freshest(
    heard,
    Object.keys(talks).map((id) => `${who}.${id}`),
  );
  const id = key?.slice(who.length + 1) ?? '';
  return talks[id] && { id, talk: talks[id] };
}

/** One goes to see somebody, in the house or wherever they are on the island. No door is ever locked. */
export function visit(turn: Turn, who: string) {
  const { id } = ashore(turn);
  const home = homeNow(turn.content, turn.world, who);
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
  demand(!whereabouts(content, world, who)?.asleep, 'sleeps');
  demand(!player.greeted.includes(who), 'enough');
  const next = homeTalk(content, world, player, who);
  // What happens on one island is soon talked about on all of them.
  const news = Object.values(world.islands).flatMap(({ traces }) => traces);
  demand(next && hear(next.talk, answers, news), 'unknown');
  player.greeted.push(who);
  told(player, `${who}.${next.id}`);
}

/** Reads what somebody has written. It lies in their house, and from then on a copy of it stands on the own shelf. */
export function read(turn: Turn, { who }: ActionOf<'read'>): void {
  const { content, world, player } = turn;
  const { id } = ashore(turn);
  demand(homeOf(content, world, who)?.island === id, 'away');
  demand(homeNow(content, world, who)?.texts.de.book, 'unknown');
  if (!player.read.includes(who)) player.read.push(who);
}

/** A present, one a day. It stands on the shelf from now on, and nobody has to be awake for that. What somebody loves earns a star the first time. */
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
  const first = firstTime(player, who, right ? 'flower' : good);
  if (first && (right || loves.includes(good))) earnStars(turn, by, 1);
}

/** Remembers that somebody has got something from a player, and says whether that was the first time. */
export function firstTime({ presents }: Player, who: string, kind: string): boolean {
  const before = presents[who] ?? [];
  if (before.includes(kind)) return false;
  presents[who] = [...before, kind];
  return true;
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
