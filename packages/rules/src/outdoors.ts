/*
 * What is put up out of doors: paths, fences, lanterns, benches and more. None of it makes anything, so it
 * takes no plot, and all of it comes back when it is taken away. The map of an island says metre by metre
 * where there is room. Its ways stay free: paving may lie on them, but nothing may stand there, so everybody
 * always gets to every door.
 */
import type { ActionOf } from './actions.ts';
import { inSeason, skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { flowerOf } from './garden.ts';
import { N } from './house/plan.ts';
import { R } from './house/shape.ts';
import { unpack } from './house/share.ts';
import { homeNow, homeOf } from './people.ts';
import type { IslandMap, PieceContent } from './schemas.ts';
import { type Stock, sum, times } from './stock.ts';
import { ashore, bring, demand, earnStars, pay, type Reason, type Turn } from './turn.ts';
import type { Island, Outdoors, Piece, Player, World } from './world.ts';

/* ------------------------------------------------------------------ the ground */

export type Metre = readonly [x: number, z: number];
type Land = (x: number, z: number) => Ground;
const KINDS = { '.': 'meadow', '~': 'sand', '+': 'way', '^': 'lot', '#': null } as const;
export type Ground = 'meadow' | 'sand' | 'way' | 'lot' | 'house' | null;

export const metre = (x: number, z: number): string => `${x},${z}`;
export const placeOf = (key: string): Metre => {
  const [x = 0, z = 0] = key.split(',').map(Number);
  return [x, z];
};

export const groundAt = (map: IslandMap | undefined, x: number, z: number): Ground =>
  KINDS[(map?.rows[z - map.z]?.[x - map.x] ?? '#') as keyof typeof KINDS];

/** Around every house so much stays free that one gets out of any door it may have. */
const APRON = 1;
/**
 * The ground as it is now. A lot is a meadow until somebody moves in. Then there is a house on it, and one gets out
 * of its doors, and in front of the house there is a garden.
 */
export function landOf(content: Catalogue, world: World, at: string): Land {
  const { map } = content.islands[at] ?? {};
  const homes = Object.values(world.players).flatMap(({ house, lot }) => {
    const place = map?.lots[lot];
    return place ? [{ house, place }] : [];
  });
  const rooms = homes.flatMap(({ house, place }) =>
    (unpack(house)?.rooms() ?? [])
      .filter(([, , j]) => j === 0)
      .map(([i, k]) => [place.x + (i + 0.5 - N / 2) * R, place.z + (k + 0.5 - N / 2) * R]),
  );
  const within = (x: number, z: number, more: number) =>
    rooms.some(([u = 0, v = 0]) => Math.max(Math.abs(x + 0.5 - u), Math.abs(z + 0.5 - v)) < R / 2 + 0.5 + more);
  const { garden } = map ?? {};
  const planted = (x: number, z: number) =>
    garden !== undefined &&
    homes.some(
      ({ place }) =>
        Math.abs(x + 0.5 - place.x - garden.x) < garden.wide && Math.abs(z + 0.5 - place.z - garden.z) < garden.deep,
    );
  return (x, z) => {
    if (planted(x, z)) return null;
    const ground = groundAt(map, x, z);
    if (ground !== 'lot') return ground;
    return within(x, z, -0.3) ? 'house' : within(x, z, APRON - 0.3) ? 'way' : 'meadow';
  };
}

/** Can something lie there? */
const isGround = (ground: Ground): boolean => ground !== null && ground !== 'house';

/** Residents are pleased with whatever is no further than this from their door, in metres. */
export const NEAR = 7;

/* ------------------------------------------------------------------ what can be put up */

export const pieceOf = ({ outdoors }: Catalogue, id: string): PieceContent | undefined =>
  outdoors.pieces.find((piece) => piece.id === id);
export const pavingOf = ({ outdoors }: Catalogue, id: string) => outdoors.paving.find((paving) => paving.id === id);

/** The ware one has to buy first, if there is one for this piece. */
export const drawingOf = ({ shop }: Catalogue, id: string) => Object.values(shop).find(({ draws }) => draws === id);
export const canDraw = (content: Catalogue, { owned }: Player, id: string): boolean => {
  const ware = drawingOf(content, id);
  return !ware || owned.includes(ware.id);
};

/** All that was put into a piece, and comes back in the end. */
export const costOf = ({ cost }: PieceContent, flower: string | null): Stock =>
  flower === null ? cost : sum(cost, { [flower]: 1 });

/** Every metre a piece stands on. */
export function metresOf({ size: [w, d] }: PieceContent, turn: number, x: number, z: number): Metre[] {
  const [wide, deep] = turn % 2 ? [d, w] : [w, d];
  return Array.from({ length: wide * deep }, (_, n): Metre => [x + (n % wide), z + Math.floor(n / wide)]);
}

/** Every metre that is taken, and by which piece. */
export function takenBy(content: Catalogue, { pieces }: Outdoors): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, { what, turn }] of Object.entries(pieces)) {
    const piece = pieceOf(content, what);
    if (piece) for (const [x, z] of metresOf(piece, turn, ...placeOf(key))) out.set(metre(x, z), key);
  }
  return out;
}

