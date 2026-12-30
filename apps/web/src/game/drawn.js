/*
 * What one really sees of something. The body of a thing is a post with room to spare: a berg, a boat or an oven fills a
 * part of it, and the rest is air, with ground behind it that somebody may want to walk on. Whoever points at air does not
 * mean the thing. So here are the triangles that are drawn inside a body, and how far away a line of sight meets the first
 * of them that shows it its face.
 *
 * Whoever walks around is not a part of anything, and neither is what grows there by the hundred. What lies on the ground
 * as flat as a mat is the ground.
 */
import * as THREE from 'three';
import { dissolves } from '../kit.js';

/** A smaller body than this has no air in it worth speaking of, and a finger is glad about every bit of it. Metres. */
const ROUGH = { r: 0.7, tall: 0.4 };
/** Not farther than this from the ground, and it belongs to the ground. Metres. */
const FLAT = 0.14;
/** After so many seconds one looks whether something has moved: a boat rocks, and what has just been built still grows. */
const FRESH = 2;
/** So much of the way from its corner to its middle. */
const INWARDS = 0.35;
/** So many triangles are looked at together. What was drawn one after the other mostly lies side by side. */
const LOT = 48;
/** A line of sight bends as the world does. For so many metres it is as good as straight, and so far it reaches. */
const [STRAIGHT, FAR] = [3, 70];

/** A thing with a body that only counts where something is drawn in it. */
export const seen = (thing) =>
  thing.body?.r >= ROUGH.r && thing.body.tall >= ROUGH.tall
    ? { ...thing, body: { ...thing.body, drawn: true } }
    : thing;

const isSolid = ({ visible, colorWrite, transparent, depthWrite }) =>
  visible && colorWrite && (depthWrite || !transparent);
const V = () => new THREE.Vector3();
const [box, room] = [new THREE.Box3(), new THREE.Box3()];
const [from, to, spot] = [V(), V(), V()];

/** Does something of this mesh reach into the room? */
function reaches({ geometry, matrixWorld }) {
  if (!geometry.attributes.position) return false;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return box.copy(geometry.boundingBox).applyMatrix4(matrixWorld).intersectsBox(room);
}
/** As long as this stays the same, a mesh is where it was and looks as it did. */
const stateOf = ({ geometry: { uuid, attributes, drawRange }, matrixWorld: { elements } }) =>
  [uuid, attributes.position.version, drawRange.count, ...elements.map((n) => Math.round(n * 200))].join();

/** The triangles of this mesh that reach into the room, nine numbers for each, unless isGround(x, y, z) for its corners. */
function collect(mesh, isGround) {
  const { geometry, matrixWorld } = mesh;
  const { index, drawRange } = geometry;
  const { position } = geometry.attributes;
  const [material] = [mesh.material].flat();
  const at = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1)
    spot
      .fromBufferAttribute(position, i)
      .applyMatrix4(matrixWorld)
      .toArray(at, i * 3);
  const { min, max } = room;
  /** Do three corners and what lies between them get in between low and high? n: along which axis. */
  const within = (a, b, c, n, low, high) =>
    Math.max(at[a + n], at[b + n], at[c + n]) >= low && Math.min(at[a + n], at[b + n], at[c + n]) <= high;
  // A plank ends where the ground ends. So one asks a little farther in from its corners, and first of all in its middle.
  const lies = (corners) => {
    const [x, y, z] = [0, 1, 2].map((n) => (at[corners[0] + n] + at[corners[1] + n] + at[corners[2] + n]) / 3);
    const inwards = (from, to) => from + (to - from) * INWARDS;
    return (
      isGround(x, y, z, 4 * FLAT) &&
      corners.every((k) => isGround(inwards(at[k], x), inwards(at[k + 1], y), inwards(at[k + 2], z), FLAT))
    );
  };
  const found = [];
  const push = (...corners) => {
    for (const k of corners) found.push(at[k], at[k + 1], at[k + 2]);
  };
  // A mirrored shape is wound the other way round.
  const mirrored = matrixWorld.determinant() < 0;
  const [front, behind] = [material.side !== THREE.BackSide, material.side !== THREE.FrontSide];
  const end = Math.min((index ?? position).count, drawRange.start + drawRange.count) - 2;
  for (let i = drawRange.start; i < end; i += 3) {
    const a = 3 * (index ? index.getX(i) : i);
    const b = 3 * (index ? index.getX(i + 1) : i + 1);
    const c = 3 * (index ? index.getX(i + 2) : i + 2);
    if (!within(a, b, c, 0, min.x, max.x) || !within(a, b, c, 2, min.z, max.z) || !within(a, b, c, 1, min.y, max.y))
      continue;
    if (isGround && lies([a, b, c])) continue;
    if (mirrored ? behind : front) push(a, b, c);
    if (mirrored ? front : behind) push(a, c, b);
  }
  return { glass: dissolves(material), found };
}

/** All triangles of these parts, and for every lot of them the box they lie in: three numbers for its low corner, three more for the other. */
function sorted(parts) {
  const all = new Float32Array(parts.reduce((sum, { found }) => sum + found.length, 0));
  let end = 0;
  for (const { found } of parts) {
    all.set(found, end);
    end += found.length;
  }
  const boxes = [];
  for (let from = 0; from < end; from += LOT * 9) {
    const around = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = from; i < Math.min(end, from + LOT * 9); i += 1) {
      around[i % 3] = Math.min(around[i % 3], all[i]);
      around[(i % 3) + 3] = Math.max(around[(i % 3) + 3], all[i]);
    }
    boxes.push(around);
  }
  return { all, boxes };
}

