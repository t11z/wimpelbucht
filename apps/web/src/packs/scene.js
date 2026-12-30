/*
 * A scene out of a pack, as one sees it through a hole: a box with something in it, whoever has a part, and what they do by
 * the second. It stands far away from everything else, and there is only one of them at a time. Its hole has the radius 1.
 * Whoever looks in stands before it in +z, and what they have looked at from outside is around the picture here as well.
 */
import { dayOf, GONE, HIDDEN, longOf, poseAt, REST } from '@wimpelbucht/packs/scene';
import * as THREE from 'three';
import { Actor, clamp, ease } from '../actors.js';
import { grid, ink, Kit, quality, SHARED } from '../kit.js';
import { alive } from './alive.js';
import { art } from './art.js';
import { body } from './draw.js';
import { lettersOf } from './peep.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** So far away from an island nobody sees it, and so high above the water the picture stays dry. */
const [AWAY, HIGH] = [1200, 6];
/** The wood is so thick, and so much of it lies in front of the hole. */
const [THICK, FRONT] = [0.34, 0.06];
/** The bark reaches so far to every side, and so many strokes are drawn on it. */
const [BARK, STROKES] = [7, 34];
/** What it is like in the light of a lantern, and as long as there is none: in the light, in the shade, behind everything. */
const LANTERN = { lit: '#FFEBCB', dark: '#A98CA6' };
const NIGHT = { lit: ink('#15152A'), dark: ink('#0C0B1C') };
/** Whatever is wood on its cut side, and the hole as long as it is dark. */
const [INNER, OUTER] = [
  ['#8A5B3C', '#5B3A33'],
  ['#4A3030', '#33222B'],
];
/** From where the light falls in: past the ear of whoever looks. So far around it there are shadows. */
const [FROM, REACH] = [[5, 10, 17], 6];
/** A flame is never quite still. */
const flicker = (t) => 1 + 0.022 * Math.sin(t * 9.1) + 0.016 * Math.sin(t * 23.7 + 1);

const spin = new THREE.Quaternion();
const bent = new THREE.Euler();
const [one, other, third] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const turnOf = (turn = 0) => {
  const [x, y, z] = Array.isArray(turn) ? turn : [0, turn, 0];
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(x * DEG, y * DEG, z * DEG));
};

/** What one sees of a thing from so close has to be rounder than what one sees of it while walking past, above all a rim. */
const RIMS = ['turned', 'ring'];
const finer = (parts) =>
  parts.map((part) => ({
    ...part,
    ...(part.fine > 4 ? { fine: part.fine * (RIMS.includes(part.shape) ? 4 : 2) } : {}),
    ...(part.parts ? { parts: finer(part.parts) } : {}),
  }));

/** It fills the whole picture and there is little of it, so it is drawn as well on a phone as anywhere else. */
function sharp(make) {
  const { detail } = quality;
  quality.detail = 1;
  const made = make();
  quality.detail = detail;
  return made;
}

/** The joints among these parts in which everything shines by itself. Light throws no shadow. */
const glowing = (parts, tones) => {
  const all = (inside) => inside.every(({ parts: more, tone }) => (more ? all(more) : tones[tone]?.glow === 1));
  return parts.flatMap(({ shape, id, parts: inside }) =>
    inside ? [...(shape === 'joint' && all(inside) ? [id] : []), ...glowing(inside, tones)] : [],
  );
};

