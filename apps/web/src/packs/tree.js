/*
 * An island that is a tree: a meadow at its foot, a trunk as wide as a house, stairs that wind up around it, and decks on
 * its branches with bridges to them. What it is like to walk on is counted in the package, for the check as well as for the
 * game. Here it is drawn. The crown and whatever else grows on it are things of the pack.
 */
import { around, barkAt, branchesOf, footingOf, NET, rootOf, treadsOf, trunkAt } from '@wimpelbucht/packs/ground';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { grid, ink, Kit, limb, OPEN, slab, sweep, toon } from '../kit.js';
import { field } from './meadow.js';
import { bridgeOf, deckOf, GAP, railings, woodOf } from './planks.js';

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** A place around the trunk that is so high above the water. */
const point = (turn, far, y) => {
  const [x, z] = around(turn, far);
  return [x, y, z];
};

/* ------------------------------------------------------------------ the trunk */

/** Bark is drawn with few strokes: pointed at both ends, and longer than anybody is tall. */
const barked = (place, [light, dark]) =>
  toon({
    veil: true,
    snow: true,
    uniforms: {
      uTrunk: { value: new THREE.Vector2(place.x, place.z) },
      uGroove: { value: ink(light) },
      uGrooveDark: { value: ink(dark) },
    },
    tones: {
      key: 'bark',
      head: /* glsl */ `
        uniform vec2 uTrunk; uniform vec3 uGroove; uniform vec3 uGrooveDark;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      body: /* glsl */ `
        vec2 to = vWorld.xz - uTrunk;
        float turn = atan(to.x, to.y) / 6.2831853;
        float groove = 0.0;
        for (int n = 0; n < 2; n++) {
          float many = n == 0 ? 31.0 : 19.0; float high = n == 0 ? 2.1 : 3.4;
          float across = turn * many + 0.30 * sin(vWorld.y * 0.55 + float(n) * 2.0) + 0.12 * sin(vWorld.y * 1.7);
          float column = mod(floor(across), many);
          float up = vWorld.y / high + 7.0 * hash(vec2(column, 3.0 + float(n)));
          float r = hash(vec2(column + 17.0 * float(n), floor(up)));
          vec2 q = vec2(fract(across) - 0.5 - (r - 0.5) * 0.36, fract(up) - 0.5);
          float lens = 1.0 - pow(q.y / (0.22 + 0.24 * fract(r * 7.0)), 2.0);
          float w = min(fwidth(turn * many), 0.12) + 0.004; float wide = 0.115 * lens;
          groove = max(groove, step(0.22, r) * step(0.0, lens) * (1.0 - smoothstep(wide - w, wide + w, abs(q.x))));
        }
        lightTone = mix(lightTone, uGroove, groove); darkTone = mix(darkTone, uGrooveDark, groove);`,
    },
  });
/** The trunk with its broad folds. Further down they become the roots. */
function trunkOf({ trunk }) {
  const { low, around, rows } = NET;
  return grid(
    (u, v) => {
      const y = low + (trunk.high - low) * v;
      const far = barkAt(trunk, u * 360, y);
      return V(Math.sin(u * TAU) * far, y, Math.cos(u * TAU) * far);
    },
    around,
    rows,
    // Whatever hangs there has been fitted to this very net, so a phone gets the same.
    { exact: true },
  );
}

/* ------------------------------------------------------------------ the stairs */

/** A plank that is a piece of a ring: between two directions, and between two distances from the middle. */
function wedge([from, to], [near, far], high, thick = 0.11) {
  const [a, b] = [Math.min(from, to) * RAD, Math.max(from, to) * RAD];
  const [wide, long] = [(b - a) * far, far - near];
  const shape = slab(wide, thick, long, 0.035, 0.025, 2, 1);
  const { position, normal } = shape.attributes;
  for (let n = 0; n < position.count; n += 1) {
    const turn = (a + b) / 2 + (position.getX(n) / wide) * (b - a);
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const r = near + long / 2 + position.getZ(n);
    position.setXYZ(n, s * r, high - thick / 2 + position.getY(n), c * r);
    const [u, v, w] = [normal.getX(n), normal.getY(n), normal.getZ(n)];
    normal.setXYZ(n, u * c + w * s, v, w * c - u * s);
  }
  return shape;
}

/** Adds stairs: a plank for every tread, a beam along their outer edge, and struts from the trunk. */
function stairway(kit, tree, stairs, tones) {
  const { far, way } = stairs;
  let n = 0;
  for (const { from, to, high } of treadsOf(stairs)) {
    // On a landing the planks are as wide as anywhere else.
    const many = Math.max(1, Math.round((Math.abs(to - from) * RAD * far) / 0.62));
    const near = trunkAt(tree.trunk, high) - 0.4;
    for (let i = 0; i < many; i += 1) {
      const at = [i, i + 1].map((k) => from + ((to - from) * k) / many);
      const gap = GAP / far / RAD / 2;
      kit.add(wedge([Math.min(...at) + gap, Math.max(...at) - gap], [near, far], high), tones.plank(n));
      n += 1;
    }
  }
  const [first, last] = [way[0], way.at(-1)];
  const slope = (turn) => {
    const i = Math.max(
      1,
      way.findIndex(([to]) => (last[0] > first[0] ? to >= turn : to <= turn)),
    );
    const [[a, low], [b, up]] = [way[i - 1], way[i]];
    return low + (up - low) * clamp((turn - a) / (b - a), 0, 1);
  };
  const wide = last[0] - first[0];
  const pieces = Math.ceil(Math.abs(wide) / 7);
  const edge = Array.from({ length: pieces + 1 }, (_, k) => {
    const turn = first[0] + (wide * k) / pieces;
    return point(turn, far - 0.08, slope(turn) - 0.2);
  });
  kit.add(sweep(edge, 0.13, { seg: 8, rows: pieces * 2 }), tones.beam);
  const struts = Math.floor((Math.abs(wide) * RAD * far) / 2.6);
  for (let k = 1; k <= struts; k += 1) {
    const turn = first[0] + (wide * k) / (struts + 0.5);
    const y = slope(turn);
    if (y < 2.4) continue;
    const from = trunkAt(tree.trunk, y - 1.7) - 0.3;
    kit.add(limb(point(turn, from, y - 1.9), point(turn, far - 0.25, y - 0.24), 0.15, 0.11, 8), tones.beam);
  }
}

/* ------------------------------------------------------------------ all of it */

/** Whether a point lies in a root or a branch. */
export function within({ path, r }, point) {
  const last = path.length - 1;
  return path.slice(1).some((b, n) => {
    const a = path[n];
    const way = b.map((v, i) => v - a[i]);
    const k = clamp(
      way.reduce((sum, v, i) => sum + v * (point[i] - a[i]), 0) / way.reduce((sum, v) => sum + v * v, 0),
      0,
      1,
    );
    const [m, t] = [Math.floor(((n + k) / last) * (r.length - 1)), ((n + k) / last) * (r.length - 1)];
    const thick = r[m] + ((r[m + 1] ?? r[m]) - r[m]) * (t - m);
    return Math.hypot(...way.map((v, i) => point[i] - a[i] - v * k)) < thick;
  });
}
/** place: where the island lies in the world. See ground.js for what comes out. */
export function tree(one, toned, place) {
  const { tones: names, trunk } = one;
  const tones = { ...woodOf(names, toned), bark: toned(names.bark) };
  const { grass, earth, floor } = field(one, place, toned);
  const kit = new Kit();
  kit.add(...earth);
  const roots = trunk.roots.map((root) => rootOf(one, root));
  for (const { path, r } of roots) kit.add(sweep(path, r, { seg: 12, rows: 16 }), tones.bark);
  for (const stairs of one.stairs) stairway(kit, one, stairs, tones);
  for (const deck of one.decks) deckOf(kit, deck, tones);
  const branches = branchesOf(one);
  for (const [thick, ...forks] of branches) {
    kit.add(sweep(thick.path, thick.r, { seg: 14, rows: 22 }), tones.bark);
    for (const { path, r } of forks) kit.add(sweep(path, r, { seg: 10, rows: 14 }), tones.bark);
  }
  for (const bridge of one.bridges) bridgeOf(kit, bridge, floor, tones);
  const lamps = railings(kit, one, tones);
  const bark = new Kit().add(trunkOf(one), tones.bark).mesh([0, 0, 0], barked(place, toned(names.groove)));
  const group = new THREE.Group();
  group.add(grass, bark, kit.mesh([0, 0, 0], OPEN));

  const grown = [...roots, ...branches.flat()];
  const footing = footingOf(one);
  return {
    mesh: group,
    lamps,
    inside: (x, z) => footing.inside([x, z]),
    height: (x, z) => footing.high([x, z]),
    level: (x, z) => footing.level([x, z]),
    sole: (x, z) => footing.sole([x, z]),
    rim: footing.rim,
    solid: footing.solid,
    /** The camera goes around this together with the child, or the trunk would come between them. */
    pivot: {
      x: 0,
      z: 0,
      r: trunkAt(trunk, trunk.high) + 0.6,
      low: one.high[1] + 0.8,
      far: Math.max(...one.stairs.map(({ far }) => far)),
      up: Math.sign(one.stairs[0].way.at(-1)[0] - one.stairs[0].way[0][0]),
      high: trunk.high,
      /** Whether there is wood at a place, counted from the middle of the trunk. */
      wood: (x, y, z) =>
        (y < trunk.high && Math.hypot(x, z) < trunkAt(trunk, y)) || grown.some((line) => within(line, [x, y, z])),
    },
  };
}
