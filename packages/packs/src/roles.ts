import { type Drawing, type Move, partsOf } from './art.ts';

/*
 * What the game makes of a drawing depends on what it is a picture of. A plant becomes a part of its field, and nothing of
 * it moves by itself. Nobody works with a bench. Whatever the game would pass over is refused: nobody would ever notice it,
 * and if the game learned it some day, something would begin to happen in a pack that nobody has touched.
 */

type Does = Move['does'];
interface Role {
  /** What joints can do there. Without that there are none. */
  does?: readonly Does[];
  /** Cloths before round windows, for whoever can blink. */
  lids?: true;
  words?: true;
  /** What the wind and the year do to a part. */
  matter?: true;
}

/** What moves by itself, all the time or now and then. */
const LOOSE = ['look', 'sway', 'wag', 'drip', 'flick', 'breathe'] as const;
/** What only somebody does: they talk, leap for joy, and have to sneeze. */
export const LIVELY = ['speak', 'hop', 'sneeze'] as const;
/** What is poured into something larger is only made of shapes. */
const SHAPES: Role = {};
const ROLES = {
  good: SHAPES,
  crop: SHAPES,
  source: SHAPES,
  craft: { does: ['work'], words: true, matter: true },
  /** Whoever nudges it hears what it has to say. */
  piece: { does: [...LOOSE, ...LIVELY, 'swing'], lids: true, words: true, matter: true },
  /**
   * Something that stands on an island. It swings as soon as somebody rings, there one waits for a letter, it may leave, or
   * hang on a rope that somebody pulls.
   */
  thing: { does: [...LOOSE, 'swing', 'raise', 'leave', 'rise'], lids: true, words: true, matter: true },
  /** Something that stands in a room, where no wind blows and no snow falls. */
  inside: { does: LOOSE, lids: true, words: true },
  /** What one rides on, and what a rope runs over. Nothing of it moves by itself. */
  ridden: { does: [], words: true, matter: true },
  /** What hangs on a boat. The waves see to it that it never hangs still. */
  aboard: { does: ['sway'] },
  /** What everybody wears because of a law. */
  worn: SHAPES,
  /** What is around a hole that one can look into. */
  holed: { words: true, matter: true },
  /** What lies on the ground because of a case, and the sign beside it. */
  laid: { words: true, matter: true },
  /** What somebody sits on or looks out of who lives in the wild. It keeps still, or they would fall off. */
  haunted: { does: [], matter: true },
  /** Somebody who lives in the wild. */
  wild: { does: [...LOOSE, ...LIVELY, 'flap'], lids: true },
  /** The box in which a scene is played, and whoever has a part in it. No wind blows in there, and nobody rings a bell. */
  walls: { words: true },
  played: { does: [...LOOSE, ...LIVELY], lids: true, words: true },
} satisfies Record<string, Role>;
export type RoleName = keyof typeof ROLES;

/** What of a drawing the game would pass over there, one sentence for each. more: what else this one does, and nothing else. */
export function passedOver(
  role: RoleName,
  { parts, moves = [] }: Pick<Drawing, 'parts' | 'moves'>,
  more: readonly Does[] = [],
): string[] {
  const { does, lids, words, matter }: Role = ROLES[role];
  const all = [...partsOf(parts)];
  const has = (shape: string) => all.some((part) => part.shape === shape);
  const made = new Set(all.flatMap((part) => ('matter' in part && part.matter ? [part.matter] : [])));
  return [
    ...(!does && has('joint') ? ['has a joint, and nothing of it ever moves there'] : []),
    ...(!lids && has('lid') ? ['has a cloth before a window, and nobody ever blinks there'] : []),
    ...(!words && has('words') ? ['has letters on it, and nobody would see them there'] : []),
    ...(matter ? [] : [...made].map((one) => `is made of "${one}", and neither the wind nor the year gets there`)),
    ...moves.flatMap(({ joint, does: what }) =>
      does && ![...does, ...more].includes(what)
        ? [`"${joint}" waits for "${what}", and that never happens there`]
        : [],
    ),
  ];
}
