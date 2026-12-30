/*
 * Somebody from the wild who has come with a pack. They are what everybody is whom the game has drawn itself (game/fauna):
 * a group, and live() moves them. Besides that they know whom to look at, and they open their mouth for a song.
 */
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { alive } from './alive.js';
import { art } from './art.js';
import { body } from './draw.js';

/** From so fast on somebody with wings uses them. Whoever is that much faster has been put there. Metres a second. */
const [FLIES, PUT] = [0.9, 30];

export const isDrawn = (id) => Boolean(art.creatures[id]);
/** How somebody out of a pack gets about, or null for whoever has not come with one. */
export const goesOf = (id) => art.creatures[id]?.goes ?? null;
/** From where one sees them on their portrait: yaw and pitch in degrees, and how far the picture is tilted. */
export const poseOf = (id) => art.creatures[id].pose;

export function creature(id) {
  const own = art.creatures[id];
  const made = body(own);
  const moves = alive(made, own.moves);
  const { group } = made;
  const was = new THREE.Vector3();
  let last = null;
  return {
    id,
    group,
    /** Opens the mouth for so many seconds. */
    sing: (seconds) => moves.talk(seconds),
    hop: () => moves.jump(),
    /** Is moved by something, and hops for it. */
    feel: (mood, seconds) => moves.feel(mood, seconds),
    /** t: the clock. look: whom they look at, a point in the world. */
    live({ t, look = null }) {
      const dt = last === null ? 0 : clamp(t - last, 0, 0.1);
      last = t;
      if (dt > 0) {
        const pace = was.distanceTo(group.position) / dt;
        moves.fly(own.goes === 'fly' && pace > FLIES && pace < PUT);
      }
      was.copy(group.position);
      moves.move(dt, look);
    },
  };
}
