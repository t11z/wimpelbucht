import type { Drawing, Part } from './art.ts';

/*
 * How heavy a drawing is: the triangles of which the game builds it on a computer. Phones get by with fewer.
 * It is counted from the numbers alone, so that nobody has to build a rock with a million sides to find out
 * that it is too heavy.
 */

/** How heavy something may be at most. Norwegen as a whole has about 150,000 triangles. */
export const MOST = {
  /** One good, which may lie around a dozen times. */
  good: 12_000,
  /** All plants of a field. */
  field: 75_000,
  thing: 60_000,
  /** Everything that ever stands on an island at the same time. */
  island: 250_000,
} as const;

/** Numbers behind each letter of a path, and whether it bends. */
const STROKES: Readonly<Record<string, [numbers: number, bends: boolean]>> = {
  M: [2, false],
  L: [2, false],
  H: [1, false],
  V: [1, false],
  C: [6, true],
  S: [4, true],
  Q: [4, true],
  T: [2, true],
  A: [7, true],
};

/** At most so many corners a path has. An arc gets twice as many as any other bend. */
function cornersOf(path: string, fine: number): number {
  let sum = 0;
  for (const [, letter = '', rest = ''] of path.matchAll(/([a-z])([^a-df-z]*)/gi)) {
    const [numbers, bends] = STROKES[letter.toUpperCase()] ?? [1, false];
    const given = rest.match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi)?.length ?? 0;
    sum += Math.ceil(given / numbers) * (bends ? fine * (letter.toUpperCase() === 'A' ? 2 : 1) : 1);
  }
  return sum;
}

/** The triangles of one part, with all that is in it. */
export function weightOf(part: Part): number {
  switch (part.shape) {
    case 'group':
    case 'joint':
      return part.parts.reduce((sum, inner) => sum + weightOf(inner), 0);
    case 'ball':
      return part.fine * (Math.max(2, Math.round(part.fine * 0.7)) - 1) * 2;
    case 'slab': {
      const around = 4 * (part.fine + 1);
      return (2 * (part.bevel + 1) - 1) * around * 2 + 2 * around;
    }
    case 'turned':
      return (part.profile.length - 1) * part.fine * 2;
    case 'limb':
      return part.fine * 16 * 2;
    case 'sweep':
      return part.fine * (part.open || part.closed ? part.rows : part.rows + 10) * 2;
    case 'ring':
      return part.sides * part.fine * 2;
    case 'band':
      return part.fine * part.rows * 2;
    case 'crag':
      return part.sides * part.fine * part.rows * 2;
    case 'patch':
      return part.fine * part.rows * 2;
    case 'plate':
      return 12 * cornersOf(part.path, part.fine);
    case 'words':
      return 2;
    case 'model':
      return 0;
  }
}

export const weigh = ({ parts }: Pick<Drawing, 'parts'>): number => parts.reduce((sum, one) => sum + weightOf(one), 0);
