import {
  type Catalogue,
  check as fits,
  type IslandContent,
  type Quest,
  type RoomContent,
  type SlideContent,
  unpack,
} from '@wimpelbucht/rules';
import { checkAcross, checkCrossing, checkLeaps } from './across.ts';
import { aloftAlone, aloftIn, aloftInRow, aloftOn, loose } from './aloft.ts';
import { type Drawing, type Painted, partsOf, type Solid, type Tones } from './art.ts';
import { checkCases, inTheWay, thingsOf, weightOfCase } from './cases.ts';
import type { Body } from './cast.ts';
import { extentOf, fills, type Skin, skinsOf, turnsOver, type Vec } from './extent.ts';
import { checkGear } from './gear.ts';
import { checkGrip } from './grip.ts';
import { beforeSeat, drownedAt, type Footing, footingOf, holds, shoreAt } from './ground.ts';
import { edgesOf, heightIn } from './hall.ts';
import { besideHaunt } from './haunts.ts';
import { checkPeeps, checkScene, lookingIn } from './holes.ts';
import { bodyOfHouse, footprint, HALF, onIsland, wallsOfHouse } from './home.ts';
import { type IslandArt, type LawArt, ROLES, type Spot, type Stand, type Stay } from './island.ts';
import { join } from './join.ts';
import { checkMetres, FULL, freeOn } from './metres.ts';
import type { Pack } from './pack.ts';
import { checkPiece } from './planted.ts';
import { LATE, sideOf, tryOut, wallsOf, wayOf } from './ride.ts';
import { LIVELY, passedOver, type RoleName } from './roles.ts';
import type { RoomArt } from './room.ts';
import { checkSeats, checkSitting, unreached } from './seats.ts';
import type { SlideArt } from './slide.ts';
import { checkStature, drawingOf } from './stature.ts';
import { beforeTrace } from './traces.ts';
import { isFree, type Obstacle, reach, WALL } from './way.ts';
import { LAMPS, MOST, ROOM_LAMPS, ROWS, weigh, weighSlide } from './weigh.ts';
import { checkCreature, checkGuests, checkHaunt, checkHaunts, goalsIn, perchesOn } from './wild.ts';

/*
 * Everything that is wrong with a pack although each of its files has the right shape, one sentence each. A
 * pack with a problem is not delivered. So nobody ever stands in front of a mailbox they cannot get to, and
 * whoever writes a pack, a person or a machine, learns what is missing before anybody else does.
 */

type Tell = (problem: string) => void;
type Say = (where: string) => Tell;

/** A thing in the way, and what it is, for whoever has to find it. */
interface Named extends Obstacle {
  called: string;
}

/** others: the packs that are there already. A story may happen on an island that one of them has brought. */
export function check(base: Catalogue, pack: Pack, others: readonly Pack[] = []): string[] {
  const out: string[] = [];
  const say: Say = (where) => (problem) => void out.push(`${where}: ${problem}`);
  const finds = findsOf(base, pack);
  checkNames(pack, finds, say);
  checkGame(base, pack, say);
  checkCues(pack, say);
  checkOwn(pack, say);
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
  checkStories(base, pack, others, people, say);
  return out;
}

