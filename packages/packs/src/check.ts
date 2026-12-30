import { type Catalogue, check as fits, type IslandContent } from '@wimpelbucht/rules';
import type { Drawing, Painted, Part, Solid, Tones } from './art.ts';
import type { IslandArt, Spot, Stand } from './island.ts';
import { join } from './join.ts';
import { ownerOf } from './names.ts';
import type { Pack } from './pack.ts';
import { isFree, type Obstacle, reach, shoreAt } from './way.ts';
import { MOST, weigh } from './weigh.ts';

/*
 * Everything that is wrong with a pack although each of its files has the right shape, one sentence each. A
 * pack with a problem is not delivered. So nobody ever stands in front of a mailbox they cannot get to, and
 * whoever writes a pack, a person or a machine, learns what is missing before anybody else does.
 */

type Tell = (problem: string) => void;
type Say = (where: string) => Tell;

export function check(base: Catalogue, pack: Pack): string[] {
  const out: string[] = [];
  const say: Say = (where) => (problem) => void out.push(`${where}: ${problem}`);
  checkNames(pack, say);
  checkGame(base, pack, say);
  checkArt(pack, say);
  for (const [id, island] of Object.entries(pack.content.islands)) {
    const art = pack.art.islands[id];
    if (art) checkIsland(island, art, pack, say(`island ${id}`));
  }
  return out;
}

/** Several packs that will be offered together: each of them alone with the game, and then all at once. */
export function checkAll(base: Catalogue, packs: readonly Pack[]): string[] {
  const out = packs.flatMap((pack) => check(base, pack).map((problem) => `${pack.about.id}, ${problem}`));
  if (out.length) return out;
  try {
    return fits(join(base, packs));
  } catch (error) {
    return [(error as Error).message];
  }
}

/* ------------------------------------------------------------------ names */

/** Whatever a pack brings along has its name in front, and only that. */
function checkNames({ about, content }: Pack, say: Say): void {
  const { kitchen, outdoors, sea, ...tables } = content;
  const lists = { ingredient: kitchen.ingredients, dish: kitchen.dishes, piece: outdoors.pieces, find: sea.finds };
  const own = (what: string, id: string) => {
    if (ownerOf(id) !== about.id) say(what)(`"${id}" has to be called "${about.id}.${id.split('.').at(-1)}"`);
  };
  for (const [what, table] of Object.entries(tables)) for (const id of Object.keys(table)) own(what, id);
  for (const [what, list] of Object.entries(lists)) for (const { id } of list) own(what, id);
  for (const { id, leaves } of Object.values(content.quests)) own(`quest ${id}, leaves`, leaves);
  // What lies around may be driftwood, and that is the game's. A pack is asked for its own things only.
  for (const { id, sources } of Object.values(content.islands))
    for (const source of sources) if (ownerOf(source.id)) own(`island ${id}, source`, source.id);
}

/* ------------------------------------------------------------------ what it does to the game */

function checkGame(base: Catalogue, pack: Pack, say: Say): void {
  const { ingredients, dishes } = pack.content.kitchen;
  const mine = new Set(ingredients.map(({ id }) => id));
  for (const { id, of } of dishes)
    if (!of.some((one) => mine.has(one)))
      say(`dish ${id}`)(
        'asks for nothing of its own, so it would take the place of a dish that somebody cooks already',
      );
  for (const { id, draws, rows, crates } of Object.values(pack.content.shop)) {
    if (rows || crates) say(`ware ${id}`)('gives more than looks');
    if (draws === undefined) say(`ware ${id}`)('sells nothing that a pack could show');
  }
  const before = new Set(fits(base));
  try {
    for (const problem of fits(join(base, [pack]))) if (!before.has(problem)) say('with the game')(problem);
  } catch (error) {
    say('with the game')((error as Error).message);
  }
}

/* ------------------------------------------------------------------ what it looks like */

/** All tones of a part, with all that is in it. */
function* partsOf(parts: readonly Part[]): Generator<Part> {
  for (const part of parts) {
    yield part;
    if ('parts' in part) yield* partsOf(part.parts);
  }
}
/** The names of all tones that a drawing is painted with. */
function tonesOf({ parts }: Pick<Drawing, 'parts'>): Set<string> {
  const out = new Set<string>();
  const add = (tone: Painted) => {
    for (const name of typeof tone === 'string' ? [tone] : tone.tones) out.add(name);
  };
  for (const part of partsOf(parts)) {
    if ('tone' in part) add(part.tone);
    if (part.shape === 'words' && part.back) add(part.back);
  }
  return out;
}

