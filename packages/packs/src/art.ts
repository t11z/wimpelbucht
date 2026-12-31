import { LANGUAGES, wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { line } from './names.ts';
import { faultOf } from './outline.ts';

/*
 * What things look like, as data. A drawing is a list of parts. A part is one of the shapes the game knows
 * how to build, with its measures, a tone and a place. Metres and degrees; x to the right, y up, z towards
 * whoever looks at it.
 *
 * All of this is a promise. What somebody has bought a chart for has to look the same for as long as the game
 * exists. So once the format reads 1, a name in here never changes its meaning and never goes away, and a
 * number that may be left out never gets another default. New shapes can be added at any time.
 */

/* ------------------------------------------------------------------ numbers */

/** Nothing in a drawing lies farther from its middle than this. */
const FAR = 200;
export const metres = z.number().min(-FAR).max(FAR);
export const long = z.number().min(0.0005).max(FAR);
export const degrees = z.number().min(-360).max(360);
/** A part of the way along something: 0 is its beginning and 1 its end. */
const share = z.number().min(0).max(1);
const factor = z
  .number()
  .min(-20)
  .max(20)
  .refine((v) => Math.abs(v) >= 0.01, 'leaves nothing of it');
export const pointSchema = z.tuple([metres, metres, metres]);
export type Point = z.infer<typeof pointSchema>;

/** How many sides something round has. Phones get by with fewer, the game sees to that. */
const sides = z.int().min(3).max(64);
/** How many steps a corner or a curve has. */
const steps = z.int().min(1).max(24);
/** How many rings lie along something long. */
const rows = z.int().min(1).max(240);
/** A thickness that stays the same, or one that changes on the way: from the beginning to the end, evenly spread. */
const along = <T extends z.ZodType>(one: T) => z.union([one, z.array(one).min(2).max(12)]);
/** Between two points a line can only go there and back. */
const goesRound = ({ path, closed }: { path: readonly Point[]; closed?: true | undefined }) =>
  !closed || path.length > 2;
/** Two places that are so close to each other are the same one. */
const NEAR = 0.0005;
const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) >= NEAR;
const path = z
  .array(pointSchema)
  .min(2)
  .max(96)
  .refine((all) => all.some((one) => apart(one, all[0] as Point)), 'leads nowhere');
/**
 * An uneven edge as a sum of waves around it: how far each of them goes in and out, how many there are on the way
 * around, and by how many degrees it is shifted.
 */
const waves = z.array(z.tuple([z.number().min(-1).max(1), z.int().min(1).max(60), degrees])).max(4);
/** As far in as all of these waves go together. */
const deep = (all: z.infer<typeof waves>) => all.reduce((sum, [much]) => sum + Math.abs(much), 0);
/** A part of something that is less than this share of it is none. */
const LEAST = 0.001;

/* ------------------------------------------------------------------ tones */

export const hexSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'is no colour such as "#CDEBFA"');
const hex = hexSchema;
/** Every surface is drawn with two tones, one in the light and one in the shade. The game never mixes them. */
export const toneSchema = z.strictObject({
  light: hex,
  shade: hex,
  /** How strong the patch of light on it is: 0 is cloth, 1 is glass. */
  shine: z.number().min(0).max(2).optional(),
  /** Glows by itself, by day as well. */
  glow: share.optional(),
  /** Is dark by day and lights up after dusk, like a window. */
  lamp: share.optional(),
});
export type Tone = z.infer<typeof toneSchema>;
export const tonesSchema = z.record(wordSchema, toneSchema);
export type Tones = z.infer<typeof tonesSchema>;

/**
 * The name of a tone, or several of them one above the other: "at" says where one ends and the next begins, along an
 * axis of the part itself, before it is put into its place. Or two of them as checks, from whatever side one looks at it.
 * They end exactly there, whatever the shape is.
 */
