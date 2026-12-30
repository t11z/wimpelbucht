/*
 * Whoever lives in the wild and is about right now: a shadow beside the jetty, somebody on a stone in the
 * meadow, a knocking under the sand or behind the bark, a bird in the twigs. Nobody is caught. One hangs a biscuit
 * into the water, holds still, knocks back, or whistles the song back, and whoever likes that comes along. Nothing is
 * lost if it does not work, one tries again.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp, ease, towards, wrap } from '../actors.js';
import { ball, Kit, limb, OPEN, plate, ring, toon, turned, VEIL } from '../kit.js';
import { creature as drawn, goesOf, isDrawn } from '../packs/wild.js';
import { creature } from './fauna/index.js';
import { Flurry } from './flurry.js';
import { card } from './offers.js';
import { animal, row } from './pictures.js';
import { lasts, scoreOf, singing } from './singing.js';
import { content, store } from './store.js';
import { stars, text } from './words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const soft = (k) => k * k * (3 - 2 * k);
const mix = (a, b, k) => a + (b - a) * k;

/** How somebody gets about: through the air, in hops, or on foot. */
const WAYS = {
  brimstone: 'fly',
  bumblebee: 'fly',
  peacock: 'fly',
  firefly: 'fly',
  moth: 'fly',
  wintermoth: 'fly',
  cricket: 'hop',
  snowflea: 'hop',
};
const goesBy = (id) => WAYS[id] ?? goesOf(id);
const models = new Map();
/** Somebody as a model. The same one is only built once for each use. */
export function model(id, use = 'wild') {
  const key = `${id} ${use}`;
  if (!models.has(key)) {
    const one = isDrawn(id) ? drawn(id) : creature(id);
    one.group.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
    });
    models.set(key, one);
  }
  return models.get(key);
}

/* ------------------------------------------------------------------ what one sees of them */

const DEEP = ['#1F5F94', '#1A4F80'];
/** A fish from above, as a shadow in the water. */
function shadow(size) {
  const body = new Kit();
  body.add(
    plate(
      'M0,-0.42 C0.13,-0.3 0.17,-0.08 0.12,0.14 C0.09,0.27 0.04,0.36 0,0.42 C-0.04,0.36 -0.09,0.27 -0.12,0.14 C-0.17,-0.08 -0.13,-0.3 0,-0.42 Z M0.1,-0.1 L0.25,0.05 L0.11,0.08 Z M-0.1,-0.1 L-0.25,0.05 L-0.11,0.08 Z',
      0.004,
      0.001,
      8,
    ),
    DEEP,
    { r: [-90, 0, 0] },
  );
  const tail = new Kit();
  tail.add(plate('M0,-0.05 L0.14,0.2 L0,0.13 L-0.14,0.2 Z', 0.004, 0.001, 4), DEEP, { r: [-90, 0, 0] });
  const material = toon({ transparent: true });
  material.opacity = 0.42;
  material.depthWrite = false;
  const group = new THREE.Group();
  const [a, b] = [body.mesh([0, 0, 0], material), tail.mesh([0, 0, 0], material)];
  b.position.z = 0.36;
  for (const mesh of [a, b]) Object.assign(mesh, { castShadow: false, renderOrder: 2 });
  // The path of the drawing runs from the nose to the tail, and swimming goes towards +z.
  const turn = new THREE.Group();
  turn.rotation.y = Math.PI;
  turn.add(a, b);
  group.add(turn);
  group.scale.setScalar(size);
  return {
    group,
    live: ({ t, wild = 0 }) => {
      b.rotation.y = Math.sin(t * (4 + 9 * wild)) * (0.35 + 0.4 * wild);
      a.rotation.y = -Math.sin(t * (4 + 9 * wild) - 0.6) * 0.09;
    },
  };
}
/**
 * What one sees of whoever knocks: a heap of sand, or the lid before their hole. jolt(k): it jumps. open(k): how far they
 * have got on their way out. shut(): they are gone again.
 */
