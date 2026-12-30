/*
 * The ground under the feet: how high it is, what one bumps into, and how far one may go. A solid is a
 * circle { x, z, r } or a box { place: { x, z, turn }, x, z, w, d } in the frame of its place, with half
 * its width and depth. With "high" it is only as high as that, and whoever is above it is not stopped by it. A bar is
 * something low that one leaps over, see @wimpelbucht/packs/leap. For whoever looks for a way there is none.
 */
const local = ({ x: px, z: pz, turn = 0 }, x, z) => {
  const [dx, dz, c, s] = [x - px, z - pz, Math.cos(turn), Math.sin(turn)];
  return [dx * c - dz * s, dx * s + dz * c];
};
const outward = ({ turn = 0 }, x, z) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [x * c + z * s, -x * s + z * c];
};

/** From one place of the net to the eight around it. */
const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export class Terrain {
  /** By name, so that a part of it can be exchanged when something is built. */
  parts = new Map();
  circles = [];
  boxes = [];
  bars = [];

  /**
   * height(x, z): the bare ground. inside(x, z): metres to the rim one must not cross, positive inside.
   * decks: [{ on(x, z), high(x, z), keep?(p) }], what one can walk on above the ground or the water.
   * girth: how much room a walker needs around the middle. cell: how fine the net for finding a way is.
   * net: the frame { x, z, turn } it lies in, along the walls inside a house. sole(x, z): the underside of the ground
   * where it hangs in the air, or null. pivot: a trunk { x, z, r, low, far, up, high, wood } around which one goes as soon as one
   * is farther up than that and farther out. far: how far its stairs reach. up: 1 if they lead up against the clock, else -1.
   */
  constructor({
    height,
    inside,
    decks = [],
    rim = 0.35,
    girth = 0.36,
    cell = 0.8,
    net = { x: 0, z: 0 },
    sole = null,
    pivot = null,
  }) {
    Object.assign(this, { height, inside, decks, rim, girth, cell, net, sole, pivot });
  }
  put(name, { circles = [], boxes = [], bars = [] } = {}) {
    this.parts.set(name, { circles, boxes, bars });
    const all = [...this.parts.values()];
    this.circles = all.flatMap((part) => part.circles);
    this.boxes = all.flatMap((part) => part.boxes);
    this.bars = all.flatMap((part) => part.bars);
  }

  floorAt(x, z) {
    let h = this.height(x, z);
    for (const deck of this.decks) if (deck.on(x, z)) h = Math.max(h, deck.high(x, z));
    return h;
  }
  /** Whether one stands above a thing, on the landing of some stairs over it. */
  over({ high }, x, z) {
    return high !== undefined && this.floorAt(x, z) >= high;
  }
  /** Is this place in the ground, or closer to it than this? Below what hangs in the air there is room. */
  fills({ x, y, z }, more = 0) {
    if (y >= this.floorAt(x, z) + more) return false;
    const sole = this.sole?.(x, z) ?? null;
    return sole === null || y > sole - more;
  }
  /**
   * Where a ray that has come so far meets the ground, or null as long as it goes on. p: where it is by now. Nobody can walk
   * to a place in the water below a deck, so a ray that ends there meets nothing: false.
   */
  meets(p) {
    if (this.fills(p)) return { x: p.x, y: p.y, z: p.z };
    return p.y < 0 && (this.sole?.(p.x, p.z) ?? null) !== null ? false : null;
  }
  /** The nearest place to stand from which one gets to a goal, for whoever appears somewhere. */
  landing(p, goal = null) {
    const good = (x, z) => {
      if (!this.free(x, z, this.girth + 0.03)) return false;
      const end = goal && this.way({ x, z }, { ...goal })?.at(-1);
      return !goal || Boolean(end && Math.hypot(end.x - goal.x, end.z - goal.z) < 0.5);
    };
    if (good(p.x, p.z)) return p;
    for (let r = 0.1; r < 2; r += 0.1)
      for (let i = 0; i < 20; i += 1) {
        const a = (i / 20) * Math.PI * 2;
        const [x, z] = [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r];
        if (good(x, z)) return { ...p, x, z };
      }
    return this.settle({ ...p });
  }
  /** Keeps a walker out of things and out of the water. */
  settle(p, r = this.girth) {
    for (const c of this.circles) {
      const [dx, dz] = [p.x - c.x, p.z - c.z];
      const min = c.r + r;
      if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
      const far = Math.hypot(dx, dz);
      if (far >= min || far < 1e-4 || this.over(c, p.x, p.z)) continue;
      p.x = c.x + (dx / far) * min;
      p.z = c.z + (dz / far) * min;
    }
    for (const b of this.boxes) {
      const [lx, lz] = local(b.place, p.x, p.z);
      const [dx, dz] = [lx - b.x, lz - b.z];
      const [ox, oz] = [b.w + r - Math.abs(dx), b.d + r - Math.abs(dz)];
      if (ox <= 0 || oz <= 0 || this.over(b, p.x, p.z)) continue;
      const [px, pz] = ox < oz ? outward(b.place, Math.sign(dx) * ox, 0) : outward(b.place, 0, Math.sign(dz) * oz);
      p.x += px;
      p.z += pz;
    }
    const deck = this.decks.find((one) => one.on(p.x, p.z));
    if (deck && this.inside(p.x, p.z) < this.rim + 0.15) {
      deck.keep?.(p);
      return p;
    }
    const d = this.inside(p.x, p.z);
    if (d >= this.rim) return p;
    const e = 0.1;
    const gx = this.inside(p.x + e, p.z) - this.inside(p.x - e, p.z);
    const gz = this.inside(p.x, p.z + e) - this.inside(p.x, p.z - e);
    const l = Math.hypot(gx, gz) || 1;
    p.x += (gx / l) * (this.rim - d);
    p.z += (gz / l) * (this.rim - d);
    return p;
  }
  /** Is something solid at this place? For everybody who looks for a spot to stand on. */
  free(x, z, r = 0.4) {
    if (this.inside(x, z) < this.rim && !this.decks.some((deck) => deck.on(x, z))) return false;
    if (this.circles.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r && !this.over(c, x, z))) return false;
    return !this.boxes.some((b) => {
      const [lx, lz] = local(b.place, x, z);
      return Math.abs(lx - b.x) < b.w + r && Math.abs(lz - b.z) < b.d + r && !this.over(b, x, z);
    });
  }
  /** Can one walk from a to b in a straight line? */
  clear(a, b, r = this.girth - 0.02) {
    const far = Math.hypot(b.x - a.x, b.z - a.z);
    const step = Math.min(0.3, this.girth);
    for (let s = step; s < far; s += step)
      if (!this.free(a.x + ((b.x - a.x) * s) / far, a.z + ((b.z - a.z) * s) / far, r)) return false;
    return true;
  }

  /**
   * A way from a to b around everything solid: corners to walk to, one after the other. The net is coarse,
   * and corners that are not needed drop out. Null if there is no way. Whoever stands close to a fence belongs to a place of
   * the net whose middle can lie behind it. So the first step and the last one are measured from where they really are.
   */
  way(a, b, { cell = this.cell, most = 9000 } = {}) {
    if (this.clear(a, b)) return [b];
    const key = (i, k) => i * 4096 + k;
    const { net } = this;
    const [oi, ok] = local(net, a.x, a.z).map((v) => Math.floor(v / cell) - 1000);
    const at = (i, k) => {
      const [x, z] = outward(net, (i + oi + 0.5) * cell, (k + ok + 0.5) * cell);
      return { x: net.x + x, z: net.z + z };
    };
    const cellOf = (p) => {
      const [u, v] = local(net, p.x, p.z);
      return [Math.floor(u / cell) - oi, Math.floor(v / cell) - ok];
    };
    const [si, sk] = cellOf(a);
    const [gi, gk] = cellOf(b);
    const known = new Map();
    const open = (i, k) => {
      const id = key(i, k);
      let yes = known.get(id);
      if (yes === undefined) {
        const { x, z } = at(i, k);
        yes = this.free(x, z, this.girth + Math.min(0.06, cell * 0.1));
        known.set(id, yes);
      }
      return yes;
    };
    const guess = (i, k) => Math.hypot(i - gi, k - gk);
    const heap = [[guess(si, sk), 0, si, sk, null]];
    const cost = new Map([[key(si, sk), 0]]);
    const push = (node) => {
      let n = heap.push(node) - 1;
      while (n && heap[(n - 1) >> 1][0] > heap[n][0]) {
        [heap[n], heap[(n - 1) >> 1]] = [heap[(n - 1) >> 1], heap[n]];
        n = (n - 1) >> 1;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (!heap.length) return top;
      heap[0] = last;
      for (let n = 0; ; ) {
        let m = n;
        for (const c of [2 * n + 1, 2 * n + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
        if (m === n) return top;
        [heap[n], heap[m]] = [heap[m], heap[n]];
        n = m;
      }
    };
    const first = STEPS.filter(([di, dk]) => open(si + di, sk + dk) && this.clear(a, at(si + di, sk + dk)));
    const isLast = (i, k) =>
      (i === gi && k === gk) ||
      (Math.abs(i - gi) < 2 && Math.abs(k - gk) < 2 && !open(gi, gk) && this.clear(at(i, k), b));
    let best = null;
    let there = false;
    for (let tries = 0; heap.length && tries < most; tries += 1) {
      const node = pop();
      const [, g, i, k, before] = node;
      if (!best || guess(i, k) < guess(best[2], best[3])) best = node;
      there = Boolean(before || open(gi, gk)) && isLast(i, k);
      if (there) {
        best = node;
        break;
      }
      const onNet = before || !first.length;
      for (const [di, dk] of onNet ? STEPS : first) {
        const [ni, nk] = [i + di, k + dk];
        if (!open(ni, nk) || (onNet && di && dk && (!open(i + di, k) || !open(i, k + dk)))) continue;
        const to = g + (di && dk ? Math.SQRT2 : 1);
        if (to >= (cost.get(key(ni, nk)) ?? 1e9)) continue;
        cost.set(key(ni, nk), to);
        push([to + guess(ni, nk), to, ni, nk, node]);
      }
    }
    if (!best?.[4]) return null;
    const corners = [];
    for (let node = best; node[4]; node = node[4]) corners.unshift(at(node[2], node[3]));
    if (there) corners.push(b);
    const way = [];
    let from = a;
    for (let n = 0; n < corners.length; ) {
      let far = n;
      for (let m = Math.min(corners.length - 1, n + 40); m > n; m -= 1)
        if (this.clear(from, corners[m])) {
          far = m;
          break;
        }
      way.push(corners[far]);
      from = corners[far];
      n = far + 1;
    }
    return way;
  }
}
export { local, outward };
