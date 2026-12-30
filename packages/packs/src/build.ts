import type { Drawing, Matter, Painted, Part, Shape, Tone, Tones } from './art.ts';

/*
 * Turns a drawing into what the game can show. The shapes themselves belong to the game, so it hands in its
 * own kit: nothing in here knows a graphics library, and nothing in a pack can call anything but this kit.
 */

type Vec = readonly [number, number, number];
/** Where something lies: moved, turned by degrees around x, y and z, and made larger. In that order from the outside in. */
export interface Place {
  p?: Vec;
  r?: Vec;
  s?: Vec;
}
/** A tone as the kit takes it: light, shade, how much it shines and how much it glows. Below zero it glows after dusk only. */
export type Ink = readonly [light: string, shade: string, shine: number, glow: number];

/** What the game lends. G is one of its shapes, V a point in its space. */
export interface Kit<G, V> {
  vector(x: number, y: number, z: number): V;
  /** A smooth line through values that never swings beyond them. */
  through(ts: number[], vs: readonly number[]): (t: number) => number;
  ball(rx: number, ry: number, rz: number, seg: number): G;
  slab(w: number, h: number, d: number, round: number, edge: number, seg: number, bevel: number): G;
  turned(profile: readonly (readonly [number, number])[], seg: number): G;
  limb(a: Vec, b: Vec, ra: number, rb: number, seg: number): G;
  sweep(path: readonly Vec[], r: number | readonly number[], more: object): G;
  band(path: readonly Vec[], wide: Way, thick: Way, across: () => V, more: object): G;
  ring(r: number, thick: number, seg: number, sides: number, arc: number): G;
  plate(path: string, thick: number, edge: number, seg: number): G;
  crag(rock: object): G;
  grid(surface: (u: number, v: number) => V, columns: number, rows: number, more: object): G;
  put(shape: G, place: Place): G;
  paint(shape: G, tone: Ink | ((x: number, y: number, z: number) => Ink)): G;
}
type Way = number | ((t: number) => number);
type Solid = Exclude<Shape, { shape: 'words' | 'model' | 'lid' }>;
type Lid = Extract<Shape, { shape: 'lid' }>;
type Lettering = Extract<Shape, { shape: 'words' }>;
type Model = Extract<Shape, { shape: 'model' }>;

/** A drawing as a tree: what can move by itself hangs on what carries it. */
export interface Drawn<G> {
  /** The name of the joint, or null for the drawing itself. */
  id: string | null;
  /** Where it lies on what carries it, from the inside out. */
  places: Place[];
  /** The shapes, painted and in their place, by what they are made of. */
  shapes: Map<Matter | 'plain', G[]>;
  words: { words: Lettering; ink: Ink; back: Ink | null; places: Place[] }[];
  /** Cloths before round windows, painted and all the way down. Whoever shows them draws them up. */
  lids: { lid: Lid; shape: G; places: Place[] }[];
  models: { model: Model; places: Place[] }[];
  joints: Drawn<G>[];
}

const TAU = Math.PI * 2;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const three = (v: number | Vec): Vec => (typeof v === 'number' ? [v, v, v] : v);

/** What a tone is for the kit. */
export const inkOf = ({ light, shade, shine = 0, glow = 0, lamp = 0 }: Tone): Ink => [
  light,
  shade,
  shine,
  lamp ? -lamp : glow,
];

function placeOf({ at, turn, scale }: Pick<Part, 'at' | 'turn' | 'scale'>): Place | null {
  if (!at && turn === undefined && scale === undefined) return null;
  return {
    ...(at && { p: at }),
    ...(turn !== undefined && { r: typeof turn === 'number' ? ([0, turn, 0] as const) : turn }),
    ...(scale !== undefined && { s: three(scale) }),
  };
}

/** How far an uneven edge goes in and out at this angle. */
const wavy = (waves: readonly (readonly [number, number, number])[]) => (angle: number) =>
  waves.reduce((sum, [much, times, shift]) => sum + much * Math.sin(angle * times + radians(shift)), 0);

/** A cloth that covers a round window from its top to its bottom, in small folds. */
function clothOf<G, V>(kit: Kit<G, V>, { r, fine, rows }: Lid): G {
  const surface = (u: number, v: number) => {
    const y = r * (1 - 2 * v);
    const half = Math.sqrt(Math.max(0, r ** 2 - y * y));
    return kit.vector((u * 2 - 1) * half, y, 0.014 * Math.sin(u * 34));
  };
  return kit.grid(surface, fine, rows, { inside: true, exact: true });
}

