import { z } from 'zod';
import { COVERS, ROOFINGS, WALLS, WINDOWS } from './house/looks.ts';
import { FURNITURE_IDS } from './house/things.ts';
import { PHASES, SEASONS, WEATHERS } from './year.ts';

/*
 * The shape of everything the game ships as data instead of code. A quest or an island from
 * somebody else is data as well: it is checked against these schemas and can never run anything.
 */

/** German comes first. A language is added here once a complete translation exists. */
export const LANGUAGES = ['de'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Letters in one speech bubble, and in one answer to choose. */
export const BUBBLE_MAX = 110;
export const ANSWER_MAX = 48;
export const MOODS = ['happy', 'thinking', 'caring', 'amazed'] as const;
/** The timbres of the babble voices. */
export const TIMBRES = ['bright', 'warm', 'soft', 'round', 'gruff', 'reedy', 'bubble', 'beep'] as const;

/** Words that every object in JavaScript answers to, such as "constructor", are no names. */
const isFree = (text: string) => !(text in {});
/** A name within one file: a bubble, a note, an order on a list. It has no full stop, because lines are called "begin.1". */
export const wordSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,30}$/)
  .refine(isFree, 'is a reserved word');
/** The name of a thing. What a content pack brings along has the name of the pack in front of its own: "treehouse.rope". */
export const idSchema = z
  .string()
  .regex(/^(?:[a-z][a-z0-9]{1,15}\.)?[a-z][a-z0-9-]{0,30}$/)
  .refine((text) => text.split('.').every(isFree), 'is a reserved word');
const word = wordSchema;
const id = idSchema;
/** Whoever plays. It is a key of the world, so it must not look like a number, or like something every object answers to. */
export const playerIdSchema = z
  .string()
  .regex(/^[A-Za-z_-][A-Za-z0-9_-]{0,30}$/)
  .refine(isFree, 'is a reserved word');
/**
 * Something to read. It is shown on a page and in the attributes of a page, so it must not hold anything that either
 * could take for more than text. Who quotes somebody takes the marks of print: „so“.
 */
