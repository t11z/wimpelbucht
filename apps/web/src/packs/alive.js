/*
 * How the joints of a drawing move. A pack says which of them can do what, and how far. What that looks like is up to the
 * game, so whoever speaks, swings or hops does it in the same way everywhere.
 */
import * as THREE from 'three';
import { clamp, ease } from '../actors.js';

const NONE = [0, 0, 0];
const DEG = Math.PI / 180;
/** How far a window is covered in this mood, besides what is usual. */
const LIDS = { happy: 0.12, amazed: -0.2, caring: 0.1, thinking: 0.15 };
/** Seconds from one drop to the next. Whoever is moved lets them follow each other. */
const every = ({ mood }) => (mood === 'caring' ? 0.9 : 3.4);

/**
 * What each of them does right now: how much of its way and of its turn has been made, for all three axes at once or
 * one by one, and how large it is.
 */
const DOES = {
  speak: ({ open }) => ({ way: open, turn: open }),
  look: ({ gaze: [x, y] }) => ({ way: [x, y, 0], turn: [-y, x, 0] }),
  swing({ t, ring }) {
    const k = Math.exp(-2.2 * (t - ring)) * Math.sin((t - ring) * 15);
    return { way: k, turn: k };
  },
  work: ({ work }) => ({ way: work, turn: work }),
  raise: ({ up }) => ({ way: 1 - up, turn: 1 - up }),
  sway({ t }) {
    const k = [Math.sin(t * 2.3), Math.sin(t * 0.7), Math.sin(t * 2.3)];
    return { way: k, turn: k };
  },
  wag(now) {
    const k = (leap(now) ? 1 : now.t < now.talks ? 0.7 : 0.12) * Math.sin(now.t * 17);
    return { way: k, turn: k };
  },
  hop: (now) => ({ way: Math.sin(leap(now) * Math.PI), turn: leap(now) }),
  drip(now, { slide = NONE }) {
    const time = every(now);
    const k = (now.t % time) / time;
    const way = (4.6 * Math.max(0, (k - 0.55) * time) ** 2) / Math.hypot(...slide);
    return { way, turn: 0, size: way < 1 ? Math.min(1, k * 2.2) : 0 };
  },
  // Every joint has a time of its own, so two ears do not twitch at once.
  flick({ t }, _, n) {
    const k = Math.max(0, Math.sin(t * (0.83 - 0.06 * (n % 5)) + n * 2.1)) ** 40;
    return { way: k, turn: k };
  },
  step: ({ step }) => ({ way: step, turn: step }),
  // Wings are folded on whoever sits. In the air they beat all the way up, and only half of it down.
  flap({ t, air }) {
    const k = air * (0.66 + 0.34 * Math.sin(t * 31));
    return { way: k, turn: k };
  },
  // Something has just run through a ribbon. Both ends of it flutter for a moment. Lids rattle as long as they are shut.
  part({ t, parts, apart, ajar }) {
    const k = parts + 0.16 * Math.exp(-1.7 * (t - apart)) * Math.sin((t - apart) * 11) + ajar * (1 - parts);
    return { way: parts, turn: k };
  },
};
/** What each of them has to know, before anything has happened. */
export const CALM = {
  t: 0,
  talks: 0,
  mood: 'neutral',
  until: 0,
  open: 0,
  gaze: [0, 0],
  blink: 3,
  ring: -9,
  jump: -9,
  up: 1,
  high: true,
  work: 0,
  gape: 0,
  /** Whether a ribbon is torn or a lid open, since when, how far it has come, and how far a shut one stands open. */
  torn: false,
  apart: -99,
  parts: 0,
  ajar: 0,
  /** Until then it keeps its eyes shut. */
  dark: -9,
  /** The leg that is in front right now, from -1 to 1, and 0 for whoever stands. */
  step: 0,
  /** Whether it flies, and how far its wings are open. */
  flies: false,
  air: 0,
};
/** How far a mouth is open: all the time that somebody talks, and in some moods. */
export const opens = ({ t, talks, mood }) =>
  t < talks
    ? 0.19 + 0.8 * Math.abs(Math.sin(t * 7.3)) * (0.6 + 0.4 * Math.sin(t * 2.7))
    : ({ happy: 0.32, amazed: 0.8 }[mood] ?? 0);
/** How far somebody has got with a leap, 0 for whoever stands on the ground. */
const leap = ({ t, jump }) => (t - jump > 0 && t - jump < 0.9 ? (t - jump) / 0.9 : 0);
const on = (k, axis) => (typeof k === 'number' ? k : k[axis]);

/** Covers a round window from its top. share: how much of it. */
function drape({ mesh, r, rest }, share) {
  const at = mesh.geometry.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const y = r - (r - rest[i * 3 + 1]) * share;
    const half = Math.sqrt(Math.max(0, r ** 2 - y * y));
    const own = Math.sqrt(Math.max(1e-6, r ** 2 - rest[i * 3 + 1] ** 2));
    at.setXY(i, own < 0.01 ? 0 : (rest[i * 3] / own) * half, y);
  }
  at.needsUpdate = true;
}

/**
 * All joints of a drawing that do something. put() brings them to where they are right now, and now is what is going on, see
 * CALM. unit: how long a metre is in the frame that they hang in.
 */