function heap() {
  const group = mound();
  return {
    group,
    live: () => {},
    jolt: (k) => group.scale.set(1 + 0.11 * k, 1 + k, 1 + 0.11 * k),
    open: (k) => group.scale.set(1 + 0.3 * k, 1 - 0.85 * k, 1 + 0.3 * k),
    shut: () => group.removeFromParent(),
  };
}
function door(lid) {
  let opened = false;
  return {
    group: new THREE.Group(),
    live: () => {},
    jolt: (k) => lid.ajar(0.13 * k),
    open() {
      if (opened) return;
      opened = true;
      lid.ajar(0);
      lid.tear(true);
    },
    shut() {
      opened = false;
      lid.tear(false);
    },
  };
}
const SAND = ['#F1D9A2', '#D9BB82'];
/** A small heap of sand with a hole in it, and somebody below. */
function mound() {
  const kit = new Kit();
  kit.add(
    turned(
      [
        [0.36, -0.03],
        [0.3, 0.03],
        [0.2, 0.085],
        [0.11, 0.105],
        [0.062, 0.09],
        [0.05, 0.05],
        [0.001, 0.045],
      ],
      26,
    ),
    SAND,
  );
  kit.add(ball(0.052, 0.008, 0.052, 14), ['#8E7248', '#75592F'], { p: [0, 0.054, 0] });
  for (let i = 0; i < 9; i += 1)
    kit.add(ball(0.016 + 0.008 * (i % 3), 0.012, 0.016, 7), SAND, {
      p: [Math.sin(i * 2.4) * (0.36 + 0.05 * (i % 4)), 0.005, Math.cos(i * 2.4) * (0.36 + 0.05 * (i % 4))],
    });
  const group = new THREE.Group();
  group.add(kit.mesh([0, 0, 0], VEIL));
  return group;
}
/** So high up one sits on a stone like the next one. */
export const RESTS = 0.145;
/** A flat stone between daisies. In the right season somebody sits on it. */
export function perch() {
  const kit = new Kit();
  const [STONE, MOSS, LEAF, PETAL, HEART] = [
    ['#BFC3DE', '#969BC4'],
    ['#8CCB72', '#67A957'],
    ['#5FB45C', '#429048'],
    ['#FFF8EC', '#DCD3E6'],
    ['#FFD24A', '#E5AE28'],
  ];
  kit
    .add(ball(0.36, 0.13, 0.29, 18), STONE, { p: [0, 0.03, 0], r: [2, 24, 3] })
    .add(ball(0.2, 0.09, 0.17, 14), STONE, { p: [0.36, 0.01, 0.13], r: [0, -20, -5] });
  kit.add(ball(0.17, 0.028, 0.11, 12), MOSS, { p: [-0.15, 0.135, -0.08], r: [6, 30, 10] });
  for (let i = 0; i < 13; i += 1) {
    const a = i * 2.4;
    const [x, z] = [Math.sin(a) * (0.4 + 0.06 * (i % 3)), Math.cos(a) * (0.34 + 0.06 * (i % 3))];
    const high = 0.17 + 0.05 * (i % 4);
    for (const s of [-1, 0, 1])
      kit.add(
        limb([x + s * 0.012, -0.03, z], [x + s * 0.05, high * (s ? 0.75 : 1), z + s * 0.02], 0.011, 0.002, 4),
        LEAF,
      );
    if (i % 3) continue;
    const y = high + 0.05;
    kit.add(limb([x, 0, z], [x * 1.08, y, z * 1.08], 0.007, 0.006, 5), LEAF);
    for (let n = 0; n < 8; n += 1)
      kit.add(
        ball(0.022, 0.007, 0.012, 6)
          .translate(0.028, 0, 0)
          .rotateY((n / 8) * TAU)
          .rotateX(0.35),
        PETAL,
        { p: [x * 1.08, y, z * 1.08] },
      );
    kit.add(ball(0.018, 0.013, 0.018, 8), HEART, { p: [x * 1.08, y + 0.005, z * 1.08] });
  }
  const group = new THREE.Group();
  group.add(kit.mesh([0, 0, 0], OPEN));
  return group;
}
/** A hole in the ice, with a rim of snow. */
export function hole() {
  const kit = new Kit();
  const [WATER, RIM, ICE] = [
    ['#4C9CC8', '#397FAC', 0.8],
    ['#FFFFFF', '#D8E8FA', 0.2],
    ['#CDEBFA', '#9CCBEA', 0.5],
  ];
  kit.add(
    turned(
      [
        [0.001, 0],
        [0.6, 0],
        [0.6, 0.016],
        [0.001, 0.016],
      ],
      36,
    ),
    WATER,
  );
  kit.add(ring(0.62, 0.035, 40, 8), ICE, { p: [0, 0.01, 0], r: [90, 0, 0] });
  for (let i = 0; i < 17; i += 1) {
    const a = (i / 17) * TAU;
    const r = 0.1 + 0.045 * Math.abs(Math.sin(i * 2.7));
    kit.add(ball(r * 1.25, r * 0.72, r, 10), i % 5 === 2 ? ICE : RIM, {
      p: [Math.sin(a) * 0.72, 0.02, Math.cos(a) * 0.72],
      r: [0, (a * 180) / Math.PI, 0],
    });
  }
  const group = new THREE.Group();
  group.add(kit.mesh([0, 0, 0], VEIL));
  return group;
}
/** A biscuit on a string. The string is a metre long and gets stretched. */
function bait() {
  const string = new Kit().add(limb([0, 0, 0], [0, -1, 0], 0.0065, 0.0065, 5), ['#FFF8EC', '#CFC4DC', 0, 0.35]).mesh();
  const kit = new Kit();
  const [BISCUIT, DARK] = [
    ['#E9B567', '#C48A3C'],
    ['#A86E2C', '#8C5820'],
  ];
  kit.add(
    turned(
      [
        [0.001, -0.017],
        [0.082, -0.017],
        [0.092, -0.008],
        [0.092, 0.008],
        [0.082, 0.017],
        [0.001, 0.017],
      ],
      22,
    ),
    BISCUIT,
    { r: [90, 0, 0] },
  );
  for (let i = 0; i < 6; i += 1)
    kit.add(ball(0.0095, 0.0095, 0.004, 7), DARK, {
      p: [Math.sin((i / 6) * TAU) * 0.05, Math.cos((i / 6) * TAU) * 0.05, 0.0175],
    });
  for (let i = 0; i < 12; i += 1)
    kit.add(ball(0.016, 0.016, 0.012, 7), BISCUIT, {
      p: [Math.sin((i / 12) * TAU) * 0.092, Math.cos((i / 12) * TAU) * 0.092, 0],
    });
  const biscuit = kit.mesh();
  const group = new THREE.Group();
  group.add(string, biscuit);
  group.visible = false;
  return {
    group,
    hang(from, to) {
      group.position.copy(from);
      const way = to.clone().sub(from);
      string.scale.y = Math.max(0.01, way.length());
      string.quaternion.setFromUnitVectors(V(0, -1, 0), way.clone().normalize());
      biscuit.position.copy(way);
      biscuit.position.y -= 0.06;
    },
  };
}

/* ------------------------------------------------------------------ all of them on an island */

const LEARN = {
  lure: 'Vielleicht mag der Schatten Kekse. Zieh, sobald der Keks untergeht.',
  still: 'Streck die Hand aus und halt still. Wer sich nicht rührt, bekommt Besuch.',
  knock: 'Zähl mit und klopf genauso oft zurück.',
  sing: 'Merk dir die Töne und pfeif sie nach. Links sind die tiefen.',
};
const DOES = {
  lure: ['Keks ins Wasser hängen', 'lure'],
  still: ['Stillhalten', 'hand'],
  knock: ['Zurückklopfen', 'knock'],
  sing: ['Nachpfeifen', 'tune'],
};
/** So far away one still hears somebody sing, and so close one can tell what. Metres. */
const [HEARD, CLEAR] = [17, 7];
/** From so far away one sees a shadow, a heap of sand and whoever flies over a flower, and from so far a bird on its twig. */
const [SEEN, SMALL] = [45, 27];
/** So far behind the door somebody waits who knocks at it. */
const DEEP_IN = 0.4;

/**
 * island: its id. places(haunt, spot, id): where somebody is, as { x, y, z }, or null. With stand { x, z } where only one
 * place will do, from for the side the camera has to be on, turn for the way whatever they are on looks, and lid if it has
 * one. chapter(): the chapter there.
 */
