import { describe, expect, it } from 'vitest';
import { courseOf, rideOn, type SlideArt, towards, tryOut, wallsOf } from '../src/index.ts';
import { bellsOn, nearOn, rimAt, sideOf } from '../src/ride.ts';
import { packOf } from './sample.ts';

const slide = packOf().art.slides['sample.ropeway'] as SlideArt;
const course = courseOf(slide.path);

/** Down to the end, with so many pictures a second. */
function down(rate: number, side: number, one = slide) {
  const { rider, move } = rideOn(one);
  const heard: string[] = [];
  for (let n = 0; n < rate * 60 && !rider.over; n += 1)
    heard.push(...move(1 / rate, towards(one, side)).map(({ what }) => what));
  return { ...rider, heard };
}

describe('the way down a slide', () => {
  it('begins and ends where the pack says, and never jumps in between', () => {
    const [first, last] = [slide.path[0], slide.path.at(-1)] as [[number, number, number], [number, number, number]];
    const [from, to] = [course.at(0), course.at(course.long)];
    expect(Math.hypot(from.x - first[0], from.y - first[1], from.z - first[2])).toBeLessThan(0.01);
    expect(Math.hypot(to.x - last[0], to.y - last[1], to.z - last[2])).toBeLessThan(0.01);
    for (let s = 0.5; s <= course.long; s += 0.5) {
      const [a, b] = [course.at(s - 0.5), course.at(s)];
      expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), `${s}`).toBeCloseTo(0.5, 1);
      expect(Math.abs(b.turn - a.turn), `${s}`).toBeLessThan(0.5);
    }
  });

  it('leans to the inside of a bend, and not at all where it runs straight', () => {
    for (let s = 2; s < course.long - 2; s += 0.5) {
      const { bend, lean } = course.at(s);
      if (Math.abs(bend) > 0.2) expect(Math.sign(lean), `${s}`).toBe(Math.sign(bend));
    }
    const straight = courseOf([
      [0, 5, 0],
      [0, 4, 10],
      [0, 3, 20],
      [0, 2, 30],
    ]);
    expect(straight.at(15).lean).toBeCloseTo(0);
    expect(straight.long).toBeCloseTo(Math.hypot(3, 30), 1);
  });

  it('finds a place on it again', () => {
    const { x, y, z, turn } = course.at(12);
    const right = { x: x - Math.cos(turn) * 0.4, y, z: z + Math.sin(turn) * 0.4 };
    expect(nearOn(course, right).far).toBeCloseTo(12, 0);
    expect(nearOn(course, right).right).toBeCloseTo(0.4, 1);
  });

  it('is in nobody’s way where one walks below it, or across its open end', () => {
    const high = 0.46;
    const walls = wallsOf(slide, course, () => high);
    const near = (metres: number) => {
      const { x, z } = course.at(metres);
      return walls.some(([wx, wz, r]) => r > 0.6 && Math.hypot(wx - x, wz - z) < 0.3);
    };
    expect(near(0)).toBe(false);
    expect(near(14)).toBe(true);
    expect(rimAt(slide, course, course.long - 0.5)).toBe(0);
    expect(near(course.long - 1.2)).toBe(false);
  });
});

describe('a ride', () => {
  it('goes the same on a slow device as on a fast one', () => {
    const [fast, slow] = [down(120, 0.3), down(12, 0.3)];
    expect(slow.time).toBeCloseTo(fast.time, 5);
    expect(slow.rung).toEqual(fast.rung);
    expect(fast.over).toBe(true);
    expect(fast.heard.slice(-2)).toEqual(['line', 'end']);
  });

  it('rings the bells one steers against, and no other', () => {
    const [first] = slide.bells;
    if (!first) throw new Error('No bell.');
    expect(down(60, first.side).rung).toContain(0);
    expect(down(60, -1).rung).not.toContain(0);
    expect(tryOut(slide).bells.rung).toEqual([0, 1]);
    expect(bellsOn(slide, first.at - 0.1, first.at + 0.1, first.side * sideOf(slide))).toEqual([0]);
    expect(bellsOn(slide, first.at + 0.1, first.at + 0.3, first.side * sideOf(slide))).toEqual([]);
  });

  it('is faster on blank ice, and slower in the snow at the rim', () => {
    const blank = { ...slide, gloss: [{ from: 4, to: 24, side: 0 }] };
    const dull = { ...slide, gloss: [] };
    expect(down(60, 0, blank).time).toBeLessThan(down(60, 0, dull).time);
    expect(down(60, 1, dull).time).toBeGreaterThan(down(60, 0, dull).time);
  });

  it('never gets stuck, but whoever tries it out says where one would have to push', () => {
    const flat = {
      ...slide,
      gloss: [],
      path: slide.path.map(([x, , z]): [number, number, number] => [x, 3, z]),
    };
    const tried = tryOut(flat);
    expect(tried.idle.crept).toBeGreaterThan(5);
    expect(down(60, 0, flat).over).toBe(true);
    expect(tryOut(slide).idle.crept).toBe(0);
  });
});
