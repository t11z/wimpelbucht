/*
 * How a print lies on cloth. Nothing is projected onto a garment: every piece knows the net of rows
 * and columns it was built from, its lengths are measured on the finished shape, and the print is
 * dealt out on them in whole numbers. Each row has as many motifs as there is room for around it.
 * So no star is stretched, none is torn at a seam, and the crown of a hat has one in its middle.
 */
import * as THREE from 'three';

/** The table of a garment: two lines for each piece, one place for each row of motifs. */
const [ROWS, PIECES] = [64, 48];
/** The usual size of a motif with the room around it, in units of the drawings. */
export const CELL = 25;

/** The rows of a net from one end to the other, each a list of places in the buffers. */
export function rowsOf(geometry) {
  const { net } = geometry.userData;
  if (!net) throw new Error('This piece has no net to lay a print on.');
  const { columns, rows, strips } = net;
  const line = (start, step) => Array.from({ length: columns + 1 }, (_, i) => start + i * step);
  // Something turned consists of strips that share their borders: each has a row at both ends.
  if (strips)
    return Array.from({ length: rows * 2 }, (_, j) => line(Math.floor(j / 2) * (columns + 1) * 2 + (j % 2), 2));
  return Array.from({ length: rows + 1 }, (_, j) => line(j * (columns + 1), 1));
}

/** Reads a line through points at a place. The places lie in order. */
const read = (xs, ys, x) => {
  let i = 0;
  while (i < xs.length - 2 && xs[i + 1] < x) i += 1;
  const k = Math.min(1, Math.max(0, (x - xs[i]) / (xs[i + 1] - xs[i] || 1e-9)));
  return ys[i] + (ys[i + 1] - ys[i]) * k;
};

export class Cut {
  count = 0;
  #table = new Float32Array(ROWS * PIECES * 2 * 4);
  #texture = null;

  /** What the shader looks up. First line: motifs in the row, their shift, where they point, how the cloth widens. Second line: panels, squares, height of a row. */
  get texture() {
    if (!this.#texture) {
      this.#texture = new THREE.DataTexture(this.#table, ROWS, PIECES * 2, THREE.RGBAFormat, THREE.FloatType);
      this.#texture.needsUpdate = true;
    }
    return this.#texture;
  }

