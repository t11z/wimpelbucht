/*
 * An island that is a tree: a meadow at its foot, a trunk as wide as a house, stairs that wind up around it, and decks on
 * its branches with bridges to them. What it is like to walk on is counted in the package, for the check as well as for the
 * game. Here it is drawn. The crown and whatever else grows on it are things of the pack.
 */
import {
  around,
  barkAt,
  branchesOf,
  cornersOf,
  footingOf,
  inOrder,
  meadowOf,
  NET,
  RAILING,
  railsOf,
  rootOf,
  sagOf,
  sandAt,
  treadsOf,
  trunkAt,
} from '@wimpelbucht/packs/ground';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { ball, grid, ink, Kit, limb, OPEN, paint, slab, sweep, toon } from '../kit.js';
import { bends, charted, meadow } from '../land.js';

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** A place around the trunk that is so high above the water. */
const point = (turn, far, y) => {
  const [x, z] = around(turn, far);
  return [x, y, z];
};

/* ------------------------------------------------------------------ the meadow */

/** How far the grass draws back from the water where there is a beach. */
const SAND = 3.7;
/** What the paint of the meadow wants to know is asked on a net with so many meshes on every side. */
const CELLS = 224;

/** The meadow with its beaches and paths, and the earth one sees below it from the water. place: where the island lies. */
function field(tree, place, toned) {
  const floor = meadowOf(tree);
  const [mx, mz] = tree.middle;
  const corners = inOrder(tree.rim);
  const cols = corners.length * 3;
  /** A place on the rim, going round, and so many metres further out. */
  const rim = (u, out = 0) => {
    const n = u * corners.length;
    const i = Math.floor(n) % corners.length;
    const f = n - Math.floor(n);
    const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
    const [x, z] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    const [dx, dz] = [x - mx, z - mz];
    const l = Math.hypot(dx, dz) || 1;
    return [x + (dx / l) * out, z + (dz / l) * out];
  };
  const top = grid(
    (u, v) => {
      const [x, z] = rim(u);
      // The rows are closer together towards the rim, because that is where the ground bends.
      const k = 1 - v ** 1.5;
      const at = [mx + (x - mx) * k, mz + (z - mz) * k];
      return V(at[0], floor.high(at), at[1]);
    },
    cols,
    26,
    { exact: true },
  );
  paint(top, ['#FFFFFF']);
  const all = corners.flat();
  const [low, high] = [Math.min(...all) - 1.5, Math.max(...all) + 1.5];
  const lines = tree.paths.map((path) => bends(path));
  const toPath = ([x, z]) => {
    let near = 20;
    for (const line of lines)
      for (let n = 0; n < line.length - 1; n += 1) {
        const [[ax, az], [bx, bz]] = [line[n], line[n + 1]];
        const [dx, dz] = [bx - ax, bz - az];
        const k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        near = Math.min(near, Math.hypot(x - ax - dx * k, z - az - dz * k));
      }
    return near;
  };
  const from = [place.x + low, place.z + low];
  const paint3 = (x, z) => {
    const spot = [x - place.x, z - place.z];
    const far = floor.inside(spot);
    const sand = sandAt(tree, spot);
    const ragged = 0.42 * Math.sin(1.1 * x + 0.6) + 0.5 * Math.sin(0.6 * x + 1.3 * z);
    // Where the meadow ends in earth there is neither wet sand nor foam: the water is far below.
    return [far + (1 - sand) * 30, toPath(spot), far + 0.02 - sand * (SAND + ragged)];
  };
  const grass = new THREE.Mesh(top, meadow(charted(paint3, from, high - low, CELLS), from, high - low));
  grass.receiveShadow = true;

  // Below the hem of the grass the earth bulges out, and draws back towards the water.
  const flank = [
    [0, 0, 0],
    [0.09, -0.1, 0.02],
    [0.13, -0.24, 0.05],
    [0.02, -0.5, 0.08],
    [-0.12, -0.85, 0.1],
    [-0.3, -1.6, 0.1],
  ];
  const earth = grid(
    (u, v) => {
      const at = v * (flank.length - 1);
      const n = Math.min(flank.length - 2, Math.floor(at));
      const [a, b] = [flank[n], flank[n + 1]];
      const [out, down, wild] = a.map((one, k) => one + (b[k] - one) * (at - n));
      // The other way round than above, because one looks at it from outside.
      const [x, z] = rim(1 - u, out + wild * (Math.sin(u * TAU * 23) + 0.7 * Math.sin(u * TAU * 41 + 1)));
      return V(x, floor.high(rim(1 - u, -0.01)) + down, z);
    },
    cols,
    flank.length - 1,
    { exact: true },
  );
  return { grass, earth: [earth, toned(tree.tones.earth)], rim, floor };
}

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

