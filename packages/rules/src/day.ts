/* Coming, going, and the night in between. */

import type { Catalogue } from './catalogue.ts';
import { isWorkedOff, listAt } from './jetty.ts';
import { isThere } from './land.ts';
import { plus, type Stock } from './stock.ts';
import { demand, type Turn } from './turn.ts';
import type { Field, Island } from './world.ts';

export function come({ player }: Turn): void {
  player.present = true;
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
  world.day += 1;
  for (const player of Object.values(world.players))
    Object.assign(player, { asleep: false, caught: 0, met: false, greeted: [], gave: [] });
  news.push({ what: 'night', day: world.day });
  for (const [id, island] of Object.entries(world.islands)) overnight(turn, id, island);
}

function overnight({ content, world, news }: Turn, id: string, island: Island): void {
  const about = content.islands[id];
  const list = about && listAt(island, about);
  if (list && isWorkedOff(island, list)) {
    island.list += 1;
    island.given = {};
  }
  island.traded = {};
  const fields: Field[] = [];
  for (const { use } of island.plots) {
    if (use?.kind === 'workshop') use.made = 0;
    if (use?.kind !== 'field') continue;
    fields.push(use);
    if (use.wet && use.crop !== null) use.grown = Math.min(use.grown + 1, content.crops[use.crop]?.days ?? 0);
    use.wet = false;
  }
  // The residents are up early.
  for (const { use } of island.plots) {
    const who = use?.kind === 'home' ? use.who : null;
    const gift = who === null ? undefined : content.cast[who]?.moves?.gift;
    if (who === null || !gift) continue;
    let found: Stock = {};
    if ('waters' in gift) for (const field of fields) field.wet = isThirsty(field, content);
    if ('picks' in gift) found = pickUp(island, gift.picks, gift.spots, world.day, content.islands[id]?.sources ?? []);
    news.push({ what: 'gift', who, island: id, goods: found });
  }
}

const isThirsty = ({ crop, grown }: Field, { crops }: Catalogue): boolean =>
  crop !== null && grown < (crops[crop]?.days ?? 0);

function pickUp(
  island: Island,
  id: string,
  most: number,
  day: number,
  sources: Catalogue['islands'][string]['sources'],
): Stock {
  const found: Stock = {};
  const source = sources.find((s) => s.id === id);
  if (!source) return found;
  for (let spot = 0, n = 0; spot < source.spots && n < most; spot += 1) {
    if (!isThere(island, source, spot, day)) continue;
    island.picked[id] = { ...island.picked[id], [spot]: day };
    plus(found, source.gives);
    n += 1;
  }
  plus(island.store, found);
  return found;
}
