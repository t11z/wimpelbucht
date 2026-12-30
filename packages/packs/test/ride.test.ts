import { describe, expect, it } from 'vitest';
import { checkSlide } from '../src/check.ts';
import {
  courseOf,
  type Gutter,
  type Rope,
  rideOn,
  type SlideArt,
  towards,
  tryOut,
  wallsOf,
  wayOf,
} from '../src/index.ts';
import { bellsOn, gatesOf, nearOn, restOn, rimAt, sideOf } from '../src/ride.ts';
import { packOf, tree } from './sample.ts';

const slide = packOf().art.slides['sample.ropeway'] as Gutter;
const course = courseOf(slide.path);

/** Down to the end, with so many pictures a second. */
function down(rate: number, side: number, one: SlideArt = slide) {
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
    expect(nearOn(slide, course, right).far).toBeCloseTo(12, 0);
    expect(nearOn(slide, course, right).right).toBeCloseTo(0.4, 1);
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

describe('a rope', () => {
  const { kind, path, wide, rim, thick, open, posts, gloss, made, ...common } = slide;
  const rope: Rope = {
    ...common,
    kind: 'rope',
    path: [
      [0, 14, 0],
      [4, 12.4, 20],
      [22, 10.8, 32],
      [44, 9, 30],
    ],
    ties: [
      [0, 14.2, -2],
      [47, 8.8, 29.7],
    ],
    sags: 0.012,
    hang: 2.2,
    gate: { wide: 5, head: 'gate' },
    gusts: [{ from: 24, to: 34, side: 0.5 }],
    bells: [
      { at: 14, side: -0.6, tone: 72 },
      { at: 40, side: 0.6, tone: 76 },
    ],
    made: { rope: 'wood', leg: 'wood', gust: 'blue', bell: 'lamp', arm: 'dark' },
  };
  const way = wayOf(rope);

  it('runs through every place that holds it, and hangs through in between', () => {
    for (const [x, y, z] of rope.path) {
      const near = Array.from({ length: Math.ceil(way.long * 4) }, (_, n) => way.at(n / 4)).map((p) =>
        Math.hypot(p.x - x, p.y - y, p.z - z),
      );
      expect(Math.min(...near), `${x}`).toBeLessThan(0.3);
    }
    const [half] = [way.at(10.2)];
    expect(half.y).toBeLessThan((14 + 12.4) / 2 - 0.1);
    const [first] = gatesOf(rope, () => 0);
    expect(first?.legs.map(({ foot }) => foot[1])).toEqual([0, 0]);
    expect(first && Math.sign(first.turn)).toBe(1);
  });

  it('is found again from where somebody hangs', () => {
    for (const right of [-1.4, 0, 0.9]) {
      const rest = restOn(rope, way, { far: 30, right, speed: 6, aside: 0, nod: 0 });
      const { far, right: again } = nearOn(rope, way, rest);
      expect(Math.abs(far - 30)).toBeLessThan(0.35);
      expect(again).toBeCloseTo(right, 1);
      // However far one swings out, the rope is as long as ever.
      const { x, y, z } = way.at(30);
      expect(Math.hypot(rest.x - x, rest.y - y, rest.z - z)).toBeCloseTo(rope.hang, 5);
    }
  });

  it('swings whoever pushes to a side out there, and back again once they stop', () => {
    const { rider, move } = rideOn(rope);
    move(1.1, () => 1);
    expect(rider.right).toBeGreaterThan(0.6);
    let least = rider.right;
    for (let n = 0; n < 200 && !rider.over; n += 1) {
      move(1 / 60, () => 0);
      least = Math.min(least, rider.right);
    }
    expect(least).toBeLessThan(-0.3);
    expect(Math.abs(rider.right)).toBeLessThan(sideOf(rope) * 1.1);
  });

  it('lets one get at a bell from nearby, and nobody swings out too far for it', () => {
    const side = sideOf(rope);
    expect(bellsOn(rope, 13.9, 14.1, -side)).toEqual([0]);
    expect(bellsOn(rope, 13.9, 14.1, -0.6 * side + 0.6)).toEqual([0]);
    expect(bellsOn(rope, 13.9, 14.1, 0.3)).toEqual([]);
    expect(down(60, -1, rope).rung).toContain(0);
  });

  it('lets one ring all of its bells, and is faster in the wind', () => {
    const { idle, bells, first, fast } = tryOut(rope);
    expect(bells.rung).toEqual([0, 1]);
    expect(first.rung).toEqual([0, 1]);
    expect(fast.time).toBeLessThan(idle.time);
    expect(down(12, 0.4, rope).time).toBeCloseTo(down(120, 0.4, rope).time, 5);
    expect(down(60, 0, rope).heard.slice(-2)).toEqual(['line', 'end']);
  });

  it('hangs still again some time after the end', () => {
    const { rider, move } = rideOn(rope);
    while (!rider.over) move(0.1, () => 0);
    expect(Math.abs(rider.nod)).toBeGreaterThan(0.02);
    move(8, () => 0);
    expect(Math.abs(rider.nod)).toBeLessThan(0.02);
    expect(rider.far).toBeCloseTo(way.long, 1);
  });

  it('stops nobody who walks below it, except where its gates stand', () => {
    expect(wallsOf(rope, way, () => 0)).toHaveLength(5);
  });

  it('hangs clear of everything, and what is in its way is named', () => {
    const { content, art } = packOf(tree, { ships: true });
    const [isle, land] = [content.islands.treehouse, art.islands.treehouse];
    const [first] = isle?.slides ?? [];
    if (!isle || !land || !first) throw new Error('the tree has no rope');
    const now = { rope: art.slides.zipline as Rope, slide: first, ground: land };
    /** What the check says about the rope around the tree with something changed in it. */
    const about = (change: (one: typeof now) => void) => {
      const all = structuredClone(now);
      change(all);
      const said: string[] = [];
      checkSlide(all.slide, all.rope, isle, all.ground, (problem) => said.push(problem));
      return said.join('\n');
    };
    const { x, z } = wayOf(now.rope).at(60);
    expect(about(() => {})).toBe('');
    expect(about(({ rope }) => Object.assign(rope.gusts[0] ?? {}, { to: 40 }))).toContain(
      'is windy from 42 back to 40',
    );
    expect(about(({ ground }) => ground.plots.push([x, z, 5, 0]))).toContain('leads across plot');
    expect(about(({ ground }) => Object.assign(ground.sea, { solid: [] }))).toContain('is in the way of every boat');
    expect(about(({ rope }) => Object.assign(rope, { hang: 4 }))).toContain('touches the ground');
    expect(about(({ rope }) => rope.path.splice(0, 4, [0, 9, 6]))).toContain('runs into a trunk');
    expect(about(({ rope }) => Object.assign(rope.bells[3] ?? {}, { side: 0.9 }))).toContain('nobody rings all');
    // Right behind the first gate, which throws everybody to the other side.
    expect(about(({ rope }) => Object.assign(rope.bells[0] ?? {}, { at: 25.5, side: -0.7 }))).toContain(
      'whoever does not know the way sees a bell 0.7 seconds before it at best, and misses the one at 25.5',
    );
    expect(about(({ slide }) => Object.assign(slide.times[0] ?? {}, { seconds: 15 }))).toContain('nobody beats "zipp"');
  });
});
