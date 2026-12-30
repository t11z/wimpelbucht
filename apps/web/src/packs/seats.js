/*
 * What one can sit on, on an island or in a room out of a pack, as walk.js wants it: places in the world. A seat that
 * swings is somewhere else in every picture, and turns whoever sits there with it. On a podium one stands.
 */
import { hungOf } from '@wimpelbucht/packs/swing';
import { Swing } from './swing.js';

const DEG = Math.PI / 180;
/** Whoever points at a seat may miss it by so much, and by more if it moves. It reaches up to about where a back would be. */
const [NEAR, NEARER, BACK] = [0.4, 0.6, 0.75];
/** A podium has no back. */
const FLAT = 0.1;

/**
 * All seats of a thing. name: what tells it from all others there. on: from the frame of the thing into the world. turn:
 * where its front looks there. made, actor: what moves it, if anything does, see draw.js and alive.js.
 */
export function seatsOf(thing, { name, on, turn, made = null, actor = null }) {
  return (thing.seats ?? []).map((seat, n) => {
    const { x, y, z } = on(seat.at);
    const rest = { x, y, z };
    const hung = made && hungOf(thing, seat);
    const swing = hung ? new Swing(made, actor, hung) : null;
    return {
      key: `${name} ${n}`.replaceAll(' ', '-'),
      what: seat.podium ? 'podium' : 'bench',
      podium: Boolean(seat.podium),
      ...rest,
      /** Where it is as long as nobody sits there. */
      rest,
      face: turn + (seat.turn ?? 0) * DEG,
      middle: { x, z },
      body: { x, z, r: swing ? NEARER : NEAR, tall: seat.at[1] + (seat.podium ? FLAT : BACK) },
      swing,
      ...(swing && {
        move(dt) {
          swing.hold();
          this.rang = swing.move(dt) || this.rang;
          Object.assign(this, swing.place());
        },
        holds: (one, k) => swing.carry(one, k),
      }),
    };
  });
}