/** Why a piece cannot stand somewhere, or null. ignore: the piece that is about to move there, by its place. */
export function whyNotThere(
  content: Catalogue,
  world: World,
  at: string,
  { what, turn }: Pick<Piece, 'what' | 'turn'>,
  [x, z]: Metre,
  { ignore = null, taken, land }: { ignore?: string | null; taken?: Map<string, string>; land?: Land } = {},
): Reason | null {
  const piece = pieceOf(content, what);
  const outdoors = world.islands[at]?.outdoors;
  if (!piece || !outdoors) return 'unknown';
  const full = taken ?? takenBy(content, outdoors);
  const ground = land ?? landOf(content, world, at);
  for (const [u, v] of metresOf(piece, turn, x, z)) {
    const kind = ground(u, v);
    if (kind === 'way' || kind === 'house') return kind;
    if (kind === null || (piece.on && kind !== piece.on)) return 'ground';
    const by = full.get(metre(u, v));
    if (by !== undefined && by !== ignore) return 'taken';
  }
  return null;
}

/* ------------------------------------------------------------------ doing it */

/** At home everybody may put something up. Elsewhere one's own pennant has to be there first. */
function openAir(turn: Turn) {
  const here = ashore(turn);
  demand(here.about.map, 'unknown');
  demand(here.id === turn.content.start.home || turn.player.pennants.includes(here.id), 'pennant');
  return here;
}
const allow = (reason: Reason | null): void => demand(reason === null, reason ?? 'unknown');

export function put(turn: Turn, { what, x, z, turn: round, tone, flower }: ActionOf<'put'>): void {
  const { id, island } = openAir(turn);
  const { content, world, player } = turn;
  const piece = pieceOf(content, what);
  demand(piece, 'unknown');
  demand(tone === null || piece.tones, 'unknown');
  demand(piece.flower ? flower !== null && flowerOf(content, flower) : flower === null, 'flower');
  demand(canDraw(content, player, what), 'drawing');
  demand(inSeason(piece.seasons, skyOver(content, world, id).season), 'season');
  demand(Object.keys(island.outdoors.pieces).length < content.outdoors.most.pieces, 'enough');
  allow(whyNotThere(content, world, id, { what, turn: round }, [x, z]));
  pay(turn, costOf(piece, flower));
  island.outdoors.pieces[metre(x, z)] = { what, turn: round, tone, flower };
  please(turn, island);
}

