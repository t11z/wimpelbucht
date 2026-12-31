/*
 * Whatever is made of planks on an island of a pack: decks, bridges and jetties, and the railings along them with their
 * lanterns. Where all of that is, and where a railing runs, is counted in the package. A tree has it between its branches,
 * and open land at its shore.
 */
import { cornersOf, RAILING, railsOf, sagOf } from '@wimpelbucht/packs/ground';
import * as THREE from 'three';
import { ball, limb, slab, sweep } from '../kit.js';

const RAD = Math.PI / 180;

/** The tones of all that: one plank after the other, and what holds them. names: the tones of a ground. */
export function woodOf(names, toned) {
  const planks = names.planks.map(toned);
  return {
    plank: (n) => planks[(n * 5 + (n % 3)) % planks.length],
    ...Object.fromEntries(['beam', 'post', 'rope', 'lantern'].map((name) => [name, toned(names[name])])),
  };
}

/** So wide is a plank, and so much one sees between two of them. */
const PLANK = 0.36;
export const GAP = 0.022;

/** What is left of a shape with corners where keep(corner), in metres, is not below zero. */
const cut = (corners, keep) =>
  corners.flatMap((a, n) => {
    const b = corners[(n + 1) % corners.length];
    const [at, to] = [keep(a), keep(b)];
    const k = at / (at - to);
    const own = at >= 0 ? [a] : [];
    return at >= 0 === to >= 0 ? own : [...own, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]];
  });
/** A flat sheet with these corners that looks up, or down. */
function sheet(corners, y, down = false) {
  const twice = corners.reduce((sum, [ax, az], n) => {
    const [bx, bz] = corners[(n + 1) % corners.length];
    return sum + ax * bz - bx * az;
  }, 0);
  const turned = twice > 0 === down ? corners : corners.toReversed();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      turned.flatMap(([x, z]) => [x, y, z]),
      3,
    ),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      turned.flatMap(() => [0, down ? -1 : 1, 0]),
      3,
    ),
  );
  geometry.setIndex(turned.slice(2).flatMap((_, n) => [0, n + 1, n + 2]));
  return geometry;
}
/** Adds a deck: planks across the way one comes, and a beam below all their ends. */
export function deckOf(kit, deck, tones) {
  const corners = cornersOf(deck);
  const { at, high, r, sides } = deck;
  const far = Math.hypot(...at);
  const out = far > 1 ? at.map((v) => v / far) : [0, 1];
  const along = ([x, z]) => (x - at[0]) * out[0] + (z - at[1]) * out[1];
  const many = Math.ceil(r / Math.cos(Math.PI / sides) / PLANK);
  for (let n = -many; n < many; n += 1) {
    const [from, to] = [n * PLANK + GAP / 2, (n + 1) * PLANK - GAP / 2];
    const plank = cut(
      cut(corners, (p) => along(p) - from),
      (p) => to - along(p),
    );
    if (plank.length > 2) kit.add(sheet(plank, high), tones.plank(n + many));
  }
  kit.add(sheet(corners, high - 0.04), tones.beam);
  kit.add(sheet(corners, high - 0.3, true), tones.beam);
  for (const [n, [x, z]] of corners.entries()) {
    const [u, v] = corners[(n + 1) % corners.length];
    kit.add(limb([x, high - 0.17, z], [u, high - 0.17, v], 0.165, 0.165, 8), tones.beam);
  }
}

/** Adds a bridge: planks on two beams, or on two ropes if it hangs through. A jetty has posts in the water. */
export function bridgeOf(kit, bridge, floor, tones) {
  const { from, to, wide, sags, rails } = bridge;
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const long = Math.hypot(dx, dz);
  const turn = Math.atan2(dx, dz);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const at = (k, side = 0, down = 0) => [
    from[0] + dx * k + c * side,
    from[1] + (to[1] - from[1]) * k - sagOf(bridge, k) - down,
    from[2] + dz * k - s * side,
  ];
  const many = Math.max(1, Math.round(long / PLANK));
  for (let n = 0; n < many; n += 1) {
    const k = (n + 0.5) / many;
    const tilt = Math.atan2(at(k + 0.01)[1] - at(k - 0.01)[1], long * 0.02);
    kit.add(slab(wide, 0.09, long / many - GAP, 0.03, 0.022, 2, 1), tones.plank(n), {
      p: at(k, 0, 0.045),
      r: [0, turn / RAD, 0],
    });
    if (Math.abs(tilt) < 0.001) continue;
    // Planks on a slope lean with it.
    const { position } = kit.parts.at(-1).attributes;
    const [x, , z] = at(k);
    for (let i = 0; i < position.count; i += 1) {
      const ahead = (position.getX(i) - x) * s + (position.getZ(i) - z) * c;
      position.setY(i, position.getY(i) + ahead * Math.tan(tilt));
    }
  }
  for (const side of [-1, 1]) {
    const line = Array.from({ length: 5 }, (_, n) => at(n / 4, side * (wide / 2 - 0.14), 0.17));
    kit.add(sweep(line, sags ? 0.05 : 0.1, { seg: 7, rows: 12 }), sags ? tones.rope : tones.beam);
    if (rails) continue;
    for (let n = 0; n <= Math.round(long / 2.2); n += 1) {
      const [x, y, z] = at(Math.min(1, (n * 2.2) / long), side * (wide / 2 - 0.02));
      if (floor.inside([x, z]) > 1) continue;
      kit.add(limb([x, -1.4, z], [x, y + 0.16, z], 0.13, 0.12, 9), tones.post);
    }
  }
}

/** How far a lantern on a railing shines, and so many places from one post to the next. */
const [SHINES, EVERY] = [4.4, 6];
/**
 * Adds the railings: posts, two ropes that hang between them, and now and then a lantern. Says where the lanterns are, and
 * how far they shine.
 */
export function railings(kit, meadow, tones) {
  const lamps = [];
  let lit = 0;
  for (const run of railsOf(meadow)) {
    const closed = Math.hypot(run[0][0] - run.at(-1)[0], run[0][2] - run.at(-1)[2]) < 0.4;
    const gaps = Math.max(1, Math.round((run.length - 1) / EVERY));
    const posts = Array.from({ length: gaps + 1 }, (_, n) => run[Math.round((n * (run.length - 1)) / gaps)]);
    if (closed) posts.pop();
    for (const [n, [x, y, z]] of posts.entries()) {
      kit.add(limb([x, y - 0.28, z], [x, y + RAILING, z], 0.075, 0.065, 8), tones.post);
      kit.add(ball(0.1, 0.075, 0.1, 9), tones.post, { p: [x, y + RAILING + 0.04, z] });
      lit += 1;
      if (lit % 4 || (n === posts.length - 1 && !closed)) continue;
      kit.add(ball(0.15, 0.17, 0.15, 12), tones.lantern, { p: [x, y + RAILING + 0.26, z] });
      lamps.push({ x, y: y + RAILING + 0.26, z, r: SHINES });
      kit.add(ball(0.07, 0.03, 0.07, 8), tones.post, { p: [x, y + RAILING + 0.44, z] });
    }
    for (const up of [0.9, 0.46]) {
      const rope = posts.flatMap(([x, y, z], n) => {
        const next = posts[n + 1] ?? (closed ? posts[0] : null);
        const own = [x, y + up, z];
        if (!next) return [own];
        const half = [(x + next[0]) / 2, (y + next[1]) / 2 + up - 0.09, (z + next[2]) / 2];
        return [own, half];
      });
      kit.add(sweep(rope, 0.026, { seg: 5, rows: rope.length * 2, caps: false, closed }), tones.rope);
    }
  }
  return lamps;
}
