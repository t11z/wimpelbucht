/*
 * Where in the bay somebody from the wild may be met. The places are always the same, so that one knows
 * after a while where to look: one on each side of the jetty, two flat stones on the meadows, two on the
 * southern beach, the flowers in the own garden, and the lantern above Okto's easel.
 */
import * as rules from '@wimpelbucht/rules/play';
import { heightAt } from '../land.js';
import { LANTERN } from './gallery.js';
import { placeOf } from './garden.js';
import { perch } from './guests.js';
import { content, store } from './store.js';

export const JETTY = [
  { x: -4.7, z: -10.75, stand: { x: -4.7, z: -9.25 } },
  { x: -6.3, z: -6.45, stand: { x: -6.3, z: -7.95 } },
];
export const STONES = [
  { x: 22.4, z: 8.2 },
  { x: 22.8, z: 38.8 },
];
export const SAND = [
  { x: 27.4, z: 77.2 },
  { x: 42, z: 76.6 },
];
const FLIES = ['brimstone', 'bumblebee', 'peacock', 'firefly', 'moth', 'ladybird'];
/** What is above the ground, on a stone as high as this one. */
const TOP = 0.145;

export function bayPlaces({ land, gallery }, garden) {
  STONES.forEach(({ x, z }, n) => {
    const stone = perch();
    stone.position.set(x, heightAt(x, z), z);
    stone.rotation.y = n * 2.1;
    land.add(stone);
  });
  const { x, y, z } = gallery.lamp;
  /** The beds with a flower on them, from the front of the house to the beach. */
  const open = () =>
    Object.entries(store.me.garden.beds)
      .filter(([, bed]) => bed.colour && rules.blooms(content, bed))
      .map(([n]) => Number(n))
      .sort((a, b) => a - b);
  return {
    solid: { circles: STONES.map((at) => ({ ...at, r: 0.4 })), boxes: [] },
    places(haunt, spot, id) {
      if (haunt === 'jetty') return { ...JETTY[spot], y: 0.07 };
      if (haunt === 'lamp') return { x, y: y + 0.12, z, ...LANTERN };
      if (haunt === 'beach') return SAND[spot] && { ...SAND[spot], y: heightAt(SAND[spot].x, SAND[spot].z) };
      if (haunt === 'meadow')
        return STONES[spot] && { ...STONES[spot], y: heightAt(STONES[spot].x, STONES[spot].z) + TOP };
      if (haunt !== 'garden') return null;
      const beds = open();
      if (spot >= beds.length) return null;
      // Everybody has a flower of their own, and on another day another one.
      const at = placeOf(beds[(spot * 5 + store.world.day * 3) % beds.length]);
      return {
        x: at.x + 0.18,
        y: heightAt(at.x, at.z) + garden.raised(at.x, at.z) + (FLIES.includes(id) ? 0.5 : 0.01),
        z: at.z + 0.3,
      };
    },
  };
}
/** Several parts of an island as one, as ashore.js wants it. */
export function together(...parts) {
  const all =
    (name) =>
    (...args) => {
      for (const part of parts) part[name]?.(...args);
    };
  /** The first of them that has an answer. */
  const one =
    (name) =>
    (...args) => {
      for (const part of parts) {
        const answer = part[name]?.(...args);
        if (answer) return answer;
      }
      return undefined;
    };
  return {
    DO: Object.assign({}, ...parts.map(({ DO }) => DO)),
    hit(p) {
      for (const part of parts) {
        const thing = part.hit?.(p);
        if (thing) return thing;
      }
      return null;
    },
    *things() {
      for (const part of parts) if (part.things) yield* part.things();
    },
    *doors() {
      for (const part of parts) if (part.doors) yield* part.doors();
    },
    patch(p) {
      for (const part of parts) {
        const patch = part.patch?.(p);
        if (patch) return patch;
      }
      return null;
    },
    /** What is thirsty, for the can, what is ripe, for the basket, and where this seed could go, for the bag. */
    *dry() {
      for (const part of parts) if (part.dry) yield* part.dry();
    },
    *ripe() {
      for (const part of parts) if (part.ripe) yield* part.ripe();
    },
    *free(seed) {
      for (const part of parts) if (part.free) yield* part.free(seed);
    },
    guest: parts.find(({ guest }) => guest)?.guest,
    person: one('person'),
    view: one('view'),
    keeps: one('keeps'),
    bed: parts.find(({ bed }) => bed)?.bed,
    enter: all('enter'),
    leave: all('leave'),
    refresh: all('refresh'),
    move: all('move'),
  };
}
