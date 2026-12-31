import { describe, expect, it } from 'vitest';
import { check } from '../src/index.ts';
import { type Change, changed, dark, nightless, packOf } from './sample.ts';

const [LANTERN, SHOP] = ['art/gear/bowlantern.json', 'shop.json'];
/** What the check says about the night isle with these things changed in it. */
const about = (...changes: [string, Change | null][]) =>
  check(
    nightless,
    packOf(
      changes.reduce((from, [path, change]) => changed(path, change, from), dark),
      { ships: true },
    ),
  );
/** One more ball on the lantern. */
const ball = (at: number[], r = 0.05): [string, Change] => [
  LANTERN,
  ({ parts }) => parts.push({ shape: 'ball', r, at, tone: 'iron' }),
];
const drawn = (change: Change): [string, Change] => [LANTERN, change];
const sold = (change: Change): [string, Change] => [SHOP, ([one]) => change(one)];

describe('something that hangs on a boat', { timeout: 60_000 }, () => {
  it('is sold, and there is a picture of it', () => {
    expect(about()).toEqual([]);
    expect(about([LANTERN, null])).toContain('art/gear: there is no picture of "bowlantern"');
    expect(about(sold((one) => Object.assign(one, { id: 'other' }))).join('\n')).toContain(
      'nobody knows what "bowlantern" is a picture of',
    );
    // A ware that neither hangs on a boat nor teaches anything would be a name with a price.
    expect(about(sold((one) => Reflect.deleteProperty(one, 'gear'))).join('\n')).toContain(
      'sells nothing that a pack could show',
    );
    expect(about(sold(({ texts }) => Reflect.deleteProperty(texts.de, 'note'))).join('\n')).toContain(
      'does not say what it is good for',
    );
  });

  it('keeps to the room that there is at the bow of every boat', () => {
    const says = (said: string) => [`gear bowlantern: ${said}, and there is room for`];
    for (const [at, said] of [
      [[0.5, 1, 0.4], 'reaches 0.55 m to the side from where it is made fast'],
      [[-0.5, 1, 0.4], 'reaches 0.55 m to the side from where it is made fast'],
      [[0, 1.5, 0.4], 'reaches 1.55 m up from where it is made fast'],
      [[0, 1, 1.4], 'reaches 1.45 m ahead from where it is made fast'],
      [[0, 1, -0.5], 'reaches 0.55 m back from where it is made fast'],
    ] as const)
      expect(about(ball([...at])).find((one) => one.includes('reaches'))).toContain(says(said)[0]);
    expect(about(ball([0, -0.2, 0])).join('\n')).toContain('m down from where it is made fast');
  });

  it('is made fast, and shines from within itself', () => {
    expect(
      about(
        drawn((one) => Object.assign(one, { parts: [{ shape: 'group', at: [0, 0.1, 0], parts: one.parts }] })),
      ).join('\n'),
    ).toContain('hangs in the air above where it is made fast');
    expect(about(drawn(({ lamps }) => (lamps[0].at = [0, 0.7, 3]))).join('\n')).toContain(
      'has its light somewhere beside it',
    );
  });

  it('sways, and does nothing else', () => {
    expect(about(drawn(({ moves }) => Object.assign(moves[0], { does: 'flap' }))).join('\n')).toContain(
      'gear bowlantern',
    );
  });
});