const painted = z.union([
  wordSchema,
  z
    .strictObject({
      along: z.enum(['x', 'y', 'z']),
      tones: z.array(wordSchema).min(2).max(6),
      at: z.array(metres).min(1).max(5),
    })
    .refine(({ tones, at }) => at.length === tones.length - 1, 'needs one border fewer than tones')
    .refine(({ at }) => at.every((v, n) => !n || v > (at[n - 1] ?? 0)), 'has borders that are not in their order'),
  z.strictObject({ checks: z.tuple([wordSchema, wordSchema]), size: long }),
]);
export type Painted = z.infer<typeof painted>;

/**
 * What a part is made of, if the wind or the year does something to it. A leaf sways a little, turns in autumn, and has
 * snow on it in winter. A needle hardly sways, stays as it is, and carries snow. Grass waves, and turns with the year.
 */
export const MATTERS = ['leaf', 'needle', 'grass'] as const;
export type Matter = (typeof MATTERS)[number];

/* ------------------------------------------------------------------ shapes */

const placed = {
  at: pointSchema.optional(),
  /** Degrees around x, y and z. One number alone turns it on the ground, which is around y. */
  turn: z.union([degrees, z.tuple([degrees, degrees, degrees])]).optional(),
  /** Below zero it is mirrored. */
  scale: z.union([factor, z.tuple([factor, factor, factor])]).optional(),
};
const solid = { tone: painted, matter: z.enum(MATTERS).optional(), ...placed };

/** An egg: half its width, its height and its depth, or one number for a ball. */
const ball = z.strictObject({
  shape: z.literal('ball'),
  r: z.union([long, z.tuple([long, long, long])]),
  fine: sides.default(28),
  ...solid,
});
/** A board with round corners and round edges. */
const slab = z.strictObject({
  shape: z.literal('slab'),
  size: z.tuple([long, long, long]),
  /** The radius of its four corners, and that of its edges. A thin one is as round as it has room for. */
  round: z.number().min(0).max(FAR),
  edge: long,
  fine: steps.default(6),
  bevel: steps.default(4),
  ...solid,
});
/**
 * Whether an outline runs down where it should run up. Only one of its sides is painted, so everything looks to the
 * inside then, and from the outside one sees through it. What is flat may look down: it closes something from below.
 */
function runsDown(profile: readonly (readonly [number, number])[]): boolean {
  let [volume, steep] = [0, false];
  for (const [n, [r1, y1]] of profile.entries()) {
    const [r0, y0] = profile[n - 1] ?? [r1, y1];
    volume += (y1 - y0) * (r0 * r0 + r0 * r1 + r1 * r1);
    steep ||= y0 - y1 > Math.abs(r1 - r0);
  }
  return steep && volume < 0;
}
/**
 * Something from a lathe: radius and height from the bottom to the top. Corners stay corners. What is hollow has both sides:
 * it goes up on the outside and down on the inside.
 */
const turned = z.strictObject({
  shape: z.literal('turned'),
  profile: z
    .array(z.tuple([z.number().min(0).max(FAR), metres]))
    .min(2)
    .max(40)
    .refine((profile) => !runsDown(profile), 'runs from the top to the bottom, so one would only see its inside')
    .refine(
      (profile) =>
        profile.some(([r, y], n) => {
          const [r0, y0] = profile[n - 1] ?? [r, y];
          return Math.max(r, r0) >= NEAR && Math.hypot(r - r0, y - y0) >= NEAR;
        }),
      'has no surface',
    ),
  fine: sides.default(32),
  ...solid,
});
/** A straight stick with round ends. */
const limb = z
  .strictObject({
    shape: z.literal('limb'),
    a: pointSchema,
    b: pointSchema,
    /** One radius, or one for each end. */
    r: z.union([long, z.tuple([long, long])]),
    fine: sides.default(18),
    ...solid,
  })
  .refine(({ a, b }) => apart(a, b), 'ends where it begins');