export const plainSchema = z
  .string()
  .trim()
  .regex(/^[^<>&"\p{Cc}]*$/u, 'holds markup or a straight quotation mark');
const plain = plainSchema;
const name = plain.min(1).max(40);
const bubble = plain.min(1).max(BUBBLE_MAX);
const count = z.int().min(1).max(999);
const goods = z.record(id, count);
const someGoods = goods.refine((stock) => Object.keys(stock).length > 0, 'names no goods');
const perDay = z.int().min(1).max(50);
/** A metre of an island, counted to the east and to the south of its middle. */
const metre = z.int().min(-200).max(200);
/** A place on the sea chart, in metres to the east and to the south of home. */
const place = z.strictObject({ x: z.int().min(-9999).max(9999), z: z.int().min(-9999).max(9999) });
export type Place = z.infer<typeof place>;
const perLanguage = <T extends z.ZodType>(texts: T) => z.record(z.enum(LANGUAGES), texts);
/** Seasons in which there is something. Left out if there is all year round. */
const seasons = z.array(z.enum(SEASONS)).min(1).max(3).optional();

/* ------------------------------------------------------------------ the calendar */

const hour = z.int().min(0).max(24);
export const calendarSchema = z.strictObject({
  /** Days in one season. Everything else follows from this number. */
  season: z.int().min(2).max(90),
  /** The hour at which everybody wakes up, the hours at which it gets dusk and dark, and the one at which the clock stops. */
  hours: z
    .strictObject({ morning: hour, evening: hour, night: hour, late: hour })
    .refine((h) => h.morning < h.evening && h.evening < h.night && h.night < h.late, 'are not in their order'),
  /** Minutes that something takes. What is not named takes none: talking, planning and building the own house. */
  takes: z.record(id, z.int().min(1).max(600)),
  /** How often each kind of weather comes in a season, as shares. Every season gets its full share of each. */
  weather: z.record(
    z.enum(SEASONS),
    z.partialRecord(z.enum(WEATHERS), z.int().min(1).max(90)).refine((shares) => shares.sun, 'has no sunny day'),
  ),
});
export type Calendar = z.infer<typeof calendarSchema>;

/* ------------------------------------------------------------------ goods and what makes them */

export const goodSchema = z.strictObject({
  id,
  /** How many fit into one crate of a boat. Left out for what goes into a pocket and takes no room. */
  crate: z.int().min(1).max(99).optional(),
  /** How it is eaten. Left out for what nobody should put into their mouth. */
  eaten: z.enum(['bite', 'spoon', 'sip', 'lick']).optional(),
  /**
   * "from" tells where to look for it. Behind the name it makes a sentence: "Schilf wächst im Watt". The name is "many",
   * or "name" for what is counted in bundles, buckets and jars.
   */
  texts: perLanguage(z.strictObject({ one: name, many: name, name: name.optional(), from: plain.min(3).max(60) })),
});
export type Good = z.infer<typeof goodSchema>;

/** Islands on which something grows or works. Left out if it does so everywhere. */
const only = z.array(id).min(1).optional();

export const cropSchema = z.strictObject({
  id,
  only,
  /** Days on which it has to be watered until it is ripe. It waits as long as nobody comes. */
  days: z.int().min(1).max(9),
  gives: someGoods,
  /** What it gives instead if it was fed. */
  fed: someGoods,
  /** What is sown. Left out for what is at hand anyway. It stays in the ground after the harvest. */
  seed: id.optional(),
  texts: perLanguage(z.strictObject({ name })),
});
export type Crop = z.infer<typeof cropSchema>;

export const craftSchema = z.strictObject({
  id,
  only,
  /** What the workshop costs, and what one go takes and gives. */
  cost: someGoods,
  takes: someGoods,
  gives: someGoods,
  /** Goes on one day in one workshop. */
  perDay,
  texts: perLanguage(
    z.strictObject({
      name,
      /** What it makes of what, for whoever has not built one yet. */
      about: bubble,
      /** What one does there once, and until nothing is left. */
      verb: name,
      all: name,
      /** Its name in a sentence: there it is, one goes there, one still needs it, one builds one. */
      calls: z.strictObject({ is: name, to: name, the: name, a: name }),
    }),
  ),
});
export type Craft = z.infer<typeof craftSchema>;

/* ------------------------------------------------------------------ the garden */

const plantSchema = z.strictObject({
  id,
  /** It grows in these seasons and rests in the others. */
  seasons: z.array(z.enum(SEASONS)).min(1).max(4),
  /** What it is planted from, and what one gets back for digging it up. */
  seed: id,
  /** What it bears. Left out for flowers: each of their colours is a good of its own, such as "tulip-red". */
  fruit: someGoods.optional(),
  texts: perLanguage(z.strictObject({ one: name, many: name })),
});
export type Plant = z.infer<typeof plantSchema>;

const colourSchema = z.strictObject({
  id,
  /** For showing it for the first time, once for every kind of flower. */
  stars: z.int().min(1).max(5),
  /** "hint" helps on without giving it away. */
  texts: perLanguage(z.strictObject({ name, hint: bubble })),
});
export type Colour = z.infer<typeof colourSchema>;

export const gardenSchema = z.strictObject({
  /** Who collects the colours. */
  by: id,
  /** Beds in one row, rows at the start, and the most there can ever be. The rows in between are for sale. */
  columns: z.int().min(2).max(12),
  rows: z.int().min(1).max(6),
  most: z.int().min(1).max(6),
  /** So much has to grow until it blooms or bears, and so much of it once more after it was picked. A night brings one, a watered one two. */
  bloom: z.int().min(1).max(20),
  again: z.int().min(1).max(20),
  /** How often a free bed between two flowers of a kind has a seedling in the morning, and how many there are at most. */
  sprouts: z.strictObject({ chance: z.number().min(0).max(1), most: z.int().min(0).max(9) }),
  plants: z.array(plantSchema).min(1).max(60),
  colours: z.array(colourSchema).min(1).max(20),
  /** The colours that come out of a bag of seeds. */
  seeds: z.array(id).min(1),
  /** What comes of two colours. A pair that is not named takes after one of the parents. */
  mixes: z.array(z.strictObject({ of: z.tuple([id, id]), gives: id })),
  /** The colour that comes out of a bucket: it is poured over a flower that has another one. */
  tint: z.strictObject({ of: id, takes: someGoods, gives: id }),
});
export type GardenContent = z.infer<typeof gardenSchema>;

/* ------------------------------------------------------------------ the kitchen */

/** What a recipe can ask for without saying which. "any" takes everything that can go into a pot. */
export const KINDS = ['fruit', 'vegetable'] as const;

const dishSchema = z.strictObject({
  /** The good that comes out of the pot. */
  id,
  /** Three ingredients. Each is a good, one of a kind, or "any". */
  of: z.tuple([id, id, id]),
  /** For cooking it for the first time. */
  stars: z.int().min(1).max(3),
  /** "hint" stands in the book as long as nobody has cooked it, "name" and "note" from then on. */
  texts: perLanguage(z.strictObject({ name, hint: bubble, note: bubble })),
});
export type Dish = z.infer<typeof dishSchema>;

export const kitchenSchema = z.strictObject({
  /** The habit for which everybody sits around the fire. A pot that is put up there is for all of them. */
  fire: id,
  /** What goes into a pot. */
  ingredients: z
    .array(z.strictObject({ id, kind: z.enum(KINDS).optional() }))
    .min(1)
    .max(60),
  /** The pages of the cookbook. Of all dishes that three things fit into, the first one counts. */
  dishes: z.array(dishSchema).min(1).max(120),
});
export type KitchenContent = z.infer<typeof kitchenSchema>;

/* ------------------------------------------------------------------ feasts */

const feastOrderSchema = z.strictObject({
  id,
  /** What counts for it: goods, a flower in any colour by its plant, or "dish" for whatever comes out of a pot. */
  takes: z.array(id).min(1).max(12),
  count,
  texts: perLanguage(z.strictObject({ name, text: bubble })),
});
export type FeastOrder = z.infer<typeof feastOrderSchema>;

/** A feast for everybody on the home island, once a year in its season. */
export const feastSchema = z.strictObject({
  id,
  season: z.enum(SEASONS),
  /** Who hangs up the note, and says a word when it begins. */
  host: id,
  orders: z.array(feastOrderSchema).min(2).max(6),
  /** For everybody who is there. */
  stars: z.int().min(1).max(9),
  gift: someGoods,
  texts: perLanguage(z.strictObject({ name, note: bubble, ready: bubble, begin: bubble, end: bubble })),
});
export type FeastContent = z.infer<typeof feastSchema>;
export const feastsSchema = z.array(feastSchema).max(12);

/* ------------------------------------------------------------------ who can be met, and painted */

/**
 * How one gets to know somebody who lives in the wild: with a biscuit on a string, by holding still until
 * they come, or by knocking. The picture makes something of it, the rules only want to know that it worked.
 */
export const WAYS = ['lure', 'still', 'knock'] as const;
export type Way = (typeof WAYS)[number];

/** A kind of place where somebody may turn up. Islands say which of them they have. */
const hauntSchema = z.strictObject({
  id,
  way: z.enum(WAYS),
  /** There are only as many guests as there are flowers in bloom in the garden. */
  blooms: z.literal(true).optional(),
  texts: perLanguage(z.strictObject({ name })),
});
export type Haunt = z.infer<typeof hauntSchema>;

const creatureSchema = z.strictObject({
  id,
  /** The haunts where they turn up, on every island that has them. */
  at: z.array(id).min(1).max(6),
  seasons,
  /** Times of day and kinds of weather in which they are about. Left out if they do not mind. */
  phases: z.array(z.enum(PHASES)).min(1).max(2).optional(),
  weather: z.array(z.enum(WEATHERS)).min(1).max(5).optional(),
  /** For the portrait. Whoever is worth more turns up less often. */
  stars: z.int().min(1).max(3),
  /** What they bring along as soon as their picture hangs, every time they are met. */
  gives: someGoods,
  texts: perLanguage(z.strictObject({ name, note: bubble })),
});
export type Creature = z.infer<typeof creatureSchema>;

export const gallerySchema = z.strictObject({
  /** Who paints them all. */
  by: id,
  /** After so many portraits it is the player's turn to be painted. */
  you: z.int().min(1).max(99),
  /** Lots for a creature worth one, two and three stars, and for nobody being there. */
  often: z.tuple([count, count, count]),
  nobody: z.int().min(0).max(99),
  haunts: z.array(hauntSchema).min(1).max(30),
  /** The pictures hang in this order. */
  creatures: z.array(creatureSchema).min(1).max(200),
});
export type GalleryContent = z.infer<typeof gallerySchema>;

/* ------------------------------------------------------------------ talks */

const nodeSchema = z.strictObject({
  who: id,
  mood: z.enum(MOODS).optional(),
  /** Where each answer leads. */
  ask: z.array(word).min(2).max(3).optional(),
  /**
   * Where it goes if a note was taken earlier, a quest has left its trace here, or somebody has come to stay. The first that
   * fits counts, else "go".
   */
  noted: z.record(id, word).optional(),
  go: word.optional(),
  /** Remembered for the rest of the quest. */
  note: word.optional(),
  /** The talk breaks off here, and what it was about has not happened. */
  stop: z.literal(true).optional(),
  /** A cue for the stage: a bell, a gust, a leap. The picture knows what to do with it. */
  cue: word.optional(),
});
export type TalkNode = z.infer<typeof nodeSchema>;

/** Bubbles by id. A talk begins with "begin". What is said stands in the texts: "begin", and its answers "begin.1", "begin.2". */
const talkSchema = z.record(word, nodeSchema);
export type Talk = z.infer<typeof talkSchema>;
const linesSchema = z.record(z.string().max(80), bubble);
export type Lines = z.infer<typeof linesSchema>;

/* ------------------------------------------------------------------ islands */

const sourceSchema = z.strictObject({
  id,
  gives: someGoods,
  /** So many of them lie around. */
  spots: z.int().min(1).max(60),
  /** Days until a spot that was picked has something again. */
  every: z.int().min(1).max(9),
  seasons,
  /** On a day with this weather every spot gives twice as much. */
  more: z.enum(WEATHERS).optional(),
  texts: perLanguage(
    z.strictObject({
      /** What the morning says on such a day. */
      more: bubble.optional(),
      /** How the sentence begins that tells where some of it lies, if one would not look for it under this name. */
      alike: plain.min(3).max(60).optional(),
    }),
  ).optional(),
});
export type Source = z.infer<typeof sourceSchema>;

const tradeSchema = z.strictObject({
  id: word,
  /** Who trades, and what they say about it. */
  by: id,
  takes: someGoods,
  gives: someGoods,
  perDay,
  seasons,
  texts: perLanguage(z.strictObject({ text: bubble })),
});
export type Trade = z.infer<typeof tradeSchema>;

const orderSchema = z.strictObject({
  id: word,
  good: id,
  count,
  /** For everybody who brought a part of it. Sharing the work does not make the pay smaller. */
  stars: z.int().min(1).max(5),
  texts: perLanguage(z.strictObject({ text: bubble })),
});
const listSchema = z.strictObject({ id: word, orders: z.array(orderSchema).min(2).max(8) });
export type Order = z.infer<typeof orderSchema>;
export type DeliveryList = z.infer<typeof listSchema>;

/**
 * Where there is room for something out of doors, metre by metre and row after row from the north-western corner:
 * a full stop is a meadow, ~ is sand, + is a way that has to stay free, ^ is the lot of an own house, which is a
 * meadow as far as the house does not reach, and # is anything else.
 */
const mapSchema = z.strictObject({
  x: metre,
  z: metre,
  rows: z
    .array(z.string().regex(/^[.~+^#]+$/))
    .min(1)
    .max(400),
  /** Where the houses of the players stand, by the middle of their nine fields. There is room for so many of them. */
  lots: z
    .array(z.strictObject({ x: z.number(), z: z.number() }))
    .max(4)
    .default([]),
  /** The garden that comes with every lot: its middle, seen from the middle of the house, and half its width and depth. */
  garden: z.strictObject({ x: z.number(), z: z.number(), wide: z.number(), deep: z.number() }).optional(),
  /** The metre in front of the door of whoever lives there, or in front of the place where they work. */
  doors: z.record(id, z.strictObject({ x: metre, z: metre })).default({}),
});
export type IslandMap = z.infer<typeof mapSchema>;

/**
 * A room one can enter there. What one can do in it is up to the game, and what it looks like to whoever has drawn it.
 * In here is what it is called and what there is to say in it. Whoever the island belongs to says it.
 */
const roomSchema = z.strictObject({
  id,
  /** Said once, as soon as somebody comes in for the first time. */
  hello: talkSchema.optional(),
  /**
   * What one sees from its windows, one after the other. What has been brought is there only once it has been brought, and
   * whoever comes to stay once they have.
   */
  sights: z
    .array(
      z.strictObject({
        id: word,
        after: z.union([z.strictObject({ list: word, order: word }), z.strictObject({ who: id })]).optional(),
      }),
    )
    .max(16)
    .default([]),
  /** Whose presents are shown there. */
  museum: id.optional(),
  /** What else is there to be marvelled at. It has something to say as soon as somebody touches it. */
  curios: z.array(word).max(16).default([]),
  texts: perLanguage(
    z.strictObject({
      name,
      /** What stands on the way in, on the way out, and at the windows. */
      enter: name,
      leave: name,
      view: name.optional(),
      /** What whoever the door belongs to says while one goes in. */
      open: bubble.optional(),
      lines: linesSchema.default({}),
      sights: z.record(word, bubble).default({}),
      /** Whoever touches the same thing again hears the next one. */
      curios: z.record(word, z.array(bubble).min(1).max(8)).default({}),
      museum: z
        .strictObject({
          name,
          about: bubble,
          empty: bubble,
          /** A card for every present: {good} is what it is, and {who} has brought it. */
          cards: z.array(bubble).min(1).max(12),
        })
        .optional(),
    }),
  ),
});
export type RoomContent = z.infer<typeof roomSchema>;

/* ------------------------------------------------------------------ a slide */

/**
 * A slide one goes down on while the time is taken. Where it leads and where its bells hang comes with the look of the
 * island. In here is what counts: how fast somebody can be at all, what it is worth, and who has been down there before.
 */
const slideSchema = z.strictObject({
  id,
  /** Nobody gets to the line sooner than this. Seconds. */
  least: z.number().min(3).max(300),
  /** Bells along the way. */
  bells: z.int().min(0).max(24).default(0),
  /** Stars for whoever has been down there once, and for whoever has rung all of the bells on one ride. */
  stars: z.strictObject({ down: z.int().min(0).max(5), bells: z.int().min(0).max(5) }),
  /** Whoever lives there has been down as well, and their times stand on the board from the start. */
  times: z
    .array(z.strictObject({ by: id, seconds: z.number().min(3).max(999) }))
    .max(4)
    .default([]),
  texts: perLanguage(
    z.strictObject({
      name,
      /** What stands on the way there, and at the board with the times. */
      go: name,
      board: name,
      /** What one sits on waits at the end. This is what it says to whoever has never been down. */
      seat: z.strictObject({ name, words: bubble }),
      /** What the host says at the top: the first one to whoever has never been down, the others by turns. */
      start: z.array(bubble).min(2).max(16),
      /** And at the bottom, by what the ride was like. The first one of these that fits is said. */
      end: z.strictObject({
        first: bubble,
        /** Faster than everybody on the board. */
        lead: bubble,
        bells: bubble,
        /** Faster than ever before. */
        best: bubble,
        again: z.array(bubble).min(1).max(16),
      }),
    }),
  ),
});
export type SlideContent = z.infer<typeof slideSchema>;

/* ------------------------------------------------------------------ a law for every day */

/**
 * A law holds for a day, and which one comes next is up to a vote. What one sees of it comes with the look of the
 * island. In here is what it says and what it does to the goods. One that does nothing to them is as good as any other.
 */
const lawSchema = z.strictObject({
  id: word,
  /** What one gets on top of every trade. */
  adds: someGoods.optional(),
  /** So many times more everybody may trade, with every trader. */
  goes: z.int().min(1).max(9).optional(),
  /** A source of the island. Each of its spots gives twice as much. */
  doubles: id.optional(),
  texts: perLanguage(
    z.strictObject({
      title: name,
      text: bubble,
      /** What everybody puts at the end of whatever they say. */
      ends: name.optional(),
      /** What there is to say about whatever stands there as long as it holds. Whoever touches it again hears the next one. */
      curio: z.array(bubble).min(1).max(8).optional(),
    }),
  ),
});
export type LawContent = z.infer<typeof lawSchema>;
/** With fewer than these there would be nothing to choose from. */
const LAWS_LEAST = 4;

export const islandSchema = z.strictObject({
  id,
  /** It stays there for good. Whoever has found the way once knows it by heart. */
  place,
  /** The season it has all year round. Left out if the seasons come and go there. */
  climate: z.enum(SEASONS).optional(),
  /** Plots that are there from the start and belong to everybody. */
  plots: z.int().min(0).max(12),
  /** Plots that come with a pennant, one for each until the island is full. */
  earned: z.int().min(0).max(6),
  /** What a pennant brings on a full island. */
  full: goods,
  sources: z.array(sourceSchema).max(12),
  /** Left out where nothing can be put up. */
  map: mapSchema.optional(),
  /** Kinds of places where somebody may turn up, and how many can be there at the same time. */
  haunts: z.record(id, z.int().min(1).max(12)).default({}),
  trades: z.array(tradeSchema).max(24),
  /** Worked off one after the other and then again, so that whoever comes later finds something to deliver. */
  lists: z.array(listSchema).max(12),
  /** Whose island it is. They answer the bell. Left out where nobody needs to ring. */
  host: id.optional(),
  rooms: z.array(roomSchema).max(4).default([]),
  slides: z.array(slideSchema).max(3).default([]),
  /** The first one holds until somebody has voted. */
  laws: z
    .array(lawSchema)
    .max(60)
    .refine((laws) => !laws.length || laws.length >= LAWS_LEAST, 'are too few to choose from')
    .default([]),
  /**
   * What is said there: on the first visit, as long as nothing has been lived, once the pennant may go up,
   * under it, and ever after. The home island needs none of it.
   */
  talks: z
    .strictObject({
      hello: talkSchema,
      still: talkSchema,
      lived: talkSchema,
      hoisted: talkSchema,
      again: talkSchema,
    })
    .optional(),
  texts: perLanguage(
    z.strictObject({
      name,
      /** Its name in a sentence: there it is, one is there, one goes there, something comes from there. */
      calls: z.strictObject({ is: name, in: name, to: name, from: name }),
      lines: linesSchema.default({}),
      /** What is still missing there, as an idea for somebody who sits at home. */
      wants: bubble.optional(),
      /** Where one looks for whoever turns up there: a few words for every kind of place. */
      haunts: z.record(id, plain.min(3).max(60)).default({}),
      /** What those say who come along in the boat: as soon as they see the island, ashore, and on the way back. */
      crew: z.record(id, z.strictObject({ sight: bubble, ashore: bubble, leaving: bubble })).default({}),
      /** What the things in it are called, and what they say. The game has a word for each, which will do. */
      signs: z
        .strictObject({
          /** An empty mailbox. */
          empty: bubble,
          /** Where things are swapped, and how one asks for the way there. */
          swap: name,
          way: name,
          /** The mast as long as no pennant may go up, and what it takes. */
          bare: name,
          how: bubble,
          /** What one can do with the plot that comes with a pennant. */
          plot: bubble,
        })
        .partial()
        .default({}),
      /** What there is to read and to hear about its laws. */
      laws: z
        .strictObject({
          /** What stands above the law on its sheet, and below it: {one} and {other} are the two that may come next. */
          today: name,
          next: bubble,
          /** What one does at the box for the votes, what is asked there, and what one should know before one answers. */
          box: name,
          ask: name,
          about: bubble,
          /** What the host says to whoever has never heard of the laws there. {law} is what the one is called that holds. */
          first: bubble,
          /** What the host says as a new one begins, by turns. {for} and {against} are the votes. tied: the lot had to decide. */
          won: z.array(bubble).min(1).max(8),
          tied: z.array(bubble).min(1).max(8),
          /** What the host says to a vote, by turns. */
          thanks: z.array(bubble).min(1).max(8),
        })
        .optional(),
    }),
  ),
});
export type IslandContent = z.infer<typeof islandSchema>;

/* ------------------------------------------------------------------ who lives there */

const houseWish = z.array(
  z.union([
    z.strictObject({
      count: z.array(z.string()).min(1).max(6),
      least: z.int().min(0).optional(),
      most: z.int().min(0).optional(),
    }),
    z.strictObject({ together: z.array(z.enum(FURNITURE_IDS)).min(2).max(4) }),
    z.strictObject({ wears: z.string(), value: z.union([z.string(), z.int()]) }),
  ]),
);

/** What somebody does every morning for the island they live on. */
const giftSchema = z.union([
  /** Waters all fields. */
  z.strictObject({ waters: z.literal(true) }),
  /** Picks up what lies around. */
  z.strictObject({ picks: id, spots: z.int().min(1).max(20) }),
  /** Lends a hand, so that a workshop gets more done. */
  z.strictObject({ helps: id, more: z.int().min(1).max(20) }),
]);
export type Gift = z.infer<typeof giftSchema>;

export const characterSchema = z.strictObject({
  id,
  voice: z.strictObject({
    pitch: z.number().min(60).max(2000),
    pace: z.number().min(0.5).max(2),
    timbre: z.enum(TIMBRES),
  }),
  /** Where they live from the start. Left out for those who are looking for a home. */
  lives: id.optional(),
  /**
   * Where they come to stay for good, in the morning after everything on this list has been brought there. after: a quest
   * that somebody has to have finished there before, so that nobody moves in where they have never been.
   */
  stays: z.strictObject({ island: id, list: word, after: id.optional() }).optional(),
  /** Comes along in a boat. */
  sails: z.boolean().default(false),
  /** What a house must be like before they move in, and what they do there. */
  moves: z.strictObject({ wish: houseWish.min(1).max(4), gift: giftSchema }).optional(),
  texts: perLanguage(
    z.strictObject({
      name,
      /** The name in a sentence, for one with an article: there they are, and something is for them. */
      calls: z.strictObject({ is: name, to: name }).optional(),
      wish: bubble.optional(),
      glad: bubble.optional(),
      /** What the morning says there as soon as they have come to stay. */
      came: bubble.optional(),
    }),
  ),
});
export type Character = z.infer<typeof characterSchema>;

/** Something somebody does out of doors, and what it takes. */
const habitSchema = z.strictObject({
  id: word,
  /** The times of day at which they do it. */
  when: z.array(z.enum(PHASES)).min(1),
  /** In these seasons and in this weather only. In the rain nobody is out who does not ask for it. */
  seasons: z.array(z.enum(SEASONS)).min(1).optional(),
  weathers: z.array(z.enum(WEATHERS)).min(1).optional(),
});

/** What it is like to come and see somebody. */
export const homeSchema = z.strictObject({
  /** Whose home it is. */
  id,
  /**
   * The house as a short text, furnished to their own taste. Left out for those who move into a house that
   * was built for them, and for everybody without any: some live in a tent, and an iceberg is its own house.
   */
  house: z.string().min(1).max(6000).optional(),
  /** Presents that make their day. */
  loves: z.array(id).min(1).max(4),
  /** The colour of flowers they love, whatever kind they are. */
  flower: id.optional(),
  /** What they do out of doors. Whoever has a roof stays in as long as there is nothing to do. */
  habits: z.array(habitSchema).max(12).default([]),
  /** Up and about while everybody else is asleep. */
  nocturnal: z.boolean().default(false),
  /** What they would like to have near their door, and the stars for whoever puts it up. */
  yard: z.strictObject({ what: id, count: z.int().min(1).max(9), stars: z.int().min(1).max(3) }).optional(),
  /** Said once, to everybody who meets them there for the first time. */
  hello: talkSchema.optional(),
  /** What they talk about in their house and what they talk about out of doors. */
  talks: z.strictObject({ inside: z.record(word, talkSchema).default({}), outside: z.record(word, talkSchema) }),
  texts: perLanguage(
    z.strictObject({
      /** The note on the door while they are somewhere on the island, and while they are gone for the day. */
      out: bubble.optional(),
      away: bubble.optional(),
      /** The note that belongs to a habit, by its id. Without one "out" has to do. */
      habits: z.record(word, bubble).default({}),
      /** What they say to a present: a line for each they love, one for "flower", and one after the other for the rest. */
      loved: z.record(id, bubble),
      thanks: z.array(bubble).min(1).max(4),
      /** What they say to whoever has talked to them today already. */
      later: bubble,
      /** What they wish for near their door, how the player notes that down, and what they say once it is there. */
      yard: z.strictObject({ wish: bubble, note: plain.min(3).max(60), glad: bubble }).optional(),
      /** What one sees when one looks more closely at their furniture. */
      things: z.partialRecord(z.enum(FURNITURE_IDS), bubble).default({}),
      /** A book of their own. */
      book: z.strictObject({ title: name, pages: z.array(plain.min(3).max(220)).min(2).max(8) }).optional(),
      lines: linesSchema,
    }),
  ),
});
export type HomeContent = z.infer<typeof homeSchema>;
export type Habit = z.infer<typeof habitSchema>;

/* ------------------------------------------------------------------ quests */

const needSchema = z.union([
  /** So many nights have passed since the last step. */
  z.strictObject({ nights: z.int().min(1).max(5) }),
  /** This encounter at sea has happened since the last step. It has a talk of its own then. */
  z.strictObject({ met: id, talk: word }),
  /** This character came along in the boat. */
  z.strictObject({ crew: id }),
  /** The own house is like this. */
  z.strictObject({ house: houseWish.min(1).max(4) }),
]);
export type Need = z.infer<typeof needSchema>;

const stepSchema = z.strictObject({
  id: word,
  /** The island on which it happens. Left out for the island of the quest. */
  at: id.optional(),
  needs: z.array(needSchema).max(3).default([]),
  takes: goods.default({}),
  /** What is said as the step is done, and what one hears before everything for it is there. */
  talk: word,
  wait: word.optional(),
});
export type Step = z.infer<typeof stepSchema>;

/**
 * Format 0 is provisional: it may still change without notice. Once it reads 1, a change needs a new
 * number and a way to carry old quests over.
 */
export const questSchema = z.strictObject({
  format: z.literal(0),
  id,
  island: id,
  steps: z.array(stepSchema).min(2).max(9),
  /** Set by hand and kept small. The right to hoist a pennant comes with every quest and needs no mention. */
  reward: z.strictObject({ stars: z.int().min(1).max(3), goods: goods.default({}) }),
  /** What stays on the island for good, for everybody to see. */
  leaves: id,
  talks: z.record(word, talkSchema),
  /** Lines by talk and bubble: "letter.begin". */
  texts: perLanguage(z.strictObject({ title: name, lines: linesSchema })),
});
export type Quest = z.infer<typeof questSchema>;

/* ------------------------------------------------------------------ the sea */

/** What somebody tells on a voyage, in two halves. Between them something turns up at the horizon. */
export const chatSchema = z.strictObject({
  id,
  who: id,
  talks: z.strictObject({ one: talkSchema, two: talkSchema }),
  texts: perLanguage(z.strictObject({ lines: linesSchema })),
});
export type Chat = z.infer<typeof chatSchema>;

const findSchema = z
  .strictObject({
    id,
    stars: z.int().min(1).max(3).optional(),
    gives: someGoods.optional(),
    texts: perLanguage(z.strictObject({ name, note: bubble })),
  })
  .refine((find) => find.stars || find.gives, 'brings nothing');
export type Find = z.infer<typeof findSchema>;

const encounterSchema = z.strictObject({
  id,
  /** Where they are always to be found. Left out for those who turn up somewhere on the way. */
  place: place.optional(),
  /** For every talk one has not heard before. */
  stars: z.int().min(0).max(3),
  talks: z.record(word, talkSchema).refine((talks) => Object.keys(talks).length > 0, 'has nothing to say'),
  texts: perLanguage(z.strictObject({ lines: linesSchema })),
});
export type Encounter = z.infer<typeof encounterSchema>;

/** Sailing around the world to the west or the east, to the north or the south, and once along the coast of home. */
export const FEATS = ['west', 'north', 'coast'] as const;

export const seaSchema = z.strictObject({
  /**
   * The edges of the chart. Whoever sails out at one of them comes in again at the opposite one. When an
   * island needs room the chart grows at an edge, and everything that is on it stays where it is.
   */
  world: z.strictObject({ left: z.int(), right: z.int(), top: z.int(), bottom: z.int() }),
  /** Things that one player can pull out of the water on one day. */
  perDay: z.int().min(0).max(9),
  finds: z.array(findSchema).min(1),
  encounters: z.array(encounterSchema).min(1),
  /** What brings stars when somebody does it for the first time. */
  feats: z.record(
    z.enum(FEATS),
    z.strictObject({ stars: z.int().min(1).max(5), texts: perLanguage(z.strictObject({ name, note: bubble })) }),
  ),
});
export type Sea = z.infer<typeof seaSchema>;

/* ------------------------------------------------------------------ the shop, the house, the start */

export const wareSchema = z.strictObject({
  id,
  /** In stars. The price never changes, and what is bought stays. */
  price: z.int().min(1).max(99),
  /** More room in the boat. Everything else is for looks and makes nothing easier. */
  crates: z.int().min(1).max(4).optional(),
  /** More rows of beds in the garden. */
  rows: z.int().min(1).max(4).optional(),
  /** A piece for out of doors that nobody can put up without its drawing. */
  draws: id.optional(),
  /** Something to put on or a part of the boat: its place and what it is, like "hat krone". */
  piece: z
    .string()
    .regex(/^[a-z]+ [a-z]+$/, 'names no piece')
    .optional(),
  texts: perLanguage(z.strictObject({ name })),
});
export type Ware = z.infer<typeof wareSchema>;

/** A house to copy, as a short text. */
export const modelSchema = z.strictObject({
  id,
  house: z.string().min(1).max(6000),
  texts: perLanguage(z.strictObject({ name })),
});
export type Model = z.infer<typeof modelSchema>;

/** What can be put up out of doors. None of it makes anything, and all of it comes back when it is taken away. */
export const outdoorsSchema = z.strictObject({
  /** How much of it an island can hold, so that a world stays small enough to be sent. */
  most: z.strictObject({ pieces: z.int().min(1).max(2000), paving: z.int().min(1).max(5000) }),
  /** What lies on the ground, by the metre. */
  paving: z
    .array(z.strictObject({ id, cost: someGoods, texts: perLanguage(z.strictObject({ name })) }))
    .min(1)
    .max(20),
  pieces: z
    .array(
      z.strictObject({
        id,
        /** Metres from west to east and from north to south, as long as it is not turned. */
        size: z.tuple([z.int().min(1).max(6), z.int().min(1).max(6)]),
        cost: goods,
        /** Takes a flower as well and shows its colour. */
        flower: z.literal(true).optional(),
        /** Shines after dark, unless somebody has put it out. */
        lights: z.literal(true).optional(),
        /** Can be painted in the colours of the furniture. */
        tones: z.literal(true).optional(),
        /** Stands on this kind of ground only. */
        on: z.enum(['meadow', 'sand']).optional(),
        /** It can only be made then, and it is gone once that is over. */
        seasons,
        /** The rain takes it away. */
        washes: z.literal(true).optional(),
        texts: perLanguage(z.strictObject({ name })),
      }),
    )
    .min(1)
    .max(80),
});
export type OutdoorsContent = z.infer<typeof outdoorsSchema>;
export type PieceContent = OutdoorsContent['pieces'][number];

const prices = z.tuple([goods, goods, goods]);
export const buildingSchema = z.strictObject({
  frame: z.tuple([goods, goods, goods]),
  wall: z.record(z.enum(COVERS), prices),
  base: prices,
  inner: prices,
  ceiling: prices,
  roofing: z.record(z.enum(ROOFINGS), goods),
  cap: goods,
  terrace: goods,
  window: z.record(z.enum(WINDOWS), goods),
  paint: z.record(z.enum(WALLS), goods),
  furniture: z.record(z.enum(FURNITURE_IDS), goods),
});

export const startSchema = z.strictObject({
  /** The island on which everybody lives. */
  home: id,
  /** Islands one can sail to without a chart. A pack adds its own. */
  charted: z.array(id),
  /** Crates that fit into the first boat. */
  crates: z.int().min(1).max(20),
  /** What lies in the store on the first day. */
  store: goods,
  /** What a field costs, and what it is fed with. */
  field: someGoods,
  feed: someGoods,
  /** The crate in which everybody arrives, as the short text of a house. */
  house: z.string().min(1).max(200),
});
export type Start = z.infer<typeof startSchema>;
