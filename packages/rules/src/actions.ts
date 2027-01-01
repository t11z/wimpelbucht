import { z } from 'zod';
import { TONES } from './house/looks.ts';
import { FEATS, idSchema as id, playerIdSchema, wordSchema } from './schemas.ts';
import { ROWS } from './world.ts';

/*
 * Everything a player can do. An action is plain data: the browser sends it, the server checks and
 * applies it, and the world is what follows from all of them in their order.
 */

const plot = z.int().min(0).max(99);
const row = z
  .int()
  .min(0)
  .max(ROWS - 1);
const bed = z.int().min(0).max(99);
const times = z.int().min(1).max(99);
const goods = z.record(id, z.int().min(1).max(9999));
const metre = z.int().min(-200).max(200);
const metres = z
  .array(z.tuple([metre, metre]))
  .min(1)
  .max(64);
const turn = z.int().min(0).max(3);
const tone = z.enum(TONES).nullable();
const house = z.string().min(1).max(6000);
/** Where a piece of furniture stands: the room west to east, north to south and by storey, and its first tile. */
const address = z.string().regex(/^[0-2]{3}[0-5]{2}$/);
const count = z.int().min(1).max(9999);
/** What was answered in a talk, by number from 0. */
const answers = z.array(z.int().min(0).max(2)).max(60);

export const actionSchema = z.discriminatedUnion('do', [
  // coming and going; whoever comes for the first time gets a crate at the beach
  z.strictObject({ do: z.literal('come') }),
  z.strictObject({ do: z.literal('leave') }),
  z.strictObject({ do: z.literal('sleep') }),
  z.strictObject({ do: z.literal('wake') }),
  z.strictObject({ do: z.literal('rest'), until: z.enum(['evening', 'night']) }),
  // on land
  z.strictObject({ do: z.literal('gather'), source: id, spot: z.int().min(0).max(99) }),
  z.strictObject({ do: z.literal('dig'), plot }),
  z.strictObject({ do: z.literal('install'), plot, craft: id }),
  z.strictObject({ do: z.literal('settle'), plot, house }),
  z.strictObject({ do: z.literal('clear'), plot }),
  z.strictObject({ do: z.literal('sow'), plot, crop: id }),
  z.strictObject({ do: z.literal('water'), plot, row }),
  z.strictObject({ do: z.literal('feed'), plot }),
  z.strictObject({ do: z.literal('harvest'), plot, row }),
  z.strictObject({ do: z.literal('make'), plot, times }),
  z.strictObject({ do: z.literal('invite'), plot, who: id }),
  z.strictObject({ do: z.literal('draw'), house: house.nullable() }),
  z.strictObject({ do: z.literal('build'), house }),
  z.strictObject({ do: z.literal('buy'), ware: id }),
  z.strictObject({ do: z.literal('trade'), trade: id, times }),
  z.strictObject({ do: z.literal('deliver'), order: id, count: times }),
  z.strictObject({ do: z.literal('step'), quest: id, answers }),
  z.strictObject({ do: z.literal('hoist') }),
  // with what one has in one's hand: null puts it away
  z.strictObject({ do: z.literal('carry'), good: id.nullable() }),
  z.strictObject({ do: z.literal('eat') }),
  // with the furniture in the own house
  z.strictObject({ do: z.literal('stash'), at: address, good: id, count }),
  z.strictObject({ do: z.literal('fetch'), at: address, place: z.int().min(0).max(99), count }),
  z.strictObject({ do: z.literal('flip'), at: address }),
  z.strictObject({ do: z.literal('tend'), at: address }),
  // in the own garden
  z.strictObject({ do: z.literal('plant'), bed, seed: id }),
  z.strictObject({ do: z.literal('sprinkle'), bed }),
  z.strictObject({ do: z.literal('pluck'), bed }),
  z.strictObject({ do: z.literal('shift'), bed, to: bed }),
  z.strictObject({ do: z.literal('tint'), bed }),
  z.strictObject({ do: z.literal('uproot'), bed }),
  // out of doors
  z.strictObject({ do: z.literal('put'), what: id, x: metre, z: metre, turn, tone, flower: id.nullable() }),
  /** Puts out a lantern, or lights it again. */
  z.strictObject({ do: z.literal('flick'), x: metre, z: metre }),
  z.strictObject({ do: z.literal('adjust'), x: metre, z: metre, to: z.tuple([metre, metre]), turn, tone }),
  z.strictObject({ do: z.literal('lift'), x: metre, z: metre }),
  z.strictObject({ do: z.literal('pave'), what: id, metres }),
  z.strictObject({ do: z.literal('bare'), metres }),
  // on the own stove, and at the evening fire
  z.strictObject({ do: z.literal('cook'), of: z.tuple([id, id, id]) }),
  z.strictObject({ do: z.literal('serve'), good: id }),
  // for the feast of the season
  z.strictObject({ do: z.literal('prepare'), order: id, good: id, count: times }),
  z.strictObject({ do: z.literal('celebrate') }),
  // with those who live in the wild
  z.strictObject({ do: z.literal('coax'), haunt: id, spot: z.int().min(0).max(99) }),
  z.strictObject({ do: z.literal('portray') }),
  // with somebody who lives there
  z.strictObject({ do: z.literal('show'), good: id }),
  z.strictObject({ do: z.literal('greet'), who: id, answers }),
  z.strictObject({ do: z.literal('give'), who: id, good: id }),
  z.strictObject({ do: z.literal('read'), who: id }),
  // down a slide: the time in hundredths of a second, and how many bells have rung
  z.strictObject({
    do: z.literal('slide'),
    slide: id,
    time: z.int().min(1).max(99_999),
    bells: z.int().min(0).max(99),
  }),
  // into the jar beside a sea chart, or with less than none out of it again
  z.strictObject({
    do: z.literal('pool'),
    chart: wordSchema,
    stars: z
      .int()
      .min(-99)
      .max(99)
      .refine((count) => count !== 0),
  }),
  // what has gone today is found with somebody
  z.strictObject({ do: z.literal('solve'), who: id }),
  // for one of the two laws that may come next
  z.strictObject({ do: z.literal('vote'), law: id }),
  // at sea
  z.strictObject({ do: z.literal('load'), goods }),
  z.strictObject({ do: z.literal('unload'), goods }),
  /** Gets into the boat of somebody else, or out of it again. */
  z.strictObject({ do: z.literal('board'), boat: playerIdSchema.nullable() }),
  z.strictObject({ do: z.literal('sail'), crew: id.nullable() }),
  z.strictObject({ do: z.literal('listen') }),
  z.strictObject({ do: z.literal('catch'), find: id }),
  z.strictObject({ do: z.literal('meet'), who: id, answers }),
  z.strictObject({ do: z.literal('achieve'), feat: z.enum(FEATS) }),
  z.strictObject({ do: z.literal('land'), at: id }),
]);
export type Action = z.infer<typeof actionSchema>;
export type Deed = Action['do'];
export type ActionOf<D extends Deed> = Extract<Action, { do: D }>;

export const DEEDS: readonly Deed[] = actionSchema.options.map((option) => option.shape.do.value);
