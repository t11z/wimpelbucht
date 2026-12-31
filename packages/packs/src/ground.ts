import type { Circle, Ground, Land, Meadow, Spot, Tree } from './island.ts';

/*
 * What the ground of an island is like to walk on: where it ends, how high one stands, and along which edges one would
 * fall. The game walks on this and the check counts with it, so whoever gets somewhere in the one gets there in the other.
 */
export interface Footing {
  /** Metres to the nearest place where one would fall: above zero on the ground, below zero beside it. */
  inside(spot: Spot): number;
  /** How high one stands above the water. Out at sea that is below it. */
  high(spot: Spot): number;
  /** From where one counts how high something stands there. Out at sea that is the water. */
  level(spot: Spot): number;
  /** The same below everything that hangs in the air there. */
  base(spot: Spot): number;
  /** The underside of what hangs in the air there, or null on firm ground and beside it. */
  sole(spot: Spot): number | null;
  /** So far a walker stays away from where one would fall. */
  rim: number;
  /** What one bumps into that belongs to the ground itself: x, z, the radius, and how high it is if one can get above it. */
  solid: readonly { x: number; z: number; r: number; high?: number }[];
}

/** The bottom of the sea begins here. */
const BELOW = -0.6;
const RAD = Math.PI / 180;
/** Nobody steps up or down farther than this. */
const STEP = 0.4;
/** The sea goes on below an island, and its waves are not to come up through the meadow. */
const DRY = 0.3;
/** Along an edge there is a post every so many metres, so thick each of them is, and so far to both sides one looks for a step. */
const [EVERY, POST, BESIDE] = [0.24, 0.1, 0.12];
/** Whatever leads to something else reaches so far into it. */
const JOINT = 1.2;
/** So many straight pieces make the outer edge of some stairs. */
const BENDS = 96;
/** How thick the planks of a deck are, with the beams below them. */
const PLANKS = 0.5;
/** So high above the planks a railing ends. */
export const RAILING = 1;

