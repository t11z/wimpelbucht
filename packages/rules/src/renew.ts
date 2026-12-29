import type { Catalogue } from './catalogue.ts';
import { tidied } from './outdoors.ts';
import { newPlayer, newWorld, type World } from './world.ts';

/**
 * A world that was saved a while ago gets everything that has come since: new islands, and new things to remember. If
 * the lie of the land has changed, whatever stands in the way now goes back into the store.
 */
export function renew(content: Catalogue, saved: World): World {
  const fresh = newWorld(content, saved.seed);
  const all = <T extends object>(
    table: Record<string, T>,
    blank: (id: string, n: number) => T | undefined,
  ): Record<string, T> =>
    Object.fromEntries(Object.entries(table).map(([id, entry], n) => [id, { ...blank(id, n), ...entry }]));
  const world = {
    ...fresh,
    ...saved,
    islands: { ...fresh.islands, ...all(saved.islands, (id) => fresh.islands[id]) },
    // Before there were lots to choose from, everybody lived where they had arrived.
    players: all(saved.players, (_, n) => newPlayer(content, n)),
  };
  const islands = Object.entries(world.islands).map(([id, island]) => [id, tidied(content, world, id, island)]);
  return { ...world, islands: Object.fromEntries(islands) };
}
