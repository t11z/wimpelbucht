/*
 * What has been put up out of doors, in the picture: paths, pieces, their light after dark, and the pennants
 * between the masts. The rules count in whole metres (rules/outdoors); here they lie on real ground. All that
 * is close together is one mesh, and only the mesh in which something has changed is made anew.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { pennants } from '../bay.js';
import { BEND_GLSL, Kit, quality, SHARED, toon, world } from '../kit.js';
import { PLACES, smooth } from '../land.js';
import { MATTERS, outdoors } from '../packs/draw.js';
import { heightOf, isPlanted, lightsOf, liveOf, restOf, seatsAt, solidAt } from '../packs/planted.js';
import { yearOf } from '../season.js';
import { LIGHTS, LINKS, LIVE, MAKE, PAVE, TOP } from './pieces.js';
import { content, store } from './store.js';

/** One mesh covers a square of so many metres. */
const SIDE = 12;
/** Pieces are smaller in the picture than on their tiles, so they need not be as round. */
const FINE = 0.62;
/** How high a path lies, and how much faster one is on it. */
const PAVED = 0.055;
export const SWIFT = 1.2;
/** Pennants reach from one mast to the next if it is no further away than this. */
const LINE = 11;
const SPREAD = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] };
/** What of all pieces around there is one mesh, by what it is made of, with its material. climate: as in outdoors(). */
const layers = new Map();
function layersOf(climate) {
  if (!layers.has(climate)) {
    // Leaves sway in the wind and turn with the seasons, like those of all bushes.
    const green = toon({ wave: 0.3, veil: true, leaf: true, snow: true, uniforms: yearOf(climate) });
    layers.set(climate, { pave: SHARED, green, ...outdoors(climate) });
  }
  return layers.get(climate);
}
/** What one bumps into, in the frame of the piece: circles [x, z, r] and boxes [x, z, half its width, half its depth]. */
const SOLID = {
  lantern: { round: [[0, 0, 0.14]] },
  stump: { round: [[0, 0, 0.34]] },
  bench: { square: [[0, -0.03, 0.8, 0.3]] },
  table: {
    round: [
      [0, 0, 0.52],
      [-0.79, 0.12, 0.2],
      [0.79, -0.1, 0.2],
    ],
  },
  chair: { square: [[0, -0.02, 0.84, 0.42]] },
  tub: { round: [[0, 0, 0.36]] },
  mast: { round: [[0, 0, 0.14]] },
  pinwheel: { round: [[0, 0, 0.12]] },
  birdbath: { round: [[0, 0, 0.32]] },
  firebowl: { round: [[0, 0, 0.44]] },
  fountain: { round: [[0, 0, 1.42]] },
  castle: { round: [[0, 0, 0.42]] },
  snowman: { round: [[0, 0, 0.36]] },
  maypole: { round: [[0, 0, 0.16]] },
  lampion: { round: [[0, 0, 0.1]] },
  kite: { round: [[0, 0, 0.16]] },
  startree: { round: [[0, 0, 0.5]] },
};
/** Where one sits down: x and z in the frame of the piece. */
const SEATS = {
  bench: [
    [-0.36, 0.05],
    [0.36, 0.05],
  ],
  chair: [
    [-0.36, 0.06],
    [0.36, 0.06],
  ],
  stump: [[0, 0.03]],
  table: [
    [-0.79, 0.12, Math.PI / 2],
    [0.79, -0.1, -Math.PI / 2],
  ],
};
/** How high one sits there. */
const HIGH = { bench: 0.49, chair: 0.5, stump: 0.44, table: 0.48 };

const { metre, placeOf } = rules;
/** The square whose mesh something belongs to. */
const chunkOf = ({ x, z }) => metre(Math.floor(x / SIDE), Math.floor(z / SIDE));
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const QUARTER = Math.PI / 2;
const FULL = new THREE.Vector3(1, 1, 1);
/** From the frame of a piece that has been turned by quarters into the island's. */
const turned = (turn, x, z) =>
  [
    [x, z],
    [z, -x],
    [-x, -z],
    [-z, x],
  ][turn];

/* ------------------------------------------------------------------ shapes */

