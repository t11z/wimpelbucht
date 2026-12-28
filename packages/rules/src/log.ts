import type { Action } from './actions.ts';
import { apply } from './apply.ts';
import type { Catalogue } from './catalogue.ts';
import type { World } from './world.ts';

/** One line of the logbook: who did what. */
export interface Entry {
  by: string;
  action: Action;
}

/**
 * The world after a number of actions. What no longer works on the way is left out and named. Logs are
 * only replayed with the rules and the content they were written with, so a saved world begins anew
 * from a snapshot whenever one of them changes.
 */
export function replay(content: Catalogue, from: World, log: readonly Entry[]): { world: World; dropped: number[] } {
  let world = from;
  const dropped: number[] = [];
  log.forEach(({ by, action }, n) => {
    const outcome = apply(content, world, by, action);
    if (outcome.ok) world = outcome.world;
    else dropped.push(n);
  });
  return { world, dropped };
}

/**
 * Takes one action back, as if it had never happened. Everything after it stays as far as it still
 * works; "dropped" names what does not, so that somebody can look at it before saying yes.
 */
export function without(content: Catalogue, from: World, log: readonly Entry[], n: number) {
  const { world, dropped } = replay(content, from, log.toSpliced(n, 1));
  return { world, dropped: dropped.map((m) => (m >= n ? m + 1 : m)) };
}
