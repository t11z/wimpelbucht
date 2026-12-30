import type { Circle } from './island.ts';
import type { Gutter, Rope, SlideArt } from './slide.ts';

/*
 * The way down a slide, and how one gets along on it. The game rides on this and the check counts with it: nobody gets
 * stuck on a slide that has been delivered, all of its bells can be rung on one ride, and the best time on its board can
 * be beaten. A ride goes in steps of the same length, so a slow device is as fast as any other.
 *
 * There are two kinds. In a gutter one slides, and the rims throw one back. From a rope one hangs, and swings.
 *
 * Angles as everywhere: 0 looks south, and a quarter turn to the left is east. Sides are those of whoever rides: -1 is as
 * far left as one gets, and 1 as far right.
 */

type Point = readonly [number, number, number];

/** Metres between two places of the way that are counted out. */
const GRAIN = 0.25;
/** How many places the line has between two of those that were given. */
const FINE = 40;
/** How much a bend leans, and how far at the most. */
const [LEANS, LEANT] = [2.9, 0.62];
/** Over so many metres to both sides a bend begins and ends to lean. */
const EASE = 1.75;

/** A place on the way, and how the way lies there. */
export interface Lie {
  x: number;
  y: number;
  z: number;
  turn: number;
  /** Metres up for every metre along. */
  rise: number;
  /** How sharply it bends: one through the radius, above zero to the left. */
  bend: number;
  /** How far it leans to the inside of a bend: above zero its left side is the lower one. */
  lean: number;
}
export interface Course {
  long: number;
  /** The place so many metres along the way. */
  at(metres: number): Lie;
}

const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

