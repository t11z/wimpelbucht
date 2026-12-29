/*
 * What a house is made of. Every part has a price of its own and the bill is their sum, so the price of
 * a change is the difference between two bills, and tearing down gives everything back.
 */
import { plus, type Stock } from '../stock.ts';
import { windowsAbove } from './defaults.ts';
import type { COVERS, ROOFINGS, WALLS, WindowForm } from './looks.ts';
import { BORDERS, type Plan, roomKey, SHUT, sidesOf, WAY } from './plan.ts';
import type { FurnitureId } from './things.ts';

/** The price of a border that is shut, a way and open. */
export type Prices = readonly [shut: Stock, way: Stock, open: Stock];

/** Prices of all parts. They are balance, so they live in the content and not here. */
export interface Building {
  /** What every room needs before it has a single wall, by the storey it is on. */
  frame: readonly [ground: Stock, first: Stock, second: Stock];
  /** Outer walls by what covers them. */
  wall: Record<(typeof COVERS)[number], Prices>;
  /** What an outer wall on the ground needs below it. */
  base: Prices;
  /** Walls and floors between two rooms. */
  inner: Prices;
  ceiling: Prices;
  /** A closed roof over one field by its covering; a knitted cap needs none. */
  roofing: Record<(typeof ROOFINGS)[number], Stock>;
  cap: Stock;
  terrace: Stock;
  window: Record<WindowForm, Stock>;
  /** One room in one colour. Walls of bare clinker take no paint. */
  paint: Record<(typeof WALLS)[number], Stock>;
  furniture: Record<FurnitureId, Stock>;
}

const DEFAULTS = { cover: 'plaster', roofing: 'terracotta', wall: 'cream' } as const;

export function bill(plan: Plan, prices: Building): Stock {
  const out: Stock = {};
  for (const key of BORDERS) {
    const context = plan.context(key);
    if (!context) continue;
    const state = plan.of(key);
    if (context === 'room') plus(out, prices.inner[state]);
    else if (context === 'above') plus(out, prices.ceiling[state]);
    else if (context === 'sky') {
      if (state === WAY) plus(out, prices.terrace);
      if (state !== SHUT) continue;
      const place = roomKey(...sidesOf(key)[0]);
      const covering = (plan.wish('roofing', place) ?? DEFAULTS.roofing) as keyof Building['roofing'];
      plus(out, plan.wish('roof', place) === 'cap' ? prices.cap : prices.roofing[covering]);
    } else {
      const [a, b] = sidesOf(key);
      const cover = plan.wish('cover', roomKey(...(plan.isRoom(...a) ? a : b))) ?? DEFAULTS.cover;
      plus(out, prices.wall[cover as keyof Building['wall']][state]);
      if (context === 'ground') plus(out, prices.base[state]);
      if (state === SHUT) plus(out, prices.window[windowsAbove(plan, key)]);
    }
  }
  for (const room of plan.rooms()) {
    plus(out, prices.frame[room[2] as 0 | 1 | 2]);
    const place = roomKey(...room);
    if (plan.wish('cover', place) === 'clinker') continue;
    plus(out, prices.paint[(plan.wish('wall', place) ?? DEFAULTS.wall) as keyof Building['paint']]);
  }
  for (const { what } of plan.things) plus(out, prices.furniture[what as FurnitureId]);
  return out;
}
