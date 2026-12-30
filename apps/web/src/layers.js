/*
 * What is worn over what. Clothes are cut one after the other, from the skin outwards, and each
 * piece is asked how far it reaches before the next one is cut. So a scarf lies on the sleeves
 * of the pullover that is really there, and hair goes flat under the hat that is really on it.
 */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

/** Calls take(x, y, z) at every corner of a geometry, and all over those triangles that are larger than a step. */
function sprinkle(geometry, step, take) {
  const { array: at, count } = geometry.attributes.position;
  const index = geometry.index?.array;
  for (let i = 0; i < count * 3; i += 3) take(at[i], at[i + 1], at[i + 2]);
  const length = (i, k) => Math.hypot(at[i] - at[k], at[i + 1] - at[k + 1], at[i + 2] - at[k + 2]);
  for (let i = 0; i < (index?.length ?? count); i += 3) {
    const [a, b, c] = index ? [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3] : [i * 3, i * 3 + 3, i * 3 + 6];
    const longest = Math.max(length(a, b), length(b, c), length(c, a));
    if (longest <= step) continue;
    const n = Math.min(24, Math.ceil(longest / step));
    for (let u = 0; u <= n; u += 1)
      for (let v = 0; v <= n - u; v += 1) {
        const [p, q] = [u / n, v / n];
        const r = 1 - p - q;
        take(
          at[a] * r + at[b] * p + at[c] * q,
          at[a + 1] * r + at[b + 1] * p + at[c + 1] * q,
          at[a + 2] * r + at[b + 2] * p + at[c + 2] * q,
        );
      }
  }
}

/** Fresh normals for a bent net, without a crease where its two ends meet. */
export function smooth(geometry) {
  geometry.computeVertexNormals();
  const { net } = geometry.userData;
  const { position: at, normal } = geometry.attributes;
  if (!net || (net.columns + 1) * (net.rows + 1) !== at.count) return geometry;
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let row = 0; row <= net.rows; row += 1) {
    const [i, k] = [row * (net.columns + 1), row * (net.columns + 1) + net.columns];
    if (a.fromBufferAttribute(at, i).distanceTo(b.fromBufferAttribute(at, k)) > 0.05) continue;
    a.fromBufferAttribute(normal, i).add(b.fromBufferAttribute(normal, k)).normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
    normal.setXYZ(k, a.x, a.y, a.z);
  }
  return geometry;
}