/* ------------------------------------------------------------------ what one walks on up there */

/** So wide is a plank, and so much one sees between two of them. */
const [PLANK, GAP] = [0.36, 0.022];

/** What is left of a shape with corners where keep(corner), in metres, is not below zero. */
const cut = (corners, keep) =>
  corners.flatMap((a, n) => {
    const b = corners[(n + 1) % corners.length];
    const [at, to] = [keep(a), keep(b)];
    const k = at / (at - to);
    const own = at >= 0 ? [a] : [];
    return at >= 0 === to >= 0 ? own : [...own, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]];
  });
/** A flat sheet with these corners that looks up, or down. */
function sheet(corners, y, down = false) {
  const twice = corners.reduce((sum, [ax, az], n) => {
    const [bx, bz] = corners[(n + 1) % corners.length];
    return sum + ax * bz - bx * az;
  }, 0);
  const turned = twice > 0 === down ? corners : corners.toReversed();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      turned.flatMap(([x, z]) => [x, y, z]),
      3,
    ),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      turned.flatMap(() => [0, down ? -1 : 1, 0]),
      3,
    ),
  );
  geometry.setIndex(turned.slice(2).flatMap((_, n) => [0, n + 1, n + 2]));
  return geometry;
}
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

/** Adds a deck: planks across the way one comes, and a beam below all their ends. */
function deckOf(kit, deck, tones) {
  const corners = cornersOf(deck);
  const { at, high, r, sides } = deck;
  const far = Math.hypot(...at);
  const out = far > 1 ? at.map((v) => v / far) : [0, 1];
  const along = ([x, z]) => (x - at[0]) * out[0] + (z - at[1]) * out[1];
  const many = Math.ceil(r / Math.cos(Math.PI / sides) / PLANK);
  for (let n = -many; n < many; n += 1) {
    const [from, to] = [n * PLANK + GAP / 2, (n + 1) * PLANK - GAP / 2];
    const plank = cut(
      cut(corners, (p) => along(p) - from),
      (p) => to - along(p),
    );
    if (plank.length > 2) kit.add(sheet(plank, high), tones.plank(n + many));
  }
  kit.add(sheet(corners, high - 0.04), tones.beam);
  kit.add(sheet(corners, high - 0.3, true), tones.beam);
  for (const [n, [x, z]] of corners.entries()) {
    const [u, v] = corners[(n + 1) % corners.length];
    kit.add(limb([x, high - 0.17, z], [u, high - 0.17, v], 0.165, 0.165, 8), tones.beam);
  }
}

