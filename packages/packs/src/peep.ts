import { idSchema, MOODS, TIMBRES, wordSchema } from '@wimpelbucht/rules';
import { z } from 'zod';
import { degrees, drawingSchema, hexSchema, metres, pointSchema } from './art.ts';
import { GONE, HOWS } from './scene.ts';

/*
 * A scene is a short play in a box, and one only gets to see it by looking through a hole. It consists of beats. Something
 * happens in each of them, and somebody may say a sentence, or the game tells it. Then it waits until whoever looks in has
 * read that. Nobody can miss anything, however slowly they read.
 *
 * The middle of the hole is the middle of everything, and its radius is 1. Whoever looks in stands in front of it, towards
 * +z, and sees what lies behind it. So everything in here has a z below zero. It is dark in there until somebody shines a
 * light through the hole.
 */

const second = z.number().min(0).max(60);
const turned = z.tuple([degrees, degrees, degrees]);

/** What one can hear in there. The game knows what each of them sounds like. */
export const SOUNDS = [
  'knock',
  'steps',
  'tick',
  'nibble',
  'crunch',
  'creak',
  'squeak',
  'rustle',
  'flap',
  'hop',
  'puff',
  'click',
  'pop',
  'buzz',
  'snore',
  'drip',
  'bell',
  'chime',
  'stamp',
  'page',
  'thud',
  'whoosh',
  /** The first line of the tune of the scene. */
  'tune',
] as const;
export type SoundName = (typeof SOUNDS)[number];

const keySchema = z
  .strictObject({
    when: z.tuple([second, second]),
    at: pointSchema.optional(),
    turn: turned.optional(),
    size: z.number().min(0.01).max(20).optional(),
    how: z.enum(HOWS).default('soft'),
    over: metres.optional(),
  })
  .refine(({ when: [from, to] }) => to >= from, 'ends before it begins')
  .refine(({ at, turn, size, over }) => at || turn || size !== undefined || over !== undefined, 'changes nothing');
const inOrder = (keys: readonly { when: readonly [number, number] }[]) =>
  keys.every(({ when }, n) => !n || when[0] >= (keys[n - 1]?.when[0] ?? 0));
const keysSchema = z.array(keySchema).min(1).max(48).refine(inOrder, 'are not in the order in which they begin');

/** Somebody or something that has a part in it, in a drawing of its own. */
const puppetSchema = drawingSchema.pick({ parts: true, moves: true, lamps: true }).extend({
  /** Where it is at the beginning, which way it looks, and how large it is. */
  at: pointSchema,
  turn: z.union([degrees, turned]).optional(),
  size: z.number().min(0.01).max(20).default(1),
  voice: z
    .strictObject({
      pitch: z.number().min(60).max(2000),
      pace: z.number().min(0.4).max(2),
      timbre: z.enum(TIMBRES),
    })
    .optional(),
  /** Its lamps burn from the start, or its eyes are shut. */
  lit: z.literal(true).optional(),
  asleep: z.literal(true).optional(),
  /** Looks to this place instead of at whoever looks in. */
  looks: pointSchema.optional(),
  /** Its place on every day of a round of so many. The seconds of these keys are days. */
  days: z.strictObject({ every: z.int().min(2).max(112), keys: keysSchema }).optional(),
});
export type Puppet = z.infer<typeof puppetSchema>;
/** What the small copy of whoever looks in can do. */
export const ACTIONS = ['wave', 'hop', 'think', 'peer'] as const;
/** Whoever looks in, as small as this. The game knows what they look like. */
const youSchema = z.strictObject({
  you: z.literal(true),
  at: pointSchema,
  turn: degrees.optional(),
  size: z.number().min(0.05).max(2),
});
export type You = z.infer<typeof youSchema>;

const doesSchema = z
  .strictObject({
    /** Left out for whatever stands there. */
    who: wordSchema.optional(),
    /** One joint alone. */
    joint: wordSchema.optional(),
    keys: keysSchema.optional(),
    /** Again and again, until somebody has read what is said meanwhile. So many seconds each time. */
    every: z.number().min(0.2).max(60).optional(),
    /** How somebody feels from then on, what else they do then, whether their lamps burn, and whether they sleep. */
    t: second.optional(),
    feels: z.enum(MOODS).optional(),
    act: z.enum(ACTIONS).optional(),
    shines: z.boolean().optional(),
    asleep: z.boolean().optional(),
    looks: z.union([pointSchema, z.literal('out')]).optional(),
  })
  .refine(
    ({ keys, feels, act, shines, asleep, looks }) =>
      keys || feels || act || shines !== undefined || asleep !== undefined || looks,
    'does nothing',
  )
  .refine(({ keys, every }) => !every || keys, 'does nothing again and again');
export type Does = z.infer<typeof doesSchema>;

const beatSchema = z.strictObject({
  /** What is said, by its name among the lines of the hole, and who says it. That is left out if the game tells it. */
  line: wordSchema.optional(),
  by: wordSchema.optional(),
  /** So many seconds at least. It takes as long as whatever happens in it. */
  long: z.number().min(0.1).max(60).optional(),
  does: z.array(doesSchema).max(60).default([]),
  sounds: z
    .array(z.strictObject({ t: second.default(0), make: z.enum(SOUNDS) }))
    .max(40)
    .default([]),
  /** How bright the light is that somebody holds up to the hole, from now on: 1 is as ever, and 0 is out. */
  light: z.number().min(0).max(2).optional(),
});
export type Beat = z.infer<typeof beatSchema>;