/** A hose along a line without corners. */
const sweep = z
  .strictObject({
    shape: z.literal('sweep'),
    path,
    r: along(long),
    /** Only a part of the way. */
    from: share.optional(),
    to: share.optional(),
    fine: sides.default(18),
    rows: rows.default(24),
    /** Without round ends. */
    open: z.literal(true).optional(),
    /** Pressed flat: 1 is round. */
    flat: z.number().min(0.02).max(1).optional(),
    /** Its end is its beginning. */
    closed: z.literal(true).optional(),
    ...solid,
  })
  .refine(({ from = 0, to = 1 }) => to - from >= LEAST, 'ends before it begins')
  .refine(goesRound, 'goes round with less than three points');
/** A flat ribbon along a line. "across" is the direction in which it is wide. Both measures count from its middle. */
const band = z
  .strictObject({
    shape: z.literal('band'),
    path,
    wide: along(long),
    thick: along(long),
    across: pointSchema.refine((v) => Math.hypot(...v) > 0.001, 'points nowhere'),
    fine: sides.default(10),
    rows: rows.default(30),
    closed: z.literal(true).optional(),
    ...solid,
  })
  .refine(goesRound, 'goes round with less than three points');
/** A ring that stands upright and looks to the front. */
const ring = z.strictObject({
  shape: z.literal('ring'),
  r: long,
  thick: long,
  fine: sides.default(36),
  sides: sides.default(12),
  /** Only a part of the way around, in degrees. */
  arc: z.number().min(1).max(360).default(360),
  ...solid,
});
/** A flat shape with this outline, which is the path of an SVG: y grows downwards in it. */
const plate = z
  .strictObject({
    shape: z.literal('plate'),
    // Only letters and numbers of a path get through. It ends up in a parser for whole pictures.
    path: z
      .string()
      .max(800)
      .regex(/^M[-+.,\d MLHVCSQTAZmlhvcsqtaz]+$/, 'is no path'),
    thick: long,
    /** So much is taken off all around in front and behind, which leaves it round there. */
    edge: z.number().min(0).max(10).default(0),
    fine: steps.default(10),
    ...solid,
  })
  .superRefine((part, ctx) => {
    const message = faultOf(part);
    if (message) ctx.addIssue({ code: 'custom', message, path: ['path'] });
  });
const wide = z.number().min(0).max(3);
/** A lump of rock or ice with facets from the ground to the top. */
const crag = z
  .strictObject({
    shape: z.literal('crag'),
    r: z.tuple([long, long]),
    high: long,
    /** Every seed makes another rock. */
    seed: z.int().min(1).max(9999),
    sides: z.int().min(3).max(16).default(7),
    /** How wide it is at the water, at a fifth, at three fifths and at nine tenths of its height, and at the top. */
    profile: z.tuple([wide, wide, wide, wide, wide]).default([1.06, 1, 0.78, 0.47, 0.02]),
    /** How far it is wound up to the top, in turns. */
    twist: z.number().min(-1).max(1).default(0.1),
    /** How far the top lies beside the bottom. */
    lean: z.tuple([metres, metres]).default([0, 0]),
    /** Flat in front: how far before its middle at the water, and how far it leans back with every metre. */
    front: z.tuple([long, z.number().min(-2).max(2)]).optional(),
    /** Only what lies between these two shares of its height. An uneven lower edge makes a cap of snow. */
    from: share.default(0),
    waves: waves.default([]),
    to: share.default(1),
    /** So much larger all around, for something that lies on another one of the same shape. */
    grow: z.number().min(0).max(5).default(0),
    /** How many columns each side has. */
    fine: z.int().min(1).max(16).default(8),
    rows: rows.default(24),
    ...solid,
  })
  .refine(({ from, waves, to }) => to - from - deep(waves) >= LEAST, 'has a lower edge that reaches its upper one');
/** Something flat on the ground with an uneven edge: a puddle, a sheet of ice, a footprint. */
const patch = z.strictObject({
  shape: z.literal('patch'),
  r: z.tuple([long, long]),
  waves: waves.refine((all) => deep(all) < 1, 'reach its middle').default([]),
  fine: sides.default(34),
  rows: z.int().min(1).max(24).default(4),
  ...solid,
});
/**
 * A cloth in a round window that looks to the front. It hangs from the top of it, and somebody who lives behind it
 * draws it: whoever has windows for eyes blinks with it. "shut" is how much of the window it covers while nothing
 * happens. A mood changes that, and so does the time of day.
 */
