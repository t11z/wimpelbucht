/*
 * The inside of a house for the feet: one storey at a time. Rooms with a floor and terraces can be walked
 * on, walls and furniture are solid, and stairs and doors lead on. All lengths in the frame of the house.
 */
import { stairSpot } from '../house/build.js';
import { BORDERS, field, keyOf, LEVELS, N, OPEN, parse, SHUT, sidesOf, WAY } from '../house/plan.js';
import { H, R, spot, stairCorner, stairUp, T } from '../house/shape.js';
import { placeOf, sizeOf, THINGS, TILE } from '../house/things.js';
import { local, outward, Terrain } from './terrain.js';

/** The clear width of a door in half: outside doors are narrower than the arches between two rooms. */
const GAP = { room: 0.74, terrace: 0.62 };
/** A piece of furniture leaves a little of its tiles free. */
const SLACK = 0.05;
const STAIR = 0.7;
/** So far from its rooms one is outside a house: behind its walls. */
const OUT = 0.3;
/** Where walls can stand on any storey. */
const SEAMS = BORDERS.map(parse).filter(({ axis, j }) => axis !== 'y' && !j);

/** Can one stand here, and on what? */
export function floorOf(plan, i, k, j) {
  if (i < 0 || k < 0 || i >= N || k >= N || j < 0) return null;
  if (plan.isRoom(i, k, j)) return plan.floorless(i, k, j) ? null : 'room';
  return j > 0 && plan.high[field(i, k)] === j && plan.of(keyOf('y', i, k, j - 1)) === WAY ? 'terrace' : null;
}

/** The staircases of a house: where they stand, and which storeys they join. Steps begin and end towards the room. */
export function stairsOf(plan) {
  const out = [];
  for (let k = 0; k < N; k += 1)
    for (let i = 0; i < N; i += 1)
      for (let j = 0; j < LEVELS; j += 1) {
        if (!stairUp(plan, i, k, j)) continue;
        const corner = stairCorner(plan, i, k);
        const [x, z] = spot(i, k);
        const [sx, sz] = stairSpot(corner);
        out.push({ i, k, from: plan.base(i, k, j), to: j + 1, x: x + sx, z: z + sz, side: corner < 2 ? 1 : -1 });
      }
  return out;
}

/** The middle of a border and the way from its first side to the second. */
function middleOf(key) {
  const { axis, i, k } = parse(key);
  return axis === 'z'
    ? { at: [(i - 1) * R, (k - 1.5) * R], along: [1, 0], over: [0, 1] }
    : { at: [(i - 1.5) * R, (k - 1) * R], along: [0, 1], over: [1, 0] };
}

/** All ways out of the house: the middle of the threshold, a place inside, one outside, how far to either side it reaches, and where one looks when one leaves. */
export function exitsOf(plan) {
  const out = [];
  for (const key of BORDERS) {
    if (plan.context(key) !== 'ground' || plan.of(key) === SHUT) continue;
    const { at, over } = middleOf(key);
    const [first, second] = sidesOf(key);
    const s = plan.isRoom(...first) ? 1 : -1;
    const place = (far) => [at[0] + over[0] * far * s, at[1] + over[1] * far * s];
    out.push({
      key,
      room: s > 0 ? first : second,
      mid: at,
      in: place(-0.72),
      out: place(1.35),
      wide: plan.of(key) === OPEN ? R / 2 - 0.3 : 0.62,
      turn: Math.atan2(over[0] * s, over[1] * s),
    });
  }
  return out;
}

