import { describe, expect, it } from 'vitest';
import { type Part, partSchema, skinsOf } from '../src/index.ts';
import { measured, together, touch } from '../src/touch.ts';

const shape = (one: object) => measured(skinsOf([partSchema.parse({ tone: 'wood', ...one }) as Part]).flat());
const cube = (at: number[], more: object = {}) =>
  shape({ shape: 'slab', size: [1, 1, 1], round: 0.02, edge: 0.01, at, ...more });
const ball = (at: number[], r: number | number[] = 0.5) => shape({ shape: 'ball', r, at });

describe('whether two shapes touch', () => {
  it('is told by the gap between them, whichever way they lie', () => {
    const one = cube([0, 0, 0]);
    const cases: [string, ReturnType<typeof shape>, number][] = [
      ['side by side', cube([1.2, 0, 0]), 0.2],
      ['one above the other', cube([0.3, 1.1, -0.4]), 0.1],
      ['a ball above it', ball([0, 1.3, 0]), 0.3],
      ['a ball beside its edge', ball([1, 1, 0]), Math.SQRT1_2 - 0.5],
      ['a flat ball', ball([0, 0.9, 0], [2, 0.1, 2]), 0.3],
      ['a cube on its tip', cube([0, 0.5 + Math.SQRT1_2 + 0.15, 0], { turn: [0, 0, 45] }), 0.15],
    ];
    for (const [name, other, gap] of cases) {
      expect(touch(one, other, gap + 0.02), name).toBe(true);
      expect(touch(one, other, gap - 0.02), name).toBe(false);
      expect(touch(other, one, gap + 0.02), name).toBe(true);
      expect(touch(other, one, gap - 0.02), name).toBe(false);
    }
  });

  it('is so if one of them is inside the other or goes through it', () => {
    expect(touch(ball([0, 0, 0], 2), cube([0.1, 0.2, 0]), 0)).toBe(true);
    expect(touch(cube([0, 0, 0]), shape({ shape: 'limb', a: [0, -3, 0], b: [0.2, 3, 0], r: 0.05 }), 0)).toBe(true);
  });

  it('knows a hole when it sees one', () => {
    const ring = shape({ shape: 'ring', r: 1, thick: 0.1 });
    expect(touch(ring, ball([0, 0, 0], 0.6), 0.25)).toBe(false);
    expect(touch(ring, ball([0, 0, 0], 0.6), 0.35)).toBe(true);
    expect(touch(ring, ball([0.4, 0, 0], 0.6), 0)).toBe(true);
    const bow = {
      shape: 'sweep',
      path: [
        [-1, 0, 0],
        [0, 1.4, 0],
        [1, 0, 0],
      ],
      r: 0.05,
    };
    expect(touch(shape(bow), ball([0, 0.3, 0], 0.3), 0.1)).toBe(false);
  });
});

it('finds what hangs together by way of others', () => {
  const row = [0, 1.01, 2.02, 5, 6.01].map((x) => Object.assign(cube([x, 0, 0]), { x }));
  const groups = together(row, 0.03).map((group) => group.map(({ x }) => x));
  expect(groups).toEqual([
    [0, 1.01, 2.02],
    [5, 6.01],
  ]);
  expect(together(row, 0).length).toBe(5);
  expect(together([], 1)).toEqual([]);
});
