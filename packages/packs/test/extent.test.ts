import { describe, expect, it } from 'vitest';
import { type Extent, extentOf, fills, type Part, partSchema, seenFrom, skinsOf } from '../src/index.ts';

const painted = (one: object) => ('parts' in one ? one : { tone: 'wood', ...one });
const skins = (...parts: object[]) => skinsOf(parts.map((one) => partSchema.parse(painted(one)) as Part));
const box = ({ low, high }: Extent) => [low, high].map((one) => one.map((v) => Number(v.toFixed(2)) + 0));

describe('how far a drawing reaches', () => {
  it('is told from its numbers, shape by shape', () => {
    const cases: [object, number[], number[]][] = [
      [{ shape: 'ball', r: [1, 2, 3], at: [1, 0, 0] }, [0, -2, -3], [2, 2, 3]],
      [{ shape: 'slab', size: [2, 1, 4], round: 0.1, edge: 0.05 }, [-1, -0.5, -2], [1, 0.5, 2]],
      [{ shape: 'limb', a: [0, 0, 0], b: [0, 2, 0], r: [0.5, 0.2] }, [-0.5, -0.5, -0.5], [0.5, 2.2, 0.5]],
      [
        {
          shape: 'turned',
          profile: [
            [0.4, 0],
            [1, 1],
            [0, 2],
          ],
        },
        [-1, 0, -1],
        [1, 2, 1],
      ],
      [{ shape: 'ring', r: 1, thick: 0.1 }, [-1.1, -1.1, -0.1], [1.1, 1.1, 0.1]],
      [{ shape: 'plate', path: 'M-1,-2 H1 V0 H-1 Z', thick: 0.2 }, [-1, 0, -0.1], [1, 2, 0.1]],
      [
        {
          shape: 'sweep',
          path: [
            [0, 0, 0],
            [0, 1, 0],
            [0, 2, 0],
          ],
          r: 0.1,
        },
        [-0.1, -0.1, -0.1],
        [0.1, 2.1, 0.1],
      ],
    ];
    for (const [part, low, high] of cases)
      expect(box(extentOf(skins(part))), JSON.stringify(part)).toEqual([low, high]);
  });

  it('is where the game puts its corners, and not only as large on the whole', () => {
    // A board whose corners are as round as it is high.
    const board = fills(skins({ shape: 'slab', size: [2, 1, 0.2], round: 0.5, edge: 0.05 }));
    expect([board([0.98, 0, 0]), board([0.5, 0.48, 0]), board([0.9, 0.4, 0])]).toEqual([true, true, false]);
    // Half a ring ends where it says, and is no rounder than that there.
    expect(box(extentOf(skins({ shape: 'ring', r: 1, thick: 0.1, arc: 180 })))).toEqual([
      [-1.1, 0, -0.1],
      [1.1, 1.1, 0.1],
    ]);
    // So does a part of a hose, wherever that is.
    const path = [0, 1, 3].map((y) => [0, y, 0]);
    expect(box(extentOf(skins({ shape: 'sweep', path, r: 0.1, from: 0.25, to: 0.9, open: true })))).toEqual([
      [-0.1, 0.75, -0.1],
      [0.1, 2.7, 0.1],
    ]);
    // With only one row it goes straight from its beginning to its end.
    const bow = [
      [-1, 0, 0],
      [0, 1, 0],
      [1, 0, 0],
    ];
    const over = (rows: number) => extentOf(skins({ shape: 'sweep', path: bow, r: 0.1, rows })).high[1];
    expect([over(1), over(20)].map((v) => Number(v.toFixed(2)))).toEqual([0.1, 1.1]);
    // A ribbon is neither round nor square.
    const line = [0, 1].map((y) => [0, y, 0]);
    const ribbon = fills(skins({ shape: 'band', path: line, wide: 0.5, thick: 0.4, across: [1, 0, 0] }));
    expect([ribbon([0.4, 0.5, 0.31]), ribbon([0.47, 0.5, 0.37])]).toEqual([true, false]);
  });

  it('knows the front of a rock, for whatever lies on it', () => {
    const rock = { shape: 'crag', r: [2, 2], high: 4, seed: 27 };
    const [round, flat] = [rock, { ...rock, front: [1.2, 0.1] }].map((one) => fills(skins(one)));
    const at = (y: number, before: number) => [0.2, y, 1.2 - 0.1 * y + before] as const;
    for (const y of [0.3, 0.8, 1.4]) {
      expect([flat?.(at(y, -0.02)), flat?.(at(y, 0.02))], `${y} m`).toEqual([true, false]);
      expect(round?.(at(y, 0.02)), `${y} m`).toBe(true);
    }
  });

  it('goes with whatever it is part of: turned, larger, on a joint, more than once', () => {
    const long = { shape: 'slab', size: [2, 0.2, 0.2], round: 0.05, edge: 0.02 };
    expect(box(extentOf(skins({ ...long, turn: 90 })))).toEqual([
      [-0.1, -0.1, -1],
      [0.1, 0.1, 1],
    ]);
    expect(box(extentOf(skins({ ...long, turn: [0, 0, 90], scale: 2 })))).toEqual([
      [-0.2, -2, -0.2],
      [0.2, 2, 0.2],
    ]);
    const arm = { shape: 'joint', id: 'arm', at: [0, 1, 0], parts: [{ ...long, tone: 'wood', at: [1, 0, 0] }] };
    expect(box(extentOf(skins({ shape: 'group', at: [3, 0, 0], parts: [arm] })))).toEqual([
      [3, 0.9, -0.1],
      [5, 1.1, 0.1],
    ]);
  });

  it('knows what one sees from the front, and what is in the way', () => {
    const on = seenFrom(skins({ shape: 'ball', r: 1 }));
    expect([on(0, 0), on(0.69, 0.69), on(0.75, 0.75), on(0, 1.1)]).toEqual([true, true, false, false]);
    // A chair is a seat on four legs, and there is nothing between them.
    const leg = (x: number, z: number) => ({ shape: 'limb', a: [x, 0, z], b: [x, 0.4, z], r: 0.03 });
    const chair = skins(
      { shape: 'slab', size: [0.5, 0.06, 0.5], round: 0.02, edge: 0.01, at: [0, 0.43, 0] },
      ...[-0.2, 0.2].flatMap((x) => [-0.2, 0.2].map((z) => leg(x, z))),
    );
    const there = fills(chair);
    expect([there([0, 0.43, 0]), there([0.2, 0.2, 0.2])]).toEqual([true, true]);
    expect([there([0, 0.2, 0]), there([0, 0.6, 0]), there([0.4, 0.43, 0])]).toEqual([false, false, false]);
  });

  it('has nothing where a line only goes around', () => {
    const ring = fills(skins({ shape: 'ring', r: 1, thick: 0.1 }));
    expect([ring([1, 0, 0]), ring([0, -1, 0]), ring([0, 0, 0]), ring([0.6, 0, 0])]).toEqual([true, true, false, false]);
    const path = [
      [0, 0, 0],
      [2, 1, 0],
      [2, 4, 0],
    ];
    const bough = fills(skins({ shape: 'sweep', path, r: [0.3, 0.2] }));
    expect([bough([2, 4, 0]), bough([2, 1, 0]), bough([0, 0, 0]), bough([1, 2, 0])]).toEqual([true, true, true, false]);
  });
});