/** Adds a bridge: planks on two beams, or on two ropes if it hangs through. A jetty has posts in the water. */
function bridgeOf(kit, bridge, floor, tones) {
  const { from, to, wide, sags, rails } = bridge;
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const long = Math.hypot(dx, dz);
  const turn = Math.atan2(dx, dz);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const at = (k, side = 0, down = 0) => [
    from[0] + dx * k + c * side,
    from[1] + (to[1] - from[1]) * k - sagOf(bridge, k) - down,
    from[2] + dz * k - s * side,
  ];
  const many = Math.max(1, Math.round(long / PLANK));
  for (let n = 0; n < many; n += 1) {
    const k = (n + 0.5) / many;
    const tilt = Math.atan2(at(k + 0.01)[1] - at(k - 0.01)[1], long * 0.02);
    kit.add(slab(wide, 0.09, long / many - GAP, 0.03, 0.022, 2, 1), tones.plank(n), {
      p: at(k, 0, 0.045),
      r: [0, turn / RAD, 0],
    });
    if (Math.abs(tilt) < 0.001) continue;
    // Planks on a slope lean with it.
    const { position } = kit.parts.at(-1).attributes;
    const [x, , z] = at(k);
    for (let i = 0; i < position.count; i += 1) {
      const ahead = (position.getX(i) - x) * s + (position.getZ(i) - z) * c;
      position.setY(i, position.getY(i) + ahead * Math.tan(tilt));
    }
  }
  for (const side of [-1, 1]) {
    const line = Array.from({ length: 5 }, (_, n) => at(n / 4, side * (wide / 2 - 0.14), 0.17));
    kit.add(sweep(line, sags ? 0.05 : 0.1, { seg: 7, rows: 12 }), sags ? tones.rope : tones.beam);
    if (rails) continue;
    for (let n = 0; n <= Math.round(long / 2.2); n += 1) {
      const [x, y, z] = at(Math.min(1, (n * 2.2) / long), side * (wide / 2 - 0.02));
      if (floor.inside([x, z]) > 1) continue;
      kit.add(limb([x, -1.4, z], [x, y + 0.16, z], 0.13, 0.12, 9), tones.post);
    }
  }
}

/** How far a lantern on a railing shines, and so many places from one post to the next. */
const [SHINES, EVERY] = [4.4, 6];
/**
 * Adds the railings: posts, two ropes that hang between them, and now and then a lantern. Says where the lanterns are, and
 * how far they shine.
 */
function railings(kit, tree, tones) {
  const lamps = [];
  let lit = 0;
  for (const run of railsOf(tree)) {
    const closed = Math.hypot(run[0][0] - run.at(-1)[0], run[0][2] - run.at(-1)[2]) < 0.4;
    const gaps = Math.max(1, Math.round((run.length - 1) / EVERY));
    const posts = Array.from({ length: gaps + 1 }, (_, n) => run[Math.round((n * (run.length - 1)) / gaps)]);
    if (closed) posts.pop();
    for (const [n, [x, y, z]] of posts.entries()) {
      kit.add(limb([x, y - 0.28, z], [x, y + RAILING, z], 0.075, 0.065, 8), tones.post);
      kit.add(ball(0.1, 0.075, 0.1, 9), tones.post, { p: [x, y + RAILING + 0.04, z] });
      lit += 1;
      if (lit % 4 || (n === posts.length - 1 && !closed)) continue;
      kit.add(ball(0.15, 0.17, 0.15, 12), tones.lantern, { p: [x, y + RAILING + 0.26, z] });
      lamps.push({ x, y: y + RAILING + 0.26, z, r: SHINES });
      kit.add(ball(0.07, 0.03, 0.07, 8), tones.post, { p: [x, y + RAILING + 0.44, z] });
    }
    for (const up of [0.9, 0.46]) {
      const rope = posts.flatMap(([x, y, z], n) => {
        const next = posts[n + 1] ?? (closed ? posts[0] : null);
        const own = [x, y + up, z];
        if (!next) return [own];
        const half = [(x + next[0]) / 2, (y + next[1]) / 2 + up - 0.09, (z + next[2]) / 2];
        return [own, half];
      });
      kit.add(sweep(rope, 0.026, { seg: 5, rows: rope.length * 2, caps: false, closed }), tones.rope);
    }
  }
  return lamps;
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
  const planks = names.planks.map(toned);
  const tones = {
    plank: (n) => planks[(n * 5 + (n % 3)) % planks.length],
    ...Object.fromEntries(['bark', 'beam', 'post', 'rope', 'lantern'].map((name) => [name, toned(names[name])])),
  };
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
