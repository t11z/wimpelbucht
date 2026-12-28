/*
 * The building system of Wimpelbucht: rooms and borders, nothing else.
 *
 * A lot has 3 x 3 fields, each carries 0 to 3 rooms on top of each other. Every face of a room is a
 * border with three states: shut, way, open. What a border looks like follows from its state and from
 * what lies behind it. This file knows no graphics, so a test can try every house there can be.
 *
 * The size of a room and the number of storeys are settled for good: every piece of furniture, every
 * style and every saved house relies on them. A larger lot can be added later, a larger room cannot.
 */
export const N = 3;
export const LEVELS = 3;
export const SHUT = 0;
export const WAY = 1;
export const OPEN = 2;
export type State = typeof SHUT | typeof WAY | typeof OPEN;
export const STATES: readonly State[] = [SHUT, WAY, OPEN];

/** Tiles along one side of a room. */
export const TILES = 6;
/** The corners a staircase can stand in: back left, back right, front right, front left. */
export const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
] as const;

/** A room by its field (i from west to east, k from north to south) and its storey j. */
export type Room = readonly [i: number, k: number, j: number];
export type Axis = 'x' | 'y' | 'z';
/** What lies behind a border. "roof", "terrace" and "air" are about the neighbour below. */
export type Context = 'room' | 'above' | 'ground' | 'air' | 'roof' | 'terrace' | 'sky';
/** Something that stands in a room, with the tile of its north-western corner and its quarter turns. */
export interface Thing {
  what: string;
  i: number;
  k: number;
  j: number;
  x: number;
  z: number;
  turn: number;
  tone?: string | undefined;
}
export type Taste = string | number;

export const inside = (i: number, k: number) => i >= 0 && k >= 0 && i < N && k < N;
export const field = (i: number, k: number) => k * N + i;
export const roomKey = (i: number, k: number, j: number) => `r${i}${k}${j}`;

/**
 * A border by its key: "x" lies between west and east, "z" between north and south, "y" on top of a room.
 * i, k, j belong to the room east of it, south of it or below it.
 */
export const keyOf = (axis: Axis, i: number, k: number, j: number) => `${axis}${i}${k}${j}`;

interface Border {
  axis: Axis;
  i: number;
  k: number;
  j: number;
}
function readKey(key: string): Border {
  return { axis: key.charAt(0) as Axis, i: Number(key.charAt(1)), k: Number(key.charAt(2)), j: Number(key.charAt(3)) };
}
function readSides({ axis, i, k, j }: Border): readonly [Room, Room] {
  const behind: Room = axis === 'x' ? [i - 1, k, j] : axis === 'z' ? [i, k - 1, j] : [i, k, j + 1];
  return axis === 'y' ? [[i, k, j], behind] : [behind, [i, k, j]];
}

/** All borders of the lot in one fixed order: from below, from the front, from the middle outwards. */
export const BORDERS: readonly string[] = (() => {
  const out: string[] = [];
  for (let j = 0; j < LEVELS; j += 1) {
    for (let k = N; k >= 0; k -= 1) for (const i of [1, 0, 2]) out.push(keyOf('z', i, k, j));
    for (let i = 0; i <= N; i += 1) for (const k of [1, 2, 0]) out.push(keyOf('x', i, k, j));
    for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) out.push(keyOf('y', i, k, j));
  }
  return out;
})();

// Every question about a house reads keys, so they are taken apart once and for all.
const PARSED: ReadonlyMap<string, Border> = new Map(BORDERS.map((key) => [key, readKey(key)]));
const BETWEEN: ReadonlyMap<string, readonly [Room, Room]> = new Map(
  BORDERS.map((key) => [key, readSides(readKey(key))]),
);

export const parse = (key: string): Border => PARSED.get(key) ?? readKey(key);
/** The two sides of a border. */
export const sidesOf = (key: string): readonly [Room, Room] => BETWEEN.get(key) ?? readSides(readKey(key));

/** The four borders around a room, each with the room behind it: south, west, east, north. */
export function around(i: number, k: number, j: number): [string, Room][] {
  return [
    [keyOf('z', i, k + 1, j), [i, k + 1, j]],
    [keyOf('x', i, k, j), [i - 1, k, j]],
    [keyOf('x', i + 1, k, j), [i + 1, k, j]],
    [keyOf('z', i, k, j), [i, k - 1, j]],
  ];
}

export class Plan {
  /** Rooms per field. */
  high: number[];
  /** States that differ from "shut". */
  state: Map<string, State>;
  /** Choices of taste by key. They never decide whether a house stands. */
  taste: Map<string, Taste>;
  /** What stands inside. */
  things: Thing[];