export class Storey extends Terrain {
  /** home: a dwelling. level: which storey, from 0. land: the ground around the house. */
  constructor(home, level, land = null) {
    const { plan, at, lot } = home;
    const place = { x: at.x, z: at.z, turn: lot.turn ?? 0 };
    const y = at.y + level * H;
    const floors = [];
    for (let k = 0; k < N; k += 1)
      for (let i = 0; i < N; i += 1) if (floorOf(plan, i, k, level)) floors.push(spot(i, k));
    super({
      height: () => y,
      /** Anywhere on a floor is inside. Beside it the way back counts, for whoever points into the garden. */
      inside(x, z) {
        const [u, v] = local(place, x, z);
        let off = 1e9;
        for (const [a, b] of floors) off = Math.min(off, Math.max(Math.abs(u - a), Math.abs(v - b)) - R / 2);
        return off < 0 ? 1 : -off;
      },
      rim: 0,
      girth: 0.22,
      cell: TILE / 4,
      net: place,
    });
    Object.assign(this, { home, land, plan, place, level, y });
    this.rooms = [...plan.high.keys()].filter((n) => plan.high[n]).map((n) => spot(n % N, Math.floor(n / N)));
    this.put('walls', { boxes: this.walls() });
    this.put('things', { boxes: this.furniture() });
    this.put('stairs', {
      circles: stairsOf(plan)
        .filter(({ from, to }) => from <= level && to >= level)
        .map(({ x, z }) => ({ ...this.world(x, z), r: STAIR })),
    });
  }
  /** From the frame of the house into the world, and back. */
  world(u, v) {
    const [x, z] = outward(this.place, u, v);
    return { x: this.place.x + x, z: this.place.z + z };
  }
  inHouse({ x, z }) {
    const [u, v] = local(this.place, x, z);
    return { x: u, z: v };
  }

  /** Is this place in the world outside the house, whatever storey one is on? */
  beyond({ x, z }) {
    const [u, v] = local(this.place, x, z);
    return this.rooms.every(([a, b]) => Math.max(Math.abs(u - a), Math.abs(v - b)) > R / 2 + OUT);
  }
  /**
   * Beside the floor of this storey a ray meets the ground outside. But walls, roofs and furniture may be in front of
   * it, and whoever points at them does not mean what lies behind them.
   */
  meets(p, ray, far) {
    if (!this.land || this.inside(p.x, p.z) > -OUT) return super.meets(p);
    const ground = this.land.meets(p);
    return ground && (this.home.stops(ray, this.level, far) ?? ground);
  }

  /** The doors with leaves one walks through without being asked: glass doors to a terrace, and doors to a courtyard. */
  get doors() {
    const { plan, level } = this;
    return (this.leaves ??= SEAMS.map(({ axis, i, k }) => keyOf(axis, i, k, level))
      .filter((key) => {
        const sides = sidesOf(key);
        const [a, b] = sides.map((side) => floorOf(plan, ...side));
        if (!a || !b || plan.of(key) !== WAY) return false;
        return a !== b || (a === 'room' && plan.isYard(...sides[0]) !== plan.isYard(...sides[1]));
      })
      .map((key) => {
        const {
          at: [x, z],
        } = middleOf(key);
        return { key, x, z };
      }));
  }
  walls() {
    const { plan, place, level } = this;
    const boxes = [];
    for (const { axis, i, k } of SEAMS) {
      const key = keyOf(axis, i, k, level);
      const [a, b] = sidesOf(key).map((side) => floorOf(plan, ...side));
      if (!a && !b) continue;
      const { at, along } = middleOf(key);
      const wall = (from, to) => {
        const [mid, half] = [(from + to) / 2, (to - from) / 2];
        boxes.push({
          place,
          x: at[0] + along[0] * mid,
          z: at[1] + along[1] * mid,
          w: along[0] ? half : T / 2,
          d: along[1] ? half : T / 2,
        });
      };
      // Two terraces side by side are one, and where there is no floor behind it, a door leads nowhere.
      const state = !a || !b ? SHUT : a === 'terrace' && b === 'terrace' ? OPEN : plan.of(key);
      if (state === OPEN) continue;
      if (state === SHUT) wall(-R / 2 - T / 2, R / 2 + T / 2);
      else {
        const gap = GAP[a === b ? 'room' : 'terrace'];
        wall(-R / 2 - T / 2, -gap);
        wall(gap, R / 2 + T / 2);
      }
    }
    return boxes;
  }
  furniture() {
    const boxes = [];
    for (const thing of this.plan.things) {
      if (thing.j !== this.level || THINGS[thing.what].flat) continue;
      const [x, z] = placeOf(thing);
      const [w, d] = sizeOf(thing);
      boxes.push({ place: this.place, x, z, w: (w * TILE) / 2 - SLACK, d: (d * TILE) / 2 - SLACK });
    }
    return boxes;
  }
}
