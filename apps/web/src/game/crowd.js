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
/** The children of the household one after the other, as they have moved in. */
export function children() {
  const { players } = store.world;
  const ids = Object.keys(players).sort((a, b) => players[a].lot - players[b].lot);
  return ids.length ? ids.map((id) => (id === ME ? CHILD : id)) : [CHILD];
}
/** The how manyth of them somebody is. */
const turnOf = (who) => Math.max(0, children().indexOf(who));

/* ------------------------------------------------------------------ in spring: a ring */

const RING = 1.62;
/** So many fit into it with their arms stretched out. With more of them it gets wider. */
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
  ring.wide += (RING * Math.max(1, order.length / (FIT + 1)) - ring.wide) * k;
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
  kites: {
    hugo: [-2.3, 1.25],
    pixel: [-1.15, 2.05],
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
    [0, 1.25],
    [1.15, 0.95],
    [-1.15, 0.95],
    [3.45, 0.95],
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
  const many = Math.min(children().length, 4) - 1;
  const [z, off] = ROWS[feast][who] ?? BESIDE[feast][many][turnOf(who) % 4];
  const aside = feast === 'lanterns' ? (ASIDE[who]?.[many] ?? 0) : 0;
  return { ...beachAt({ z: z + aside }, off), face: WEST };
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
};
/** The side towards the sea is for the children. */
const BEFORE = [[-0.95], [-0.95, -1.38], [-0.95, -1.38, -1.81], [-1.07, -1.44, -1.81, -0.7]];
const round = ([a, r]) => ({
  x: FIRE.x + r * Math.sin(a),
  z: FIRE.z + r * Math.cos(a),
  face: Math.atan2(-Math.sin(a), -Math.cos(a)),
});
export const beside = (who) =>
  round(AROUND[who] ?? [BEFORE[Math.min(children().length, 4) - 1][turnOf(who) % 4], 1.98]);

const PLANS = {
  blossom(who) {
    gather();
    if (ring.order.includes(who)) return { ...inRing(who), orbit: () => inRing(who) };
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
