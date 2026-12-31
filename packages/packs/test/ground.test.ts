import { describe, expect, it } from 'vitest';
import { drownedAt } from '../src/ground.ts';
import {
  type Footing,
  footingOf,
  type Ground,
  groundSchema,
  type Land,
  type Obstacle,
  reach,
  type Spot,
} from '../src/index.ts';

const RAD = Math.PI / 180;
const at = (turn: number, far: number): Spot => [Math.sin(turn * RAD) * far, Math.cos(turn * RAD) * far];
const wood = {
  earth: 'earth',
  planks: ['plank'],
  beam: 'beam',
  post: 'post',
  rope: 'rope',
  lantern: 'lantern',
};
const tones = { ...wood, bark: 'bark', groove: 'groove' };
/** A meadow in the south, stairs that wind up to the east and the north, and two decks: one beside the stairs, one on top. */
const tree = groundSchema.parse({
  kind: 'tree',
  high: [0.6, 1],
  rim: Array.from({ length: 36 }, (_, n) => {
    const turn = n * 10 - 180;
    return at(turn, Math.abs(turn) < 70 ? 20 : 6);
  }),
  middle: [0, 2],
  beach: [[0, 20, 6]],
  trunk: { r: [6, 5, 5, 5.4], high: 12, roots: [[-30, 9, 0.6]] },
  stairs: [
    {
      far: 8,
      way: [
        [10, 1],
        [80, 4],
        [95, 4],
        [290, 12],
      ],
    },
  ],
  decks: [
    { at: at(87.5, 17), r: 5, high: 4 },
    { at: [0, 0], r: 5.6, high: 12, sides: 16 },
  ],
  bridges: [{ from: [...at(87.5, 7.9), 0], to: [0, 0, 0], wide: 1.8 }].map((one) => {
    const [a, b] = [at(87.5, 7.9), at(87.5, 12.1)];
    return { ...one, from: [a[0], 4, a[1]], to: [b[0], 4, b[1]] };
  }),
  tones,
});
/** Open land: a hill in the west that is level on top, a hollow in the east, a beach in the south and a jetty beside it. */
const open = {
  kind: 'land',
  high: [0.6, 1.4],
  rim: Array.from({ length: 36 }, (_, n) => at(n * 10, 24)),
  middle: [0, 0],
  beach: [[0, 24, 6]],
  hills: [
    { at: [-10, 0], r: 10, flat: 4, high: 3 },
    { at: [9, -4], r: 7, flat: 3, high: -0.8 },
  ],
  bridges: [{ from: [12, 0.62, 20], to: [16, 0.62, 29], wide: 2, rails: false }],
  tones: wood,
};
const goes = (ground: Footing, from: Spot, more: Obstacle[] = []) =>
  reach(
    { inside: ground.inside, away: ground.rim, floor: ground.high },
    [{ stand: { at: [0, 0] }, solid: { round: [...ground.solid], boxes: [] } }, ...more],
    from,
  );

