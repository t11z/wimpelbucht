/*
 * What follows from a plan without a picture: how the roofs run, where posts stand, how deep the base
 * goes. Still no graphics here, so a script can check it for every house there can be.
 */
import { around, field, keyOf, LEVELS, N, OPEN, roomKey, SHUT, WAY } from './plan.js';

/** Metres: width of a room, height of a storey, thickness of a wall. */
export const R = 3.6;
export const H = 2.7;
export const T = 0.24;
/** Metres a roof rises over a quarter of a room. */
export const RISE = 0.75;
/** How high a roof may lean against a higher neighbour, in quarters. */
const LEAN = 2;
/** How far roofs stand out over the wall: at the eaves and at a gable. */
export const EAVES = 0.36;
export const VERGE = 0.32;

/** The middle of a field in the coordinates of the house. */
export const spot = (i, k) => [(i - 1) * R, (k - 1) * R];
/** North, east, south, west as steps on the plot. */
export const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const heightOf = (plan, i, k) => (i < 0 || k < 0 || i >= N || k >= N ? 0 : plan.high[field(i, k)]);
const topOf = (plan, i, k) => plan.of(keyOf('y', i, k, heightOf(plan, i, k) - 1));

/** These forms join over neighbouring rooms of the same height. The others sit on one room each. */
const JOINED = { sattel: true, zelt: true, pult: true };

/**
 * All closed roofs of a house. Each has its cells, its form, and heights over a net of quarter rooms.
 * edge(i, k, s) says what a side of a cell is: "in", "wall" (leans on something higher), "flush" (next to
 * a roof or terrace of the same height), "slope" (eaves) or "gable".
 */
export function roofsOf(plan) {
  const out = [];
  const seen = new Set();
  for (let k = 0; k < N; k += 1)
    for (let i = 0; i < N; i += 1) {
      const h = heightOf(plan, i, k);
      if (!h || seen.has(field(i, k)) || topOf(plan, i, k) !== SHUT) continue;
      const form = plan.wish('dach', roomKey(i, k, h - 1)) ?? 'sattel';
      const cells = [[i, k]];
      seen.add(field(i, k));
      if (JOINED[form])
        for (let n = 0; n < cells.length; n += 1)
          for (const [di, dk] of SIDES) {
            const [a, b] = [cells[n][0] + di, cells[n][1] + dk];
            if (heightOf(plan, a, b) !== h || seen.has(field(a, b)) || topOf(plan, a, b) !== SHUT) continue;
            if ((plan.wish('dach', roomKey(a, b, h - 1)) ?? 'sattel') !== form) continue;
            seen.add(field(a, b));
            cells.push([a, b]);
          }
      out.push(roofOver(plan, cells, h, form));
    }
  return out;
}

