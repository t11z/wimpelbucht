/*
 * Where on the tree somebody turns up who lives in the wild, and where all their portraits hang: between the knotholes, all
 * the way up the stairs, as they do in the houses of large families. What stands there is drawn in wild.mjs.
 */
import { barkAt, NET } from '@wimpelbucht/packs/ground';
import { PORTRAIT } from '@wimpelbucht/packs/haunts';
import { onBark } from './holes.mjs';
import { near } from './shapes.mjs';

const RAD = Math.PI / 180;
/** So far to the right along the bark, and so far away from it, does somebody sit on a twig. "up" is above its foot. */
export const SEAT = [0.34, 0.18, 0.66];
/** So high above the feet of whoever looks at them. */
const HIGH = { twigs: 1.14, bark: 0.98, portrait: 1.3 };
/** So far away from the bark one stands for it. */
const FAR = { twigs: 1.75, bark: 1.15, portrait: 1 };
/** Around the trunk, in degrees, with a landing in front of all but the first, which one gets to from the bell. */
const TWIGS = [-40, 125, 205];
const BARK = [85, 165];
/**
 * From the bottom of the stairs to the top, some a little higher than the others. Nobody hangs beside a hole that wants to eat
 * them.
 */
const PORTRAITS = [
  ['caterpillar', -17.4],
  // Right below it a root grows out of the trunk.
  ['treefrog', 0.4, 0.28],
  ['greattit', 9.6],
  ['robin', 26.6],
  ['blackbird', 35.4],
  ['cuckoo', 52.2],
  ['woodpecker', 60.8],
  ['nuthatch', 77.4],
  ['woodpigeon', 94.6],
  ['yellowhammer', 114.6],
  // Somebody sings on the twig in front of it.
  ['stickinsect', 135.4, 0.36],
  ['dormouse', 155],
  ['owl', 175],
  // There is no room between the snail and the twigs: a bough of the crown grows out of the trunk there.
  ['oriole', 215.4],
];

/** Something on the bark, so high above whoever stands so far in front of it. That is worked out more than once, because the ground there is what decides. */
function above(trunk, high, turn, up, far, right = 0) {
  let y = 5;
  let there = null;
  let stand = null;
  for (let n = 0; n < 6; n += 1) {
    there = onBark(trunk, turn, y);
    const [a, [x, , z]] = [there.turn * RAD, there.at];
    stand = [
      near(x + Math.sin(a) * far + Math.cos(a) * right, 2),
      near(z + Math.cos(a) * far - Math.sin(a) * right, 2),
    ];
    y = near(high(stand) + up);
  }
  return { ...onBark(trunk, turn, y), stand };
}
/** All places as the island wants them. high: how high one stands at a place. */
export const haunts = (trunk, high, more) => ({
  twigs: TWIGS.map((turn) => above(trunk, high, turn, HIGH.twigs, FAR.twigs, SEAT[0])),
  bark: BARK.map((turn) => above(trunk, high, turn, HIGH.bark, FAR.bark)),
  ...more,
});

/** What of the bark is behind a portrait: its frame, the string and the nail count as well. */
const [SIDE, FOOT, TOP] = [PORTRAIT[0] / 2 + 0.05, -PORTRAIT[1] / 2 - 0.05, PORTRAIT[1] / 2 + 0.18];
const steps = (from, to, by) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, n) => from + n * by);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Points on the bark as the game draws it, up to 0.8 m around one of them. */
function barkAround(trunk, [x, y, z]) {
  const [wide, tall] = [360 / NET.around, (trunk.high - NET.low) / NET.rows];
  const corner = (i, j) => {
    const up = NET.low + tall * j;
    const far = barkAt(trunk, i * wide, up);
    return [Math.sin(i * wide * RAD) * far, up, Math.cos(i * wide * RAD) * far];
  };
  const [i, j] = [Math.floor(Math.atan2(x, z) / RAD / wide), Math.floor((y - NET.low) / tall)];
  const parts = steps(0, 1, 0.125);
  const out = [];
  for (const n of steps(i - 4, i + 4, 1))
    for (const m of steps(j - 3, j + 3, 1)) {
      const [a, b, c, e] = [corner(n, m), corner(n + 1, m), corner(n, m + 1), corner(n + 1, m + 1)];
      for (const s of parts)
        for (const t of parts) {
          const [p, u, v] = s + t <= 1 ? [a, b, c] : [e, c, b];
          const [k, l] = s + t <= 1 ? [s, t] : [1 - s, 1 - t];
          out.push([0, 1, 2].map((w) => p[w] + (u[w] - p[w]) * k + (v[w] - p[w]) * l));
        }
    }
  return out;
}
/** A sheet lies as flat on the bark as it can, and nothing of the bark comes through it. */
function flat(trunk, { at, turn }) {
  const bark = barkAround(trunk, at).map((one) => one.map((v, n) => v - at[n]));
  let best = null;
  for (const faces of steps(turn - 12, turn + 12, 1))
    for (const lean of steps(-6, 24, 1)) {
      const [s, c] = [Math.sin(faces * RAD), Math.cos(faces * RAD)];
      const [up, back] = [Math.cos(lean * RAD), Math.sin(lean * RAD)];
      const [right, high, out] = [
        [c, 0, -s],
        [-back * s, up, -back * c],
        [s * up, back, c * up],
      ];
      const behind = bark
        .filter((one) => Math.abs(dot(one, right)) <= SIDE && dot(one, high) >= FOOT && dot(one, high) <= TOP)
        .map((one) => dot(one, out));
      const most = Math.max(...behind);
      const gap = behind.reduce((sum, one) => sum + most - one, 0) / behind.length;
      if (!best || gap < best.gap) best = { gap, faces, lean, at: at.map((v, n) => near(v + out[n] * (most + 0.006))) };
    }
  return { at: best.at, turn: near(best.faces, 1), lean: best.lean };
}
export const portraits = (trunk, high) =>
  Object.fromEntries(
    PORTRAITS.map(([id, turn, more = 0]) => [
      id,
      flat(trunk, above(trunk, high, turn, HIGH.portrait + more, FAR.portrait)),
    ]),
  );
