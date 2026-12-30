import { type Drawing, type Move, type Part, partsOf } from './art.ts';
import { pairOf } from './build.ts';
import type { Body, Limb } from './cast.ts';
import { type Extent, extentOf, type Skin, seenFrom, skinsOf, type Vec } from './extent.ts';

/*
 * Whether somebody with arms and legs gets along in the game like everybody else. Nobody has built them yet when this is
 * asked, so it is told from the numbers of their drawing: whether their feet are on the ground, whether everything hangs
 * where it turns, and whether they look out of their own head.
 */

/** No larger than the largest of those that the game has itself: how tall, how wide, and how far to the front and to the back. */
const [SMALL, TALL, WIDE, FRONT, BACK] = [0.7, 1.9, 1.6, 0.6, 0.8];
/** Whoever has shorter legs than this does not get along, and with longer ones nobody sits at a table. */
const [SHORT, LONG] = [0.1, 0.6];
/** So far beside something the place may lie where it turns. */
const NEAR = 0.1;
/** Nobody sees whether feet are a finger's breadth above the ground or in it. */
const SOLE = 0.02;
/** So far below their shoulders hands have to be. The game lifts them itself. */
const HANGS = 0.12;

/** What the face lies on is one soft skin. */
const SKULL: readonly Part['shape'][] = ['ball', 'slab', 'turned', 'limb', 'sweep', 'group'];
/** All other moves wait for something that only happens to things: that somebody rings, works, or fetches something. */
const MOVES: readonly Move['does'][] = ['speak', 'look', 'sway', 'wag', 'drip', 'flick', 'step'];

const near = (v: number) => Number(v.toFixed(2));

/** Somebody as they stand there, both arms and both legs and all, as one drawing. */
export const drawingOf = ({ legs, trunk, arms, head, moves }: Body): Drawing => ({
  parts: [...pairOf(legs).flat(), ...trunk.parts, ...pairOf(arms).flat(), ...head.skull, ...(head.parts ?? [])],
  ...(moves && { moves }),
});

/** Everything that is wrong with somebody's body besides what can be wrong with any drawing, one sentence each. */
export function checkStature(body: Body): string[] {
  const out = [...partsIn(body)];
  // Nobody measures somebody who is made of the wrong things.
  return out.length ? out : [...measures(body), ...looks(body)];
}

/* ------------------------------------------------------------------ what they are made of */

function* partsIn({ legs, trunk, arms, head, moves = [] }: Body): Generator<string> {
  for (const [what, pair] of Object.entries({ legs, arms }))
    for (const part of partsOf(pair.parts)) {
      if (part.shape === 'joint')
        yield `"${part.id}" would be on both of its ${what}: a joint has to be in "left" or in "right"`;
      if (part.shape === 'words') yield `has letters on both of its ${what}, and one could not read those on the left`;
    }
  for (const { shape } of partsOf(head.skull))
    if (!SKULL.includes(shape)) yield `has a "${shape}" for a skull, and no face lies flat on that`;
  const all = [legs, arms].flatMap(({ parts, left = [], right = [] }) => [...parts, ...left, ...right]);
  for (const part of partsOf([...all, ...trunk.parts, ...head.skull, ...(head.parts ?? [])])) {
    if (part.shape === 'lid') yield 'has a "lid" on it, and its eyes belong to its face';
    if ('matter' in part && part.matter) yield `is partly made of "${part.matter}", which is only for what grows`;
  }
  for (const { joint, does } of moves)
    if (!MOVES.includes(does)) yield `"${joint}" would "${does}", and people never do that`;
}

/* ------------------------------------------------------------------ how they stand there */

const within = ([x, y, z]: Vec, { low, high }: Extent) =>
  [x, y, z].every((v, n) => v >= (low[n] ?? 0) - NEAR && v <= (high[n] ?? 0) + NEAR);

function* measures(body: Body): Generator<string> {
  const { legs, trunk, arms, head } = body;
  const all = extentOf(skinsOf(drawingOf(body).parts));
  const of = ({ parts }: Pick<Limb, 'parts'>) => extentOf(skinsOf(parts));
  const right = (pair: Body['arms']) => extentOf(skinsOf(pairOf(pair)[1]));
  const [leg, middle, arm, skull] = [right(legs), of(trunk), right(arms), of({ parts: head.skull })];

  const sole = leg.low[1];
  if (sole > SOLE) yield `stands ${near(sole)} metres above the ground`;
  if (all.low[1] < -SOLE) yield `reaches ${near(-all.low[1])} metres into the ground`;
  const tall = all.high[1];
  if (tall < SMALL || tall > TALL) yield `is ${near(tall)} metres tall, and has to be from ${SMALL} to ${TALL}`;
  const wide = Math.max(all.high[0], -all.low[0]) * 2;
  if (wide > WIDE) yield `is ${near(wide)} metres wide, and ${WIDE} are enough`;
  if (all.high[2] > FRONT) yield `reaches ${near(all.high[2])} metres to the front, and ${FRONT} are enough`;
  if (-all.low[2] > BACK) yield `reaches ${near(-all.low[2])} metres to the back, and ${BACK} are enough`;

  for (const [what, pair] of Object.entries({ legs, arms }))
    if (pair.hinge[0] <= 0)
      yield `has the wrong one of its ${what}: the right one belongs in the drawing, where x is above 0`;
  const hip = legs.hinge[1];
  if (hip < SHORT || hip > LONG)
    yield `has legs that are ${near(hip)} metres long, and they have to be from ${SHORT} to ${LONG}`;
  if (arm.low[1] > arms.hinge[1] - HANGS) yield 'has to let its arms hang down: the game lifts them when it wants to';
  // Arms, legs and head turn on the body, and each of them hangs there.
  for (const [what, hinge, own] of [
    ['legs', legs.hinge, leg],
    ['trunk', trunk.hinge, middle],
    ['arms', arms.hinge, arm],
    ['head', head.hinge, skull],
  ] as const) {
    if (!within(hinge, own)) yield `its ${what} would turn around a place that is nowhere near`;
    else if (!within(hinge, middle)) yield `its ${what} would hang in the air beside its trunk`;
  }
}

/* ------------------------------------------------------------------ what their face lies on */

function* looks({ head: { skull, face } }: Body): Generator<string> {
  const skins: Skin[] = skinsOf(skull);
  const on = seenFrom(skins);
  const { at, size } = face.eyes;
  const [[x, y], [rx, ry]] = [at, size];
  if (x < rx) yield 'has eyes that lie one on top of the other';
  const rim = Array.from({ length: 12 }, (_, n) => (n / 6) * Math.PI);
  // A head is not always the same on both sides.
  if (![-1, 1].every((s) => rim.every((a) => on(s * (x + rx * Math.cos(a)), y + ry * Math.sin(a)))))
    yield 'has eyes that reach beyond its head';
  const { mouth } = face;
  if (!mouth) return;
  if (![-mouth.wide, mouth.wide].every((u) => on(u, mouth.at)) || !on(0, mouth.at - mouth.wide / 2))
    yield 'has a mouth that reaches beyond its head';
  if (mouth.at > y - ry) yield 'has its mouth where its eyes are';
}
