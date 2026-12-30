/*
 * A ribbon across the way: whoever runs through it tears it, and it mends itself as soon as nobody is near any more. There
 * is nothing to win. It is only that one has been the first one, every time.
 */
import { acrossAt } from '@wimpelbucht/packs/leap';
import { Flurry } from './flurry.js';

/** So close to it one tears it: a chest is not as thin as a line. */
const TEARS = 0.22;
/** So far away everybody has to be before it mends itself, and for so many seconds. Metres. */
const [CLEAR, MENDS] = [1.5, 2.5];
/** From further away than this one neither hears nor sees much of it. */
const HEARD = 22;
/** What it is made of, and what else flies about. */
const PETALS = [
  ['#F08BAE', '#D0638C'],
  ['#FFD65C', '#E8AE35'],
];

let flurry = null;

/** land: an island out of a pack, see land.js. chapter: tells who is about. tore: what else happens if it was oneself. */
export function ribbons(game, { land, chapter, tore }) {
  const { you } = game.actors;
  /** How long ago somebody has been near one that is torn, by what moves it. */
  const torn = new WeakMap();
  /** On which side of it everybody has been, so that nobody is too fast for it. */
  const sides = new WeakMap();

  function tears(tape) {
    const { x, y, z, turn, wide } = tape;
    tape.actor.tear(true);
    torn.set(tape.actor, 0);
    if (Math.hypot(x - you.at.x, z - you.at.z) > HEARD) return;
    flurry ??= new Flurry(game.scene);
    for (const side of [-1, 0, 1]) {
      const aside = (side * wide) / 3;
      const at = { x: x + Math.cos(turn) * aside, y, z: z - Math.sin(turn) * aside };
      const flies = { many: 5, wide: 0.12, tall: 0.05, up: 2.1, out: 1.5, floor: land.terrain.floorAt(x, z) + 0.02 };
      for (const tone of PETALS) flurry.burst('petal', at, { ...flies, tone });
    }
    game.noise.flap(true);
    game.noise.land();
  }

  return {
    move(dt) {
      flurry?.move(dt, game.wind);
      const { tapes } = land;
      if (!tapes.length) return;
      const all = [you, ...chapter().crowd()].filter(({ at, seat }) => at && seat !== undefined);
      for (const tape of tapes) {
        const { actor, wide } = tape;
        const last = sides.get(actor) ?? new Map();
        const now = new Map();
        let [through, near] = [null, false];
        for (const one of all) {
          const [aside, along] = acrossAt(tape, one.at);
          if (Math.abs(aside) > wide / 2 || Math.abs(along) > CLEAR) continue;
          near = true;
          now.set(one, along);
          const crossed = last.has(one) && last.get(one) * along < 0;
          if (Math.abs(along) < TEARS || crossed) through ??= one;
        }
        sides.set(actor, now);
        if (!torn.has(actor)) {
          if (!through) continue;
          tears(tape);
          if (through === you) tore?.(tape);
          continue;
        }
        const since = near ? 0 : torn.get(actor) + dt;
        torn.set(actor, since);
        if (since < MENDS) continue;
        torn.delete(actor);
        actor.tear(false);
      }
    },
  };
}
