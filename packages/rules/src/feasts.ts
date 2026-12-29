/*
 * One feast in every season. What it takes hangs on the black board, and the whole household brings it together.
 * Once all of it is there, everybody comes to the fireplace on the next dry evening. Nobody can miss it: a feast
 * that is ready waits, and what was brought for one that never came about is still there a year later.
 */
import type { ActionOf } from './actions.ts';
import { phaseOf, skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { flowerOf } from './garden.ts';
import type { FeastContent, FeastOrder } from './schemas.ts';
import { plus } from './stock.ts';
import { atHome, bring, demand, earnStars, pay, type Turn } from './turn.ts';
import type { Feast, World } from './world.ts';

/** What everybody does out of doors who is at a feast. */
export const FEAST = 'feast';
/** Stands for whatever comes out of a pot. */
export const DISH = 'dish';

export interface FeastNow {
  about: FeastContent;
  feast: Feast;
  /** Something is still missing, everybody waits for a dry evening, or it was this year already. */
  stage: 'gathering' | 'ready' | 'over';
}

const newFeast = (): Feast => ({ given: {}, ready: null, joined: [], held: 0, colours: [] });

/** The feast that is next: one that is ready, whatever the season is by now, or else the one of this season. */
export function feastNow(content: Catalogue, world: World): FeastNow | undefined {
  const { season, year } = skyOver(content, world, content.start.home);
  const due = content.feasts.find(({ id }) => (world.feasts[id]?.ready ?? null) !== null);
  const about = due ?? content.feasts.find((one) => one.season === season);
  if (!about) return undefined;
  const feast = world.feasts[about.id] ?? newFeast();
  return { about, feast, stage: due ? 'ready' : feast.held >= year ? 'over' : 'gathering' };
}

const isDry = (content: Catalogue, world: World, ahead = 0) =>
  skyOver(content, world, content.start.home, ahead).weather !== 'rain';

/** The feast that goes on right now. It lasts until everybody has gone to sleep. */
export function feastOn(content: Catalogue, world: World): FeastNow | undefined {
  const now = feastNow(content, world);
  const on = now?.stage === 'ready' && phaseOf(content, world) !== 'day' && isDry(content, world);
  return on ? now : undefined;
}

/** In how many days there is a dry evening, 0 for today. */
export function nightsToFeast(content: Catalogue, world: World): number {
  let ahead = 0;
  while (ahead < content.calendar.season && !isDry(content, world, ahead)) ahead += 1;
  return ahead;
}

/** Of flowers any colour counts, and of dishes any that was cooked. */
export const countsFor = (content: Catalogue, { takes }: FeastOrder, good: string): boolean =>
  takes.includes(good) ||
  takes.includes(flowerOf(content, good)?.plant ?? '') ||
  (takes.includes(DISH) && content.kitchen.dishes.some(({ id }) => id === good));

export const stillNeeded = ({ given }: Feast, { id, count }: FeastOrder): number =>
  count - Object.values(given[id] ?? {}).reduce((sum, n) => sum + n, 0);

/** The colours of all flowers that were brought, or of those from last time. They decide what the feast looks like. */
export function coloursOf(content: Catalogue, { given, colours }: Feast): string[] {
  const brought = Object.values(given).flatMap((goods) =>
    Object.entries(goods).flatMap(([good, count]) =>
      Array.from({ length: count }, () => flowerOf(content, good)?.colour ?? []).flat(),
    ),
  );
  return brought.length ? brought : colours;
}

export function prepare(turn: Turn, { order: id, good, count }: ActionOf<'prepare'>): void {
  atHome(turn);
  const { content, world, news } = turn;
  const now = feastNow(content, world);
  demand(now?.stage === 'gathering', 'over');
  const { about } = now;
  const order = about.orders.find((one) => one.id === id);
  demand(order && countsFor(content, order, good), 'unknown');
  demand(count <= stillNeeded(now.feast, order), 'enough');
  pay(turn, { [good]: count });
  world.feasts[about.id] ??= now.feast;
  now.feast.given[id] = plus(now.feast.given[id] ?? {}, { [good]: count });
  if (about.orders.some((one) => stillNeeded(now.feast, one) > 0)) return;
  now.feast.ready = skyOver(content, world, content.start.home).year;
  news.push({ what: 'ready', id: about.id, nights: nightsToFeast(content, world) });
}

/** Whoever is there takes something home from it. */
export function celebrate(turn: Turn): void {
  atHome(turn);
  const { content, world, by, news } = turn;
  const now = feastOn(content, world);
  demand(now, 'not-yet');
  demand(!now.feast.joined.includes(by), 'enough');
  now.feast.joined.push(by);
  news.push({ what: 'feast', who: by, id: now.about.id });
  bring(turn, now.about.gift);
  earnStars(turn, by, now.about.stars);
}

/** The morning after. Whatever nobody came to waits for the next dry evening. */
export function clearUp({ content, world }: Pick<Turn, 'content' | 'world'>): void {
  for (const feast of Object.values(world.feasts)) {
    if (!feast.joined.length) continue;
    Object.assign(feast, { held: feast.ready ?? feast.held, colours: coloursOf(content, feast) });
    Object.assign(feast, { given: {}, ready: null, joined: [] });
  }
}