const lid = z.strictObject({
  shape: z.literal('lid'),
  r: long,
  shut: share.default(0.3),
  fine: sides.default(40),
  rows: rows.default(24),
  ...solid,
});
/** Letters on a sheet. They stand upright, look to the front, and get smaller until they fit. */
const words = z.strictObject({
  shape: z.literal('words'),
  size: z.tuple([long, long]),
  text: z.record(z.enum(LANGUAGES), line(40)),
  /** How high the letters are. */
  high: long,
  tone: wordSchema,
  /** What they are written on. Left out if one sees through. */
  back: wordSchema.optional(),
  ...placed,
});
/** A shape from a file, for what no shape in here can do. Its materials are named after tones, and its colours do not count. */
const model = z.strictObject({
  shape: z.literal('model'),
  file: wordSchema,
  /** One node of it alone, with all that hangs on it. */
  node: z.string().min(1).max(60).optional(),
  ...placed,
});

const shapes = [ball, slab, turned, limb, sweep, band, ring, plate, crag, patch, lid, words, model] as const;
export type Shape = z.infer<(typeof shapes)[number]>;
type Placed = Pick<Shape, 'at' | 'turn' | 'scale'>;
/** Several parts that are put into their place together. */
export type Group = Placed & { shape: 'group'; parts: Part[] };
/** The same, but it can move by itself. Its middle is where it turns. */
export type Joint = Placed & { shape: 'joint'; id: string; parts: Part[] };
export type Part = Shape | Group | Joint;

/** So many parts lie side by side at most. */
export const PARTS = 1500;
const group = z.strictObject({
  shape: z.literal('group'),
  get parts(): z.ZodType<Part[]> {
    return z.array(partSchema).min(1).max(PARTS);
  },
  ...placed,
});
const joint = z.strictObject({
  shape: z.literal('joint'),
  id: wordSchema,
  get parts(): z.ZodType<Part[]> {
    return z.array(partSchema).min(1).max(PARTS);
  },
  ...placed,
});
export const partSchema: z.ZodType<Part> = z.discriminatedUnion('shape', [...shapes, group, joint]);

/** All of these parts, and whatever is in them. */
export function* partsOf(parts: readonly Part[]): Generator<Part> {
  for (const part of parts) {
    yield part;
    if ('parts' in part) yield* partsOf(part.parts);
  }
}

/* ------------------------------------------------------------------ drawings */

/** What a joint can do. The game knows how each of them moves, a drawing only says which one and how far. */
export const MOVES = [
  /** Opens and shuts like a mouth as long as somebody talks. A little of it is left open by whoever is happy. */
  'speak',
  /** Follows whoever is near, like the pupil of an eye. */
  'look',
  /** Swings when it is rung, less and less. */
  'swing',
  /** Goes back and forth while somebody works there. */
  'work',
  /** Stands as it is drawn as long as there is something to fetch, like the flag of a mailbox, and lies down after that. */
  'raise',
  /** Goes to and fro all the time, slowly around the upright axis, a little faster around the others. */
  'sway',
  /** Goes to and fro like the tail of a fish: hardly at rest, fast while somebody talks, and faster still in a leap. */
  'wag',
  /** For joy: up by "slide" and down again, and once around by "turn". */
  'hop',
  /** Grows, falls by "slide" and is gone, again and again, like a drop. Whoever is moved lets them fall faster. */
  'drip',
  /** Twitches now and then, like an ear. */
  'flick',
  /** Gives way as soon as somebody runs through or comes out, like a ribbon or a lid, and is whole again a while after that. */
  'part',
  /** Goes to and fro with every step, like a tail or a bag. Only somebody with legs has it. */
  'step',
  /** Is folded as it is drawn, and beats as long as somebody flies, like a wing. */
  'flap',
  /** In and out, all the time and without any haste, like whoever is asleep. */
  'breathe',
  /** Draws a long breath, all the way back, and bursts forwards. Only somebody who lives can do that. */
  'sneeze',
  /**
   * Its time is over, see "when" on whatever stands on an island: it goes there, more and more quickly, and turns to air on
   * the way. What glows on it can be seen the longest. Whatever has nothing that leaves is simply gone.
   */
  'leave',
  /** Goes there as far as somebody pulls, like whatever hangs on a rope, and comes back when they let go of it. */
  'rise',
] as const;
const growth = z.number().min(-0.9).max(3);
const moveSchema = z
  .strictObject({
    joint: wordSchema,
    does: z.enum(MOVES),
    /** How far at most: degrees around the axes of the joint, and metres along them. */
    turn: z.tuple([degrees, degrees, degrees]).optional(),
    slide: pointSchema.optional(),
    /** By how much of its own size it grows along each of them: with 0.1 it is a tenth longer. */
    swell: z.tuple([growth, growth, growth]).optional(),
  })
  .refine(({ turn, slide, swell }) => turn || slide || swell, 'goes nowhere');
