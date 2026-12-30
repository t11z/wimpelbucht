/* Coming, going, and the night in between. */

import { idle, morning, skyOver } from './calendar.ts';
import { clearUp } from './feasts.ts';
import { growAll } from './garden.ts';
import { isWorkedOff, listAt } from './jetty.ts';
import { growField, isThere, soak, yieldOf } from './land.ts';
import { enact } from './law.ts';
import { fade, makeWay } from './outdoors.ts';
import { moveIn, visitorsOf } from './people.ts';
import { plus, type Stock } from './stock.ts';
import { demand, type Turn } from './turn.ts';
import { type Field, handsOf, type Island } from './world.ts';

/** Whoever comes for the first time finds their lot empty: what the others have put up there is in the store. */
export function come(turn: Turn): void {
  const { content, player, world } = turn;
  player.present = true;
  const home = world.islands[content.start.home];
  if (home && player.at === content.start.home) makeWay(turn, content.start.home, home);
  if (!player.voyage) enact(turn, player.at);
}

export function leave(turn: Turn): void {
  Object.assign(turn.player, { present: false, asleep: false });
  endOfDay(turn);
  idle(turn);
}

/** One sleeps wherever one is, but not at the helm. */
export function sleep(turn: Turn): void {
  demand(!turn.player.voyage, 'at-sea');
  demand(!turn.player.asleep, 'asleep');
  turn.player.asleep = true;
  endOfDay(turn);
  idle(turn);
}

/** Whoever does not want to wait for the others any longer gets up again, out of bed or from a bench. */
export function wake({ player }: Turn): void {
  demand(player.asleep || player.resting, 'awake');
  player.asleep = false;
}

/** The day waits until everybody who is there has gone to sleep. */
function endOfDay(turn: Turn): void {
  const { news, world } = turn;
  const here = Object.values(world.players).filter((player) => player.present);
  if (!here.length || !here.every((player) => player.asleep)) return;
  clearUp(turn);
  const { home } = turn.content.start;
  const visitors = visitorsOf(turn.content, world);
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
      // On all other islands whoever came along waits beside the boat. Here everybody has a home to go to.
      ...(player.at === home && { crew: null }),
    });
  news.push({ what: 'night', day: world.day });
  for (const who of visitors) news.push({ what: 'gone', who, island: home });
  for (const [id, island] of Object.entries(world.islands)) overnight(turn, id, island);
  // A law needs somebody it can hold for.
  for (const id of new Set(here.map(({ at }) => at))) enact(turn, id);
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
  moveIn(turn, id, island);
  island.traded = {};
  island.pot = null;
  const fields: Field[] = [];
  for (const { use } of island.plots) {
    if (use?.kind === 'workshop') use.made = 0;
    if (use?.kind !== 'field') continue;
    fields.push(use);
    growField(content, use, handsOf(world));
  }
  // The residents are up early.
  for (const { use } of island.plots) {
    const who = use?.kind === 'home' ? use.who : null;
    const gift = who === null ? undefined : content.cast[who]?.moves?.gift;
    if (who === null || !gift) continue;
    let found: Stock = {};
    if ('waters' in gift) for (const field of fields) soak(content, field);
    if ('picks' in gift) found = pickUp(turn, id, gift.picks, gift.spots);
    news.push({ what: 'gift', who, island: id, goods: found });
  }
  if (skyOver(content, world, id).weather === 'rain') for (const field of fields) soak(content, field);
  fade(turn, id, island);
}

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
