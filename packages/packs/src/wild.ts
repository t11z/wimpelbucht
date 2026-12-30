import { type Additions, type IslandContent, type Way, wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { GAP } from './aloft.ts';
import { degrees, type Move, movesSchema, pointSchema, shapesSchema, type Thing } from './art.ts';
import { extentOf, fills, skinsOf } from './extent.ts';
import type { Footing } from './ground.ts';
import { besideHaunt, isPerch, PORTRAIT, seatOn } from './haunts.ts';
import type { IslandArt, Spot, Stand } from './island.ts';

/*
 * Whoever lives in the wild on the islands of a pack: what they look like, what stands where they turn up, and what is wrong
 * with either of them. All of them are guests. Nobody is caught, and nobody ends up in a pot.
 */

/* ------------------------------------------------------------------ what they look like */

/** How somebody comes along, and goes away again. */
export const GOES = ['fly', 'hop', 'walk'] as const;

/**
 * Everybody stands on the ground and looks to the front. Sooner or later they sit on the hand of a child, so all of them are
 * about as big as a loaf of bread, whatever they are in the books.
 */
export const creatureArtSchema = shapesSchema.extend({
  moves: movesSchema.optional(),
  goes: z.enum(GOES),
  /** From where one sees them on their portrait, in degrees: how far to the side, how far from above, and how crooked. */
  pose: z.tuple([degrees, degrees, degrees]).default([25, 10, 0]),
});
export type CreatureArt = z.infer<typeof creatureArtSchema>;

/** What stands in every place of that kind, and where on it somebody is. */
export const hauntArtSchema = z.strictObject({
  thing: wordSchema,
  /** Where they sit, or come out of it, or where the water is, in the frame of the thing. */
  at: pointSchema,
  /** The two colours behind the portraits of whoever is at home there. */
  wash: z.tuple([wordSchema, wordSchema]),
});
export type HauntArt = z.infer<typeof hauntArtSchema>;

/* ------------------------------------------------------------------ what is wrong with them */

/** So large somebody is at least and at most, on their longest side. Metres. */
const [LEAST, MOST] = [0.12, 0.65];
const two = (v: number) => Number(v.toFixed(2));
const doing = (moves: readonly Move[] | undefined, what: Move['does']) => moves?.some(({ does }) => does === what);

/** One sentence for everything that is wrong with somebody. sings: whether there is a song to be heard. */
export function checkCreature({ parts, moves, goes }: CreatureArt, sings: boolean): string[] {
  const { low, high } = extentOf(skinsOf(parts));
  const long = Math.max(...low.map((v, n) => (high[n] as number) - v));
  const [flies, beats] = [goes === 'fly', doing(moves, 'flap')];
  return [
    ...(long < LEAST || long > MOST ? [`is ${two(long)} m long, and everybody is between ${LEAST} and ${MOST} m`] : []),
    ...(Math.abs(low[1]) > GAP ? [`stands ${two(low[1])} m above the ground instead of on it`] : []),
    ...(flies && !beats ? ['flies, and has no wings that beat'] : []),
    ...(beats && !flies ? ['has wings that beat, and never flies'] : []),
    ...(sings && !doing(moves, 'speak') ? ['sings, and does not open their mouth for it'] : []),
  ];
}

/** Right below somebody there is something to sit on, and above them there is room. */
const UNDER = [-0.05, -0.03, -0.015];
const ABOVE = [0.06, 0.14, 0.22, 0.3];
/** The same for what stands where they turn up. */
export function checkHaunt({ at: [x, y, z] }: HauntArt, thing: Pick<Thing, 'parts' | 'moves'>, way: Way): string[] {
  const inIt = fills(skinsOf(thing.parts));
  const lid = doing(thing.moves, 'part');
  const sits = way === 'still' || way === 'sing';
  return [
    ...(sits && !UNDER.some((up) => inIt([x, y + up, z])) ? ['has nothing to sit on where somebody turns up'] : []),
    ...(sits && ABOVE.some((up) => inIt([x, y + up, z])) ? ['has no room for whoever turns up there'] : []),
    ...(way === 'knock' && !lid ? ['somebody knocks from the inside, and has no lid that opens'] : []),
    ...(way !== 'knock' && lid ? ['has a lid that opens, and nobody ever knocks there'] : []),
  ];
}

/** Whoever stands there gets that close to them, and does not have to climb or to kneel for it. Metres. */
const [NEAR, FAR] = [0.3, 2.4];
const [DEEP, HIGH] = [-1.3, 2.2];
/** A portrait hangs so high above whoever looks at it, and one gets that close. */
const [FOOT, HEAD] = [0.5, 2.7];
const BEFORE = [0.7, 1.1, 1.5];

interface Around {
  haunts: Readonly<Record<string, HauntArt>>;
  gallery: Additions['gallery'];
  ground: Pick<Footing, 'inside' | 'high'>;
}
/** Whether one gets to everybody who turns up on an island, and sees their portraits afterwards. */
export function checkHaunts(
  art: Pick<IslandArt, 'haunts' | 'portraits'>,
  { haunts, gallery, ground }: Around,
): string[] {
  const out: string[] = [];
  for (const [id, places] of Object.entries(art.haunts)) {
    const own = haunts[id];
    for (const [n, place] of places.entries()) {
      const tell = (problem: string) => void out.push(`${id} ${n + 1} ${problem}`);
      if (!isPerch(place)) {
        if (own) tell('needs a height, a direction and a place to stand, because something stands there');
        continue;
      }
      const spot = besideHaunt(place);
      if (ground.inside(spot) < 0) continue;
      const [x, y, z] = own ? seatOn(place, own.at) : place.at;
      const [far, up] = [Math.hypot(x - spot[0], z - spot[1]), y - ground.high(spot)];
      if (far < NEAR || far > FAR)
        tell(`is ${two(far)} m away from whoever stands there, between ${NEAR} and ${FAR} is right`);
      if (up < DEEP || up > HIGH)
        tell(`is ${two(up)} m above whoever stands there, between ${DEEP} and ${HIGH} is right`);
    }
  }
  const hung = Object.entries(art.portraits);
  for (const [n, [id, { at, turn }]] of hung.entries()) {
    const tell = (problem: string) => void out.push(`the portrait of "${id}" ${problem}`);
    if (!gallery.creatures.some((one) => one.id === id))
      tell('hangs there, and nobody of that name comes with this pack');
    const from = BEFORE.map((far) => seatOn({ at, turn }, [0, 0, far])).map(([x, , z]): Spot => [x, z]);
    const spot = from.find((one) => ground.inside(one) >= 0);
    if (!spot) tell('has no ground in front of it to stand on');
    else {
      const up = at[1] - ground.high(spot);
      if (up < FOOT || up > HEAD) tell(`hangs ${two(up)} m above the ground, between ${FOOT} and ${HEAD} is right`);
    }
    const [wide, high] = PORTRAIT;
    const other = hung.slice(0, n).find(
      ([
        ,
        {
          at: [x, y, z],
        },
      ]) => Math.abs(y - at[1]) < high && Math.hypot(x - at[0], z - at[2]) < wide,
    );
    if (other) tell(`covers that of "${other[0]}"`);
  }
  return out;
}

/** What stands in the places of an island where somebody turns up, as things like all others there. */
export const perchesOn = (
  { haunts }: Pick<IslandArt, 'haunts'>,
  all: Readonly<Record<string, HauntArt>>,
  { level }: Pick<Footing, 'level'>,
): Stand[] =>
  Object.entries(haunts).flatMap(([id, places]) =>
    places.flatMap((place) => {
      const own = all[id];
      if (!own || !isPerch(place)) return [];
      const [x, y, z] = place.at;
      return [{ thing: own.thing, at: [x, z] as Spot, turn: place.turn, above: y - level([x, z]) }];
    }),
  );
/** Where one has to get to for all of that. */
export const goalsIn = ({ haunts }: Pick<IslandArt, 'haunts'>): [string, Spot][] =>
  Object.entries(haunts).flatMap(([id, places]) =>
    places.flatMap((place, n): [string, Spot][] => (isPerch(place) ? [[`${id} ${n + 1}`, place.stand]] : [])),
  );

/** Everybody a pack brings along can be met on one of its islands, and has their portrait there. */
export function checkGuests(
  { gallery, islands }: Pick<Additions, 'gallery' | 'islands'>,
  art: Readonly<Record<string, IslandArt>>,
): string[] {
  const all = Object.values(islands) as IslandContent[];
  return [
    ...gallery.haunts.flatMap(({ id }) =>
      all.some((island) => island.haunts[id]) ? [] : [`there is no "${id}" on any island of this pack`],
    ),
    ...gallery.creatures.flatMap(({ id }) => {
      const places = Object.values(art).filter(({ portraits }) => portraits[id]).length;
      return places === 1
        ? []
        : [`the portrait of "${id}" has ${places} places on the islands of this pack, and needs one`];
    }),
  ];
}