function roofOver(plan, cells, h, form) {
  const has = new Set(cells.map(([i, k]) => field(i, k)));
  const isIn = (i, k) => i >= 0 && k >= 0 && i < N && k < N && has.has(field(i, k));
  const kinds = new Map();
  const at = (i, k, s) => field(i, k) * 4 + s;
  const count = { wall: [0, 0], open: 0 };
  for (const [i, k] of cells)
    SIDES.forEach(([di, dk], s) => {
      const [a, b] = [i + di, k + dk];
      const other = heightOf(plan, a, b);
      let kind = 'slope';
      if (isIn(a, b)) kind = 'in';
      else if (other > h) kind = 'wall';
      else if (other === h && topOf(plan, a, b) !== OPEN) kind = 'flush';
      if (kind === 'wall') count.wall[s % 2] += 1;
      if (kind === 'slope' || kind === 'flush') count.open += 1;
      kinds.set(at(i, k, s), kind);
    });
  const free = new Map(kinds);
  const roof = {
    form,
    cells,
    h,
    key: cells.map(([i, k]) => `${i}${k}`).join(''),
    isIn,
    free: (i, k, s) => free.get(at(i, k, s)),
  };
  roof.edge = (i, k, s) => kinds.get(at(i, k, s));

  const is = [Math.min(...cells.map((c) => c[0])), Math.max(...cells.map((c) => c[0]))];
  const ks = [Math.min(...cells.map((c) => c[1])), Math.max(...cells.map((c) => c[1]))];
  const [w, d] = [is[1] - is[0] + 1, ks[1] - ks[0] + 1];
  const turned = Boolean(plan.wish('first', roomKey(...cells[0], h - 1)));
  if (!count.open) {
    // A shaft between higher walls gets a glass pyramid, whatever hat was chosen.
    roof.form = 'glas';
    for (const [key, kind] of kinds) if (kind === 'wall') kinds.set(key, 'slope');
  } else if (form === 'sattel' && w * d === cells.length) {
    // Over a rectangle the ridge runs along the longer side, or into the higher neighbour.
    let along = w > d ? 1 : 0;
    if (count.wall[0] && !count.wall[1]) along = 0;
    if (count.wall[1] && !count.wall[0]) along = 1;
    if (!(count.wall[0] && count.wall[1])) {
      if (turned) along = 1 - along;
      for (const [key, kind] of kinds)
        if ((key % 4) % 2 === along && (kind === 'slope' || kind === 'flush')) kinds.set(key, 'gable');
      roof.along = along;
    }
  } else if (form === 'sattel') {
    // Elsewhere every wing ends in a gable and the corners join in valleys.
    for (const [i, k] of cells) {
      const inner = SIDES.map((_, s) => kinds.get(at(i, k, s))).map((kind) => kind === 'in' || kind === 'wall');
      if (inner.filter(Boolean).length !== 1) continue;
      const s = (inner.indexOf(true) + 2) % 4;
      kinds.set(at(i, k, s), 'gable');
    }
  } else if (form === 'pult') {
    // A single slope: up towards the higher neighbour, else up towards the back.
    let low = 2;
    const higher = [0, 1, 2, 3].map((s) => cells.filter(([i, k]) => kinds.get(at(i, k, s)) === 'wall').length);
    const most = Math.max(...higher);
    if (most) low = (higher.indexOf(most) + 2) % 4;
    if (turned) low = (low + 1) % 4;
    roof.low = low;
    for (const [key, kind] of kinds)
      if (key % 4 !== low && (kind === 'slope' || kind === 'flush')) kinds.set(key, 'gable');
  }
  if (![...kinds.values()].some((kind) => kind === 'slope' || kind === 'flush'))
    for (const [key, kind] of kinds) if (kind === 'wall') kinds.set(key, 'slope');

  // Heights: how many quarter rooms it is to the nearest eaves, walking straight or diagonally.
  const heights = new Map();
  const point = (x, z) => z * 32 + x;
  if (form === 'pult' && roof.form === 'pult') {
    const [di, dk] = SIDES[roof.low];
    const far = Math.max(...cells.map(([i, k]) => di * i + dk * k));
    for (const [i, k] of cells)
      for (let z = 0; z <= 4; z += 1)
        for (let x = 0; x <= 4; x += 1) {
          const [px, pz] = [i * 4 + x, k * 4 + z];
          heights.set(point(px, pz), far * 4 + (di + dk > 0 ? 4 : 0) - (di * px + dk * pz));
        }
  } else {
    let front = [];
    for (const [i, k] of cells)
      SIDES.forEach(([di, dk], s) => {
        const kind = kinds.get(at(i, k, s));
        if (kind !== 'slope' && kind !== 'flush') return;
        for (let t = 0; t <= 4; t += 1) {
          const p = [i * 4 + (di ? (di > 0 ? 4 : 0) : t), k * 4 + (dk ? (dk > 0 ? 4 : 0) : t)];
          if (!heights.has(point(...p))) {
            heights.set(point(...p), 0);
            front.push(p);
          }
        }
      });
    for (let far = 1; front.length; far += 1) {
      const next = [];
      for (const [x, z] of front)
        for (const [i, k] of cells) {
          if (x < i * 4 || x > i * 4 + 4 || z < k * 4 || z > k * 4 + 4) continue;
          for (let b = -1; b <= 1; b += 1)
            for (let a = -1; a <= 1; a += 1) {
              const [px, pz] = [x + a, z + b];
              if (px < i * 4 || px > i * 4 + 4 || pz < k * 4 || pz > k * 4 + 4 || heights.has(point(px, pz))) continue;
              heights.set(point(px, pz), far);
              next.push([px, pz]);
            }
        }
      front = next;
    }
  }
  // A roof leans at most a certain way up a higher wall. If it would reach higher, all of it gets flatter.
  let most = 0;
  let against = 0;
  for (const v of heights.values()) most = Math.max(most, v);
  for (const [i, k] of cells)
    SIDES.forEach(([di, dk], s) => {
      if (free.get(at(i, k, s)) !== 'wall') return;
      for (let t = 0; t <= 4; t += 1)
        against = Math.max(
          against,
          heights.get(point(i * 4 + (di ? (di > 0 ? 4 : 0) : t), k * 4 + (dk ? (dk > 0 ? 4 : 0) : t))) ?? 0,
        );
    });
  let scale = against > LEAN ? LEAN / against : 1;
  if (roof.form === 'pult') scale = LEAN / most;
  roof.pitch = RISE * scale;
  roof.top = most * roof.pitch;
  roof.steps = (x, z) => heights.get(point(x, z)) ?? 0;
  /** Metres above the wall at a point of the net of quarters (0 to 12). */
  roof.rise = (x, z) => roof.steps(x, z) * roof.pitch;
  return roof;
}

