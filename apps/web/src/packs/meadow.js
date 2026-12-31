/*
 * A meadow, as the ground of an island of a pack: grass with its beaches and paths, and the earth one sees below it from
 * the water. A tree stands on one. Open land is nothing else but one, with hills and hollows, and with a jetty if it wants.
 * What it is like to walk on is counted in the package, for the check as well as for the game. Here it is drawn.
 */
import { footingOf, inOrder, meadowOf, sandAt } from '@wimpelbucht/packs/ground';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { blend, grid, ink, Kit, OPEN, paint } from '../kit.js';
import { bends, charted, meadow } from '../land.js';
import { bridgeOf, deckOf, railings, woodOf } from './planks.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** The earth ends below the water, however high the meadow is. */
const UNDER = -0.9;
/** How far the grass draws back from the water where there is a beach. */
const SAND = 3.7;
/** What the paint of the meadow wants to know is asked on a net with so many meshes on every side, or one so wide. */
const [CELLS, CELL] = [224, 0.25];
/** Where there are hills the net is so fine: metres along the rim, and towards the middle. */
const [ALONG, INWARDS] = [0.9, 0.62];

/** The net of a meadow: columns and rows, and how close together the rows are towards the rim, where the ground bends. */
function netOf({ kind, middle: [mx, mz] }, corners) {
  if (kind === 'tree') return { cols: corners.length * 3, rows: 26, towards: 1.5 };
  const around = corners.reduce((sum, [x, z], n) => {
    const [u, v] = corners[(n + 1) % corners.length];
    return sum + Math.hypot(u - x, v - z);
  }, 0);
  const far = Math.max(...corners.map(([x, z]) => Math.hypot(x - mx, z - mz)));
  return {
    cols: corners.length * Math.max(1, Math.round(around / ALONG / corners.length)),
    rows: Math.round(far / INWARDS),
    towards: 1.15,
  };
}

/** The colours of a meadow that has tones of its own, as the paint of land.js wants them. */
function paintOf({ grass, hem, path, sand, glimmer }, toned) {
  const colour = (hex) => ({ value: ink(hex) });
  const own = {};
  if (grass) {
    const [[a, aDark], [b, bDark]] = grass.map(toned);
    Object.assign(own, {
      uGreen: colour(a),
      uGreenDark: colour(aDark),
      uGreen2: colour(b),
      uGreenDark2: colour(bDark),
    });
    // Nothing falls onto it that grows elsewhere.
    own.uLitter = { value: 0 };
  }
  if (hem) {
    const [light, dark] = toned(hem);
    Object.assign(own, { uHem: colour(light), uHemDark: colour(dark) });
  }
  if (path) {
    const [light, dark] = toned(path);
    Object.assign(own, { uPath: colour(light), uPathDark: colour(dark) });
  }
  if (sand) {
    const [light, dark] = toned(sand);
    Object.assign(own, {
      uSand: colour(light),
      uSandDark: colour(dark),
      uRipple: { value: blend(light, dark, 0.45) },
      uRippleDark: { value: blend(dark, light, -0.25) },
      uWet: { value: blend(light, dark, 0.7) },
      uWetDark: { value: blend(dark, light, -0.4) },
    });
  }
  if (glimmer) Object.assign(own, { uGlimmer: { value: 1 }, uGlim: colour(toned(glimmer)[0]) });
  return own;
}

/** The meadow with its beaches and paths, and the earth one sees below it from the water. place: where the island lies. */
export function field(one, place, toned) {
  const floor = meadowOf(one);
  const [mx, mz] = one.middle;
  const corners = inOrder(one.rim);
  const { cols, rows, towards } = netOf(one, corners);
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
      const k = 1 - v ** towards;
      const at = [mx + (x - mx) * k, mz + (z - mz) * k];
      return V(at[0], floor.high(at), at[1]);
    },
    cols,
    rows,
    { exact: true },
  );
  paint(top, ['#FFFFFF']);
  const all = corners.flat();
  const [low, high] = [Math.min(...all) - 1.5, Math.max(...all) + 1.5];
  const lines = one.paths.map((path) => bends(path));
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
    const sand = sandAt(one, spot);
    const ragged = 0.42 * Math.sin(1.1 * x + 0.6) + 0.5 * Math.sin(0.6 * x + 1.3 * z);
    // Where the meadow ends in earth there is neither wet sand nor foam: the water is far below.
    return [far + (1 - sand) * 30, toPath(spot), far + 0.02 - sand * (SAND + ragged)];
  };
  const cells = one.kind === 'tree' ? CELLS : Math.min(400, Math.ceil((high - low) / CELL));
  const own = one.kind === 'tree' ? {} : paintOf(one.tones, toned);
  const grass = new THREE.Mesh(top, meadow(charted(paint3, from, high - low, cells), from, high - low, own));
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
      const y = floor.high(rim(1 - u, -0.01)) + down;
      // Where a hill reaches the rim the last bit goes on until it is under water.
      return V(x, v === 1 ? Math.min(y, UNDER) : y, z);
    },
    cols,
    flank.length - 1,
    { exact: true },
  );
  return { grass, earth: [earth, toned(one.tones.earth)], rim, floor };
}

/** Open land. See ground.js for what comes out. */
export function land(one, toned, place) {
  const { grass, earth, floor } = field(one, place, toned);
  const tones = woodOf(one.tones, toned);
  const kit = new Kit().add(...earth);
  for (const deck of one.decks) deckOf(kit, deck, tones);
  for (const bridge of one.bridges) bridgeOf(kit, bridge, floor, tones);
  const lamps = railings(kit, one, tones);
  const group = new THREE.Group();
  group.add(grass, kit.mesh([0, 0, 0], OPEN));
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
  };
}
