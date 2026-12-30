/*
 * Who is where at a feast. In spring everybody goes round the maypole, in summer all stand along the water, in
 * autumn half of them have a kite, and in winter they stand around the tree. habits.js asks for it like for any
 * other habit, and stages.js moves what they hold. Every child of the household has a place of its own, and it is the
 * same one on every page.
 */
import * as rules from '@wimpelbucht/rules/play';
import { ease } from '../actors.js';
import { beachAt } from '../land.js';
import { FIRE } from './hearth.js';
import { content, ME, store } from './store.js';

const TAU = Math.PI * 2;
const WEST = -Math.PI / 2;
const STAY = [1e9, 1e9];
/** Stands for the own child wherever places are given away. The others go by their ids. */
export const CHILD = 'you';
/**
 * The children of the household one after the other, as they have moved in. Whoever is away leaves no gap, but whoever
 * has celebrated already still counts.
 */
export function children() {
  const { players } = store.world;
  const joined = rules.feastNow(content, store.world)?.feast.joined ?? [];
  const ids = Object.keys(players)
    .filter((id) => id === ME || players[id].present || joined.includes(id))
    .sort((a, b) => players[a].lot - players[b].lot);
  return ids.length ? ids.map((id) => (id === ME ? CHILD : id)) : [CHILD];
}
/** The how manyth of them somebody is. */
const turnOf = (who) => Math.max(0, children().indexOf(who));
/** Which of the tables for one, two, three or four children counts. */
const many = () => Math.min(children().length, 4) - 1;

/* ------------------------------------------------------------------ in spring: a ring */

const RING = 1.62;
/** So many fit into it with their arms stretched out. With more of them it gets a little wider, and they move closer together: behind them is the sea. */
const FIT = 8;
/**
 * How far it has turned, how fast it goes, how wide it is, and who goes in it one after the other. at: how far everybody
 * is behind the first one. There is always a place left for the own child.
 */
export const ring = { angle: 0.4, speed: 0, wide: RING, order: [CHILD], at: new Map() };
const DANCERS = ['bolle', 'pixel', 'flora', 'bodo', 'funki', 'hugo', 'fluffi'];
const comes = (who) => rules.whereabouts(content, store.world, who)?.habit === rules.FEAST;
const share = (n) => (n / ring.order.length) * TAU;
const behind = (who) => ring.at.get(who) ?? share(ring.order.indexOf(who));
/** Whoever lives here and dances has a place. */
function gather() {
  const dancers = DANCERS.filter(comes);
  ring.order = ring.order.filter((who) => !DANCERS.includes(who) || dancers.includes(who));
  dancers.forEach((who, n) => {
    if (!ring.order.includes(who)) ring.order.splice(n ? ring.order.indexOf(dancers[n - 1]) + 1 : 0, 0, who);
  });
}
/** Another child comes in, just where it stands. */
export function comeIn(who, { x, z }) {
  const a = (((Math.atan2(x - FIRE.x, z - FIRE.z) - ring.angle) % TAU) + TAU) % TAU;
  const n = ring.order.findLastIndex((one) => behind(one) <= a);
  for (const one of ring.order) ring.at.set(one, behind(one));
  ring.order.splice(n + 1, 0, who);
  ring.at.set(who, a);
}
export function goOut(who) {
  for (const one of ring.order) ring.at.set(one, behind(one));
  ring.order = ring.order.filter((one) => one !== who);
  ring.at.delete(who);
}
/** Everybody moves up until all are equally far from each other. */
export function moveUp(dt) {
  const { order, at } = ring;
  const k = ease(1.6, dt);
  for (const who of at.keys()) if (!order.includes(who)) at.delete(who);
  order.forEach((who, n) => {
    const now = behind(who);
    at.set(who, now + (share(n) - now) * k);
  });
  ring.wide += (RING * Math.max(1, 0.5 + (0.5 * order.length) / (FIT + 1)) - ring.wide) * k;
}
/** A place in the ring, with the pole at one's right hand. */
export function inRing(who) {
  const a = ring.angle + behind(who);
  return {
    a,
    x: FIRE.x + ring.wide * Math.sin(a),
    z: FIRE.z + ring.wide * Math.cos(a),
    face: Math.atan2(-Math.cos(a), Math.sin(a)),
    speed: ring.speed,
  };
}

/* ------------------------------------------------------------------ in summer and autumn: along the water */

