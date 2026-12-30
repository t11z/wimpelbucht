import type { Catalogue } from './catalogue.ts';
import { paidBack } from './jars.ts';
import { renewed } from './law.ts';
import { tidied } from './outdoors.ts';
import { type Field, newPlayer, newWorld, type Plot, ROWS, type World } from './world.ts';

/**
 * A world that was saved a while ago gets everything that has come since: new islands, new plots on the old ones, and new
 * things to remember. If the lie of the land has changed, whatever stands in the way now goes back into the store.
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
  const islands = Object.entries(world.islands).map(([id, island]) => {
    // An island may have grown.
    const more = fresh.islands[id]?.plots.slice(island.plots.length) ?? [];
    const about = content.islands[id];
    const { law: before, ...rest } = island;
    const law = about && renewed(about, saved, before);
    const plots = [...rest.plots.map(withRows), ...more];
    return [id, tidied(content, world, id, { ...rest, plots, ...(law ? { law } : {}) })];
  });
  return paidBack(content, { ...world, islands: Object.fromEntries(islands) });
}

/**
 * The world once these packs have come to it as well. content: that of the game with all the packs it has then, those
 * that were there before first.
 */
export const received = (content: Catalogue, world: World, packs: readonly string[]): World =>
  renew(content, { ...world, packs: [...world.packs, ...packs] });

/** Before hands were counted, one pair of them had looked after every field, and had watered all of it at once. */
function withRows(plot: Plot): Plot {
  if (plot.use?.kind !== 'field') return plot;
  const { tended = plot.use.grown, wet } = plot.use as Omit<Field, 'wet'> & { wet: number[] | boolean };
  const rows = Array.from({ length: wet === true ? ROWS : 0 }, (_, row) => row);
  return { ...plot, use: { ...plot.use, tended, wet: typeof wet === 'boolean' ? rows : wet } };
}