/** A table that is read between its cells. The first coordinate may run in a circle. */
class Table {
  constructor(columns, rows, fill) {
    Object.assign(this, { columns, rows, cells: new Float32Array(columns * rows).fill(fill) });
  }
  read(u, v) {
    const { columns, rows, cells } = this;
    const x = (((u % 1) + 1) % 1) * columns;
    const y = Math.min(rows - 1, Math.max(0, v * (rows - 1)));
    const [x0, y0] = [Math.floor(x) % columns, Math.floor(y)];
    const [x1, y1] = [(x0 + 1) % columns, Math.min(rows - 1, y0 + 1)];
    const [fx, fy] = [x - Math.floor(x), y - y0];
    const low = cells[y0 * columns + x0] * (1 - fx) + cells[y0 * columns + x1] * fx;
    const high = cells[y1 * columns + x0] * (1 - fx) + cells[y1 * columns + x1] * fx;
    return low * (1 - fy) + high * fy;
  }
  /** Every cell becomes what pick finds among its neighbours, first sideways, then up and down. */
  spread(reach, pick) {
    const { columns, rows } = this;
    for (const upright of [false, true]) {
      const from = this.cells.slice();
      for (let y = 0; y < rows; y += 1)
        for (let x = 0; x < columns; x += 1) {
          const near = [];
          for (let k = -reach; k <= reach; k += 1)
            near.push(
              upright
                ? from[Math.min(rows - 1, Math.max(0, y + k)) * columns + x]
                : from[y * columns + ((x + k + columns) % columns)],
            );
          this.cells[y * columns + x] = pick(near);
        }
    }
  }
}
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Everything worn around the trunk so far, as a distance from the skin by height and angle. */
export class Hull {
  constructor(torso, { low = 56, high = 244, step = 4, columns = 64 } = {}) {
    const rows = Math.round((high - low) / step) + 1;
    Object.assign(this, { torso, low, high, table: new Table(columns, rows, 0) });
    this.girth = Array.from({ length: rows }, (_, i) => {
      const v = torso.at(low + i * step);
      return [torso.rx(v), torso.rz(v)];
    });
  }
  copy() {
    const other = Object.assign(Object.create(Hull.prototype), this, {
      table: Object.assign(Object.create(Table.prototype), this.table),
    });
    other.table.cells = this.table.cells.slice();
    return other;
  }
  /** The angle around the body and the distance from the skin of a place. */
  find(x, y, z) {
    const { low, high, girth } = this;
    const at = Math.min(girth.length - 1, Math.max(0, ((y - low) / (high - low)) * (girth.length - 1)));
    const [a, b] = [girth[Math.floor(at)], girth[Math.ceil(at)]];
    const k = at - Math.floor(at);
    const [rx, rz] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    let [out, s, c] = [0, 0, 1];
    for (let i = 0; i < 4; i += 1) {
      const p = x / Math.max(1, rx + out);
      const q = z / Math.max(1, rz + out);
      const far = Math.sqrt(p * p + q * q) || 1;
      s = p / far;
      c = q / far;
      out = x * s + z * c - rx * s * s - rz * c * c;
    }
    return { turn: Math.atan2(s, c), out, rx, rz };
  }
  /** Lays pieces of clothing on. Those that are marked aside, like a hood, do not count. */
  take(...pieces) {
    const { table, low, high } = this;
    for (const { parts } of pieces)
      for (const g of parts) {
        if (g.userData.aside) continue;
        // Gaps of two cells are closed when the table settles.
        sprinkle(g, 8, (x, y, z) => {
          if (y < low || y > high) return;
          const { turn, out } = this.find(x, y, z);
          const i =
            Math.round(((y - low) / (high - low)) * (table.rows - 1)) * table.columns +
            (Math.round((turn / TAU + 1) * table.columns) % table.columns);
          if (out > table.cells[i]) table.cells[i] = out;
        });
      }
    return this;
  }
  /** Smooths what was taken: never lower than any piece, but without its steps. */
  settle() {
    this.table.spread(2, (near) => Math.max(...near));
    this.table.spread(2, mean);
    return this;
  }
  out(y, turn) {
    return this.table.read(turn / TAU, (y - this.low) / (this.high - this.low));
  }
  /** A place, moved outwards until it is clear of everything below it. */
  clear(p, gap = 1) {
    const { turn, out, rx, rz } = this.find(p.x, p.y, p.z);
    const need = this.out(p.y, turn) + gap;
    return out >= need ? p : p.set(Math.sin(turn) * (rx + need), p.y, Math.cos(turn) * (rz + need));
  }
  /** The same for what hangs down the back: it gives way to the back only. */
  behind(p, gap = 1) {
    const free = () => {
      const { turn, out } = this.find(p.x, p.y, p.z);
      return out >= this.out(p.y, turn) + gap;
    };
    const z = p.z;
    let step = 0;
    while (step < 90 && !free()) p.z = z - (step += 6);
    for (let k = 3; step && k > 0.3; k /= 2) p.z += free() ? k : -k;
    return p;
  }
  /**
   * The same for a whole cloth: how far each of its places gives way, spread a little and drawn as
   * one soft surface. Asked place by place, the cloth would copy every edge of a sleeve.
   */
  curtain(surface, gap, columns = 22, rows = 14) {
    const p = new THREE.Vector3();
    const [w, h] = [columns + 1, rows + 1];
    const need = Float32Array.from({ length: w * h }, (_, n) => {
      const v = Math.floor(n / w) / rows;
      const { z } = p.copy(surface((n % w) / columns, v));
      return z - this.behind(p, gap(v)).z;
    });
    const near = (i, j) => Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i));
    const spread = need.map((_, n) => {
      const [i, j] = [n % w, Math.floor(n / w)];
      let most = 0;
      for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) most = Math.max(most, need[near(i + a, j + b)]);
      return most;
    });
    // A curve that stays between its four neighbours and has no kinks.
    const share = (t) => [
      (1 - t) ** 3 / 6,
      (3 * t ** 3 - 6 * t * t + 4) / 6,
      (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6,
      t ** 3 / 6,
    ];
    return (u, v) => {
      const [x, y] = [u * columns, v * rows];
      const [i, j] = [Math.min(columns - 1, Math.floor(x)), Math.min(rows - 1, Math.floor(y))];
      const [across, down] = [share(x - i), share(y - j)];
      let sum = 0;
      for (let b = 0; b < 4; b += 1)
        for (let a = 0; a < 4; a += 1) sum += across[a] * down[b] * spread[near(i + a - 1, j + b - 1)];
      return sum;
    };
  }
  /** Lets a whole piece of cloth fall on what lies below. */
  drape(geometry, gap = 1) {
    const at = geometry.attributes.position;
    const p = new THREE.Vector3();
    for (let i = 0; i < at.count; i += 1) {
      this.clear(p.fromBufferAttribute(at, i), gap);
      at.setXYZ(i, p.x, p.y, p.z);
    }
    return smooth(geometry);
  }
}

