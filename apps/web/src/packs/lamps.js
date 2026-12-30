/*
 * Which lamps burn. The game lights only a few of them at once, and an island may have many more, like the lanterns on a
 * long railing. So those burn that are nearest to somebody. None of them goes on or out all of a sudden.
 */
import { clamp } from '../actors.js';

/** Seconds until a lamp burns, or has gone out. */
const SLOW = 0.7;
/** One that burns stays on until another one is so much nearer. */
const STAYS = 1.4;

/** many: how many may burn. What comes back wants all lamps, { x, y, z, r }, and where somebody is, and says what burns. */
export function lighter(many) {
  let lit = [];
  return (lamps, at, dt) => {
    const burns = new Set(lit.map(({ lamp }) => lamp));
    const far = (lamp) =>
      Math.hypot(lamp.x - at.x, lamp.y - at.y, lamp.z - at.z) - lamp.r - (burns.has(lamp) ? STAYS : 0);
    const near = new Set(lamps.length <= many ? lamps : [...lamps].sort((a, b) => far(a) - far(b)).slice(0, many));
    const first = !lit.length;
    lit = lit
      .map(({ lamp, much }) => ({ lamp, much: clamp(much + (near.has(lamp) ? dt : -dt) / SLOW, 0, 1) }))
      .filter(({ lamp, much }) => much > 0 || near.has(lamp));
    for (const lamp of near) if (lit.length < many && !burns.has(lamp)) lit.push({ lamp, much: first ? 1 : 0 });
    return lit.map(({ lamp, much }) => ({ ...lamp, r: Math.max(0.01, lamp.r * much) }));
  };
}
