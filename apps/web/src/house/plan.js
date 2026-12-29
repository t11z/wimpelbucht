/*
 * The building system of Wimpelbucht: rooms and borders, nothing else.
 *
 * A plot has 3 x 3 fields, each carries 0 to 3 rooms on top of each other. Every face of a room is a
 * border with three states: shut, way, open. What a border looks like follows from its state and from
 * what lies behind it. This file knows no graphics, so a script can try every house there can be.
 */
export const N = 3;
export const LEVELS = 3;
export const SHUT = 0;
export const WAY = 1;
export const OPEN = 2;

export const ROOFS = ['sattel', 'zelt', 'pult', 'kuppel', 'zipfel'];
export const WINDOWS = ['zwei', 'eins', 'breit', 'rund', 'erker', 'keins'];
/** Tiles along one side of a room, and the corners a staircase can stand in: back left, back right, front right, front left. */
export const TILES = 6;
export const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

const inside = (i, k) => i >= 0 && k >= 0 && i < N && k < N;
export const field = (i, k) => k * N + i;
export const roomKey = (i, k, j) => `r${i}${k}${j}`;

/**
 * A border by its key: "x" lies between west and east, "z" between north and south, "y" on top of a room.
 * i, k, j belong to the room east of it, south of it or below it.
 */
export const keyOf = (axis, i, k, j) => axis + i + k + j;
export function parse(key) {
  return { axis: key[0], i: +key[1], k: +key[2], j: +key[3] };
}
/** The two sides of a border, each as [i, k, j]. */
export function sidesOf(key) {
  const { axis, i, k, j } = parse(key);
  if (axis === 'x')
    return [
      [i - 1, k, j],
      [i, k, j],
    ];
  if (axis === 'z')
    return [
      [i, k - 1, j],
      [i, k, j],
    ];
  return [
    [i, k, j],
    [i, k, j + 1],
  ];
}

/** All borders of the plot in one fixed order: from below, from the front, from the middle outwards. */
export const BORDERS = [];
for (let j = 0; j < LEVELS; j += 1) {
  for (let k = N; k >= 0; k -= 1) for (const i of [1, 0, 2]) BORDERS.push(keyOf('z', i, k, j));
  for (let i = 0; i <= N; i += 1) for (const k of [1, 2, 0]) BORDERS.push(keyOf('x', i, k, j));
  for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) BORDERS.push(keyOf('y', i, k, j));
}

export class Plan {
  constructor(from = null) {
    /** Rooms per field. */
    this.high = from ? [...from.high] : new Array(N * N).fill(0);
    /** States that differ from "shut". */
    this.state = new Map(from ? from.state : []);
    /** Choices of taste by key. They never decide whether a house stands. */
    this.taste = new Map(from ? from.taste : []);
    /** What stands inside: { what, i, k, j, x, z, turn, tone }. */
    this.things = from ? from.things.map((t) => ({ ...t })) : [];
  }

  copy() {
    return new Plan(this);
  }

  isRoom(i, k, j) {
    return j >= 0 && inside(i, k) && this.high[field(i, k)] > j;
  }