/** The roof next to a wall of an upper room, and how high it covers this wall. */
export function coverOf(roofs, i, k, s) {
  const [di, dk] = SIDES[s];
  const [a, b] = [i + di, k + dk];
  const roof = roofs.find((r) => r.isIn(a, b));
  if (!roof) return 0;
  let high = 0;
  for (let t = 0; t <= 4; t += 1)
    high = Math.max(high, roof.rise(a * 4 + (di ? (di > 0 ? 0 : 4) : t), b * 4 + (dk ? (dk > 0 ? 0 : 4) : t)));
  return high;
}

/** Does this terrace need its own staircase, because no room beside it opens onto it? */
export function needsStair(plan, i, k) {
  const h = heightOf(plan, i, k);
  if (!h || topOf(plan, i, k) !== WAY) return false;
  // Terraces that touch each other share their way up.
  const seen = new Set([field(i, k)]);
  const group = [[i, k]];
  for (let n = 0; n < group.length; n += 1)
    for (const [key, [a, b]] of around(...group[n], h)) {
      if (plan.isRoom(a, b, h) && plan.of(key) !== SHUT) return false;
      if (heightOf(plan, a, b) === h && topOf(plan, a, b) === WAY && !seen.has(field(a, b))) {
        seen.add(field(a, b));
        group.push([a, b]);
      }
    }
  // One of them carries it: the first in reading order.
  group.sort((p, q) => field(...p) - field(...q));
  return field(...group[0]) === field(i, k);
}

/** Is there a spiral staircase from this room to what lies above it? */
export function stairUp(plan, i, k, j) {
  if (!plan.isRoom(i, k, j)) return false;
  const state = plan.of(keyOf('y', i, k, j));
  if (plan.isRoom(i, k, j + 1)) return state === WAY;
  return state === WAY && needsStair(plan, i, k);
}

/** The corner the staircases of a field stand in, the same on all floors, away from open walls. */
export function stairCorner(plan, i, k) {
  const picked = plan.wish('ecke', `f${i}${k}`);
  if (picked !== undefined) return picked;
  const cost = [0, 0, 0, 0];
  for (let j = 0; j < LEVELS; j += 1) {
    if (!plan.isRoom(i, k, j)) break;
    const sides = [keyOf('z', i, k, j), keyOf('x', i + 1, k, j), keyOf('z', i, k + 1, j), keyOf('x', i, k, j)].map(
      (key) => plan.of(key),
    );
    // Corner 0 lies between north and west, 1 between north and east, 2 between south and east, 3 between south and west.
    [
      [0, 3],
      [0, 1],
      [2, 1],
      [2, 3],
    ].forEach((pair, c) => {
      for (const s of pair) cost[c] += sides[s] === OPEN ? 3 : sides[s] === WAY ? 0.5 : 0;
      cost[c] += c > 1 ? 0.2 : 0;
    });
  }
  return cost.indexOf(Math.min(...cost));
}
