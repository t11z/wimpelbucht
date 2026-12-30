/*
 * Sitting down, and getting up again: the same on every island and in every room out of a pack. Whatever swings starts the
 * small game that belongs to it, and so does a podium.
 */
import { crowned } from './crowned.js';
import { atSeat } from './offers.js';
import { swinging } from './swinging.js';

/** The signs hang so far above the head of whoever sits. */
const OVER = 0.1;
/** Whoever is closer to the middle of a seat than this sits on it. */
const ON = 0.4;

/**
 * chapter: tells which chapter this belongs to, as soon as there is one. seats: tells what one can sit on right now.
 * folk: tells who else lives there and is about, as { x, z }. offer: what else one can do there who sits already. cheers:
 * see swinging.js and crowned.js.
 */
export function chairs(game, { chapter, seats, folk = () => [], offer = () => ({}), cheers = null }) {
  const { you } = game.actors;
  /** Somebody else is there first. */
  function taken({ swing, middle }) {
    if (swing?.taken) return true;
    const on = ({ x, z }) => Math.hypot(x - middle.x, z - middle.z) < ON;
    for (const one of folk()) if (on(one)) return true;
    for (const { actor } of game.household?.others?.all.values() ?? []) if (actor && on(actor.at)) return true;
    return false;
  }
  /** Where one sits, unless one is on the way up already. */
  const mine = () => {
    const { chair } = chapter().walk;
    return chair && !chair.up ? chair.seat : null;
  };
  return {
    /** The world has changed. Whoever sits where there is no seat any more gets up. */
    check() {
      const { chair } = chapter().walk;
      if (chair && !seats().some(({ key }) => key === chair.seat.key)) chair.up = true;
    },
    *things() {
      const { walk } = chapter();
      const own = mine();
      if (own)
        yield {
          id: `seated ${own.key}`,
          x: walk.at.x,
          z: walk.at.z,
          r: 2,
          lead: 9,
          flat: true,
          top: walk.at.y - walk.terrain.floorAt(walk.at.x, walk.at.z) + you.figure.height + OVER,
          offer: () => atSeat(own, { sits: true, ...offer(own) }),
        };
      for (const seat of seats()) {
        if (own && seat.middle.x === own.middle.x && seat.middle.z === own.middle.z) continue;
        if (taken(seat)) continue;
        yield {
          id: `seat ${seat.key}`,
          x: seat.x,
          z: seat.z,
          r: 1.5,
          stop: 0.85,
          idle: true,
          body: seat.body ?? { ...seat.middle, r: 0.95, tall: 1.25 },
          aim: seat.swing ? null : seat,
          offer: () => atSeat(seat),
        };
      }
    },
    DO: {
      sit(key) {
        const seat = seats().find((one) => one.key === key);
        if (!seat || taken(seat)) return null;
        if (seat.swing) return swinging(game, chapter(), seat, cheers ?? {});
        if (seat.podium) return crowned(game, chapter(), seat, cheers ?? {});
        game.noise.pick();
        chapter().walk.sit(seat);
        return null;
      },
      rise() {
        const { chair } = chapter().walk;
        if (chair) chair.up = true;
      },
    },
  };
}