  rooms() {
    const out = [];
    for (let j = 0; j < LEVELS; j += 1)
      for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) if (this.isRoom(i, k, j)) out.push([i, k, j]);
    return out;
  }

  of(key) {
    return this.state.get(key) ?? SHUT;
  }

  put(key, state) {
    if (state === SHUT) this.state.delete(key);
    else this.state.set(key, state);
  }

  /** What lies behind a border: "room", "above", "ground", "air", "roof" (of a neighbour), "terrace", "sky" or null. */
  context(key) {
    const { axis, j } = parse(key);
    const [a, b] = sidesOf(key);
    const [ra, rb] = [this.isRoom(...a), this.isRoom(...b)];
    if (axis === 'y') return !ra ? null : rb ? 'above' : 'sky';
    if (!ra && !rb) return null;
    if (ra && rb) return 'room';
    if (j === 0) return 'ground';
    const [i, k] = ra ? b : a;
    if (!inside(i, k) || this.high[field(i, k)] !== j) return 'air';
    return ['roof', 'terrace', 'air'][this.of(keyOf('y', i, k, j - 1))];
  }

  /** Is this room only the upper part of a hall? Then it has no floor. */
  floorless(i, k, j) {
    return j > 0 && this.isRoom(i, k, j) && this.of(keyOf('y', i, k, j - 1)) === OPEN;
  }
  /** A room without a roof is a courtyard. */
  isYard(i, k, j) {
    return this.isRoom(i, k, j) && !this.isRoom(i, k, j + 1) && this.of(keyOf('y', i, k, j)) === OPEN;
  }
  /** The floor that one falls to from here. */
  base(i, k, j) {
    let at = j;
    while (this.floorless(i, k, at)) at -= 1;
    return at;
  }

  /** Every room one can walk to from outside. */
  reached() {
    const seen = new Set();
    const queue = [];
    const visit = (i, k, j) => {
      const key = roomKey(i, k, j);
      if (seen.has(key) || !this.isRoom(i, k, j) || this.floorless(i, k, j)) return;
      seen.add(key);
      queue.push([i, k, j]);
    };
    for (const key of BORDERS)
      if (this.of(key) !== SHUT && this.context(key) === 'ground') for (const side of sidesOf(key)) visit(...side);
    while (queue.length) {
      const [i, k, j] = queue.shift();
      for (const [key, to] of around(i, k, j)) if (this.of(key) !== SHUT) visit(...to);
      // Up through the ceiling, also from the floor of a hall; and down again.
      for (let up = j; this.isRoom(i, k, up); up += 1) {
        const state = this.of(keyOf('y', i, k, up));
        if (state === WAY) visit(i, k, up + 1);
        if (state !== OPEN) break;
      }
      if (j > 0 && this.of(keyOf('y', i, k, j - 1)) === WAY) visit(i, k, this.base(i, k, j - 1));
    }
    return seen;
  }

  /** The four rules, as a list of what is broken. An empty list is a house. */
  flaws() {
    const out = [];
    const rooms = this.rooms();
    if (!rooms.length) return ['nothing'];
    if (this.high.some((h) => h < 0 || h > LEVELS)) out.push('too high');
    const reached = this.reached();
    for (const [i, k, j] of rooms)
      if (!this.floorless(i, k, j) && !reached.has(roomKey(i, k, j))) out.push(`no way to ${i}${k}${j}`);
    if (!BORDERS.some((key) => this.context(key) === 'ground' && this.of(key) === WAY)) out.push('no front door');
    for (const [key, state] of this.state) {
      const context = this.context(key);
      if (!context) out.push(`border in the air ${key}`);
      if (context === 'roof' && state !== SHUT) out.push(`door into a roof ${key}`);
    }
    return out;
  }

  /** Repairs what a change has torn: forgets borders in the air, sets a front door, opens a way to every room. */
  settle() {
    for (const [key, state] of [...this.state]) {
      const context = this.context(key);
      if (!context || (context === 'roof' && state !== SHUT)) this.state.delete(key);
    }
    if (!BORDERS.some((key) => this.context(key) === 'ground' && this.of(key) === WAY)) {
      const door =
        BORDERS.find((key) => this.context(key) === 'ground' && this.of(key) === SHUT) ??
        BORDERS.find((key) => this.context(key) === 'ground');
      if (door) this.put(door, WAY);
    }
    for (;;) {
      const reached = this.reached();
      const has = ([i, k, j]) => reached.has(roomKey(i, k, this.floorless(i, k, j) ? this.base(i, k, j) : j));
      const lost = ([i, k, j]) => this.isRoom(i, k, j) && !this.floorless(i, k, j) && !reached.has(roomKey(i, k, j));
      const next = BORDERS.find((key) => {
        if (this.of(key) !== SHUT) return false;
        const context = this.context(key);
        const [a, b] = sidesOf(key);
        if (context === 'room')
          return !this.floorless(...a) && !this.floorless(...b) && has(a) !== has(b) && (lost(a) || lost(b));
        return context === 'above' && has(a) !== has(b) && (lost(b) || lost([a[0], a[1], this.base(...a)]));
      });
      if (!next) break;
      this.put(next, WAY);
    }
    this.things = this.things.filter((t) => this.isRoom(t.i, t.k, t.j) && !this.floorless(t.i, t.k, t.j));
    return this;
  }

  /** What becomes of the house if this border changes, or null if that would not be a house. */
  with(key, state) {
    const context = this.context(key);
    if (!context) return null;
    const next = this.copy();
    const { axis, i, k, j } = parse(key);
    if (context === 'roof') {
      // A door above a roof makes a terrace of the roof.
      if (state === SHUT) return next;
      const [a, b] = sidesOf(key);
      const [ni, nk] = this.isRoom(...a) ? b : a;
      next.put(keyOf('y', ni, nk, j - 1), WAY);
    }
    next.put(key, state);
    // Without the terrace the doors to it are gone as well.
    if (axis === 'y' && context === 'sky' && state === SHUT)
      for (const [wall] of around(i, k, j + 1)) if (next.context(wall) === 'roof') next.put(wall, SHUT);
    return next.flaws().length ? null : next;
  }

  /** The states a border can take. The present one is always among them. */
  offers(key) {
    return [SHUT, WAY, OPEN].filter((state) => state === this.of(key) || this.with(key, state));
  }

  canAdd(i, k) {
    if (!inside(i, k) || this.high[field(i, k)] >= LEVELS) return false;
    return (
      this.high[field(i, k)] > 0 ||
      !this.rooms().length ||
      around(i, k, 0).some(([, [ni, nk]]) => this.isRoom(ni, nk, 0))
    );
  }
  /** One more room on this field, joined to its neighbours. */
  add(i, k) {
    if (!this.canAdd(i, k)) return null;
    const next = this.copy();
    const j = next.high[field(i, k)];
    // The new room takes the roof with it, so its old borders start afresh.
    next.high[field(i, k)] += 1;
    if (j > 0) next.put(keyOf('y', i, k, j - 1), SHUT);
    // A door that led outside now leads into the new room, and the house gets a new one if it was the last.
    for (const [key, to] of around(i, k, j))
      if (next.isRoom(...to) && next.of(key) === SHUT && !next.floorless(...to)) next.put(key, WAY);
    return next.settle();
  }

  canRemove(i, k) {
    const h = this.high[field(i, k)];
    if (!h || this.rooms().length === 1) return false;
    if (h > 1) return true;
    // The rest must hang together on the ground.
    const rest = new Set();
    for (let n = 0; n < N * N; n += 1) if (this.high[n] && n !== field(i, k)) rest.add(n);
    const [first] = rest;
    const queue = [first];
    const seen = new Set(queue);
    while (queue.length) {
      const n = queue.pop();
      for (const [, [a, b]] of around(n % N, Math.floor(n / N), 0)) {
        const m = field(a, b);
        if (inside(a, b) && rest.has(m) && !seen.has(m)) {
          seen.add(m);
          queue.push(m);
        }
      }
    }
    return seen.size === rest.size;
  }
  remove(i, k) {
    if (!this.canRemove(i, k)) return null;
    const next = this.copy();
    next.high[field(i, k)] -= 1;
    const j = next.high[field(i, k)];
    if (j > 0) next.put(keyOf('y', i, k, j - 1), SHUT);
    for (const [key] of around(i, k, j)) next.put(key, SHUT);
    for (const key of [...next.taste.keys()]) if (key.endsWith(`@${roomKey(i, k, j)}`)) next.taste.delete(key);
    return next.settle();
  }

  /** Taste: what this place wants, or what the whole house wears. */
  wish(what, place) {
    return this.taste.get(`${what}@${place}`) ?? this.taste.get(what);
  }
  want(what, value, place = null) {
    if (place) this.taste.set(`${what}@${place}`, value);
    else {
      for (const key of [...this.taste.keys()]) if (key.startsWith(`${what}@`)) this.taste.delete(key);
      this.taste.set(what, value);
    }
    return this;
  }
}

