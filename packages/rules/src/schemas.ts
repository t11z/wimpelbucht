import { z } from 'zod';
import { COVERS, ROOFINGS, WALLS, WINDOWS } from './house/looks.ts';
import { FURNITURE_IDS } from './house/things.ts';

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

/** The seasons in their order. Day one is the first day of the first of them. */
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
export const WEATHERS = ['sun', 'cloud', 'rain', 'wind', 'fog', 'snow'] as const;
export type Weather = (typeof WEATHERS)[number];
/** What the hands of the clock are good for: nobody counts minutes, but everybody knows when it gets dark. */
export const PHASES = ['day', 'evening', 'night'] as const;
export type Phase = (typeof PHASES)[number];

/** Names of things. Words that every object in JavaScript answers to, such as "constructor", are none. */
export const idSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,30}$/)
  .refine((text) => !(text in {}), 'is a reserved word');
const id = idSchema;
const name = z.string().trim().min(1).max(40);
const bubble = z.string().trim().min(1).max(BUBBLE_MAX);
const count = z.int().min(1).max(999);
const goods = z.record(id, count);
const someGoods = goods.refine((stock) => Object.keys(stock).length > 0, 'names no goods');
const perDay = z.int().min(1).max(50);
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
  /** "from" tells where to look for it. It stands on the shopping list. */
  texts: perLanguage(z.strictObject({ one: name, many: name, from: z.string().trim().min(3).max(60) })),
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
  texts: perLanguage(z.strictObject({ name })),
});
export type Craft = z.infer<typeof craftSchema>;

/* ------------------------------------------------------------------ talks */

const nodeSchema = z.strictObject({
  who: id,
  mood: z.enum(MOODS).optional(),
  /** Where each answer leads. */
  ask: z.array(id).min(2).max(3).optional(),
  /** Where it goes if a note was taken earlier or a quest has left its trace here. The first that fits counts, else "go". */
  noted: z.record(id, id).optional(),
  go: id.optional(),
  /** Remembered for the rest of the quest. */
  note: id.optional(),
  /** The talk breaks off here, and what it was about has not happened. */
  stop: z.literal(true).optional(),
  /** A cue for the stage: a bell, a gust, a leap. The picture knows what to do with it. */
  cue: id.optional(),
});
export type TalkNode = z.infer<typeof nodeSchema>;

/** Bubbles by id. A talk begins with "begin". What is said stands in the texts: "begin", and its answers "begin.1", "begin.2". */
const talkSchema = z.record(id, nodeSchema);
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
});
export type Source = z.infer<typeof sourceSchema>;

const tradeSchema = z.strictObject({
  id,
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
  id,
  good: id,
  count,
  /** For everybody who brought a part of it. Sharing the work does not make the pay smaller. */
  stars: z.int().min(1).max(5),
  texts: perLanguage(z.strictObject({ text: bubble })),
});
const listSchema = z.strictObject({ id, orders: z.array(orderSchema).min(2).max(8) });
export type Order = z.infer<typeof orderSchema>;
export type DeliveryList = z.infer<typeof listSchema>;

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
  trades: z.array(tradeSchema).max(12),
  /** Worked off one after the other and then again, so that whoever comes later finds something to deliver. */
  lists: z.array(listSchema).max(12),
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
  texts: perLanguage(z.strictObject({ name, lines: linesSchema.default({}) })),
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
  /** Comes along in a boat. */
  sails: z.boolean().default(false),
  /** What a house must be like before they move in, and what they do there. */
  moves: z.strictObject({ wish: houseWish.min(1).max(4), gift: giftSchema }).optional(),
  texts: perLanguage(z.strictObject({ name, wish: bubble.optional(), glad: bubble.optional() })),
});
export type Character = z.infer<typeof characterSchema>;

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
  /** What they talk about in their house and what they talk about out of doors. */
  talks: z.strictObject({ inside: z.record(id, talkSchema).default({}), outside: z.record(id, talkSchema) }),
  texts: perLanguage(
    z.strictObject({
      /** The note on the door while they are somewhere on the island, and while they are gone for the day. */
      out: bubble.optional(),
      away: bubble.optional(),
      /** What they say to a present: a line for each they love, and one after the other for the rest. */
      loved: z.record(id, bubble),
      thanks: z.array(bubble).min(1).max(4),
      /** What they say to whoever has talked to them today already. */
      later: bubble,
      lines: linesSchema,
    }),
  ),
});
export type HomeContent = z.infer<typeof homeSchema>;

/* ------------------------------------------------------------------ quests */

const needSchema = z.union([
  /** So many nights have passed since the last step. */
  z.strictObject({ nights: z.int().min(1).max(5) }),
  /** This encounter at sea has happened since the last step. It has a talk of its own then. */
  z.strictObject({ met: id, talk: id }),
  /** This character came along in the boat. */
  z.strictObject({ crew: id }),
  /** The own house is like this. */
  z.strictObject({ house: houseWish.min(1).max(4) }),
]);
export type Need = z.infer<typeof needSchema>;

const stepSchema = z.strictObject({
  id,
  /** The island on which it happens. Left out for the island of the quest. */
  at: id.optional(),
  needs: z.array(needSchema).max(3).default([]),
  takes: goods.default({}),
  /** What is said as the step is done, and what one hears before everything for it is there. */
  talk: id,
  wait: id.optional(),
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
  talks: z.record(id, talkSchema),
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
  talks: z.record(id, talkSchema).refine((talks) => Object.keys(talks).length > 0, 'has nothing to say'),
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

const prices = z.tuple([goods, goods, goods]);
export const buildingSchema = z.strictObject({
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
  /** Islands one can sail to without a chart. */
  charted: z.array(id).min(1),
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