/** Somebody or something that goes somewhere in the course of a beat. set(pose) brings it there. */
class Goer {
  keys = [];
  every = 0;
  constructor(set, pose = REST) {
    Object.assign(this, { set, pose, from: pose });
  }
  begin({ keys = [], every = 0 } = {}) {
    Object.assign(this, { keys, every, from: this.pose });
  }
  move(t) {
    this.pose = poseAt(this.from, this.keys, this.every ? t % this.every : t);
    this.set(this.pose);
  }
}
/** Puts a group where a pose says, counted from its own place. */
const placer = (group, { at, turn, size }) => {
  const rest = turnOf(turn);
  return (pose) => {
    group.position.set(at[0] + pose.at[0], at[1] + pose.at[1], at[2] + pose.at[2]);
    group.quaternion.copy(rest).multiply(spin.setFromEuler(bent.set(...pose.turn.map((v) => v * DEG))));
    group.scale.setScalar(size * pose.size);
  };
};
/** The same for a joint. What it does by itself goes on meanwhile, so it gets a handle that is moved instead of it. */
function handled({ group, at, turn }) {
  const handle = new THREE.Group();
  handle.matrixAutoUpdate = false;
  group.parent.add(handle);
  handle.add(group);
  const back = turn.clone().invert();
  return (pose) => {
    one.makeTranslation(at.x + pose.at[0], at.y + pose.at[1], at.z + pose.at[2]);
    other.makeRotationFromQuaternion(spin.setFromEuler(bent.set(...pose.turn.map((v) => v * DEG))).premultiply(turn));
    third.makeRotationFromQuaternion(back);
    handle.matrix.copy(one).multiply(other);
    handle.matrix.multiply(one.makeScale(pose.size, pose.size, pose.size)).multiply(third);
    handle.matrix.multiply(one.makeTranslation(-at.x, -at.y, -at.z));
    handle.matrixWorldNeedsUpdate = true;
  };
}

/** A drawing that is as large as this from end to end, whatever it is, and stands with the middle of its foot on its place. */
function fitted(made, size) {
  const { min, max } = new THREE.Box3().setFromObject(made.group);
  const k = size / Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
  made.group.scale.setScalar(k);
  made.group.position.set((-k * (min.x + max.x)) / 2, -k * min.y, (-k * (min.z + max.z)) / 2);
  const holder = new THREE.Group();
  holder.add(made.group);
  return { ...made, group: holder };
}

/** The wood around the hole: the bark one looks at from outside, and how thick it is. tones: { bark, groove }. */
function wall({ bark, groove }) {
  const kit = new Kit();
  const round = (r, z) => (u) => V(Math.cos(u * TAU) * r, Math.sin(u * TAU) * r, z);
  kit.add(
    grid(
      (u, v) => {
        const r = 1 + (BARK - 1) * v ** 1.6;
        const p = round(r, FRONT)(1 - u);
        // Folds from the top to the bottom, as on the trunk, and flat around the hole.
        const k = clamp((r - 1.15) / 1.4, 0, 1);
        p.z +=
          k * (0.09 * Math.sin(p.x * 2.1 + 0.4 * Math.sin(p.y * 0.7)) + 0.05 * Math.sin(p.x * 4.3 + 1 + p.y * 0.3));
        return p;
      },
      72,
      10,
    ),
    bark,
  );
  const inner = [
    [1, FRONT],
    [1.01, -0.05],
    [1.05, -THICK],
  ];
  kit.add(
    grid(
      (u, v) => {
        const at = v * (inner.length - 1);
        const n = Math.min(inner.length - 2, Math.floor(at));
        const [a, b] = [inner[n], inner[n + 1]];
        return round(a[0] + (b[0] - a[0]) * (at - n), a[1] + (b[1] - a[1]) * (at - n))(1 - u);
      },
      48,
      4,
    ),
    INNER,
  );
  // Behind it the wood goes on to the sides, so that nobody sees through between it and the box.
  kit.add(
    grid((u, v) => round(1.05 + 3 * v, -THICK - 0.6 * v)(1 - u), 40, 1),
    OUTER,
  );
  let seed = 7;
  const dice = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let n = 0; n < STROKES; n += 1) {
    const [x, y, high, wide] = [(dice() - 0.5) * 9, (dice() - 0.5) * 6.4, 0.5 + 0.9 * dice(), 0.05 + 0.05 * dice()];
    if (Math.hypot(Math.max(0, Math.abs(x) - 0.1), Math.max(0, Math.abs(y) - high)) < 1.7) continue;
    const z =
      FRONT + 0.012 + 0.09 * Math.sin(x * 2.1 + 0.4 * Math.sin(y * 0.7)) + 0.05 * Math.sin(x * 4.3 + 1 + y * 0.3);
    kit.add(
      grid(
        (u, v) => {
          const up = v * 2 - 1;
          return V(x + (u * 2 - 1) * wide * (1 - up * up) + 0.06 * Math.sin(up * 2 + n), y + up * high, z + 0.02);
        },
        2,
        8,
      ),
      groove,
    );
  }
  const mesh = kit.mesh([0, 0, 0], SHARED);
  // The light comes in through the hole, so the wood in front of it throws no shadow.
  mesh.castShadow = false;
  return mesh;
}

