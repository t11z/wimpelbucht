import type { Catalogue } from '@wimpelbucht/rules';
import type { Additions, Pack } from './pack.ts';

/*
 * Makes one catalogue of the game and the packs of a world. A pack only ever adds something. It knows the game
 * and itself, and no other pack, so any two of them get along. What comes first in a list counts first, so the
 * order matters: it is the one in which a world has got its packs, and a world remembers it.
 */

/** Metres of water between an island and the edge of the chart. */
const SHORE = 60;
/** The chart grows by whole squares, because small islands are strewn square by square. */
const SQUARE = 240;

type Edges = Catalogue['sea']['world'];
/** The chart with room for these places. Nothing on it moves, only the way around the back gets longer. */
export function grown(edges: Edges, places: readonly { x: number; z: number }[]): Edges {
  const out = (edge: number, needs: number) =>
    edge >= needs ? edge : edge + Math.ceil((needs - edge) / SQUARE) * SQUARE;
  return places.reduce(
    ({ left, right, top, bottom }, { x, z }) => ({
      left: -out(-left, SHORE - x),
      right: out(right, x + SHORE),
      top: -out(-top, SHORE - z),
      bottom: out(bottom, z + SHORE),
    }),
    edges,
  );
}

type Table = Readonly<Record<string, unknown>>;
type Tables = {
  [K in keyof Additions]: Additions[K] extends Record<string, { id: string }> ? K : never;
}[keyof Additions];
const TABLES = ['goods', 'crops', 'crafts', 'shop', 'houses', 'islands', 'quests', 'chats'] as const satisfies Tables[];

/** The game with these packs, in this order. A name that is there twice is refused, whoever brings it. */
export function join(base: Catalogue, packs: readonly Pack[]): Catalogue {
  const names = packs.map(({ about }) => about.id);
  const again = names.find((name, n) => names.indexOf(name) < n);
  if (again) throw new Error(`Pack "${again}" is there twice.`);
  const adds = packs.map(({ content }) => content);

  const merged = (what: string, tables: readonly Table[]): Table => {
    const out: Record<string, unknown> = {};
    for (const table of tables)
      for (const [id, entry] of Object.entries(table)) {
        if (out[id]) throw new Error(`${what}: "${id}" is there twice.`);
        out[id] = entry;
      }
    return out;
  };
  const listed = <T extends { id: string }>(what: string, lists: readonly (readonly T[])[]): T[] => {
    merged(
      what,
      lists.map((list) => Object.fromEntries(list.map((one) => [one.id, one]))),
    );
    return lists.flat();
  };
  const tables = Object.fromEntries(
    TABLES.map((name) => [name, merged(name, [base[name], ...adds.map((one) => one[name])])]),
  ) as unknown as Pick<Catalogue, (typeof TABLES)[number]>;
  const islands = adds.flatMap((one) => Object.values(one.islands));

  return {
    ...base,
    ...tables,
    kitchen: {
      ...base.kitchen,
      ingredients: listed('kitchen', [base.kitchen.ingredients, ...adds.map((one) => one.kitchen.ingredients)]),
      // The first dish that fits counts, and one of the game fits always. A dish of a pack asks for something only the
      // pack has, so it can stand in front of them all without taking anything out of a pot that has worked before.
      dishes: listed('kitchen', [...adds.map((one) => one.kitchen.dishes), base.kitchen.dishes]),
    },
    outdoors: {
      ...base.outdoors,
      pieces: listed('outdoors', [base.outdoors.pieces, ...adds.map((one) => one.outdoors.pieces)]),
    },
    sea: {
      ...base.sea,
      world: grown(
        base.sea.world,
        islands.map(({ place }) => place),
      ),
      finds: listed('sea', [base.sea.finds, ...adds.map((one) => one.sea.finds)]),
    },
    // A world has a pack only if it has its chart.
    start: { ...base.start, charted: [...base.start.charted, ...islands.map(({ id }) => id)] },
  };
}
