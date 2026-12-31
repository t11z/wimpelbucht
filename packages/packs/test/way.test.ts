import { describe, expect, it } from 'vitest';
import { isFree, type Obstacle, reach, type Spot, shoreAt } from '../src/index.ts';

const rim: Spot[] = [
  [-10, -10],
  [10, -10],
  [10, 10],
  [-10, 10],
];
const inside = (spot: Spot) => shoreAt({ rim }, spot);
const ground = { inside, away: 0.7 };
const wall = (x: number, w: number, d: number): Obstacle => ({
  stand: { at: [x, 0], turn: 0 },
  solid: { round: [], boxes: [{ x: 0, z: 0, w, d }] },
});

describe('the way across an island', () => {
  it('knows how far it is to the rim', () => {
    expect(inside([0, 0])).toBe(10);
    expect(inside([9, 0])).toBe(1);
    expect(inside([12, 0])).toBe(-2);
  });

  it('leads around what stands there, and ends where nobody gets through', () => {
    const there: Spot = [8, 0];
    expect(reach(ground, [], [-8, 0])(there)).toBe(true);
    expect(reach(ground, [wall(0, 0.5, 6)], [-8, 0])(there)).toBe(true);
    expect(reach(ground, [wall(0, 0.5, 9)], [-8, 0])(there)).toBe(false);
  });

  it('keeps a turned box where it is', () => {
    const turned: Obstacle = {
      stand: { at: [0, 0], turn: 90 },
      solid: { round: [], boxes: [{ x: 3, z: 0, w: 1, d: 0.2 }] },
    };
    // A quarter turn to the left takes what lies in the east to the north.
    expect(isFree([turned], [0, -3])).toBe(false);
    expect(isFree([turned], [3, 0])).toBe(true);
  });

  it('leads across something low for whoever stands above it, on stairs or on a gallery', () => {
    const low: Obstacle = {
      stand: { at: [0, 0], turn: 0 },
      solid: { round: [{ x: 0, z: 0, r: 1, high: 1.9 }], boxes: [{ x: 0, z: 4, w: 9, d: 5, high: 1.9 }] },
    };
    const stairs = (high: number) => () => high;
    expect(isFree([low], [0, 0])).toBe(false);
    expect(isFree([low], [0, 0], 0.36, stairs(1.8))).toBe(false);
    expect(isFree([low], [0, 0], 0.36, stairs(1.9))).toBe(true);
    expect(isFree([low], [0, 4], 0.36, stairs(2.3))).toBe(true);
    // On a hill or on a deck a thing is as high as anywhere else, and in the way of whoever stands beside it up there.
    expect(isFree([{ ...low, foot: 1.9 }], [0, 0], 0.36, stairs(1.9))).toBe(false);
    expect(isFree([{ ...low, foot: 1.9 }], [0, 0], 0.36, stairs(3.8))).toBe(true);
    // A wall is as high as the hall.
    expect(isFree([wall(0, 0.5, 6)], [0, 0], 0.36, stairs(2.3))).toBe(false);
    expect(reach({ ...ground, floor: stairs(2.3) }, [wall(0, 0.5, 9)], [-8, 0])([8, 0])).toBe(false);
  });
});
