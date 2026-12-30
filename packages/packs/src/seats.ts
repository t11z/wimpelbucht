import { type Move, partsOf, type Seat, type Thing } from './art.ts';
import { extentOf, fills, skinsOf, type Vec } from './extent.ts';
import { around, type Footing } from './ground.ts';
import { onIsland } from './home.ts';
import type { Spot, Stand } from './island.ts';
import { feetAt, type Hung, hungOf, ringsAt, swungBy } from './swing.ts';
import { isFree, type Obstacle } from './way.ts';

/*
 * What is wrong with a seat: there is nothing to sit on, nobody gets to it, or whoever swings on it bumps into something.
 */

/** So far away from the middle of a seat one stops and sits down. */
const STOPS = 0.8;
/** Something to sit on begins so far below where one sits. */
const UNDER = 0.04;
/** Above a seat there has to be room for a body and a head, and for a little more above whoever stands there. */
const BODY = [0.12, 0.35, 0.7, 1.1];
const STANDING = [...BODY, 1.5];
/** Both feet are so far beside the middle of it, and need so much to the front and to the back. */
const FEET: readonly Spot[] = [
  [-0.17, 0.12],
  [0.17, 0.12],
  [-0.17, -0.08],
  [0.17, -0.08],
];
/** So low and so high a seat may be, from where one stands beside it. */
const [LOW, HIGH] = [0.2, 1.1];
/** Ropes are at least so long, and the feet miss a bell by so much at the most. */
const [SHORT, MISSES] = [0.8, 0.3];
/** Whoever sits there, as a few places around the middle of the seat: beside it, above it, and in front of it. */
const RIDER: readonly Vec[] = [
  [0, -0.1, 0.42],
  [-0.16, 0.08, 0.34],
  [0.16, 0.08, 0.34],
  [-0.24, 0.12, -0.16],
  [0.24, 0.12, -0.16],
  [-0.3, 0.5, 0],
  [0.3, 0.5, 0],
  [-0.24, 0.95, 0],
  [0.24, 0.95, 0],
  [0, 1.2, 0],
];
/**
 * The ropes are so far to the side, and one looks at them every so many metres, up to so much of the way: there they end in
 * whatever they hang from, and hardly move any more.
 */
const [ROPES, EVERY, ENDS] = [0.4, 0.3, 5 / 6];
/** From one end to the other one looks so many times. */
const LOOKS = 24;
/** A railing is so high. A floor is so much thicker than one would think, and the ground so much higher. */
const [RAIL, AWAY] = [1.15, 0.12];
/** Walls are higher than any swing on the ground beside them. */
const WALLS = 6;

/** Places around a seat from which one sits down there. One of them is enough. The first one is in front of it. */
const besides = ({ at: [x, , z], turn = 0 }: Seat): Spot[] =>
  Array.from({ length: 8 }, (_, n): Spot => {
    const [u, v] = around(turn + n * 45, STOPS);
    return [x + u, z + v];
  });
/** Everything that moves along with a seat, and whoever sits there, where they are as long as nobody swings. */
function* ridden({ from, at, turn }: Hung): Generator<Vec> {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  for (const [u, v, w] of RIDER) yield [at[0] + u * c + w * s, at[1] + v, at[2] + w * c - u * s];
  const long = from[1] - at[1];
  for (let up = EVERY; up < long * ENDS; up += EVERY)
    for (const side of [-ROPES, ROPES]) {
      const k = up / long;
      const [x, z] = [at[0] + (from[0] - at[0]) * k, at[2] + (from[2] - at[2]) * k];
      yield [x + side * c, at[1] + up, z - side * s];
    }
}
/** The first thing that is in the way of somebody who swings there. there(at): what is at a place in the frame of the thing. */
function against(hung: Hung, there: (at: Vec) => string | undefined): string | undefined {
  const places = [...ridden(hung)];
  for (let n = 0; n <= LOOKS; n += 1)
    for (const place of places) {
      const what = there(swungBy(hung, hung.far * ((2 * n) / LOOKS - 1), place));
      if (what) return what;
    }
  return undefined;
}

/** How far whoever sits there gets away from the middle of the thing, to its sides and to its front and back. */
export function sweptBy(thing: Pick<Thing, 'parts'>, seat: Seat): [number, number] {
  const { at, turn = 0 } = seat;
  const hung = hungOf(thing, seat) ?? { joint: '', from: at, at, long: 0, far: 0, turn: (turn * Math.PI) / 180 };
  const places = [...ridden(hung)];
  const most: [number, number] = [0, 0];
  for (let n = 0; n <= LOOKS; n += 1)
    for (const place of places) {
      const [x, , z] = swungBy(hung, hung.far * ((2 * n) / LOOKS - 1), place);
      most[0] = Math.max(most[0], Math.abs(x));
      most[1] = Math.max(most[1], Math.abs(z));
    }
  return most;
}

