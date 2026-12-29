/*
 * Who is where at a feast. In spring everybody goes round the maypole, in summer all stand along the water, in
 * autumn half of them have a kite, and in winter they stand around the tree. habits.js asks for it like for any
 * other habit, and stages.js moves what they hold.
 */
import * as rules from '@wimpelbucht/rules/play';
import { beachAt } from '../land.js';
import { FIRE } from './hearth.js';
import { content, store } from './store.js';

const TAU = Math.PI * 2;
const WEST = -Math.PI / 2;
const STAY = [1e9, 1e9];
/** Stands for the child wherever places are given away. */
export const CHILD = 'you';

/* ------------------------------------------------------------------ in spring: a ring */

/** How far it has turned, how fast it goes, and who goes in it. The last place is always left for the child. */
export const ring = { angle: 0.4, speed: 0, who: [] };
export const RING = 1.62;
const DANCERS = ['bolle', 'pixel', 'flora', 'bodo', 'funki', 'hugo', 'fluffi'];
/** A place in the ring, with the pole at one's right hand. */
export function inRing(who) {
  const n = who === CHILD ? ring.who.length : ring.who.indexOf(who);
  const a = ring.angle + (n / (ring.who.length + 1)) * TAU;
  return {
    a,
    x: FIRE.x + RING * Math.sin(a),
    z: FIRE.z + RING * Math.cos(a),
    face: Math.atan2(-Math.cos(a), Math.sin(a)),
    speed: ring.speed,
  };
}
const comes = (who) => rules.whereabouts(content, store.world, who)?.habit === rules.FEAST;

/* ------------------------------------------------------------------ in summer and autumn: along the water */

/** z, and how far from the water. */
const ROWS = {
  lanterns: {
    pixel: [-1.9, 0.95],
    fluffi: [-0.9, 0.95],
    [CHILD]: [0.1, 0.9],
    okto: [1.1, 0.95],
    mimi: [2.1, 0.95],
    hugo: [3.1, 0.95],
    // In the second row there is a gap, through which one gets to one's place in the first.
    bolle: [-2.5, 2.05],
    bodo: [-1.5, 2.1],
    flora: [-0.65, 2.05],
    theo: [0.85, 2.05],
    funki: [1.7, 2.1],
    gigi: [2.65, 2.15],
  },
  kites: {
    hugo: [-2.3, 1.25],
    pixel: [-1.15, 2.05],
    [CHILD]: [0, 1.25],
    funki: [1.15, 2.05],
    bodo: [2.3, 1.25],
    bolle: [3.45, 2.05],
    okto: [-0.75, 3.1],
    fluffi: [0.75, 3.1],
    mimi: [1.8, 3.2],
    flora: [2.9, 3.2],
    theo: [4, 3.2],
    gigi: [4.6, 1.3],
  },
};
/** Whoever has a kite. */
export const FLIERS = ['hugo', 'pixel', CHILD, 'funki', 'bodo', 'bolle'];
export const inRow = (feast, who) => {
  const [z, off] = ROWS[feast][who];
  return { ...beachAt({ z }, off), face: WEST };
};

/* ------------------------------------------------------------------ around something */

/** The direction from the fireplace, and how far away. */
const WATCHERS = { gigi: [1.2, 2.95], theo: [1.8, 2.8], mimi: [2.45, 2.8], okto: [3.45, 2.9] };
const AROUND = {
  fluffi: [-0.28, 2.15],
  pixel: [0.12, 2.15],
  flora: [0.53, 2.2],
  theo: [1.46, 2.2],
  bodo: [1.88, 2.2],
  bolle: [2.3, 2.2],
  funki: [2.74, 2.2],
  hugo: [3.17, 2.15],
  mimi: [3.6, 2.15],
  gigi: [2.52, 3.05],
  okto: [4.05, 2.1],
  [CHILD]: [-0.95, 1.98],
};
const round = ([a, r]) => ({
  x: FIRE.x + r * Math.sin(a),
  z: FIRE.z + r * Math.cos(a),
  face: Math.atan2(-Math.sin(a), -Math.cos(a)),
});
export const beside = (who) => round(AROUND[who]);

const PLANS = {
  blossom(who) {
    ring.who = DANCERS.filter(comes);
    if (ring.who.includes(who)) return { ...inRing(who), orbit: () => inRing(who) };
    return WATCHERS[who] && { ...round(WATCHERS[who]), act: 'cheer' };
  },
  lanterns: (who) => ROWS.lanterns[who] && { ...inRow('lanterns', who), act: 'marvel' },
  kites: (who) => ROWS.kites[who] && { ...inRow('kites', who), act: 'gaze' },
  stars: (who) => AROUND[who] && { ...beside(who), act: 'gaze' },
};
/** Where somebody spends the evening of the feast, as folk.js wants it. Whoever has no place of their own finds one behind the others. */
export function atFeast(who) {
  const now = rules.feastOn(content, store.world);
  const place = (now && PLANS[now.about.id]?.(who)) || { ...round([2.1 + (who.length % 5) * 0.3, 3.5]), act: 'cheer' };
  return { places: [{ stay: STAY, ...place }] };
}
