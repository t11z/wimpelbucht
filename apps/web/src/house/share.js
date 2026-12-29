/* A whole house as a short text: architecture, taste and furniture. Order matters here: only ever append. */

import { COVERS, DOORS, FLOORS, PAPERS, TILES, TRIMS, WALLS } from './looks.js';
import { BORDERS, CORNERS, TILES as GRID, N, ROOFS, read, roomKey, WINDOWS, write } from './plan.js';
import { THINGS, TONES, trouble } from './things.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** Every kind of taste with the values it can take. */
export const TASTES = {
  wand: Object.keys(WALLS),
  stoff: Object.keys(COVERS),
  ziegel: Object.keys(TILES),
  dach: ROOFS,
  first: [0, 1],
  fenster: WINDOWS,
  tuer: Object.keys(DOORS),
  rahmen: Object.keys(TRIMS),
  laden: Object.keys(DOORS),
  blumen: [0, 1],
  tapete: Object.keys(PAPERS),
  boden: Object.keys(FLOORS),
  ecke: CORNERS.map((_, n) => n),
};
const KINDS = Object.keys(TASTES);
const WHATS = Object.keys(THINGS);
const COLOURS = Object.keys(TONES);

/** All places a taste can belong to; the first stands for the whole house. */
const PLACES = [''];
for (let j = 0; j < 3; j += 1)
  for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) PLACES.push(roomKey(i, k, j));
PLACES.push(...BORDERS);
for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) PLACES.push(`f${i}${k}`);
const PLACE = new Map(PLACES.map((p, n) => [p, n]));

export function pack(plan) {
  let taste = '';
  for (const [key, value] of plan.taste) {
    const [what, place = ''] = key.split('@');
    const [kind, at, v] = [KINDS.indexOf(what), PLACE.get(place), TASTES[what]?.indexOf(value)];
    if (kind < 0 || at === undefined || v < 0) continue;
    taste += LETTERS[kind] + LETTERS[Math.floor(at / 64)] + LETTERS[at % 64] + LETTERS[v];
  }
  const things = plan.things
    .map(
      (t) =>
        LETTERS[WHATS.indexOf(t.what)] +
        LETTERS[(t.j * N + t.k) * N + t.i] +
        LETTERS[t.z * GRID + t.x] +
        LETTERS[(t.turn ?? 0) * 8 + Math.max(0, COLOURS.indexOf(t.tone ?? THINGS[t.what].tone))],
    )
    .join('');
  return [write(plan), taste, things].join('.').replace(/\.+$/, '');
}

/** The house of a text, or null if the text is none. */
export function unpack(text) {
  const [shape, taste = '', things = ''] = String(text).trim().split('.');
  const plan = shape ? read(shape) : null;
  if (!plan || taste.length % 4 || things.length % 4) return null;
  const digits = (word) => [...word].map((c) => LETTERS.indexOf(c));
  for (let n = 0; n < taste.length; n += 4) {
    const [kind, a, b, v] = digits(taste.slice(n, n + 4));
    const place = PLACES[a * 64 + b];
    const value = TASTES[KINDS[kind]]?.[v];
    if (place === undefined || value === undefined) return null;
    plan.taste.set(place ? `${KINDS[kind]}@${place}` : KINDS[kind], value);
  }
  for (let n = 0; n < things.length; n += 4) {
    const [what, room, tile, look] = digits(things.slice(n, n + 4));
    if (!WHATS[what] || room < 0 || room >= 27 || tile < 0 || tile >= GRID * GRID || look < 0 || look >= 32)
      return null;
    const thing = {
      what: WHATS[what],
      i: room % N,
      k: Math.floor(room / N) % N,
      j: Math.floor(room / (N * N)),
      x: tile % GRID,
      z: Math.floor(tile / GRID),
      turn: look >> 3,
      tone: COLOURS[look & 7],
    };
    if (trouble(plan, thing)) return null;
    plan.things.push(thing);
  }
  return plan;
}
