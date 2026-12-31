import type { GearArt } from './art.ts';
import { extentOf, skinsOf } from './extent.ts';

/*
 * What is wrong with something that hangs on a boat. Every boat looks different, and nobody knows which one it is going to
 * hang on. So it stays within what is free at the bow of all of them: the head of whoever sits there is behind it, and the
 * waves are below it.
 */

/** So far it may reach from where it is made fast: to the sides, down, up, back, and ahead. Metres. */
const ROOM = { aside: 0.4, down: 0.15, up: 1.4, back: 0.3, ahead: 1.2 };
const two = (v: number) => Number(v.toFixed(2));

/** One sentence for everything that is wrong with it. */
export function checkGear({ parts, lamps = [] }: Pick<GearArt, 'parts' | 'lamps'>): string[] {
  const { low, high } = extentOf(skinsOf(parts));
  const reaches = [
    ['to the side', Math.max(-low[0], high[0]), ROOM.aside],
    ['down', -low[1], ROOM.down],
    ['up', high[1], ROOM.up],
    ['back', -low[2], ROOM.back],
    ['ahead', high[2], ROOM.ahead],
  ] as const;
  return [
    ...reaches.flatMap(([way, far, most]) =>
      far > most ? [`reaches ${two(far)} m ${way} from where it is made fast, and there is room for ${most} m`] : [],
    ),
    ...(low[1] > 0 ? ['hangs in the air above where it is made fast'] : []),
    ...lamps.flatMap(({ at }) =>
      at.some((v, n) => v < (low[n] as number) || v > (high[n] as number)) ? ['has its light somewhere beside it'] : [],
    ),
  ];
}
