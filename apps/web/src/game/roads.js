/*
 * How people get from one place to another: along the paths where there are some, and around whatever
 * stands in between. A track is such a way, and one walks along it by the metre.
 */
/** Corners closer together than this belong to the same crossing. */
const CROSSING = 2.1;
const STEP = 2.2;
/** People keep to the right, so that two who meet can pass each other. */
const LANE = 0.42;
const between = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Track {
  /** corners: [{ x, z }], the first is where it begins. */
  constructor(corners) {
    this.corners = corners.filter((p, n) => !n || far(p, corners[n - 1]) > 0.02);
    this.miles = [0];
    for (let n = 1; n < this.corners.length; n += 1)
      this.miles.push(this.miles[n - 1] + far(this.corners[n - 1], this.corners[n]));
    this.length = this.miles.at(-1);
  }
  /** Where one is after s metres, and the way one looks there. */
  at(s) {
    const { corners, miles } = this;
    if (corners.length < 2) return { ...corners[0], turn: null };
    let n = 1;
    while (n < corners.length - 1 && miles[n] < s) n += 1;
    const [a, b] = [corners[n - 1], corners[n]];
    const k = Math.min(1, Math.max(0, (s - miles[n - 1]) / (miles[n] - miles[n - 1])));
    return { ...between(a, b, k), turn: Math.atan2(b.x - a.x, b.z - a.z) };
  }
}

/** Half of how thick something is that one leaps over, for whoever goes around it. */
const THIN = 0.1;

/** The ground without the people on it: they step aside for each other. leaps: does one leap over what is low? */
export function groundOf(terrain, { leaps = true } = {}) {
  const parts = [...terrain.parts].filter(([name]) => name !== 'folk').map(([, part]) => part);
  const low = leaps ? [] : parts.flatMap(({ bars }) => bars);
  return Object.assign(Object.create(terrain), {
    circles: parts.flatMap(({ circles }) => circles),
    boxes: [
      ...parts.flatMap(({ boxes }) => boxes),
      ...low.map(({ x, z, turn, wide }) => ({ place: { x, z, turn }, x: 0, z: 0, w: wide / 2, d: THIN })),
    ],
  });
}

export class Roads {
  nodes = [];
  /** lines: the paths, as [[x, z], …]. */
  constructor(lines, terrain) {
    this.terrain = terrain;
    for (const [line, points] of lines.entries()) {
      let last = null;
      for (let i = 0; i < points.length; i += 1) {
        const here = { x: points[i][0], z: points[i][1] };
        const parts = last ? Math.max(1, Math.round(far(last, here) / STEP)) : 1;
        for (let p = 1; p <= parts; p += 1) {
          const node = { ...(last ? between(last, here, p / parts) : here), line, id: this.nodes.length, to: [] };
          this.nodes.push(node);
          const before = this.nodes[node.id - 1];
          if (last) this.join(before, node);
        }
        last = here;
      }
    }
    for (const a of this.nodes)
      for (const b of this.nodes) if (a.id < b.id && a.line !== b.line && far(a, b) < CROSSING) this.join(a, b);
  }
  join(a, b) {
    a.to.push([b, far(a, b)]);
    b.to.push([a, far(a, b)]);
  }

  get ground() {
    return groundOf(this.terrain);
  }

  /** The track from a to b. */
  from(a, b) {
    const { ground } = this;
    const straight = far(a, b);
    if (straight < 7 || !this.nodes.length) return new Track([a, ...(ground.way(a, b) ?? [b])]);
    // From every node to the goal, over the paths. Leaving them costs more than staying on them.
    const cost = this.nodes.map((node) => far(node, b) * 1.7);
    const next = this.nodes.map(() => null);
    const open = new Set(this.nodes);
    while (open.size) {
      let best = null;
      for (const node of open) if (!best || cost[node.id] < cost[best.id]) best = node;
      open.delete(best);
      for (const [node, miles] of best.to)
        if (open.has(node) && cost[best.id] + miles < cost[node.id]) {
          cost[node.id] = cost[best.id] + miles;
          next[node.id] = best;
        }
    }
    let start = this.nodes[0];
    for (const node of this.nodes)
      if (far(a, node) * 1.7 + cost[node.id] < far(a, start) * 1.7 + cost[start.id]) start = node;
    // Nobody makes a detour just to have walked on a path.
    if (far(a, start) * 1.7 + cost[start.id] > straight * 1.7) return new Track([a, ...(ground.way(a, b) ?? [b])]);
    const line = [];
    for (let node = start; node; node = next[node.id]) line.push(node);
    const kept = line.map((node, n) => {
      const [p, q] = [line[Math.max(0, n - 1)], line[Math.min(line.length - 1, n + 1)]];
      const l = far(p, q) || 1;
      const aside = { x: node.x - ((q.z - p.z) / l) * LANE, z: node.z + ((q.x - p.x) / l) * LANE };
      return ground.free(aside.x, aside.z, 0.36) ? aside : { x: node.x, z: node.z };
    });
    const corners = [a];
    const reach = (p) =>
      corners.push(...(ground.clear(corners.at(-1), p) ? [p] : (ground.way(corners.at(-1), p) ?? [p])));
    for (const p of [...kept, b]) reach(p);
    return new Track(corners);
  }
}
