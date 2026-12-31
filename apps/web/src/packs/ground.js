/*
 * The ground an island of a pack is made of, or a room on one. The pack says which kind it is, where its rim runs and
 * which tones it has; how that kind of ground is formed, and what it is like to walk on, is up to the game. All of it is
 * counted from the middle of the island, or of the room.
 *
 * A ground is { mesh, height(x, z), inside(x, z), level(x, z) }. height: where the feet are, below the water out at sea.
 * inside: metres to the rim, positive on land. level: from where one counts how high something stands there.
 * Some have more to tell. rim: so far one stays away from it. solid: circles one bumps into. sole(x, z): the underside of
 * what hangs in the air there, or null. pivot: a trunk { x, z, r, low } in the middle of it all, see terrain.js.
 */
import { inOrder } from '@wimpelbucht/packs/ground';
import * as THREE from 'three';
import { grid, Kit } from '../kit.js';
import { toneOf } from './draw.js';
import { hall } from './hall.js';
import { land } from './meadow.js';
import { toRim } from './rim.js';
import { tree } from './tree.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The bottom of the sea begins here. */
const BELOW = -0.6;

/** A sheet of ice: snow from the middle to its own soft hem, then bare ice, then down into the water. */
function floe({ rim: given, middle: [mx, mz], high, tones }, toned) {
  const corners = inOrder(given);
  const inside = toRim(corners);
  const cols = corners.length * 7;
  /** A place on the rim, going round, and so many metres towards the middle. */
  function rim(u, inwards = 0) {
    const n = (1 - u) * corners.length;
    const i = Math.floor(n) % corners.length;
    const f = n - Math.floor(n);
    const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
    const [x, z] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    const [dx, dz] = [x - mx, z - mz];
    const l = Math.hypot(dx, dz);
    return [x - (dx / l) * inwards, z - (dz / l) * inwards];
  }
  const hem = (u) => 0.62 + 0.2 * Math.sin(u * Math.PI * 34) + 0.14 * Math.sin(u * Math.PI * 58 + 1);
  const on = (inwards, y) => (u) => {
    const [x, z] = rim(u, typeof inwards === 'function' ? inwards(u) : inwards);
    return [x, y, z];
  };
  const ringOf = (rows) =>
    grid(
      (u, v) => {
        const at = v * (rows.length - 1);
        const n = Math.min(rows.length - 2, Math.floor(at));
        const f = at - n;
        const [a, b] = [rows[n](u), rows[n + 1](u)];
        return V(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
      },
      cols,
      rows.length - 1,
      { exact: true },
    );
  // The ground is a fine net, because everything out here lies on a round world.
  const top = grid(
    (u, v) => {
      const [x, z] = rim(u, hem(u) + 0.05);
      const k = 0.02 + 0.98 * v;
      return V(mx + (x - mx) * k, high, mz + (z - mz) * k);
    },
    cols,
    17,
    { exact: true },
  );
  const kit = new Kit();
  kit
    .add(top, toned(tones.top))
    .add(
      ringOf([on((u) => hem(u) + 0.05, high), on((u) => hem(u) + 0.012, high - 0.018), on(hem, high - 0.075)]),
      toned(tones.hem),
    )
    .add(ringOf([on((u) => hem(u) + 0.03, high - 0.06), on(0.13, high - 0.06)]), toned(tones.shelf))
    .add(ringOf([on(0.13, high - 0.06), on(0.03, high - 0.1), on(0, high - 0.18)]), toned(tones.edge))
    .add(ringOf([on(0, high - 0.18), on(-0.05, 0.08), on(-0.12, -0.7)]), toned(tones.wall));
  return { kit, inside, height: (x, z) => (inside(x, z) > 0 ? high : BELOW), level: () => high };
}

const KINDS = { floe, hall, land, tree };

/** one: what a pack says about an island, or about a room on one. place: where that lies in the world. */
export function groundOf(one, place = { x: 0, z: 0 }) {
  const { kit, ...ground } = KINDS[one.ground.kind](one.ground, (name) => toneOf(one, name), place);
  // Ice and halls never turn to glass, however close they are to the camera.
  return { rim: 0.7, solid: [], sole: null, pivot: null, ...ground, mesh: ground.mesh ?? kit.mesh() };
}