  /**
   * Lays a piece out and returns, for every corner of its net, the place on the cloth.
   * cell: how large a motif is. panels: from how many straight pieces a checked garment is cut; with 0
   * the squares follow the shape, as on a gathered skirt or a cap. up: where the motifs point, "rows"
   * along the net or "around" it, with a minus for the other way. Unless said otherwise, up is up.
   */
  lay(geometry, { cell = CELL, panels = 1, up = null } = {}) {
    if (this.count >= PIECES) throw new Error('Too many pieces of printed cloth.');
    const rows = rowsOf(geometry);
    const { position, normal } = geometry.attributes;
    const net = rows.map((row) => row.map((n) => new THREE.Vector3().fromBufferAttribute(position, n)));
    const [last, wide] = [rows.length - 1, rows[0].length - 1];
    const sum = (list) => list.reduce((a, b) => a + b, 0);

    /* lengths, around each row and along each column */
    const around = net.map((row) => {
      let s = 0;
      return row.map((p, i) => (s += i ? p.distanceTo(row[i - 1]) : 0));
    });
    const girth = around.map((s) => s[wide]);
    const most = Math.max(...girth);
    const steps = net.slice(1).map((row, j) => row.map((p, i) => p.distanceTo(net[j][i])));
    const mean = steps.map((row) => sum(row.slice(1)) / wide);
    const long = sum(mean);
    const widest = girth.indexOf(most);
    const closed = net[widest][0].distanceTo(net[widest][wide]) < 0.02 * most;
    const hoop = net[0].every((p, i) => p.distanceTo(net[last][i]) < 0.02 * long);
    const tips = [0, last].map((j) => (closed && !hoop && girth[j] < 0.4 * cell ? 1 : 0));

    /* where is up? Only what is seen from the front has a say */
    let [along, across] = [0, 0];
    for (let j = 0; j < last; j += 1)
      for (let i = 0; i < wide; i += 1) {
        const [a, b] = [net[j + 1][i].clone().sub(net[j][i]), net[j][i + 1].clone().sub(net[j][i])];
        const seen = Math.max(0, normal.getZ(rows[j][i])) * a.length() * b.length();
        if (!seen) continue;
        along += (seen * a.y) / a.length();
        across += (seen * b.y) / b.length();
      }
    const way =
      up ?? (Math.abs(along) >= Math.abs(across) ? (along < 0 ? '-rows' : 'rows') : across < 0 ? '-around' : 'around');
    const flip = way === '-rows';
    const side = way === 'around' ? 1 : way === '-around' ? -1 : 0;

    /* rows of motifs in whole numbers. A pole has a motif of its own, half as far across */
    const caps = tips[0] + tips[1];
    let inner = Math.max(caps ? 0 : 1, Math.round(long / cell - caps / 2));
    if (hoop) inner = Math.max(2, 2 * Math.round(long / cell / 2));
    const all = Math.min(ROWS, inner + caps);
    const unit = long / (all - caps / 2);
    let y = tips[0] / 2;
    const heights = [y, ...mean.map((s) => (y += s / unit))].map((v) => (flip ? all - v : v));
    const order = flip ? [heights.slice().reverse(), girth.slice().reverse()] : [heights, girth];
    const girthAt = (v) => read(...order, v);
    const [bottom, top] = flip ? [tips[1], tips[0]] : tips;

    /* the table of the rows */
    const id = this.count;
    this.count += 1;
    // On a dome the squares join in pairs towards the pole.
    const base = caps
      ? 4 * Math.max(1, Math.round(most / unit / 4))
      : Math.max(2, Math.round(sum(girth) / girth.length / unit));
    for (let k = 0; k < all; k += 1) {
      const cap = (k === 0 && bottom) || (k === all - 1 && top);
      const g = Math.max(1e-6, girthAt(k + 0.5));
      const n = cap ? 0 : Math.max(1, Math.round(g / cell));
      const odd = k % 2;
      const shift = closed ? (odd ? 0 : 0.5) : ((n + odd) % 2) / 2;
      const slope = cap ? 0 : (girthAt(k + 0.85) - girthAt(k + 0.15)) / (0.7 * unit);
      const pairs = caps ? Math.min(base % 8 ? 2 : 3, Math.max(0, Math.round(Math.log2(most / g) - 0.2))) : 0;
      this.#table.set([n, shift, side, slope], (id * 2 * ROWS + k) * 4);
      this.#table.set([panels, base / 2 ** pairs, unit / cell, 0], ((id * 2 + 1) * ROWS + k) * 4);
    }
    if (this.#texture) this.#texture.needsUpdate = true;

    /* the corners: share of the way around, row of motifs, girth and height of a row, both in cells */
    const at = new Float32Array(position.count * 3);
    const high = new Float32Array(position.count);
    const face = net.reduce(
      (best, row, j) =>
        girth[j] > 0.5 * most && sum(row.map((p) => p.z)) > sum(net[best].map((p) => p.z)) + 1e-3 ? j : best,
      widest,
    );
    const front = net[face].reduce((best, p, i) => (p.z > net[face][best].z + 1e-6 ? i : best), 0);
    for (let j = 0; j <= last; j += 1) {
      const from = girth[j] > 1e-3 * most ? j : j === 0 ? 1 : last - 1;
      for (let i = 0; i <= wide; i += 1) {
        const share = (around[from][i] - (closed ? around[from][front] : girth[from] / 2)) / girth[from];
        const near = [j - 1, j].filter((k) => k >= 0 && k < last && mean[k] > 1e-6);
        const tall = sum(near.map((k) => steps[k][i])) / sum(near.map((k) => mean[k]));
        at.set([share, heights[j], girth[j] / cell], rows[j][i] * 3);
        high[rows[j][i]] = (tall * unit) / cell;
      }
    }
    return { id, at, high };
  }
}
