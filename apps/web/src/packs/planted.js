/*
 * What somebody has put up out of doors and what has come with a pack, for whoever shows it there, which is yard.js. Whatever
 * never moves is poured into the same meshes as all other pieces around it. What hangs from a joint has a frame of its own,
 * and so do letters. Everything here is in the frame of the piece, as it is drawn, and in radians.
 */
import * as THREE from 'three';
import { TONES } from '../game/pieces.js';
import { SHARED } from '../kit.js';
import { alive } from './alive.js';
import { art } from './art.js';
import { body, halves, kitsOf, outdoors, solidOf } from './draw.js';
import { seatsOf } from './seats.js';

/** Has this come with a pack? */
export const isPlanted = (what) => Object.hasOwn(art.pieces, what);

/**
 * What it is painted with. tone: whatever somebody has picked from the colours of the furniture is there instead of its
 * "paint". off: somebody has put it out, and nothing of it lights up after dusk.
 */
function tonesOf({ tones, paint }, { tone = null, off = false }) {
  const all = { ...tones };
  if (paint && tone) {
    const [light, shade, shine] = TONES[tone][1];
    all[paint] = { ...all[paint], light, shade, shine };
  }
  if (off) for (const [name, one] of Object.entries(all)) all[name] = { ...one, lamp: 0 };
  return all;
}
/** The two halves of a piece: what never moves, and the rest. */
const split = new Map();
function halvesOf(what) {
  if (!split.has(what)) split.set(what, halves(art.pieces[what].parts));
  return split.get(what);
}

/** What never moves, as kits by what they are made of. look: { tone, off }. */
export const restOf = (what, look) => kitsOf({ parts: halvesOf(what)[0], tones: tonesOf(art.pieces[what], look) });
/** What does move, or is written there, or null: { group, made, actor, move }. climate: as in outdoors(). */
export function liveOf(what, look, climate) {
  const one = art.pieces[what];
  const [, parts] = halvesOf(what);
  if (!parts.length) return null;
  const made = body({ parts, tones: tonesOf(one, look) }, { material: outdoors(climate).plain, climate });
  const actor = alive(made, one.moves);
  return { group: made.group, made, actor, move: (t, dt, { eyes }) => actor.move(dt, eyes) };
}
/** The whole of it by itself, for a picture. In pictures it is always summer. */
export const standing = (what) => body(art.pieces[what], { material: SHARED, climate: 'summer' }).group;

const heights = new Map();
/** How high it reaches. */
export function heightOf(what) {
  if (!heights.has(what)) {
    const group = standing(what);
    heights.set(what, new THREE.Box3().setFromObject(group).max.y);
    group.traverse((o) => o.geometry?.dispose());
  }
  return heights.get(what);
}

/** What one bumps into if it stands at { x, y, z, turn } in the world. */
export const solidAt = (what, place) => solidOf(art.pieces[what], place);
/** Its lights: where each of them is, and how far it reaches. */
export const lightsOf = (what) => (art.pieces[what].lamps ?? []).map(({ at, r }) => ({ at, reach: r }));
/** What one can sit on there, see seats.js. live: what liveOf() has made of it. */
export const seatsAt = (what, { name, on, turn, live }) =>
  seatsOf(art.pieces[what], { name, on, turn, made: live?.made, actor: live?.actor });
/** Its paint as it has come, for whoever wants it back: a tone of the pack. */
export const paintOf = ({ paint, tones }) => tones[paint];
