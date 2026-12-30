import {
  type Catalogue,
  check as fits,
  type IslandContent,
  type RoomContent,
  type SlideContent,
} from '@wimpelbucht/rules';
import type { Drawing, Painted, Part, Solid, Tones } from './art.ts';
import { edgesOf, heightIn } from './hall.ts';
import { type Ground, type IslandArt, type LawArt, ROLES, type Spot, type Stand } from './island.ts';
import { join } from './join.ts';
import type { Pack } from './pack.ts';
import { courseOf, tryOut, wallsOf } from './ride.ts';
import type { RoomArt } from './room.ts';
import type { SlideArt } from './slide.ts';
import { isFree, type Obstacle, reach, shoreAt, WALL } from './way.ts';
import { LAMPS, MOST, ROOM_LAMPS, ROWS, weigh, weighSlide } from './weigh.ts';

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
  const finds = findsOf(base, pack);
  checkNames(pack, finds, say);
  checkGame(base, pack, say);
  checkArt(pack, finds, say);
  const people = [...Object.keys(base.cast), ...Object.keys(pack.content.cast)];
  for (const [id, island] of Object.entries(pack.content.islands)) {
    const art = pack.art.islands[id];
    if (art) checkIsland(island, art, { ...pack, people }, say(`island ${id}`));
    for (const room of island.rooms) {
      const inside = pack.art.rooms[room.id];
      if (inside && art) checkRoom(room, inside, art, { ...pack, people }, say(`room ${room.id}`));
    }
    for (const slide of island.slides) {
      const way = pack.art.slides[slide.id];
      if (way && art) checkSlide(slide, way, island, art, say(`slide ${slide.id}`));
    }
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

/** What lies around on the islands of a pack and nowhere in the game. Driftwood is the game's, wherever it drifts to. */
function findsOf(base: Catalogue, { content }: Pack): string[] {
  const lying = (islands: Readonly<Record<string, IslandContent>>) =>
    new Set(Object.values(islands).flatMap(({ sources }) => sources.map(({ id }) => id)));
  const known = lying(base.islands);
  return [...lying(content.islands)].filter((id) => !known.has(id));
}

/* ------------------------------------------------------------------ names */

/** Whatever a pack brings along has its name in front, and only that. One that ships with the game is a part of it. */
function checkNames({ about, ships, content }: Pack, finds: readonly string[], say: Say): void {
  const { kitchen, outdoors, sea, ...tables } = content;
  const lists = { ingredient: kitchen.ingredients, dish: kitchen.dishes, piece: outdoors.pieces, find: sea.finds };
  const own = (what: string, id: string) => {
    const name = id.split('.').at(-1);
    const right = ships ? name : `${about.id}.${name}`;
    if (id !== right) say(what)(`"${id}" has to be called "${right}"`);
  };
  for (const [what, table] of Object.entries(tables)) for (const id of Object.keys(table)) own(what, id);
  for (const [what, list] of Object.entries(lists)) for (const { id } of list) own(what, id);
  for (const { id, leaves } of Object.values(content.quests)) own(`quest ${id}, leaves`, leaves);
  for (const id of finds) own('source', id);
  for (const { rooms, slides } of Object.values(content.islands)) {
    for (const { id } of rooms) own('room', id);
    for (const { id } of slides) own('slide', id);
  }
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
    for (const name of typeof tone === 'string' ? [tone] : 'checks' in tone ? tone.checks : tone.tones) out.add(name);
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
  const perches = Object.values(drawing.wears ?? {}).flatMap(({ joint }) => joint ?? []);
  for (const joint of [...(drawing.moves ?? []).map((move) => move.joint), ...perches])
    if (!joints.has(joint)) out.push(`there is no joint "${joint}"`);
  const heavy = weigh(drawing);
  if (heavy > most) out.push(`has ${heavy} triangles, and ${most} are enough`);
  return out;
}

/** Everything that has been brought to an island, for every order on every list, and what lies there until it has its place. */
const broughtTo = ({ brought }: IslandArt): Stand[] =>
  Object.values(brought).flatMap((list) =>
    Object.values(list).flatMap((one) => (one.on ? [one, one.on.until] : [one])),
  );

/** Everybody who comes to stay on an island and is one of its things, there where they are from then on. */
const comers = ({ people }: IslandArt, cast: Pack['art']['cast']): Stand[] =>
  Object.entries(people).flatMap(([who, { stand }]) => {
    const one = cast[who];
    return stand && one && 'thing' in one ? [{ thing: one.thing, ...stand }] : [];
  });

/** Everything that stands around on an island because of one of its laws, and what people wear for it. */
const forLaws = ({ laws }: IslandArt): Stand[] => Object.values(laws).flatMap(({ stands }) => stands);
const worn = ({ laws }: IslandArt): string[] => Object.values(laws).flatMap(({ wears }) => wears?.thing ?? []);

function checkArt({ ships, content, art }: Pack, finds: readonly string[], say: Say): void {
  const { islands, quests, goods, crops, crafts, cast, outdoors } = content;
  /** Every one of these needs a picture, and there is no picture of anything else. */
  const both = (what: keyof typeof art, wanted: readonly string[]) => {
    for (const id of wanted) if (!art[what][id]) say(`art/${what}`)(`there is no picture of "${id}"`);
    for (const id of Object.keys(art[what]))
      if (!wanted.includes(id)) say(`art/${what}`)(`nobody knows what "${id}" is a picture of`);
  };
  both('goods', Object.keys(goods));
  both('crops', Object.keys(crops));
  both('crafts', Object.keys(crafts));
  both(
    'pieces',
    outdoors.pieces.map(({ id }) => id),
  );
  both('sources', finds);
  both('islands', Object.keys(islands));
  both(
    'rooms',
    Object.values(islands).flatMap(({ rooms }) => rooms.map(({ id }) => id)),
  );
  both(
    'slides',
    Object.values(islands).flatMap(({ slides }) => slides.map(({ id }) => id)),
  );
  both('quests', Object.keys(quests));
  both('cast', Object.keys(cast));
  const stands = [
    ...Object.values(art.islands).flatMap((island) => [
      ...island.stands,
      ...broughtTo(island),
      ...comers(island, art.cast),
      ...forLaws(island),
    ]),
    ...Object.values(art.rooms).flatMap((room) => room.stands),
    ...Object.values(art.quests).flatMap((quest) => ('leaves' in quest ? [quest.leaves] : [])),
  ];
  for (const [id, one] of Object.entries(art.cast)) {
    if ('figure' in one) {
      if (!ships) say(`art/cast ${id}`)('only a pack that ships with the game can count on a figure of the game');
      continue;
    }
    const { lives, stays } = cast[id] ?? {};
    const there = art.islands[lives ?? stays?.island ?? '']?.stands.filter(({ thing }) => thing === one.thing);
    if (lives && there && there.length !== 1)
      say(`art/cast ${id}`)(`"${one.thing}" has to stand on the island where they live, once`);
    if (stays && there?.length) say(`art/cast ${id}`)(`"${one.thing}" stands there before they have come to stay`);
  }
  for (const [id, one] of Object.entries(art.quests))
    if ('stage' in one && !ships)
      say(`art/quests ${id}`)('only a pack that ships with the game can count on its stage');
  const seats = Object.values(art.slides).map(({ seat }) => seat.thing);
  const hats = Object.values(art.islands).flatMap(worn);
  for (const name of new Set(hats))
    if ([...partsOf(art.things[name]?.parts ?? [])].some(({ shape }) => ['joint', 'lid', 'words'].includes(shape)))
      say(`thing ${name}`)('is something to wear, and has letters on it or parts that move');
  both('things', [...new Set([...stands.map(({ thing }) => thing), ...seats, ...hats])]);

  const used = new Set<string>();
  const look = (where: string, drawing: Drawing, most: number) => {
    for (const name of tonesOf(drawing)) used.add(name);
    for (const problem of checkDrawing(drawing, art.tones, most)) say(where)(problem);
  };
  /** Tones that nothing is painted with and that somebody asks for all the same. */
  const asks = (where: string, ...names: string[]) => {
    for (const name of names) {
      if (!art.tones[name]) say(where)(`there is no tone "${name}"`);
      used.add(name);
    }
  };
  for (const [id, one] of Object.entries(art.goods)) {
    look(`good ${id}`, one, MOST.good);
    if (one.stain) asks(`good ${id}`, one.stain);
    else if (content.kitchen.ingredients.some((ingredient) => ingredient.id === id))
      say(`good ${id}`)('goes into a pot, and nobody knows what colour the pot gets');
    if (one.use === 'step' && !one.stain) say(`good ${id}`)('leaves prints behind, and nobody knows in which tone');
  }
  for (const [id, one] of Object.entries(art.pieces)) look(`piece ${id}`, one, MOST.thing);
  for (const [id, one] of Object.entries(art.crafts)) look(`craft ${id}`, one, MOST.thing);
  for (const [name, one] of Object.entries(art.things)) look(`thing ${name}`, one, MOST.thing);
  for (const [id, { looks }] of Object.entries(art.sources))
    for (const [n, one] of looks.entries()) look(`source ${id}, look ${n + 1}`, one, MOST.good);
  for (const [id, { seed, leaf, stages }] of Object.entries(art.crops)) {
    asks(`crop ${id}`, seed, leaf);
    const { days } = crops[id] ?? {};
    if (days !== undefined && stages.length !== days + 1)
      say(`crop ${id}`)(
        `has ${stages.length} pictures and needs ${days + 1}: one for the day it is sown and one a day`,
      );
    for (const [day, { row, looks }] of stages.entries())
      for (const [n, one] of looks.entries())
        look(`crop ${id}, day ${day}, look ${n + 1}`, one, Math.floor(MOST.field / (row * ROWS)));
  }
  for (const [id, { ground }] of Object.entries(art.islands)) asks(`island ${id}`, ...Object.values(ground.tones));
  for (const [id, { ground }] of Object.entries(art.rooms)) asks(`room ${id}`, ...Object.values(ground.tones).flat());
  for (const [id, { made }] of Object.entries(art.slides)) asks(`slide ${id}`, ...Object.values(made).flat());
  for (const name of Object.keys(art.tones)) if (!used.has(name)) say('art/tones')(`nothing is painted with "${name}"`);
}

/* ------------------------------------------------------------------ an island one can walk on */

/** What belongs to an island besides itself: the quests that happen there, what stands around, and all who can write. */
interface Around {
  content: Pick<Pack['content'], 'quests' | 'cast' | 'homes'>;
  art: Pick<Pack['art'], 'things' | 'quests' | 'slides' | 'rooms' | 'cast'>;
  people: readonly string[];
}
/** So many people may be on an island at once, and each of them wears what the law wants. */
const CROWD = 8;
/** What the content promises stands somewhere, and one gets there on foot. The islands of the game keep to it as well. */
export function checkIsland(island: IslandContent, art: IslandArt, around: Around, tell: Tell): void {
  const { content, art: all, people } = around;
  const { ground, places, plots, spots, haunts, brought, stands, sea, paper } = art;
  const quests = Object.values(content.quests).filter((quest) => quest.island === island.id);
  const needs = {
    // Whoever is at home there reads the laws out where one rings.
    bell: island.talks || quests.length || island.laws.length,
    mail: quests.length,
    list: island.lists.length,
    swap: island.trades.length,
    mast: island.earned,
    law: island.laws.length,
  };
  for (const [role, needed] of Object.entries(needs) as [keyof typeof needs, unknown][])
    if (needed && !places[role]) tell(`has no place for "${role}"`);
  if (quests.length && !island.host) tell('has a quest, and nobody lives there who could ask for it');
  if (places.law && !island.laws.length) tell('has a place for "law", and there are none');
  const inside = island.rooms.flatMap(({ id }) => all.rooms[id]?.places.votes ?? []).length;
  const boxes = inside + (places.votes ? 1 : 0);
  if (boxes !== (island.laws.length ? 1 : 0))
    tell(`has ${boxes} places where one votes on its laws, and needs ${island.laws.length ? 1 : 0}`);

  const count = island.plots + island.earned;
  if (plots.length !== count) tell(`shows ${plots.length} plots and has ${count}`);
  const enough = (what: string, wanted: Readonly<Record<string, number>>, there: Readonly<Record<string, Spot[]>>) => {
    for (const [id, n] of Object.entries(wanted))
      if ((there[id]?.length ?? 0) < n) tell(`has ${there[id]?.length ?? 0} places for ${what} "${id}" and needs ${n}`);
    for (const id of Object.keys(there)) if (!wanted[id]) tell(`has places for ${what} "${id}", which is not there`);
  };
  enough('source', Object.fromEntries(island.sources.map(({ id, spots: n }) => [id, n])), spots);
  enough('haunt', island.haunts, haunts);
  // Whoever has brought something along wants to see what came of it.
  for (const { id, orders } of island.lists)
    for (const order of orders)
      if (!brought[id]?.[order.id]) tell(`list "${id}": nobody sees what came of "${order.id}"`);
  for (const [id, stands] of Object.entries(brought)) {
    const orders = island.lists.find((list) => list.id === id)?.orders ?? [];
    for (const [order, { on }] of Object.entries(stands)) {
      if (!orders.some((one) => one.id === order))
        tell(`list "${id}": shows what came of "${order}", and nobody ordered that`);
      if (on && (on.order === order || !stands[on.order]))
        tell(`list "${id}": "${order}" stands on "${on.order}", which is not on this list`);
      if (on && stands[on.order]?.on)
        tell(`list "${id}": "${order}" stands on something that stands on something else`);
    }
  }

  // Whoever has no door that one could knock at is somewhere out of doors, or in a room that one can enter.
  const indoors = new Set(island.rooms.flatMap(({ id }) => Object.keys(all.rooms[id]?.people ?? {})));
  const residents = Object.values(content.cast).filter(
    ({ id, lives, stays }) => (lives ?? stays?.island) === island.id && !content.homes[id]?.house,
  );
  for (const { id, stays } of residents) {
    const one = art.people[id];
    if (!one && !indoors.has(id)) tell(`nobody can talk to "${id}"`);
    if (one && indoors.has(id)) tell(`"${id}" is out of doors and in one of its rooms at the same time`);
    if (one && all.cast[id] && !all.cast[id].sign) tell(`"${id}" is on its map, and there is no picture of them there`);
    if (Boolean(one?.stand) !== Boolean(stays))
      tell(stays ? `"${id}" comes to stay, and nobody knows where` : `"${id}" is there already and comes to stay`);
  }
  for (const id of Object.keys(art.people))
    if (!residents.some((one) => one.id === id)) tell(`one can talk to "${id}", who does not live there`);

  for (const [id, { curio }] of Object.entries(art.laws)) {
    const law = island.laws.find((one) => one.id === id);
    if (!law) tell(`shows what comes of the law "${id}", which is none`);
    else if (Boolean(law.texts.de.curio) !== Boolean(curio))
      tell(`law "${id}": has something to say and no place for it, or the other way round`);
  }
  for (const { id, texts } of island.laws)
    if (texts.de.curio && !art.laws[id]) tell(`law "${id}": has something to say and no place for it`);

  // As full as it will ever be: everything has been brought, everybody is there, and every quest has left something behind.
  const left = quests.flatMap(({ id }) => {
    const quest = all.quests[id];
    return quest && 'leaves' in quest ? [quest.leaves] : [];
  });
  const standing: Stand[] = [...stands, ...broughtTo(art), ...comers(art, all.cast), ...left];
  const slides = island.slides.flatMap(({ id }) => {
    const slide = all.slides[id];
    return slide ? [{ id, slide, course: courseOf(slide.path) }] : [];
  });
  const weight = (thing: string) => (all.things[thing] ? weigh(all.things[thing]) : 0);
  const shines = (thing: string) => all.things[thing]?.lamps?.length ?? 0;
  const sum = (list: readonly Stand[], of: (thing: string) => number) =>
    list.reduce((total, { thing }) => total + of(thing), 0);
  /** On top of everything else there is one law at a time. The one that makes the most of it counts. */
  const most = (of: (law: LawArt) => number) => Math.max(0, ...Object.values(art.laws).map(of));
  const heavy =
    sum(standing, weight) +
    slides.reduce((total, { slide, course }) => total + weighSlide(slide, course.long), 0) +
    most((law) => sum(law.stands, weight) + (law.wears ? CROWD * weight(law.wears.thing) : 0));
  if (heavy > MOST.island) tell(`has ${heavy} triangles, and ${MOST.island} are enough`);
  const lamps = sum(standing, shines) + most((law) => sum(law.stands, shines));
  if (lamps > LAMPS) tell(`has ${lamps} lamps, and only ${LAMPS} can be lit`);
  // Whatever law holds, one gets everywhere. If that is so with all of them at once, it is so with each of them.
  const obstacles = [...standing, ...forLaws(art)].flatMap((stand): Obstacle[] => {
    const solid: Solid | undefined = all.things[stand.thing]?.solid;
    return solid ? [{ stand, solid }] : [];
  });
  const round = slides.flatMap(({ slide, course }) => wallsOf(slide, course, (x, z) => levelAt(ground, [x, z])));
  obstacles.push({ stand: { at: [0, 0] }, solid: { round: round.map(([x, z, r]) => ({ x, z, r })), boxes: [] } });

  const goals: [string, Spot][] = [
    ['quay', places.quay.at],
    ['mate', places.mate.at],
    ...([...ROLES, 'votes'] as const).flatMap((role): [string, Spot][] =>
      places[role] ? [[role, places[role].at]] : [],
    ),
    ...Object.entries(art.people).map(([who, { at }]): [string, Spot] => [who, at]),
    ...Object.entries(art.laws).flatMap(([id, { curio }]): [string, Spot][] =>
      curio ? [[`law ${id}`, curio.at]] : [],
    ),
    ...plots.map(([x, z], n): [string, Spot] => [`plot ${n + 1}`, [x, z]]),
    ...Object.entries(spots).flatMap(([id, list]) => list.map((at, n): [string, Spot] => [`${id} ${n + 1}`, at])),
    ...slides.flatMap(({ id, slide: { start, off, board } }): [string, Spot][] => [
      ...(start.room ? [] : [[`${id}, start`, start.at] as [string, Spot]]),
      [`${id}, off`, off.at],
      [`${id}, board`, board.at],
    ]),
  ];
  for (const { thing, front } of [...stands, ...Object.values(brought).flatMap((list) => Object.values(list))])
    if (front && shoreAt(ground, front.at) < 0) tell(`"${thing}" shows its front to somebody in the water`);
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
  for (const { by } of [...paper.notes, ...paper.land.notes])
    if (!people.includes(by)) tell(`nobody knows "${by}", who writes on its map`);
  const drawn = paper.land.stands.flatMap(({ of }) => of ?? []);
  for (const [n, role] of drawn.entries()) {
    if (!places[role]) tell(`its map shows "${role}", and there is no such place`);
    if (drawn.indexOf(role) < n) tell(`its map shows "${role}" twice`);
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

/* ------------------------------------------------------------------ a room one can enter */

/** What the content promises is there, one gets in, and from the door to everything in it. */
export function checkRoom(room: RoomContent, art: RoomArt, island: IslandArt, around: Around, tell: Tell): void {
  const { ground, stands, places, people, curios, entry } = art;
  const { door, windows, museum, votes } = places;
  const drawings = around.art.things;
  const same = (what: string, wanted: readonly string[], there: readonly string[]) => {
    for (const id of wanted) if (!there.includes(id)) tell(`has no place for ${what} "${id}"`);
    for (const id of there)
      if (!wanted.includes(id)) tell(`has a place for ${what} "${id}", and nobody talks about it`);
  };
  if (Boolean(room.sights.length) !== Boolean(windows)) tell('has a view and no windows, or the other way round');
  same(
    'sight',
    room.sights.map(({ id }) => id),
    Object.keys(windows?.sights ?? {}),
  );
  if (Boolean(room.museum) !== Boolean(museum)) tell('has a museum and no place for it, or the other way round');
  same('curio', room.curios, Object.keys(curios));
  if (!island.places[entry.by]) tell(`one gets in at "${entry.by}", and there is no such place on the island`);

  /** Whoever moves in there has to be told apart from everything else that stands around. */
  const alone = (thing: string, whom: string) => {
    if (stands.filter((stand) => stand.thing === thing).length !== 1)
      tell(`${whom}: "${thing}" has to stand there once`);
    return drawings[thing];
  };
  for (const [who, { thing }] of Object.entries(people)) {
    if (!around.people.includes(who)) tell(`nobody knows "${who}", who is in there`);
    alone(thing, who);
  }
  const own = windows?.lids;
  const lids = own === undefined ? null : drawings[people[own]?.thing ?? ''];
  if (own !== undefined && ![...partsOf(lids?.parts ?? [])].some(({ shape }) => shape === 'lid'))
    tell(`"${own}" is in there and has no eyes that could shut`);
  for (const [id, { swings }] of Object.entries(curios))
    if (swings !== undefined && !alone(swings, id)?.moves?.some(({ does }) => does === 'swing'))
      tell(`"${id}": nothing swings on "${swings}"`);

  const heavy = stands.reduce((sum, { thing }) => sum + (drawings[thing] ? weigh(drawings[thing]) : 0), 0);
  if (heavy > MOST.room) tell(`has ${heavy} triangles, and ${MOST.room} are enough`);
  const lamps = stands.reduce((sum, { thing }) => sum + (drawings[thing]?.lamps?.length ?? 0), 0);
  if (lamps > ROOM_LAMPS) tell(`has ${lamps} lamps, and only ${ROOM_LAMPS} can be lit`);

  const obstacles: Obstacle[] = stands.flatMap((stand): Obstacle[] => {
    const solid: Solid | undefined = drawings[stand.thing]?.solid;
    return solid ? [{ stand, solid }] : [];
  });
  const round = edgesOf(ground).map(([x, z, r]) => ({ x, z, r }));
  obstacles.push({ stand: { at: [0, 0] }, solid: { round, boxes: [] } });
  const goals: [string, Spot][] = [
    ['door', door.at],
    ...(windows ? [['windows', windows.at] as [string, Spot]] : []),
    ...(museum ? [['museum', museum.at] as [string, Spot]] : []),
    ...(votes ? [['votes', votes.at] as [string, Spot]] : []),
    ...[...Object.entries(people), ...Object.entries(curios)].map(([id, { at }]): [string, Spot] => [id, at]),
    ...Object.entries(around.art.slides).flatMap(([id, { start }]): [string, Spot][] =>
      start.room === room.id ? [[`${id}, start`, start.at]] : [],
    ),
  ];
  const walls = { rim: ground.floor };
  const gets = reach(walls, obstacles, door.at, WALL, (spot) => heightIn(ground, spot));
  for (const [name, at] of goals) {
    if (shoreAt(walls, at) < 0) tell(`"${name}" is behind a wall`);
    else if (!gets(at)) tell(`nobody gets to "${name}" on foot`);
  }
}

/* ------------------------------------------------------------------ a slide that leads down */

/** Somebody may be faster than whoever tries it out: by so much, and nobody by more than that. As shares of their time. */
const [BETTER, UTTER] = [0.9, 0.5];
/** So long, in seconds, somebody may have to push. */
const PUSHES = 2;
/** So many metres of water a boat needs above it to keep its mast. */
const MASTS = 6;
/** So many metres above the floor whoever sits on it needs for their head. */
const HEADS = 1.7;
/** Nobody steps up farther than this to where a slide ends. */
const STEPS = 0.4;

/** How high the ground lies here, and out at sea one stands below the water. */
const levelAt = (ground: Ground, spot: Spot): number => (shoreAt(ground, spot) < 0 ? -1 : ground.high);

/** One gets down there, past all of its bells, and sooner than whoever stands on its board. And no boat runs into it. */
export function checkSlide(slide: SlideContent, art: SlideArt, about: IslandContent, island: IslandArt, tell: Tell) {
  const { ground, plots, sea } = island;
  const { start, wide, thick, line, open } = art;
  const course = courseOf(art.path);
  const { long } = course;
  const metres = Math.round(long);
  if (art.bells.length !== slide.bells) tell(`shows ${art.bells.length} bells and has ${slide.bells}`);
  if (start.room !== undefined && !about.rooms.some(({ id }) => id === start.room))
    tell(`begins in "${start.room}", and there is no such room on the island`);
  const last = Math.max(0, ...art.posts, ...art.bells.map(({ at }) => at), ...art.gloss.map(({ to }) => to));
  if (last > long) tell(`has something ${last} metres down the way, and is over after ${metres}`);
  for (const { from, to } of art.gloss) if (to <= from) tell(`is blank from ${from} back to ${to}`);
  if (long < line * 2) {
    tell(`is only ${metres} metres long, and the line lies ${line} before its end`);
    return;
  }

  /** Every place on it, half a metre from one to the next. */
  const all = Array.from({ length: Math.floor(long / 0.5) + 1 }, (_, n) => ({ far: n / 2, ...course.at(n / 2) }));
  const where = (test: (one: (typeof all)[number]) => boolean) => all.find(test)?.far;
  // Closer than that its inner rim would run into itself.
  const sharp = where(({ bend }) => Math.abs(bend) > 1 / (wide / 2 + 1));
  if (sharp !== undefined) tell(`bends too sharply ${sharp} metres down the way`);
  const steep = where(({ rise }) => rise < -0.8 || rise > 0.5);
  if (steep !== undefined) tell(`is too steep ${steep} metres down the way`);
  const low = where(({ x, y, z, far }) =>
    all.some(
      (over) =>
        Math.abs(over.far - far) > wide * 2 &&
        over.y >= y &&
        over.y - thick - y < HEADS &&
        Math.hypot(over.x - x, over.z - z) < wide,
    ),
  );
  if (low !== undefined) tell(`leaves no room for a head ${low} metres down the way, below another part of it`);
  for (const [n, [px, pz, r]] of plots.entries())
    if (all.some(({ x, z }) => Math.hypot(x - px, z - pz) < r + wide / 2)) tell(`leads across plot ${n + 1}`);
  const wet = where(
    ({ x, y, z }) =>
      shoreAt(ground, [x, z]) < 0 &&
      y - thick < MASTS &&
      !sea.solid.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) + wide / 2 <= r),
  );
  if (wet !== undefined) tell(`is in the way of every boat ${wet} metres down the way, and "solid" says nothing of it`);
  const high = all.find(({ x, y, z, far }) => {
    const above = y - levelAt(ground, [x, z]);
    return far >= long - open && (above > STEPS || above < 0);
  });
  if (high) tell(`has no rims ${high.far} metres down the way, and the ground is not on a level with it there`);

  const { idle, bells, fast } = tryOut(art, course);
  const slow = [idle, bells, fast].find(({ crept }) => crept > PUSHES);
  if (slow) tell(`is too flat ${Math.round(slow.where)} metres down the way: one has to push`);
  const silent = art.bells.flatMap(({ at }, n) => (bells.rung.includes(n) ? [] : [at]));
  if (silent.length) tell(`nobody rings all of its bells on one ride: the one at ${silent.join(' and at ')} is left`);
  const best = fast.time;
  const took = `whoever tried it out took ${best.toFixed(1)}`;
  if (slide.least > best * BETTER) tell(`nobody may need less than ${slide.least} seconds, and ${took}`);
  if (slide.least < best * UTTER) tell(`believes whoever needs ${slide.least} seconds, and ${took}`);
  for (const { by, seconds } of slide.times)
    if (seconds <= best) tell(`nobody beats "${by}", who took ${seconds} seconds: ${took}`);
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
    gone(`island ${id}, rooms`, ids(old.rooms), ids(now.rooms));
    gone(`island ${id}, slides`, ids(old.slides), ids(now.slides));
  }
  // The times on a board stay there for good, so what they were ridden on has to stay as it is.
  const ridden = (slide: SlideArt | undefined) => {
    if (!slide) return '';
    const { path, wide, rim, line, gloss, bells } = slide;
    return JSON.stringify([path, wide, rim, line, gloss, bells.map(({ at, side }) => [at, side])]);
  };
  for (const [id, old] of Object.entries(before.art.slides))
    if (after.art.slides[id] && ridden(old) !== ridden(after.art.slides[id]))
      out.push(`slide ${id} leads another way, and the times on its board are from the old one`);
  return out;
}
