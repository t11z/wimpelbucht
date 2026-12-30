import { z } from 'zod';
import { apply } from './apply.ts';
import { contentsOf } from './belongings.ts';
import type { Catalogue } from './catalogue.ts';
import { creatureOf } from './gallery.ts';
import { plantOf } from './garden.ts';
import { unpack } from './house/share.ts';
import { pieceOf } from './outdoors.ts';
import { renew } from './renew.ts';
import { wordSchema } from './schemas.ts';
import { slideOf } from './slide.ts';
import type { World } from './world.ts';
import { PHASES } from './year.ts';

/*
 * A world that somebody brings along: they have played alone, and now their bay moves in with the household. The rules
 * trust every world they are given, so one that has been out of their hands is looked at from all sides first.
 */

const word = z
  .string()
  .regex(/^[^<>&]{1,120}$/)
  .refine((text) => !(text in {}), 'is a reserved word');
const words = z.array(word).max(5000);
const whole = z.int().min(0).max(9_999_999);
const table = <T extends z.ZodType>(value: T) => z.record(word, value);
const numbered = <T extends z.ZodType>(value: T) => z.record(z.string().regex(/^\d{1,4}$/), value);
const stock = table(whole);
/** A house as a short text. */
const house = z.string().max(20_000);
/** Metres of an island. */
const at = z.string().regex(/^-?\d{1,4},-?\d{1,4}$/);

const playerSchema = z.strictObject({
  lot: whole,
  present: z.boolean(),
  asleep: z.boolean(),
  resting: z.enum(PHASES).nullable(),
  at: word,
  voyage: z
    .strictObject({
      crew: word.nullable(),
      chat: word.nullable(),
      finds: words,
      encounter: word.nullable(),
      met: words,
      tow: stock,
    })
    .nullable(),
  crew: word.nullable(),
  guests: words,
  trips: whole,
  heard: words,
  hold: stock,
  hand: word.nullable(),
  crates: whole,
  stars: whole,
  owned: words,
  lived: table(words),
  pennants: words,
  routes: words,
  feats: words,
  house,
  drawing: house.nullable(),
  used: table(
    z.strictObject({
      holds: numbered(z.strictObject({ good: word, count: whole })).exactOptional(),
      off: z.literal(true).exactOptional(),
      watered: whole.exactOptional(),
    }),
  ),
  garden: z.strictObject({
    beds: numbered(
      z.strictObject({
        plant: word,
        colour: word.nullable(),
        grown: whole,
        known: z.boolean().exactOptional(),
        wet: z.literal(true).exactOptional(),
      }),
    ),
    wet: z.boolean(),
  }),
  shown: words,
  cooked: words,
  recipes: words,
  sitters: words,
  portraits: words,
  read: words,
  quests: table(z.strictObject({ step: whole, since: whole, met: words, notes: words })),
  presents: table(words),
  slides: table(z.strictObject({ time: whole, bells: whole })),
  cases: table(z.strictObject({ solved: whole, day: whole })),
  visited: words,
  caught: whole,
  met: z.boolean(),
  greeted: words,
  gave: words,
});

const useSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('field'),
    crop: word.nullable(),
    grown: z.number().min(0).max(9999),
    tended: z.number().min(0).max(9999),
    wet: z.array(whole).max(50),
    fed: z.boolean(),
    reaped: z.array(whole).max(50).exactOptional(),
  }),
  z.strictObject({ kind: z.literal('workshop'), craft: word, made: whole }),
  z.strictObject({ kind: z.literal('home'), house, who: word.nullable() }),
]);

const islandSchema = z.strictObject({
  store: stock,
  plots: z.array(z.strictObject({ owner: word.nullable(), use: useSchema.nullable() })).max(200),
  outdoors: z.strictObject({
    paving: z.record(at, word),
    pieces: z.record(
      at,
      z.strictObject({
        what: word,
        turn: whole,
        tone: word.nullable(),
        flower: word.nullable(),
        off: z.literal(true).exactOptional(),
      }),
    ),
    pleased: words,
  }),
  picked: table(numbered(whole)),
  traded: stock,
  list: whole,
  given: table(stock),
  pot: word.nullable(),
  traces: words,
  law: z
    .strictObject({
      id: word,
      since: whole,
      won: z.tuple([whole, whole]).exactOptional(),
      next: z.tuple([word, word]),
      votes: table(word),
      asked: words,
    })
    .exactOptional(),
});

/** More packs than this no world has got. */
const PACKS = 100;

export const worldSchema: z.ZodType<World> = z.strictObject({
  format: z.literal(1),
  seed: z.int(),
  day: whole.min(1),
  time: whole,
  packs: z.array(wordSchema).max(PACKS),
  jars: table(z.strictObject({ price: whole, stars: stock })),
  charts: table(stock),
  today: words,
  players: table(playerSchema),
  islands: table(islandSchema),
  shelves: table(z.array(z.strictObject({ good: word, by: word, day: whole })).max(5000)),
  feasts: table(
    z.strictObject({
      given: table(stock),
      ready: whole.nullable(),
      joined: words,
      held: z.int(),
      colours: words,
    }),
  ),
});