/**
 * id: which scene. from: where the island lies in the world. frame: the thing with the hole that one has looked into, as a
 * drawing. name: what is written on its sheet, and so many degrees that hangs crooked. bark: the tones of whatever is around
 * it. day: of the game. you(): makes a figure of whoever looks in. sounds(name): somebody can be heard. asked: somebody asks
 * after what has gone, and that is a play of its own. { has }: what it looks like, if they have it in there, or null.
 */
export async function sceneOf(
  scene,
  id,
  { from, frame, name: sheet = null, tips = 0, bark, day, you, sounds, asked = null },
) {
  const drawn = art.scenes[id];
  const plays = asked ? drawn.asked[asked.has ? 'yes' : 'no'] : drawn.beats;
  const group = new THREE.Group();
  group.position.set(from.x + AWAY, HIGH, from.z);

  const front = sharp(() => wall(bark));
  group.add(front);
  const { at: hole, r } = frame.hole;
  const outside = sharp(() => body({ ...frame, parts: finer(frame.parts) }, { material: SHARED }));
  if (sheet && frame.hole.name) outside.group.add(lettersOf(frame, frame.hole, sheet, { tips, material: SHARED }));
  outside.group.scale.setScalar(1 / r);
  outside.group.position.set(-hole[0] / r, -hole[1] / r, -hole[2] / r + FRONT);
  outside.group.traverse((o) => {
    o.castShadow = false;
  });
  group.add(outside.group);

  /* ---------------------------------------------------------------- who is in there */

  /** Everybody by name, and what stands there as "". Each of them: { move(dt, look), talk, feel, act, shines, goer, joints }. */
  const all = new Map();
  /** What burns in there: { group, at, r, on, much }. */
  const lamps = [];
  /** What happens before the first beat, as long as it is dark. */
  const before = { does: (asked ? drawn.asked : drawn.dark).does, sounds: [] };
  const joined = new Set(
    [before, ...plays].flatMap(({ does }) => does.map(({ who = '', joint }) => `${who} ${joint}`)),
  );

  function puppet(name, { parts, moves = [], lamps: lit = [], fits = null, on = null, ...stands }) {
    const drawing = sharp(() => body({ tones: drawn.tones, parts }, { material: SHARED }));
    const made = fits ? fitted(drawing, fits) : drawing;
    for (const joint of glowing(parts, drawn.tones))
      made.joints.get(joint).group.traverse((o) => {
        o.castShadow = false;
      });
    const actor = alive(made, moves);
    const goers = new Map();
    for (const [joint, frames] of made.joints)
      if (joined.has(`${name} ${joint}`)) goers.set(joint, new Goer(handled(frames)));
    const { at = [0, 0, 0], turn = 0, size = 1, days } = stands;
    const now = days ? poseAt(REST, days.keys, dayOf(day, days.every)) : fits ? HIDDEN : REST;
    const goer = new Goer(placer(made.group, { at, turn, size }), now);
    const own = {};
    const [far, place] = [V(), V()];
    (on ? all.get(on).group : group).add(made.group);
    for (const lamp of lit)
      lamps.push({ who: name, group: made.group, at: V(...lamp.at), r: lamp.r, on: false, much: 0 });
    all.set(name, {
      goer,
      goers,
      own,
      group: made.group,
      voice: stands.voice ?? null,
      rests() {
        goer.pose = now;
        for (const one of goers.values()) one.pose = REST;
        Object.assign(own, { looks: stands.looks ?? null, asleep: Boolean(stands.asleep) });
        for (const lamp of lamps) if (lamp.who === name) lamp.on = Boolean(stands.lit);
        actor.hush();
      },
      move(t, dt, look) {
        goer.move(t);
        for (const one of goers.values()) one.move(t);
        // Eyes are made for whoever is nine metres away. In here everything is closer together, so they look past it.
        const at = own.looks ? group.localToWorld(V(...own.looks)) : look;
        const here = made.group.getWorldPosition(place);
        if (own.asleep) actor.doze(0.1);
        actor.move(
          dt,
          far
            .copy(at)
            .sub(here)
            .multiplyScalar(own.looks ? 7 : 3)
            .add(here),
        );
      },
      talk: (seconds) => actor.talk(seconds),
      hush: () => actor.hush(),
      feel: (mood) => actor.feel(mood, 4),
    });
  }
  async function guest(name, { at, turn = 0, size }) {
    const holder = new THREE.Group();
    const figure = await you();
    const actor = new Actor(figure);
    holder.add(figure.root);
    group.add(holder);
    const goer = new Goer(placer(holder, { at, turn, size }));
    const was = V(...at);
    all.set(name, {
      goer,
      goers: new Map(),
      own: { looks: null },
      rests() {
        goer.pose = REST;
      },
      move(t, dt, look) {
        goer.move(t);
        const speed = dt ? holder.position.distanceTo(was) / dt / size : 0;
        was.copy(holder.position);
        holder.updateWorldMatrix(true, false);
        actor.update(dt, { speed: Math.min(4, speed), look: holder.worldToLocal(look.clone()), wind: 0 });
      },
      act: (what) =>
        ({
          wave: () => actor.wave(2.4),
          hop: () => actor.hop(2),
          think: () => actor.feel('thinking', 3),
          peer: () => actor.peer(3),
        })[what](),
      feel: (mood) => actor.feel(mood, 4),
    });
  }
  const walls = sharp(() => body({ tones: drawn.tones, parts: drawn.set.walls }, { material: SHARED })).group;
  walls.traverse((o) => {
    o.castShadow = false;
  });
  group.add(walls);
  puppet('', drawn.set);
  for (const [name, one] of Object.entries(drawn.cast)) {
    if (one.you) await guest(name, one);
    else puppet(name, one);
  }
  scene.add(group);
  /** The highest place of everybody, which is where one hears them from. */
  const stand = (one) => {
    one.rests();
    one.goer.set(one.goer.pose);
  };
  for (const one of all.values()) {
    stand(one);
    if (!one.voice) continue;
    group.updateMatrixWorld(true);
    const { min, max } = new THREE.Box3().setFromObject(one.group);
    one.top = one.group.worldToLocal(V((min.x + max.x) / 2, max.y, max.z));
  }
  // Whoever has it is not any taller for that.
  if (asked?.has) {
    const { size, ...where } = drawn.asked.gone;
    puppet(GONE, { parts: asked.has.parts, fits: size, ...where });
    stand(all.get(GONE));
  }
  group.updateMatrixWorld(true);

  /* ---------------------------------------------------------------- what happens */

  const lantern = { lit: ink(drawn.light?.lit ?? LANTERN.lit), dark: ink(drawn.light?.dark ?? LANTERN.dark) };
  const light = { lit: new THREE.Color(), dark: new THREE.Color(), lamps: 1 };
  /** beat: which one goes on, or -1 before the first. t: since when. shine: how bright it is, and is to be. */
  const now = { beat: -1, t: 0, long: 0, heard: 0, shine: 0, want: 0, clock: 0, due: [] };
  const look = V();
  /** Calls whatever is due by now, once each. */
  function happen() {
    while (now.due.length && now.due[0].t <= now.t) now.due.shift().happens();
  }

  /** A beat begins, whichever it is. */
  function begins(n, { does, sounds: heard, light: much, ...rest }, long) {
    Object.assign(now, { beat: n, t: 0, long });
    for (const { goer, goers } of all.values()) for (const one of [goer, ...goers.values()]) one.begin();
    if (much !== undefined) now.want = much;
    const due = heard.map(({ t, make }) => ({ t, happens: () => sounds(make) }));
    for (const { who = '', joint, keys, every, t = 0, feels, act, shines, asleep, looks } of does) {
      const actor = all.get(who);
      if (keys) (joint ? actor.goers.get(joint) : actor.goer).begin({ keys, every });
      due.push({
        t,
        happens() {
          if (feels) actor.feel(feels);
          if (act) actor.act?.(act);
          if (asleep !== undefined) actor.own.asleep = asleep;
          if (looks) actor.own.looks = looks === 'out' ? null : looks;
          if (shines !== undefined) for (const lamp of lamps) if (lamp.who === who) lamp.on = shines;
        },
      });
    }
    now.due = due.sort((a, b) => a.t - b.t);
    happen();
    return rest;
  }
  begins(-1, before, 0);

  return {
    id,
    group,
    beats: plays,
    tune: drawn.tune ?? null,
    catching: Boolean(drawn.catching),
    dark: drawn.dark,
    /** The middle of the hole, and a few places on its rim, in the world. */
    middle: group.position.clone(),
    rim: Array.from({ length: 12 }, (_, n) =>
      group.position
        .clone()
        .add(V(Math.cos((n / 12) * TAU), Math.sin((n / 12) * TAU), FRONT))
        .toArray(),
    ),
    /** What Stage.enter() wants of a room. */
    from: FROM,
    reach: REACH,
    high: HIGH,
    around: new THREE.Color('#0D0A14'),
    light() {
      const k = clamp(now.shine, 0, 2) * flicker(now.clock);
      light.lit.copy(NIGHT.lit).lerp(lantern.lit, Math.min(1, k)).multiplyScalar(Math.max(1, k));
      light.dark.copy(NIGHT.dark).lerp(lantern.dark, Math.min(1, k)).multiplyScalar(Math.max(1, k));
      return light;
    },
    /** Somebody shines a light in, or no longer. much: 1 is a lantern right at the hole. */
    shine(much, { still = false } = {}) {
      now.want = much;
      if (still) now.shine = much;
    },
    get shining() {
      return now.shine;
    },
    /** The next beat begins. n: which one. */
    begin: (n) => begins(n, plays[n], longOf(plays[n])),
    /** Everything is as it was before the first beat, and the light is out. */
    again() {
      for (const one of all.values()) one.rests();
      Object.assign(now, { shine: 0, want: 0 });
      begins(-1, before, 0);
    },
    /** So many seconds this beat takes. */
    get long() {
      return now.long;
    },
    /** Has everything happened that somebody has to wait for? */
    get done() {
      return now.t >= now.long;
    },
    /** Whoever has read faster than it went sees at once how it ends. */
    finish() {
      now.t = Math.max(now.t, now.long);
      now.due = now.due.filter(({ t }) => t <= now.long);
      happen();
    },
    /** Somebody in there who says something, as talk.js wants them. */
    speaker(who) {
      const { voice, group: own, top, talk, hush, feel } = all.get(who);
      return { voice, head: () => own.localToWorld(top.clone()), actor: { talk, hush, feel } };
    },
    /** Goes on for so many seconds. eye: from where one looks in. */
    move(dt, eye) {
      now.t += dt;
      now.clock += dt;
      now.shine += (now.want - now.shine) * ease(now.want > now.shine ? 5 : 9, dt);
      happen();
      look.copy(eye);
      for (const one of all.values()) one.move(now.t, dt, look);
      group.updateMatrixWorld(true);
      for (const lamp of lamps) lamp.much += ((lamp.on ? 1 : 0) - lamp.much) * ease(10, dt);
    },
    /** All that burns in there right now: { x, y, z, r }. */
    lamps: () =>
      lamps
        .filter(({ much }) => much > 0.02)
        .map(({ group: on, at, r: far, much }) => ({ ...on.localToWorld(at.clone()), r: far * much })),
    remove() {
      group.removeFromParent();
      group.traverse((o) => o.geometry?.dispose());
    },
  };
}
