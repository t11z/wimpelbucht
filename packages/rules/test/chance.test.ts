import { describe, expect, it } from 'vitest';
import { chance, pick, seedOf } from '../src/index.ts';

const draw = (seed: number, count: number) => Array.from({ length: count }, chance(seed));

describe('chance', () => {
  it('draws the same numbers for the same seed and others for another', () => {
    expect(draw(7, 50)).toEqual(draw(7, 50));
    expect(draw(7, 50)).not.toEqual(draw(8, 50));
  });

  it('stays between 0 and 1 and spreads evenly', () => {
    const numbers = draw(3, 20_000);
    expect(numbers.every((n) => n >= 0 && n < 1)).toBe(true);
    for (let tenth = 0; tenth < 10; tenth += 1) {
      const share = numbers.filter((n) => Math.floor(n * 10) === tenth).length / numbers.length;
      expect(share).toBeGreaterThan(0.09);
      expect(share).toBeLessThan(0.11);
    }
  });

  it('gives every player and every day a seed of their own', () => {
    const seeds = ['mia', 'ben'].flatMap((name) => [1, 2, 3].map((day) => seedOf(9, name, day)));
    expect(new Set(seeds).size).toBe(6);
    expect(seedOf(9, 'mia', 1)).toBe(seeds[0]);
  });
});

describe('pick', () => {
  it('finds every entry sooner or later, and none in an empty list', () => {
    const roll = chance(1);
    const list = ['a', 'b', 'c'];
    expect(new Set(Array.from({ length: 60 }, () => pick(roll, list))).size).toBe(3);
    expect(() => pick(roll, [])).toThrow();
  });
});
