/*
 * The chart: where everything lies out at sea. Metres; x points east, z south, as on land.
 *
 * The whole world is on one sheet of paper. Whoever sails out at one edge comes in again at the opposite one,
 * so one can sail around the world. The edges are as far away from home as can be. When there is no room left
 * for another island, the sheet gets larger at an edge: nothing that was there before has to move, only the
 * way around the back gets longer.
 */
import { dice } from '../bay.js';
import { content } from '../content.js';
import { fromShore, ISLAND, PLACES } from '../land.js';
import { art } from '../packs/art.js';

/** Metres in a second under full sail. All times on the chart come from this. */
export const CRUISE = 5.2;
export const [WEST, EAST] = [-Math.PI / 2, Math.PI / 2];

/** The edges of the sheet, which has grown wherever a pack needed room. Home lies at 0/0. */
export const WORLD = content.sea.world;
/** The small islands are strewn square by square. The oldest squares come first and keep what they have. */
const SQUARE = 240;
const OLDEST = [
  [0, 0],
  [-1, 0],
  [-2, 0],
  [0, -1],
  [-1, -1],
  [-2, -1],
];
/** The same place on this side of an edge at "end", size being once around. */
const inWorld = (v, end, size) => v - size * Math.ceil((v - end) / size);

const PIANO = { x: -232, z: -84, turn: 0.34 };
/** An island out of a pack, as it lies in the sea. A pack counts from the middle of its island, and in degrees. */
function sited(id) {
  const { place, texts } = content.islands[id];
  const { r, solid, berth, roads } = art.islands[id].sea;
  const at = ([x, z]) => ({ x: place.x + x, z: place.z + z });
  return {
    name: texts.de.name,
    ...place,
    r,
    charted: content.start.charted.includes(id),
    land: true,
    berth: { ...at(berth.at), turn: (berth.turn * Math.PI) / 180 },
    roads: at(roads),
    solid: solid.map(([x, z, wide]) => ({ ...at([x, z]), r: wide })),
  };
}
/** The islands out there, by their id. */
export const ABROAD = Object.keys(art.islands).filter((id) => id in content.islands);
/**
 * Everything that has a name. solid: circles that no boat gets through. berth: where it is made fast and
 * which way it looks there. roads: open water in front of the berth. r: how big it is on the chart.
 */
export const SITES = {
  home: {
    name: 'Wimpelbucht',
    x: ISLAND.x,
    z: ISLAND.z,
    r: 76,
    charted: true,
    land: true,
    berth: { x: -11.1, z: -5.95, turn: EAST },
    roads: { x: -33, z: -7 },
    // Only for finding a way around the island. Whether the boat touches the shore is asked of the land itself.
    solid: [
      [-8, -36, 12],
      [-4, -40, 12],
      [12, -56, 17],
      [20, -52, 24],
      [44, -40, 35],
      [36, -28, 43],
      [40, -28, 44],
      [40, -12, 45],
      [44, 4, 44],
      [40, 20, 47],
      [28, 40, 43],
      [36, 40, 42],
      [4, 44, 28],
      [-8, 36, 18],
    ].map(([x, z, r]) => ({ x, z, r })),
  },
  ...Object.fromEntries(ABROAD.map((id) => [id, sited(id)])),
  piano: { name: 'Klavier', ...PIANO, r: 5, solid: [{ x: PIANO.x, z: PIANO.z, r: 2 }] },
};
/** Small islands without a name: a palm, an arch, a nest, three stones. How far the foam reaches around each. */
export const ROCKS = [4.7, 4.4, 3.0, 4.2];
/**
 * They were strewn when there was nothing else out there but these, x, z and how big, with a straight way that stays
 * clear between two of them. Nobody wants to find the sea changed one morning. So every new island only takes away what
 * would be in its way, and all the others stay where they are.
 */
const [FIRST, WAY] = [
  [
    [ISLAND.x, ISLAND.z, 76],
    [-455, -215, 13],
    [PIANO.x, PIANO.z, 5],
  ],
  [-33, -7, -417, -208, 0],
];
/** So much water is between a small island and anything that has a name. */
const APART = 42;