/** What is wrong with one drawing by itself. Whoever draws it can ask this long before there is a whole pack. */
export function checkDrawing(drawing: Drawing, tones: Tones, most: number): string[] {
  const out: string[] = [];
  for (const name of tonesOf(drawing)) if (!tones[name]) out.push(`there is no tone "${name}"`);
  const joints = new Set<string>();
  for (const part of partsOf(drawing.parts)) {
    if (part.shape === 'model') out.push(`model "${part.file}": files with models cannot be read yet`);
    if (part.shape !== 'joint') continue;
    if (joints.has(part.id)) out.push(`joint "${part.id}" is there twice`);
    joints.add(part.id);
  }
  for (const { joint } of drawing.moves ?? []) if (!joints.has(joint)) out.push(`there is no joint "${joint}"`);
  const heavy = weigh(drawing);
  if (heavy > most) out.push(`has ${heavy} triangles, and ${most} are enough`);
  return out;
}

function checkArt({ content, art }: Pack, say: Say): void {
  const { islands, quests, goods, crops, crafts, outdoors } = content;
  /** Every one of these needs a picture, and there is no picture of anything else. */
  const both = (what: keyof typeof art, wanted: readonly string[]) => {
    for (const id of wanted) if (!art[what][id]) say(`art/${what}`)(`there is no picture of "${id}"`);
    for (const id of Object.keys(art[what]))
      if (!wanted.includes(id)) say(`art/${what}`)(`nobody knows what "${id}" is a picture of`);
  };
  const sources = Object.values(islands).flatMap((island) => island.sources.map(({ id }) => id));
  both('goods', Object.keys(goods));
  both('crops', Object.keys(crops));
  both('crafts', Object.keys(crafts));
  both(
    'pieces',
    outdoors.pieces.map(({ id }) => id),
  );
  both('sources', [...new Set(sources.filter(ownerOf))]);
  both('islands', Object.keys(islands));
  both('quests', Object.keys(quests));
  const stands = [
    ...Object.values(art.islands).flatMap((island) => [...island.stands, ...Object.values(island.brought)]),
    ...Object.values(art.quests).map(({ leaves }) => leaves),
  ];
  both('things', [...new Set(stands.map(({ thing }) => thing))]);

  const used = new Set<string>();
  const look = (where: string, drawing: Drawing, most: number) => {
    for (const name of tonesOf(drawing)) used.add(name);
    for (const problem of checkDrawing(drawing, art.tones, most)) say(where)(problem);
  };
  for (const [id, one] of Object.entries(art.goods)) look(`good ${id}`, one, MOST.good);
  for (const [id, one] of Object.entries(art.pieces)) look(`piece ${id}`, one, MOST.thing);
  for (const [id, one] of Object.entries(art.crafts)) look(`craft ${id}`, one, MOST.thing);
  for (const [name, one] of Object.entries(art.things)) look(`thing ${name}`, one, MOST.thing);
  for (const [id, { looks }] of Object.entries(art.sources))
    for (const [n, one] of looks.entries()) look(`source ${id}, look ${n + 1}`, one, MOST.good);
  for (const [id, { stages }] of Object.entries(art.crops)) {
    const { days } = crops[id] ?? {};
    if (days !== undefined && stages.length !== days + 1)
      say(`crop ${id}`)(
        `has ${stages.length} pictures and needs ${days + 1}: one for the day it is sown and one a day`,
      );
    for (const [day, { row, looks }] of stages.entries())
      for (const [n, one] of looks.entries())
        look(`crop ${id}, day ${day}, look ${n + 1}`, one, Math.floor(MOST.field / row ** 2));
  }
  for (const [id, { ground }] of Object.entries(art.islands))
    for (const name of Object.values(ground.tones)) {
      if (!art.tones[name]) say(`island ${id}`)(`there is no tone "${name}"`);
      used.add(name);
    }
  for (const name of Object.keys(art.tones)) if (!used.has(name)) say('art/tones')(`nothing is painted with "${name}"`);
}

/* ------------------------------------------------------------------ an island one can walk on */