/** Whatever the game can put up itself, as kits by what they are made of. */
function own(make, look) {
  const kit = new Kit();
  kit.green = new Kit();
  make(kit, look);
  return new Map([
    ['plain', kit],
    ['green', kit.green],
  ]);
}
const shapes = new Map();
/** A shape is made once: a geometry for each of the layers in which there is something of it, as [layer, geometry]. */
function shapeOf(kind, what, look) {
  const key = `${kind} ${what} ${JSON.stringify(look)}`;
  let shape = shapes.get(key);
  if (!shape) {
    const { detail } = quality;
    quality.detail = detail * FINE;
    const kits = kind === 'pave' ? own(PAVE[what], look) : isPlanted(what) ? restOf(what, look) : own(MAKE[what], look);
    quality.detail = detail;
    shape = [...kits].flatMap(([layer, kit]) => (kit.parts.length ? [[layer, kit.geometry()]] : []));
    shapes.set(key, shape);
  }
  return shape;
}

const NAMES = [
  ['position', 3],
  ['normal', 3],
  ['tone', 3],
  ['shade', 3],
  ['fx', 2],
];
/** Up to here a piece gives way so that all of its foot is on the ground, from there on it stands level. Metres. */
const [FOOT, KNEE] = [0.06, 0.6];
/**
 * Pours shapes into one mesh. Each: { geometry, x, z, turn, y, high }. With a height y it stands level, but its foot
 * is on the ground everywhere, also on a slope; what is as low as a blanket lies on it. Without a height it follows
 * the ground all the way up. high: how high the whole piece is. rooted: it has to know where its foot is, so that the wind
 * only moves what is above that.
 */
function pour(list, ground, { at: [ox, oy, oz] = [0, 0, 0], rooted = false } = {}) {
  let count = 0;
  let indices = 0;
  for (const { geometry } of list) {
    count += geometry.attributes.position.count;
    indices += geometry.index.count;
  }
  const arrays = NAMES.map(([, size]) => new Float32Array(count * size));
  const index = new Uint32Array(indices);
  const feet = new Float32Array(rooted ? count : 0);
  let [v, n] = [0, 0];
  for (const { geometry, x, z, turn = 0, y = null, high = 1 } of list) {
    const firm = y === null || high < 0.45;
    const { position: p, normal: q } = geometry.attributes;
    const [c, s] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ][turn];
    const [to, up] = arrays;
    for (let i = 0; i < p.count; i += 1) {
      const [a, h, b] = [p.array[i * 3], p.array[i * 3 + 1], p.array[i * 3 + 2]];
      const [wx, wz] = [x + a * c + b * s, z - a * s + b * c];
      const k = (v + i) * 3;
      to[k] = wx - ox;
      const under = ground(wx, wz);
      to[k + 1] = h + (firm ? under : y + (under - y) * (1 - smooth(FOOT, KNEE, h))) - oy;
      to[k + 2] = wz - oz;
      if (rooted) feet[v + i] = (firm ? under : y) - oy;
      const [na, nb] = [q.array[i * 3], q.array[i * 3 + 2]];
      up[k] = na * c + nb * s;
      up[k + 1] = q.array[i * 3 + 1];
      up[k + 2] = -na * s + nb * c;
    }
    for (let i = 2; i < NAMES.length; i += 1) arrays[i].set(geometry.attributes[NAMES[i][0]].array, v * NAMES[i][1]);
    const from = geometry.index.array;
    for (let i = 0; i < from.length; i += 1) index[n + i] = from[i] + v;
    v += p.count;
    n += from.length;
  }
  const out = new THREE.BufferGeometry();
  NAMES.forEach(([name, size], i) => out.setAttribute(name, new THREE.BufferAttribute(arrays[i], size)));
  if (rooted) out.setAttribute('foot', new THREE.BufferAttribute(feet, 1));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}
const drop = (group) => {
  group?.removeFromParent();
  group?.traverse((o) => o.geometry?.dispose());
};

/** Pools of light on the ground. x is 1 in the middle of a pool and 0 at its rim, y is 1 for a fire. */
const uFire = { value: 0 };
const GLOW = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -6,
  uniforms: { ...world, uFire },
  vertexShader: `${BEND_GLSL} attribute vec2 share; varying vec2 vShare;
    void main() { vShare = share; gl_Position = projectionMatrix * viewMatrix * vec4(bend((modelMatrix * vec4(position, 1.0)).xyz), 1.0); }`,
  fragmentShader: `uniform float uLampOn; uniform float uFire; varying vec2 vShare;
    void main() { float a = smoothstep(0.0, 0.62, vShare.x) * mix(uLampOn, uFire, vShare.y); gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.46, 0.18), vShare.y), a * mix(0.2, 0.3, vShare.y)); }`,
});

