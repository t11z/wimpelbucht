import { describe, expect, it } from 'vitest';
import { partSchema } from '../src/art.ts';
import { cornersOf, type Flat, outlineOf, slicesOf } from '../src/outline.ts';

const plate = (path: string, more = {}) => ({ shape: 'plate', path, thick: 0.1, tone: 'wood', ...more });
/** What is wrong with something flat along this path, or nothing. */
const wrong = (path: string, more = {}) =>
  partSchema.safeParse(plate(path, more)).error?.issues.map(({ message }) => message) ?? [];
const areaOf = (all: readonly Flat[]) =>
  Math.abs(
    all.reduce((sum, [x, y], n) => {
      const [to, end] = all[(n + 1) % all.length] as Flat;
      return sum + (x * end - to * y) / 2;
    }, 0),
  );

describe('the outline of something flat', () => {
  it('follows its path around all bends, in as many steps as the game takes', () => {
    const wide = (path: string) => {
      const xs = outlineOf(path, 10).map(([x]) => x);
      return [Math.min(...xs), Math.max(...xs)].map((v) => Number(v.toFixed(2)) + 0);
    };
    expect(wide('M-1,0 A1,1 0 0 1 1,0 A1,1 0 0 1 -1,0 Z')).toEqual([-1, 1]);
    expect(wide('M0,0 C0,1 2,1 2,0 S4,-1 4,0')).toEqual([0, 4]);
    expect(wide('M0,0 Q2,2 0,4 T0,8')).toEqual([-1, 1]);
    // What is small counts from where the line is, and two numbers may stand together as long as one can tell them apart.
    expect(outlineOf('M1,1l2,0v2h-2z', 10)).toEqual(outlineOf('M1 1H3V3H1Z', 10));
    expect(outlineOf('M.5.5L1-1-.5-.5Z', 10)).toEqual(outlineOf('M0.5,0.5 L1,-1 L-0.5,-0.5 Z', 10));
    // One step of a bend is straight, and an arc has two of them.
    expect(outlineOf('M0,0 Q1,1 2,0 Z', 1)).toEqual([
      [0, 0],
      [2, 0],
    ]);
    const half = 'M-1,0 A1,1 0 0 1 1,0 Z';
    expect(outlineOf(half, 1).map((at) => at.map((v) => Number(v.toFixed(9)) + 0))).toEqual([
      [-1, 0],
      [0, -1],
      [1, 0],
    ]);
    expect(cornersOf(half, 1)).toBeGreaterThanOrEqual(3);
  });

  it('is one line that never runs into itself', () => {
    expect(wrong('M0,0 H1 V1 H0 Z')).toEqual([]);
    expect(wrong('M0 0 H1 V1 L0 1 0 0Z')).toEqual([]);
    const itself = [expect.stringContaining('runs into itself between')];
    // It crosses itself, it only touches itself, and it goes back the way it came.
    expect(wrong('M0,0 L1,1 L1,0 L0,1 Z')).toEqual(itself);
    expect(wrong('M0,0 L2,0 L2,1 L1,0 L0,1 Z')).toEqual(itself);
    expect(wrong('M0,0 L1,0 L2,0 L1,0 L1,1 Z')).toEqual(itself);
    expect(wrong('M0,0 L1,0 L1,1 M3,0 L4,0 L4,1 Z')).toEqual(['draws more than one line']);
    expect(wrong('M0,0 L1,0 L1,1 Z L4,1')).toEqual(['goes on with "L" after it is closed']);
    expect(wrong('M0,0 L1,0 L2,0 Z')).toEqual(['has nothing inside']);
    expect(wrong('M0,0 H300 V1 Z')).toEqual(['reaches farther than 200 metres']);
  });

  it('has as many numbers behind every letter as it takes, and nothing between them', () => {
    expect(wrong('M0,0 L1,0 1 Z')).toEqual(['has 3 numbers behind "L", which takes 2']);
    expect(wrong('M0,0 L1,0 1,1 Z0')).toEqual(['has 1 numbers behind "Z", which takes 0']);
    for (const path of ['M0,,0 H1 V1 Z', 'M0,0 L1,--1 1,1 Z', 'M0,0, H1 V1 Z', 'M0,0 H1. V1 Z'])
      expect(wrong(path), path).toEqual([expect.stringContaining('has more than numbers behind')]);
    // A number is written out. Its letter would be one that no path has.
    expect(wrong('M0,0 H1e-3 V1 Z')).toContain('is no path');
  });

  it('bends as every other program would bend it', () => {
    const [none, itself] = [
      ['has an arc that ends where it begins'],
      [expect.stringContaining('asks which way around')],
    ];
    expect(wrong('M0,0 A1,1 0 1 1 0,0 Z')).toEqual(none);
    expect(wrong('M0,0 A1,1 0 2 1 1,1 Z')).toEqual(itself);
    expect(wrong('M0,0 Q1,0 1,1 S0,2 -1,1 Z')).toEqual(['goes on with "S" where there is no such bend before']);
    expect(wrong('M0,0 C1,0 1,1 0,1 T-1,0 Z')).toEqual(['goes on with "T" where there is no such bend before']);
  });

  it('has room for its edges', () => {
    const square = 'M0,0 H0.1 V0.1 H0 Z';
    expect(wrong(square, { edge: 0.025 })).toEqual([]);
    expect(wrong(square, { edge: 0.03 })).toEqual(['has room for an edge of 0.025 at most']);
    expect(wrong(square, { edge: 0.01, thick: 0.02 })).toEqual(['has nothing left between its two edges']);
  });

  it('is cut into slices where it has a dent, and they have the same inside', () => {
    const [square, corner, star] = ['M0 0H2V2H0Z', 'M0 0H2V2H1V1H0Z', 'M0 0L1 0.3 2 0 1.7 1 2 2 1 1.7 0 2 0.3 1Z'].map(
      (path) => outlineOf(path, 10),
    ) as [Flat[], Flat[], Flat[]];
    expect([square, corner, star].map((one) => slicesOf(one).length)).toEqual([1, 2, 6]);
    for (const one of [square, corner, star, outlineOf('M0,0 Q1,1 2,0 A1,1 0 0 1 0,0 Z', 10)])
      expect(slicesOf(one).reduce((sum, slice) => sum + areaOf(slice), 0)).toBeCloseTo(areaOf(one), 9);
  });
});