/** What belongs to an island besides itself: the quests that happen there, and what stands around. */
interface Around {
  content: Pick<Pack['content'], 'quests'>;
  art: Pick<Pack['art'], 'things' | 'quests'>;
}
/** What the content promises stands somewhere, and one gets there on foot. The islands of the game keep to it as well. */
export function checkIsland(island: IslandContent, art: IslandArt, { content, art: all }: Around, tell: Tell): void {
  const { ground, places, plots, spots, haunts, brought, stands, sea } = art;
  const quests = Object.values(content.quests).filter((quest) => quest.island === island.id);
  const needs = {
    bell: island.talks,
    mail: quests.length,
    list: island.lists.length,
    swap: island.trades.length,
    mast: island.earned,
  };
  for (const [role, needed] of Object.entries(needs) as [keyof typeof needs, unknown][])
    if (needed && !places[role]) tell(`has no place for "${role}"`);

  const count = island.plots + island.earned;
  if (plots.length !== count) tell(`shows ${plots.length} plots and has ${count}`);
  const enough = (what: string, wanted: Readonly<Record<string, number>>, there: Readonly<Record<string, Spot[]>>) => {
    for (const [id, n] of Object.entries(wanted))
      if ((there[id]?.length ?? 0) < n) tell(`has ${there[id]?.length ?? 0} places for ${what} "${id}" and needs ${n}`);
    for (const id of Object.keys(there)) if (!wanted[id]) tell(`has places for ${what} "${id}", which is not there`);
  };
  enough('source', Object.fromEntries(island.sources.map(({ id, spots: n }) => [id, n])), spots);
  enough('haunt', island.haunts, haunts);
  const orders = new Set(island.lists.flatMap((list) => list.orders.map(({ id }) => id)));
  for (const id of Object.keys(brought))
    if (!orders.has(id)) tell(`shows what "${id}" brought, and nobody ordered that`);

  // As full as it will ever be: everything has been brought, and every quest has left something behind.
  const left = quests.flatMap(({ id }) => all.quests[id]?.leaves ?? []);
  const standing: Stand[] = [...stands, ...Object.values(brought), ...left];
  const heavy = standing.reduce((sum, { thing }) => sum + (all.things[thing] ? weigh(all.things[thing]) : 0), 0);
  if (heavy > MOST.island) tell(`has ${heavy} triangles, and ${MOST.island} are enough`);
  const obstacles = standing.flatMap((stand): Obstacle[] => {
    const solid: Solid | undefined = all.things[stand.thing]?.solid;
    return solid ? [{ stand, solid }] : [];
  });

  const goals: [string, Spot][] = [
    ['quay', places.quay.at],
    ['mate', places.mate.at],
    ...(['bell', 'mail', 'list', 'swap', 'mast'] as const).flatMap((role): [string, Spot][] =>
      places[role] ? [[role, places[role].at]] : [],
    ),
    ...plots.map(([x, z], n): [string, Spot] => [`plot ${n + 1}`, [x, z]]),
    ...Object.entries(spots).flatMap(([id, list]) => list.map((at, n): [string, Spot] => [`${id} ${n + 1}`, at])),
  ];
  const gets = reach(ground, obstacles, places.quay.at);
  for (const [name, at] of goals) {
    if (shoreAt(ground, at) < 0) tell(`"${name}" lies in the water`);
    else if (!gets(at)) tell(`nobody gets to "${name}" on foot`);
  }
  for (const [n, [x, z, r]] of plots.entries()) {
    if (shoreAt(ground, [x, z]) < r) tell(`plot ${n + 1} hangs over the rim`);
    // Its pegs stand a metre and a half inside.
    if (!isFree(obstacles, [x, z], r - 1.5)) tell(`something stands on plot ${n + 1}`);
  }
  const { map } = island;
  if (map) {
    const wet = map.rows.flatMap((row, z) =>
      [...row].filter((metre, x) => metre !== '#' && shoreAt(ground, [map.x + x + 0.5, map.z + z + 0.5]) < 0),
    ).length;
    if (wet) tell(`its map has room for something on ${wet} metres that lie in the water`);
  }
  const [bx, bz] = sea.berth.at;
  if (shoreAt(ground, sea.berth.at) > 0) tell('the boat lies on dry land');
  for (const [name, [x, z]] of [['berth', [bx, bz]] as const, ['roads', sea.roads] as const])
    if (sea.solid.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r)) tell(`no boat gets to its ${name}`);
}

/* ------------------------------------------------------------------ a newer one */

/**
 * What a newer pack would take away from a world that has the older one. Nothing in a world may ever point at
 * something that is no longer there: a crate full of rope, a house with a lamp, a pennant on an island.
 */
export function lost(before: Pack, after: Pack): string[] {
  const out: string[] = [];
  if (before.about.id !== after.about.id) return [`"${after.about.id}" is another pack than "${before.about.id}"`];
  if (after.about.version <= before.about.version)
    out.push(`the version is ${after.about.version} and has to be higher than ${before.about.version}`);
  const { kitchen, outdoors, sea, ...tables } = before.content;
  const gone = (what: string, old: readonly string[], now: readonly string[]) => {
    for (const id of old) if (!now.includes(id)) out.push(`${what}: "${id}" is gone`);
  };
  for (const what of Object.keys(tables) as (keyof typeof tables)[])
    gone(what, Object.keys(before.content[what]), Object.keys(after.content[what]));
  const ids = (list: readonly { id: string }[]) => list.map(({ id }) => id);
  gone('ingredients', ids(kitchen.ingredients), ids(after.content.kitchen.ingredients));
  gone('dishes', ids(kitchen.dishes), ids(after.content.kitchen.dishes));
  gone('pieces', ids(outdoors.pieces), ids(after.content.outdoors.pieces));
  gone('finds', ids(sea.finds), ids(after.content.sea.finds));
  for (const [id, old] of Object.entries(before.content.islands)) {
    const now = after.content.islands[id];
    if (!now) continue;
    if (now.place.x !== old.place.x || now.place.z !== old.place.z) out.push(`island ${id} lies somewhere else`);
    if (now.plots + now.earned < old.plots + old.earned) out.push(`island ${id} has fewer plots`);
    gone(`island ${id}, sources`, ids(old.sources), ids(now.sources));
  }
  return out;
}