/**
 * What is different if somebody asks in there after what has gone from the island today. Everybody is at home then, and "does"
 * says how they are found. Whoever has it shows it: that is "gone" in the beats of "yes", as if it had a part of its own. It
 * stands on "at", looks to the front, and is as large as "size" from end to end, whatever it is. Nobody sees it until a beat
 * brings it to the size 1. on: somebody has it with them, so "at" is counted from them, and it goes wherever they go.
 */
const askedSchema = z.strictObject({
  does: z.array(doesSchema).max(60).default([]),
  gone: z.strictObject({
    on: wordSchema.optional(),
    at: pointSchema,
    turn: z.union([degrees, turned]).optional(),
    size: z.number().min(0.2).max(2).default(0.9),
  }),
  yes: z.array(beatSchema).min(1).max(8),
  no: z.array(beatSchema).min(1).max(8),
});
export type Asked = z.infer<typeof askedSchema>;

export const sceneArtSchema = z.strictObject({
  /**
   * What stands in there. "walls" is whatever is around all of it, with the floor and the ceiling. No joint can be a part of
   * that, and the light falls right through it.
   */
  set: drawingSchema.pick({ parts: true, moves: true, lamps: true }).extend({ walls: drawingSchema.shape.parts }),
  cast: z
    .record(wordSchema, z.union([puppetSchema, youSchema]))
    .refine((cast) => !cast[GONE], `cannot have anybody in it who is called "${GONE}"`)
    .default({}),
  /**
   * What is told as long as it is dark, what one hears meanwhile, and how many seconds later one hears it again. "does" is
   * what is the case before anything happens: who is not there yet, and who is moving in the dark.
   */
  dark: z.strictObject({
    line: wordSchema,
    make: z.enum(SOUNDS).optional(),
    every: z.number().min(0.4).max(12).default(3),
    does: z.array(doesSchema).max(60).default([]),
  }),
  /** What white looks like in there, in the light and in the shade. Left out if it is the light of a lantern. */
  light: z.strictObject({ lit: hexSchema, dark: hexSchema }).optional(),
  beats: z.array(beatSchema).min(1).max(16),
  /** Somebody sings: how high every note is, 69 is the A of an orchestra, and how many beats long. */
  tune: z
    .array(z.tuple([z.int().min(40).max(100), z.number().min(0.1).max(4)]))
    .min(2)
    .max(48)
    .optional(),
  /** Nobody gets the tune out of their head again so soon. */
  catching: z.literal(true).optional(),
  asked: askedSchema.optional(),
});
export type SceneArt = z.infer<typeof sceneArtSchema>;

/* ------------------------------------------------------------------ the hole itself, on an island */

/** Once in a while there is something else to be seen. All that is said here has to be the case. */
const whenSchema = z
  .strictObject({
    phases: z
      .array(z.enum(['day', 'evening', 'night']))
      .min(1)
      .max(2)
      .optional(),
    /** From one day to another of every round of so many days. The first day of a round is 0. */
    days: z
      .strictObject({ every: z.int().min(2).max(112), from: z.int().min(0).max(111), to: z.int().min(0).max(111) })
      .refine(({ every, from, to }) => from <= to && to < every, 'has no such days')
      .optional(),
    /** One has seen what there is in all other holes of the island. */
    seen: z.literal(true).optional(),
  })
  .refine(({ phases, days, seen }) => phases || days || seen, 'says nothing');

/** Eyes that look out of the dark: where in the hole, and how large, both as a share of its radius. */
const outSchema = z
  .array(
    z.strictObject({
      at: z.tuple([z.number().min(-1).max(1), z.number().min(-1).max(1)]),
      r: z.number().min(0.03).max(0.6),
    }),
  )
  .max(8);
/**
 * Something with a hole that one can look into, and what there is to be seen in there. It is on a wall or on a trunk, so its
 * place is x, metres above the water, z, and one stands in front of it.
 */
export const peepSchema = z.strictObject({
  thing: wordSchema,
  at: pointSchema,
  turn: degrees.optional(),
  eyes: outSchema.default([]),
  /** The sheet with the name on it hangs crooked, or upside down. */
  tips: degrees.optional(),
  /** The tone of what the hole is in, if that is neither the tree nor the wall of the island itself. */
  wall: wordSchema.optional(),
  /** What there is to be seen: the first one that is on right now. The last one always is. */
  scenes: z
    .array(
      z.strictObject({
        scene: idSchema,
        when: whenSchema.optional(),
        /** Then the name on the sheet is that of whoever looks at it. */
        own: z.literal(true).optional(),
        /** Then others look out of the dark, or nobody does. */
        eyes: outSchema.optional(),
      }),
    )
    .min(1)
    .max(4)
    .refine(
      (scenes) => scenes.every(({ when }, n) => Boolean(when) === n < scenes.length - 1),
      'the last one, and only that, is always on',
    ),
});
export type PeepArt = z.infer<typeof peepSchema>;
