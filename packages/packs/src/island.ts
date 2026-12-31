import { idSchema, LANGUAGES, PHASES, SHELF, wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { degrees, long, metres, pointSchema, sketchSchema, strewnSchema, WORN } from './art.ts';
import { line } from './names.ts';
import { peepSchema } from './peep.ts';

/*
 * What an island looks like as a whole: its ground, what stands on it, where one stands to do something, and
 * where a boat gets through. All of it is counted from the middle of the island, x to the east and z to the
 * south, as on the chart.
 *
 * What one can do on an island is up to the game. The island only says where.
 */

/** x and z. How high it is there follows from the ground. */
export const spotSchema = z.tuple([metres, metres]);
export type Spot = z.infer<typeof spotSchema>;
/** x, z and a radius. */
const circleSchema = z.tuple([metres, metres, z.number().min(0.1).max(200)]);
export type Circle = z.infer<typeof circleSchema>;
/** The same for a plot, and which way the front of whatever is put up there looks, if not to the south. */
const plotSchema = z.tuple([metres, metres, z.number().min(0.1).max(200), degrees.default(0)]);
export type PlotArt = z.infer<typeof plotSchema>;

/* ------------------------------------------------------------------ the ground */

/** A sheet of ice that swims on the water: flat, with a hem of snow and an edge one looks down. */
const floeSchema = z.strictObject({
  kind: z.literal('floe'),
  /** How high it lies above the water. */
  high: z.number().min(0.1).max(5),
  /** Its rim, corner by corner. The game makes a smooth line of it. */
  rim: z.array(spotSchema).min(5).max(80),
  /** A place from which one sees the whole rim. */
  middle: spotSchema,
  tones: z.strictObject({ top: wordSchema, hem: wordSchema, shelf: wordSchema, edge: wordSchema, wall: wordSchema }),
});
const high = z.number().min(0.1).max(60);
/** So many metres up on every metre ahead, and nobody wants to walk there. */
const STEEP = 0.75;
/** What every meadow has. */
const meadowShape = {
  /** How high it lies above the water: at its rim, and nine metres and more away from it. */
  high: z.tuple([z.number().min(0.1).max(5), z.number().min(0.1).max(5)]),
  /** Its rim, corner by corner. */
  rim: z.array(spotSchema).min(5).max(120),
  /** A place from which one sees the whole rim. */
  middle: spotSchema,
  /** Within these circles the meadow ends in sand, and the sand in the water. */
  beach: z.array(circleSchema).max(4).default([]),
  /** Where so many have walked that no grass grows. */
  paths: z.array(z.array(spotSchema).min(2).max(24)).max(10).default([]),
};
/** Whatever is made of wood and can be walked on, above a meadow or above the water. */
const decksShape = {
  /** Decks with straight sides. r: from their middle to the middle of a side. */
  decks: z
    .array(
      z.strictObject({
        at: spotSchema,
        r: z.number().min(1).max(15),
        high,
        sides: z.int().min(4).max(24).default(10),
        turn: degrees.default(0),
      }),
    )
    .max(16)
    .default([]),
  /** Within these circles there is no railing, because something leads away there through the air. */
  open: z.array(circleSchema).max(8).default([]),
  /** Bridges from one height to another: x, metres above the water, z. "sags" is how far they hang through in the middle. */
  bridges: z
    .array(
      z.strictObject({
        from: pointSchema,
        to: pointSchema,
        wide: z.number().min(1.4).max(5),
        sags: z.number().min(0).max(1.5).default(0),
        /** A jetty has no railings. */
        rails: z.boolean().default(true),
      }),
    )
    .max(16)
    .default([]),
};
/** The tones of all that. */
const decksTones = {
  /** One plank after the other, and what is below them. */
  planks: z.array(wordSchema).min(1).max(5),
  beam: wordSchema,
  post: wordSchema,
  rope: wordSchema,
  /** The lanterns on the posts. */
  lantern: wordSchema,
};
/**
 * Open land: a meadow with hills and hollows. What the meadow looks like follows from the season, unless the island brings
 * tones of its own.
 */
const landSchema = z.strictObject({
  kind: z.literal('land'),
  ...meadowShape,
  /** Hills. They add up where they meet. */
  hills: z
    .array(
      z
        .strictObject({
          at: spotSchema,
          /** So far from its middle it reaches, and so far from there it is level on top. */
          r: z.number().min(2).max(60),
          flat: z.number().min(0).max(58).default(0),
          /** How high it is. Below zero it is a hollow. */
          high: z.number().min(-6).max(12),
        })
        .refine(({ r, flat, high }) => (1.5 * Math.abs(high)) / (r - flat) <= STEEP && r > flat, 'is too steep'),
    )
    .max(16)
    .default([]),
  ...decksShape,
  tones: z.strictObject({
    /** The earth below the grass, seen from the water. */
    earth: wordSchema,
    /** Its own grass, in patches of two tones, the line around it, its paths and its sand. */
    grass: z.tuple([wordSchema, wordSchema]).optional(),
    hem: wordSchema.optional(),
    path: wordSchema.optional(),
    sand: wordSchema.optional(),
    /** Little dots that shine in the grass at night. */
    glimmer: wordSchema.optional(),
    ...decksTones,
  }),
});
export type Land = z.infer<typeof landSchema>;
/**
 * A tree that is an island: a meadow at its foot, stairs that wind around its trunk, decks on its branches, and bridges
 * that lead there. The trunk stands in the middle of the island. Nothing one can walk on lies above anything else one can
 * walk on, so every place has one height, as on a map. Railings and branches come by themselves.
 */
const treeSchema = z.strictObject({
  kind: z.literal('tree'),
  /** The rim runs around behind the trunk. */
  ...meadowShape,
  trunk: z.strictObject({
    /** Half its thickness, evenly spread from the water to its top. */
    r: z.array(z.number().min(0.5).max(20)).min(2).max(12),
    high,
    /** Roots: in which direction, how far from the middle they reach, and half their thickness where they begin. */
    roots: z
      .array(z.tuple([degrees, metres, z.number().min(0.1).max(3)]))
      .max(20)
      .default([]),
  }),
  /**
   * Stairs around the trunk. "far" is how far from the middle they reach. The way goes from place to place: degrees around
   * the trunk, and metres above the water. Where two places are as high as each other one walks on the level.
   */
  stairs: z
    .array(
      z
        .strictObject({
          far: metres,
          way: z
            .array(z.tuple([z.number().min(-360).max(720), high]))
            .min(2)
            .max(24),
        })
        .refine(({ way }) => {
          const turns = way.slice(1).map(([a], n) => a - (way[n]?.[0] ?? a));
          return turns.every((t) => t > 0) || turns.every((t) => t < 0);
        }, 'turns back on its way')
        .refine(({ way }) => Math.abs((way.at(-1)?.[0] ?? 0) - (way[0]?.[0] ?? 0)) < 350, 'leads across itself'),
    )
    .max(3)
    .default([]),
  ...decksShape,
  tones: z.strictObject({
    /** The earth below the grass, seen from the water. */
    earth: wordSchema,
    bark: wordSchema,
    /** The grooves in the bark. */
    groove: wordSchema,
    ...decksTones,
  }),
});
export type Tree = z.infer<typeof treeSchema>;
/** Whatever has a meadow one walks on, and may have decks and bridges. */
export type Meadow = Land | Tree;
/** The next kind of ground comes with the first island that needs it. */
export const groundSchema = z.discriminatedUnion('kind', [floeSchema, landSchema, treeSchema]);
export type Ground = z.infer<typeof groundSchema>;

/* ------------------------------------------------------------------ what stands there */

/** A drawing from art/things and its place. "above" is counted from the ground, so that below zero is under it. */
export const standSchema = z.strictObject({
  thing: wordSchema,
  at: spotSchema,
  turn: degrees.optional(),
  above: metres.optional(),
});
export type Stand = z.infer<typeof standSchema>;
/**
 * The camera of an island looks from the south, and one turns it oneself. Whatever looks to the north would only ever show
 * its back that way. So it says from which side one sees its front, in degrees around the island, and to whom: the camera
 * comes around for whoever is in this circle, and goes back once they have left it.
 */
const frontSchema = z.strictObject({ at: spotSchema, reach: z.number().min(1).max(12), turn: degrees });
const landmarkSchema = standSchema.extend({
  front: frontSchema.optional(),
  /**
   * The times of day at which it is there, for whatever is not there all the time. Somebody who lives there says so in the
   * content instead.
   */
  when: z.array(z.enum(PHASES)).min(1).max(2).optional(),
  /** It keeps its eyes shut as long as it is there, and opens them when its time is over. */
  dozes: z.boolean().optional(),
});
export type Landmark = z.infer<typeof landmarkSchema>;
/**
 * What came of an order. It may need something else that the same list asks for, such as a table for what is put on it.
 * People bring things in the order they like, so "until" is what lies around there as long as that is missing.
 */
const broughtSchema = landmarkSchema.extend({
  on: z.strictObject({ order: wordSchema, until: standSchema }).optional(),
});
export type Brought = z.infer<typeof broughtSchema>;

/* ------------------------------------------------------------------ where something can be done */

/** What the camera shows while something is going on. How wide it is and how fast it gets there is up to the game. */
export const viewSchema = z.strictObject({
  /** All of these are in the picture. */
  shows: z.array(pointSchema).min(3).max(8),
  look: pointSchema,
  /** From which side, in degrees around the island, and from how far above. */
  turn: degrees,
  tilt: z.number().min(0).max(80),
  /** Never closer than this. */
  nearest: z.number().min(3).max(60),
  /** What is different in a picture that is higher than it is wide. */
  upright: z.strictObject({ look: pointSchema.optional(), turn: degrees.optional() }).optional(),
});
export type View = z.infer<typeof viewSchema>;
/** One looks after somebody who rises, so it may also be from below. */
const skySchema = viewSchema.extend({ tilt: z.number().min(-40).max(80) });

/** Where one stands, from how far away it works, and what one touches for it: a post with a radius and a height. */
export const whereSchema = z.strictObject({
  at: spotSchema,
  reach: z.number().min(0.5).max(6),
  body: z.strictObject({ at: spotSchema, r: long, tall: long, above: z.number().min(0).max(20).default(0) }),
});
export type Place = z.infer<typeof whereSchema>;

/** A sheet of paper on something that stands there. The game writes on it. */
const sheetSchema = z.strictObject({ at: pointSchema, turn: degrees.optional(), size: z.tuple([long, long]) });
/**
 * Where one votes on what holds next: a sheet for each of the two laws, and where the slip of paper goes in. It is somewhere
 * on the island, or in one of its rooms.
 */
export const votesSchema = whereSchema.extend({
  sheets: z.tuple([sheetSchema, sheetSchema]),
  slot: pointSchema,
  view: viewSchema,
});

const placesSchema = z.strictObject({
  /**
   * Where one gets off the boat, which way one looks there, and from which side the camera sees all of that. "view" is what
   * one sees while still on board, as soon as the boat lies there: whoever comes along stands in that picture as well.
   */
  quay: z.strictObject({
    at: spotSchema,
    turn: degrees,
    reach: z.number().min(0.5).max(6),
    camera: degrees,
    view: viewSchema,
  }),
  /** Whoever has come along waits here. */
  mate: z.strictObject({ at: spotSchema, turn: degrees }),
  /**
   * Where one rings to talk to whoever the island belongs to. What people bring for them flies to "takes". Somebody with
   * legs is not there all day: "comes" is where they stop once they have come running.
   */
  bell: whereSchema.extend({ view: viewSchema, takes: pointSchema, comes: spotSchema.optional() }).optional(),
  /**
   * Letters begin a quest. If the mailbox does not stand beside the bell, "view" is what one sees while somebody talks there,
   * and "comes" is where each of those stops who has something to say to it. Whoever is not on the island is heard out of the
   * box: that is what letters are for.
   */
  mail: whereSchema
    .extend({ view: viewSchema.optional(), comes: z.record(idSchema, spotSchema).default({}) })
    .optional(),
  /** The board with the delivery list. The game writes on its sheet what is still missing. */
  list: whereSchema.extend({ sheet: sheetSchema.extend({ title: z.record(z.enum(LANGUAGES), line(24)) }) }).optional(),
  /** Where things are swapped. They fly over at this height. */
  swap: whereSchema.extend({ high: z.number().min(0).max(5) }).optional(),
  /**
   * Where the pennant goes up: from which place, how far, which way it flies there, and how large it is. Whoever comes when
   * it rings comes here as well, to see it.
   */
  mast: whereSchema
    .extend({
      view: viewSchema,
      comes: spotSchema.optional(),
      pennant: z.strictObject({
        at: pointSchema,
        high: long,
        turn: degrees.optional(),
        size: z.number().min(0.3).max(3).default(1),
      }),
    })
    .optional(),
  /** Where it says which law holds today. */
  law: whereSchema.extend({ sheet: sheetSchema }).optional(),
  votes: votesSchema.optional(),
});
export type Places = z.infer<typeof placesSchema>;

/** What one can do in those places. */
export const ROLES = ['bell', 'mail', 'list', 'swap', 'mast', 'law'] as const;
export type Role = (typeof ROLES)[number];

/* ------------------------------------------------------------------ who lives there */

/** What somebody does whom one touches, if they are large enough for that. The game knows what each of these is like. */
export const FEELS = ['purr', 'sneeze'] as const;
export type Feel = (typeof FEELS)[number];
/**
 * Where one talks to somebody who lives on the island and has no house: one stands "at", and "view" is what one sees
 * meanwhile. Whoever is in one of its rooms is in the drawing of that room instead.
 */
const residentSchema = whereSchema.extend({
  view: viewSchema,
  /** They have their eyes shut, and do not open them before it is time to go. */
  dozes: z.literal(true).optional(),
  /** Within so many metres of them everybody whispers. */
  hush: z.number().min(3).max(30).optional(),
  /** What else one can do with them, by the name that it has in the content. Without a place it is where one talks to them. */
  touches: z.record(wordSchema, z.strictObject({ does: z.enum(FEELS), place: whereSchema.optional() })).default({}),
  /**
   * How one says goodbye to whoever is only there at some times of the day: what one sees meanwhile, and where everybody
   * else stands who has something to say to that.
   */
  parting: z
    .strictObject({ view: viewSchema, sky: skySchema.optional(), comes: z.record(idSchema, spotSchema).default({}) })
    .optional(),
  /** For whoever comes to stay: here they are from that morning on, and nobody is there before. "above" as for a stand. */
  stand: standSchema.omit({ thing: true }).optional(),
  /** Presents stand here, each in a place of its own and no larger than there is room for. */
  shelf: z
    .strictObject({ spots: z.array(pointSchema).min(1).max(SHELF), room: z.tuple([long, long, long]), turn: degrees })
    .optional(),
});
export type Resident = z.infer<typeof residentSchema>;

/** What somebody does again and again while they stay at a place. The game knows what each of them looks like. */
export const ACTS = [
  'wave',
  'hop',
  'think',
  'peer',
  'knead',
  'knock',
  'count',
  'listen',
  'gaze',
  'cheer',
  'marvel',
] as const;
/** Metres a second, for whoever does not simply walk. */
export const paceSchema = z.number().min(0.4).max(4.5);
const seconds = z.number().min(1).max(600);
/** Where somebody goes to stay for a while, and what they do there. */
const staySchema = z.strictObject({
  at: spotSchema,
  turn: degrees,
  /** They sit down there, and this is how high it is what they sit on. */
  seat: z.number().min(0.15).max(1.2).optional(),
  /** Where they stop for that, if not right in front of it: a bench at a table is reached from its end. */
  from: spotSchema.optional(),
  act: z.enum(ACTS).optional(),
  stay: z.tuple([seconds, seconds]).default([5, 9]),
});
export type Stay = z.infer<typeof staySchema>;
/** Where visitors go to see something. when: the times of day at which it is there, if that is not all the time. */
const stopSchema = staySchema.extend({ when: z.array(z.enum(PHASES)).min(1).max(2).optional() });
/** The house of somebody who lives on the island, and what they do out of doors. The house itself is in the content. */
const homeArtSchema = z.strictObject({
  /** The middle of its rooms, and which way its front looks. */
  at: spotSchema,
  turn: degrees.default(0),
  /** The tone of the pennant beside the door. It is up as long as somebody is in. */
  flag: wordSchema,
  /** Every habit of theirs: from which place to which one goes, and what one does there for how long. */
  habits: z
    .record(
      wordSchema,
      z.strictObject({
        places: z.array(staySchema).min(1).max(12),
        pace: paceSchema.optional(),
      }),
    )
    .default({}),
});
export type HomeArt = z.infer<typeof homeArtSchema>;

/* ------------------------------------------------------------------ a morning of its own */

/**
 * Where one pulls up a morning on an island where it is always dark. One stands "at" it, gets hold of a rope that hangs at
 * "grip", and whatever has a joint that rises goes up with that. The Night has to sleep there: without her nobody needs one.
 */
const dawnSchema = whereSchema.extend({
  grip: pointSchema,
  /** What one sees while one pulls. */
  view: viewSchema,
  /** The first morning: all there is to be seen of it, and whoever comes for it, as long as one of them speaks. */
  up: skySchema,
  close: viewSchema,
  /** Everybody comes for it, sits down there, and stays until it is over. */
  comes: z.record(idSchema, staySchema.pick({ at: true, turn: true, seat: true, from: true })).default({}),
  /** One sits down oneself that time, on the free seat that is nearest to this place. */
  sits: spotSchema.optional(),
});
export type DawnArt = z.infer<typeof dawnSchema>;

/* ------------------------------------------------------------------ what a law does there */

/** How everybody gets from one place to another: with the back in front, or on both feet at once. */
export const GAITS = ['backwards', 'hopping'] as const;
const LIGHTS = ['red', 'green', 'blue'] as const;
/**
 * What one sees and hears of a law as long as it holds. It goes for everybody who is on the island or in one of its rooms,
 * and for nobody at sea. What it changes in the rules, if anything, is in the content.
 */
export const lawArtSchema = z.strictObject({
  /** What stands around on that day only. */
  stands: z.array(standSchema).max(12).default([]),
  /** One of these things has something to say, and the content knows what. */
  curio: whereSchema.optional(),
  /**
   * Everybody wears this. A metre of the drawing is as wide as their head, and it is counted from the top of the head, or from
   * the upper edge of the mouth. It has no letters on it and nothing that moves.
   */
  wears: z.strictObject({ thing: wordSchema, on: z.enum(WORN) }).optional(),
  walks: z.enum(GAITS).optional(),
  /** How large everybody is: 1 is as ever. */
  size: z.number().min(0.4).max(1.6).optional(),
  /** Everybody speaks in a low voice, and in small letters. */
  whispers: z.literal(true).optional(),
  /** It snows, and the snow goes where it comes from. */
  snow: z.literal('up').optional(),
  /** All day it looks as late as this. The clock goes on. */
  hour: z.number().min(6).max(22).optional(),
  /** What is painted in one of these has the other colour. Ice, wood and skin stay as they are. */
  swaps: z
    .tuple([z.enum(LIGHTS), z.enum(LIGHTS)])
    .refine(([one, other]) => one !== other, 'swaps a colour with itself')
    .optional(),
});
export type LawArt = z.infer<typeof lawArtSchema>;

/* ------------------------------------------------------------------ a case for every day */

/** Something that lies around there, without saying what: that changes every day. */
const laidSchema = standSchema.omit({ thing: true });
/**
 * What one sees of the case of the day. A trace looks like what it tells, reaches half a metre from its middle to any side,
 * and may lie in any of the spots. Beside it stands one of the signs, with its number. "gone" is what somebody has taken with
 * them: a drawing that stands there and shows its front, for the picture on the board and for wherever it is found.
 */
const casesArtSchema = z.strictObject({
  signs: z.tuple([wordSchema, wordSchema, wordSchema]),
  traces: z.record(wordSchema, wordSchema),
  spots: z.record(wordSchema, laidSchema),
  gone: z.record(wordSchema, wordSchema),
  /** Where all of it hangs: a sheet for what has gone, and one for each of the four who may have it. */
  board: whereSchema.extend({
    sheet: sheetSchema,
    pictures: z.tuple([sheetSchema, sheetSchema, sheetSchema, sheetSchema]),
  }),
});

/* ------------------------------------------------------------------ whoever lives in the wild */

/**
 * A place on the ground, or one at any height, such as on a railing or above the water. "at" is counted from the middle of
 * the island then, like a hole that one can look into, and one meets whoever is there from where one stands.
 */
const hauntPlaceSchema = z.union([spotSchema, z.strictObject({ at: pointSchema, turn: degrees, stand: spotSchema })]);
/**
 * Where a portrait hangs, counted from the middle of the island as well. On whatever does not stand upright, such as the trunk
 * of a tree, its upper edge leans back by so many degrees.
 */
const portraitSchema = z.strictObject({
  at: pointSchema,
  turn: degrees,
  lean: z.number().min(-30).max(30).default(0),
});

/* ------------------------------------------------------------------ on the maps */

/** Something that somebody has written on a map: who, where, how large the letters are in metres, and how crooked. */
const noteSchema = z.strictObject({
  by: idSchema,
  at: spotSchema,
  size: z.number().min(0.5).max(12),
  turn: degrees.default(0),
  lines: z.record(z.enum(LANGUAGES), z.array(line(32)).min(1).max(3)),
});
export type Note = z.infer<typeof noteSchema>;

/** What the island looks like on paper. All of it is counted from its middle, like everything else. */
const paperSchema = z.strictObject({
  /** On the sea chart, and what stands beside it there. */
  chart: sketchSchema,
  notes: z.array(noteSchema).max(4).default([]),
  /** As a sign for wherever there is only room for a sign: half a metre to every side. */
  sign: sketchSchema,
  /**
   * On the map of the island itself: what lies flat on the ground, what stands there with its foot in a place, and what is
   * written around it. Whatever is the picture of a place where something can be done says of which, so that its name can
   * stand above it. who: it is the picture of somebody whom one always meets in the same place, and it is there as long as
   * they are. brought: it is there once that has been brought.
   */
  land: z.strictObject({
    ground: strewnSchema.optional(),
    stands: z
      .array(
        z.strictObject({
          at: spotSchema,
          of: z.enum(ROLES).optional(),
          who: idSchema.optional(),
          brought: z.strictObject({ list: wordSchema, order: wordSchema }).optional(),
          sketch: sketchSchema,
        }),
      )
      .max(40),
    notes: z.array(noteSchema).max(8).default([]),
  }),
});

/* ------------------------------------------------------------------ all of it */

export const islandArtSchema = z.strictObject({
  ground: groundSchema,
  stands: z.array(landmarkSchema).min(1).max(300),
  places: placesSchema,
  /** Where the plots are: first those that belong to everybody, then those that come with a pennant. */
  plots: z.array(plotSchema).max(18).default([]),
  /** Where the things of a source lie, by the id of the source. */
  spots: z.record(idSchema, z.array(spotSchema).min(1).max(40)).default({}),
  /** Where somebody may turn up, by the kind of place. */
  haunts: z.record(idSchema, z.array(hauntPlaceSchema).min(1).max(12)).default({}),
  /** Where the portraits of those hang that come with the same pack, by who they are: at home, where everybody knows them. */
  portraits: z.record(idSchema, portraitSchema).default({}),
  /** What people have brought stays there for good: one thing for every order, by the list and the order on it. */
  brought: z.record(wordSchema, z.record(wordSchema, broughtSchema)).default({}),
  /** Whoever lives there and can be talked to out of doors, by who they are. */
  people: z.record(idSchema, residentSchema).default({}),
  /** Whoever has a house there, by who they are. */
  homes: z.record(idSchema, homeArtSchema).default({}),
  /** Where whoever comes along in a boat goes to see something, by what it is. They look at one after the other. */
  stops: z.record(wordSchema, stopSchema).default({}),
  /** What one can look into there, by its name. What it is called and what is said in there is in the content. */
  peeps: z.record(wordSchema, peepSchema).default({}),
  /** What a law looks like on the day it holds, by its id. Whatever only is on paper is not in here. */
  laws: z.record(wordSchema, lawArtSchema).default({}),
  cases: casesArtSchema.optional(),
  /**
   * The Night sleeps here by day: around the middle of the island it is dark at noon as well, so many metres far. moon: the
   * thing that is the moon. As long as it is there, there is none in the sky.
   */
  night: z.strictObject({ r: z.number().min(20).max(110), moon: wordSchema.optional() }).optional(),
  /** Where one pulls up a morning there. What is said about it is in the content. */
  dawn: dawnSchema.optional(),
  sea: z.strictObject({
    /** How big it is on the chart. */
    r: z.number().min(2).max(120),
    /** No boat gets through here. */
    solid: z.array(circleSchema).min(1).max(40),
    /** The water foams around these. The sea can draw eight of them. */
    foam: z.array(circleSchema).min(1).max(8),
    /** Where the boat is made fast, and which way it looks there. */
    berth: z.strictObject({ at: spotSchema, turn: degrees }),
    /** Open water in front of the berth. */
    roads: spotSchema,
  }),
  paper: paperSchema,
});
export type IslandArt = z.infer<typeof islandArtSchema>;

export const questArtSchema = z.union([
  z.strictObject({
    /** What a quest leaves behind for good, and where on its island that stands. */
    leaves: landmarkSchema,
    /** What lies around there as long as nobody has got to its end. */
    until: standSchema.optional(),
    /** Where it goes on once the letter has been read: where one rings, or at the mailbox again. */
    at: z.enum(['bell', 'mail']).default('bell'),
  }),
  /** A show that the game itself puts on for it, with everything that stays of it. Only for a pack that ships with it. */
  z.strictObject({ stage: wordSchema }),
]);
export type QuestArt = z.infer<typeof questArtSchema>;
