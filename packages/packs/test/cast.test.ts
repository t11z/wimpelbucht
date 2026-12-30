import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  type Body,
  castArtSchema,
  checkBody,
  type Extent,
  extentOf,
  MOST,
  type Part,
  pairOf,
  skinsOf,
  weigh,
} from '../src/index.ts';
import { drawingOf } from '../src/stature.ts';
import { packOf } from './sample.ts';

/* Frau Muster, whom nobody knows but the sample. Whatever a body may not be, she is it here for the length of one line. */
const { cast, tones } = packOf().art;
const muster = cast['sample.mannequin'] as { body: Body; sign: unknown };
// biome-ignore lint/suspicious/noExplicitAny: whoever breaks something does not stick to the types
type Break = (body: any) => void;
const broken = (change: Break): Body => {
  const body = structuredClone(muster.body);
  change(body);
  return body;
};
const says = (change: Break) => checkBody(broken(change), tones);
/** A problem, and what has to be changed about her so that she has it. */
const finds = (cases: [string, Break][]) => {
  for (const [problem, change] of cases) expect(says(change).join('\n'), problem).toContain(problem);
};
const part = (more: object): Part =>
  ({ shape: 'ball', r: 0.05, fine: 12, tone: 'maple', at: [0, 0.5, 0], ...more }) as Part;
const board = (size: [number, number, number], more: object = {}) =>
  part({ shape: 'slab', size, round: 0.02, edge: 0.01, fine: 2, bevel: 1, ...more });
const near = ({ low, high }: Extent) => [...low, ...high].map((v) => Number(v.toFixed(3)));