/** Moves a piece, turns it or paints it. That costs nothing. */
export function adjust(turn: Turn, { x, z, to, turn: round, tone }: ActionOf<'adjust'>): void {
  const { id, island } = openAir(turn);
  const { content, world } = turn;
  const { pieces } = island.outdoors;
  const from = metre(x, z);
  const piece = pieces[from];
  demand(piece, 'empty');
  demand(tone === null || pieceOf(content, piece.what)?.tones, 'unknown');
  allow(whyNotThere(content, world, id, { what: piece.what, turn: round }, to, { ignore: from }));
  delete pieces[from];
  pieces[metre(...to)] = { ...piece, turn: round, tone };
  please(turn, island);
}

/** Puts out a lantern, or lights it again. Whoever is there may do that, and all the others see it. */
export function flick(turn: Turn, { x, z }: ActionOf<'flick'>): void {
  const { pieces } = ashore(turn).island.outdoors;
  const at = metre(x, z);
  const piece = pieces[at];
  demand(piece, 'empty');
  demand(pieceOf(turn.content, piece.what)?.lights, 'unknown');
  const { off, ...lit } = piece;
  pieces[at] = off ? lit : { ...lit, off: true };
}

export function lift(turn: Turn, { x, z }: ActionOf<'lift'>): void {
  const { island } = openAir(turn);
  const { pieces } = island.outdoors;
  const gone = pieces[metre(x, z)];
  demand(gone, 'empty');
  delete pieces[metre(x, z)];
  const piece = pieceOf(turn.content, gone.what);
  if (piece) bring(turn, costOf(piece, gone.flower));
}

/** Paves several metres at once. What lay there before comes back. */
export function pave(turn: Turn, { what, metres }: ActionOf<'pave'>): void {
  const { id, island } = openAir(turn);
  const { content, world } = turn;
  const { paving } = island.outdoors;
  const land = landOf(content, world, id);
  const kind = pavingOf(content, what);
  demand(kind, 'unknown');
  const fresh = [...new Set(metres.map(([x, z]) => metre(x, z)))].filter((key) => paving[key] !== what);
  demand(fresh.length, 'taken');
  for (const key of fresh) {
    const kind = land(...placeOf(key));
    demand(kind !== 'house', 'house');
    demand(kind !== null, 'ground');
  }
  const back = fresh.flatMap((key): Stock[] => {
    const before = paving[key];
    return before === undefined ? [] : [pavingOf(content, before)?.cost ?? {}];
  });
  demand(Object.keys(paving).length + fresh.length - back.length <= content.outdoors.most.paving, 'enough');
  pay(turn, times(kind.cost, fresh.length));
  bring(turn, sum(...back));
  for (const key of fresh) paving[key] = what;
  please(turn, island);
}

export function bare(turn: Turn, { metres }: ActionOf<'bare'>): void {
  const { island } = openAir(turn);
  const { paving } = island.outdoors;
  const back: Stock[] = [];
  for (const [x, z] of metres) {
    const what = paving[metre(x, z)];
    if (what === undefined) continue;
    back.push(pavingOf(turn.content, what)?.cost ?? {});
    delete paving[metre(x, z)];
  }
  demand(back.length, 'empty');
  bring(turn, sum(...back));
}

/** Somebody moves in or a house grows, and whatever stood there goes back into the store. */
export function makeWay(turn: Turn, id: string, island: Island): void {
  const { content, world } = turn;
  const { outdoors } = island;
  const land = landOf(content, world, id);
  const back: Stock[] = [];
  for (const [key, { what, turn: round, flower }] of Object.entries(outdoors.pieces)) {
    const piece = pieceOf(content, what);
    const [x, z] = placeOf(key);
    if (!piece || metresOf(piece, round, x, z).every(([u, v]) => ['meadow', 'sand'].includes(land(u, v) ?? '')))
      continue;
    delete outdoors.pieces[key];
    back.push(costOf(piece, flower));
  }
  for (const [key, what] of Object.entries(outdoors.paving)) {
    if (isGround(land(...placeOf(key)))) continue;
    delete outdoors.paving[key];
    back.push(pavingOf(content, what)?.cost ?? {});
  }
  bring(turn, sum(...back));
}