/** z, and how far from the water. */
const ROWS = {
  // Here one looks into their faces.
  lanterns: {
    pixel: [-1.9, 0.95],
    fluffi: [-0.9, 0.95],
    // Here are the children.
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
  // One looks over the shoulders of the children, and all the others stand in the gaps between them.
  kites: {
    hugo: [-2.1, 1.25],
    pixel: [-1, 2.05],
    funki: [0.05, 1.6],
    bodo: [0.9, 1.3],
    bolle: [2.4, 1.9],
    okto: [-3.7, 0.6],
    fluffi: [-1.9, 2.7],
    flora: [-3, 2.7],
    mimi: [2.9, 1.1],
    theo: [3.9, 2.4],
    gigi: [4.6, 1.3],
  },
};
/** Where the children stand if there are one, two, three or four of them. */
const BESIDE = {
  lanterns: [
    [[0.1, 0.9]],
    [
      [0.1, 0.9],
      [1.1, 0.9],
    ],
    [
      [0.1, 0.9],
      [1.1, 0.9],
      [-0.9, 0.9],
    ],
    [
      [0.1, 0.9],
      [1.1, 0.9],
      [-0.9, 0.9],
      [2.1, 0.9],
    ],
  ],
  kites: Array.from({ length: 4 }, () => [
    [0.2, 2.9],
    [1.3, 2.9],
    [2.4, 2.9],
    [3.5, 2.9],
  ]),
};
/** Those in the front row make room for the children along the water. */
const ASIDE = {
  pixel: [0, 0, -1, -1],
  fluffi: [0, 0, -1, -1],
  okto: [0, 1, 1, 2],
  mimi: [0, 1, 1, 2],
  hugo: [0, 1, 1, 2],
};
/** Whoever lives here and has a kite. Every child has one as well. */
export const FLIERS = ['hugo', 'pixel', 'funki', 'bodo', 'bolle'];
export const inRow = (feast, who) => {
  const [z, off] = ROWS[feast][who] ?? BESIDE[feast][many()][turnOf(who) % 4];
  const aside = feast === 'lanterns' ? (ASIDE[who]?.[many()] ?? 0) : 0;
  return { ...beachAt({ z: z + aside }, off), face: WEST };
};

/* ------------------------------------------------------------------ around something */

/** The direction from the fireplace, and how far away. */
const WATCHERS = { gigi: [1.2, 2.95], theo: [1.8, 2.8], mimi: [2.45, 2.8], okto: [3.45, 2.9] };
const AROUND = {
  theo: [1.46, 2.2],
  bodo: [1.88, 2.2],
  bolle: [2.3, 2.2],
  funki: [2.74, 2.2],
  hugo: [3.17, 2.15],
  mimi: [3.6, 2.15],
  gigi: [2.52, 3.05],
  okto: [4.05, 2.1],
};
/** The side towards the sea is for the children, as far as there is sand. */
const BEFORE = [-0.92, -0.48, -0.04, 0.4];
/** Whoever stands beside them if there are one, two, three or four of them. For the last ones there is room behind the bench. */
const NEXT = [
  { fluffi: [-0.28, 2.15], pixel: [0.12, 2.15], flora: [0.53, 2.2] },
  { fluffi: [-0.04, 2.15], pixel: [0.4, 2.15], flora: [1.27, 3.15] },
  { fluffi: [0.4, 2.15], pixel: [1.27, 3.15], flora: [1.62, 3.15] },
  { fluffi: [0.93, 3.2], pixel: [1.27, 3.15], flora: [1.62, 3.15] },
];
const round = ([a, r]) => ({
  x: FIRE.x + r * Math.sin(a),
  z: FIRE.z + r * Math.cos(a),
  face: Math.atan2(-Math.sin(a), -Math.cos(a)),
});
export const beside = (who) => round(AROUND[who] ?? NEXT[many()][who] ?? [BEFORE[turnOf(who) % 4], 1.98]);

const PLANS = {
  blossom(who) {
    gather();
    if (ring.order.includes(who)) return { ...inRing(who), orbit: () => inRing(who) };
    return WATCHERS[who] && { ...round(WATCHERS[who]), act: 'cheer' };
  },
  lanterns: (who) => ROWS.lanterns[who] && { ...inRow('lanterns', who), act: 'marvel' },
  kites: (who) => ROWS.kites[who] && { ...inRow('kites', who), act: 'gaze' },
  stars: (who) => (AROUND[who] ?? NEXT[0][who]) && { ...beside(who), act: 'gaze' },
};
/** Whoever is here for a visit stands behind the others, or a little further along the water. */
const VISITORS = {
  blossom: [
    [2.12, 3.4],
    [1.5, 3.4],
    [0.93, 3.5],
    [2.75, 3.1],
  ].map((at) => () => round(at)),
  // Those in front move up for the children, so nobody else has a place there.
  lanterns: [
    [3.6, 2.2],
    [4.5, 2.2],
    [3.1, 3.3],
    [4.1, 3.3],
  ].map(([z, off]) => () => ({ ...beachAt({ z }, off), face: WEST })),
  kites: [
    [-5.9, 1.3],
    [5.4, 1.2],
    [-6.3, 2.4],
    [5.2, 2.4],
  ].map(([z, off]) => () => ({ ...beachAt({ z }, off), face: WEST })),
  stars: [
    [2.09, 3.1],
    [2.95, 2.9],
    [1.75, 3.9],
    [2.3, 3.9],
  ].map((at) => () => round(at)),
};
function visitor(who, feast) {
  const n = rules.visitorsOf(content, store.world).indexOf(who);
  const make = VISITORS[feast]?.[n % 4];
  return make && { ...make(), act: 'cheer' };
}
/** Where somebody spends the evening of the feast, as folk.js wants it. Whoever has no place of their own finds one behind the others. */
export function atFeast(who) {
  const feast = rules.feastOn(content, store.world)?.about.id;
  const place = PLANS[feast]?.(who) ||
    visitor(who, feast) || { ...round([2.1 + (who.length % 5) * 0.3, 3.5]), act: 'cheer' };
  return { places: [{ stay: STAY, ...place }] };
}