describe('somebody with arms and legs', () => {
  it('has nothing wrong with them as they come with the sample', () => {
    expect(checkBody(muster.body, tones)).toEqual([]);
    expect(weigh(drawingOf(muster.body))).toBeLessThan(MOST.body);
  });

  it('is drawn on one side, and the other one is its mirror image', () => {
    const [left, right] = pairOf({ hinge: [0.1, 0.4, 0], parts: [part({ at: [0.2, 0.3, 0.1] })] });
    expect(near(extentOf(skinsOf(right)))).toEqual([0.15, 0.25, 0.05, 0.25, 0.35, 0.15]);
    expect(near(extentOf(skinsOf(left)))).toEqual([-0.25, 0.25, 0.05, -0.15, 0.35, 0.15]);
    // What only one of them has is drawn there where it is.
    const glove = part({ at: [-0.4, 0.3, 0] });
    const [one, other] = pairOf({ hinge: [0.1, 0.4, 0], parts: [part({ at: [0.2, 0.3, 0] })], left: [glove] });
    expect(near(extentOf(skinsOf(one)))[0]).toBe(-0.45);
    expect(near(extentOf(skinsOf(other)))[0]).toBe(0.15);
  });

  it('is there in the guide as well, and nothing is wrong with them', () => {
    const guide = readFileSync(new URL('../../../docs/PACKS.md', import.meta.url), 'utf8');
    const [, example = ''] = guide.match(/## Somebody with arms and legs[\s\S]*?```json\n([\s\S]*?)```/) ?? [];
    const one = castArtSchema.parse(JSON.parse(example)) as typeof muster;
    expect(checkBody(one.body, tones)).toEqual([]);
  });

  it('is known by a picture, because their house is on the map', () => {
    const { body, sign } = JSON.parse(JSON.stringify(muster));
    expect(castArtSchema.safeParse({ body, sign }).success).toBe(true);
    expect(castArtSchema.safeParse({ body }).success).toBe(false);
  });

  it('looks out of eyes that the game can draw', () => {
    const { body, sign } = JSON.parse(JSON.stringify(muster));
    const read = (change: Break) => {
      const one = structuredClone(body);
      change(one.head.face);
      return castArtSchema.safeParse({ body: one, sign }).success;
    };
    for (const look of ['round', 'cat', 'almond', 'button', 'sleepy'])
      expect(read((f) => (f.eyes.look = look))).toBe(true);
    // Whoever has a beak has no mouth, and nobody has to have brows.
    expect(
      read((f) => ['mouth', 'brows', 'cheeks', 'marks'].forEach((what) => void Reflect.deleteProperty(f, what))),
    ).toBe(true);
    const bad: Break[] = [
      (f) => (f.eyes.look = 'laser'),
      (f) => (f.eyes.iris = 'url(#x)'),
      (f) => (f.eyes.size = [0, 0.1]),
      (f) => (f.mouth.teeth = 'gold'),
      (f) => (f.marks = [{ path: 'M0,0"/><script>', fill: '#ffffff' }]),
      (f) => Reflect.deleteProperty(f, 'eyes'),
    ];
    for (const change of bad) expect(read(change), String(change)).toBe(false);
  });

  it('is made of what people are made of', () => {
    const joint = { shape: 'joint', id: 'bell', parts: [part({ at: [0, 0, 0] })] };
    const words = { shape: 'words', size: [0.1, 0.05], text: { de: 'HO' }, high: 0.03, tone: 'ink', at: [0.2, 0.4, 0] };
    finds([
      [
        '"bell" would be on both of its arms: a joint has to be in "left" or in "right"',
        ({ arms }) => arms.parts.push(joint),
      ],
      ['"bell" would be on both of its legs', ({ legs }) => legs.parts.push({ shape: 'group', parts: [joint] })],
      [
        'has letters on both of its arms, and one could not read those on the left',
        ({ arms }) => arms.parts.push(words),
      ],
      [
        'has a "ring" for a skull',
        ({ head }) => head.skull.push({ ...part({ shape: 'ring', thick: 0.01, sides: 6, arc: 360 }) }),
      ],
      [
        'has a "lid" on it, and its eyes belong to its face',
        ({ head }) => head.parts.push({ shape: 'lid', r: 0.1, tone: 'maple' }),
      ],
      [
        'is partly made of "leaf", which is only for what grows',
        ({ trunk }) => trunk.parts.push(part({ matter: 'leaf' })),
      ],
      ['"tag" would "ring", and people never do that', ({ moves }) => (moves[0].does = 'ring')],
      // the same as with all other drawings
      ['there is no joint "tail"', ({ moves }) => moves.push({ joint: 'tail', does: 'wag', turn: [0, 20, 0] })],
      ['there is no tone "gold"', ({ trunk }) => trunk.parts.push(part({ tone: 'gold' }))],
      ['triangles, and 60000 are enough', ({ trunk }) => trunk.parts.push(...Array(12).fill(part({ fine: 64 })))],
    ]);
  });

  it('stands on the ground and fits through a door', () => {
    const foot =
      (y: number): Break =>
      ({ legs }) =>
        (legs.parts = [{ ...legs.parts[0], at: [0.1, y, 0.04] }, legs.parts.at(-1)]);
    finds([
      ['stands 0.1 metres above the ground', foot(0.162)],
      ['reaches 0.05 metres into the ground', foot(0.012)],
      ['is 2.2 metres tall, and has to be from 0.7 to 1.9', ({ head }) => head.parts.push(part({ at: [0, 2.15, 0] }))],
      [
        'is 2 metres wide, and 1.6 are enough',
        ({ trunk }) => trunk.parts.push(board([2, 0.1, 0.1], { at: [0, 0.5, 0] })),
      ],
      [
        'reaches 0.7 metres to the front, and 0.6 are enough',
        ({ trunk }) => trunk.parts.push(part({ at: [0, 0.5, 0.65] })),
      ],
      [
        'reaches 0.9 metres to the back, and 0.8 are enough',
        ({ trunk }) => trunk.parts.push(part({ at: [0, 0.5, -0.85] })),
      ],
    ]);
  });

  it('turns where its limbs are', () => {
    const apart: Break = ({ arms }) => {
      arms.hinge[0] += 0.4;
      arms.parts = [part({ at: [0.565, 0.66, 0], r: [0.05, 0.12, 0.05] })];
      Reflect.deleteProperty(arms, 'right');
    };
    const high: Break = ({ arms }) => {
      arms.parts = [part({ at: [0.17, 0.8, 0] })];
      Reflect.deleteProperty(arms, 'right');
    };
    finds([
      ['has the wrong one of its arms: the right one belongs in the drawing', ({ arms }) => (arms.hinge[0] *= -1)],
      ['has the wrong one of its legs', ({ legs }) => (legs.hinge[0] = 0)],
      ['has legs that are 0.75 metres long, and they have to be from 0.1 to 0.6', ({ legs }) => (legs.hinge[1] = 0.75)],
      ['has to let its arms hang down', high],
      ['its head would turn around a place that is nowhere near', ({ head }) => (head.hinge[1] = 0.5)],
      ['its trunk would turn around a place that is nowhere near', ({ trunk }) => (trunk.hinge[2] = 0.6)],
      ['its arms would hang in the air beside its trunk', apart],
    ]);
  });

  it('has its face on its head', () => {
    finds([
      ['has eyes that lie one on top of the other', ({ head }) => (head.face.eyes.at[0] = 0.03)],
      ['has eyes that reach beyond its head', ({ head }) => (head.face.eyes.at[0] = 0.23)],
      ['has a mouth that reaches beyond its head', ({ head }) => (head.face.mouth.at = 0.84)],
      ['has its mouth where its eyes are', ({ head }) => (head.face.mouth.at = 1.08)],
    ]);
    // A head that leans to one side has room for only one of them.
    expect(says(({ head }) => (head.skull[0].at[0] = 0.12)).join()).toContain('has eyes that reach beyond its head');
  });
});