describe('the ground of an island', () => {
  it('is as high as its floe, and ends where that ends', () => {
    const floe = { kind: 'floe', high: 0.5, rim: [at(0, 9), at(90, 9), at(180, 9), at(270, 9)] } as unknown as Ground;
    const ground = footingOf(floe);
    expect(ground.high([0, 0])).toBe(0.5);
    expect(ground.high([20, 0])).toBeLessThan(0);
    expect(ground.inside([20, 0])).toBeLessThan(0);
    expect(ground.sole([0, 0])).toBeNull();
  });

  describe('of a tree', () => {
    const ground = footingOf(tree);

    it('leads up around the trunk, step by step', () => {
      expect(ground.high(at(0, 14))).toBeCloseTo(0.9, 1);
      let last = ground.high(at(12, 7));
      for (let turn = 12; turn < 290; turn += 0.5) {
        const next = ground.high(at(turn, 7));
        expect(next - last).toBeGreaterThanOrEqual(0);
        expect(next - last).toBeLessThan(0.3);
        last = next;
      }
      expect(last).toBeCloseTo(12, 5);
    });

    it('has one height everywhere, and that is the upper one', () => {
      expect(ground.high([0, 0])).toBe(12);
      expect(ground.high(at(87.5, 17))).toBe(4);
      // Beyond the end of the stairs one stands on the meadow again.
      expect(ground.high(at(320, 7))).toBeLessThan(1.1);
    });

    it('hangs in the air above the water, and stands firm on the meadow', () => {
      expect(ground.sole(at(87.5, 17))).toBeCloseTo(3.5, 5);
      expect(ground.sole(at(180, 7))).toBeGreaterThan(5);
      expect(ground.sole(at(0, 14))).toBeNull();
      expect(ground.sole(at(180, 30))).toBeNull();
      expect(ground.level(at(180, 30))).toBe(0);
    });

    it('lets one walk to every deck, and nobody through the air', () => {
      const gets = goes(ground, at(0, 14));
      expect(gets(at(40, 7))).toBe(true);
      expect(gets(at(87.5, 17))).toBe(true);
      expect(gets(at(200, 7))).toBe(true);
      expect(gets([0, 0])).toBe(true);
      expect(gets(at(180, 14))).toBe(false);
      // Whoever cannot pass the stairs gets to nothing above them: there is a railing between the heights.
      const gate: Obstacle = { stand: { at: at(45, 6.6) }, solid: { round: [{ x: 0, z: 0, r: 2 }], boxes: [] } };
      const stays = goes(ground, at(0, 14), [gate]);
      expect(stays(at(20, 7))).toBe(true);
      expect(stays(at(87.5, 17))).toBe(false);
      expect(stays([0, 0])).toBe(false);
    });

    it('runs out into the sea where there is a beach, and nowhere else', () => {
      expect(ground.high(at(0, 19.8))).toBeLessThan(0.05);
      expect(ground.high(at(55, 19.4))).toBeGreaterThan(0.5);
    });

    it('is wide enough where a bridge leads onto a deck, and ends at its sides', () => {
      for (let far = 7; far < 17; far += 0.1) expect(ground.inside(at(87.5, far))).toBeGreaterThan(0.55);
      expect(ground.inside(at(100, 10))).toBeLessThan(0);
    });
  });

  describe('of open land', () => {
    const land = groundSchema.parse(open) as Land;
    const ground = footingOf(land);

    it('rises on its hills, sinks in its hollows, and is level where they are', () => {
      expect(ground.high([0, 0])).toBeCloseTo(1.4, 5);
      for (const spot of [[-10, 0], [-7, 1], [-12, -3]] as Spot[]) expect(ground.high(spot)).toBeCloseTo(4.4, 5); // biome-ignore format: spots
      for (const spot of [[9, -4], [10, -6]] as Spot[]) expect(ground.high(spot)).toBeCloseTo(0.6, 5); // biome-ignore format: spots
      expect(ground.sole([-10, 0])).toBeNull();
      expect(ground.level([-10, 0])).toBeCloseTo(4.4, 5);
    });

    it('is nowhere too steep to walk on', () => {
      let steep = 0;
      for (let x = -22; x < 22; x += 0.5)
        for (let z = -22; z < 16; z += 0.5) {
          if (ground.inside([x, z]) < 1) continue;
          steep = Math.max(steep, Math.abs(ground.high([x + 0.1, z]) - ground.high([x, z])) / 0.1);
        }
      expect(steep).toBeGreaterThan(0.5);
      // The hem of the meadow rises as well, and both add up.
      expect(steep).toBeLessThan(0.9);
    });

    it('lets one walk up the hill and out onto the jetty', () => {
      const gets = goes(ground, [0, 10]);
      expect(gets([-10, 0])).toBe(true);
      expect(gets([9, -4])).toBe(true);
      expect(gets([14, 24.5])).toBe(true);
      expect(gets([0, 30])).toBe(false);
      expect(ground.sole([15, 26.7])).toBeCloseTo(0.12, 5);
    });

    it('stays above the water everywhere but on its beach', () => {
      expect(drownedAt(land)).toBeUndefined();
      const [, hollow] = land.hills;
      const deep = { ...land, hills: [{ ...(hollow as (typeof land.hills)[number]), high: -1.3 }] };
      const spot = drownedAt(deep) as Spot;
      expect(Math.hypot(spot[0] - 9, spot[1] + 4)).toBeLessThan(5);
    });

    it('refuses hills that nobody can walk on', () => {
      const hill = (more: object) =>
        groundSchema.safeParse({ ...land, hills: [{ at: [0, 0], r: 10, flat: 4, high: 3, ...more }] }).success;
      expect(hill({})).toBe(true);
      expect(hill({ flat: 8 })).toBe(false);
      expect(hill({ high: -3.5 })).toBe(false);
      expect(hill({ flat: 10, high: 0 })).toBe(false);
    });
  });

  it('refuses stairs that turn back or lead across themselves', () => {
    const stairs = (way: [number, number][]) => groundSchema.safeParse({ ...tree, stairs: [{ far: 8, way }] }).success;
    expect(stairs([[0, 1], [90, 4]])).toBe(true); // biome-ignore format: a way
    expect(stairs([[0, 1], [90, 4], [60, 6]])).toBe(false); // biome-ignore format: a way
    expect(stairs([[0, 1], [360, 9]])).toBe(false); // biome-ignore format: a way
  });
});