/** What is wrong with the seats of a thing, wherever it stands. */
export function checkSeats({ parts, moves = [], seats = [] }: Pick<Thing, 'parts' | 'moves' | 'seats'>): string[] {
  if (!seats.length) return [];
  const all = fills(skinsOf(parts));
  return seats.flatMap((seat, n) => {
    const called = seats.length > 1 ? `seat ${n + 1}` : 'the seat';
    const [x, y, z] = seat.at;
    const out: string[] = [];
    if (seat.podium) {
      const feet = FEET.map((foot) => onIsland({ at: [x, z], turn: seat.turn }, foot));
      if (!feet.every(([u, v]) => all([u, y - UNDER, v]))) out.push(`${called}: there is nothing to stand on`);
      if (STANDING.some((up) => all([x, y + up, z]))) out.push(`${called}: something is where one would stand`);
      return out;
    }
    if (!all([x, y - UNDER, z])) out.push(`${called}: there is nothing to sit on`);
    if (BODY.some((up) => all([x, y + up, z]))) out.push(`${called}: something is where one would sit`);
    if (!seat.swings) return out;
    const { joint, bell } = seat.swings;
    const hung = hungOf({ parts }, seat);
    if (!hung) return [...out, `${called} hangs from "${joint}", which is no joint that hangs on the thing itself`];
    const [frame] = parts.filter((part) => part.shape === 'joint' && part.id === joint);
    if (frame && ('turn' in frame || 'scale' in frame))
      out.push(`"${joint}" is turned or scaled, and has to hang straight`);
    if (hung.from[1] - y < SHORT) return [...out, `${called} hangs from "${joint}", which is not above it`];
    const apart = parts.filter((part) => part.shape !== 'joint' || ![joint, bell].includes(part.id));
    const rest = fills(skinsOf(apart));
    if (against(hung, (at) => (rest(at) ? 'it' : undefined))) out.push(`${called} swings against the thing itself`);
    if (bell) out.push(...checkBell(hung, bell, parts, moves).map((problem) => `${called}: ${problem}`));
    return out;
  });
}
function checkBell(hung: Hung, bell: string, parts: Thing['parts'], moves: readonly Move[]): string[] {
  const one = parts.find((part) => part.shape === 'joint' && part.id === bell);
  if (!one) return [`there is no bell "${bell}" that hangs on the thing itself`];
  if (![...moves].some(({ joint, does }) => joint === bell && does === 'swing'))
    return [`nobody hears "${bell}": it does not swing`];
  if (!one || !('parts' in one) || ![...partsOf(one.parts)].length) return [];
  const { low, high } = extentOf(skinsOf([one]));
  const feet = feetAt(hung, ringsAt(hung));
  const off = feet.map((v, axis) => Math.max((low[axis] as number) - v, 0, v - (high[axis] as number)));
  const far = Math.hypot(...off);
  return far > MISSES ? [`the feet stay ${far.toFixed(1)} metres away from "${bell}"`] : [];
}

/** What is around a thing on an island or in a room, as far as it matters to somebody who sits there. */
export interface Neighbours {
  ground: Pick<Footing, 'inside' | 'high' | 'level' | 'sole' | 'solid'>;
  /** What there is at a place so high above the water, besides the thing itself. */
  seen(spot: Spot, high: number): string | undefined;
  /** Houses, or the walls of a room. */
  walls: readonly (Obstacle & { called: string })[];
}
/** Which of the seats of a thing nobody gets to. gets: whether one gets to a place on foot. */
export const unreached = (
  stand: Stand,
  { seats = [] }: Pick<Thing, 'seats'>,
  gets: (spot: Spot) => boolean,
): string[] =>
  seats.flatMap((seat, n) =>
    besides(seat).some((spot) => gets(onIsland(stand, spot)))
      ? []
      : [`nobody gets to "${stand.thing}", seat ${n + 1}, on foot`],
  );
/** What is wrong with the seats of a thing where it stands. Whether one gets to them is another question. */
export function checkSitting(
  stand: Stand,
  thing: Pick<Thing, 'parts' | 'seats'>,
  { ground, seen, walls }: Neighbours,
): string[] {
  const { seats = [] } = thing;
  const foot = ground.level(stand.at) + (stand.above ?? 0);
  return seats.flatMap((seat, n) => {
    const called = `"${stand.thing}"${seats.length > 1 ? `, seat ${n + 1}` : ''}`;
    const [x, y, z] = seat.at;
    const out: string[] = [];
    const does = seat.podium ? 'stand' : 'sit';
    // One side is enough: a bench on the shore has nothing but water in front of it.
    const ups = besides(seat).map((spot) => foot + y - ground.high(onIsland(stand, spot)));
    if (!ups.some((up) => up >= LOW && up <= HIGH))
      out.push(`${called}: one would ${does} ${Math.min(...ups).toFixed(1)} metres above the ground`);
    const tall = seat.podium ? STANDING : BODY;
    const over = tall.map((more) => seen(onIsland(stand, [x, z]), foot + y + more)).find(Boolean);
    if (over) out.push(`${called}: one would ${does} in the middle of "${over}"`);
    const hung = hungOf(thing, seat);
    if (!hung) return out;
    const what = against(hung, ([u, v, w]) => {
      const spot = onIsland(stand, [u, w]);
      const high = foot + v;
      const other = seen(spot, high);
      if (other) return `"${other}"`;
      const [sole, floor] = [ground.sole(spot), ground.high(spot)];
      if (sole !== null) return high > sole - AWAY && high < floor + RAIL ? 'a floor above it' : undefined;
      if (high < Math.max(0, floor) + AWAY) return ground.inside(spot) > 0 ? 'the ground' : 'the water';
      if (
        ground.solid.some(
          (one) => high < (one.high ?? 0) && Math.hypot(spot[0] - one.x, spot[1] - one.z) < one.r + AWAY,
        )
      )
        return 'the island itself';
      return walls.find((wall) => {
        const base = ground.level(wall.stand.at);
        return high > base && high < base + WALLS && !isFree([wall], spot, AWAY);
      })?.called;
    });
    if (what) out.push(`${called} swings against ${what}`);
    return out;
  });
}