/* What lies in the harbour besides the shore: the jetty and the cutter, as lines with a thickness. */
const { jetty } = PLACES;
const MOORED = [
  [jetty.x, jetty.z, jetty.x - jetty.length, jetty.z, 1],
  [jetty.x - jetty.length - 0.2, jetty.z - 2.35, jetty.x - 4.1, jetty.z - 2.35, 1.35],
  [-15.5, -17.5, -15.5, -17.5, 0.45],
];
/** Metres from a place to a line that is so thick. */
export const toLine = (x, z, [x0, z0, x1, z1, r]) => {
  const l = (x1 - x0) ** 2 + (z1 - z0) ** 2;
  const k = l ? Math.min(1, Math.max(0, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / l)) : 0;
  return Math.hypot(x - x0 - (x1 - x0) * k, z - z0 - (z1 - z0) * k) - r;
};

export class Chart {
  rocks = [];

  constructor(world = WORLD) {
    const { left, right, top, bottom } = world;
    this.world = world;
    /** Metres once around, from west to east and from north to south. */
    this.width = right - left;
    this.depth = bottom - top;
    const squares = [];
    for (let k = Math.round(top / SQUARE + 0.5); k < bottom / SQUARE; k += 1)
      for (let i = Math.round(left / SQUARE + 0.5); i < right / SQUARE; i += 1) squares.push([i, k]);
    const old = ([i, k]) => OLDEST.some(([a, b]) => a === i && b === k);
    for (const square of [...OLDEST, ...squares.filter((square) => !old(square))]) this.#strew(...square);
    this.rocks = this.rocks.filter((rock) =>
      Object.values(SITES).every((site) => this.far(rock, site) > site.r + APART),
    );
  }

  /* ---------------------------------------------------------------- round and round */

  /** What has to be added to a place so that it lies on the sheet. Nothing, most of the time. */
  slip(x, z) {
    return [inWorld(x, this.world.right, this.width) - x, inWorld(z, this.world.bottom, this.depth) - z];
  }
  /** A place as it is seen from another one: on whichever side it is closer. */
  near({ x, z }, to) {
    return {
      x: x + this.width * Math.round((to.x - x) / this.width),
      z: z + this.depth * Math.round((to.z - z) / this.depth),
    };
  }
  /** Metres between two places, by the shorter way around. */
  far(a, b) {
    const p = this.near(a, b);
    return Math.hypot(p.x - b.x, p.z - b.z);
  }

