/*
 * A whole house as a short text: architecture, taste and furniture. This is how houses are saved and
 * passed on. Order matters in every list this file uses: only ever append.
 */
import { COVERS, DOORS, FLOORS, PAPERS, ROOFINGS, ROOFS, TONES, TRIMS, WALLS, WINDOWS } from './looks.ts';
import { BORDERS, CORNERS, LETTERS, LEVELS, N, type Plan, read, roomKey, type Taste, TILES, write } from './plan.ts';
import { FURNITURE, FURNITURE_IDS, type FurnitureId, trouble } from './things.ts';

/** Every kind of taste with the values it can take. */
export const TASTES: Readonly<Record<string, readonly Taste[]>> = {
  wall: WALLS,
  cover: COVERS,
  roofing: ROOFINGS,
  roof: ROOFS,
  ridge: [0, 1],
  window: WINDOWS,
  door: DOORS,
  trim: TRIMS,
  shutter: DOORS,
  flowers: [0, 1],
  paper: PAPERS,
  floor: FLOORS,
  corner: CORNERS.map((_, n) => n),
};
const KINDS = Object.keys(TASTES);
const COLOURS: readonly string[] = TONES;

/** All places a taste can belong to; the first stands for the whole house. */
const PLACES: readonly string[] = (() => {
  const out = [''];
  for (let j = 0; j < LEVELS; j += 1)
    for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) out.push(roomKey(i, k, j));
  out.push(...BORDERS);
  for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) out.push(`f${i}${k}`);
  return out;
})();
const PLACE: ReadonlyMap<string, number> = new Map(PLACES.map((place, n) => [place, n]));

const letter = (n: number) => LETTERS.charAt(n);

export function pack(plan: Plan): string {
  let taste = '';
  for (const [key, value] of plan.taste) {
    const [what = '', place = ''] = key.split('@');
    const [kind, at, v] = [KINDS.indexOf(what), PLACE.get(place), TASTES[what]?.indexOf(value) ?? -1];
    if (kind < 0 || at === undefined || v < 0) continue;
    taste += letter(kind) + letter(Math.floor(at / 64)) + letter(at % 64) + letter(v);
  }
  const things = plan.things
    .map((t) => {
      const what = t.what as FurnitureId;
      const tone = COLOURS.indexOf(t.tone ?? FURNITURE[what].tone);
      const room = (t.j * N + t.k) * N + t.i;
      return (
        letter(FURNITURE_IDS.indexOf(what)) +
        letter(room) +
        letter(t.z * TILES + t.x) +
        letter(t.turn * 8 + Math.max(0, tone))
      );
    })
    .join('');
  return [write(plan), taste, things].join('.').replace(/\.+$/, '');
}

/** The longest text that is still looked at: a house of 27 rooms, full to the last tile, stays far below it. */
const LONGEST = 6000;

/** The house of a text, or null if the text is none. It is safe to call this on anything. */
export function unpack(text: string): Plan | null {
  if (text.length > LONGEST) return null;
  const [shape, taste = '', things = '', ...more] = text.trim().split('.');
  const plan = shape && !more.length ? read(shape) : null;
  if (!plan || taste.length % 4 || things.length % 4) return null;
  if ([...taste, ...things].some((c) => !LETTERS.includes(c))) return null;
  const four = (from: string, n: number) =>
    [...from.slice(n, n + 4)].map((c) => LETTERS.indexOf(c)) as [number, number, number, number];
  for (let n = 0; n < taste.length; n += 4) {
    const [kind, a, b, v] = four(taste, n);
    const name = KINDS[kind];
    const place = PLACES[a * 64 + b];
    const value = name === undefined ? undefined : TASTES[name]?.[v];
    if (place === undefined || value === undefined) return null;
    plan.taste.set(place ? `${name}@${place}` : `${name}`, value);
  }
  for (let n = 0; n < things.length; n += 4) {
    const [kind, room, tile, look] = four(things, n);
    const what = FURNITURE_IDS[kind];
    if (!what || room >= N * N * LEVELS || tile >= TILES * TILES || look >= 32) return null;
    const thing = {
      what,
      i: room % N,
      k: Math.floor(room / N) % N,
      j: Math.floor(room / (N * N)),
      x: tile % TILES,
      z: Math.floor(tile / TILES),
      turn: look >> 3,
      tone: COLOURS[look & 7],
    };
    if (trouble(plan, thing)) return null;
    plan.things.push(thing);
  }
  return plan;
}