/** Does the way from a to b, which is d long, go through this box? */
function crosses(around, a, d) {
  let [from, to] = [0, 1];
  for (let n = 0; n < 3; n += 1) {
    if (Math.abs(d[n]) < 1e-9) {
      if (a[n] < around[n] || a[n] > around[n + 3]) return false;
      continue;
    }
    const [one, two] = [(around[n] - a[n]) / d[n], (around[n + 3] - a[n]) / d[n]];
    from = Math.max(from, Math.min(one, two));
    to = Math.min(to, Math.max(one, two));
    if (from > to) return false;
  }
  return true;
}

/** Which part of the way from a to b one has gone when one meets the face of the first of these triangles, or Infinity. */
function meets({ all, boxes }, a, b) {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const [begins, goes] = [
    [a.x, a.y, a.z],
    [dx, dy, dz],
  ];
  let first = Infinity;
  for (let lot = 0; lot < boxes.length; lot += 1) {
    if (!crosses(boxes[lot], begins, goes)) continue;
    for (let i = lot * LOT * 9; i < Math.min(all.length, (lot + 1) * LOT * 9); i += 9) {
      const [x, y, z] = [all[i], all[i + 1], all[i + 2]];
      const [ux, uy, uz] = [all[i + 3] - x, all[i + 4] - y, all[i + 5] - z];
      const [vx, vy, vz] = [all[i + 6] - x, all[i + 7] - y, all[i + 8] - z];
      const [px, py, pz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
      const det = ux * px + uy * py + uz * pz;
      if (det < 1e-12) continue;
      const [sx, sy, sz] = [a.x - x, a.y - y, a.z - z];
      const u = (sx * px + sy * py + sz * pz) / det;
      if (u < 0 || u > 1) continue;
      const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
      const v = (dx * qx + dy * qy + dz * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const k = (vx * qx + vy * qy + vz * qz) / det;
      if (k >= 0 && k <= 1 && k < first) first = k;
    }
  }
  return first;
}

export class Drawn {
  /** The triangles in the body of each thing that somebody has pointed at. */
  #shapes = new Map();

  /** scene: where everything hangs. floorAt(x, z): how high the ground is there. */
  constructor(scene, floorAt) {
    Object.assign(this, { scene, floorAt });
  }
  /** Something may have come or gone. */
  forget() {
    for (const one of this.#shapes.values()) one.since = -Infinity;
  }
  /**
   * The triangles in the body of this thing, three corners for each: those that stay, and those that may turn to glass.
   * root: what the thing is a part of, if that is known.
   */
  shapeOf({ id, body: { x, z, r, tall, y, above = 0, root = this.scene } }) {
    const last = this.#shapes.get(id);
    const known = last?.x === x && last.z === z ? last : null;
    const now = performance.now() / 1000;
    if (known && now - known.since < FRESH) return known.shape;
    const foot = y ?? Math.max(-0.2, this.floorAt(x, z)) + above;
    room.min.set(x - r, foot - 0.1, z - r);
    room.max.set(x + r, foot + tall, z + r);
    // Whoever knows what belongs to the thing need not tell the ground apart from it.
    const isGround =
      root === this.scene &&
      ((px, py, pz, flat) => {
        const floor = Math.max(0, this.floorAt(px, pz));
        return Math.abs(py - floor) < flat || py < Math.min(foot, floor) + flat;
      });
    const parts = new Map();
    let moved = false;
    const visit = (one) => {
      if (!one.visible || one.userData.walks) return;
      if (one.isMesh && !one.isInstancedMesh && [one.material].flat().every(isSolid) && reaches(one)) {
        const state = stateOf(one);
        const before = known?.parts.get(one);
        moved ||= before?.state !== state;
        parts.set(one, before?.state === state ? before : { state, ...collect(one, isGround) });
      }
      for (const child of one.children) visit(child);
    };
    visit(root);
    const all = [...parts.values()];
    const shape =
      known && !moved && known.parts.size === parts.size
        ? known.shape
        : { firm: sorted(all.filter(({ glass }) => !glass)), glass: sorted(all.filter(({ glass }) => glass)) };
    this.#shapes.set(id, { x, z, parts, shape, since: now });
    return shape;
  }
  /**
   * How far along a line of sight one sees this thing: Infinity if one looks past it, and null if nothing at all is drawn
   * there. sight(s, p): puts p so many metres along that line, see Walk.sight. glass: how far one looks through whatever
   * dissolves, see Walk.glass.
   */
  along(thing, sight, glass = 0) {
    const { x, z, r } = thing.body;
    sight(0, from);
    sight(1, to);
    const [ox, oz, dx, dz] = [from.x - x, from.z - z, to.x - from.x, to.z - from.z];
    const [q, half, off] = [dx * dx + dz * dz, ox * dx + oz * dz, ox * ox + oz * oz - r * r];
    const root = half * half - q * off;
    if (root <= 0 || q < 1e-9) return Infinity;
    const [comes, goes] = [Math.max(0.5, (-half - Math.sqrt(root)) / q), Math.min(FAR, (-half + Math.sqrt(root)) / q)];
    if (goes <= comes) return Infinity;
    const shape = this.shapeOf(thing);
    if (!shape.firm.boxes.length && !shape.glass.boxes.length) return null;
    const first = (some, begins) => {
      for (let s = begins; some.boxes.length && s < goes; s += STRAIGHT) {
        const long = Math.min(STRAIGHT, goes - s);
        const k = meets(some, sight(s, from), sight(s + long, to));
        if (k <= 1) return s + k * long;
      }
      return Infinity;
    };
    return Math.min(first(shape.firm, comes), first(shape.glass, Math.max(comes, glass)));
  }
}