/** Several packs that will be offered together: each of them alone with the game, and then all at once. */
export function checkAll(base: Catalogue, packs: readonly Pack[], others: readonly Pack[] = []): string[] {
  const out = packs.flatMap((pack) => {
    const besides = [...others, ...packs.filter((one) => one.about.id !== pack.about.id)];
    return check(base, pack, besides).map((problem) => `${pack.about.id}, ${problem}`);
  });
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
function checkNames({ about, ships, content, art }: Pack, finds: readonly string[], say: Say): void {
  const { gallery, kitchen, outdoors, sea, ...tables } = content;
  const lists = {
    haunt: gallery.haunts,
    creature: gallery.creatures,
    ingredient: kitchen.ingredients,
    dish: kitchen.dishes,
    piece: outdoors.pieces,
    find: sea.finds,
  };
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
  for (const id of Object.keys(art.scenes)) own('scene', id);
}

/* ------------------------------------------------------------------ what a bubble sets in motion */

/** What the game knows by its cue, depending on where it is said. */
const CUES = {
  /** On an island and in its quests: the letter comes out of the box, it rings, somebody sheds a tear, there is a present. */
  island: ['letter', 'bell', 'drip', 'gift'],
  /** On its first morning: somebody who has been asleep opens one eye, and whoever sits there falls asleep. */
  dawn: ['peek', 'nod'],
  /** Whoever has a room for a mouth can shut their eyes over it. */
  room: ['dark', 'drip', 'gift'],
  /** Whoever comes to stay is not there before. */
  hello: ['arrive', 'wave'],
  /** Whoever leaves for some time yawns before that, and then they go. */
  parting: ['yawn', 'leave'],
} as const;

/**
 * The page passes over a cue that it does not know. Nobody would ever notice, and if the game learned it some day, something
 * would begin to happen in a pack that nobody has touched. A quest with a stage of its own has whatever that stage knows.
 */
function checkCues({ content, art }: Pack, say: Say): void {
  const heard = (
    where: string,
    talks: Record<string, Quest['talks'][string] | undefined>,
    known: readonly string[],
  ) => {
    for (const [key, talk] of Object.entries(talks))
      for (const [bubble, { cue }] of Object.entries(talk ?? {}))
        if (cue && !known.includes(cue)) say(where)(`nobody knows what "${cue}" is, the cue of "${key}.${bubble}"`);
  };
  for (const { id, talks, rooms } of Object.values(content.islands)) {
    const { dawn, ...others } = talks ?? {};
    heard(`island ${id}`, others, CUES.island);
    heard(`island ${id}`, { dawn }, CUES.dawn);
    for (const room of rooms) heard(`room ${room.id}`, { hello: room.hello }, CUES.room);
  }
  for (const { id, talks } of Object.values(content.quests)) {
    const show = art.quests[id];
    if (show && !('stage' in show)) heard(`quest ${id}`, talks, CUES.island);
  }
  for (const { id, hello, parting, talks } of Object.values(content.homes)) {
    heard(`home of ${id}`, { hello }, CUES.hello);
    heard(`home of ${id}`, { parting }, CUES.parting);
    for (const some of Object.values(talks)) heard(`home of ${id}`, some, []);
  }
  for (const { id, talks } of Object.values(content.moved))
    for (const some of Object.values(talks)) heard(`new home of ${id}`, some, []);
  for (const { id, talks } of Object.values(content.chats)) heard(`chat ${id}`, talks, []);
}

/* ------------------------------------------------------------------ what belongs together */

/** An island of another pack stays as it is. One can tell a story there, and nobody moves in. */
function checkOwn({ content }: Pack, say: Say): void {
  const { cast, islands, moved, quests } = content;
  const homes = [
    ...Object.values(cast).map(({ id, lives, stays }) => [id, lives ?? stays?.island] as const),
    ...Object.values(moved).map(({ id, island }) => [id, island] as const),
  ];
  for (const [id, island] of homes)
    if (island !== undefined && !islands[island])
      say(`cast ${id}`)(`is at home on "${island}", which is not in the pack`);
  // The rules know more here than the page does.
  for (const { id, island, steps } of Object.values(quests))
    for (const { id: step, at = island } of steps)
      if (at !== island)
        say(`quest ${id}`)(`"${step}" happens on "${at}", and so far a story goes on where it has begun`);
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
  for (const { id, draws, gear, rows, crates } of Object.values(pack.content.shop)) {
    if (rows || crates) say(`ware ${id}`)('gives more than looks');
    if (draws === undefined && !gear) say(`ware ${id}`)('sells nothing that a pack could show');
  }
  const before = new Set(fits(base));
  try {
    for (const problem of fits(join(base, [pack]))) if (!before.has(problem)) say('with the game')(problem);
  } catch (error) {
    say('with the game')((error as Error).message);
  }
}

/* ------------------------------------------------------------------ what it looks like */

/** Whether something can shut its eyes. */
const lidded = (parts: Drawing['parts']): boolean => [...partsOf(parts)].some(({ shape }) => shape === 'lid');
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
  const steps = drawing.moves?.find(({ does }) => does === 'step');
  return [
    ...(steps ? [`"${steps.joint}" moves with every step, and there are no legs`] : []),
    ...drawn(drawing, tones, most),
  ];
}
/** The same for somebody with arms and legs. */
export const checkBody = (body: Body, tones: Tones): string[] => [
  ...drawn(drawingOf(body), tones, MOST.body),
  ...checkStature(body),
];
/** What can be wrong with either of them. */
function drawn(drawing: Drawing, tones: Tones, most: number): string[] {
  const out: string[] = [];
  for (const name of tonesOf(drawing)) if (!tones[name]) out.push(`there is no tone "${name}"`);
  const joints = new Set<string>();
  for (const part of partsOf(drawing.parts)) {
    if (part.shape === 'band' && turnsOver(part.path, part.across, part.closed))
      out.push(
        `a ribbon turns over between [${part.path[0]}] and [${part.path.at(-1)}], where it runs the way it is wide`,
      );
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
  const { islands, quests, goods, crops, crafts, cast, homes, outdoors, gallery, shop } = content;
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
  both(
    'gear',
    Object.values(shop).flatMap(({ id, gear }) => (gear ? [id] : [])),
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
  both(
    'haunts',
    gallery.haunts.map(({ id }) => id),
  );
  both(
    'creatures',
    gallery.creatures.map(({ id }) => id),
  );
  for (const problem of checkGuests(content, art.islands)) say('gallery')(problem);
  const peeps = Object.values(art.islands).flatMap((island) => Object.values(island.peeps));
  both('scenes', [...new Set(peeps.flatMap(({ scenes }) => scenes.map(({ scene }) => scene)))]);
  const rooms = Object.values(art.rooms);
  const outside = [
    ...Object.values(art.islands).flatMap((island) => [
      ...island.stands,
      ...broughtTo(island),
      ...comers(island, art.cast),
      ...forLaws(island),
    ]),
    ...Object.values(art.quests).flatMap((quest) =>
      'leaves' in quest ? [quest.leaves, ...(quest.until ? [quest.until] : [])] : [],
    ),
  ];
  const inside = rooms.flatMap((room) => room.stands);
  for (const [id, one] of Object.entries(art.cast)) {
    if ('figure' in one) {
      if (!ships) say(`art/cast ${id}`)('only a pack that ships with the game can count on a figure of the game');
      continue;
    }
    const { lives, stays } = cast[id] ?? {};
    if ('body' in one) {
      // The game lets everybody with arms and legs walk around by day and go to bed at night.
      if (!lives || !homes[id]?.house) say(`art/cast ${id}`)('has arms and legs, and no house of their own');
      continue;
    }
    if (!('thing' in one)) {
      if (lives || stays) say(`art/cast ${id}`)('is at home somewhere, and nobody knows what they look like');
      continue;
    }
    const there = art.islands[lives ?? stays?.island ?? '']?.stands.filter(({ thing }) => thing === one.thing);
    if (lives && there && there.length !== 1)
      say(`art/cast ${id}`)(`"${one.thing}" has to stand on the island where they live, once`);
    if (stays && there?.length) say(`art/cast ${id}`)(`"${one.thing}" stands there before they have come to stay`);
  }
  for (const [id, { visits }] of Object.entries(art.cast))
    if (visits && !cast[id]?.sails) say(`art/cast ${id}`)('looks around on other islands, and never gets into a boat');
  for (const { id, sails } of Object.values(cast)) {
    const one = art.cast[id];
    if (sails && one && !('body' in one || 'figure' in one))
      say(`cast ${id}`)('would come along in a boat, and has no legs to get into one');
  }
  for (const [id, one] of Object.entries(art.quests))
    if ('stage' in one && !ships)
      say(`art/quests ${id}`)('only a pack that ships with the game can count on its stage');
  const seats = Object.values(art.slides).flatMap((one) => [
    one.seat.thing,
    ...(one.kind === 'rope' ? [one.gate.head] : []),
  ]);
  const hats = Object.values(art.islands).flatMap(worn);
  const holes = peeps.map(({ thing }) => thing);
  const cases = Object.values(art.islands).flatMap((island) => (island.cases ? [thingsOf(island.cases)] : []));
  const [laid, gone] = [cases.flatMap((one) => one.laid), cases.flatMap((one) => one.gone)];
  const haunted = Object.values(art.haunts).map(({ thing }) => thing);
  const standing = [...outside, ...inside].map(({ thing }) => thing);
  both('things', [...new Set([...standing, ...seats, ...hats, ...holes, ...laid, ...gone, ...haunted])]);

  const used = new Set<string>();
  /** "aloft" says what of it hangs in the air. A thing is asked for that where it stands. */
  const look = (
    where: string,
    drawing: Drawing,
    most: number,
    roles: RoleName | readonly RoleName[],
    aloft: typeof loose = () => [],
    more: Parameters<typeof passedOver>[2] = [],
  ) => {
    for (const name of tonesOf(drawing)) used.add(name);
    for (const problem of checkDrawing(drawing, art.tones, most)) say(where)(problem);
    // Something may stand in a room and on the island as well. What is wrong with it in both is said once.
    for (const problem of new Set([roles].flat().flatMap((role) => passedOver(role, drawing, more))))
      say(where)(problem);
    for (const problem of aloft(drawing.parts)) say(where)(problem);
  };
  for (const [id, one] of Object.entries(art.cast)) {
    if (!('body' in one)) continue;
    const drawing = drawingOf(one.body);
    for (const name of tonesOf(drawing)) used.add(name);
    for (const problem of [...checkBody(one.body, art.tones), ...loose(drawing.parts)]) say(`art/cast ${id}`)(problem);
  }
  /** Tones that nothing is painted with and that somebody asks for all the same. */
  const asks = (where: string, ...names: string[]) => {
    for (const name of names) {
      if (!art.tones[name]) say(where)(`there is no tone "${name}"`);
      used.add(name);
    }
  };
  for (const [id, one] of Object.entries(art.goods)) {
    look(`good ${id}`, one, MOST.good, 'good', loose);
    const about = goods[id];
    if (about) for (const problem of checkGrip(one, about)) say(`good ${id}`)(problem);
    const cooked = content.kitchen.ingredients.some((ingredient) => ingredient.id === id);
    if (one.stain) asks(`good ${id}`, one.stain);
    if (!one.stain && cooked) say(`good ${id}`)('goes into a pot, and nobody knows what colour the pot gets');
    if (!one.stain && one.use === 'step') say(`good ${id}`)('leaves prints behind, and nobody knows in which tone');
    if (one.stain && !cooked && one.use !== 'step') say(`good ${id}`)('has a stain, and never leaves it anywhere');
    if ((one.use === 'shine') !== Boolean(one.lamps))
      say(`good ${id}`)(one.lamps ? 'has a lamp, and nobody can light it' : 'can be lit, and has no lamp');
  }
  for (const [id, one] of Object.entries(art.pieces)) {
    look(`piece ${id}`, one, MOST.piece, 'piece', aloftAlone);
    if (one.paint && !tonesOf(one).has(one.paint)) say(`piece ${id}`)(`nothing of it is painted with "${one.paint}"`);
    const about = outdoors.pieces.find((piece) => piece.id === id);
    if (about) for (const problem of checkPiece(one, about)) say(`piece ${id}`)(problem);
  }
  for (const [id, one] of Object.entries(art.gear)) {
    look(`gear ${id}`, one, MOST.gear, 'aboard', loose);
    for (const problem of checkGear(one)) say(`gear ${id}`)(problem);
  }
  for (const [id, one] of Object.entries(art.crafts)) look(`craft ${id}`, one, MOST.thing, 'craft', aloftAlone);
  const [there, within] = [outside, inside].map((stands) => new Set(stands.map(({ thing }) => thing))) as [
    Set<string>,
    Set<string>,
  ];
  const alive = new Set([
    ...Object.values(art.cast).flatMap((one) => ('thing' in one ? [one.thing] : [])),
    ...rooms.flatMap(({ people }) => Object.values(people).map(({ thing }) => thing)),
  ]);
  /** Nobody rings in a room. What hangs there swings for whoever touches it, or for whoever gets that high on a swing. */
  const touched = new Set(rooms.flatMap(({ curios }) => Object.values(curios).flatMap(({ swings }) => swings ?? [])));
  for (const [name, one] of Object.entries(art.things)) {
    const roles = [
      ...(there.has(name) ? ['thing' as const] : []),
      ...(within.has(name) ? ['inside' as const] : []),
      ...(seats.includes(name) ? ['ridden' as const] : []),
      ...(hats.includes(name) ? ['worn' as const] : []),
      ...(holes.includes(name) ? ['holed' as const] : []),
      ...(laid.includes(name) ? ['laid' as const] : []),
      ...(gone.includes(name) ? ['good' as const] : []),
      ...(haunted.includes(name) ? ['haunted' as const] : []),
    ];
    // What hangs on a wall is asked for that where it hangs, just like what stands somewhere.
    const alone = seats.includes(name) || hats.includes(name) || gone.includes(name);
    const flat = laid.includes(name) ? aloftAlone : undefined;
    const most = gone.includes(name) || laid.includes(name) ? MOST.good : MOST.thing;
    const rung = touched.has(name) || one.seats?.some(({ swings }) => swings?.bell);
    const more = [
      ...(alive.has(name) ? LIVELY : []),
      ...(rung ? (['swing'] as const) : []),
      ...(one.tape || haunted.includes(name) ? (['part'] as const) : []),
    ];
    look(`thing ${name}`, one, most, roles, alone ? loose : flat, more);
    for (const problem of [...checkSeats(one), ...checkAcross(one)]) say(`thing ${name}`)(problem);
    for (const what of ['hurdle', 'tape'] as const)
      if (one[what] && !there.has(name)) say(`thing ${name}`)(`has a "${what}", and nobody runs there`);
    if (one.hole?.name) asks(`thing ${name}`, one.hole.name.tone);
    if (one.hole && !holes.includes(name)) say(`thing ${name}`)('has a hole, and nobody can look into it there');
    if (there.has(name) || within.has(name) || !roles.length) continue;
    // One bumps into a post that somebody sits on, and that is all there is to it.
    const perch = haunted.includes(name);
    for (const what of [...(perch ? [] : ['solid' as const]), 'wears', 'lamps', 'smoke', 'seats'] as const)
      if (one[what])
        say(`thing ${name}`)(
          `has "${what}", and ${perch ? 'only an animal ever sits there' : 'it never stands anywhere'}`,
        );
  }
  for (const { id, song } of gallery.creatures) {
    const one = art.creatures[id];
    if (!one) continue;
    look(`creature ${id}`, one, MOST.creature, 'wild', loose);
    for (const problem of checkCreature(one, Boolean(song))) say(`creature ${id}`)(problem);
  }
  for (const { id, way } of gallery.haunts) {
    const one = art.haunts[id];
    if (!one) continue;
    asks(`haunt ${id}`, ...one.wash);
    const thing = art.things[one.thing];
    if (thing) for (const problem of checkHaunt(one, thing, way)) say(`haunt ${id}`)(problem);
  }
  for (const [id, { looks }] of Object.entries(art.sources))
    for (const [n, one] of looks.entries()) look(`source ${id}, look ${n + 1}`, one, MOST.good, 'source', aloftAlone);
  for (const [id, { seed, leaf, stages }] of Object.entries(art.crops)) {
    asks(`crop ${id}`, seed, leaf);
    const { days } = crops[id] ?? {};
    if (days !== undefined && stages.length !== days + 1)
      say(`crop ${id}`)(
        `has ${stages.length} pictures and needs ${days + 1}: one for the day it is sown and one a day`,
      );
    for (const [day, { row, looks }] of stages.entries())
      for (const [n, one] of looks.entries())
        look(`crop ${id}, day ${day}, look ${n + 1}`, one, Math.floor(MOST.field / (row * ROWS)), 'crop', aloftInRow);
  }
  for (const [id, one] of Object.entries(art.scenes)) {
    const { set, cast: played } = one;
    const box: Drawing = { parts: set.walls };
    // All of it is there at the same time, so it is weighed together.
    look(`scene ${id}, walls`, box, Number.POSITIVE_INFINITY, 'walls');
    const puppets = Object.entries(played).flatMap(([name, puppet]) => ('you' in puppet ? [] : [{ name, puppet }]));
    look(`scene ${id}`, set, Number.POSITIVE_INFINITY, 'played');
    for (const { name, puppet } of puppets) look(`scene ${id}, "${name}"`, puppet, Number.POSITIVE_INFINITY, 'played');
    const heavy = [box, set, ...puppets.map(({ puppet }) => puppet)].reduce((sum, drawing) => sum + weigh(drawing), 0);
    if (heavy > MOST.scene) say(`scene ${id}`)(`has ${heavy} triangles, and ${MOST.scene} are enough`);
    for (const problem of checkScene(one)) say(`scene ${id}`)(problem);
  }
  for (const [id, { ground, homes, peeps }] of Object.entries(art.islands)) {
    const walls = Object.values(peeps).flatMap(({ wall }) => wall ?? []);
    asks(`island ${id}`, ...Object.values(ground.tones).flat(), ...walls);
    asks(`island ${id}`, ...Object.values(homes).map(({ flag }) => flag));
  }
  for (const [id, { ground }] of Object.entries(art.rooms)) asks(`room ${id}`, ...Object.values(ground.tones).flat());
  for (const [id, { made }] of Object.entries(art.slides)) asks(`slide ${id}`, ...Object.values(made).flat());
  for (const name of Object.keys(art.tones)) if (!used.has(name)) say('art/tones')(`nothing is painted with "${name}"`);
}

/* ------------------------------------------------------------------ an island one can walk on */

/** What belongs to an island besides itself: the quests that happen there, what stands around, and all who can write. */
interface Around {
  content: Pick<Pack['content'], 'quests' | 'cast' | 'homes' | 'moved' | 'gallery'>;
  art: Pick<Pack['art'], 'things' | 'quests' | 'slides' | 'rooms' | 'cast' | 'scenes' | 'haunts'>;
  people: readonly string[];
  /** The quests that another pack tells there. Nobody has kept a place free for what they leave behind. */
  guests?: ReadonlySet<string>;
  /** These, and those that yet other packs have told there before. */
  tales?: ReadonlySet<string>;
}
/** So many people may be on an island at once, and each of them wears what the law wants. */
const CROWD = 8;
/** A seat that a pack means is no farther than this from where it says. Metres. */
const BESIDE = 0.4;
/** Whoever sits down does not come from farther away than this. Metres. */
const ASIDE = 1.2;
/** The ground under a house may go up and down by so much, and under everything else that is put somewhere by so much. */
const [SLOPE, LEVEL] = [0.4, 0.15];
/** The pegs of a plot stand so many metres inside of its rim. */
const PEGS = 1.5;
/** What the content promises stands somewhere, and one gets there on foot. The islands of the game keep to it as well. */
export function checkIsland(island: IslandContent, art: IslandArt, around: Around, tell: Tell): void {
  const { content, art: all, people } = around;
  const { places, plots, spots, haunts, brought, stands, sea, paper } = art;
  const ground = footingOf(art.ground);
  const wet = art.ground.kind === 'land' ? drownedAt(art.ground) : undefined;
  if (wet) tell(`the ground at ${wet.join(', ')} lies below the water`);
  const dry = (spot: Spot) => ground.inside(spot) >= 0;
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
  for (const role of ['list', 'swap', 'law'] as const)
    if (places[role] && !needs[role]) tell(`has a place for "${role}", and there are none`);
  // A thing that is alive stands beside its bell. Somebody with legs has to come from wherever they are.
  const { host = '' } = island;
  const looks = all.cast[host];
  const walks = content.cast[host]?.lives === island.id && looks !== undefined && !('thing' in looks);
  for (const role of ['bell', 'mast'] as const)
    if (places[role] && Boolean(places[role].comes) !== walks)
      tell(walks ? `"${host}" comes to the ${role}, and nobody knows where to` : `nobody comes to the ${role}`);
  checkSpeakers(quests, island, art, around, tell);
  const inside = island.rooms.flatMap(({ id }) => all.rooms[id]?.places.votes ?? []).length;
  const boxes = inside + (places.votes ? 1 : 0);
  if (boxes !== (island.laws.length ? 1 : 0))
    tell(`has ${boxes} places where one votes on its laws, and needs ${island.laws.length ? 1 : 0}`);

  const count = island.plots + island.earned;
  if (plots.length !== count) tell(`shows ${plots.length} plots and has ${count}`);
  const enough = (
    what: string,
    wanted: Readonly<Record<string, number>>,
    there: Readonly<Record<string, readonly unknown[]>>,
  ) => {
    for (const [id, n] of Object.entries(wanted))
      if ((there[id]?.length ?? 0) < n) tell(`has ${there[id]?.length ?? 0} places for ${what} "${id}" and needs ${n}`);
    for (const id of Object.keys(there)) if (!wanted[id]) tell(`has places for ${what} "${id}", which is not there`);
  };
  enough('source', Object.fromEntries(island.sources.map(({ id, spots: n }) => [id, n])), spots);
  enough('haunt', island.haunts, haunts);
  for (const problem of checkHaunts(art, { haunts: all.haunts, gallery: content.gallery, ground })) tell(problem);
  const hangs = Object.keys(art.portraits).length > 0;
  if (Boolean(island.texts.de.portraits) !== hangs)
    tell(hangs ? 'has portraits, and no name for where they hang' : 'has a name for where portraits hang, and none do');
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
  for (const [id, { parting, touches, dozes }] of Object.entries(art.people)) {
    const [home, look] = [content.homes[id], all.cast[id]];
    if (!home) continue;
    const thing = look && 'thing' in look ? all.things[look.thing] : undefined;
    const can = (move: string) => Boolean(thing?.moves?.some(({ does }) => does === move));
    if (Boolean(home.there) !== Boolean(parting))
      tell(home.there ? `"${id}" leaves, and nobody knows what one sees then` : `"${id}" takes leave and never goes`);
    if (home.there && look && !can('leave')) tell(`"${id}" leaves, and nothing of them can do that`);
    if (dozes && look && !lidded(thing?.parts ?? [])) tell(`"${id}" sleeps, and has no eyes that could shut`);
    for (const { who = id } of Object.values(home.parting ?? {}))
      if (who !== id && !parting?.comes[who]) tell(`"${who}" has something to say to "${id}", and nobody knows where`);
    const named = Object.keys(home.texts.de.touches);
    for (const touch of named) if (!touches[touch]) tell(`nobody knows how one can touch "${id}" for "${touch}"`);
    for (const touch of Object.keys(touches))
      if (!named.includes(touch)) tell(`one can touch "${id}" for "${touch}", which has no name`);
    for (const [touch, { does }] of Object.entries(touches))
      if (does === 'sneeze' && look && !can(does))
        tell(`"${touch}" makes "${id}" sneeze, and nothing of them can do that`);
  }
  const faces = new Set(Object.values(all.cast).flatMap((one) => ('thing' in one ? [one.thing] : [])));
  for (const { thing, when, dozes } of stands) {
    if (when && faces.has(thing)) tell(`"${thing}" is somebody, and they say themselves when they are there`);
    if (dozes && !when) tell(`"${thing}" sleeps until its time is over, and it is there all the time`);
    if (dozes && all.things[thing] && !lidded(all.things[thing].parts)) tell(`"${thing}" sleeps, and it has no lids`);
  }
  const { moon } = art.night ?? {};
  if (moon && !stands.some(({ thing, when }) => thing === moon && when))
    tell(`"${moon}" is the moon, and it does not stand there at some times of the day only`);
  const seen = looking(all.things, ground);
  const houses = housesOn(island, art, around, { ground, seen }, tell);
  const bodies = Object.values(content.cast).flatMap(({ id, lives }) => {
    const one = lives === island.id ? all.cast[id] : undefined;
    return one && 'body' in one ? [weigh(drawingOf(one.body))] : [];
  });
  const flesh = bodies.reduce((sum, one) => sum + one, 0);
  if (flesh > MOST.bodies)
    tell(`has ${bodies.length} people of its own with ${flesh} triangles, and ${MOST.bodies} are enough`);

  for (const [id, { curio }] of Object.entries(art.laws)) {
    const law = island.laws.find((one) => one.id === id);
    if (!law) tell(`shows what comes of the law "${id}", which is none`);
    else if (Boolean(law.texts.de.curio) !== Boolean(curio))
      tell(`law "${id}": has something to say and no place for it, or the other way round`);
  }
  for (const { id, texts } of island.laws)
    if (texts.de.curio && !art.laws[id]) tell(`law "${id}": has something to say and no place for it`);

  // As full as it will ever be: everything has been brought, everybody is there, and every quest has left something behind.
  const leftBy = (among: ReadonlySet<string> | undefined): Stand[][] =>
    quests.flatMap(({ id }) => {
      const quest = all.quests[id];
      return among?.has(id) && quest && 'leaves' in quest
        ? [[quest.leaves, ...(quest.until ? [quest.until] : [])]]
        : [];
    });
  const left = leftBy(new Set(quests.map(({ id }) => id))).flat();
  const perches = perchesOn(art, all.haunts, ground);
  const standing: Stand[] = [...stands, ...perches, ...broughtTo(art), ...comers(art, all.cast), ...left];
  if (!places.mail)
    for (const name of new Set([...standing, ...forLaws(art)].map(({ thing }) => thing)))
      if (all.things[name]?.moves?.some(({ does }) => does === 'raise'))
        tell(`"${name}" waits for a letter, and there is no mailbox`);
  for (const problem of checkPeeps(island, art, all, ground)) tell(problem);
  const slides = island.slides.flatMap(({ id }) => {
    const slide = all.slides[id];
    return slide ? [{ id, slide, course: wayOf(slide) }] : [];
  });
  const stays = Object.entries(art.people).flatMap(([who, { stand }]) => {
    const [one, list] = [all.cast[who], content.cast[who]?.stays?.list];
    return stand && list !== undefined && one && 'thing' in one
      ? [{ who, stand: { thing: one.thing, ...stand }, list }]
      : [];
  });
  const { guests } = around;
  const theirs = leftBy(guests).flat();
  const arrivals = { lists: island.lists, stays, left: guests ? theirs : left, slides, perches };
  for (const problem of aloftOn(
    art,
    all.things,
    ground,
    { ...arrivals, houses: houses.map(({ body }) => body) },
    Boolean(guests),
  ))
    tell(problem);
  const weight = (thing: string) => (all.things[thing] ? weigh(all.things[thing]) : 0);
  const shines = (thing: string) => all.things[thing]?.lamps?.length ?? 0;
  const sum = (list: readonly Stand[], of: (thing: string) => number) =>
    list.reduce((total, { thing }) => total + of(thing), 0);
  /** On top of everything else there is one law at a time. The one that makes the most of it counts. */
  const most = (of: (law: LawArt) => number) => Math.max(0, ...Object.values(art.laws).map(of));
  /** Whoever has drawn the island does not know how many stories will be told there. So these do not count against it. */
  const tales = leftBy(around.tales);
  const own = standing.filter((one) => !tales.some((pair) => pair.includes(one)));
  const heavy =
    sum(own, weight) +
    Object.values(art.peeps).reduce((total, { thing }) => total + weight(thing), 0) +
    slides.reduce(
      (total, { slide, course }) =>
        total +
        weighSlide(slide, course.long) +
        (slide.kind === 'rope' ? (slide.path.length - 2) * weight(slide.gate.head) : 0),
      0,
    ) +
    most((law) => sum(law.stands, weight) + (law.wears ? CROWD * weight(law.wears.thing) : 0));
  if (heavy > MOST.island) tell(`has ${heavy} triangles, and ${MOST.island} are enough`);
  // One of a pair goes as soon as the other one comes.
  const told = tales.reduce((total, pair) => total + Math.max(...pair.map(({ thing }) => weight(thing))), 0);
  if (told > MOST.tales) tell(`has ${told} triangles that stories have left there, and ${MOST.tales} are enough`);
  const traced = weightOfCase(art, all.things);
  if (traced > MOST.traces)
    tell(`has ${traced} triangles lying about because of a case, and ${MOST.traces} are enough`);
  const lamps = sum(standing, shines) + most((law) => sum(law.stands, shines));
  if (lamps > LAMPS) tell(`has ${lamps} lamps, and ${LAMPS} are enough`);
  // Whatever law holds, one gets everywhere. If that is so with all of them at once, it is so with each of them.
  const obstacles = [...standing, ...forLaws(art)].flatMap((stand): Named[] => {
    const solid: Solid | undefined = all.things[stand.thing]?.solid;
    const foot = ground.level(stand.at) + (stand.above ?? 0);
    return solid ? [{ stand, solid, foot, called: `"${stand.thing}"` }] : [];
  });
  const middle = { at: [0, 0] as Spot };
  obstacles.push({ stand: middle, solid: { round: [...ground.solid], boxes: [] }, called: 'the island itself' });
  for (const { id, slide, course } of slides) {
    const round = wallsOf(slide, course, (x, z) => ground.high([x, z])).map(([x, z, r]) => ({ x, z, r }));
    obstacles.push({ stand: middle, solid: { round, boxes: [] }, called: `"${id}"` });
  }
  const walls = houses.map(({ id, at, turn, solid }): Named => {
    return { stand: { at, turn }, solid, foot: ground.level(at), called: `the house of "${id}"` };
  });
  obstacles.push(...walls);

  const taken = (spot: Spot, room: number) =>
    obstacles.find((one) => !isFree([one], spot, room, ground.high))?.called ??
    [0.1, 0.4].flatMap((high) => seen(standing, spot, ground.high(spot) + high) ?? []).map((one) => `"${one}"`)[0];
  for (const problem of checkCases(island, art, { ...all, ground, taken })) tell(problem);

  const seats = standing.flatMap((stand) => {
    const thing = all.things[stand.thing];
    return thing?.seats ? [{ stand, thing }] : [];
  });
  /** Of these only one is there at a time. */
  const turns: Stand[][] = [
    ...Object.values(brought).flatMap((list) =>
      Object.values(list).map((one) => [one, ...(one.on ? [one.on.until] : [])]),
    ),
    left,
  ];
  for (const { stand, thing } of seats) {
    const instead = turns.find((list) => list.includes(stand)) ?? [stand];
    const others = [...standing, ...forLaws(art)].filter((one) => !instead.includes(one));
    const around = { ground, seen: (spot: Spot, high: number) => seen(others, spot, high), walls };
    for (const problem of checkSitting(stand, thing, around)) tell(problem);
  }
  const crossed = standing.flatMap((stand) => {
    const thing = all.things[stand.thing];
    return thing?.hurdle || thing?.tape ? [{ stand, thing }] : [];
  });
  for (const { stand, thing } of crossed) {
    const instead = turns.find((list) => list.includes(stand)) ?? [stand];
    const others = [...standing, ...forLaws(art)].filter((one) => !instead.includes(one));
    const beside = {
      ground,
      seen: (spot: Spot, high: number) => seen(others, spot, high),
      obstacles: obstacles.filter((one) => !(instead as Obstacle['stand'][]).includes(one.stand)),
    };
    for (const problem of checkCrossing(stand, thing, beside)) tell(problem);
  }
  const every = seats.flatMap(({ thing }) => thing.seats ?? []);
  const { cheers } = island.texts.de;
  for (const [what, there, called] of [
    ['swing', every.some(({ swings }) => swings?.bell), 'a bell above a swing'],
    ['podium', every.some(({ podium }) => podium), 'a podium'],
    ['hurdle', crossed.some(({ thing }) => thing.hurdle), 'a hurdle'],
    ['tape', crossed.some(({ thing }) => thing.tape), 'a ribbon to run through'],
  ] as const) {
    // It takes somebody with legs, who comes along or happens to be near.
    if (there && walks && !cheers[what]) tell(`has ${called}, and "${host}" does not say a word about it`);
    if (cheers[what] && !there) tell(`has words for ${called}, and there is none`);
    else if (cheers[what] && !walks) tell(`has words for ${called}, and nobody who could come and say them`);
  }

  for (const stop of island.stops) if (!art.stops[stop]) tell(`nobody knows where one goes to see "${stop}"`);
  for (const stop of Object.keys(art.stops))
    if (!island.stops.includes(stop)) tell(`knows where one goes to see "${stop}", which nobody does`);

  const goals: [string, Spot][] = [
    ['quay', places.quay.at],
    ...checkDawn(island, art, around, { ground, seen, standing }, tell),
    ['mate', places.mate.at],
    ...Object.entries(art.stops).map(([stop, place]) => goalAt(`stop ${stop}`, place, stands, { ground, seen }, tell)),
    ...houses.flatMap(({ goals: all }) => all),
    ...([...ROLES, 'votes'] as const).flatMap((role): [string, Spot][] =>
      places[role] ? [[role, places[role].at]] : [],
    ),
    ...(['bell', 'mast'] as const).flatMap((role): [string, Spot][] => {
      const { comes } = places[role] ?? {};
      return comes ? [[`${host} at the ${role}`, comes]] : [];
    }),
    ...Object.entries(places.mail?.comes ?? {}).map(([who, at]): [string, Spot] => [`${who} at the mailbox`, at]),
    ...Object.entries(art.people).flatMap(([who, { at, touches, parting }]): [string, Spot][] => [
      [who, at],
      ...Object.entries(parting?.comes ?? {}).map(([other, spot]): [string, Spot] => [`${other} beside ${who}`, spot]),
      ...Object.entries(touches).flatMap(([touch, { place }]): [string, Spot][] =>
        place ? [[`${who}, ${touch}`, place.at]] : [],
      ),
    ]),
    ...Object.entries(art.laws).flatMap(([id, { curio }]): [string, Spot][] =>
      curio ? [[`law ${id}`, curio.at]] : [],
    ),
    ...plots.map(([x, z], n): [string, Spot] => [`plot ${n + 1}`, [x, z]]),
    ...lookingIn(art, all.things),
    ...goalsIn(art),
    ...(art.cases ? [['the board of its cases', art.cases.board.at] as [string, Spot]] : []),
    ...Object.entries(art.cases?.spots ?? {}).map(([id, one]): [string, Spot] => [`spot ${id}`, beforeTrace(one)]),
    ...island.rooms.flatMap(({ id }): [string, Spot][] => {
      const [[x, , z] = [0, 0, 0]] = all.rooms[id]?.entry.way ?? [];
      return all.rooms[id] ? [[`the way into ${id}`, [x, z]]] : [];
    }),
    ...Object.entries(spots).flatMap(([id, list]) => list.map((at, n): [string, Spot] => [`${id} ${n + 1}`, at])),
    ...slides.flatMap(({ id, slide: { start, off, board } }): [string, Spot][] => [
      ...(start.room ? [] : [[`${id}, start`, start.at] as [string, Spot]]),
      [`${id}, off`, off.at],
      [`${id}, board`, board.at],
      ...(start.comes ? [[`${host} at the start of ${id}`, start.comes] as [string, Spot]] : []),
      ...(off.comes ? [[`${host} at the end of ${id}`, off.comes] as [string, Spot]] : []),
    ]),
  ];
  const signs = quests.flatMap(({ id }) => {
    const quest = all.quests[id];
    return quest && 'leaves' in quest ? [quest.leaves] : [];
  });
  const landmarks = [...stands, ...Object.values(brought).flatMap((list) => Object.values(list)), ...signs];
  for (const { thing, front } of landmarks)
    if (front && !dry(front.at)) tell(`"${thing}" shows its front to somebody in the water`);
  const gets = reach({ inside: ground.inside, away: ground.rim, floor: ground.high }, obstacles, places.quay.at);
  for (const [name, at] of goals) {
    if (!dry(at)) tell(`"${name}" lies in the water`);
    else if (!gets(at)) tell(`nobody gets to "${name}" on foot`);
  }
  for (const problem of [...inTheWay(art, goals, ground.high), ...checkLeaps(crossed, goals)]) tell(problem);
  for (const { stand, thing } of seats) for (const problem of unreached(stand, thing, gets)) tell(problem);
  for (const [n, [x, z, r]] of plots.entries()) {
    if (!holds(ground, [x, z, r])) tell(`plot ${n + 1} hangs over the rim`);
    // Its pegs stand a metre and a half inside.
    const there = obstacles.find((one) => !isFree([one], [x, z], r - PEGS, ground.high));
    if (there) tell(`${there.called} stands on plot ${n + 1}`);
  }
  for (const pair of leftBy(guests)) {
    // One of them goes as soon as the other one comes.
    const others = {
      stands: [...standing, ...forLaws(art)].filter((one) => !pair.includes(one)),
      obstacles: obstacles.filter(({ stand }) => !(pair as Obstacle['stand'][]).includes(stand)),
      metres: island.map ? freeOn(island.map) : [],
    };
    const free: [string, Spot][] = Object.entries(haunts).flatMap(([what, list]) =>
      list.map((one, n): [string, Spot] => [`${what} ${n + 1}`, besideHaunt(one)]),
    );
    for (const stand of pair)
      checkLeft(stand, all.things[stand.thing], { ground, seen, ...others, goals: [...goals, ...free], plots }, tell);
  }
  for (const { by } of [...paper.notes, ...paper.land.notes])
    if (!people.includes(by)) tell(`nobody knows "${by}", who writes on its map`);
  const drawn = paper.land.stands.flatMap(({ of }) => of ?? []);
  for (const [n, role] of drawn.entries()) {
    if (!places[role]) tell(`its map shows "${role}", and there is no such place`);
    if (drawn.indexOf(role) < n) tell(`its map shows "${role}" twice`);
  }
  for (const { who, brought: after } of paper.land.stands) {
    if (who !== undefined && !art.people[who]) tell(`its map shows "${who}", who is not always in the same place`);
    if (after && !brought[after.list]?.[after.order])
      tell(`its map shows what "${after.order}" of "${after.list}" brings, and that is nothing`);
  }
  const { map } = island;
  if (map) {
    if (!places.mast || !(island.lists.length || quests.length))
      tell('has a map for what players put up there, and their pennant never goes up');
    const finds = [...Object.entries(spots), ...Object.entries(haunts)].flatMap(([id, list]) =>
      list.map((one): [string, Spot] => [id, besideHaunt(one)]),
    );
    const [strange, own] = [true, false].map((of) =>
      obstacles.filter(({ stand }) => (theirs as Obstacle['stand'][]).includes(stand) === of),
    ) as [Named[], Named[]];
    const all = [...standing, ...forLaws(art)].filter((one) => !(theirs as Stand[]).includes(one));
    for (const problem of checkMetres(map, {
      ground,
      obstacles: own,
      seen: (spot, high) => seen(all, spot, high),
      guests: strange,
      plots,
      finds,
      goals,
      from: places.quay.at,
    }))
      tell(problem);
  }
  const [bx, bz] = sea.berth.at;
  if (dry(sea.berth.at)) tell('the boat lies on dry land');
  // Whoever stands at the shore looks out into the dark, not at its rim.
  if (art.night && art.night.r < sea.r + 12) tell('its night ends over its shore');
  for (const [name, [x, z]] of [['berth', [bx, bz]] as const, ['roads', sea.roads] as const])
    if (sea.solid.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r)) tell(`no boat gets to its ${name}`);
}

/**
 * Where one pulls up a morning, there has to be a night to end, something that goes up, and a place for everybody who has
 * something to say to that. Says where one has to get to for it.
 */
function checkDawn(
  { id: island, dawn, talks }: IslandContent,
  { dawn: art, night, people, brought }: IslandArt,
  { content: { cast }, art: all }: Around,
  { ground, seen, standing }: { ground: Footing; seen: Seen; standing: readonly Stand[] },
  tell: Tell,
): [string, Spot][] {
  const rises = ({ thing }: Stand) => all.things[thing]?.moves?.some(({ does }) => does === 'rise');
  if (Boolean(dawn) !== Boolean(art)) tell(dawn ? 'nobody knows where its morning goes up' : 'has a morning by itself');
  if (!dawn || !art) {
    for (const stand of standing) if (rises(stand)) tell(`"${stand.thing}" waits for somebody to pull it up`);
    return [];
  }
  if (!night) tell('has a morning, and no night before that');
  if (!Object.values(brought[dawn.after] ?? {}).some(rises)) tell(`nothing goes up that comes with "${dawn.after}"`);
  for (const who of Object.keys(art.comes)) {
    const look = all.cast[who];
    // Whoever is one of its things stays where it stands.
    if (cast[who]?.lives !== island || !look || 'thing' in look) tell(`"${who}" cannot come to its morning`);
  }
  for (const who of [dawn.pulls, dawn.up, dawn.down])
    if (!art.comes[who]) tell(`"${who}" has something to say about its morning, and does not come to it`);
  for (const [bubble, { who = dawn.up, cue }] of Object.entries(talks?.dawn ?? {})) {
    const [place, look] = [art.comes[who], all.cast[who]];
    if (!place && !people[who]) tell(`"${who}" has something to say to its morning, and is not there`);
    if (cue === 'nod' && place?.seat === undefined) tell(`"${who}" falls asleep at "dawn.${bubble}", and does not sit`);
    if (cue === 'peek' && !(people[who]?.dozes && look && 'thing' in look))
      tell(`"${who}" opens one eye at "dawn.${bubble}", and has not been asleep`);
  }
  const { sits } = art;
  const chairs = standing.flatMap((stand) =>
    (all.things[stand.thing]?.seats ?? []).map(({ at: [x, , z] }) => onIsland(stand, [x, z])),
  );
  if (sits && !chairs.some(([x, z]) => Math.hypot(x - sits[0], z - sits[1]) < BESIDE))
    tell('one sits down for its morning where there is no seat');
  return [
    ['its morning', art.at],
    ...Object.entries(art.comes).map(([who, place]) =>
      goalAt(`${who} at its morning`, { ...place, stay: [5, 9] }, standing, { ground, seen }, tell),
    ),
  ];
}

/**
 * Who has a word to say in the quests of an island, and where. Whoever is far away is heard out of the mailbox, and a thing
 * speaks where it stands. Everybody else has to stop somewhere for it.
 */
function checkSpeakers(
  quests: readonly Quest[],
  { id: island, host = '' }: IslandContent,
  { places: { mail } }: IslandArt,
  { content: { cast, moved }, art }: Around,
  tell: Tell,
): void {
  /** Is on this island sooner or later, and does not stand in one place there. */
  const walks = (who: string) => {
    const { lives, stays } = cast[who] ?? {};
    const looks = art.cast[who];
    return [lives, stays?.island, moved[who]?.island].includes(island) && !(looks && 'thing' in looks);
  };
  const wanted = new Set<string>();
  for (const { id, steps, talks } of quests) {
    const quest = art.quests[id];
    // A show brings along everybody it needs.
    if (!quest || !('leaves' in quest)) continue;
    const needs = steps.flatMap((step) => step.needs);
    const along = needs.flatMap((need) => ('crew' in need ? [need.crew] : []));
    const atSea = needs.flatMap((need) => ('met' in need ? [need.talk] : []));
    if (quest.at === 'mail' && !mail?.view)
      tell(`quest "${id}" goes on at the mailbox, and nobody knows what one sees there`);
    for (const [key, talk] of Object.entries(talks)) {
      if (atSea.includes(key)) continue;
      const read = mail?.view && (quest.at === 'mail' || key === steps[0]?.talk);
      for (const { who = host } of Object.values(talk))
        if (read && (walks(who) || along.includes(who))) wanted.add(who);
        else if (!read && walks(who) && who !== host)
          tell(`quest "${id}": "${who}" has something to say at the bell, and only "${host}" is there`);
    }
  }
  const comes = mail?.comes ?? {};
  for (const who of wanted) if (!comes[who]) tell(`"${who}" has something to say at the mailbox and no place there`);
  // Whoever is at home there may have a place already. The next story can be about them.
  for (const who of Object.keys(comes))
    if (!wanted.has(who) && !walks(who)) tell(`"${who}" comes to the mailbox and has nothing to say there`);
}

/** Tells what there is at a place on an island, so high above the water: the first of these stands that reaches there. */
type Seen = (stands: readonly Stand[], spot: Spot, high: number) => string | undefined;
function looking(things: Around['art']['things'], ground: Pick<Footing, 'level'>): Seen {
  /** What there is of a thing, and how far it reaches to any side. */
  const bodyOf = (thing: string) => {
    const skins = skinsOf(things[thing]?.parts ?? []);
    const { low, high } = extentOf(skins);
    const wide = Math.hypot(Math.max(-low[0], high[0]), Math.max(-low[2], high[2]));
    let body: ((at: Vec) => boolean) | undefined;
    const inside = (at: Vec) => {
      body ??= fills(skins);
      return body(at);
    };
    return { inside, wide };
  };
  const known = new Map<string, ReturnType<typeof bodyOf>>();
  /** How high a stand has its foot. Somebody asks for the same ones a thousand times. */
  const feet = new Map<Stand, number>();
  return (stands, [x, z], high) =>
    stands.find((stand) => {
      const { thing, at, turn = 0, above = 0 } = stand;
      const one = known.get(thing) ?? bodyOf(thing);
      known.set(thing, one);
      const off: Spot = [x - at[0], z - at[1]];
      if (Math.hypot(...off) > one.wide) return false;
      const foot = feet.get(stand) ?? ground.level(at) + above;
      feet.set(stand, foot);
      const [u, v] = onIsland({ at: [0, 0], turn: -turn }, off);
      return one.inside([u, high - foot, v]);
    })?.thing;
}

/** Where one has to get to for a place where somebody stays. Whoever sits down there needs something to sit on. */
function goalAt(
  name: string,
  place: Stay,
  stands: readonly Stand[],
  { ground, seen }: { ground: Footing; seen: Seen },
  tell: Tell,
): [string, Spot] {
  const { at, seat, from } = place;
  if (seat === undefined) {
    if (from) tell(`"${name}" comes from somewhere, and does not sit down`);
    return [name, at];
  }
  const front = beforeSeat(place);
  if (Math.hypot(front[0] - at[0], front[1] - at[1]) > ASIDE) tell(`"${name}" stops too far away from the seat`);
  const high = ground.high(front) + seat;
  if (!seen(stands, at, high - 0.04)) tell(`"${name}" sits down where there is nothing to sit on`);
  const over = seen(stands, at, high + 0.1);
  if (over) tell(`"${name}" sits down in the middle of "${over}"`);
  return [name, front];
}

/** Everybody with a house of their own: it stands on level ground, one gets to its door, and to wherever they spend the day. */
function housesOn(
  island: IslandContent,
  { homes, stands }: IslandArt,
  { content }: Around,
  { ground, seen }: { ground: Footing; seen: Seen },
  tell: Tell,
): { id: string; at: Spot; turn: number; solid: Solid; body: Skin; goals: [string, Spot][] }[] {
  const born = Object.values(content.cast).flatMap(({ id, lives }) => {
    const home = lives === island.id ? content.homes[id] : undefined;
    return home?.house ? [{ ...home, house: home.house }] : [];
  });
  // The house of whoever comes home later on is there from the start.
  const owners = [...born, ...Object.values(content.moved).filter((one) => one.island === island.id)];
  for (const id of Object.keys(homes))
    if (!owners.some((one) => one.id === id)) tell(`has a place for the house of "${id}", who has none there`);
  return owners.flatMap(({ id, house, habits }) => {
    const one = homes[id];
    const plan = unpack(house);
    if (!one) tell(`there is no place for the house of "${id}"`);
    if (!one || !plan) return [];
    const { at, turn } = one;
    const print = footprint(plan);
    const corners = print.rooms.flatMap(([u, v]) =>
      [-HALF, 0, HALF].flatMap((a) => [-HALF, 0, HALF].map((b): Spot => onIsland(one, [u + a, v + b]))),
    );
    const heights = corners.map((corner) => ground.high(corner));
    if (corners.some((corner) => ground.inside(corner) < 0)) tell(`the house of "${id}" hangs over the rim`);
    else if (Math.max(...heights) - Math.min(...heights) > SLOPE) tell(`the house of "${id}" stands on a slope`);
    for (const habit of habits) if (!one.habits[habit.id]) tell(`nobody knows where "${id}" goes for "${habit.id}"`);
    for (const habit of Object.keys(one.habits))
      if (!habits.some((other) => other.id === habit))
        tell(`knows where "${id}" goes for "${habit}", which they never do`);
    const goals = Object.entries(one.habits).flatMap(([habit, { places }]) =>
      places.map((place, n) => goalAt(`${id}, ${habit} ${n + 1}`, place, stands, { ground, seen }, tell)),
    );
    goals.push([`door of ${id}`, onIsland(one, print.porch)]);
    const body = bodyOfHouse(print, [at[0], ground.high(at), at[1]], turn);
    return [{ id, at, turn, solid: wallsOfHouse(print), body, goals }];
  });
}

/* ------------------------------------------------------------------ a story on the island of another pack */

/** The packs that are there already, and the stories of this one that happen on an island which one of them has brought. */
function checkStories(base: Catalogue, pack: Pack, others: readonly Pack[], people: readonly string[], say: Say): void {
  const abroad = Object.values(pack.content.quests).filter(({ island }) => !pack.content.islands[island]);
  for (const id of new Set(abroad.map(({ island }) => island))) {
    const home = others.find(({ content }) => content.islands[id]);
    const [island, art] = [home?.content.islands[id], home?.art.islands[id]];
    if (!home || !island || !art) {
      // The rules say so themselves if there is no such island, or if nothing can happen on it.
      if (base.islands[id] && id !== base.start.home)
        for (const quest of abroad)
          if (quest.island === id) say(`quest ${quest.id}`)(`happens on "${id}", and nobody has said what is there`);
      continue;
    }
    const problems = (packs: readonly Pack[], guests?: ReadonlySet<string>) => {
      const out: string[] = [];
      checkIsland(island, art, { ...withStories(home, packs), people, ...(guests && { guests }) }, (problem) => {
        out.push(problem);
      });
      return out;
    };
    const there = others.filter((one) => one !== home);
    const now = problems([...there, pack], new Set(abroad.map((quest) => quest.id)));
    // What has been wrong before is not the fault of this pack.
    const before = new Set(now.length ? problems(there, new Set()) : []);
    const [near, far]: [string[], string[]] = [[], []];
    for (const problem of new Set(now))
      if (!before.has(problem)) (problem.startsWith('nobody gets to') ? far : near).push(problem);
    // One thing on narrow stairs keeps everybody from all that is above them.
    const more = far.splice(FEW);
    for (const problem of [...near, ...far]) say(`island ${id}`)(problem);
    if (more.length) say(`island ${id}`)(`and nobody gets to ${more.length} more places on foot`);
  }
}

/** A pack with the stories that others tell on its islands, as if it had brought them along, and which of them are theirs. */
function withStories(
  home: Pack,
  packs: readonly Pack[],
): Pick<Pack, 'content' | 'art'> & { tales: ReadonlySet<string> } {
  const { content, art } = home;
  const [quests, cast] = [{ ...content.quests }, { ...content.cast }];
  const [things, pictures, looks] = [{ ...art.things }, { ...art.quests }, { ...art.cast }];
  const tales = new Set<string>();
  for (const { about, content: theirs, art: drawn } of packs) {
    // Two packs may each have a thing with the same name.
    const own = (thing: string) => `${about.id}.${thing}`;
    for (const [thing, drawing] of Object.entries(drawn.things)) things[own(thing)] = drawing;
    for (const [id, quest] of Object.entries(theirs.quests)) {
      const one = drawn.quests[id];
      if (!content.islands[quest.island] || !one) continue;
      quests[id] = quest;
      tales.add(id);
      const mine = <T extends Stand>(stand: T): T => ({ ...stand, thing: own(stand.thing) });
      pictures[id] =
        'leaves' in one ? { ...one, leaves: mine(one.leaves), ...(one.until && { until: mine(one.until) }) } : one;
    }
    // They may have something to say there. None of them is at home on this island.
    for (const [id, one] of Object.entries(theirs.cast)) {
      const look = drawn.cast[id];
      if (content.islands[one.lives ?? one.stays?.island ?? ''] || !look) continue;
      cast[id] = one;
      looks[id] = 'thing' in look ? { ...look, thing: own(look.thing) } : look;
    }
  }
  return { content: { ...content, quests, cast }, art: { ...art, things, quests: pictures, cast: looks }, tales };
}

/** So many places nobody gets to any more are named, one by one. */
const FEW = 3;
/** Where one looks into something, as shares of the way from one end to the other. */
const LOOKS = [0.1, 0.3, 0.5, 0.7, 0.9];
/** A thing on an island where nobody has kept a place free for it: it stands there, and it is in nobody's way. */
function checkLeft(
  stand: Stand,
  drawing: Drawing | undefined,
  {
    ground,
    seen,
    stands,
    obstacles,
    metres,
    goals,
    plots,
  }: {
    ground: Footing;
    seen: Seen;
    stands: readonly Stand[];
    obstacles: readonly Named[];
    /** Where somebody may have put something up long ago. */
    metres: readonly Spot[];
    goals: readonly [string, Spot][];
    plots: IslandArt['plots'];
  },
  tell: Tell,
): void {
  if (!drawing) return;
  const { at, above = 0 } = stand;
  const say = (problem: string) => tell(`"${stand.thing}" ${problem}`);
  const heavy = weigh(drawing);
  if (heavy > MOST.left) say(`has ${heavy} triangles, and a story leaves no more than ${MOST.left} on this island`);
  const skins = skinsOf(drawing.parts);
  const { low, high } = extentOf(skins);
  const r = Math.max(-low[0], -low[2], high[0], high[2]);
  if (!holds(ground, [...at, r])) {
    say(ground.inside(at) < 0 ? 'stands in the water' : 'reaches over the rim');
    return;
  }
  const floor = ground.level(at);
  const levels = Array.from({ length: 8 }, (_, n) => (n * Math.PI) / 4).map((a) =>
    ground.level([at[0] + r * Math.sin(a), at[1] + r * Math.cos(a)]),
  );
  if (Math.max(floor, ...levels) - Math.min(floor, ...levels) > LEVEL) say('stands on a slope');
  if (high[1] + above < 0) say('lies below the ground');

  const itself: Named = { stand: { at }, solid: { round: [{ x: 0, z: 0, r }], boxes: [] }, called: stand.thing };
  const inIt = fills(skins);
  const shares = (n: 0 | 1 | 2) => LOOKS.map((share) => low[n] + share * (high[n] - low[n]));
  const inner = shares(0).flatMap((x) => shares(1).flatMap((y) => shares(2).map((z): Vec => [x, y, z])));
  const looks = inner.filter(inIt);
  const hits = looks.flatMap(([x, y, z]) => seen(stands, onIsland(stand, [x, z]), floor + above + y) ?? []);
  const near =
    obstacles.find((one) => !isFree([one], at, r, ground.high))?.called ??
    (hits.length > looks.length / 10 ? `"${hits[0]}"` : undefined);
  if (near) say(`has no room next to ${near}`);
  const plot = plots.findIndex(([x, z, wide]) => !isFree([itself], [x, z], wide - PEGS));
  if (plot >= 0) say(`stands on plot ${plot + 1}`);
  const metre = metres.find((spot) => !isFree([itself], spot, FULL));
  if (metre && !near) say(`stands where somebody may have put something up, around [${metre.join(', ')}]`);
  const goal = goals.find(([, spot]) => !isFree([itself], spot))?.[0];
  if (goal !== undefined && plot < 0) say(`is in the way of whoever wants to get to "${goal}"`);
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
  if (!island.places.bell) tell('one is asked at the bell whether one wants to go in, and there is none');
  const mouth = entry.mouth === undefined ? null : around.art.cast[entry.mouth];
  if (mouth === null) {
    if (room.texts.de.open) tell('has words for a door that opens its mouth, and nobody is the door');
  } else if (!mouth || !('thing' in mouth) || !island.stands.some(({ thing }) => thing === mouth.thing))
    tell(`its door is the mouth of "${entry.mouth}", and nothing on the island is them`);
  else if (!drawings[mouth.thing]?.moves?.some(({ does }) => does === 'speak'))
    tell(`its door is the mouth of "${entry.mouth}", and it does not open`);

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
  if (own !== undefined && !lidded(lids?.parts ?? [])) tell(`"${own}" is in there and has no eyes that could shut`);
  for (const [id, { swings }] of Object.entries(curios))
    if (swings !== undefined && !alone(swings, id)?.moves?.some(({ does }) => does === 'swing'))
      tell(`"${id}": nothing swings on "${swings}"`);

  const heavy = stands.reduce((sum, { thing }) => sum + (drawings[thing] ? weigh(drawings[thing]) : 0), 0);
  if (heavy > MOST.room) tell(`has ${heavy} triangles, and ${MOST.room} are enough`);
  const lamps = stands.reduce((sum, { thing }) => sum + (drawings[thing]?.lamps?.length ?? 0), 0);
  if (lamps > ROOM_LAMPS) tell(`has ${lamps} lamps, and only ${ROOM_LAMPS} can be lit`);

  const obstacles: Named[] = stands.flatMap((stand): Named[] => {
    const solid: Solid | undefined = drawings[stand.thing]?.solid;
    return solid ? [{ stand, solid, foot: stand.above ?? 0, called: `"${stand.thing}"` }] : [];
  });
  const round = edgesOf(ground).map(([x, z, r]) => ({ x, z, r }));
  const edge: Named = { stand: { at: [0, 0] }, solid: { round, boxes: [] }, called: 'its walls' };
  obstacles.push(edge);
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
  for (const problem of aloftIn(art, drawings)) tell(problem);
  const walls = { rim: ground.floor };
  const inside = (spot: Spot) => shoreAt(walls, spot);
  const high = (spot: Spot) => heightIn(ground, spot);
  const gets = reach({ inside, away: WALL, floor: high }, obstacles, door.at);
  for (const [name, at] of goals) {
    if (inside(at) < 0) tell(`"${name}" is behind a wall`);
    else if (!gets(at)) tell(`nobody gets to "${name}" on foot`);
  }
  const floor = { inside, high, level: () => 0, sole: () => null, solid: [] };
  const seen = looking(drawings, floor);
  for (const stand of stands) {
    const thing = drawings[stand.thing];
    if (!thing?.seats) continue;
    const others = stands.filter((one) => one !== stand);
    const beside = { ground: floor, seen: (spot: Spot, up: number) => seen(others, spot, up), walls: [edge] };
    for (const problem of [...checkSitting(stand, thing, beside), ...unreached(stand, thing, gets)]) tell(problem);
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
/** So much whoever hangs from a rope reaches below what they sit on, and so far to both sides of it. */
const [SHOES, WIDTH] = [0.15, 0.5];
/** They fly so many metres above everything one can walk on, except on the first and the last few metres. */
const [ABOVE, NEAR] = [1, 5];
/** What is at least so thick is a trunk, and nobody flies through one. */
const THICK = 1;

/** One gets down there, past all of its bells, and sooner than whoever stands on its board. And no boat runs into it. */
export function checkSlide(slide: SlideContent, art: SlideArt, about: IslandContent, island: IslandArt, tell: Tell) {
  const { plots, sea } = island;
  const ground = footingOf(island.ground);
  const { start, line } = art;
  const course = wayOf(art);
  const { long } = course;
  const metres = Math.round(long);
  const rope = art.kind === 'rope';
  const faster = rope ? art.gusts : art.gloss;
  if (art.bells.length !== slide.bells) tell(`shows ${art.bells.length} bells and has ${slide.bells}`);
  if (start.room !== undefined && !about.rooms.some(({ id }) => id === start.room))
    tell(`begins in "${start.room}", and there is no such room on the island`);
  const last = Math.max(
    0,
    ...(rope ? [] : art.posts),
    ...[...art.bells.map(({ at }) => at), ...faster.map(({ to }) => to)],
  );
  if (last > long) tell(`has something ${last} metres down the way, and is over after ${metres}`);
  for (const { from, to } of faster) if (to <= from) tell(`is ${rope ? 'windy' : 'blank'} from ${from} back to ${to}`);
  if (long < line * 2) {
    tell(`is only ${metres} metres long, and the line lies ${line} before its end`);
    return;
  }

  /** Every place on it, half a metre from one to the next. */
  const all = Array.from({ length: Math.floor(long / 0.5) + 1 }, (_, n) => ({ far: n / 2, ...course.at(n / 2) }));
  const where = (test: (one: (typeof all)[number]) => boolean) => all.find(test)?.far;
  /** How far to both sides of its middle it reaches, and how far down from there. */
  const [wide, thick] = rope ? [sideOf(art) + WIDTH, art.hang + SHOES] : [art.wide / 2, art.thick];
  // Closer than that the inner rim of a gutter would run into itself.
  const sharp = rope ? undefined : where(({ bend }) => Math.abs(bend) > 1 / (wide + 1));
  if (sharp !== undefined) tell(`bends too sharply ${sharp} metres down the way`);
  const steep = where(({ rise }) => rise < -0.8 || rise > 0.5);
  if (steep !== undefined) tell(`is too steep ${steep} metres down the way`);
  const low = where(({ x, y, z, far }) =>
    all.some(
      (over) =>
        Math.abs(over.far - far) > wide * 4 &&
        over.y >= y &&
        over.y - thick - y < (rope ? 0.3 : HEADS) &&
        Math.hypot(over.x - x, over.z - z) < wide * 2,
    ),
  );
  if (low !== undefined) tell(`leaves no room for a head ${low} metres down the way, below another part of it`);
  for (const [n, [px, pz, r]] of plots.entries())
    if (all.some(({ x, z }) => Math.hypot(x - px, z - pz) < r + wide)) tell(`leads across plot ${n + 1}`);
  const wet = where(
    ({ x, y, z }) =>
      ground.inside([x, z]) < 0 &&
      y - thick < MASTS &&
      !sea.solid.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) + wide <= r),
  );
  if (wet !== undefined) tell(`is in the way of every boat ${wet} metres down the way, and "solid" says nothing of it`);
  if (rope) {
    const drags = where(({ x, y, z, far }) => {
      const above = y - thick - ground.high([x, z]);
      return above < (far > NEAR && far < long - NEAR ? ABOVE : 0);
    });
    if (drags !== undefined) tell(`touches the ground ${drags} metres down the way`);
    // Whoever swings out to a side is higher up there.
    const up = art.hang - Math.sqrt(art.hang ** 2 - sideOf(art) ** 2);
    const hits = where(({ x, y, z }) =>
      ground.solid.some(({ x: a, z: b, r, high = Number.POSITIVE_INFINITY }) => {
        const past = Math.hypot(x - a, z - b) - r;
        return r >= THICK && past < wide && high > y - thick + (past > WIDTH ? up : 0);
      }),
    );
    if (hits !== undefined) tell(`runs into a trunk ${hits} metres down the way`);
  } else {
    const high = all.find(({ x, y, z, far }) => {
      const above = y - ground.high([x, z]);
      return far >= long - art.open && (above > STEPS || above < 0);
    });
    if (high) tell(`has no rims ${high.far} metres down the way, and the ground is not on a level with it there`);
  }

  const { idle, bells, first, fast } = tryOut(art, course);
  const slow = [idle, bells, first, fast].find(({ crept }) => crept > PUSHES);
  if (slow) tell(`is too flat ${Math.round(slow.where)} metres down the way: one has to push`);
  const silent = ({ rung }: typeof bells) => art.bells.flatMap(({ at }, n) => (rung.includes(n) ? [] : [at]));
  if (silent(bells).length)
    tell(`nobody rings all of its bells on one ride: the one at ${silent(bells).join(' and at ')} is left`);
  else if (silent(first).length)
    tell(
      `whoever does not know the way sees a bell ${LATE} seconds before it at best, and misses the one at ${silent(first).join(' and at ')}`,
    );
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
  const { gallery, kitchen, outdoors, sea, ...tables } = before.content;
  const gone = (what: string, old: readonly string[], now: readonly string[]) => {
    for (const id of old) if (!now.includes(id)) out.push(`${what}: "${id}" is gone`);
  };
  for (const what of Object.keys(tables) as (keyof typeof tables)[])
    gone(what, Object.keys(before.content[what]), Object.keys(after.content[what]));
  const ids = (list: readonly { id: string }[]) => list.map(({ id }) => id);
  gone('haunts', ids(gallery.haunts), ids(after.content.gallery.haunts));
  gone('creatures', ids(gallery.creatures), ids(after.content.gallery.creatures));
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
    const { kind, path, line } = slide;
    const own = slide.kind === 'rope' ? [slide.sags, slide.hang, slide.gusts] : [slide.wide, slide.rim, slide.gloss];
    return JSON.stringify([kind, path, line, own, slide.bells.map(({ at, side }) => [at, side])]);
  };
  for (const [id, old] of Object.entries(before.art.slides))
    if (after.art.slides[id] && ridden(old) !== ridden(after.art.slides[id]))
      out.push(`slide ${id} leads another way, and the times on its board are from the old one`);
  return out;
}
