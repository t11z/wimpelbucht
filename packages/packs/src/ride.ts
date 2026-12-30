import type { Circle } from './island.ts';
import type { SlideArt } from './slide.ts';

/*
 * The way down a slide, and how one gets along on it. The game rides on this and the check counts with it: nobody gets
 * stuck on a slide that has been delivered, all of its bells can be rung on one ride, and the best time on its board can
 * be beaten. A ride goes in steps of the same length, so a slow device is as fast as any other.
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

/* ------------------------------------------------------------------ its floor */

/** Up to this share of its half the floor is flat. Then it goes up, and at the rim it is as high as this share of it. */
const [FLAT, UP] = [0.42, 0.82];
/** So far from the rim the middle of whoever rides stays, and so far to both sides one touches something. */
export const [KEEP, TOUCH] = [0.34, 0.42];

/** How far to the side one gets on a slide that is so wide. */
export const sideOf = ({ wide }: Pick<SlideArt, 'wide'>): number => wide / 2 - KEEP;

/** How much of the rims there is so many metres along: all of it, or nothing where anybody may walk across. */
export function rimAt({ open }: Pick<SlideArt, 'open'>, { long }: Course, metres: number): number {
  const k = clamp((long - open - metres) / 3, 0, 1);
  return k * k * (3 - 2 * k);
}
/** How far above its middle the floor is so many metres to the side. */
export function bowl({ wide, rim }: Pick<SlideArt, 'wide' | 'rim'>, aside: number, share = 1): number {
  const k = clamp((Math.abs(aside) / (wide / 2) - FLAT) / (1 - FLAT), 0, 1);
  return rim * UP * share * k * k;
}
/** A place in the frame of the slide: so many metres to the right of the middle, and so many above its floor. */
export function beside({ x, y, z, turn, lean }: Lie, right: number, above = 0): { x: number; y: number; z: number } {
  const [s, c] = [Math.sin(lean), Math.cos(lean)];
  const out = right * c - above * s;
  return { x: x - Math.cos(turn) * out, y: y + right * s + above * c, z: z + Math.sin(turn) * out };
}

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
  slide: Pick<SlideArt, 'wide' | 'rim' | 'open'>,
  course: Course,
  { far, right, speed, aside }: Pick<Rider, 'far' | 'right' | 'speed' | 'aside'>,
): Rest {
  const lie = course.at(far);
  const share = rimAt(slide, course, far);
  const [a, b] = [bowl(slide, right - RUNNERS, share), bowl(slide, right + RUNNERS, share)];
  return {
    ...beside(lie, right, (a + b) / 2),
    turn: lie.turn - Math.atan2(aside, Math.max(1, speed)) * 0.9,
    tilt: -Math.asin(clamp(lie.rise, -1, 1)),
    roll: -lie.lean - Math.atan2(b - a, 2 * RUNNERS),
  };
}