/* ------------------------------------------------------------------ the yard of an island */

export class Yard {
  /** All that stands or lies here, by its key: 'p x,z' for pieces, 'w x,z' for paving. */
  ones = new Map();
  chunks = new Map();
  /** Pieces on their way into the picture. */
  loose = new Map();
  live = new Map();
  /** Metres that are taken, and those that are paved. */
  full = new Set();
  paths = new Set();
  gates = new Set();
  /** What somebody holds in their hand, and so it stands nowhere. */
  held = null;
  power = 0;
  /** How much the pennants flutter because somebody has pulled at them, and how far they have got with it. */
  flap = 0;
  beat = 0;

  /** at: where the island lies in the world. Everything here is in its own metres. */
  constructor(game, { id, height, terrain, parent, at = [0, 0] }) {
    const { climate } = content.islands[id];
    Object.assign(this, { game, id, terrain, at, climate, layers: layersOf(climate) });
    this.high = (x, z) => height(x + at[0], z + at[1]);
    this.root = new THREE.Group();
    this.root.position.set(at[0], 0, at[1]);
    parent.add(this.root);
    // Whoever walks on a path is a little higher and a little faster.
    const bare = terrain.height;
    terrain.height = (x, z) => bare(x, z) + (this.isPaved(x, z) ? PAVED : 0);
    terrain.swift = (x, z) => (this.isPaved(x, z) ? SWIFT : 1);
  }
  get state() {
    return store.world.islands[this.id].outdoors;
  }
  isPaved(x, z) {
    return this.paths.has(metre(Math.floor(x - this.at[0]), Math.floor(z - this.at[1])));
  }
  /** Does something lie or stand within r of this place? For the grass that has to make room. */
  covers(x, z, r) {
    const [u, v] = [x - this.at[0], z - this.at[1]];
    for (let i = Math.floor(u - r); i <= Math.floor(u + r); i += 1)
      for (let k = Math.floor(v - r); k <= Math.floor(v + r); k += 1)
        if (this.full.has(metre(i, k)) || this.paths.has(metre(i, k))) return true;
    return false;
  }

  corners = new Map();
  corner(i, k) {
    const key = i * 8192 + k;
    let h = this.corners.get(key);
    if (h === undefined) this.corners.set(key, (h = this.high(i, k)));
    return h;
  }
  /** The height of the ground, straight between the corners of each metre. */
  ground = (x, z) => {
    const [i, k] = [Math.floor(x), Math.floor(z)];
    const [u, v] = [x - i, z - k];
    return (
      (this.corner(i, k) * (1 - u) + this.corner(i + 1, k) * u) * (1 - v) +
      (this.corner(i, k + 1) * (1 - u) + this.corner(i + 1, k + 1) * u) * v
    );
  };

