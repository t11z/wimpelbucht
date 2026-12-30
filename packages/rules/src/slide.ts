/* The slides of the islands: who has been down there, how fast, and how many bells rang on the way. */
import type { ActionOf } from './actions.ts';
import type { Catalogue } from './catalogue.ts';
import type { SlideContent } from './schemas.ts';
import { ashore, demand, earnStars, type Turn } from './turn.ts';
import type { World } from './world.ts';

export interface Time {
  who: string;
  /** Hundredths of a second. */
  time: number;
}

/** Everybody who has been down a slide, the fastest first: players and whoever lives there. */
export function timesOn(world: World, { id, times }: Pick<SlideContent, 'id' | 'times'>): Time[] {
  const theirs = times.map(({ by, seconds }) => ({ who: by, time: Math.round(seconds * 100) }));
  const ours = Object.entries(world.players).flatMap(([who, { slides }]) =>
    slides[id] ? [{ who, time: slides[id].time }] : [],
  );
  return [...ours, ...theirs].sort((a, b) => a.time - b.time);
}

/** The slide of that name, wherever it is. */
export const slideOf = ({ islands }: Catalogue, id: string): SlideContent | undefined =>
  Object.values(islands)
    .flatMap(({ slides }) => slides)
    .find((one) => one.id === id);

/**
 * Down a slide. The page takes the time, because it is the one who rides. So the rules only make sure that nobody was
 * faster than anybody can be. The best time counts, and the most bells, and neither of them ever gets worse.
 */
export function slide(turn: Turn, { slide: id, time, bells }: ActionOf<'slide'>): void {
  const { about } = ashore(turn);
  const { by, player, news, world } = turn;
  const one = about.slides.find((other) => other.id === id);
  demand(one, 'unknown');
  demand(time >= one.least * 100 && bells <= one.bells, 'unknown');
  const before = player.slides[id];
  const best = !before || time < before.time;
  const full = one.bells > 0 && bells === one.bells && (before?.bells ?? 0) < one.bells;
  const lead = timesOn(world, one).every((other) => time < other.time);
  player.slides[id] = { time: best ? time : before.time, bells: Math.max(before?.bells ?? 0, bells) };
  news.push({ what: 'slid', who: by, id, first: !before, best, lead, full });
  if (!before) earnStars(turn, by, one.stars.down);
  if (full) earnStars(turn, by, one.stars.bells);
}
