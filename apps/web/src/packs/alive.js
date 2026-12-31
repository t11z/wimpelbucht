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
/** Seconds from one breath to the next: in, out, and a rest after that. */
const [BREATH, IN, OUT] = [6.4, 0.34, 0.86];
/** So many seconds it takes until whoever leaves has become air. */
export const LEAVES = 8;
/** Whoever has got so far with leaving shuts their eyes. What turns to air looks at nobody. */
const DREAMS = 0.08;
/** Whoever only wants to see what is going on does not open an eye any farther than this. */
const HEAVY = 0.34;
/** So many seconds somebody large draws breath for a sneeze. */
export const ITCHES = 2.1;
const glide = (k) => k * k * (3 - 2 * k);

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
  breathe({ t, joy }) {
    const k = (t % BREATH) / BREATH;
    const air = k < IN ? glide(k / IN) : k < OUT ? 1 - glide((k - IN) / (OUT - IN)) : 0;
    // Whoever is stroked breathes more deeply.
    return { way: air * (1 + 0.7 * joy), turn: air };
  },
  sneeze({ t, itches }) {
    const k = (t - itches) / ITCHES;
    if (k < 0 || k > 2.4) return { way: 0, turn: 0 };
    // Three times it nearly comes, and then it does.
    const v = k < 1 ? k * (0.8 + 0.2 * Math.cos(k * 19)) : -1.15 * Math.exp(-3.4 * (k - 1)) * Math.cos((k - 1) * 8.5);
    return { way: v, turn: v };
  },
  // Slowly at first, like everybody who has just got up.
  leave: ({ gone }) => ({ way: gone ** 2.4, turn: glide(gone) }),
  rise: ({ risen }) => ({ way: risen, turn: risen }),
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
  /** Until then it keeps its eyes shut, and until then only one of them. */
  dark: -9,
  peeks: -9,
  /** The leg that is in front right now, from -1 to 1, and 0 for whoever stands. */
  step: 0,
  /** Whether it flies, and how far its wings are open. */
  flies: false,
  air: 0,
  /** When it leaves, and how much of that has been done. */
  leaves: Number.POSITIVE_INFINITY,
  gone: 0,
  /** All its lids are down, and behind them there is nothing to be seen. */
  blind: false,
  /** How far somebody has pulled it up. */
  risen: 0,
  /** Since when it has had to sneeze. */
  itches: -99,
  /** It is being stroked until then, and how much one sees of that. */
  stroked: -9,
  joy: 0,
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
    const looks = own.some(({ does }) => does === 'look');
    return own.length ? [{ ...joint, n, looks, size: joint.group.scale.clone(), moves: own }] : [];
  });
  const [way, turn, spin, grows] = [
    new THREE.Vector3(),
    new THREE.Euler(),
    new THREE.Quaternion(),
    new THREE.Vector3(),
  ];
  function put() {
    for (const { group: one, at, turn: rests, size, moves: own, looks, n } of all) {
      way.set(0, 0, 0);
      turn.set(0, 0, 0);
      grows.set(1, 1, 1);
      let k = 1;
      for (const move of own) {
        const { slide = NONE, turn: wide = NONE, swell = NONE } = move;
        const { way: far, turn: round, size: grown = 1 } = DOES[move.does](now, move, n);
        way.x += slide[0] * unit * on(far, 0);
        way.y += slide[1] * unit * on(far, 1);
        way.z += slide[2] * unit * on(far, 2);
        turn.x += wide[0] * DEG * on(round, 0);
        turn.y += wide[1] * DEG * on(round, 1);
        turn.z += wide[2] * DEG * on(round, 2);
        grows.x *= 1 + swell[0] * on(far, 0);
        grows.y *= 1 + swell[1] * on(far, 1);
        grows.z *= 1 + swell[2] * on(far, 2);
        k *= grown;
      }
      one.position.copy(way.applyQuaternion(rests)).add(at);
      one.quaternion.copy(rests).multiply(spin.setFromEuler(turn));
      one.visible = k > 0 && !(looks && now.blind);
      one.scale
        .copy(size)
        .multiply(grows)
        .multiplyScalar(k || 1);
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
  const eyes = all.filter(({ looks }) => looks);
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
    const shuts =
      t < now.dark || now.gone > DREAMS
        ? 1
        : t > now.blink
          ? Math.sin(clamp((t - now.blink) / 0.3, 0, 1) * Math.PI)
          : 0;
    for (const [n, lid] of lids.entries()) {
      const peeks = !n && t < now.peeks;
      const rest = clamp(lid.shut + (LIDS[now.mood] ?? 0), 0, 1);
      const want = peeks ? Math.max(rest, HEAVY) : rest + (1 - rest) * shuts;
      lid.share += (want - lid.share) * ease(peeks ? 2.2 : shuts ? 40 : 9, dt);
      if (Math.abs(lid.share - (lid.drawn ?? -1)) < 0.004) continue;
      drape(lid, lid.share);
      lid.drawn = lid.share;
    }
    now.blind = lids.length > 0 && lids.every(({ share }) => share > 0.985);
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
    /** Opens one eye for so many seconds, while the others go on sleeping. */
    peek: (seconds) => (now.peeks = now.t + seconds),
    /** Whether it has a way of its own to leave, how far it has got with that, and when it begins: so many seconds from now. */
    leaves: moves.some(({ does }) => does === 'leave'),
    leave: (after = 0) => (now.leaves = now.t + after),
    get gone() {
      return now.gone;
    },
    /** Hangs on a rope, and somebody has pulled it up as far as this: 1 is all the way. */
    rises: moves.some(({ does }) => does === 'rise'),
    rise: (k) => (now.risen = k),
    /** Has to sneeze: ITCHES seconds later it bursts out. */
    sneeze: () => (now.itches = now.t),
    /** Somebody strokes it for so many seconds. joy: how much one sees of that. */
    stroke: (seconds) => (now.stroked = now.t + seconds),
    get joy() {
      return now.joy;
    },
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
      now.joy += ((now.t < now.stroked ? 1 : 0) - now.joy) * ease(1.6, dt);
      now.gone = clamp((now.t - now.leaves) / LEAVES, 0, 1);
      watch(look, dt);
      blink(dt);
      put();
    },
  };
}
