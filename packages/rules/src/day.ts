/* Coming, going, and the night in between. */

import { morning, skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { clearUp } from './feasts.ts';
import { growAll } from './garden.ts';
import { isWorkedOff, listAt } from './jetty.ts';
import { isThere, yieldOf } from './land.ts';
import { fade, makeWay } from './outdoors.ts';
import { plus, type Stock } from './stock.ts';
import { demand, type Turn } from './turn.ts';
import { type Field, handsOf, type Island } from './world.ts';

/** Whoever comes for the first time finds their lot empty: what the others have put up there is in the store. */
export function come(turn: Turn): void {
  const { content, player, world } = turn;
  player.present = true;
  const home = world.islands[content.start.home];
  if (home && player.at === content.start.home) makeWay(turn, content.start.home, home);
}

export function leave(turn: Turn): void {
  Object.assign(turn.player, { present: false, asleep: false });
  endOfDay(turn);
}

/** One sleeps wherever one is, but not at the helm. */
export function sleep(turn: Turn): void {
  demand(!turn.player.voyage, 'at-sea');
  demand(!turn.player.asleep, 'asleep');
  turn.player.asleep = true;
  endOfDay(turn);
}

/** The day waits until everybody who is there has gone to sleep. */
function endOfDay(turn: Turn): void {
  const { news, world } = turn;
  const here = Object.values(world.players).filter((player) => player.present);
  if (!here.length || !here.every((player) => player.asleep)) return;
  clearUp(turn);
  world.day += 1;
  world.time = morning(turn.content);
  for (const player of Object.values(world.players))
    Object.assign(player, {
      asleep: false,
      resting: null,
      visited: [],
      caught: 0,
      met: false,
      greeted: [],
      gave: [],
    });
  news.push({ what: 'night', day: world.day });
  for (const [id, island] of Object.entries(world.islands)) overnight(turn, id, island);
  world.today = [];
  growAll(turn);
}

function overnight(turn: Turn, id: string, island: Island): void {
  const { content, world, news } = turn;
  const about = content.islands[id];
  const list = about && listAt(island, about);
  if (list && isWorkedOff(island, list)) {
    island.list += 1;
    island.given = {};
  }
  island.traded = {};
  island.pot = null;
  const fields: Field[] = [];
  for (const { use } of island.plots) {
    if (use?.kind === 'workshop') use.made = 0;
    if (use?.kind !== 'field') continue;
    fields.push(use);
    if (use.wet && isThirsty(use, content)) {
      use.grown += 1;
      use.tended += handsOf(world);
    }
    use.wet = false;
  }
  // The residents are up early.
  for (const { use } of island.plots) {
    const who = use?.kind === 'home' ? use.who : null;
    const gift = who === null ? undefined : content.cast[who]?.moves?.gift;
    if (who === null || !gift) continue;
    let found: Stock = {};
    if ('waters' in gift) for (const field of fields) field.wet = isThirsty(field, content);
    if ('picks' in gift) found = pickUp(turn, id, gift.picks, gift.spots);
    news.push({ what: 'gift', who, island: id, goods: found });
  }
  if (skyOver(content, world, id).weather === 'rain') for (const field of fields) field.wet = isThirsty(field, content);
  fade(turn, id, island);
}

const isThirsty = ({ crop, grown }: Field, { crops }: Catalogue): boolean =>
  crop !== null && grown < (crops[crop]?.days ?? 0);

function pickUp({ content, world }: Turn, at: string, id: string, most: number): Stock {
  const found: Stock = {};
  const source = content.islands[at]?.sources.find((s) => s.id === id);
  const island = world.islands[at];
  if (!source || !island) return found;
  for (let spot = 0, n = 0; spot < source.spots && n < most; spot += 1) {
    if (!isThere(content, world, at, source, spot)) continue;
    island.picked[id] = { ...island.picked[id], [spot]: world.day };
    plus(found, yieldOf(content, world, at, source));
    n += 1;
  }
  plus(island.store, found);
  return found;
}