  /** Everything about one piece that decides what it looks like and where. */
  piece(key, { what, turn, tone, flower, off = false }) {
    const about = rules.pieceOf(content, what);
    const [x, z] = placeOf(key);
    const [w, d] = turn % 2 ? [about.size[1], about.size[0]] : about.size;
    return {
      key: `p ${key}`,
      place: key,
      kind: 'piece',
      what,
      turn,
      tone,
      flower,
      off,
      size: [w, d],
      x: x + w / 2,
      z: z + d / 2,
      metres: rules.metresOf(about, turn, x, z),
    };
  }
  /** Where a piece stands level: a little above the middle of the ground below it, so that nothing drowns. */
  level({ x, z, size: [w, d] }) {
    const [a, b] = [w / 2 - 0.15, d / 2 - 0.15];
    const all = [
      [0, 0],
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ].map(([u, v]) => this.ground(x + u, z + v));
    const mean = all.reduce((sum, h) => sum + h, 0) / all.length;
    return mean + (Math.max(...all) - mean) * 0.35;
  }
  /** How high something reaches above the ground it stands on. */
  tall(one) {
    one.high ??= isPlanted(one.what)
      ? heightOf(one.what)
      : Math.max(
          ...shapeOf('piece', one.what, this.lookOf(one)).map(
            ([, geometry]) => (geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox)).max.y,
          ),
        );
    return one.high;
  }
  /** The look of a piece as pieces.js wants it, or planted.js if it has come with a pack. */
  lookOf(one) {
    const { what, tone, flower, off } = one;
    if (isPlanted(what)) return { tone, off };
    if (LINKS.has(what)) return { tone, sides: one.sides ?? {}, ...(one.gate ? { gate: one.gate } : {}) };
    if (what === 'tub') return { tone, flower: flower ? rules.flowerOf(content, flower) : null };
    if (what === 'mast') return { tone, alone: one.alone ?? true };
    if (off) return { tone, frozen: this.frozen, off };
    return { tone, frozen: this.frozen };
  }

  /* ---------------------------------------------------------------- looking at the world again */

  /** still: nothing of it is seen to happen. from: pieces that have been held already, so they do not pop up. */
  refresh(still = false, { from = [] } = {}) {
    const { pieces, paving } = this.state;
    const { season, weather } = rules.skyOver(content, store.world, this.id);
    this.frozen = season === 'winter';
    this.wet = ['rain', 'snow'].includes(weather);
    const next = new Map();
    const links = new Map();
    this.full.clear();
    this.paths = new Set(Object.keys(paving));
    for (const [key, about] of Object.entries(pieces)) {
      const one = this.piece(key, about);
      next.set(one.key, one);
      for (const [x, z] of one.metres) this.full.add(metre(x, z));
      if (LINKS.has(one.what)) links.set(key, one);
    }
    // Fences reach out to their neighbours, and open where a path runs through.
    this.gates.clear();
    for (const [key] of links) if (this.paths.has(key)) this.gates.add(key);
    for (const [key, one] of links) {
      const [x, z] = placeOf(key);
      const beside = (side) => links.get(metre(x + SPREAD[side][0], z + SPREAD[side][1]));
      one.sides = Object.fromEntries(
        Object.keys(SPREAD).flatMap((side) => (beside(side)?.what === one.what ? [[side, true]] : [])),
      );
      if (!this.gates.has(key)) continue;
      const along = one.sides.e || one.sides.w ? 'x' : one.sides.n || one.sides.s ? 'z' : one.turn % 2 ? 'z' : 'x';
      const goesOn = (side) =>
        Boolean(one.sides[side]) && this.gates.has(metre(x + SPREAD[side][0], z + SPREAD[side][1]));
      one.gate = { along, ends: along === 'x' ? [!goesOn('w'), !goesOn('e')] : [!goesOn('n'), !goesOn('s')] };
    }
    const lines = this.lines([...next.values()].filter(({ what }) => what === 'mast'));
    for (const [key, what] of Object.entries(paving)) next.set(`w ${key}`, this.paved(key, what, paving));
    for (const one of next.values())
      one.sign = one.kind === 'pave' ? one.look : `${one.turn} ${JSON.stringify(this.lookOf(one))}`;

    const stale = new Set();
    for (const [key, one] of this.ones) {
      const now = next.get(key);
      if (now && now.sign === one.sign && now.what === one.what) continue;
      stale.add(chunkOf(one));
      if (now?.what === one.what) continue;
      this.unlive(key);
      drop(this.loose.get(key)?.group);
      this.loose.delete(key);
    }
    for (const [key, one] of next) {
      const before = this.ones.get(key);
      if (before && before.sign === one.sign && before.what === one.what) continue;
      stale.add(chunkOf(one));
      if (one.kind !== 'piece' || still || (before && before.what === one.what && before.turn === one.turn)) continue;
      this.pop(one, before || from.includes(one.place) ? 0.55 : 0);
    }
    this.ones = next;
    this.sort();
    for (const key of stale) this.build(key);
    for (const one of next.values()) if (one.kind === 'piece') this.enliven(one);
    this.string(lines);
    this.shine();
    this.settle();
    return this;
  }
  sort() {
    this.members = new Map();
    for (const one of this.ones.values()) {
      const key = chunkOf(one);
      if (!this.members.has(key)) this.members.set(key, []);
      this.members.get(key).push(one);
    }
  }

  /** One metre of paving. Boards lie across the way it runs, and the longer way counts. */
  paved(key, what, paving) {
    const [x, z] = placeOf(key);
    const same = (i, k) => paving[metre(i, k)] === what;
    const run = (dx, dz) => {
      let n = 0;
      for (const s of [-1, 1]) for (let i = 1; i < 7 && same(x + s * i * dx, z + s * i * dz); i += 1) n += 1;
      return n;
    };
    const look = { seed: 11 + ((((x * 5 + z * 3) % 8) + 8) % 8) * 97 };
    if (what === 'boards') look.along = run(1, 0) > run(0, 1) ? 'x' : 'z';
    if (what === 'bricks')
      look.sides = Object.fromEntries(
        Object.entries(SPREAD).flatMap(([side, [i, k]]) => (same(x + i, z + k) ? [[side, true]] : [])),
      );
    return {
      key: `w ${key}`,
      kind: 'pave',
      what,
      shape: look,
      look: `${what} ${JSON.stringify(look)}`,
      x: x + 0.5,
      z: z + 0.5,
    };
  }

  /** The parts of one thing for pour(), each with its layer. */
  parts(one) {
    if (one.kind === 'pave')
      return shapeOf('pave', one.what, one.shape).map(([, geometry]) => ({
        layer: 'pave',
        geometry,
        x: one.x - 0.5,
        z: one.z - 0.5,
      }));
    const linked = LINKS.has(one.what);
    // A fence without neighbours stands as it was put there. With neighbours it follows them.
    const turn = linked && (one.gate || Object.keys(one.sides ?? {}).length) ? 0 : one.turn;
    const at = { x: one.x, z: one.z, turn, y: linked ? null : this.level(one), high: linked ? 1 : this.tall(one) };
    return shapeOf('piece', one.what, this.lookOf(one)).map(([layer, geometry]) => ({ layer, geometry, ...at }));
  }
  /** All of these as one mesh of this layer. at: its origin. */
  poured(layer, list, ground, at) {
    const mesh = new THREE.Mesh(pour(list, ground, { at, rooted: layer in MATTERS }), this.layers[layer]);
    mesh.castShadow = layer !== 'pave';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
  /** Makes the mesh of one square anew. */
  build(key) {
    const old = this.chunks.get(key);
    for (const mesh of old?.meshes ?? []) drop(mesh);
    this.chunks.delete(key);
    const list = (this.members.get(key) ?? [])
      .filter((one) => !this.loose.has(one.key) && one.key !== this.held)
      .flatMap((one) => this.parts(one));
    if (!list.length) return;
    const meshes = Object.keys(this.layers).flatMap((layer) => {
      const some = list.filter((part) => part.layer === layer);
      return some.length ? [this.poured(layer, some, this.ground)] : [];
    });
    this.root.add(...meshes);
    const [i, k] = placeOf(key);
    this.chunks.set(key, { meshes, x: (i + 0.5) * SIDE, z: (k + 0.5) * SIDE });
  }

  /** A piece on its own, with its origin where it stands on the ground. */
  single(one) {
    const at = [one.x, LINKS.has(one.what) ? this.ground(one.x, one.z) : this.level(one), one.z];
    const group = new THREE.Group();
    for (const part of this.parts(one)) group.add(this.poured(part.layer, [part], this.ground, at));
    group.position.set(...at);
    return group;
  }
  pop(one, k) {
    drop(this.loose.get(one.key)?.group);
    const group = this.single(one);
    this.root.add(group);
    this.loose.set(one.key, { group, k, one });
  }

  /** Takes a piece out of the picture while somebody holds it, or puts it back with null. */
  hold(place) {
    const before = this.held;
    this.held = place === null ? null : `p ${place}`;
    for (const key of [before, this.held]) {
      const one = key && this.ones.get(key);
      if (!one) continue;
      this.build(chunkOf(one));
      const live = this.live.get(key);
      if (live) live.group.visible = key !== this.held;
    }
  }

  /**
   * Takes a piece out of the common mesh, so that it can move by itself. names: the parts it comes apart into, each of
   * which becomes a group. All of them have their origin where the piece stands.
   */
  loosen(one, names = ['']) {
    this.fasten(one.key);
    const group = new THREE.Group();
    const [level, high] = [this.level(one), this.tall(one)];
    const under = (u, v) => {
      const [dx, dz] = turned(one.turn, u, v);
      return this.ground(one.x + dx, one.z + dz) - level;
    };
    const parts = names.map((part) => {
      const pivot = new THREE.Group();
      for (const [layer, geometry] of shapeOf('piece', one.what, { ...this.lookOf(one), ...(part && { part }) }))
        pivot.add(this.poured(layer, [{ geometry, x: 0, z: 0, y: 0, high }], under));
      group.add(pivot);
      return pivot;
    });
    group.position.set(one.x, level, one.z);
    group.rotation.y = one.turn * QUARTER;
    drop(this.loose.get(one.key)?.group);
    this.root.add(group);
    this.loose.set(one.key, { group, k: 1, one, kept: true });
    this.build(chunkOf(one));
    return parts;
  }
  /** Puts it back. */
  fasten(key) {
    const one = this.loose.get(key);
    if (!one?.kept) return;
    drop(one.group);
    this.loose.delete(key);
    this.build(chunkOf(one.one));
  }
  /** Lets a piece spring, as if somebody had bumped into it. */
  nudge(one, k = 0.6) {
    if (this.loose.has(one.key)) return;
    this.pop(one, k);
    this.build(chunkOf(one));
  }

  /* ---------------------------------------------------------------- what moves and what shines */

  /** What of a piece moves by itself, as { group, move }, in its own frame. Most of them just stand there. */
  lively(one) {
    return isPlanted(one.what) ? liveOf(one.what, this.lookOf(one), this.climate) : LIVE[one.what]?.(one.tone);
  }
  enliven(one) {
    const sign = `${one.tone} ${one.turn} ${one.off}`;
    if (this.live.get(one.key)?.sign === sign) return;
    this.unlive(one.key);
    const live = this.lively(one);
    if (!live) return;
    live.group.position.set(one.x, this.level(one), one.z);
    live.group.rotation.y = one.turn * QUARTER;
    this.root.add(live.group);
    const seats = isPlanted(one.what) ? this.seatsOn(one, live) : [];
    this.live.set(one.key, { ...live, one, sign, seats, move: (...args) => live.move(...args), group: live.group });
  }
  unlive(key) {
    // Whoever swings there right now gets off, see swinging.js.
    for (const seat of this.live.get(key)?.seats ?? [])
      Object.assign(seat, { gone: true, move: null, holds: null, ...seat.rest });
    drop(this.live.get(key)?.group);
    this.live.delete(key);
  }

  /** Which masts are tied to each other: neighbours that have no other mast in between. */
  lines(masts) {
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const out = [];
    masts.forEach((a, i) =>
      masts.slice(i + 1).forEach((b) => {
        const d = far(a, b);
        if (d > LINE || d < 1.5 || masts.some((c) => c !== a && c !== b && Math.max(far(a, c), far(b, c)) < d - 0.01))
          return;
        out.push([a, b]);
        a.alone = false;
        b.alone = false;
      }),
    );
    return out;
  }
  string(lines) {
    const sign = lines.map(([a, b]) => `${a.place} ${b.place}`).join('|');
    if (sign === this.strung) return;
    this.strung = sign;
    drop(this.cords?.group);
    this.cords = null;
    if (!lines.length) return;
    const top = (one) => [one.x, this.level(one) + TOP, one.z];
    this.cords = pennants(
      lines.map(([a, b]) => ({ from: top(a), to: top(b), sag: 0.14 + 0.055 * Math.hypot(a.x - b.x, a.z - b.z) })),
    );
    this.root.add(this.cords.group);
  }

  /** The pools of light on the ground. Only one of all the lamps on the page can follow somebody around. */
  shine() {
    this.places = null;
    this.lights = [...this.ones.values()].flatMap((one) => {
      if (one.kind !== 'piece' || one.off) return [];
      const all = isPlanted(one.what) ? lightsOf(one.what) : LIGHTS[one.what] ? [LIGHTS[one.what]] : [];
      return all.map(({ at, reach, burns = false }) => {
        const [dx, dz] = turned(one.turn, at[0], at[2]);
        return { key: one.key, x: one.x + dx, y: this.level(one) + at[1], z: one.z + dz, reach, burns };
      });
    });
    const sign = this.lights.map(({ key, x, z }) => `${key} ${x} ${z}`).join('|');
    if (sign === this.shone) return;
    this.shone = sign;
    drop(this.pools);
    this.pools = null;
    if (!this.lights.length) return;
    const [rings, parts] = [5, 26];
    const position = [];
    const share = [];
    const index = [];
    for (const { x, z, reach, burns } of this.lights) {
      const start = position.length / 3;
      for (let r = 0; r <= rings; r += 1)
        for (let i = 0; i < parts; i += 1) {
          const a = (i / parts) * Math.PI * 2;
          const far = (r / rings) * reach * 0.94;
          const [px, pz] = [x + Math.sin(a) * far, z + Math.cos(a) * far];
          position.push(px, this.ground(px, pz) + 0.075, pz);
          share.push(1 - r / rings, burns ? 1 : 0);
          if (r === rings) continue;
          const [p, q] = [start + r * parts + i, start + r * parts + ((i + 1) % parts)];
          index.push(p, p + parts, q, q, p + parts, q + parts);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('share', new THREE.Float32BufferAttribute(share, 2));
    geometry.setIndex(index);
    this.pools = new THREE.Mesh(geometry, GLOW);
    this.pools.frustumCulled = false;
    this.pools.renderOrder = 4;
    this.root.add(this.pools);
  }

  /* ---------------------------------------------------------------- what one bumps into, and where one sits */

  settle() {
    const [circles, boxes, bars] = [[], [], []];
    const [ox, oz] = this.at;
    for (const one of this.ones.values()) {
      if (one.kind !== 'piece' || one.key === this.held) continue;
      const place = { x: one.x + ox, z: one.z + oz, turn: 0 };
      if (LINKS.has(one.what)) {
        if (one.gate) continue;
        const thick = one.what === 'hedge' ? 0.4 : 0.08;
        const [x, z] = placeOf(one.place);
        const ways = Object.keys(one.sides);
        if (one.what === 'hedge') circles.push({ ...place, r: 0.42 });
        else if (one.what === 'rope' || ways.length) circles.push({ ...place, r: 0.1 });
        for (const side of ways.length || one.what !== 'fence' ? ways : one.turn % 2 ? ['n', 's'] : ['e', 'w']) {
          const [dx, dz] = SPREAD[side];
          // Beside a gate there is more room than one sees, so that nobody gets caught.
          const long = this.gates.has(metre(x + dx, z + dz)) ? 0.09 : 0.25;
          boxes.push({ place, x: dx * long, z: dz * long, w: dx ? long : thick, d: dz ? long : thick });
        }
        continue;
      }
      if (isPlanted(one.what)) {
        const solid = solidAt(one.what, { ...place, y: this.level(one), turn: one.turn * QUARTER });
        circles.push(...solid.circles);
        boxes.push(...solid.boxes);
        bars.push(...solid.bars);
        continue;
      }
      const { round = [], square = [] } = SOLID[one.what];
      for (const [x, z, r] of round) {
        const [dx, dz] = turned(one.turn, x, z);
        circles.push({ x: place.x + dx, z: place.z + dz, r });
      }
      for (const [x, z, w, d] of square) boxes.push({ place: { ...place, turn: one.turn * QUARTER }, x, z, w, d });
    }
    this.solid = { circles, boxes, bars };
    this.terrain.put('yard', this.solid);
    this.game.shore?.plants?.part?.((x, z, r) => this.covers(x, z, r));
  }
  /** A place for somebody who usually stands where now something else is. */
  aside(place, r = 0.36) {
    const { terrain, solid } = this;
    const inYard = (x, z) =>
      solid.circles.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r) ||
      solid.boxes.some((b) => {
        const [lx, lz] = [x - b.place.x, z - b.place.z];
        const [s, c] = [Math.sin(b.place.turn), Math.cos(b.place.turn)];
        return Math.abs(lx * c - lz * s - b.x) < b.w + r && Math.abs(lx * s + lz * c - b.z) < b.d + r;
      });
    if (!inYard(place.x, place.z)) return place;
    for (let far = 0.3; far < 4; far += 0.3)
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const [x, z] = [place.x + Math.sin(a) * far, place.z + Math.cos(a) * far];
        if (!inYard(x, z) && terrain.free(x, z, r)) return { ...place, x, z };
      }
    return place;
  }
  /** The seats of a piece that has come with a pack. live: what of it moves, if anything does. */
  seatsOn(one, live = null) {
    const [ox, oz] = this.at;
    const level = this.level(one);
    const on = ([u, v, w]) => {
      const [dx, dz] = turned(one.turn, u, w);
      return { x: one.x + dx + ox, y: level + v, z: one.z + dz + oz };
    };
    return seatsAt(one.what, { name: one.place, on, turn: one.turn * QUARTER, live });
  }
  /** Everything one can sit on: { key, what, x, z, face }, in the coordinates of the world. */
  get seats() {
    const [ox, oz] = this.at;
    this.places ??= [...this.ones.values()].flatMap((one) => {
      if (one.kind !== 'piece') return [];
      // Whoever swings keeps their swing, whatever else is put up around it.
      if (isPlanted(one.what)) return this.live.get(one.key)?.seats ?? this.seatsOn(one);
      return (SEATS[one.what] ?? []).map(([x, z, turn = 0], n) => {
        const [dx, dz] = turned(one.turn, x, z);
        return {
          key: `${one.place}/${n}`,
          what: one.what,
          x: one.x + dx + ox,
          z: one.z + dz + oz,
          face: one.turn * QUARTER + turn,
          y: this.level(one) + HIGH[one.what],
          middle: { x: one.x + ox, z: one.z + oz },
        };
      });
    });
    return this.places;
  }
  /** A fire that burns near this place, or null. */
  fireBy({ x, z }, far = 3.2) {
    const [ox, oz] = this.at;
    const one = this.wet
      ? null
      : (this.lights ?? []).find((light) => light.burns && Math.hypot(light.x + ox - x, light.z + oz - z) < far);
    return one ? { x: one.x + ox, z: one.z + oz } : null;
  }

  /* ---------------------------------------------------------------- every picture */

  /** at: where one is looking. */
  move(t, dt, at, eye, wind) {
    const { game } = this;
    const [x, z] = [at.x - this.at[0], at.z - this.at[1]];
    const { seen } = game.eye;
    const inSight = (px, pz, r) => {
      const far = Math.hypot(px - x, pz - z);
      return (
        far < r + 14 ||
        (far < 104 &&
          [
            [0, 0],
            [-r, -r],
            [r, -r],
            [r, r],
            [-r, r],
          ].some(([u, v]) => seen(px + u + this.at[0], pz + v + this.at[1])))
      );
    };
    for (const { meshes, x: cx, z: cz } of this.chunks.values()) {
      const visible = inSight(cx, cz, SIDE / 2);
      for (const mesh of meshes) mesh.visible = visible;
    }
    for (const [key, one] of this.loose) {
      if (one.kept) continue;
      one.k = Math.min(1, one.k + dt * 3.4);
      const k = Math.max(0.02, back(one.k));
      one.group.scale.set(0.5 + 0.5 * k, k, 0.5 + 0.5 * k);
      if (one.k < 1) continue;
      drop(one.group);
      this.loose.delete(key);
      this.build(chunkOf(one.one));
    }
    const dusk = game.shore?.dusk ?? 0;
    const { wet } = this;
    const { you } = game.actors;
    this.power += Math.max(-dt * 0.5, Math.min(dt * 0.5, (dusk > 0.42 && !wet ? 1 : 0) - this.power));
    uFire.value = this.power * (0.86 + 0.09 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.1));
    if (this.pools) this.pools.visible = world.uLampOn.value > 0.01 || this.power > 0.01;
    for (const [key, { one, group, move, seats = [] }] of this.live) {
      const near = inSight(one.x, one.z, 1) && Math.hypot(one.x - x, one.z - z) < 60;
      group.visible = near && key !== this.held;
      // It grows together with what it hangs from.
      group.scale.copy(this.loose.get(key)?.group.scale ?? FULL);
      for (const { swing } of seats) swing?.rests(dt);
      if (group.visible)
        move(t, dt, {
          wind,
          dusk,
          wet,
          frozen: this.frozen,
          near: you ? Math.hypot(you.at.x - one.x - this.at[0], you.at.z - one.z - this.at[1]) : 99,
          eyes: you?.at ?? null,
        });
    }
    this.flap = Math.max(0, this.flap - dt * 0.4);
    this.beat += dt * (1.2 + 5 * this.flap);
    this.cords?.move(this.beat, wind + this.flap * 1.2);
    if (game.outside) this.lend(x, z);
  }
  /** The lamp of the lighthouse burns for the nearest lantern while nobody is near the tower. */
  lend(x, z) {
    const atTower = Math.hypot(x + this.at[0] - PLACES.tower.x, z + this.at[1] - PLACES.tower.z) < 20;
    let best = null;
    for (const one of atTower ? [] : (this.lights ?? [])) {
      const far = Math.hypot(one.x - x, one.z - z);
      if (far < 26 && (!best || far < best.far)) best = { one, far };
    }
    const next = best?.one ?? null;
    if (next?.key === this.lit?.key && next?.x === this.lit?.x) return;
    this.lit = next;
    this.game.shore.spare?.(next && { x: next.x + this.at[0], y: next.y, z: next.z + this.at[1], reach: next.reach });
  }
}