/** Names in the world that the content does not know. A later version of the game may know them. */
function strangers(content: Catalogue, { islands, players, shelves }: World): string[] {
  const out: string[] = [];
  const look = (names: Iterable<string | null>, isKnown: (name: string) => unknown) => {
    for (const name of names) if (name !== null && !isKnown(name)) out.push(name);
  };
  const within = (known: object) => (name: string) => Object.hasOwn(known, name);
  const isGood = within(content.goods);
  look(Object.keys(islands), within(content.islands));
  for (const { store, plots, outdoors, pot } of Object.values(islands)) {
    look(Object.keys(store), isGood);
    look([pot], (dish) => content.kitchen.dishes.some(({ id }) => id === dish));
    look(Object.values(outdoors.paving), (id) => content.outdoors.paving.some((paving) => paving.id === id));
    look(
      Object.values(outdoors.pieces).map(({ what }) => what),
      (id) => pieceOf(content, id),
    );
    for (const { use } of plots) {
      if (use?.kind === 'field') look([use.crop], within(content.crops));
      if (use?.kind === 'workshop') look([use.craft], within(content.crafts));
      if (use?.kind === 'home') look([use.who], within(content.cast));
    }
  }
  for (const player of Object.values(players)) {
    look([player.at], within(content.islands));
    look([player.hand, ...Object.keys(player.hold), ...Object.keys(player.voyage?.tow ?? {})], isGood);
    look(
      Object.values(player.used).flatMap((used) => Object.keys(contentsOf(used))),
      isGood,
    );
    look(
      Object.values(player.garden.beds).map(({ plant }) => plant),
      (id) => plantOf(content, id),
    );
    look([...player.sitters, ...player.portraits], (id) => creatureOf(content, id));
    look(Object.keys(player.quests), within(content.quests));
    look(Object.keys(player.slides), (id) => slideOf(content, id));
    look(Object.keys(player.cases), within(content.islands));
  }
  look(
    Object.values(shelves).flatMap((shelf) => shelf.map(({ good }) => good)),
    isGood,
  );
  return out;
}

/** Everybody has a house that can stand, and a lot of their own to put it on. */
function isSettled({ islands, start }: Catalogue, { players }: World): boolean {
  const lots = islands[start.home]?.map?.lots.length ?? 0;
  const all = Object.values(players);
  return (
    all.length > 0 &&
    new Set(all.map(({ lot }) => lot)).size === all.length &&
    all.every(({ lot, house }) => lot < lots && unpack(house)?.flaws().length === 0)
  );
}

/** Whoever is out in the boat of somebody else is so together with them, and in no second one. */
function isTogether({ players }: World): boolean {
  const all = Object.values(players).flatMap(({ guests }) => guests);
  return (
    new Set(all).size === all.length &&
    all.every((id) => Object.hasOwn(players, id) && players[id]?.voyage && !players[id].guests.length)
  );
}

/**
 * The packs that a world needs which somebody has brought along. Whoever opens the box has to know them before anything
 * else, because without them half of what is in there means nothing. Null if this is no world.
 */
export function packsOf(saved: unknown): string[] | null {
  // Before there were any, no world said so.
  const parsed = z.object({ packs: z.array(wordSchema).max(PACKS).default([]) }).safeParse(saved);
  return parsed.success ? parsed.data.packs : null;
}

export type Brought = { ok: true; world: World } | { ok: false; why: 'broken' | 'strange' };

/**
 * The world somebody has brought along, ready to go on: brought up to date, and with nobody in it yet. content: that of
 * the game with the packs of this world. broken: these rules have never made such a world. strange: something in it is
 * not known here, so it may come from a later version.
 */
export function unboxed(content: Catalogue, saved: unknown): Brought {
  try {
    const world = worldSchema.parse(renew(content, saved as World));
    for (const player of Object.values(world.players)) {
      Object.assign(player, { present: false, asleep: false, resting: null });
      if (!player.voyage) player.guests = [];
    }
    if (strangers(content, world).length) return { ok: false, why: 'strange' };
    if (!isSettled(content, world) || !isTogether(world)) return { ok: false, why: 'broken' };
    // One evening and one night in it, just to see. What does not work out would come to light now.
    let trial = world;
    for (const by of Object.keys(world.players))
      for (const action of [{ do: 'come' }, { do: 'sleep' }] as const) {
        const outcome = apply(content, trial, by, action);
        if (outcome.ok) trial = outcome.world;
      }
    return { ok: true, world };
  } catch {
    return { ok: false, why: 'broken' };
  }
}
