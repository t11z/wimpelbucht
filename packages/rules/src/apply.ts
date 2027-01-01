import type { Action, ActionOf, Deed } from './actions.ts';
import { fetch, flip, stash, tend } from './belongings.ts';
import { pass, rest } from './calendar.ts';
import { solve } from './cases.ts';
import type { Catalogue } from './catalogue.ts';
import { come, leave, sleep, wake } from './day.ts';
import { celebrate, prepare } from './feasts.ts';
import { coax, portray } from './gallery.ts';
import * as garden from './garden.ts';
import { carry, eat } from './hand.ts';
import { pool } from './jars.ts';
import { deliver, hoist, step, trade } from './jetty.ts';
import { cook, serve } from './kitchen.ts';
import * as land from './land.ts';
import { vote } from './law.ts';
import * as outdoors from './outdoors.ts';
import { give, greet, read, show } from './people.ts';
import * as sea from './sea.ts';
import { slide } from './slide.ts';
import type { Stock } from './stock.ts';
import { type News, type Reason, Refused, type Turn } from './turn.ts';
import { freeLot, newPlayer, type World } from './world.ts';

/** Whoever only does this has not lent a hand yet. */
// biome-ignore format: one list
const IDLE: readonly Deed[] = [
  'come', 'leave', 'sleep', 'wake', 'carry', 'eat', 'stash', 'fetch', 'flip', 'flick', 'tend', 'read', 'slide',
  'pool', 'vote', 'board', 'solve',
];

/** Whoever only does this stays where they are in the boat of somebody else, as long as it lies at the jetty. */
const SEATED: readonly Deed[] = ['board', 'carry', 'eat'];

const DEEDS: { [D in Deed]: (turn: Turn, action: ActionOf<D>) => void } = {
  come,
  leave,
  sleep,
  wake,
  rest,
  gather: land.gather,
  dig: land.dig,
  install: land.install,
  settle: land.settle,
  invite: land.invite,
  clear: land.clear,
  sow: land.sow,
  water: land.water,
  feed: land.feed,
  harvest: land.harvest,
  make: land.make,
  draw: land.draw,
  build: land.build,
  buy: land.buy,
  carry,
  eat,
  stash,
  fetch,
  flip,
  tend,
  trade,
  deliver,
  step,
  hoist,
  plant: garden.plant,
  sprinkle: garden.sprinkle,
  pluck: garden.pluck,
  shift: garden.shift,
  tint: garden.tint,
  uproot: garden.uproot,
  put: outdoors.put,
  adjust: outdoors.adjust,
  flick: outdoors.flick,
  lift: outdoors.lift,
  pave: outdoors.pave,
  bare: outdoors.bare,
  cook,
  serve,
  prepare,
  celebrate,
  coax,
  portray,
  show,
  greet,
  give,
  read,
  slide,
  pool,
  solve,
  vote,
  load: sea.load,
  unload: sea.unload,
  board: sea.board,
  sail: sea.sail,
  listen: sea.listen,
  catch: sea.catchFind,
  meet: sea.meet,
  achieve: sea.achieve,
  land: sea.land,
};

export type Outcome =
  { ok: true; world: World; news: News[] } | { ok: false; reason: Reason; goods?: Stock | undefined };

/**
 * One step of the game: the world as it is after an action, or the reason why nothing happened. The
 * world that was handed in stays as it is. The browser asks this first and shows the answer at once,
 * the server asks it again and has the last word.
 */
export function apply(content: Catalogue, before: World, by: string, action: Action): Outcome {
  const world = structuredClone(before);
  if (action.do === 'come' && !world.players[by]) {
    const lot = freeLot(content, world);
    if (lot === null) return { ok: false, reason: 'full' };
    world.players[by] = newPlayer(content, lot);
  }
  const player = world.players[by];
  if (!player) return { ok: false, reason: 'unknown' };
  const turn: Turn = { content, world, by, player, news: [], hands: 1 };
  try {
    if (!player.voyage && !SEATED.includes(action.do)) sea.stepOut(world, by);
    (DEEDS[action.do] as (turn: Turn, action: Action) => void)(turn, action);
    // Whoever does something else has got up again.
    if (action.do !== 'rest') player.resting = null;
    pass(turn, action);
    if (!IDLE.includes(action.do) && !world.today.includes(by)) world.today.push(by);
  } catch (error) {
    if (error instanceof Refused) return { ok: false, reason: error.reason, goods: error.goods };
    throw error;
  }
  return { ok: true, world, news: turn.news };
}

/** Would it work? Buttons ask this before they are pressed. */
export const why = (content: Catalogue, world: World, by: string, action: Action): Reason | null => {
  const outcome = apply(content, world, by, action);
  return outcome.ok ? null : outcome.reason;
};