/** The shoulders from above: how high sleeves reach at a place. What is worn around the neck lies on them. */
export class Heap {
  constructor({ wide = 112, step = 4 } = {}) {
    const n = Math.round((2 * wide) / step) + 1;
    Object.assign(this, { wide, n, table: new Table(n, n, -1e3) });
  }
  take(...pieces) {
    const { wide, n, table } = this;
    for (const { parts } of pieces)
      for (const g of parts) {
        if (g.userData.aside) continue;
        sprinkle(g, 5, (x, y, z) => {
          const [i, k] = [x, z].map((c) => Math.round(((c + wide) / (2 * wide)) * (n - 1)));
          if (i < 0 || k < 0 || i >= n || k >= n) return;
          if (y > table.cells[k * n + i]) table.cells[k * n + i] = y;
        });
      }
    table.spread(1, (near) => Math.max(...near));
    return this;
  }
  /** How high a place has to lie to be on top of everything. */
  y(x, z) {
    const { wide, n, table } = this;
    const [i, k] = [x, z].map((c) => Math.min(n - 1.001, Math.max(0, ((c + wide) / (2 * wide)) * (n - 1))));
    const [a, b] = [Math.floor(i), Math.floor(k)];
    const [fx, fz] = [i - a, k - b];
    const at = (p, q) => table.cells[q * n + p];
    return (
      (at(a, b) * (1 - fx) + at(a + 1, b) * fx) * (1 - fz) + (at(a, b + 1) * (1 - fx) + at(a + 1, b + 1) * fx) * fz
    );
  }
}

/** The room under a hat: how far from the middle of the head it begins, by direction. */
export class Cover {
  /** lid: [from which angle upwards, how high] hair is held down where the hat is open. */
  constructor(skull, pieces, lid = null) {
    Object.assign(this, { skull, lid });
    this.table = new Table(120, 61, 1e4);
    const { table } = this;
    for (const g of pieces.parts) {
      if (g.userData.aside) continue;
      sprinkle(g, 4, (x, y, z) => {
        const far = Math.hypot(x, y - skull.cy, z);
        const up = Math.asin((y - skull.cy) / far) / RAD;
        if (up < -30) return;
        const i =
          Math.round((up + 30) / 2) * table.columns +
          (Math.round((Math.atan2(x, z) / TAU + 1) * table.columns) % table.columns);
        if (far < table.cells[i]) table.cells[i] = far;
      });
    }
    // Close to the top the directions are so narrow that some of them were missed.
    for (let row = 53; row < table.rows; row += 1) {
      const cells = table.cells.subarray(row * table.columns, (row + 1) * table.columns);
      const least = Math.min(...cells);
      cells.forEach((far, i) => {
        if (far > 1e3) cells[i] = least;
      });
    }
    table.spread(1, (near) => Math.min(...near));
  }
  /** How far hair may stand out in a direction. Right below the rim it swells out again, softly. */
  room(turn, up) {
    if (up < -30) return 1e4;
    const u = turn / TAU;
    const here = this.table.read(u, (up + 30) / 120);
    if (here < 1e3) return here;
    for (let k = 2; k <= 14; k += 2) {
      const above = this.table.read(u, (up + 30 + k) / 120);
      if (above < 1e3) return above + k * 3.2;
    }
    return 1e4;
  }
  /** How far a place stands out too far, and how far the skin below it is. */
  excess(v) {
    const { skull, lid } = this;
    const far = v.length();
    const up = Math.asin(v.y / far) / RAD;
    const skin = skull.onto([v.x / far, v.y / far, v.z / far], 0.7);
    const least = Math.hypot(skin.x, skin.y - skull.cy, skin.z);
    let room = this.room(Math.atan2(v.x, v.z), up) - 1.6;
    if (lid && up > lid[0]) room = Math.min(room, least + lid[1]);
    return { far, least, room };
  }
  /** Presses hair flat where the hat is. A curl moves in as a whole, a strand is bent. */
  press(pieces) {
    const { skull } = this;
    const v = new THREE.Vector3();
    for (const g of pieces.parts) {
      const at = g.attributes.position;
      g.computeBoundingSphere();
      if (g.boundingSphere.radius < 42) {
        const way = g.boundingSphere.center.clone();
        way.y -= skull.cy;
        way.normalize();
        for (let round = 0; round < 3; round += 1) {
          let most = 0;
          for (let i = 0; i < at.count; i += 1) {
            v.fromBufferAttribute(at, i);
            v.y -= skull.cy;
            const { far, room } = this.excess(v);
            most = Math.max(most, far - room);
          }
          if (most <= 0) break;
          g.translate(-way.x * most, -way.y * most, -way.z * most);
        }
        continue;
      }
      let touched = false;
      for (let i = 0; i < at.count; i += 1) {
        v.fromBufferAttribute(at, i);
        v.y -= skull.cy;
        const { far, least, room } = this.excess(v);
        if (far <= room) continue;
        v.multiplyScalar(Math.min(1, Math.max(least, room) / far));
        at.setXYZ(i, v.x, v.y + skull.cy, v.z);
        touched = true;
      }
      if (touched) smooth(g);
    }
  }
}