export type Move = z.infer<typeof moveSchema>;
export const movesSchema = z.array(moveSchema).max(12);

/**
 * What one bumps into, in the frame of the drawing. "high" is how high it is: so far it hides what lies behind it from the
 * camera, and whoever stands higher than that, on some stairs above it, is not stopped by it.
 */
const solidSchema = z.strictObject({
  round: z
    .array(z.strictObject({ x: metres, z: metres, r: long, high: long.optional() }))
    .max(40)
    .default([]),
  /**
   * Half its width and half its depth. What only begins at "low", like a roof, stops nobody. But the camera does not look
   * through it either.
   */
  boxes: z
    .array(
      z
        .strictObject({
          x: metres,
          z: metres,
          w: long,
          d: long,
          turn: degrees.optional(),
          low: z.number().min(0).max(FAR).optional(),
          high: long.optional(),
        })
        .refine(({ low, high }) => low === undefined || (high ?? 0) > low, 'begins above its end'),
    )
    .max(40)
    .default([]),
});
export type Solid = z.infer<typeof solidSchema>;

/** Where one wears something: over the head, or between the nose and the mouth. */
export const WORN = ['head', 'lip'] as const;
/** Such a place, in the frame of a joint or of the whole thing. size: how wide the head is. */
const perchSchema = z.strictObject({
  joint: wordSchema.optional(),
  at: pointSchema,
  turn: z.tuple([degrees, degrees, degrees]).optional(),
  size: long,
});

/** Shapes and nothing else, for whatever becomes a part of something larger: a good, a plant on its field, a find. */
export const shapesSchema = z.strictObject({ parts: z.array(partSchema).min(1).max(PARTS) });
/** Lights after dusk, and how far they reach. */
const lampsSchema = z
  .array(z.strictObject({ at: pointSchema, r: long }))
  .min(1)
  .max(4);
/** Everything that a drawing can have. What it is a picture of decides how much of that there is, see roles.ts. */
export const drawingSchema = shapesSchema.extend({
  moves: movesSchema.optional(),
  solid: solidSchema.optional(),
  /** If a law wants everybody to wear something, then this does as well. */
  wears: z.strictObject({ head: perchSchema.optional(), lip: perchSchema.optional() }).optional(),
  lamps: lampsSchema.optional(),
  /** Smoke from a chimney is 1 in size, steam from a pan is less. */
  smoke: z
    .array(z.strictObject({ at: pointSchema, size: z.number().min(0.1).max(3).default(1) }))
    .max(4)
    .optional(),
});
export type Drawing = z.infer<typeof drawingSchema>;

/* ------------------------------------------------------------------ things that need more than a drawing */

