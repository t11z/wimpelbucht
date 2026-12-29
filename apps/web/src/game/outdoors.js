/*
 * Everything out of doors that does something when one touches it, as one part of an island: what somebody has put up,
 * and in the bay also what has always been there. Fountains and trees do not know about each other, but they share the
 * child, the card and the leaves in the air.
 */
import { Doings } from './doings.js';
import { lookout } from './lookout.js';
import { nature } from './nature.js';
import { playthings } from './playthings.js';
import { porches } from './porches.js';

/** chapterOf(): the island, once it is there. bay: it is the bay, with everything that only stands there. */
export function outdoors(game, chapterOf, { bay = false } = {}) {
  const doings = new Doings(game, chapterOf);
  const parts = [playthings(game, doings, chapterOf)];
  if (bay) parts.push(porches(game, doings), lookout(game, doings, chapterOf), nature(game, doings, chapterOf));
  const DEEDS = Object.assign({}, ...parts.map((part) => part.DEEDS));
  return {
    doings,
    DO: { use: (deed, ...rest) => DEEDS[deed]?.(...rest) },
    *things() {
      for (const part of parts) yield* part.things();
    },
    hit(p) {
      for (const part of parts) {
        const thing = part.hit?.(p);
        if (thing) return thing;
      }
      return null;
    },
    move(t, dt) {
      doings.move(dt);
      for (const part of parts) part.move?.(t, dt);
    },
    leave() {
      doings.clear();
      for (const part of parts) part.leave?.();
    },
  };
}