export function movers(joints, moves, now, unit = 1) {
  const all = [...joints].flatMap(([id, joint], n) => {
    const own = moves.filter((move) => move.joint === id);
    // Eyes and drops cast no shadow on the face they belong to.
    if (own.some(({ does }) => does === 'look' || does === 'drip'))
      joint.group.traverse((o) => {
        o.castShadow = false;
      });
    return own.length ? [{ ...joint, n, size: joint.group.scale.clone(), moves: own }] : [];
  });
  const [way, turn, spin] = [new THREE.Vector3(), new THREE.Euler(), new THREE.Quaternion()];
  function put() {
    for (const { group: one, at, turn: rests, size, moves: own, n } of all) {
      way.set(0, 0, 0);
      turn.set(0, 0, 0);
      let k = 1;
      for (const move of own) {
        const { slide = NONE, turn: wide = NONE } = move;
        const { way: far, turn: round, size: grown = 1 } = DOES[move.does](now, move, n);
        way.x += slide[0] * unit * on(far, 0);
        way.y += slide[1] * unit * on(far, 1);
        way.z += slide[2] * unit * on(far, 2);
        turn.x += wide[0] * DEG * on(round, 0);
        turn.y += wide[1] * DEG * on(round, 1);
        turn.z += wide[2] * DEG * on(round, 2);
        k *= grown;
      }
      one.position.copy(way.applyQuaternion(rests)).add(at);
      one.quaternion.copy(rests).multiply(spin.setFromEuler(turn));
      one.visible = k > 0;
      one.scale.copy(size).multiplyScalar(k || 1);
    }
  }
  return { all, put };
}

/**
 * Somebody or something out of a drawing: what draw.js has made of it, and its moves. It is what the talks want of whoever
 * speaks: talk(), hush() and feel(). feel() makes them hop as well, if they can.
 */
export function alive({ group, joints, lids }, moves = []) {
  const now = { ...CALM };
  const { all, put } = movers(joints, moves, now);
  const way = new THREE.Vector3();
  for (const lid of lids) lid.share = lid.shut;
  const eyes = all.filter(({ moves: own }) => own.some(({ does }) => does === 'look'));
  /** How high up its eyes are, in its own frame. */
  let brow = null;
  /** Looks to somebody in the world: as far to the side as it can if they are nine metres beside it, and rather down than up. */
  function watch(at, dt) {
    if (!eyes.length || !at) return;
    group.updateWorldMatrix(true, true);
    const own = ({ x, y, z }) => group.worldToLocal(way.set(x, y, z));
    brow ??=
      eyes.reduce((sum, { group: one }) => sum + own(one.getWorldPosition(new THREE.Vector3())).y, 0) / eyes.length;
    const { x, y } = own(at);
    const goal = [clamp(x / 9, -1, 1), clamp((y - brow) * 0.25, -1, 0.4)];
    now.gaze = now.gaze.map((v, n) => v + (goal[n] - v) * ease(4, dt));
  }
  function blink(dt) {
    const { t } = now;
    if (t > now.blink + 0.3) now.blink = t + 2.4 + Math.random() * 3.5;
    const shuts = t < now.dark ? 1 : t > now.blink ? Math.sin(clamp((t - now.blink) / 0.3, 0, 1) * Math.PI) : 0;
    for (const lid of lids) {
      const rest = clamp(lid.shut + (LIDS[now.mood] ?? 0), 0, 1);
      const want = rest + (1 - rest) * shuts;
      lid.share += (want - lid.share) * ease(shuts ? 40 : 9, dt);
      if (Math.abs(lid.share - (lid.drawn ?? -1)) < 0.004) continue;
      drape(lid, lid.share);
      lid.drawn = lid.share;
    }
  }
  return {
    group,
    /** Brings all joints to where they are right now, after somebody else has turned one of them. */
    put,
    talk: (seconds) => (now.talks = now.t + seconds),
    hush: () => (now.talks = 0),
    feel(mood, seconds = 3) {
      Object.assign(now, { mood, until: now.t + seconds, jump: now.t });
    },
    chime: () => (now.ring = now.t),
    jump: () => (now.jump = now.t),
    /** Keeps the mouth open. k: how far, 1 is as far as while it speaks, and 0 shuts it again. */
    gape: (k) => (now.gape = k),
    /** Shuts its eyes for so many seconds. */
    doze: (seconds) => (now.dark = now.t + seconds),
    /** Something waits to be fetched, or it does no longer. */
    raise: (high) => (now.high = high),
    /** Somebody has run through it, or it is whole again. */
    tear(torn) {
      Object.assign(now, { torn }, torn && { apart: now.t });
    },
    /** Something knocks against it from the inside. k: how far it opens for a moment, 1 is all the way. */
    ajar: (k) => (now.ajar = k),
    /** Takes off, or sits down again. */
    fly: (high) => (now.flies = high),
    /** Somebody works with it. k: -1 to 1, from one end to the other. */
    work(k) {
      now.work = k;
      put();
    },
    /** How much of its windows is covered, from 0 to 1. */
    get shut() {
      return lids[0]?.share ?? 0;
    },
    /** look: whom it looks at, in the world. */
    move(dt, look = null) {
      now.t += dt;
      if (now.t > now.until) now.mood = 'neutral';
      now.open += (Math.max(opens(now), now.gape) - now.open) * ease(now.gape ? 7 : 16, dt);
      now.up += ((now.high ? 1 : 0) - now.up) * Math.min(1, dt * 6);
      now.parts += ((now.torn ? 1 : 0) - now.parts) * ease(now.torn ? 9 : 3, dt);
      now.air += ((now.flies ? 1 : 0) - now.air) * ease(now.flies ? 14 : 9, dt);
      watch(look, dt);
      blink(dt);
      put();
    },
  };
}