/** What one can sit on: the middle of its surface, and where one looks from there, in the frame of the thing. */
const seatSchema = z
  .strictObject({
    at: pointSchema,
    turn: degrees.optional(),
    /** It hangs from a joint, and one can swing on it. */
    swings: z
      .strictObject({
        joint: wordSchema,
        /** So many degrees it gets to the front, and as many to the back. */
        far: z.number().min(5).max(60),
        /** A joint that swings when it is rung. It hangs where whoever gets all the way up to the front hits it with their feet. */
        bell: wordSchema.optional(),
      })
      .optional(),
    /** Nobody sits down there. One hops up, stands on it and is cheered, like whoever has won something. */
    podium: z.literal(true).optional(),
  })
  .refine(({ swings, podium }) => !(swings && podium), 'hangs from a joint, and nobody stands on that');
export type Seat = z.infer<typeof seatSchema>;
const seatsSchema = z.array(seatSchema).min(1).max(8);
/** What one can look into. What there is to be seen in there is up to whoever puts the thing somewhere. */
const holeSchema = z.strictObject({
  /** The middle of the hole and its radius, in the frame of the thing. One looks into it from the front. */
  at: pointSchema,
  r: z.number().min(0.06).max(0.6),
  /** A sheet on which the game writes who lives in there, and the tone of the letters. */
  name: z.strictObject({ at: pointSchema, size: z.tuple([long, long]), tone: wordSchema }).optional(),
});
export type Hole = z.infer<typeof holeSchema>;
/**
 * Something across the way, in the middle of a thing and from its one side to the other. One crosses it from its back to its
 * front, or the other way. wide: from one post to the other. high: its upper edge.
 */
const across = (low: number, high: number) =>
  z.strictObject({ wide: z.number().min(1.2).max(4), high: z.number().min(low).max(high) });
/** Nobody walks around it: whoever comes to it leaps over it. */
const hurdleSchema = across(0.15, 0.6);
/** Something that stands around. */
export const thingSchema = drawingSchema.extend({
  seats: seatsSchema.optional(),
  hole: holeSchema.optional(),
  hurdle: hurdleSchema.optional(),
  /** A ribbon that waits for whoever comes first. Its halves are joints that "part". */
  tape: across(0.5, 1.2).optional(),
});
export type Thing = z.infer<typeof thingSchema>;

/** Something that anybody can put up out of doors, wherever there is room for it. */
export const pieceArtSchema = shapesSchema.extend({
  moves: movesSchema.optional(),
  solid: solidSchema.optional(),
  lamps: lampsSchema.optional(),
  seats: seatsSchema.optional(),
  hurdle: hurdleSchema.optional(),
  /** The tone that makes room for one of the colours of the furniture, as soon as somebody picks one. */
  paint: wordSchema.optional(),
});
export type PieceArt = z.infer<typeof pieceArtSchema>;

/**
 * What hangs on a boat because its owner has bought it: a lantern at the bow, for example. Its middle is where it is made
 * fast on the hull, and its front looks away from the boat.
 */
export const gearArtSchema = shapesSchema.extend({
  moves: movesSchema.optional(),
  /** Shines instead of the small lamp at the mast, which reaches five and a half metres. */
  lamps: lampsSchema.max(1).optional(),
});
export type GearArt = z.infer<typeof gearArtSchema>;

/** How something is carried: in the fist, on the open hand, in both arms, or hanging from the hand by its handle. */
export const HOLDS = ['fist', 'palm', 'hug', 'hang'] as const;
/** What one can do with something in one's hand. The game knows how each of them goes, a pack only picks one. */
export const USES = [
  /** Stands on the open hand, for a while, however one held it before. */
  'balance',
  /** Flies from one hand to the other. */
  'juggle',
  /** Spins on the open hand like a top. */
  'spin',
  /** One breathes on the pane in the middle of it and draws a face there. */
  'breathe',
  /** Stands on one's head until a drop of it falls on the nose. */
  'cool',
  /** One steps into it and leaves prints behind. */
  'step',
  /** One beats on it with both hands. */
  'drum',
  /** Tickles one's own nose until one sneezes. */
  'tickle',
  /** Can be lit, and shines on whatever is close to it. */
  'shine',
] as const;
/** A good, and what it is like in the hand. */
export const goodArtSchema = shapesSchema.extend({
  /** Left out for what is small and lies on the open hand. */
  hold: z
    .strictObject({
      how: z.enum(HOLDS),
      /** How large it is there: its longest side. */
      size: z.number().min(0.05).max(1.2),
      turn: z.tuple([degrees, degrees, degrees]).optional(),
      /** Where the hand is: 0 is its foot, and 1 its top. */
      grip: share.optional(),
    })
    .optional(),
  /** Left out for what one eats or sows, which is clear without a word. Whatever else has none can only be shaken. */
  use: z.enum(USES).optional(),
  /** For what shines: where its flame is, and how far its light reaches. */
  lamps: lampsSchema.max(1).optional(),
  /** The tone it leaves behind: in a pot that it is cooked in, and on the ground when one has stepped into it. */
  stain: wordSchema.optional(),
});
export type GoodArt = z.infer<typeof goodArtSchema>;

