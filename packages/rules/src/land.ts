/* What is done on an island: gathering, fields, workshops and houses. */
import type { ActionOf } from './actions.ts';
import { moveAlong } from './belongings.ts';
import { inSeason, skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { bill } from './house/bill.ts';
import { fulfils, type HouseWish } from './house/facts.ts';
import { lawAt } from './law.ts';
import { makeWay } from './outdoors.ts';
import type { Crop, Source } from './schemas.ts';
import { change, times as multiply, type Stock, sum } from './stock.ts';
import { ashore, atHome, bring, demand, houseOf, pay, plotAt, type Turn } from './turn.ts';
import { type Field, handsOf, type Island, type Plot, ROWS, type Workshop, type World } from './world.ts';

export function gather(turn: Turn, { source: id, spot }: ActionOf<'gather'>): void {
  const { id: at, island, about } = ashore(turn);
  const { content, world } = turn;
  const source = about.sources.find((s) => s.id === id);
  demand(source && spot < spotsOf(world, source, turn.by), 'unknown');
  demand(inSeason(source.seasons, skyOver(content, world, at).season), 'season');
  demand(isThere(content, world, at, source, spot), 'picked');
  island.picked[id] = { ...island.picked[id], [spot]: world.day };
  bring(turn, yieldOf(content, world, at, source));
}

/** In how many places something can lie today. */
export const spotsOf = (world: World, { spots }: Source, by?: string): number => spots * handsOf(world, by);

/** Does something lie on this spot today? */
export function isThere(content: Catalogue, world: World, at: string, source: Source, spot: number): boolean {
  if (!inSeason(source.seasons, skyOver(content, world, at).season)) return false;
  const last = world.islands[at]?.picked[source.id]?.[spot];
  return last === undefined || world.day - last >= source.every;
}

/** What one spot gives today. The wind brings more driftwood, for example, and a law may ask for more of something. */
export const yieldOf = (content: Catalogue, world: World, at: string, { id, gives, more }: Source): Stock =>
  multiply(
    gives,
    (more === skyOver(content, world, at).weather ? 2 : 1) * (lawAt(content, world, at)?.doubles === id ? 2 : 1),
  );

/* ------------------------------------------------------------------ plots */

function emptyPlot(turn: Turn, n: number): Plot {
  const plot = plotAt(turn, n, true);
  demand(!plot.use, 'taken');
  return plot;
}

/** Some things grow or work on certain islands only. */
export const suits = (only: readonly string[] | undefined, island: string): boolean => !only || only.includes(island);

export function dig(turn: Turn, { plot: n }: ActionOf<'dig'>): void {
  const plot = emptyPlot(turn, n);
  pay(turn, turn.content.start.field);
  plot.use = { kind: 'field', crop: null, grown: 0, tended: 0, wet: [], fed: false };
}

export function install(turn: Turn, { plot: n, craft: id }: ActionOf<'install'>): void {
  const plot = emptyPlot(turn, n);
  const craft = turn.content.crafts[id];
  demand(craft, 'unknown');
  demand(suits(craft.only, turn.player.at), 'climate');
  pay(turn, craft.cost);
  plot.use = { kind: 'workshop', craft: id, made: 0 };
}

/** Builds a house for somebody else, or changes it. */
export function settle(turn: Turn, { plot: n, house }: ActionOf<'settle'>): void {
  const plot = plotAt(turn, n, true);
  const plan = houseOf(house);
  if (plot.use) {
    demand(plot.use.kind === 'home', 'taken');
    const wish = plot.use.who === null ? null : turn.content.cast[plot.use.who]?.moves?.wish;
    demand(!wish || fulfils(plan, wish as HouseWish[]), 'wish');
    exchange(turn, bill(houseOf(plot.use.house), turn.content.building), bill(plan, turn.content.building));
    plot.use.house = house;
    return;
  }
  pay(turn, bill(plan, turn.content.building));
  plot.use = { kind: 'home', house, who: null };
}

export function invite(turn: Turn, { plot: n, who }: ActionOf<'invite'>): void {
  const { use } = plotAt(turn, n, true);
  demand(use?.kind === 'home', 'empty');
  demand(use.who === null, 'taken');
  const moves = turn.content.cast[who]?.moves;
  demand(moves, 'unknown');
  const homes = Object.values(turn.world.islands).flatMap(({ plots }) => plots.map((plot) => plot.use));
  demand(!homes.some((home) => home?.kind === 'home' && home.who === who), 'housed');
  demand(fulfils(houseOf(use.house), moves.wish as HouseWish[]), 'wish');
  use.who = who;
}

/** Tearing down costs nothing: everything comes back. */
export function clear(turn: Turn, { plot: n }: ActionOf<'clear'>): void {
  const plot = plotAt(turn, n, true);
  demand(plot.use, 'empty');
  const back = worthOf(plot.use, turn.content);
  plot.use = null;
  bring(turn, back);
}

/** Everything that was put into a plot. */
export function worthOf(use: NonNullable<Plot['use']>, { building, crafts, crops, start }: Catalogue): Stock {
  if (use.kind === 'home') return bill(houseOf(use.house), building);
  if (use.kind === 'workshop') return { ...crafts[use.craft]?.cost };
  const seed = use.crop === null ? undefined : crops[use.crop]?.seed;
  return sum(start.field, seed ? { [seed]: 1 } : {}, use.fed && !use.reaped ? start.feed : {});
}

/* ------------------------------------------------------------------ fields */

function fieldAt(turn: Turn, n: number, change = false): Field {
  const { use } = plotAt(turn, n, change);
  demand(use?.kind === 'field', 'empty');
  return use;
}

/** A field with something in it, and what that is. */
function sown(turn: Turn, n: number) {
  const field = fieldAt(turn, n);
  demand(field.crop, 'empty');
  const crop = turn.content.crops[field.crop];
  demand(crop, 'unknown');
  return { field, crop, ripe: field.grown >= crop.days };
}

export function sow(turn: Turn, { plot, crop: id }: ActionOf<'sow'>): void {
  const field = fieldAt(turn, plot, true);
  const crop = turn.content.crops[id];
  demand(crop, 'unknown');
  demand(field.crop !== id, 'taken');
  demand(suits(crop.only, turn.player.at), 'climate');
  if (crop.seed) pay(turn, { [crop.seed]: 1 });
  const before = field.crop === null ? undefined : turn.content.crops[field.crop]?.seed;
  Object.assign(field, { crop: id, grown: 0, tended: 0 });
  delete field.reaped;
  if (before) bring(turn, { [before]: 1 });
}

/** Waters one row. A field is only as good as its rows, but whoever forgets one still gets something out of the rest. */
export function water(turn: Turn, { plot, row }: ActionOf<'water'>): void {
  const { field, ripe } = sown(turn, plot);
  demand(!ripe, 'ripe');
  demand(!field.wet.includes(row), 'wet');
  field.wet.push(row);
}

/** Is there something on this field that is not ripe yet? */
const isGrowing = ({ crops }: Catalogue, { crop, grown }: Field): boolean =>
  crop !== null && grown < (crops[crop]?.days ?? 0);

/** The rows of a field that would be glad of some water today. */
export const dryRows = (content: Catalogue, field: Field): number[] =>
  isGrowing(content, field) ? all.filter((row) => !field.wet.includes(row)) : [];
const all: readonly number[] = Array.from({ length: ROWS }, (_, row) => row);

/** Waters all rows at once, as the rain does. */
export function soak(content: Catalogue, field: Field): void {
  if (isGrowing(content, field)) field.wet = [...all];
}

/** What a night does to a field: it grows if anybody has watered it. */
export function growField(content: Catalogue, field: Field, hands: number): void {
  if (isGrowing(content, field) && field.wet.length) {
    field.grown += 1;
    field.tended += (hands * field.wet.length) / ROWS;
  }
  field.wet = [];
}

export function feed(turn: Turn, { plot }: ActionOf<'feed'>): void {
  const { field, ripe } = sown(turn, plot);
  demand(!ripe, 'ripe');
  demand(!field.fed, 'fed');
  pay(turn, turn.content.start.feed);
  field.fed = true;
}

/** Reaps one row. What was sown stays in the ground, and grows again as soon as the last of them is done. */
export function harvest(turn: Turn, { plot, row }: ActionOf<'harvest'>): void {
  const { field, crop, ripe } = sown(turn, plot);
  demand(ripe, 'unripe');
  const { reaped = [] } = field;
  demand(!reaped.includes(row), 'empty');
  bring(turn, shareOf(harvestOf(field, crop), reaped.length));
  if (reaped.length + 1 < ROWS) {
    field.reaped = [...reaped, row];
    return;
  }
  Object.assign(field, { grown: 0, tended: 0, fed: false });
  delete field.reaped;
}

/** The rows of a field that are ripe and still standing. */
export const ripeRows = ({ crops }: Catalogue, { crop, grown, reaped = [] }: Field): number[] =>
  crop !== null && grown >= (crops[crop]?.days ?? Number.POSITIVE_INFINITY)
    ? all.filter((row) => !reaped.includes(row))
    : [];

/** What the next row gives after so many others. The first ones give a little more if it does not come out even. */
function shareOf(whole: Stock, done: number): Stock {
  const upTo = (n: number, rows: number) => Math.ceil((n * rows) / ROWS);
  const shares = Object.entries(whole).map(([good, n]) => [good, upTo(n, done + 1) - upTo(n, done)] as const);
  return Object.fromEntries(shares.filter(([, n]) => n > 0));
}

/** What a whole field gives. Those who were there while it grew count, not those who are there to cut it. */
export function harvestOf({ grown, tended, fed }: Field, { gives, fed: more }: Crop): Stock {
  const hands = grown ? tended / grown : 1;
  const each = Object.entries(fed ? more : gives);
  return Object.fromEntries(each.map(([good, n]) => [good, Math.max(1, Math.round(n * hands))]));
}

/* ------------------------------------------------------------------ workshops */

export function make(turn: Turn, { plot, times }: ActionOf<'make'>): void {
  const { use } = plotAt(turn, plot);
  demand(use?.kind === 'workshop', 'empty');
  const craft = turn.content.crafts[use.craft];
  demand(craft, 'unknown');
  demand(times <= goesLeft(turn.content, turn.world, ashore(turn).island, use, turn.by), 'enough');
  pay(turn, multiply(craft.takes, times));
  use.made += times;
  bring(turn, multiply(craft.gives, times));
}

/** How often a workshop can still be used today. Residents who lend a hand raise the number. */
export function goesLeft(
  { cast, crafts }: Catalogue,
  world: World,
  island: Island,
  { craft, made }: Workshop,
  by?: string,
): number {
  let most = (crafts[craft]?.perDay ?? 0) * handsOf(world, by);
  for (const { use } of island.plots) {
    const gift = use?.kind === 'home' && use.who !== null ? cast[use.who]?.moves?.gift : undefined;
    if (gift && 'helps' in gift && gift.helps === craft) most += gift.more;
  }
  return most - made;
}

/* ------------------------------------------------------------------ the own house, and the shop at the jetty */

/** Planning costs nothing. What is still missing for the plan is the shopping list. */
export function draw(turn: Turn, { house }: ActionOf<'draw'>): void {
  demand(!turn.player.asleep, 'asleep');
  if (house !== null) houseOf(house);
  turn.player.drawing = house;
}

export function build(turn: Turn, { house }: ActionOf<'build'>): void {
  const island = atHome(turn);
  const { building } = turn.content;
  const [before, after] = [houseOf(turn.player.house), houseOf(house)];
  exchange(turn, bill(before, building), bill(after, building));
  moveAlong(turn, before, after);
  turn.player.house = house;
  if (turn.player.drawing === house) turn.player.drawing = null;
  makeWay(turn, turn.content.start.home, island);
}

/** Turns one thing into another: what is missing is paid, what is left over comes back. */
function exchange(turn: Turn, from: Stock, to: Stock): void {
  const { due, back } = change(from, to);
  pay(turn, due);
  bring(turn, back);
}

export function buy(turn: Turn, { ware: id }: ActionOf<'buy'>): void {
  atHome(turn);
  const ware = turn.content.shop[id];
  demand(ware, 'unknown');
  demand(!turn.player.owned.includes(id), 'owned');
  demand(turn.player.stars >= ware.price, 'stars');
  turn.player.stars -= ware.price;
  turn.player.owned.push(id);
  turn.player.crates += ware.crates ?? 0;
}