/** The same island without whatever could not stand or lie there any more. All of it is in the store. */
export function tidied(content: Catalogue, world: World, id: string, island: Island): Island {
  const { paving, pieces } = island.outdoors;
  if (!Object.keys(paving).length && !Object.keys(pieces).length) return island;
  const land = landOf(content, world, id);
  const back: Stock[] = [];
  const kept = <T>(table: Record<string, T>, stays: (key: string, one: T) => boolean, worth: (one: T) => Stock) =>
    Object.fromEntries(
      Object.entries(table).filter(([key, one]) => {
        const good = stays(key, one);
        if (!good) back.push(worth(one));
        return good;
      }),
    );
  const outdoors = {
    ...island.outdoors,
    pieces: kept(
      pieces,
      (key, one) =>
        whyNotThere(content, world, id, one, placeOf(key), { ignore: key, taken: new Map(), land }) === null,
      ({ what, flower }) => {
        const piece = pieceOf(content, what);
        return piece ? costOf(piece, flower) : {};
      },
    ),
    paving: kept(
      paving,
      (key, what) => pavingOf(content, what) !== undefined && isGround(land(...placeOf(key))),
      (what) => pavingOf(content, what)?.cost ?? {},
    ),
  };
  return { ...island, outdoors, store: sum(island.store, ...back) };
}

/* ------------------------------------------------------------------ what comes of it */

/** How much of something there is near a door. */
export function countNear(
  content: Catalogue,
  { paving, pieces }: Outdoors,
  door: { x: number; z: number },
  what: string,
) {
  const isNear = (x: number, z: number) => Math.hypot(x - door.x - 0.5, z - door.z - 0.5) <= NEAR;
  const paved = Object.entries(paving).filter(([key, kind]) => {
    const [x, z] = placeOf(key);
    return kind === what && isNear(x + 0.5, z + 0.5);
  });
  const standing = Object.entries(pieces).filter(([key, one]) => {
    const [w, d] = pieceOf(content, one.what)?.size ?? [1, 1];
    const [x, z] = placeOf(key);
    return one.what === what && (one.turn % 2 ? isNear(x + d / 2, z + w / 2) : isNear(x + w / 2, z + d / 2));
  });
  return paved.length + standing.length;
}

/** Residents of an island who still wish for something near their door. */
export const wishesOn = (content: Catalogue, world: World, at: string) =>
  Object.entries(content.islands[at]?.map?.doors ?? {}).flatMap(([who, door]) => {
    const wish = homeOf(content, world, who)?.island === at ? homeNow(content, world, who)?.yard : undefined;
    return wish && !world.islands[at]?.outdoors.pleased.includes(who) ? [{ who, door, ...wish }] : [];
  });

/** Somebody may have been waiting for just that. It counts once, and what stands there may move on afterwards. */
function please(turn: Turn, { outdoors }: Island): void {
  const { content, world, player, by, news } = turn;
  for (const { who, door, what, count, stars } of wishesOn(content, world, player.at)) {
    if (countNear(content, outdoors, door, what) < count) continue;
    outdoors.pleased.push(who);
    news.push({ what: 'pleased', who, island: player.at });
    earnStars(turn, by, stars);
  }
}

/** Snowmen melt once the winter is over, and the rain washes the sand away. Nothing was paid for them. */
export function fade({ content, world }: Turn, id: string, { outdoors }: Island): void {
  const { season, weather } = skyOver(content, world, id);
  for (const [key, { what }] of Object.entries(outdoors.pieces)) {
    const piece = pieceOf(content, what);
    if (!piece || (inSeason(piece.seasons, season) && !(piece.washes && weather === 'rain'))) continue;
    delete outdoors.pieces[key];
  }
}