/** What grows on a field: one stage for every day, from the day it is sown to the day it is ripe. */
export const cropArtSchema = z.strictObject({
  /** The tone of what is sown, and of the leaves that fly up when it is picked. */
  seed: wordSchema,
  leaf: wordSchema,
  /** What comes up with it from below. */
  crumbs: z.enum(['earth', 'snow']).default('earth'),
  /** How a ripe field looks on a map. */
  map: hex,
  stages: z
    .array(
      z.strictObject({
        /** Plants in one row. A field always has five rows. */
        row: z.int().min(1).max(12),
        /** Each plant looks a little different from the one next to it. */
        looks: z.array(shapesSchema).min(1).max(8),
      }),
    )
    .min(2)
    .max(10),
});
export type CropArt = z.infer<typeof cropArtSchema>;

/** What work looks and sounds like: a saw in wood, a saw in ice, or a shuttle on a loom. */
export const WORKS = ['saw', 'icesaw', 'loom'] as const;
/** A workshop: how one works there, where one stands for it, and what one looks at. There the chips fly. */
export const craftArtSchema = shapesSchema.extend({
  moves: movesSchema.optional(),
  solid: solidSchema.optional(),
  work: z.enum(WORKS),
  stand: z.tuple([metres, metres]),
  look: pointSchema,
  /** Its roof on a map. */
  map: hex,
});
export type CraftArt = z.infer<typeof craftArtSchema>;

/** What lies around and can be picked up. The first spot shows the first look, and after the last it starts again. */
export const sourceArtSchema = z.strictObject({
  looks: z.array(shapesSchema).min(1).max(12),
  /** Whoever comes as close as this has it. */
  reach: z.number().min(0.5).max(3).default(1.2),
  /** Stands upright on a slope and gives way, like reeds. Everything else lies as the ground does. */
  sways: z.literal(true).optional(),
});
export type SourceArt = z.infer<typeof sourceArtSchema>;

/* ------------------------------------------------------------------ on paper */

/** A colour, the ink that all outlines on a map are drawn with, or the colour of the pennant that somebody has put up there. */
const penSchema = z.union([z.enum(['ink', 'pennant']), hex]);
const dotSchema = z.tuple([metres, metres]);
const drawn = { fill: penSchema.optional(), line: penSchema.optional(), wide: long.optional() };
/**
 * A small picture with a pen, for the maps. It is made of areas, ovals and lines, one on top of the other. In metres,
 * x to the right and y down, as on paper.
 */
const sketchOf = (most: number) =>
  z
    .array(
      z.union([
        z.strictObject({ area: z.array(dotSchema).min(3).max(60), ...drawn }),
        z.strictObject({ oval: z.tuple([metres, metres, long, long]), ...drawn }),
        z.strictObject({ stroke: z.array(dotSchema).min(2).max(60), line: penSchema, wide: long }),
      ]),
    )
    .min(1)
    .max(most);
export const sketchSchema = sketchOf(60);
/** What lies on the ground everywhere, all in one. */
export const strewnSchema = sketchOf(240);
export type Sketch = z.infer<typeof sketchSchema>;
