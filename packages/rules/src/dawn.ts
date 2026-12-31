/* Where it is always night somebody can pull up a morning. It is there to be seen, and costs nobody anything. */

import { phaseOf } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { isWorkedOff } from './jetty.ts';
import { ashore, demand, type Turn } from './turn.ts';
import type { World } from './world.ts';

/**
 * Can somebody pull one up on this island? "later": all that it takes is there, and it has to be day everywhere else for it.
 * Null where something is still missing, and wherever there is a morning anyway.
 */
export function dawnAt(content: Catalogue, world: World, id: string): 'now' | 'later' | null {
  const { dawn, lists = [] } = content.islands[id] ?? {};
  const island = world.islands[id];
  const n = lists.findIndex((list) => list.id === dawn?.after);
  const list = lists[n];
  if (!island || !list) return null;
  if (island.list < n || (island.list === n && !isWorkedOff(island, list))) return null;
  return phaseOf(content, world) === 'day' ? 'now' : 'later';
}

/** Somebody has pulled it up. The first time leaves something that everybody there talks about from then on. */
export function dawn(turn: Turn): void {
  const { id, island, about } = ashore(turn);
  demand(about.dawn && dawnAt(turn.content, turn.world, id) === 'now', 'not-yet');
  const { leaves } = about.dawn;
  if (!island.traces.includes(leaves)) island.traces.push(leaves);
}