  /** The small islands of a square. */
  #strew(i, k) {
    const [mx, mz] = [i * SQUARE, k * SQUARE];
    const roll = dice(((i * 73 + k * 179 + 4000) % 997) + 5);
    for (let n = 0, tries = 0; n < 3 && tries < 60; tries += 1) {
      const [x, z] = [mx + (roll() - 0.5) * (SQUARE - 50), mz + (roll() - 0.5) * (SQUARE - 50)];
      const kind = (n + i * 2 + k + 40) % 4;
      const free = FIRST.every(([px, pz, r]) => Math.hypot(px - x, pz - z) > r + APART);
      // The straight way stays clear, a few of them stand beside it.
      if (!free || toLine(x, z, WAY) < 20 || this.rocks.some((r) => this.far(r, { x, z }) < 62)) continue;
      n += 1;
      this.rocks.push({ x, z, kind, r: ROCKS[kind], turn: roll() * Math.PI * 2 });
    }
  }

  /** Metres of open water around a place: to the nearest shore, rock or jetty. Negative on land. */
  clear(px, pz) {
    let near = 200;
    const { home } = SITES;
    const [dx, dz] = this.slip(px, pz);
    const [x, z] = [px + dx, pz + dz];
    if (Math.abs(x - home.x) < 130 && Math.abs(z - home.z) < 130) {
      near = -fromShore(x, z);
      for (const line of MOORED) near = Math.min(near, toLine(x, z, line));
    }
    for (const c of this.circles(x, z)) near = Math.min(near, Math.hypot(c.x - x, c.z - z) - c.r);
    return near;
  }
  /** All round obstacles that could matter near a place, each on the side on which the place is. */
  *circles(x, z, reach = 60) {
    const at = { x, z };
    for (const rock of this.rocks) {
      const p = this.near(rock, at);
      if (Math.abs(p.x - x) < reach && Math.abs(p.z - z) < reach) yield { ...p, r: rock.r };
    }
    for (const [id, site] of Object.entries(SITES))
      if (id !== 'home')
        for (const c of site.solid) {
          const p = this.near(c, at);
          if (Math.abs(p.x - x) < reach && Math.abs(p.z - z) < reach) yield { ...p, r: c.r };
        }
  }
  /** Which way leads off, away from the shore. */
  off(x, z) {
    const e = 0.6;
    const [dx, dz] = [this.clear(x + e, z) - this.clear(x - e, z), this.clear(x, z + e) - this.clear(x, z - e)];
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }

  /**
   * The shortest way over open water, as a list of places, the last one is the goal. It runs from corner to
   * corner around whatever is in between. If it is shorter over an edge, it simply goes on beyond it.
   */
  route(from, goal, room = 5) {
    const to = this.near(goal, from);
    const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    const all = [...this.rocks, ...Object.values(SITES).flatMap(({ solid }) => solid)]
      .map((c) => ({ ...this.near(c, middle), r: c.r }))
      // What lies far beside the straight line does not matter.
      .filter(({ x, z }) => toLine(x, z, [from.x, from.z, to.x, to.z, 0]) < 90 + long * 0.1);
    // Whoever starts close to a rock, or wants to get there, is allowed to be that close.
    const wide = all.map(({ x, z, r }) => ({
      x,
      z,
      r: Math.max(0, Math.min(r + room, ...[from, to].map((p) => Math.hypot(p.x - x, p.z - z) - 0.2))),
    }));
    const free = (a, b) => {
      const l = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
      for (const { x, z, r } of wide) {
        const k = Math.min(1, Math.max(0, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / l));
        if ((a.x + (b.x - a.x) * k - x) ** 2 + (a.z + (b.z - a.z) * k - z) ** 2 < r * r - 0.01) return false;
      }
      return true;
    };
    if (free(from, to)) return [to];
    const nodes = [
      { ...from, d: 0 },
      { ...to, d: Infinity },
    ];
    for (const { x, z, r } of wide) {
      if (r < 1) continue;
      for (let n = 0; n < 10; n += 1) {
        const a = (n / 10) * Math.PI * 2;
        const p = { x: x + Math.sin(a) * r * 1.06, z: z + Math.cos(a) * r * 1.06 };
        if (wide.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= o.r)) nodes.push({ ...p, d: Infinity });
      }
    }
    const open = new Set(nodes);
    while (open.size) {
      let best = null;
      for (const node of open) if (!best || node.d < best.d) best = node;
      open.delete(best);
      if (best.d === Infinity) break;
      if (best === nodes[1]) {
        const way = [];
        for (let node = best; node !== nodes[0]; node = node.by) way.unshift({ x: node.x, z: node.z });
        return way;
      }
      for (const node of open) {
        const d = best.d + Math.hypot(node.x - best.x, node.z - best.z);
        if (d < node.d && free(best, node)) Object.assign(node, { d, by: best });
      }
    }
    return [to];
  }
}

/** Metres along a way. */
export const along = (from, way) =>
  way.reduce(([sum, at], p) => [sum + Math.hypot(p.x - at.x, p.z - at.z), p], [0, from])[0];
/** How long that takes, as somebody would say it. */
export function lasts(metres) {
  const minutes = metres / CRUISE / 60;
  if (minutes < 0.2) return 'gleich da';
  if (minutes < 0.75) return '½ Minute';
  const halves = Math.round(minutes * 2) / 2;
  if (halves === 1) return '1 Minute';
  return `${String(Math.floor(halves))}${halves % 1 ? ' ½' : ''} Minuten`;
}
