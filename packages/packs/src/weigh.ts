import type { Drawing, Part, Shape } from './art.ts';
import { extentOf, skinsOf } from './extent.ts';
import { cornersOf } from './outline.ts';
import type { SlideArt } from './slide.ts';

/*
 * How heavy a drawing is: the triangles of which the game builds it on a computer. Phones get by with fewer.
 * It is counted from the numbers alone, so that nobody has to build a rock with a million sides to find out
 * that it is too heavy.
 */

/** How heavy something may be at most. Once everything stands there, Norwegen has about 236,000 triangles and the tree 246,000. */
export const MOST = {
  /** One good, which may lie around a dozen times. */
  good: 12_000,
  /** All plants of a field. */
  field: 75_000,
  thing: 60_000,
  /** Something that a garden may be full of. The game draws it with fewer corners than anything else. */
  piece: 12_000,
  /** What hangs on a boat. Every boat of a household may have the same, and all of them may be in sight. */
  gear: 6_000,
  /** Everything that ever stands on an island at the same time. */
  island: 250_000,
  /** What a story leaves behind on an island of another pack. It is not the last one that is told there. */
  left: 5_000,
  /** What all of these stories together leave on one island, on top of what the island itself may have. */
  tales: 20_000,
  /** The signs of a case, and the traces of a single day. They come on top as well, for they are gone as soon as it is solved. */
  traces: 8_000,
  /** Somebody who lives in the wild. A dozen of them may be there at the same time. */
  creature: 6_000,
  /** Whoever is in a room sees nothing of the island. */
  room: 200_000,
  /** What one sees through a hole. There is nothing else to be seen meanwhile, but one looks at it from very close. */
  scene: 40_000,
  /** Somebody with arms and legs, and all of those who live on an island. The game's own have about 50,000 each. */
  body: 60_000,
  bodies: 150_000,
} as const;
/** Rows of a field, whatever grows in them. */
export const ROWS = 5;
/** Lights that an island can have after dusk. The game lights the five of them that are nearest to somebody. */
export const LAMPS = 40;
/** Inside there is no boat. */
export const ROOM_LAMPS = 6;

/** The squares of which a shape is made: so many around it, and so many along it. */
function squaresOf(part: Exclude<Shape, { shape: 'words' | 'model' | 'plate' }>): [around: number, along: number] {
  switch (part.shape) {
    case 'ball':
      return [part.fine, Math.max(2, Math.round(part.fine * 0.7)) - 1];
    case 'slab':
      return [4 * (part.fine + 1), 2 * (part.bevel + 1) - 1];
    case 'turned':
      return [part.fine, part.profile.length - 1];
    case 'limb':
      return [part.fine, 16];
    case 'sweep':
      return [part.fine, part.open ? part.rows : part.rows + 10];
    case 'ring':
      return [part.sides, part.fine];
    case 'crag':
      return [part.sides * part.fine, part.rows];
    case 'band':
    case 'patch':
    case 'lid':
      return [part.fine, part.rows];
  }
}
/** How often these numbers go up and down again: once for every stretch that leads in one direction. */
function runsOf(numbers: readonly number[]): number {
  const steps = numbers.map((one, n) => Math.sign(one - (numbers[n - 1] ?? one))).filter(Boolean);
  return steps.filter((step, n) => step !== steps[n - 1]).length;
}
/** In so many legs a shape goes to and fro. A border may cross each of them. */
function legsOf(part: Shape): number {
  if (part.shape === 'turned') return Math.max(2, ...[0, 1].map((n) => runsOf(part.profile.map((one) => one[n] ?? 0))));
  if ('waves' in part) return 2 + part.waves.reduce((sum, [, many]) => sum + 2 * many, 0);
  return 'path' in part && typeof part.path !== 'string' ? part.path.length : 2;
}
/**
 * What it adds that a shape is cut wherever one of its tones ends. A border makes three triangles out of each one that it
 * crosses, and there are at most as many of those as on a ring around the shape and on two lines along it. Where two
 * borders cross each other on the surface it takes two more. What bends to and fro may be crossed once in every leg.
 */
function cutsOf(part: Shape, whole: number): number {
  if (part.shape === 'words' || part.shape === 'model' || typeof part.tone === 'string') return 0;
  const [around, along] = part.shape === 'plate' ? [whole, 0] : squaresOf(part);
  const legs = legsOf(part);
  const crossed = Math.min(whole, 2 * around * legs + 4 * along);
  if (!('checks' in part.tone)) return 2 * crossed * part.tone.at.length;
  const { size } = part.tone;
  const { low, high } = extentOf(skinsOf([{ ...part, at: undefined, turn: undefined, scale: undefined }]));
  const [x, y, z] = ([0, 1, 2] as const).map((n) => Math.ceil((high[n] - low[n]) / size)) as [number, number, number];
  return 2 * crossed * (x + y + z) + 2 * legs * (x * y + y * z + x * z);
}

/** The triangles of one part, with all that is in it. */
export function weightOf(part: Part): number {
  if (part.shape === 'group' || part.shape === 'joint')
    return part.parts.reduce((sum, inner) => sum + weightOf(inner), 0);
  if (part.shape === 'words') return 2;
  if (part.shape === 'model') return 0;
  let whole: number;
  if (part.shape === 'plate') whole = 12 * cornersOf(part.path, part.fine);
  else {
    const [around, along] = squaresOf(part);
    whole = around * along * 2 + (part.shape === 'slab' ? 2 * around : 0);
  }
  return whole + cutsOf(part, whole);
}

export const weigh = ({ parts }: Pick<Drawing, 'parts'>): number => parts.reduce((sum, one) => sum + weightOf(one), 0);

/**
 * The triangles of a slide: its gutter or its rope by the metre, and every post, every gate and every bell by the piece.
 * What stands on top of a gate is a thing like any other and not in here.
 */
export function weighSlide(slide: SlideArt, long: number): number {
  const bells = slide.bells.length * 700;
  if (slide.kind === 'rope')
    return Math.ceil(long * 24 + (slide.path.length - 2) * 760 + bells + slide.gusts.length * 600);
  return Math.ceil(long * 100 + slide.posts.length * 138 + bells + slide.gloss.length * 30);
}