/** The four borders around a room, each with the room behind it. */
export function around(i, k, j) {
  return [
    [keyOf('z', i, k + 1, j), [i, k + 1, j]],
    [keyOf('x', i, k, j), [i - 1, k, j]],
    [keyOf('x', i + 1, k, j), [i + 1, k, j]],
    [keyOf('z', i, k, j), [i, k - 1, j]],
  ];
}

/** Numbers that look random and are the same for the same seed. */
export function chance(seed) {
  let s = (seed * 48271 + 11) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** A house from a number. The same number always gives the same house. */
export function surprise(seed) {
  const roll = chance(seed);
  const pick = (list) => list[Math.floor(roll() * list.length)];
  let plan = new Plan();
  plan.high[field(1, 1)] = 1;
  plan.settle();
  const size = 3 + Math.floor(roll() * roll() * 11);
  while (plan.rooms().length < size) {
    const free = [];
    for (let k = 0; k < N; k += 1)
      for (let i = 0; i < N; i += 1)
        if (plan.canAdd(i, k)) for (let w = plan.high[field(i, k)] ? 1 : 2; w > 0; w -= 1) free.push([i, k]);
    plan = plan.add(...pick(free));
  }
  for (const key of BORDERS) {
    const context = plan.context(key);
    if (
      !context ||
      roll() > { room: 0.5, above: 0.12, ground: 0.22, air: 0.3, roof: 0.35, terrace: 0.9, sky: 0.12 }[context]
    )
      continue;
    const next = plan.with(key, pick([WAY, WAY, OPEN]));
    if (next) plan = next;
  }
  return plan;
}

/* ------------------------------------------------------------------ a plan as a short text */

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** The architecture alone: nine heights and the states of all borders that exist. */
export function write(plan) {
  let value = 0n;
  let size = 1n;
  const push = (v, base) => {
    value += BigInt(v) * size;
    size *= BigInt(base);
  };
  for (const h of plan.high) push(h, LEVELS + 1);
  for (const key of BORDERS) if (plan.context(key)) push(plan.of(key), 3);
  let out = '';
  for (; value > 0n; value /= 64n) out += LETTERS[Number(value % 64n)];
  return out || 'A';
}
export function read(text) {
  let value = 0n;
  for (const letter of [...text.trim()].reverse()) {
    const at = LETTERS.indexOf(letter);
    if (at < 0) return null;
    value = value * 64n + BigInt(at);
  }
  const pull = (base) => {
    const v = Number(value % BigInt(base));
    value /= BigInt(base);
    return v;
  };
  const plan = new Plan();
  plan.high = plan.high.map(() => pull(LEVELS + 1));
  // Whether a border exists follows from the heights alone.
  for (const key of BORDERS) if (plan.context(key)) plan.put(key, pull(3));
  return value === 0n && !plan.flaws().length ? plan : null;
}