export function guests(game, { island, parent, places, chapter }) {
  const { noise, hud, eye, stage } = game;
  const root = new THREE.Group();
  parent.add(root);
  const line = bait();
  root.add(line.group);
  const flurry = new Flurry(root);
  /** Everybody who is there now, by haunt and spot. */
  const here = new Map();
  /** Whoever one is busy with right now belongs to the game alone. */
  let star = null;
  /** How it goes, for whoever does it for the first time. */
  let lesson = '';
  const you = () => game.actors.you;
  const floor = (x, z) => chapter().terrain.floorAt(x, z);
  /** What everybody looks at who has eyes for it. */
  const face = () => {
    const { at, figure } = you();
    return { x: at.x, y: at.y + figure.height * 0.72, z: at.z };
  };

  function refresh() {
    const now = new Map(
      rules
        .guestsOn(content, store.world, store.me, island)
        .map((guest) => [`${guest.haunt} ${guest.spot} ${guest.id}`, guest]),
    );
    for (const [key, one] of here) {
      if (now.has(key) && places(one.haunt, one.spot, one.id)) continue;
      if (one !== star) one.body?.group.removeFromParent();
      here.delete(key);
    }
    for (const [key, guest] of now) {
      const at = places(guest.haunt, guest.spot, guest.id);
      if (!at) continue;
      const one = here.get(key) ?? {
        ...guest,
        key,
        way: rules.hauntOf(content, guest.haunt).way,
        body: null,
        t: 0,
        knock: 2,
        seed: guest.spot * 2.1 + guest.id.length,
      };
      one.at = at;
      here.set(key, one);
    }
  }
  /** What shows of somebody: only whoever sits in the open is seen as they are. */
  function embody(one) {
    if (one.way === 'lure')
      one.body = shadow((one.haunt === 'icehole' ? 0.5 : 1) * (0.86 + 0.14 * rules.creatureOf(content, one.id).stars));
    else if (one.way === 'knock') one.body = one.at.lid ? door(one.at.lid) : heap();
    else one.body = model(one.id);
    one.body.group.scale.setScalar(one.way === 'lure' ? one.body.group.scale.x : 1);
    // Whoever is on something looks the way it does, until somebody comes along.
    if (one.at.turn !== undefined) one.body.group.rotation.set(0, one.at.turn, 0);
    root.add(one.body.group);
  }
  const word = (say, at) => hud.word(say, at);
  /** Somebody knocks from the inside. far: 0 for whoever stands beside it, and 1 where one hardly hears it. */
  const raps = (one, far = 0) => noise[one.at.lid ? 'wood' : 'under'](far);
  /** A note comes out of a mouth. */
  const hum = (at, tone) => flurry.burst('note', at, { tone, many: 1, wide: 0.03, up: 1.1, out: 0.5, size: 1.15 });
  /** Where the beak of somebody is, or whatever else they have for it. */
  function beak({ body: { group } }) {
    const { x, y, z } = group.position;
    return { x: x + Math.sin(group.rotation.y) * 0.16, y: y + 0.36, z: z + Math.cos(group.rotation.y) * 0.16 };
  }
  /** Somebody sings one tone. near: 1 for whoever stands beside them, and less from afar. */
  function sings(one, key, seconds, near = 1) {
    const { toneOf, hollow } = scoreOf(rules.creatureOf(content, one.id).song);
    noise.bird(key, { seconds, near, hollow });
    one.body.sing(seconds * 0.8);
    hum(beak(one), toneOf(key));
  }
  /** On a twig one sits, looks around, hops, and sings the first verse again, whether anybody listens or not. */
  function perches(one, t, dt, far) {
    const { group } = one.body;
    const { x, y, z, turn } = one.at;
    const child = you();
    const away = Math.hypot(far, child.at.y - y);
    const free = !chapter().busy;
    one.wants ??= turn;
    one.t -= dt;
    if (one.t < 0) {
      one.t = 2.6 + 3.4 * Math.random();
      const near = far < CLEAR && Math.abs(child.at.y - y) < 3;
      one.wants = near ? towards(group.position, child.at) : turn + (Math.random() - 0.5) * 1.5;
      if (Math.abs(wrap(one.wants - group.rotation.y)) > 0.35) one.body.hop();
    }
    group.position.set(x, y, z);
    group.rotation.y += wrap(one.wants - group.rotation.y) * ease(7, dt);
    one.body.live({ t, look: far < CLEAR ? face() : null });
    one.rests = (one.rests ?? 1 + 4 * Math.random()) - dt;
    if (one.rests > 0) return;
    const creature = rules.creatureOf(content, one.id);
    const n = one.sung ?? 0;
    const tone = creature.song[0][n];
    if (away > HEARD || !tone || (!free && !n)) {
      one.sung = 0;
      one.rests = tone ? 1 : 7 + 7 * Math.random();
      return;
    }
    const long = lasts(tone[1]);
    sings(one, tone[0], long, (1 - away / HEARD) ** 1.5);
    if (away < CLEAR && free) word(text(creature).song[0][n], beak(one));
    one.sung = n + 1;
    one.rests = long;
  }
  /** What somebody does as long as nobody asks. */
  function idle(one, t, dt, far) {
    const { group } = one.body;
    const { x, y, z } = one.at;
    const k = t + one.seed;
    if (one.way === 'lure') {
      const wide = one.haunt === 'icehole' ? 0.17 : 0.62;
      group.position.set(x + Math.sin(k * 0.55) * wide, y, z + Math.sin(k * 1.1) * wide * 0.45);
      group.rotation.y = Math.atan2(Math.cos(k * 0.55) * 0.55, Math.cos(k * 1.1) * 1.1 * 0.45);
      one.t -= dt;
      if (one.t < 0 && far < 26) {
        one.t = 3.2 + 2.6 * Math.random();
        game.splash.at(group.position.x, group.position.z, one.haunt === 'jetty' ? 0.32 : 0.2, y - 0.07);
      }
      one.body.live({ t, wild: 0 });
      return;
    }
    if (one.way === 'knock') {
      group.position.set(x, y, z);
      one.t -= dt;
      if (one.t < 0 && far < 7) one.t = 5.2 + 2 * Math.random();
      const since = 3 * 0.34 - (one.t - 4.1);
      // Three knocks one after the other, and the sand jumps.
      const beat = since > 0 && since < 3 * 0.34 ? Math.max(0, Math.sin(((since % 0.34) / 0.34) * Math.PI)) : 0;
      if (since > 0 && Math.floor(since / 0.34) !== one.beat && since < 3 * 0.34) {
        one.beat = Math.floor(since / 0.34);
        if (far < 5 && Math.abs(you().at.y - y) < 3) raps(one, far / 5);
      } else if (since <= 0) one.beat = null;
      one.body.jolt(0.7 * beat);
      return;
    }
    if (one.way === 'sing') return perches(one, t, dt, far);
    const near = clamp((2.6 - far) / 1.4, 0, 1);
    one.body.live({ t, wild: 0.12 + 0.2 * near, look: near ? face() : null });
    const way = goesBy(one.id);
    if (way === 'fly') {
      // A round over the flowers, and now and then a rest.
      const rest = one.haunt === 'lamp' ? 0 : soft(clamp(Math.sin(k * 0.37) * 3 - 1.4, 0, 1));
      const r = (one.haunt === 'lamp' ? 0.42 : 0.5) * (1 - rest);
      const p = V(
        x + Math.sin(k * 1.5) * r,
        y + (one.haunt === 'lamp' ? 0.08 : 0.42) * (1 - rest) + Math.sin(k * 2.7) * 0.09 * (1 - rest),
        z + Math.cos(k * 1.5) * r * 0.75,
      );
      if (rest < 0.9) group.rotation.y = Math.atan2(Math.cos(k * 1.5), -Math.sin(k * 1.5) * 0.75);
      group.position.copy(p);
    } else if (way === 'hop') {
      const beat = (k * 0.45) % 1;
      const up = beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) : 0;
      group.position.set(x, y + up * 0.22, z);
      group.rotation.y = Math.floor(k * 0.45) * 1.3;
    } else {
      group.position.set(x + Math.sin(k * 0.21) * 0.11, y, z + Math.cos(k * 0.21) * 0.09);
      group.rotation.y = k * 0.21 + Math.PI / 2;
    }
  }

  /* ---------------------------------------------------------------- the camera and the child */

  /** Where the child stands for it: at its place, or as near as it needs to be. */
  function standAt(at, stop) {
    if (at.stand) return at.stand;
    const child = you();
    const far = Math.hypot(child.at.x - at.x, child.at.z - at.z) || 1;
    const k = far > stop + 0.3 ? stop / far : 1;
    return { x: at.x + (child.at.x - at.x) * k, z: at.z + (child.at.z - at.z) * k };
  }
  /**
   * Whoever sits on the trunk of a tree is seen along the bark, from inside the railing of the stairs, and not from behind
   * the flap they live behind. How bad the view from this side is.
   */
  function awry(at, middle, yaw, pitch, off) {
    if (!at.stand) return 0;
    const { walk } = chapter();
    const { pivot } = walk.terrain;
    const far = 5 * Math.cos(pitch);
    const out = pivot && Math.hypot(middle.x + Math.sin(yaw) * far - pivot.x, middle.z + Math.cos(yaw) * far - pivot.z);
    return (
      (walk.hidden(V(at.x, at.y + 0.2, at.z), yaw, pitch, 5, { trunk: true }) ? 4 : 0) +
      (pivot && middle.y < pivot.high && out > pivot.far ? 1 : 0) +
      (at.lid?.hinge && Math.sign(off) !== at.lid.hinge ? 1.5 : 0)
    );
  }
  /** Shows the child from the front and a little from the side, together with what it is busy with. */
  function look(at, { stop, wide = 0.8, high = 0.4, pitch = 0.24, side = 0.85, nearest = 3.4 }) {
    const { walk } = chapter();
    const { x: sx, z: sz } = standAt(at, stop);
    const child = { at: V(sx, floor(sx, sz), sz), figure: you().figure };
    return () => {
      const [w, h] = stage.size;
      const flat = h < 520;
      const facing = towards(child.at, at);
      const round = (p, r, y) =>
        [0, 1, 2, 3].map((i) => [p.x + r * Math.sin(i * 1.571), p.y + y, p.z + r * Math.cos(i * 1.571)]);
      const middle = V(mix(child.at.x, at.x, 0.4), child.at.y + 0.85, mix(child.at.z, at.z, 0.4));
      const sides = [side, side * 1.7, side * 2.5];
      // Whoever comes out of the bark sits so close to it that it would hide half of them from any nearer to the front.
      if (at.lid) sides[0] = 1.8;
      else if (at.stand) sides.push(1.2, 1.35);
      // From farther down one looks through below a bough, and from farther up over stairs.
      const tilts = at.stand ? [pitch, 0.06, 0.36] : [pitch];
      const [best] = (at.from === undefined ? sides.flatMap((off) => [off, -off]) : [at.from - facing])
        .flatMap((off) => tilts.map((tilt) => [off, tilt]))
        .map(([off, tilt]) => {
          const yaw = facing + off;
          return {
            yaw,
            tilt,
            cost:
              (walk.hidden(middle, yaw, tilt, 5, { trunk: true }) ? 4 : 0) +
              awry(at, middle, yaw, tilt, off) +
              Math.abs(off) * 0.8 +
              Math.abs(tilt - pitch) * 2 +
              Math.abs(wrap(yaw - eye.now.yaw)) * 0.5,
          };
        })
        .sort((a, b) => a.cost - b.cost);
      eye.show(
        [
          ...round(child.at, 0.5, 0),
          ...round(child.at, 0.5, child.figure.height + 0.25),
          ...round(at, wide, 0),
          ...round(at, wide * 0.6, high),
        ],
        middle,
        {
          yaw: best.yaw,
          pitch: best.tilt,
          margins: [flat ? 66 : 96, w < 700 ? 16 : 60, flat ? 120 : w < 700 ? 250 : 220],
          nearest,
          pace: 2.4,
        },
      );
    };
  }
  async function stand(at, { stop }) {
    const { walk } = chapter();
    const child = you();
    const { x, z } = standAt(at, stop);
    if (Math.hypot(child.at.x - x, child.at.z - z) > 0.15) {
      walk.held = false;
      await Promise.race([walk.to(x, z, 0.1), game.wait(2.2)]);
    }
    walk.stop();
    walk.held = true;
    walk.turnTo = towards(child.at, at);
    await game.wait(0.3);
  }
  /** Where the hand of the child is when it is stretched out. */
  const hand = () => you().palm();
  const tween = async (seconds, fn) => {
    const from = game.clock;
    for (let k = 0; k < 1; ) {
      k = Math.min(1, (game.clock - from) / seconds);
      fn(k);
      await game.wait(0);
    }
  };

  /* ---------------------------------------------------------------- how they come, and go again */

  /** The way of somebody with wings from there to the hand of the child, so often around it. Tells for k from 0 to 1 where they are. */
  function circling(start, goal, turns) {
    const child = you();
    const begin = Math.atan2(start.x - child.at.x, start.z - child.at.z);
    const wide = Math.hypot(start.x - child.at.x, start.z - child.at.z);
    return (k) => {
      const a = begin + k * TAU * turns;
      const r = mix(wide, 0.62, soft(Math.min(1, k * 1.2)));
      const round = V(
        child.at.x + Math.sin(a) * r,
        mix(start.y + 0.25, child.at.y + 1.25, soft(k)) + Math.sin(k * 19) * 0.09,
        child.at.z + Math.cos(a) * r,
      );
      return round.lerp(goal(), soft(clamp((k - 0.8) / 0.2, 0, 1)));
    };
  }
  /** Where somebody sits who has come to the hand of the child. */
  function onHand() {
    const { x, y, z } = hand();
    return V(x, y + 0.035, z);
  }
  /** They fly off, or go their way over the ground. home: where they crawl back to, for whoever has come out of something. */
  async function leaves({ group, live }, flies, { away = eye.want.yaw + Math.PI + 0.5, home = null } = {}) {
    const from = group.position.clone();
    const back = home && !flies ? Math.atan2(home.x - from.x, home.z - from.z) : away;
    await tween(flies ? 1.7 : 1.1, (k) => {
      const far = flies ? 7 * k * k : 2.2 * k;
      const [x, z] =
        home && !flies
          ? [mix(from.x, home.x, k), mix(from.z, home.z, k)]
          : [from.x + Math.sin(away) * far, from.z + Math.cos(away) * far];
      const low = home && !flies ? home.y : flies ? 0 : floor(x, z);
      const y = flies
        ? from.y + 3.2 * k * k + Math.sin(k * 14) * 0.12
        : mix(from.y, low, Math.min(1, k * 1.5)) + Math.abs(Math.sin(k * 9.4)) * 0.3;
      group.position.set(x, y, z);
      group.rotation.y = back;
      group.scale.setScalar(k > 0.75 ? Math.max(0.01, 1 - (k - 0.75) * 4) : 1);
      live({ t: game.clock, wild: 0.8 });
    });
    group.scale.setScalar(1);
  }

  /* ---------------------------------------------------------------- the four small games */

  /** A biscuit on a string: it is nibbled at, and then it is gone. That is the moment. */
  async function lure(one, play) {
    const child = you();
    const { group } = one.body;
    const { stars: hard } = rules.creatureOf(content, one.id);
    const inIce = one.haunt === 'icehole';
    await stand(one.at, VIEWS.lure);
    child.give = 1;
    await game.wait(0.45);
    line.group.visible = true;
    const splash = (x, z, size) => game.splash.at(x, z, inIce ? size * 0.55 : size, one.at.y - 0.07);
    const spot = () => {
      const h = hand();
      const to = inIce ? 0.85 : 0.35;
      return V(mix(h.x, one.at.x, to), one.at.y, mix(h.z, one.at.z, to));
    };
    let dip = 0;
    let swim = null;
    const drop = spot();
    const keep = play.each((t, dt) => {
      const h = hand();
      line.hang(h, V(drop.x, one.at.y + 0.1 - dip, drop.z));
      if (!swim) return;
      // The shadow swims to where the game wants it.
      const goal =
        swim === 'near'
          ? V(drop.x, one.at.y, drop.z)
          : swim === 'off'
            ? V(mix(drop.x, one.at.x, 2.1), one.at.y, mix(drop.z, one.at.z, 2.1))
            : V(one.at.x + Math.sin(t * 1.3) * 0.3, one.at.y, one.at.z + Math.cos(t * 1.3) * 0.2);
      const [dx, dz] = [goal.x - group.position.x, goal.z - group.position.z];
      const far = Math.hypot(dx, dz);
      const nose = 0.36 * group.scale.x;
      if (far > nose) {
        const go = Math.min(1, dt * (swim === 'off' ? 3.4 : 2.2)) * (1 - nose / far);
        group.position.x += dx * go;
        group.position.z += dz * go;
      }
      if (far > 0.05) group.rotation.y += wrap(Math.atan2(dx, dz) - group.rotation.y) * ease(6, dt);
      one.body.live({ t, wild: swim === 'off' ? 1 : 0.3 });
    });
    const pull = { act: 'pull', label: 'Ziehen!', main: true };
    const stop = { act: 'stop', label: 'Aufhören', icon: 'shut', plain: true };
    const show = (title, hot = false, words = '') => play.show(card({ title, words, buttons: [pull, stop] }), { hot });
    let misses = 0;
    let caught = false;
    show('Der Keks hängt im Wasser.', false, lesson);
    swim = 'round';
    for (;;) {
      const calm = await play.next(1 + Math.random() * 1.1, ['pull', 'tap', 'stop']);
      if (calm === 'stop') break;
      if (calm) {
        show('Noch hat niemand angebissen.');
        continue;
      }
      swim = 'near';
      let early = null;
      const nibbles = 1 + Math.floor(Math.random() * Math.min(3, hard + 1));
      early = await play.next(0.9, ['pull', 'tap', 'stop']);
      for (let n = 0; n < nibbles && !early; n += 1) {
        noise.nibble();
        splash(drop.x, drop.z, 0.28);
        show(n ? 'Es knabbert noch einmal.' : 'Es knabbert.');
        dip = 0.09;
        early = await play.next(0.16, ['pull', 'tap', 'stop']);
        dip = 0;
        early ??= await play.next(0.5 + Math.random() * 0.6, ['pull', 'tap', 'stop']);
      }
      if (early === 'stop') break;
      if (early) {
        noise.no();
        show('Zu früh. Das war nur geknabbert.');
        swim = 'off';
        if (await play.next(1, ['stop'])) break;
        swim = 'round';
        continue;
      }
      noise.bite();
      splash(drop.x, drop.z, 0.8);
      dip = 0.42;
      show('Weg ist er!', true);
      const now = await play.next(misses > 1 ? 2.4 : 1.25, ['pull', 'tap', 'stop']);
      dip = 0;
      if (now === 'stop') break;
      if (now) {
        caught = true;
        break;
      }
      misses += 1;
      swim = 'off';
      show('Der Keks ist weg, der Fisch auch. Kekse sind noch genug da.');
      if (await play.next(1.5, ['stop'])) break;
      swim = 'round';
    }
    if (!caught) {
      line.group.visible = false;
      child.give = 0;
      keep();
      return null;
    }
    // It comes out of the water in an arc and hangs in front of the child, a little surprised.
    play.show('');
    noise.jump();
    splash(drop.x, drop.z, 1.3);
    group.removeFromParent();
    line.group.visible = false;
    keep();
    const fish = model(one.id);
    fish.group.scale.setScalar(1);
    root.add(fish.group);
    const from = V(drop.x, one.at.y - 0.2, drop.z);
    const held = () => {
      const h = hand();
      return V(h.x + Math.sin(child.turn) * 0.16, h.y + 0.14, h.z + Math.cos(child.turn) * 0.16);
    };
    const facing = eye.want.yaw;
    await tween(0.95, (k) => {
      const to = held();
      fish.group.position.set(
        mix(from.x, to.x, soft(k)),
        mix(from.y, to.y, soft(k)) + Math.sin(k * Math.PI) * 0.9,
        mix(from.z, to.z, soft(k)),
      );
      fish.group.rotation.set(0, facing + 0.9 + (1 - k) * 5, 0);
      fish.live({ t: game.clock, wild: 1 });
    });
    return {
      body: fish,
      hold: held,
      turn: facing + 0.9,
      async leave() {
        noise.jump();
        const start = fish.group.position.clone();
        await tween(0.7, (k) => {
          fish.group.position.set(
            mix(start.x, one.at.x, k),
            mix(start.y, one.at.y - 0.4, k * k) + Math.sin(k * Math.PI) * 0.7,
            mix(start.z, one.at.z, k),
          );
          fish.group.rotation.x = k * 1.4;
          fish.live({ t: game.clock, wild: 1 });
        });
        fish.group.rotation.x = 0;
        splash(one.at.x, one.at.z, 1);
      },
    };
  }

  /** One does nothing at all, which is harder than it sounds. */
  async function still(one, play) {
    const child = you();
    const { group, live } = one.body;
    const { stars: hard } = rules.creatureOf(content, one.id);
    const way = goesBy(one.id);
    await stand(one.at, VIEWS.still);
    child.give = 1;
    play.show(card({ title: 'Nicht bewegen.', words: lesson }));
    await game.wait(0.5);
    const start = group.position.clone();
    const seconds = 3 + hard * 0.7;
    // Whoever is shy comes near, thinks about it, and comes again.
    const shy = hard > 1;
    const share = (s) =>
      !shy
        ? s / seconds
        : s < seconds * 0.55
          ? (s / (seconds * 0.55)) * 0.74
          : s < seconds * 0.8
            ? 0.74 - 0.3 * soft((s - seconds * 0.55) / (seconds * 0.25))
            : 0.44 + 0.56 * ((s - seconds * 0.8) / (seconds * 0.55));
    const all = shy ? seconds * 1.35 : seconds;
    const round = circling(start, onHand, 1.5);
    const path = (k) => {
      const goal = onHand();
      if (way === 'fly') return round(k);
      // Everybody else comes over the ground, and hops the last bit.
      const foot = V(mix(start.x, goal.x, Math.min(1, k / 0.8)), 0, mix(start.z, goal.z, Math.min(1, k / 0.8)));
      foot.y = Math.max(floor(foot.x, foot.z), mix(start.y, 0, Math.min(1, k / 0.25)));
      if (way === 'hop' || k > 0.8)
        foot.y +=
          k > 0.8
            ? (goal.y - foot.y) * soft((k - 0.8) / 0.2) + Math.sin(((k - 0.8) / 0.2) * Math.PI) * 0.25
            : Math.abs(Math.sin(k * 26)) * 0.22;
      return foot;
    };
    let last = start.clone();
    let [s, moved] = [0, null];
    const before = game.clock;
    play.next(1e9, ['tap', 'drag', 'keys', 'stop']).then((what) => (moved = what));
    let told = 0;
    while (s < all && !moved) {
      s = game.clock - before;
      const p = path(clamp(share(Math.min(all, s)), 0, 1));
      const [dx, dz] = [p.x - last.x, p.z - last.z];
      if (Math.hypot(dx, dz) > 0.002) group.rotation.y += wrap(Math.atan2(dx, dz) - group.rotation.y) * 0.3;
      last = p;
      group.position.copy(p);
      live({ t: game.clock, wild: 0.45, look: face() });
      if (told === 0 && s > all * 0.42) {
        told = 1;
        play.show(card({ title: shy ? 'Auch nicht mit den Zehen.' : 'Gleich.' }));
      }
      await game.wait(0);
    }
    if (moved) {
      noise.no();
      child.give = 0;
      play.show(card({ title: 'Du hast gewackelt.', words: 'Niemand ist böse. Nur wieder auf Abstand.' }));
      const from = group.position.clone();
      await tween(0.8, (k) => {
        group.position.lerpVectors(from, start, soft(k));
        group.position.y += Math.sin(k * Math.PI) * 0.35;
        live({ t: game.clock, wild: 1 });
      });
      await game.wait(1.1);
      return null;
    }
    noise.land();
    return {
      body: one.body,
      hold: onHand,
      turn: eye.want.yaw + 0.5,
      leave: () => leaves(one.body, way === 'fly', { home: one.at.turn === undefined ? null : start }),
    };
  }

  /** Somebody sings, and one whistles it back. Whoever can do that has to be looked at from close up. */
  async function sing(one, play) {
    const child = you();
    const { body } = one;
    const { group } = body;
    const { song } = rules.creatureOf(content, one.id);
    const { toneOf, hollow } = scoreOf(song);
    await stand(one.at, VIEWS.sing);
    const start = V(one.at.x, one.at.y, one.at.z);
    /** How crooked its head is, together with everything below it. */
    const tilt = { is: 0, until: 0 };
    let sits = true;
    const keep = play.each((t, dt) => {
      const crooked = game.clock < tilt.until ? 0.34 : 0;
      tilt.is += (crooked - tilt.is) * ease(9, dt);
      if (!sits) return;
      group.position.copy(start);
      group.rotation.set(
        0,
        group.rotation.y + wrap(towards(start, child.at) - group.rotation.y) * ease(6, dt),
        tilt.is,
      );
      body.live({ t, look: face() });
    });
    const knows = await singing(play, {
      song,
      words: text(rules.creatureOf(content, one.id)).song,
      lesson,
      sings: (key, seconds) => sings(one, key, seconds),
      whistles(key, seconds) {
        noise.whistle(key, { seconds, hollow });
        child.talk(0.2);
        const { x, y, z } = child.at;
        const [s, c] = [Math.sin(child.turn), Math.cos(child.turn)];
        hum({ x: x + s * 0.3, y: y + child.figure.height * 0.62, z: z + c * 0.3 }, toneOf(key));
      },
      wonders() {
        noise.no();
        tilt.until = game.clock + 1.6;
      },
      likes() {
        noise.yes();
        body.feel('happy', 1.4);
      },
    });
    if (!knows) {
      keep();
      group.rotation.z = 0;
      return null;
    }
    child.give = 1;
    play.show('');
    await game.wait(0.35);
    sits = false;
    group.rotation.z = 0;
    const flies = goesBy(one.id) === 'fly';
    const way = circling(start, onHand, 1);
    let last = start;
    noise.jump();
    await tween(flies ? 2.2 : 0.9, (k) => {
      const p = flies ? way(k) : start.clone().lerp(onHand(), soft(k));
      if (!flies) p.y += Math.sin(k * Math.PI) * 0.35;
      const [dx, dz] = [p.x - last.x, p.z - last.z];
      if (Math.hypot(dx, dz) > 0.002) group.rotation.y += wrap(Math.atan2(dx, dz) - group.rotation.y) * 0.3;
      last = p;
      group.position.copy(p);
      body.live({ t: game.clock, look: face() });
    });
    keep();
    noise.land();
    const { turn } = one.at;
    return {
      body,
      hold: onHand,
      turn: eye.want.yaw + 0.5,
      leave: () => leaves(body, flies, { ...(turn !== undefined && { away: turn + 0.3 }), home: start }),
    };
  }

  /** Somebody knocks from the inside, and wants to know whether one can count. */
  async function knock(one, play) {
    const child = you();
    const { stars: hard } = rules.creatureOf(content, one.id);
    const { lid } = one.at;
    await stand(one.at, VIEWS.knock);
    const stop = { act: 'stop', label: 'Aufhören', icon: 'shut', plain: true };
    let jolt = 0;
    const keep = play.each((t, dt) => {
      jolt = Math.max(0, jolt - dt * 4);
      one.body.jolt(1.1 * Math.sin(jolt * Math.PI));
    });
    const above = () => ({ x: one.at.x, y: one.at.y + 0.55, z: one.at.z });
    let slow = 1;
    for (let rounds = hard > 2 ? 2 : 1; rounds > 0; ) {
      const wanted = 2 + Math.floor(Math.random() * (hard + 1));
      for (let right = false; !right; ) {
        play.show(card({ title: 'Hör gut hin.', words: lesson, buttons: [stop] }));
        if (await play.next(lesson ? 2 : 0.6, ['stop'])) return (keep(), null);
        for (let n = 1; n <= wanted; n += 1) {
          if (window.spiel) window.knocks = n;
          raps(one);
          jolt = 1;
          word('klopf', above());
          if (await play.next(0.5 * slow, ['stop'])) return (keep(), null);
        }
        const ask = (n) =>
          play.show(
            card({
              title: n ? `${'Klopf '.repeat(n).trim()}` : 'Jetzt du.',
              buttons: [{ act: 'tap', label: 'Klopfen', icon: 'knock', main: true }, stop],
            }),
          );
        ask(0);
        let count = 0;
        for (;;) {
          const what = await play.next(count ? 1.15 : 60, ['tap', 'stop']);
          if (what === 'stop') return (keep(), null);
          if (!what) break;
          count += 1;
          child.knock();
          noise.back();
          if (count > wanted + 2) break;
          ask(Math.min(count, 7));
        }
        right = count === wanted;
        if (right) {
          noise.yes();
          jolt = 1;
        } else {
          play.show(
            card({
              title: 'Kurz ist es still.',
              words: `Dann klopft es noch einmal, langsamer. ${lid ? 'Hinter der Rinde' : 'Unten'} nimmt man es genau.`,
              buttons: [stop],
            }),
          );
          slow = Math.min(1.7, slow + 0.25);
          if (await play.next(1.6, ['stop'])) return (keep(), null);
        }
      }
      rounds -= 1;
      if (rounds) {
        play.show(card({ title: 'Das war erst die Vorrunde.', buttons: [stop] }));
        if (await play.next(1.3, ['stop'])) return (keep(), null);
      }
    }
    keep();
    play.show('');
    const guest = model(one.id);
    const { group } = guest;
    group.scale.setScalar(1);
    group.rotation.set(0, lid ? one.at.turn : eye.want.yaw, 0);
    root.add(group);
    noise[lid ? 'creak' : 'dig'](true);
    const { x, y, z, turn = 0 } = one.at;
    /** Out of the sand they come from below, and out of a hole from behind. k: how much of them is still in there. */
    const inside = (k) =>
      lid
        ? group.position.set(x - Math.sin(turn) * DEEP_IN * k, y + 0.02 * k, z - Math.cos(turn) * DEEP_IN * k)
        : group.position.set(x, y - 0.42 * k, z);
    await tween(0.8, (k) => {
      inside(1 - soft(Math.min(1, k * 1.3)));
      if (!lid) group.position.y += Math.sin(k * Math.PI) * 0.28;
      one.body.open(k);
      guest.live({ t: game.clock, wild: 0.8, look: face() });
    });
    return {
      body: guest,
      hold: () => V(x, y + 0.02, z),
      turn: eye.want.yaw,
      async leave() {
        noise[lid ? 'creak' : 'dig'](false);
        await tween(0.9, (k) => {
          const gone = soft(clamp(k * 1.6 - 0.6, 0, 1));
          inside(lid ? gone : gone * 1.19);
          if (lid) group.rotation.y += wrap(turn + Math.PI - group.rotation.y) * 0.14;
          else group.position.y += Math.sin(Math.min(1, k * 2) * Math.PI) * 0.2;
          guest.live({ t: game.clock, wild: 0.6 });
        });
        one.body.shut();
      },
    };
  }
  const PLAYS = { lure, still, knock, sing };
  const VIEWS = {
    lure: { stop: 1.3, wide: 0.75, high: 0.5, side: 0.95, pitch: 0.3 },
    still: { stop: 1.15, wide: 0.35, high: 0.6, side: 1.05, pitch: 0.18 },
    knock: { stop: 0.95, wide: 0.4, high: 0.4, side: 0.9, pitch: 0.34 },
    sing: { stop: 1.3, wide: 0.35, high: 0.55, side: 0.95, pitch: 0.12 },
  };

  /** Who it was: the picture, the name and what there is to know, and what comes of it. */
  async function meet(one, play, { body, hold, turn, leave }) {
    const child = you();
    const { id } = one;
    const { stars: worth, gives } = rules.creatureOf(content, id);
    const { news } = store.act({ do: 'coax', haunt: one.haunt, spot: one.spot });
    const { fresh } = news.find(({ what }) => what === 'creature');
    noise[fresh ? 'star' : 'reap']();
    child.feel(fresh ? 'amazed' : 'happy', 5);
    const keep = play.each((t, dt) => {
      const p = hold();
      body.group.position.copy(p);
      body.group.rotation.y += wrap(turn - body.group.rotation.y) * ease(6, dt);
      body.live({ t, wild: 0.35, look: face() });
    });
    const { name, note } = text(rules.creatureOf(content, id));
    game.stageTalk(() => {
      const [w, h] = stage.size;
      const p = hold();
      const tall = child.figure.height;
      const flat = h < 520;
      const round = (at, r, y) =>
        [0, 1, 2, 3].map((i) => [at.x + r * Math.sin(i * 1.571), at.y + y, at.z + r * Math.cos(i * 1.571)]);
      const points = [
        ...round(p, 0.42, -0.18),
        ...round(p, 0.42, 0.45),
        ...round(child.at, 0.36, tall * 0.42),
        ...round(child.at, 0.36, tall + 0.08),
      ];
      eye.show(points, V((p.x + child.at.x) / 2, (p.y + child.at.y + tall * 0.6) / 2, (p.z + child.at.z) / 2), {
        yaw: eye.want.yaw,
        pitch: 0.13,
        margins: [flat ? 12 : 60, 20, flat ? 14 : w < 700 ? 300 : 236],
        beside: flat ? 372 : 0,
        nearest: 2.3,
        pace: 3,
      });
    });
    const next = fresh
      ? `<p class="next">Wartet bei Okto am Südstrand auf ein Porträt. Es ist ${stars(worth)} wert.</p>`
      : `<p class="next">Ihr kennt euch schon. Das hier ist für dich:</p>${row(gives, { plus: '+' })}`;
    play.show(
      `<div class="offer is-guest">${animal(id)}<b>${name}</b><p>${note}</p>${next}</div><div class="deeds"><button type="button" class="main-button" data-do="bye"><span>Bis bald</span></button></div>`,
      { fresh },
    );
    if (!fresh) hud.tally(gives);
    if (!(await play.next(0.7, ['bye']))) await play.next(1e9, ['bye', 'tap', 'keys', 'stop']);
    keep();
    play.show('');
    child.wave(1.2);
    await leave();
    child.give = 0;
    body.group.removeFromParent();
  }
  async function begin(way, haunt, spot) {
    const one = [...here.values()].find((guest) => guest.haunt === haunt && guest.spot === Number(spot));
    if (!one || one.way !== way) return;
    if (!one.body) embody(one);
    star = one;
    const at = () => one.at;
    await chapter().play(look(at(), VIEWS[way]), async (play) => {
      const met = await PLAYS[way](one, play);
      if (met) await meet(one, play, met);
      you().give = 0;
      line.group.visible = false;
    });
    star = null;
    if (![...here.values()].includes(one)) one.body?.group.removeFromParent();
    else if (one.body && !one.body.group.parent) root.add(one.body.group);
    chapter().changed();
  }

  /* ---------------------------------------------------------------- what the island asks for */

  const offer = (one) => () => {
    const [label, icon] = DOES[one.way];
    return { buttons: [{ act: `${one.way}:${one.haunt}:${one.spot}`, label, icon, main: true }] };
  };
  const learn = (way) => (haunt, spot) => {
    const { seen } = store.self;
    lesson = seen.ways?.includes(way) ? '' : LEARN[way];
    if (lesson) seen.ways = [...(seen.ways ?? []), way];
    return begin(way, haunt, spot);
  };

  return {
    root,
    here,
    DO: { lure: learn('lure'), still: learn('still'), knock: learn('knock'), sing: learn('sing') },
    refresh,
    *things() {
      for (const one of here.values()) {
        const at = one.at.stand ?? one.at;
        const { x, y, z } = one.at;
        // At one's own door and between the beds there is something else to do as well.
        const shy = one.haunt === 'lamp' || one.haunt === 'garden';
        // What is on something has another floor below it than the one from where one reaches it.
        const hangs = one.at.turn !== undefined && one.way !== 'lure';
        yield {
          id: `guest ${one.key}`,
          x: at.x,
          z: at.z,
          r: one.way === 'lure' ? 1.7 : shy ? 1.5 : 2.4,
          stop: one.at.stand ? 0.3 : 1.1,
          lead: shy ? 0 : 0.3,
          top: y + (one.way === 'lure' ? 1.1 : 0.55) - floor(x, z),
          look: { x, y: y + 0.3, z },
          body: {
            x,
            z,
            r: one.way === 'lure' ? 1 : 0.6,
            // Whoever sits low among the leaves does not get in the way of what lies behind them.
            tall: shy ? 0.1 : !hangs ? 1.2 : one.way === 'still' ? 0.65 : 0.95,
            ...(hangs && { y: y - 0.3 }),
          },
          offer: offer(one),
        };
      }
    },
    leave() {
      line.group.visible = false;
      game.actors.you.give = 0;
    },
    move(t, dt) {
      const { at } = you();
      let built = false;
      for (const one of here.values()) {
        const far = Math.hypot(one.at.x - at.x, one.at.z - at.z);
        // One a time, so that nobody notices the building.
        if (!one.body && far < 32 && !built) {
          embody(one);
          built = true;
        }
        if (!one.body) continue;
        const seen = far < (one.way === 'sing' ? SMALL : SEEN);
        one.body.group.visible = seen;
        if (one !== star && seen) idle(one, t, dt, far);
      }
      flurry.move(dt, game.wind);
    },
  };
}
