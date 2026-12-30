/*
 * A cave that somebody has cut out of ice: a floor, and walls of large facets that lean towards each other until they
 * meet. Every facet is flat and has a tone of its own, dark at the bottom and light at the top, as if the light came in
 * from above. Where two of them meet the ice is lighter. All of it is seen from inside only, so whoever looks in from
 * outside looks through the wall between.
 */
import { heightIn } from '@wimpelbucht/packs/hall';
import * as THREE from 'three';
import { dice } from '../bay.js';
import { Kit } from '../kit.js';
import { inOrder, toRim } from './rim.js';

const TAU = Math.PI * 2;
/** So wide a facet is at the floor, more or less. Metres. */
const FACET = 1.75;
/** So many of the seams between two facets catch the light, and so wide they are. */
const [CAUGHT, SEAM] = [0.62, 0.034];
const mix = (a, b, k) => a + (b - a) * k;

/** Flat triangles, each { corners: [a, b, c], tone }, that all look towards a place. */
function facets(list, towards) {
  const position = [];
  const normal = [];
  const tones = [];
  const [ab, ac, n, in_] = Array.from({ length: 4 }, () => new THREE.Vector3());
  for (const { corners, tone } of list) {
    const [a, b, c] = corners;
    n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    if (n.lengthSq() < 1e-9) continue;
    n.normalize();
    const turned = n.dot(in_.subVectors(towards(a), a)) < 0;
    if (turned) n.negate();
    for (const p of turned ? [a, c, b] : [a, b, c]) {
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      tones.push(tone);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return { geometry, tones };
}
/** Adds them to a kit. A tone belongs to a facet, so it goes by the corner and not by the place. */
function painted(kit, { geometry, tones }) {
  let n = 0;
  kit.add(geometry, () => tones[n++]);
}

export function hall(one, toned) {
  const { middle, top, walls, seed, rough, tones } = one;
  const floor = inOrder(one.floor);
  const roll = dice(seed);
  const high = walls.at(-1)[0];
  const kit = new Kit();
  /** The line in the middle of the hall, from its floor to where the walls meet. */
  const core = (y) => {
    const k = Math.min(1, y / high);
    return new THREE.Vector3(mix(middle[0], top[0], k), y, mix(middle[1], top[1], k));
  };
  /** Places along the floor's rim, as wide apart as a facet is. */
  const columns = floor.flatMap(([ax, az], n) => {
    const [bx, bz] = floor[(n + 1) % floor.length];
    const many = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / FACET));
    return Array.from({ length: many }, (_, i) => [mix(ax, bx, i / many), mix(az, bz, i / many)]);
  });
  const rows = walls.map(([y, share], n) =>
    columns.map(([x, z]) => {
      const at = core(y);
      const far = Math.hypot(x - middle[0], z - middle[1]);
      // At the floor the line of the wall is the one that one bumps into.
      const out = n ? (roll() - 0.5) * 2 * rough : 0;
      const up = n && n < walls.length - 1 ? (roll() - 0.5) * rough : 0;
      const k = share * (1 + out / far);
      return new THREE.Vector3(at.x + (x - middle[0]) * k, y + up, at.z + (z - middle[1]) * k);
    }),
  );
  const shades = tones.walls.map(toned);
  /** The higher up, the lighter. No facet is quite like the one beside it. */
  const shade = (...corners) => {
    const y = corners.reduce((sum, p) => sum + p.y, 0) / corners.length;
    const n = (y / high) * shades.length - 0.5 + (roll() - 0.5) * 1.5;
    return shades[Math.min(shades.length - 1, Math.max(0, Math.round(n)))];
  };
  const list = [];
  const seams = [];
  const triangle = (...corners) => list.push({ corners, tone: shade(...corners) });
  const last = rows.length - 1;
  for (const [n, row] of rows.entries())
    for (const [i, a] of row.entries()) {
      const b = row[(i + 1) % row.length];
      if (n) seams.push([a, b]);
      if (n === last) {
        triangle(a, b, core(high));
        continue;
      }
      const [c, d] = [rows[n + 1][i], rows[n + 1][(i + 1) % row.length]];
      seams.push([a, c]);
      if (roll() < 0.5) {
        triangle(a, b, c);
        triangle(b, d, c);
        seams.push([b, c]);
      } else {
        triangle(a, b, d);
        triangle(a, d, c);
        seams.push([a, d]);
      }
    }
  painted(
    kit,
    facets(list, (p) => core(p.y)),
  );
  const line = toned(tones.edge);
  const strips = seams.flatMap(([a, b]) => {
    if (roll() > CAUGHT) return [];
    const along = new THREE.Vector3().subVectors(b, a);
    const inwards = core((a.y + b.y) / 2)
      .sub(a)
      .normalize();
    const across = new THREE.Vector3()
      .crossVectors(along, inwards)
      .normalize()
      .multiplyScalar(SEAM * (0.5 + roll()) * 0.5);
    const [p, q] = [a, b].map((end) => end.clone().addScaledVector(inwards, 0.02));
    // It is widest in the middle, like a stroke with a brush.
    const half = p.clone().lerp(q, 0.4 + 0.2 * roll());
    return [1, -1].flatMap((side) => {
      const wide = half.clone().addScaledVector(across, side);
      return [
        { corners: [p, half, wide], tone: line },
        { corners: [half, q, wide], tone: line },
      ];
    });
  });
  painted(
    kit,
    facets(strips, (p) => core(p.y)),
  );

  /* ---------------------------------------------------------------- the floor */

  const up = (p) => new THREE.Vector3(p.x, 1e3, p.z);
  const around = 72;
  /** A place on the floor's rim, going round. */
  const rim = (u) => {
    const at = (((u % 1) + 1) % 1) * floor.length;
    const [a, b] = [floor[Math.floor(at)], floor[(Math.floor(at) + 1) % floor.length]];
    return [mix(a[0], b[0], at % 1), mix(a[1], b[1], at % 1)];
  };
  const hem = (u) => 0.9 + 0.022 * Math.sin(u * TAU * 7) + 0.014 * Math.sin(u * TAU * 12 + 1);
  const on = (u, k, y = 0) => {
    const [x, z] = rim(u);
    return new THREE.Vector3(mix(middle[0], x, k), y, mix(middle[1], z, k));
  };
  // A fine net, because everything lies on a round world, the floor of a hall as well.
  const sheet = (from, to, steps, tone) => {
    const all = [];
    for (let i = 0; i < around; i += 1)
      for (let n = 0; n < steps; n += 1) {
        const [u, v] = [i / around, (i + 1) / around];
        const [k, l] = [n / steps, (n + 1) / steps];
        const [a, b] = [on(u, mix(from(u), to(u), k)), on(v, mix(from(v), to(v), k))];
        const [c, d] = [on(u, mix(from(u), to(u), l)), on(v, mix(from(v), to(v), l))];
        all.push({ corners: [a, b, c], tone }, { corners: [b, d, c], tone });
      }
    painted(kit, facets(all, up));
  };
  sheet(
    () => 0,
    (u) => hem(u),
    9,
    toned(tones.floor),
  );
  sheet(
    (u) => hem(u),
    () => 1.01,
    1,
    toned(tones.rim),
  );
  // Fine cracks that run in from the walls.
  const crack = toned(tones.crack);
  for (let n = 0; n < 7; n += 1) {
    let [u, k] = [(n + roll() * 0.7) / 7, 0.97];
    const way = [on(u, k, 0.008)];
    for (let i = 0; i < 4; i += 1) {
      u += (roll() - 0.5) * 0.07;
      k -= 0.06 + roll() * 0.1;
      way.push(on(u, k, 0.008));
    }
    const all = way.slice(1).flatMap((to, i) => {
      const from = way[i];
      const side = new THREE.Vector3(to.z - from.z, 0, from.x - to.x).normalize();
      const wide = (j) => 0.022 * (1 - j / way.length);
      const [a, b] = [from, from].map((p, s) => p.clone().addScaledVector(side, (s ? -1 : 1) * wide(i)));
      const [c, d] = [to, to].map((p, s) => p.clone().addScaledVector(side, (s ? -1 : 1) * wide(i + 1)));
      return [
        { corners: [a, b, c], tone: crack },
        { corners: [b, d, c], tone: crack },
      ];
    });
    painted(kit, facets(all, up));
  }
  return { kit, inside: toRim(floor), height: (x, z) => heightIn(one, [x, z]), level: () => 0 };
}