/** A soft line along all these places. It begins at the first and ends at the last, and it cuts the corners in between. */
function lineOf(path: readonly Point[]): Point[] {
  const at = (n: number): Point => {
    const last = path.length - 1;
    if (n >= 0 && n <= last) return path[n] as Point;
    // Before the beginning and behind the end it goes on straight ahead.
    const [end, inner] = (n < 0 ? [path[0], path[1]] : [path[last], path[last - 1]]) as [Point, Point];
    return [2 * end[0] - inner[0], 2 * end[1] - inner[1], 2 * end[2] - inner[2]];
  };
  const out: Point[] = [];
  for (let n = 0; n < path.length - 1; n += 1) {
    const four = [at(n - 1), at(n), at(n + 1), at(n + 2)] as const;
    for (let i = n ? 1 : 0; i <= FINE; i += 1) {
      const t = i / FINE;
      const shares = [(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4, -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3] as const;
      const sum = (axis: 0 | 1 | 2) => four.reduce((all, point, k) => all + point[axis] * (shares[k] as number), 0) / 6;
      out.push([sum(0), sum(1), sum(2)]);
    }
  }
  return out;
}

export function courseOf(path: readonly Point[]): Course {
  const line = lineOf(path);
  const far = [0];
  for (let n = 1; n < line.length; n += 1) {
    const [a, b] = [line[n - 1] as Point, line[n] as Point];
    far.push((far[n - 1] as number) + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const long = far.at(-1) ?? 0;
  const count = Math.max(4, Math.ceil(long / GRAIN));
  const grain = long / count;
  // Places at even distances.
  const even: Point[] = [];
  let k = 0;
  for (let n = 0; n <= count; n += 1) {
    const s = n * grain;
    while (k < line.length - 2 && (far[k + 1] as number) < s) k += 1;
    const [a, b] = [line[k] as Point, line[k + 1] as Point];
    const share = clamp((s - (far[k] as number)) / ((far[k + 1] as number) - (far[k] as number) || 1), 0, 1);
    even.push([a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share]);
  }
  const turns: number[] = [];
  const rises: number[] = [];
  for (let n = 0; n <= count; n += 1) {
    const [a, b] = [even[Math.max(0, n - 1)] as Point, even[Math.min(count, n + 1)] as Point];
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    rises.push(dy / (Math.hypot(dx, dy, dz) || 1));
    const turn = Math.atan2(dx, dz);
    const before = turns.at(-1) ?? turn;
    // Counted on and on, so that nothing spins around between two places.
    turns.push(before + Math.atan2(Math.sin(turn - before), Math.cos(turn - before)));
  }
  const bends = turns.map((_, n) => {
    const [a, b] = [Math.max(0, n - 2), Math.min(count, n + 2)];
    return ((turns[b] as number) - (turns[a] as number)) / ((b - a) * grain);
  });
  const reach = Math.round(EASE / grain);
  const leans = bends.map((_, n) => {
    let [sum, all] = [0, 0];
    for (let i = -reach; i <= reach; i += 1) {
      const weight = reach + 1 - Math.abs(i);
      sum += weight * (bends[clamp(n + i, 0, count)] as number);
      all += weight;
    }
    return clamp(Math.atan((sum / all) * LEANS), -LEANT, LEANT);
  });
  return {
    long,
    at(metres) {
      const s = clamp(metres, 0, long) / grain;
      const n = Math.min(count - 1, Math.floor(s));
      const share = s - n;
      const mix = (list: readonly number[]) =>
        (list[n] as number) + ((list[n + 1] as number) - (list[n] as number)) * share;
      const [a, b] = [even[n] as Point, even[n + 1] as Point];
      return {
        x: a[0] + (b[0] - a[0]) * share,
        y: a[1] + (b[1] - a[1]) * share,
        z: a[2] + (b[2] - a[2]) * share,
        turn: mix(turns),
        rise: mix(rises),
        bend: mix(bends),
        lean: mix(leans),
      };
    },
  };
}

/* ------------------------------------------------------------------ a rope */

/** Metres between two places of a rope that are counted out. The shorter, the more sudden is the turn at a gate. */
const REEL = 1.2;
/** So far to the side one swings out at the most, as a share of how far one hangs below the rope. */
const SWINGS = 0.74;
/** The legs of a gate stand farther apart the farther down they reach: so many metres for every metre. */
const SPREAD = 0.07;
/** They begin so far above the rope. */
const BEAM = 0.42;

/** The rope from one place that holds it to the next. In between it hangs through a little. */
function hungOf({ path, sags }: Pick<Rope, 'path' | 'sags'>): Point[] {
  const out: Point[] = [path[0] as Point];
  for (let n = 1; n < path.length; n += 1) {
    const [a, b] = [path[n - 1] as Point, path[n] as Point];
    const far = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const many = Math.max(3, Math.round(far / REEL));
    for (let i = 1; i <= many; i += 1) {
      const t = i / many;
      const low = 4 * sags * far * t * (1 - t);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - low, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

/** The way down, of whatever kind it is. */
export const wayOf = (one: SlideArt): Course => courseOf(one.kind === 'rope' ? hungOf(one) : one.path);

/** A gate: where it holds the rope, which way one goes through it, and where its legs begin and stand. */
export interface Gate {
  at: Point;
  turn: number;
  legs: { top: Point; foot: Point }[];
}
/** ground: how high it is at a place. */
export function gatesOf({ path, gate }: Pick<Rope, 'path' | 'gate'>, ground: (x: number, z: number) => number): Gate[] {
  return path.slice(1, -1).map((at, n) => {
    const [before, after] = [path[n] as Point, path[n + 2] as Point];
    const [into, out] = [
      Math.atan2(at[0] - before[0], at[2] - before[2]),
      Math.atan2(after[0] - at[0], after[2] - at[2]),
    ];
    // It stands halfway between where one comes from and where one goes on to.
    const turn = into + Math.atan2(Math.sin(out - into), Math.cos(out - into)) / 2;
    const legs = [-1, 1].map((side) => {
      const to = (far: number): [number, number] => [
        at[0] - Math.cos(turn) * side * far,
        at[2] + Math.sin(turn) * side * far,
      ];
      const [x, z] = to(gate.wide / 2);
      const top = at[1] + BEAM;
      const [u, v] = to(gate.wide / 2 + SPREAD * (top - ground(x, z)));
      return { top: [x, top, z] as Point, foot: [u, ground(u, v), v] as Point };
    });
    return { at, turn, legs };
  });
}

/* ------------------------------------------------------------------ its floor */

/** Up to this share of its half the floor is flat. Then it goes up, and at the rim it is as high as this share of it. */
const [FLAT, UP] = [0.42, 0.82];
/** So far from the rim the middle of whoever rides stays, and so far to both sides one touches something. */
export const [KEEP, TOUCH] = [0.34, 0.42];
/** What one hangs in from a rope is wide, and one stretches out an arm as well: so far away one still gets at a bell. */
const STRETCH = 0.8;

/** How far to the side one gets. */
export const sideOf = (one: SlideArt): number => (one.kind === 'rope' ? one.hang * SWINGS : one.wide / 2 - KEEP);

/** How much of the rims there is so many metres along: all of it, or nothing where anybody may walk across. */
export function rimAt({ open }: Pick<Gutter, 'open'>, { long }: Course, metres: number): number {
  const k = clamp((long - open - metres) / 3, 0, 1);
  return k * k * (3 - 2 * k);
}
/** How far above its middle the floor is so many metres to the side. */
export function bowl({ wide, rim }: Pick<Gutter, 'wide' | 'rim'>, aside: number, share = 1): number {
  const k = clamp((Math.abs(aside) / (wide / 2) - FLAT) / (1 - FLAT), 0, 1);
  return rim * UP * share * k * k;
}
/** A place in the frame of the slide: so many metres to the right of the middle, and so many above its floor. */
export function beside({ x, y, z, turn, lean }: Lie, right: number, above = 0): { x: number; y: number; z: number } {
  const [s, c] = [Math.sin(lean), Math.cos(lean)];
  const out = right * c - above * s;
  return { x: x - Math.cos(turn) * out, y: y + right * s + above * c, z: z + Math.sin(turn) * out };
}
/** A place near whoever rides: so many metres along, to the right of the middle, and above what they sit on. */
export const nextTo = (one: SlideArt, course: Course, far: number, right = 0, above = 0) =>
  one.kind === 'rope'
    ? beside({ ...course.at(far), lean: 0 }, right, above - one.hang)
    : beside(course.at(far), right, above);

/** How something lies on the slide: where its middle is, and how far it is turned around y, x and z, in this order. */
export interface Rest {
  x: number;
  y: number;
  z: number;
  turn: number;
  tilt: number;
  roll: number;
}
/** The runners of whatever one sits on are so far to both sides of its middle. */
const RUNNERS = 0.26;
export function restOn(
  slide: SlideArt,
  course: Course,
  { far, right, speed, aside, nod }: Pick<Rider, 'far' | 'right' | 'speed' | 'aside' | 'nod'>,
): Rest {
  const lie = course.at(far);
  if (slide.kind === 'rope') {
    // It hangs from the rope, and is turned around the place where it does.
    const { hang } = slide;
    const roll = -Math.asin(clamp(right / hang, -0.95, 0.95));
    const [up, out] = [Math.cos(roll) * hang, -Math.sin(roll) * hang];
    const ahead = up * Math.sin(nod);
    const [s, c] = [Math.sin(lie.turn), Math.cos(lie.turn)];
    return {
      x: lie.x - (out * c + ahead * s),
      y: lie.y - up * Math.cos(nod),
      z: lie.z - (ahead * c - out * s),
      turn: lie.turn,
      tilt: nod,
      roll,
    };
  }
  const share = rimAt(slide, course, far);
  const [a, b] = [bowl(slide, right - RUNNERS, share), bowl(slide, right + RUNNERS, share)];
  return {
    ...beside(lie, right, (a + b) / 2),
    turn: lie.turn - Math.atan2(aside, Math.max(1, speed)) * 0.9,
    tilt: -Math.asin(clamp(lie.rise, -1, 1)),
    roll: -lie.lean - Math.atan2(b - a, 2 * RUNNERS),
  };
}

/** Whereabouts on the way somebody is: so many metres along, and to the right of the middle. */
export function nearOn(
  one: SlideArt,
  { long, at }: Course,
  { x, y: foot, z }: { x: number; y: number; z: number },
): {
  far: number;
  right: number;
} {
  const y = foot + (one.kind === 'rope' ? one.hang : 0);
  let [far, best] = [0, Number.POSITIVE_INFINITY];
  const look = (from: number, to: number, step: number) => {
    for (let s = Math.max(0, from); s <= Math.min(long, to); s += step) {
      const p = at(s);
      const off = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
      if (off < best) [far, best] = [s, off];
    }
  };
  look(0, long, 1);
  look(far - 1, far + 1, 0.05);
  const { x: a, z: b, turn } = at(far);
  return { far, right: (z - b) * Math.sin(turn) - (x - a) * Math.cos(turn) };
}

/** Whether one gets at a bell from where one is. On a rope nobody misses it by swinging out too far. */
function gets(slide: SlideArt, side: number, right: number): boolean {
  const off = right - side * sideOf(slide);
  if (slide.kind !== 'rope') return Math.abs(off) < TOUCH;
  return side ? off * Math.sign(side) > -STRETCH : Math.abs(off) < STRETCH;
}
/** The bells somebody hits on the way from there to here, by their number. right: metres to the right of the middle. */
export function bellsOn(slide: SlideArt, from: number, to: number, right: number): number[] {
  return slide.bells.flatMap(({ at, side }, n) => (from < at && to >= at && gets(slide, side, right) ? [n] : []));
}

/* ------------------------------------------------------------------ the ride */

/** Seconds of one step. */
const STEP = 1 / 120;
/** How the way pulls downwards, what slows one down always, and what slows one down the more the faster one is. */
const [PULL, RUB, WIND] = [24, 0.2, 0.0085];
/** One is pushed off this fast, and is never slower than that until the line. Metres in a second. */
const [PUSH, CREEP] = [3, 2.6];
/** How hard one steers, how soon that is over, and how much of a bend pushes one to its outside. */
const [HAND, CALM, DRIFT] = [15, 3.8, 0.6];
/** At this speed nobody is pushed anywhere, because the slide leans. */
const EVEN = 5.6;
/** Close to the rims there is snow, and it slows one down. From this share of the side on. */
const [SNOW, DEEP] = [0.72, 2.2];
/** Blank ice: how much faster it makes one every second, and how far beside its middle one still is on it. */
const [GLIDE, BLANK] = [3.6, 0.34];
/** Whoever hits the rim harder than this has bumped into it. */
const BUMP = 1.1;

/** On a rope: how it pulls downwards, how its wheels slow one down, and the wind, the more the faster one is. */
const [STEEP, ROLLS, BLOWS] = [26, 0.15, 0.017];
/** Whoever swings out as far as one gets catches so much more wind. */
const BROAD = 1.1;
/** How hard one swings to a side, how soon it is over, and how much of a turn swings one to its outside. */
const [LEAN, DIES, FLINGS] = [7.4, 1.2, 0.3];
/** What pulls everything down that hangs. */
const HEAVY = 9.81;
/** From this share of the side on it gets harder and harder to swing out farther. */
const [TIGHT, TAUT] = [0.86, 42];
/** How soon one hangs straight below the rope again after it has gone faster or slower. */
const STILL = 1.7;

export type Event = { what: 'bell'; n: number } | { what: 'bump'; hard: number } | { what: 'line' } | { what: 'end' };
/** Somebody on their way down. */
export interface Rider {
  /** Metres along, and metres to the right of the middle. */
  far: number;
  right: number;
  /** Metres in a second: along, and to the right. */
  speed: number;
  aside: number;
  /** How far whoever hangs from a rope lags behind the place they hang from. Below zero they are ahead of it. */
  nod: number;
  /** Seconds since the start. They stop at the line. */
  time: number;
  /** The bells that have rung, by their number. */
  rung: number[];
  /** On blank ice right now, or in the wind that blows the same way. */
  blank: boolean;
  /** How deep one is in the snow beside it: 0 to 1. */
  snow: number;
  over: boolean;
}
/** Which way somebody steers, from -1 to 1. */
export type Steer = (rider: Readonly<Rider>) => number;

/** Rides down. move() goes on by so many seconds and tells what has happened in them. */
export function rideOn(slide: SlideArt, course: Course = wayOf(slide)) {
  const side = sideOf(slide);
  const line = course.long - slide.line;
  const rider: Rider = {
    far: 0,
    right: 0,
    speed: PUSH,
    aside: 0,
    nod: 0,
    time: 0,
    rung: [],
    blank: false,
    snow: 0,
    over: false,
  };
  let left = 0;
  /** How fast one was at the line. From there on it goes down to nothing. */
  let last = 0;
  /** How fast somebody on a rope swings to the front or back. */
  let lag = 0;
  const faster = slide.kind === 'rope' ? slide.gusts : slide.gloss;

  /** What the way does to one's speed in a second, as long as the line is still ahead. */
  function pulls({ rise }: Lie): number {
    const share = Math.abs(rider.right) / side;
    const glide = rider.blank ? GLIDE : 0;
    if (slide.kind === 'rope')
      return -STEEP * rise - ROLLS - BLOWS * rider.speed ** 2 - BROAD * Math.min(1, share) ** 2 + glide;
    rider.snow = clamp((share - SNOW) / (1 - SNOW), 0, 1);
    return -PULL * rise - RUB - WIND * rider.speed ** 2 - DEEP * rider.snow + glide;
  }
  /** To the side in a gutter: its floor brings one back to the middle, and its rims are where that ends. */
  function slip({ bend }: Lie, hand: number, tell: (event: Event) => void, { wide, rim }: Gutter): void {
    const push = hand * HAND * clamp(rider.speed / 3, 0, 1);
    const out = rider.far < line ? bend * (rider.speed ** 2 - EVEN ** 2) * DRIFT : 0;
    const k = clamp((Math.abs(rider.right) / (wide / 2) - FLAT) / (1 - FLAT), 0, 1);
    const back = -Math.sign(rider.right) * k * rim * 9;
    rider.aside += (push + out + back - rider.aside * CALM) * STEP;
    rider.right += rider.aside * STEP;
    if (Math.abs(rider.right) <= side) return;
    if (Math.abs(rider.aside) > BUMP) {
      tell({ what: 'bump', hard: Math.abs(rider.aside) });
      rider.speed *= 0.965;
    }
    rider.right = Math.sign(rider.right) * side;
    rider.aside *= -0.22;
  }
  /** On a rope one is a pendulum, to the side and to the front. gain: how much faster one has become in a second. */
  function swing({ bend }: Lie, hand: number, gain: number, { hang }: Rope): void {
    const pull = HEAVY / hang;
    const over = Math.abs(rider.right) - side * TIGHT;
    const back = pull * rider.right + (over > 0 ? Math.sign(rider.right) * over * TAUT : 0);
    rider.aside += (hand * LEAN + bend * rider.speed ** 2 * FLINGS - back - rider.aside * DIES) * STEP;
    rider.right += rider.aside * STEP;
    lag += (gain / hang - pull * Math.sin(rider.nod) - lag * STILL) * STEP;
    rider.nod = clamp(rider.nod + lag * STEP, -1, 1);
  }

  function step(steer: Steer, tell: (event: Event) => void): void {
    const lie = course.at(rider.far);
    const [before, was] = [rider.far, rider.speed];
    rider.blank =
      before < line &&
      faster.some((one) => before >= one.from && before <= one.to && Math.abs(rider.right - one.side * side) < BLANK);
    if (before < line) {
      rider.speed = Math.max(CREEP, rider.speed + pulls(lie) * STEP);
      rider.time += STEP;
      // As far as the end it takes, and no farther.
    } else rider.speed = Math.max(0.12, last * Math.sqrt(clamp((course.long - before) / slide.line, 0, 1)));
    const hand = clamp(steer(rider), -1, 1);
    if (slide.kind === 'rope') swing(lie, hand, (rider.speed - was) / STEP, slide);
    else slip(lie, hand, tell, slide);
    // On the inside of a bend the way is shorter.
    const short = slide.kind === 'rope' ? 1 : Math.max(0.4, 1 + lie.bend * rider.right);
    rider.far = Math.min(course.long, before + (rider.speed * STEP) / short);
    for (const n of bellsOn(slide, before, rider.far, rider.right)) {
      rider.rung.push(n);
      tell({ what: 'bell', n });
    }
    if (before < line && rider.far >= line) {
      last = rider.speed;
      rider.time -= STEP * clamp((rider.far - line) / (rider.far - before), 0, 1);
      rider.snow = 0;
      tell({ what: 'line' });
    }
    if (rider.far >= course.long - 0.02) {
      rider.over = true;
      rider.speed = 0;
      tell({ what: 'end' });
    }
  }

  return {
    rider: rider as Readonly<Rider>,
    course,
    /** seconds: how much later it is now. steer: what somebody does with their hands meanwhile. */
    move(seconds: number, steer: Steer): Event[] {
      const events: Event[] = [];
      left += seconds;
      for (; left >= STEP; left -= STEP) {
        if (!rider.over) step(steer, (event) => void events.push(event));
        // What hangs from a rope swings on for a while.
        else if (slide.kind === 'rope') swing(course.at(rider.far), 0, 0, slide);
      }
      return events;
    },
  };
}
export type Ride = ReturnType<typeof rideOn>;

/** How hard one goes after a place, and how much of one's swing one takes back for it: in a gutter, and on a rope. */
const [GOES, SWAYS] = [
  [5, 0.9],
  [2.6, 0.55],
] as const;
/** Steers towards a place at the side, from -1 to 1. So a finger does it, and so does whoever tries a slide out. */
export function towards(slide: SlideArt, side: number | ((rider: Readonly<Rider>) => number)): Steer {
  const [hard, calm] = slide.kind === 'rope' ? SWAYS : GOES;
  return (rider) =>
    ((typeof side === 'number' ? side : side(rider)) * sideOf(slide) - rider.right) * hard - rider.aside * calm;
}

/* ------------------------------------------------------------------ whoever tries it out before anybody else does */

export interface Tried {
  /** Seconds, and which of the bells have rung. */
  time: number;
  rung: number[];
  /** The longest stretch, in seconds, on which one would have stood still without a push. And where it was. */
  crept: number;
  where: number;
}
/** Whoever is there for the first time does something about a bell only so many seconds before it. */
export const LATE = 0.7;
/** Four rides: hands off, for the bells, for the bells without knowing the way, and for the time. */
export function tryOut(
  slide: SlideArt,
  course: Course = wayOf(slide),
): Record<'idle' | 'bells' | 'first' | 'fast', Tried> {
  const down = (steer: Steer): Tried => {
    const { rider, move } = rideOn(slide, course);
    const tried: Tried = { time: 0, rung: rider.rung, crept: 0, where: 0 };
    let slow = 0;
    // Nobody rides for longer than ten minutes.
    for (let n = 0; n < 72_000 && !rider.over; n += 1) {
      move(STEP, steer);
      slow = rider.speed <= CREEP && rider.far > 6 && rider.far < course.long - slide.line ? slow + STEP : 0;
      if (slow > tried.crept) Object.assign(tried, { crept: slow, where: rider.far });
    }
    tried.time = rider.time;
    return tried;
  };
  const bells = [...slide.bells].sort((a, b) => a.at - b.at);
  const faster = [...(slide.kind === 'rope' ? slide.gusts : slide.gloss)].sort((a, b) => a.from - b.from);
  return {
    idle: down(() => 0),
    bells: down(towards(slide, ({ far }) => bells.find(({ at }) => at > far)?.side ?? 0)),
    first: down(
      towards(slide, ({ far, speed }) => bells.find(({ at }) => at > far && at - far < speed * LATE)?.side ?? 0),
    ),
    fast: down(
      towards(slide, ({ far, speed }) => {
        const next = faster.find(({ to }) => to > far);
        if (next && next.from - far < speed * 0.8) return next.side;
        // Else along the inside, and out of the snow. On a rope as still as one can.
        return slide.kind === 'rope' ? 0 : clamp(course.at(far + speed * 0.35).bend * -7, -0.66, 0.66);
      }),
    ),
  };
}

/* ------------------------------------------------------------------ what is in the way of whoever walks */

/** Whoever walks fits below something that is so high above the ground, and steps over what is lower than this. */
const [HEAD, STEPS] = [2.2, 0.3];

/** The slide as something one bumps into, wherever it lies on the ground: x, z and a radius. ground: how high that is. */
export function wallsOf(slide: SlideArt, course: Course, ground: (x: number, z: number) => number): Circle[] {
  const { x: a, z: b } = course.at(course.long);
  /** What one has sat on stays at the end until somebody wants to go down again. */
  const waits: Circle = [a, b, 0.5];
  // One walks about below a rope, and only its gates stand on the ground.
  if (slide.kind === 'rope')
    return [
      ...gatesOf(slide, ground).flatMap(({ legs }) => legs.map(({ foot }): Circle => [foot[0], foot[2], 0.3])),
      waits,
    ];
  const out: Circle[] = [];
  for (let s = 0; s <= course.long; s += 0.5) {
    const { x, y, z } = course.at(s);
    const high = ground(x, z);
    if (y - slide.thick - high > HEAD || y + slide.rim * rimAt(slide, course, s) - high < STEPS) continue;
    out.push([x, z, slide.wide / 2 + 0.25]);
  }
  for (const at of slide.posts) {
    const { x, y, z } = course.at(at);
    if (y - slide.thick > ground(x, z)) out.push([x, z, 0.4]);
  }
  return [...out, waits];
}