  constructor(from: Plan | null = null) {
    this.high = from ? [...from.high] : new Array<number>(N * N).fill(0);
    this.state = new Map(from ? from.state : []);
    this.taste = new Map(from ? from.taste : []);
    this.things = from ? from.things.map((t) => ({ ...t })) : [];
  }

  copy(): Plan {
    return new Plan(this);
  }

  /** Storeys on a field, none outside of the lot. */
  storeys(i: number, k: number): number {
    return inside(i, k) ? (this.high[field(i, k)] ?? 0) : 0;
  }

  isRoom(i: number, k: number, j: number): boolean {
    return j >= 0 && this.storeys(i, k) > j;
  }

  rooms(): Room[] {
    const out: Room[] = [];
    for (let j = 0; j < LEVELS; j += 1)
      for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) if (this.isRoom(i, k, j)) out.push([i, k, j]);
    return out;
  }

  of(key: string): State {
    return this.state.get(key) ?? SHUT;
  }

  put(key: string, state: State): void {
    if (state === SHUT) this.state.delete(key);
    else this.state.set(key, state);
  }

  /** What lies behind a border, or null where no room touches it. */
  context(key: string): Context | null {
    const { axis, j } = parse(key);
    const [a, b] = sidesOf(key);
    const [ra, rb] = [this.isRoom(...a), this.isRoom(...b)];
    if (axis === 'y') return !ra ? null : rb ? 'above' : 'sky';
    if (!ra && !rb) return null;
    if (ra && rb) return 'room';
    if (j === 0) return 'ground';
    const [i, k] = ra ? b : a;
    if (!inside(i, k) || this.storeys(i, k) !== j) return 'air';
    return (['roof', 'terrace', 'air'] as const)[this.of(keyOf('y', i, k, j - 1))];
  }

  /** Is this room only the upper part of a hall? Then it has no floor. */
  floorless(i: number, k: number, j: number): boolean {
    return j > 0 && this.isRoom(i, k, j) && this.of(keyOf('y', i, k, j - 1)) === OPEN;
  }
  /** A room without a roof is a courtyard. */
  isYard(i: number, k: number, j: number): boolean {
    return this.isRoom(i, k, j) && !this.isRoom(i, k, j + 1) && this.of(keyOf('y', i, k, j)) === OPEN;
  }
  /** The floor that one falls to from here. */
  base(i: number, k: number, j: number): number {
    let at = j;
    while (this.floorless(i, k, at)) at -= 1;
    return at;
  }

  /** Every room one can walk to from outside. With "from" it goes on from there and adds to what was seen before. */
  reached(from: readonly Room[] | null = null, seen: Set<string> = new Set()): Set<string> {
    const queue: Room[] = [];
    const visit = (i: number, k: number, j: number) => {
      const key = roomKey(i, k, j);
      if (seen.has(key) || !this.isRoom(i, k, j) || this.floorless(i, k, j)) return;
      seen.add(key);
      queue.push([i, k, j]);
    };
    if (from) for (const room of from) visit(...room);
    else
      for (const [key, state] of this.state)
        if (state !== SHUT && this.context(key) === 'ground') for (const side of sidesOf(key)) visit(...side);
    for (let next = queue.pop(); next; next = queue.pop()) {
      const [i, k, j] = next;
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

  /** The rules of building, as a list of what is broken. An empty list is a house. */
  flaws(): string[] {
    const out: string[] = [];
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
  settle(): this {
    for (const [key, state] of [...this.state]) {
      const context = this.context(key);
      if (!context || (context === 'roof' && state !== SHUT)) this.state.delete(key);
    }
    const onGround = (key: string) => this.context(key) === 'ground';
    if (!BORDERS.some((key) => onGround(key) && this.of(key) === WAY)) {
      const door = BORDERS.find((key) => onGround(key) && this.of(key) === SHUT) ?? BORDERS.find(onGround);
      if (door) this.put(door, WAY);
    }
    // Now a way to every room that nobody can walk to yet, always through the first border that leads there.
    const reached = this.reached();
    const base = ([i, k, j]: Room): Room => [i, k, this.base(i, k, j)];
    const within = BORDERS.filter((key) => {
      const context = this.context(key);
      const [a, b] = sidesOf(key);
      return context === 'above' || (context === 'room' && !this.floorless(...a) && !this.floorless(...b));
    });
    for (;;) {
      const next = within.find((key) => {
        const [a, b] = sidesOf(key);
        return this.of(key) === SHUT && reached.has(roomKey(...base(a))) !== reached.has(roomKey(...base(b)));
      });
      if (!next) break;
      this.put(next, WAY);
      this.reached(sidesOf(next).map(base), reached);
    }
    this.things = this.things.filter((t) => this.isRoom(t.i, t.k, t.j) && !this.floorless(t.i, t.k, t.j));
    return this;
  }

  /** What becomes of the house if this border changes, or null if that would not be a house. */
  with(key: string, state: State): Plan | null {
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
  offers(key: string): State[] {
    return STATES.filter((state) => state === this.of(key) || this.with(key, state));
  }

  canAdd(i: number, k: number): boolean {
    const h = this.storeys(i, k);
    if (!inside(i, k) || h >= LEVELS) return false;
    return h > 0 || !this.rooms().length || around(i, k, 0).some(([, [ni, nk]]) => this.isRoom(ni, nk, 0));
  }
  /** One more room on this field, joined to its neighbours. */
  add(i: number, k: number): Plan | null {
    if (!this.canAdd(i, k)) return null;
    const next = this.copy();
    const j = next.storeys(i, k);
    // The new room takes the roof with it, so its old borders start afresh.
    next.high[field(i, k)] = j + 1;
    if (j > 0) next.put(keyOf('y', i, k, j - 1), SHUT);
    // A door that led outside now leads into the new room, and the house gets a new one if it was the last.
    for (const [key, to] of around(i, k, j))
      if (next.isRoom(...to) && next.of(key) === SHUT && !next.floorless(...to)) next.put(key, WAY);
    return next.settle();
  }

  canRemove(i: number, k: number): boolean {
    const h = this.storeys(i, k);
    if (!h || this.rooms().length === 1) return false;
    if (h > 1) return true;
    // The rest must hang together on the ground.
    const rest = new Set<number>();
    for (let n = 0; n < N * N; n += 1) if (this.high[n] && n !== field(i, k)) rest.add(n);
    const queue = [...rest].slice(0, 1);
    const seen = new Set(queue);
    for (let n = queue.pop(); n !== undefined; n = queue.pop()) {
      for (const [, [a, b]] of around(n % N, Math.floor(n / N), 0)) {
        const m = field(a, b);
        if (!inside(a, b) || !rest.has(m) || seen.has(m)) continue;
        seen.add(m);
        queue.push(m);
      }
    }
    return seen.size === rest.size;
  }
  remove(i: number, k: number): Plan | null {
    if (!this.canRemove(i, k)) return null;
    const next = this.copy();
    const j = next.storeys(i, k) - 1;
    next.high[field(i, k)] = j;
    if (j > 0) next.put(keyOf('y', i, k, j - 1), SHUT);
    for (const [key] of around(i, k, j)) next.put(key, SHUT);
    for (const key of [...next.taste.keys()]) if (key.endsWith(`@${roomKey(i, k, j)}`)) next.taste.delete(key);
    return next.settle();
  }

  /** Taste: what this place wants, or what the whole house wears. */
  wish(what: string, place: string): Taste | undefined {
    return this.taste.get(`${what}@${place}`) ?? this.taste.get(what);
  }
  want(what: string, value: Taste, place: string | null = null): this {
    if (place) this.taste.set(`${what}@${place}`, value);
    else {
      for (const key of [...this.taste.keys()]) if (key.startsWith(`${what}@`)) this.taste.delete(key);
      this.taste.set(what, value);
    }
    return this;
  }
}

/** The smallest house there is: one room in the middle, with a front door. */
export function hut(): Plan {
  const plan = new Plan();
  plan.high[field(1, 1)] = 1;
  return plan.settle();
}

/* ------------------------------------------------------------------ a plan as a short text */

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** The architecture alone: nine heights and the states of all borders that exist. */
export function write(plan: Plan): string {
  let value = 0n;
  let size = 1n;
  const push = (v: number, base: number) => {
    value += BigInt(v) * size;
    size *= BigInt(base);
  };
  for (const h of plan.high) push(h, LEVELS + 1);
  for (const key of BORDERS) if (plan.context(key)) push(plan.of(key), 3);
  let out = '';
  for (; value > 0n; value /= 64n) out += LETTERS.charAt(Number(value % 64n));
  return out || 'A';
}

export function read(text: string): Plan | null {
  let value = 0n;
  for (const letter of [...text.trim()].reverse()) {
    const at = LETTERS.indexOf(letter);
    if (at < 0) return null;
    value = value * 64n + BigInt(at);
  }
  const pull = (base: number) => {
    const v = Number(value % BigInt(base));
    value /= BigInt(base);
    return v;
  };
  const plan = new Plan();
  plan.high = plan.high.map(() => pull(LEVELS + 1));
  // Whether a border exists follows from the heights alone.
  for (const key of BORDERS) if (plan.context(key)) plan.put(key, pull(3) as State);
  return value === 0n && !plan.flaws().length ? plan : null;
}
