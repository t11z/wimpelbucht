/*
 * What the household saves up for: sea charts that lead to islands nobody there has been to. A chart costs stars, and stars
 * belong to each of them alone. So a jar stands beside every chart, and everybody throws in as many as they like. Once it is
 * full the chart belongs to all of them, and the pack that it leads to comes to this world.
 */
import type { ActionOf } from './actions.ts';
import type { Catalogue } from './catalogue.ts';
import type { ChartOffer } from './schemas.ts';
import { atHome, demand, type Turn } from './turn.ts';
import type { Jar, World } from './world.ts';

/** How many stars there are in a jar. Nobody has thrown anything into one that is not there. */
export const starsIn = (jar: Pick<Jar, 'stars'> | undefined): number =>
  Object.values(jar?.stars ?? {}).reduce((all, count) => all + count, 0);

const isOwned = (world: World, id: string): boolean => Object.hasOwn(world.charts, id) || world.packs.includes(id);

/** The charts one can still save up for, in the order in which they have come. */
export const chartsFor = ({ charts }: Catalogue, world: World): readonly ChartOffer[] =>
  charts.filter(({ id }) => !isOwned(world, id));

/** What a chart costs. What the household has begun to save up for does not get dearer, whatever its pack says later. */
export const priceOf = ({ id, stars }: ChartOffer, { jars }: World): number => jars[id]?.price ?? stars;

/** Throws stars into a jar. With less than none, takes some of the own ones out again, as long as it is not full. */
export function pool(turn: Turn, { chart: id, stars }: ActionOf<'pool'>): void {
  const { content, world, by, player, news } = turn;
  atHome(turn);
  const offer = content.charts.find((one) => one.id === id);
  demand(offer, 'unknown');
  demand(!isOwned(world, id), 'owned');
  demand(!offer.late, 'not-yet');
  const jar = world.jars[id] ?? { price: offer.stars, stars: {} };
  const { [by]: own = 0, ...others } = jar.stars;
  // Two may throw in the last star at the same moment. One of them keeps it.
  const count = Math.max(-own, Math.min(stars, jar.price - starsIn(jar)));
  demand(count, 'empty');
  demand(count <= player.stars, 'stars');
  player.stars -= count;
  jar.stars = own + count ? { ...others, [by]: own + count } : others;
  delete world.jars[id];
  if (starsIn(jar) < jar.price) {
    if (starsIn(jar)) world.jars[id] = jar;
    return;
  }
  world.charts[id] = jar.stars;
  news.push({ what: 'chart', id });
}

/**
 * A world without the jars that nobody needs any more, because the pack has come in another way or its chart is no longer
 * on offer. Everybody gets back what they have thrown in.
 */
export function paidBack(content: Catalogue, world: World): World {
  const open = new Set(chartsFor(content, world).map(({ id }) => id));
  const idle = Object.entries(world.jars).filter(([id]) => !open.has(id));
  if (!idle.length) return world;
  const players = Object.entries(world.players).map(([who, player]) => {
    const back = idle.reduce((all, [, { stars }]) => all + (stars[who] ?? 0), 0);
    return [who, { ...player, stars: player.stars + back }];
  });
  const jars = Object.entries(world.jars).filter(([id]) => open.has(id));
  return { ...world, players: Object.fromEntries(players), jars: Object.fromEntries(jars) };
}