/** Numbers between 0 and 1 as if somebody rolled dice, and for the same seed always the same ones. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Metres to a rim made of corners: above zero within it. It is asked for with every step of everybody, so it only counts. */
export function shoreAt({ rim }: { rim: readonly Spot[] }, [x, z]: Spot): number {
  let on = false;
  let near = Number.POSITIVE_INFINITY;
  let a = rim[rim.length - 1] as Spot;
  for (let n = 0; n < rim.length; n += 1) {
    const b = rim[n] as Spot;
    const u = x - a[0];
    const v = z - a[1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    if (v < 0 !== b[1] > z && u < (v / dz) * dx) on = !on;
    const k = Math.min(1, Math.max(0, (u * dx + v * dz) / (dx * dx + dz * dz || 1)));
    const p = u - dx * k;
    const q = v - dz * k;
    near = Math.min(near, p * p + q * q);
    a = b;
  }
  return on ? Math.sqrt(near) : -Math.sqrt(near);
}

/** The same corners, one after the other against the clock as one sees them on a map. A pack may count them either way. */
export function inOrder(corners: readonly Spot[]): readonly Spot[] {
  const twice = corners.reduce((sum, [ax, az], n) => {
    const [bx, bz] = corners[(n + 1) % corners.length] as Spot;
    return sum + ax * bz - bx * az;
  }, 0);
  return twice > 0 ? [...corners].reverse() : corners;
}

/* ------------------------------------------------------------------ a tree */

/** A place around the trunk: 0 degrees is south of it, and 90 is east. */
export const around = (degrees: number, far: number): Spot => [
  Math.sin(degrees * RAD) * far,
  Math.cos(degrees * RAD) * far,
];
/** So far in front of a seat somebody stops, turns around and sits down. */
export const BEFORE = 0.6;
/**
 * The place where somebody stands who is about to sit down here. Whoever sits looks in the direction of "turn". from: they
 * come from the side, because there is a table in front of it.
 */
export function beforeSeat({ at: [x, z], turn, from }: { at: Spot; turn: number; from?: Spot | undefined }): Spot {
  if (from) return from;
  const [u, v] = around(turn, BEFORE);
  return [x + u, z + v];
}
/** The corners of a deck, one after the other. */
export function cornersOf({ at: [x, z], r, sides, turn }: Meadow['decks'][number]): Spot[] {
  return Array.from({ length: sides }, (_, n): Spot => {
    const [u, v] = around(turn + ((n + 0.5) / sides) * 360, r / Math.cos(Math.PI / sides));
    return [x + u, z + v];
  });
}
/** How thick half of the trunk is at a height. */
export function trunkAt({ r, high }: Tree['trunk'], y: number): number {
  const at = clamp(y / high) * (r.length - 1);
  const n = Math.min(r.length - 2, Math.floor(at));
  const [a, b] = [r[n] as number, r[n + 1] as number];
  return a + (b - a) * (at - n);
}
/**
 * How far away from its middle the bark is, in a direction and at a height. It lies in broad folds, and further down they
 * become the roots. Whatever somebody nails to it has to know that.
 */
export function barkAt(trunk: Tree['trunk'], degrees: number, y: number): number {
  const a = degrees * RAD;
  const foot = clamp(1 - y / 3.6) ** 2;
  return trunk.roots.reduce(
    (far, [turn, , thick]) => {
      const off = Math.atan2(Math.sin(a - turn * RAD), Math.cos(a - turn * RAD));
      return far + thick * 1.5 * foot * Math.exp(-((off / (0.1 + thick * 0.16)) ** 2));
    },
    trunkAt(trunk, y) + 0.17 * Math.sin(a * 7 + 0.6 * Math.sin(y * 0.33)) + 0.1 * Math.sin(a * 12 + 1.3 + y * 0.14),
  );
}
/** The game draws the bark flat between the corners of such a net, from so far below the ground to the top of the trunk. */
export const NET = { low: -1.2, around: 112, rows: 30 } as const;
/** The treads of some stairs from the bottom to the top: from where to where around the trunk, and how high. */
export function treadsOf({ way }: Tree['stairs'][number]): { from: number; to: number; high: number }[] {
  return way.slice(1).flatMap(([to, up], n) => {
    const [from, low] = way[n] as [number, number];
    const many = Math.max(1, Math.round(Math.abs(up - low) / 0.19));
    return Array.from({ length: many }, (_, i) => ({
      from: from + ((to - from) * i) / many,
      to: from + ((to - from) * (i + 1)) / many,
      // The last tread is as high as what it leads to.
      high: low + ((up - low) * (i + 1)) / many,
    }));
  });
}

type Point = readonly [number, number, number];
/** A place around the trunk that is so high above the water. */
const above = (degrees: number, far: number, y: number): Point => {
  const [x, z] = around(degrees, far);
  return [x, y, z];
};
/** Something that has grown: a line, and how thick half of it is on the way. */
export interface Grown {
  path: Point[];
  r: number[];
}
/** One root: it leaves the trunk above the ground, lies on the meadow, and goes into it, or into the water. */
export function rootOf(tree: Tree, [turn, far, thick]: Tree['trunk']['roots'][number]): Grown {
  const floor = meadowOf(tree);
  const from = trunkAt(tree.trunk, 0.8) - 0.5;
  const path = [0, 0.25, 0.5, 0.75, 1].map((k): Point => {
    const at = around(turn + 5 * Math.sin(k * 4 + turn), from + (far - from) * k);
    const ground = floor.inside(at) > 0 ? floor.high(at) : -0.5;
    return [at[0], ground + thick * (1.5 * (1 - k) ** 2 + 0.2 - 0.75 * k), at[1]];
  });
  return { path, r: [thick * 1.15, thick * 0.9, thick * 0.66, thick * 0.4] };
}
/**
 * The branches that carry the decks. Each of them leaves the trunk well below its deck and forks under the planks: first the
 * thick one, then the two that go out to the sides.
 */
export function branchesOf(tree: Tree): Grown[][] {
  const roll = dice(11);
  return tree.decks.flatMap(({ at, high, r }): Grown[][] => {
    const far = Math.hypot(...at);
    if (far < 1) return [];
    const turn = Math.atan2(at[0], at[1]) / RAD;
    const from = Math.max(0.6, high - 3.6 - far * 0.05);
    const thick = 0.62 + r * 0.075;
    const core = trunkAt(tree.trunk, from) - 0.9;
    const under = high - 0.34;
    const [begin, bend, near, end] = [
      above(turn - 2, core, from),
      above(turn + 1.5, core + (far - core) * 0.42, from + (under - from) * 0.5),
      above(turn, far - r * 0.3, under - thick * 0.62),
      above(turn, far + r * 0.86, under - 0.12),
    ] as const;
    const mix = (a: Point, b: Point, k: number, down = 0): Point => [
      a[0] + (b[0] - a[0]) * k,
      a[1] + (b[1] - a[1]) * k - down,
      a[2] + (b[2] - a[2]) * k,
    ];
    const forks = [-1, 1].map((side): Grown => {
      const start = mix(bend, near, 0.35);
      const [cx, cz] = around(turn + side * (50 + roll() * 8), r * 0.93);
      const tip: Point = [at[0] + cx, under - 0.1, at[1] + cz];
      return { path: [start, mix(start, tip, 0.55, 0.22), tip], r: [thick * 0.6, thick * 0.42, 0.13] };
    });
    return [[{ path: [begin, bend, near, end], r: [thick * 1.25, thick, thick * 0.72, 0.16] }, ...forks]];
  });
}

/** Something one can walk on. inside: metres to its rim, a little farther where it leads to something else. */
export interface Floor {
  inside(spot: Spot): number;
  high(spot: Spot): number;
  /** How high a railing runs along with it there. */
  slope?(spot: Spot): number;
  /** Does it hang in the air? */
  hangs: boolean;
  /** Lines along its rim. */
  lines: Side[][];
}
/** A place on a rim, with a direction that leads across it. */
interface Side {
  at: Spot;
  out: Spot;
}

/** Places along a line, evenly spread. */
function along([ax, az]: Spot, [bx, bz]: Spot): Side[] {
  const [dx, dz] = [bx - ax, bz - az];
  const long = Math.hypot(dx, dz) || 1;
  const many = Math.max(1, Math.round(long / EVERY));
  return Array.from({ length: many + 1 }, (_, n) => ({
    at: [ax + (dx * n) / many, az + (dz * n) / many],
    out: [dz / long, -dx / long],
  }));
}
/** One line all around something with corners. */
const allAround = (corners: readonly Spot[]): Side[][] => [
  corners.flatMap((a, n) => along(a, corners[(n + 1) % corners.length] as Spot)),
];

/** How much of the meadow is sand here: 0 is none of it, and 1 is a beach that runs out into the water. */
export const sandAt = ({ beach }: Pick<Meadow, 'beach'>, [x, z]: Spot): number =>
  Math.max(0, ...beach.map(([u, v, r]) => smooth(r, r - 3, Math.hypot(x - u, z - v))));
/** How much higher the hills make a place. In a hollow that is below zero. */
export const hillsAt = (hills: Land['hills'], [x, z]: Spot): number =>
  hills.reduce((sum, { at: [u, v], r, flat, high }) => sum + high * smooth(r, flat, Math.hypot(x - u, z - v)), 0);
/** The meadow by itself, also where stairs lead over it. */
export function meadowOf(one: Meadow): Floor {
  const { rim } = one;
  const [low, up] = one.high;
  const hills = one.kind === 'land' ? one.hills : [];
  return {
    inside: (spot) => shoreAt({ rim }, spot),
    high(spot) {
      const far = shoreAt({ rim }, spot);
      const flat = low + (up - low) * smooth(0, 9, far) + hillsAt(hills, spot);
      return flat + (Math.min(flat, far * 0.19 - 0.06) - flat) * sandAt(one, spot);
    },
    hangs: false,
    lines: allAround(rim),
  };
}
function deckOf(deck: Meadow['decks'][number]): Floor {
  const rim = cornersOf(deck);
  return { inside: (spot) => shoreAt({ rim }, spot), high: () => deck.high, hangs: true, lines: allAround(rim) };
}
/** on: does something else lie beyond its beginning, and beyond its end? */
function stairsOf(stairs: Tree['stairs'][number], trunk: Tree['trunk'], on: readonly [boolean, boolean]): Floor {
  const treads = treadsOf(stairs);
  const { way, far } = stairs;
  const [first, last] = [way[0] as [number, number], way.at(-1) as [number, number]];
  const turns = Math.sign(last[0] - first[0]) || 1;
  const wide = Math.abs(last[0] - first[0]);
  /** Nothing holds one back at the bark but the trunk itself. */
  const near = Math.min(...trunk.r) - JOINT;
  /** Degrees from the beginning, as far as possible within the stairs. */
  const gone = ([x, z]: Spot) => {
    const a = ((((Math.atan2(x, z) / RAD - first[0]) * turns) % 360) + 360) % 360;
    return a > 180 + wide / 2 ? a - 360 : a;
  };
  return {
    inside(spot) {
      const r = Math.hypot(...spot);
      const a = gone(spot);
      const ends = [a, wide - a].map((left, n) => left * RAD * r + (on[n] ? JOINT : 0));
      return Math.min(far - r, r - near, ...ends);
    },
    high(spot) {
      const a = first[0] + turns * clamp(gone(spot), 0, wide);
      const tread = treads.find(({ to }) => (to - a) * turns >= 0) ?? (treads.at(-1) as (typeof treads)[number]);
      return tread.high;
    },
    slope(spot) {
      const a = first[0] + turns * clamp(gone(spot), 0, wide);
      const n = Math.max(
        1,
        way.findIndex(([to]) => (to - a) * turns >= 0),
      );
      const [[from, low], [to, up]] = [way[n - 1] as [number, number], way[n] as [number, number]];
      return low + (up - low) * clamp((a - from) / (to - from));
    },
    hangs: true,
    // Out along its beginning, up around the trunk, and back in along its end.
    lines: [
      [
        ...along(around(first[0], near), around(first[0], far)),
        ...Array.from({ length: BENDS }, (_, n) =>
          along(
            around(first[0] + (turns * wide * n) / BENDS, far),
            around(first[0] + (turns * wide * (n + 1)) / BENDS, far),
          ),
        ).flat(),
        ...along(around(last[0], far), around(last[0], near)),
      ],
    ],
  };
}
/** The middle of a bridge that hangs from its ends: how far below the straight line it is. */
export const sagOf = ({ sags }: Meadow['bridges'][number], k: number): number => sags * 4 * k * (1 - k);
/** on: does something else lie beyond its beginning, and beyond its end? */
function bridgeOf(bridge: Meadow['bridges'][number], on: readonly [boolean, boolean]): Floor {
  const { from, to, wide } = bridge;
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const long = Math.hypot(dx, dz) || 1;
  const [ux, uz] = [dx / long, dz / long];
  const place = ([x, z]: Spot): Spot => {
    const [px, pz] = [x - from[0], z - from[2]];
    return [px * ux + pz * uz, pz * ux - px * uz];
  };
  const corner = (u: number, v: number): Spot => [from[0] + ux * u - uz * v, from[2] + uz * u + ux * v];
  return {
    inside(spot) {
      const [u, v] = place(spot);
      return Math.min(wide / 2 - Math.abs(v), u + (on[0] ? JOINT : 0), long - u + (on[1] ? JOINT : 0));
    },
    high(spot) {
      const k = clamp(place(spot)[0] / long);
      return from[1] + (to[1] - from[1]) * k - sagOf(bridge, k);
    },
    hangs: true,
    // A jetty has no railing, or nobody could get into a boat.
    lines: bridge.rails
      ? [1, -1].map((side) => along(corner(0, (side * wide) / 2), corner(long, (side * wide) / 2)))
      : [],
  };
}

/** The roots on the meadow, as something one bumps into. */
export function rootsOf({ trunk }: Tree): { x: number; z: number; r: number; high: number }[] {
  const from = trunkAt(trunk, 0) - 0.4;
  return trunk.roots.flatMap(([turn, far, thick]) => {
    const many = Math.max(1, Math.ceil((far - from) / (thick * 0.9)));
    return Array.from({ length: many }, (_, n) => {
      const k = (n + 0.5) / many;
      const [x, z] = around(turn, from + (far - from) * k);
      return { x, z, r: thick * (1 - 0.55 * k), high: 1.9 - k };
    });
  });
}

/** Everything one can walk on there. */
function floorsOf(one: Meadow): { floors: Floor[]; upper: (spot: Spot, least: number) => Upper | null } {
  const wide = [meadowOf(one), ...one.decks.map(deckOf)];
  /** Only a tree has something that stairs could wind around. */
  const winding = one.kind === 'tree' ? one.stairs.map((stairs) => ({ stairs, trunk: one.trunk })) : [];
  const near = ([x, high, z]: readonly [number, number, number], floor: Floor) =>
    floor.inside([x, z]) > -0.5 && Math.abs(floor.high([x, z]) - high) <= STEP;
  const plain = [
    ...wide,
    ...one.bridges.map((bridge) => {
      /** Stairs around the trunk are as good as a deck. */
      const around = winding.map(({ stairs, trunk }) => stairsOf(stairs, trunk, [false, false]));
      const leads = (end: readonly [number, number, number]) => [...wide, ...around].some((floor) => near(end, floor));
      return bridgeOf(bridge, [leads(bridge.from), leads(bridge.to)]);
    }),
  ];
  /** Does anything else lie a step beyond an end of these stairs, as high as they are there? */
  const leads = (
    { stairs, trunk }: Pick<Tree, 'trunk'> & { stairs: Tree['stairs'][number] },
    [turn, high]: readonly [number, number],
    other: number,
  ) => {
    const middle = (trunkAt(trunk, high) + stairs.far) / 2;
    const spot = around(turn + (Math.sign(turn - other) * 0.6) / (middle * RAD), middle);
    return plain.some((one) => one.inside(spot) > 0 && Math.abs(one.high(spot) - high) <= STEP);
  };
  const floors = [
    ...plain,
    ...winding.map((way) => {
      const { stairs, trunk } = way;
      const [first, last] = [stairs.way[0] as [number, number], stairs.way.at(-1) as [number, number]];
      return stairsOf(stairs, trunk, [leads(way, first, last[0]), leads(way, last, first[0])]);
    }),
  ];
  const upper = (spot: Spot, least: number) => {
    let best: Upper | null = null;
    for (const one of floors) {
      if (one.inside(spot) < least) continue;
      const high = one.high(spot);
      if (!best || high > best.high) best = { one, high };
    }
    return best;
  };
  return { floors, upper };
}
/** What one stands on somewhere, and how high that is. */
interface Upper {
  one: Floor;
  high: number;
}

/**
 * Where a railing runs along what hangs in the air: lines of places, each of them x, metres above the water, z. There is
 * none where one can walk on.
 */
export function railsOf(meadow: Meadow): [number, number, number][][] {
  const { floors, upper } = floorsOf(meadow);
  return floors
    .filter(({ hangs }) => hangs)
    .flatMap((floor) =>
      floor.lines.flatMap((line) => {
        const runs: [number, number, number][][] = [[]];
        for (const { at, out } of line) {
          const [x, z] = at;
          const [u, v] = out;
          const high = floor.slope?.(at) ?? floor.high(at);
          const sides = [1, -1].map((s) => upper([x + u * BESIDE * s, z + v * BESIDE * s], 0));
          const goesOn = sides.every((side) => side && Math.abs(side.high - high) <= STEP);
          // What lies below something else needs no railing of its own.
          const covered = sides.some((side) => side && side.high > high + STEP);
          const open = meadow.open.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
          if (goesOn || covered || open) runs.push([]);
          else runs.at(-1)?.push([x, high, z]);
        }
        // A line that ends where it begins has no end there.
        const [first, last] = [runs[0], runs.at(-1)];
        const [a, b] = [line[0]?.at, line.at(-1)?.at];
        if (runs.length > 1 && first?.length && last?.length && a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01) {
          runs.shift();
          last.push(...first);
        }
        return runs.filter((run) => run.length > 2);
      }),
    );
}

/** A trunk and its roots, as something one bumps into. */
function woodOf(tree: Tree): Footing['solid'] {
  const { trunk } = tree;
  return [
    // It is thicker at its foot. Whoever has got higher is not stopped by that, and on the top deck by nothing at all.
    ...trunk.r.map((r, n) => ({
      x: 0,
      z: 0,
      r,
      high: Math.min(trunk.high - 0.1, ((n + 1) * trunk.high) / (trunk.r.length - 1)),
    })),
    ...rootsOf(tree),
  ];
}
function meadowFooting(one: Meadow): Footing {
  const { floors, upper } = floorsOf(one);
  const edges = floors
    .flatMap(({ lines }) => lines.flat())
    .filter(({ at: [x, z], out: [u, v] }) => {
      const [here, there] = [1, -1].map((s) => upper([x + u * BESIDE * s, z + v * BESIDE * s], 0));
      return here && there && Math.abs(here.high - there.high) > STEP;
    });
  const inside = (spot: Spot) => Math.max(...floors.map((one) => one.inside(spot)));
  const meadow = meadowOf(one);
  /** Within the trunk of a tree it is firm all the way down. */
  const core = one.kind === 'tree' ? Math.min(...one.trunk.r) : 0;
  return {
    inside,
    high: (spot) => upper(spot, 0)?.high ?? BELOW,
    level: (spot) => upper(spot, -0.4)?.high ?? 0,
    base: (spot) => (meadow.inside(spot) >= 0 ? meadow.high(spot) : 0),
    sole(spot) {
      const top = upper(spot, 0);
      return top?.one.hangs && Math.hypot(...spot) >= core ? top.high - PLANKS : null;
    },
    rim: 0.42,
    solid: [...(one.kind === 'tree' ? woodOf(one) : []), ...edges.map(({ at: [x, z] }) => ({ x, z, r: POST }))],
  };
}

/** Where the ground of an island lies below the water without being its shore, if there is such a place. */
export function drownedAt(land: Land): Spot | undefined {
  const floor = meadowOf(land);
  const [xs, zs] = [0, 1].map((axis) => land.rim.map((spot) => spot[axis] as number)) as [number[], number[]];
  for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x += 0.5)
    for (let z = Math.floor(Math.min(...zs)); z <= Math.max(...zs); z += 0.5)
      if (floor.inside([x, z]) > 0 && sandAt(land, [x, z]) < 0.05 && floor.high([x, z]) < DRY) return [x, z];
  return undefined;
}

/* ------------------------------------------------------------------ all kinds */

/** A walker stays away from the rim of a floe, because one sees the water below it. */
const FLOE_RIM = 0.7;

export function footingOf(ground: Ground): Footing {
  if (ground.kind !== 'floe') return meadowFooting(ground);
  const inside = (spot: Spot) => shoreAt(ground, spot);
  return {
    inside,
    high: (spot) => (inside(spot) > 0 ? ground.high : BELOW),
    level: () => ground.high,
    base: (spot) => (inside(spot) >= 0 ? ground.high : 0),
    sole: () => null,
    rim: FLOE_RIM,
    solid: [],
  };
}
/** Is a circle on the ground as a whole? */
export const holds = (footing: Footing, [x, z, r]: Circle): boolean => footing.inside([x, z]) >= r;
