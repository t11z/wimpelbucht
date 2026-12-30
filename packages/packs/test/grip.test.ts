import { describe, expect, it } from 'vitest';
import { checkGrip } from '../src/grip.ts';
import { check, goodArtSchema, HOLDS, USES } from '../src/index.ts';
import { base, type Change, changed, packOf } from './sample.ts';

const board = (...size: number[]) => ({ shape: 'slab', size, round: 0.01, edge: 0.005, tone: 'ice' });
const pane = board(0.8, 0.8, 0.04);
const good = (more: object, parts: object[] = [pane]) => goodArtSchema.parse({ parts, ...more });
const held = (how: string, use?: string, size = 0.5) => good({ hold: { how, size }, ...(use ? { use } : {}) });

describe('what one can do with a good in the hand', () => {
  it('goes with one way to hold it or with all of them', () => {
    const goes = (use: string) => HOLDS.filter((how) => !checkGrip(held(how, use), {}).length);
    expect(Object.fromEntries(USES.map((use) => [use, goes(use)]))).toEqual({
      ...Object.fromEntries(USES.map((use) => [use, [...HOLDS]])),
      drum: ['hug'],
      breathe: ['fist', 'palm'],
      tickle: ['fist', 'palm'],
    });
    const eats = (eaten: 'bite' | 'spoon' | 'sip' | 'lick') =>
      HOLDS.filter((how) => !checkGrip(held(how), { eaten }).length);
    expect([eats('bite'), eats('spoon'), eats('sip'), eats('lick')]).toEqual([
      [...HOLDS],
      ['hug'],
      ['fist', 'palm'],
      ['fist', 'palm'],
    ]);
    expect(checkGrip(held('fist', 'drum'), {})).toEqual(['"drum" goes with "hug", and one holds it by "fist"']);
  });

  it('is clear without a word for what is small', () => {
    expect(checkGrip(good({}), { eaten: 'bite' })).toEqual([]);
    expect(checkGrip(good({}), { eaten: 'spoon' })).toEqual([]);
    expect(checkGrip(good({ use: 'tickle' }), {})).toEqual([]);
    expect(checkGrip(good({ use: 'drum' }), {})).toHaveLength(1);
  });

  it('is only one thing', () => {
    expect(checkGrip(good({ use: 'juggle' }), { eaten: 'bite' })).toEqual([
      'is eaten, so nobody ever gets to "juggle" it',
    ]);
  });

  it('needs an even pane to breathe on', () => {
    const breathes = (parts: object[], hold: object = {}) =>
      checkGrip(good({ use: 'breathe', hold: { how: 'fist', size: 0.5, ...hold } }, parts), {}).length === 0;
    const frame = [-0.4, 0.4].flatMap((v) => [
      { ...board(0.9, 0.08, 0.08), at: [0, v, 0] },
      { ...board(0.08, 0.9, 0.08), at: [v, 0, 0] },
    ]);
    expect(breathes([pane])).toBe(true);
    expect(breathes([pane, ...frame])).toBe(true);
    // It may lean, just as it did where it was drawn, and have scratches.
    const scratch = { shape: 'limb', a: [-0.1, -0.1, 0.02], b: [0.1, 0.1, 0.02], r: 0.016, tone: 'wood' };
    expect(breathes([{ shape: 'group', turn: [-20, 10, 4], parts: [pane, scratch, ...frame] }])).toBe(true);
    // A pane lying on its back stands up in the hand.
    const lies = board(0.8, 0.04, 0.8);
    expect([breathes([lies]), breathes([lies], { turn: [90, 0, 0] })]).toEqual([false, true]);
    // Too small, no pane in the frame, round like a drum, and a glass with a handle that is not in the middle.
    expect(breathes([pane], { size: 0.24 })).toBe(false);
    expect(breathes(frame)).toBe(false);
    expect(breathes([{ shape: 'ball', r: 0.4, tone: 'wood' }])).toBe(false);
    const stick = { shape: 'limb', a: [0, -1.2, 0], b: [0, -0.4, 0], r: 0.04, tone: 'wood' };
    expect(breathes([pane, stick])).toBe(false);
  });

  it('is asked of every good of a pack', () => {
    const said = (change: Change) => check(base, packOf(changed('art/goods/rope.json', change)));
    expect(said((one) => Object.assign(one, { use: 'drum' }))).toEqual([
      'good sample.rope: "drum" goes with "hug", and one holds it by "fist"',
    ]);
    expect(said((one) => Object.assign(one, { stain: 'rope' }))).toEqual([
      'good sample.rope: has a stain, and never leaves it anywhere',
    ]);
  });
});