/** One shape of the kit, before it is painted and put into its place. */
export function shapeOf<G, V>(kit: Kit<G, V>, part: Solid): G {
  switch (part.shape) {
    case 'ball': {
      const [x, y, z] = three(part.r);
      return kit.ball(x, y, z, part.fine);
    }
    case 'slab':
      return kit.slab(...part.size, part.round, part.edge, part.fine, part.bevel);
    case 'turned':
      return kit.turned(part.profile, part.fine);
    case 'limb': {
      const [a, b] = typeof part.r === 'number' ? [part.r, part.r] : part.r;
      return kit.limb(part.a, part.b, a, b, part.fine);
    }
    case 'sweep': {
      const { path, r, from = 0, to = 1, fine, rows, open = false, flat = 1, closed = false } = part;
      return kit.sweep(path, r, { from, to, seg: fine, rows, caps: !open, flat, closed });
    }
    case 'band': {
      const { path, wide, thick, across, fine, rows, closed = false } = part;
      const way = (r: number | number[]): Way =>
        typeof r === 'number'
          ? r
          : kit.through(
              r.map((_, n) => n / (r.length - 1)),
              r,
            );
      return kit.band(path, way(wide), way(thick), () => kit.vector(...across), { seg: fine, rows, closed });
    }
    case 'ring':
      return kit.ring(part.r, part.thick, part.fine, part.sides, radians(part.arc));
    case 'plate':
      return kit.plate(part.path, part.thick, part.edge, part.fine);
    case 'crag': {
      const { r, high, seed, sides, profile, twist, lean, front, from, waves, to, grow, fine, rows } = part;
      const wave = wavy(waves);
      const low = waves.length ? (angle: number) => from + wave(angle) : from ? () => from : null;
      const rock = { rx: r[0], rz: r[1], h: high, seed, sides, profile, twist, lean, front: front ?? null };
      return kit.crag({ ...rock, from: low, to, grow, fine, rows });
    }
    case 'patch': {
      const [rx, rz] = part.r;
      const wave = wavy(part.waves);
      const surface = (u: number, v: number) => {
        const a = -u * TAU;
        const far = v * (1 + wave(a));
        return kit.vector(Math.sin(a) * rx * far, 0, Math.cos(a) * rz * far);
      };
      return kit.grid(surface, part.fine, part.rows, { exact: true });
    }
  }
}

/** Builds a drawing. A tone that is not there has been found by the check long before. */
export function draw<G, V>(kit: Kit<G, V>, { parts }: Pick<Drawing, 'parts'>, tones: Tones): Drawn<G> {
  const ink = (name: string): Ink => {
    const tone = tones[name];
    if (!tone) throw new Error(`There is no tone "${name}".`);
    return inkOf(tone);
  };
  const painting = (tone: Painted): Ink | ((x: number, y: number, z: number) => Ink) => {
    if (typeof tone === 'string') return ink(tone);
    if ('checks' in tone) {
      const [one, two] = tone.checks.map(ink) as [Ink, Ink];
      const cell = (v: number) => Math.round(v / tone.size);
      return (x, y) => ((cell(x) + cell(y)) % 2 ? two : one);
    }
    const inks = tone.tones.map(ink);
    const axis = { x: 0, y: 1, z: 2 }[tone.along];
    return (...place) => {
      const n = tone.at.findIndex((border) => (place[axis] ?? 0) <= border);
      return (n < 0 ? inks.at(-1) : inks[n]) as Ink;
    };
  };
  const node = (id: string | null, list: readonly Part[], places: Place[]): Drawn<G> => {
    const out: Drawn<G> = { id, places, shapes: new Map(), words: [], lids: [], models: [], joints: [] };
    const add = (part: Part, outer: Place[]): void => {
      const own = placeOf(part);
      const where = own ? [own, ...outer] : outer;
      switch (part.shape) {
        case 'group':
          for (const inner of part.parts) add(inner, where);
          return;
        case 'joint':
          out.joints.push(node(part.id, part.parts, where));
          return;
        case 'words':
          out.words.push({ words: part, ink: ink(part.tone), back: part.back ? ink(part.back) : null, places: where });
          return;
        case 'model':
          out.models.push({ model: part, places: where });
          return;
        case 'lid':
          out.lids.push({ lid: part, shape: kit.paint(clothOf(kit, part), painting(part.tone)), places: where });
          return;
      }
      const shape = kit.paint(shapeOf(kit, part), painting(part.tone));
      for (const place of where) kit.put(shape, place);
      const matter = part.matter ?? 'plain';
      out.shapes.set(matter, [...(out.shapes.get(matter) ?? []), shape]);
    };
    for (const part of list) add(part, []);
    return out;
  };
  return node(null, parts, []);
}