/** Whereabouts on the way a place is: so many metres along, and to the right of the middle. */
export function nearOn(
  { long, at }: Course,
  { x, y, z }: { x: number; y: number; z: number },
): {
  far: number;
  right: number;
} {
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

/** The bells somebody hits on the way from there to here, by their number. right: metres to the right of the middle. */
export function bellsOn(slide: Pick<SlideArt, 'wide' | 'bells'>, from: number, to: number, right: number): number[] {
  return slide.bells.flatMap(({ at, side }, n) =>
    from < at && to >= at && Math.abs(right - side * sideOf(slide)) < TOUCH ? [n] : [],
  );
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

export type Event = { what: 'bell'; n: number } | { what: 'bump'; hard: number } | { what: 'line' } | { what: 'end' };
/** Somebody on their way down. */
export interface Rider {
  /** Metres along, and metres to the right of the middle. */
  far: number;
  right: number;
  /** Metres in a second: along, and to the right. */
  speed: number;
  aside: number;
  /** Seconds since the start. They stop at the line. */
  time: number;
  /** The bells that have rung, by their number. */
  rung: number[];
  /** On blank ice right now. */
  blank: boolean;
  /** How deep one is in the snow beside it: 0 to 1. */
  snow: number;
  over: boolean;
}
/** Which way somebody steers, from -1 to 1. */
export type Steer = (rider: Readonly<Rider>) => number;

/** Rides down. move() goes on by so many seconds and tells what has happened in them. */
export function rideOn(slide: SlideArt, course: Course = courseOf(slide.path)) {
  const side = sideOf(slide);
  const line = course.long - slide.line;
  const rider: Rider = {
    far: 0,
    right: 0,
    speed: PUSH,
    aside: 0,
    time: 0,
    rung: [],
    blank: false,
    snow: 0,
    over: false,
  };
  let left = 0;
  /** How fast one was at the line. From there on it goes down to nothing. */
  let last = 0;

  function step(steer: Steer, tell: (event: Event) => void): void {
    const { rise, bend } = course.at(rider.far);
    const before = rider.far;
    if (before < line) {
      const share = Math.abs(rider.right) / side;
      rider.snow = clamp((share - SNOW) / (1 - SNOW), 0, 1);
      rider.blank = slide.gloss.some(
        (one) => before >= one.from && before <= one.to && Math.abs(rider.right - one.side * side) < BLANK,
      );
      const pull = -PULL * rise - RUB - WIND * rider.speed ** 2 - DEEP * rider.snow + (rider.blank ? GLIDE : 0);
      rider.speed = Math.max(CREEP, rider.speed + pull * STEP);
      rider.time += STEP;
    } else {
      rider.blank = false;
      // As far as the end it takes, and no farther.
      rider.speed = Math.max(0.12, last * Math.sqrt(clamp((course.long - before) / slide.line, 0, 1)));
    }
    const push = clamp(steer(rider), -1, 1) * HAND * clamp(rider.speed / 3, 0, 1);
    const out = bend * (rider.speed ** 2 - EVEN ** 2) * DRIFT;
    const k = clamp((Math.abs(rider.right) / (slide.wide / 2) - FLAT) / (1 - FLAT), 0, 1);
    const back = -Math.sign(rider.right) * k * slide.rim * 9;
    rider.aside += (push + (before < line ? out : 0) + back - rider.aside * CALM) * STEP;
    rider.right += rider.aside * STEP;
    if (Math.abs(rider.right) > side) {
      if (Math.abs(rider.aside) > BUMP) {
        tell({ what: 'bump', hard: Math.abs(rider.aside) });
        rider.speed *= 0.965;
      }
      rider.right = Math.sign(rider.right) * side;
      rider.aside *= -0.22;
    }
    // On the inside of a bend the way is shorter.
    rider.far = Math.min(course.long, before + (rider.speed * STEP) / Math.max(0.4, 1 + bend * rider.right));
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
      while (left >= STEP && !rider.over) {
        left -= STEP;
        step(steer, (event) => void events.push(event));
      }
      return events;
    },
  };
}
export type Ride = ReturnType<typeof rideOn>;

/** Steers towards a place at the side, from -1 to 1. So a finger does it, and so does whoever tries a slide out. */
export const towards =
  (slide: Pick<SlideArt, 'wide'>, side: number | ((rider: Readonly<Rider>) => number)): Steer =>
  (rider) =>
    ((typeof side === 'number' ? side : side(rider)) * sideOf(slide) - rider.right) * 5 - rider.aside * 0.9;

/* ------------------------------------------------------------------ whoever tries it out before anybody else does */

export interface Tried {
  /** Seconds, and which of the bells have rung. */
  time: number;
  rung: number[];
  /** The longest stretch, in seconds, on which one would have stood still without a push. And where it was. */
  crept: number;
  where: number;
}
/** Three rides: hands off, for the bells, and for the time. */
export function tryOut(
  slide: SlideArt,
  course: Course = courseOf(slide.path),
): Record<'idle' | 'bells' | 'fast', Tried> {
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
  const gloss = [...slide.gloss].sort((a, b) => a.from - b.from);
  return {
    idle: down(() => 0),
    bells: down(towards(slide, ({ far }) => bells.find(({ at }) => at > far)?.side ?? 0)),
    fast: down(
      towards(slide, ({ far, speed }) => {
        const next = gloss.find(({ to }) => to > far);
        if (next && next.from - far < speed * 0.8) return next.side;
        // Else along the inside, and out of the snow.
        return clamp(course.at(far + speed * 0.35).bend * -7, -0.66, 0.66);
      }),
    ),
  };
}

/* ------------------------------------------------------------------ what is in the way of whoever walks */

/** Whoever walks fits below something that is so high above the ground, and steps over what is lower than this. */
const [HEAD, STEPS] = [2.2, 0.3];

/** The slide as something one bumps into, wherever it lies on the ground: x, z and a radius. ground: how high that is. */
export function wallsOf(slide: SlideArt, course: Course, ground: (x: number, z: number) => number): Circle[] {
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
  // What one has sat on stays at the end until somebody wants to go down again.
  const { x, z } = course.at(course.long);
  out.push([x, z, 0.5]);
  return out;
}
