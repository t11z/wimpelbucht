import { describe, expect, it } from 'vitest';
import { type Ground, isFree, type Obstacle, reach, type Spot, shoreAt } from '../src/index.ts';

const rim: Spot[] = [
  [-10, -10],
  [10, -10],
  [10, 10],
  [-10, 10],
];
const ground = { rim } as Ground;
const wall = (x: number, w: number, d: number): Obstacle => ({
  stand: { at: [x, 0], turn: 0 },
  solid: { round: [], boxes: [{ x: 0, z: 0, w, d }] },
});

describe('the way across an island', () => {
  it('knows how far it is to the rim', () => {
    expect(shoreAt(ground, [0, 0])).toBe(10);
    expect(shoreAt(ground, [9, 0])).toBe(1);
    expect(shoreAt(ground, [12, 0])).toBe(-2);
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
});
