/*
 * The seasons, the weather and the time of day. Season and weather follow from the day and are the same
 * for everybody, so there is nothing about them to save. The clock is: it only moves when somebody does
 * something, and it stops at night until everybody has gone to sleep.
 */
import type { Action, ActionOf } from './actions.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, seedOf } from './chance.ts';
import { ashore, demand, type Turn } from './turn.ts';
import type { World } from './world.ts';
import { PHASES, type Phase, SEASONS, type Season, WEATHERS, type Weather } from './year.ts';

type Shares = Partial<Record<Weather, number>>;
export interface Sky {
  season: Season;
  /** The day of the season, from 1. */
  date: number;
  year: number;
  weather: Weather;
}

/** What weather there is at all on an island in a season, as shares. What an island is spared never comes there. */
export function skiesOf({ calendar, islands }: Catalogue, island: string, season: Season): Shares {
  const spared: readonly string[] = islands[island]?.spared ?? [];
  return Object.fromEntries(Object.entries(calendar.weather[season]).filter(([kind]) => !spared.includes(kind)));
}

/** What it is like on an island today, or so many days from now. */
export function skyOver(content: Catalogue, { seed, day }: World, island: string, ahead = 0): Sky {
  const { calendar, islands } = content;
  const n = day - 1 + ahead;
  const part = Math.floor(n / calendar.season);
  const date = n % calendar.season;
  const season = islands[island]?.climate ?? SEASONS[part % SEASONS.length] ?? 'spring';
  const shares = skiesOf(content, island, season);
  const weather = weatherOf(shares, calendar.season, part, seedOf(seed, 'weather', island, part));
  return { season, date: date + 1, year: Math.floor(part / SEASONS.length) + 1, weather: weather[date] ?? 'sun' };
}

/**
 * The weather of a whole season. It is dealt out like a pack of cards, so every season has as many days
 * of each kind as it should: whoever waits for rain knows that it will come. The very first day is sunny.
 */
function weatherOf(shares: Shares, days: number, part: number, seed: number): Weather[] {
  const all = WEATHERS.reduce((sum, kind) => sum + (shares[kind] ?? 0), 0);
  const cards: Weather[] = [];
  let upTo = 0;
  for (const kind of WEATHERS) {
    upTo += shares[kind] ?? 0;
    while (cards.length < Math.round((upTo / all) * days)) cards.push(kind);
  }
  const roll = chance(seed);
  for (let n = cards.length - 1; n > 0; n -= 1) swap(cards, n, Math.floor(roll() * (n + 1)));
  if (part === 0) swap(cards, 0, cards.indexOf('sun'));
  return cards;
}

function swap<T>(list: T[], a: number, b: number): void {
  const [one, two] = [list[a], list[b]];
  if (one === undefined || two === undefined) return;
  list[a] = two;
  list[b] = one;
}

/** Is it the season for something? */
export const inSeason = (seasons: readonly Season[] | undefined, season: Season): boolean =>
  !seasons || seasons.includes(season);

/* ------------------------------------------------------------------ the clock */

const HOUR = 60;

/** When everybody wakes up, in minutes since midnight. */
export const morning = ({ calendar }: Catalogue): number => calendar.hours.morning * HOUR;

export function phaseOf({ calendar: { hours } }: Catalogue, { time }: World): Phase {
  if (time < hours.evening * HOUR) return 'day';
  return time < hours.night * HOUR ? 'evening' : 'night';
}

/** What somebody does takes its time, and the less of it the more people are up. At night the clock stops. */
export function pass({ content: { calendar }, world, hands }: Turn, action: Action): void {
  const minutes = (calendar.takes[action.do] ?? 0) * ('times' in action ? action.times : 1) * hands;
  world.time = Math.min(
    world.time + Math.round(minutes / Math.max(1, awake(world).length)),
    calendar.hours.late * HOUR,
  );
}

const awake = ({ players }: World) => Object.values(players).filter((player) => player.present && !player.asleep);

/** Sits down and lets the time go by. It does so once everybody sits who is up. */
export function rest(turn: Turn, { until }: ActionOf<'rest'>): void {
  const { content, world, player } = turn;
  ashore(turn);
  demand(PHASES.indexOf(phaseOf(content, world)) < PHASES.indexOf(until), 'over');
  player.resting = until;
  idle(turn);
}

/** Somebody has sat down, gone to bed or left. If all who are still up are sitting, there is nothing left to wait for. */
export function idle({ content, world, news }: Turn): void {
  const up = awake(world);
  const sitting = up.flatMap(({ resting }) => resting ?? []);
  if (!up.length || sitting.length < up.length) return;
  const { evening, night } = content.calendar.hours;
  world.time = Math.max(world.time, (sitting.includes('evening') ? evening : night) * HOUR);
  for (const other of up) other.resting = null;
  news.push({ what: 'time', phase: phaseOf(content, world) });
}
