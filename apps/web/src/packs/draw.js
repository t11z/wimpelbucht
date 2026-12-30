/*
 * From the drawings of the packs to something that stands in the scene. A drawing is data. Here the game lends it its
 * shapes, and those are all that a drawing can reach.
 */
import { draw, inkOf } from '@wimpelbucht/packs/draw';
import * as THREE from 'three';
import { picture, sheet, write } from '../bay.js';
import {
  ball,
  band,
  grid,
  Kit,
  limb,
  OPEN,
  paint,
  plate,
  put,
  ring,
  SHARED,
  slab,
  sweep,
  through,
  tile,
  toon,
  turned,
  VEIL,
} from '../kit.js';
import { yearOf } from '../season.js';
import { crag } from '../voyage/flotsam.js';

const DEG = Math.PI / 180;
const LENT = {
  vector: (x, y, z) => new THREE.Vector3(x, y, z),
  through,
  ball,
  slab,
  turned,
  limb,
  sweep,
  band,
  ring,
  // Paper in a pack is as thin as it says.
  plate: (path, thick, edge, seg) => plate(path, thick, edge, seg, 0),
  crag,
  grid,
  put,
  paint,
  tile,
};
const drawn = ({ parts, tones }) => draw(LENT, { parts }, tones);

/** What the wind and the year do to a part, by what it is made of. Everything else is plain, and only snow lies on it. */
export const MATTERS = {
  leaf: { wave: 0.35, rooted: true, veil: true, leaf: true, snow: true },
  needle: { wave: 0.2, rooted: true, veil: true, snow: true },
  grass: { wave: 2, rooted: true, side: THREE.DoubleSide, leaf: true },
};
const climates = new Map();
/** The materials for all that is out of doors. climate: the season that never ends on the island where it stands. */
export function outdoors(climate) {
  if (!climates.has(climate)) {
    const uniforms = yearOf(climate);
    const grown = Object.entries(MATTERS).map(([matter, how]) => [matter, toon({ ...how, uniforms })]);
    const plain = climate ? toon({ veil: true, snow: true, uniforms }) : OPEN;
    climates.set(climate, { plain, ...Object.fromEntries(grown) });
  }
  return climates.get(climate);
}
/** One of the tones of a pack, as the shapes of the game take it. */
export const toneOf = ({ tones }, name) => inkOf(tones[name]);

/* ------------------------------------------------------------------ as a part of something larger */

/** All shapes of a drawing where they are as long as nothing moves, each with what it is made of. */
const still = ({ id, places, shapes, joints }, without) => {
  if (without.includes(id)) return [];
  const all = [...shapes]
    .flatMap(([matter, list]) => list.map((shape) => ({ matter, shape })))
    .concat(joints.flatMap((joint) => still(joint, without)));
  for (const { shape } of all) for (const place of places) put(shape, place);
  return all;
};
/** What of a drawing can become a part of something larger, and what cannot. A group may be in both of them. */
export function halves(parts) {
  const [rests, lives] = [[], []];
  for (const part of parts) {
    if (part.shape !== 'group') {
      (['joint', 'lid', 'words'].includes(part.shape) ? lives : rests).push(part);
      continue;
    }
    const [one, other] = halves(part.parts);
    if (one.length) rests.push({ ...part, parts: one });
    if (other.length) lives.push({ ...part, parts: other });
  }
  return [rests, lives];
}
/** Is this only made of shapes, so that all of it can become a part of something larger? Whatever wears a hat cannot. */
export const isStill = ({ parts, wears }) => !wears && !halves(parts)[1].length;
/** Adds a drawing to a kit that holds more than this one thing. without: joints that are left out, with all that hangs on them. */
export function into(kit, one, { without = [] } = {}) {
  kit.parts.push(...still(drawn(one), without).map(({ shape }) => shape));
  return kit;
}
/** The shapes of a drawing that never moves, in a kit for each of the things they are made of. */
export function kitsOf(one) {
  const kits = new Map();
  for (const { matter, shape } of still(drawn(one), [])) {
    if (!kits.has(matter)) kits.set(matter, new Kit());
    kits.get(matter).parts.push(shape);
  }
  return kits;
}
/**
 * Many drawings that never move, as few meshes: one for each of the things they are made of. A thousand small ones would
 * take the device longer to draw.
 */
export class Crowd {
  /** By what it is made of: the shapes, and for each of them how high the ground is on which it stands. */
  #all = new Map();
  /** place: { x, y, z, turn } in radians. */
  add(one, { x, y, z, turn }) {
    for (const { matter, shape } of still(drawn(one), [])) {
      shape.rotateY(turn);
      shape.translate(x, y, z);
      if (!this.#all.has(matter)) this.#all.set(matter, []);
      this.#all.get(matter).push({ shape, foot: y });
    }
  }
  /** material: for whatever is plain. climate: as in outdoors(). */
  meshes({ material = VEIL, climate } = {}) {
    const made = { ...outdoors(climate), plain: material };
    return [...this.#all].map(([matter, list]) => {
      const kit = new Kit();
      kit.parts.push(...list.map(({ shape }) => shape));
      const mesh = kit.mesh([0, 0, 0], made[matter]);
      if (matter === 'plain') return mesh;
      const feet = list.flatMap(({ shape, foot }) => new Array(shape.attributes.position.count).fill(foot));
      mesh.geometry.setAttribute('foot', new THREE.BufferAttribute(new Float32Array(feet), 1));
      return mesh;
    });
  }
}

/* ------------------------------------------------------------------ as something of its own */

/** Frames one inside the other, the first place is the innermost. */
function frames(places) {
  const all = (places.length ? places : [{}]).map(({ p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] }) => {
    const group = new THREE.Group();
    group.position.set(...p);
    group.rotation.set(...r.map((v) => v * DEG));
    group.scale.set(...s);
    return group;
  });
  for (const [n, group] of all.entries()) if (n) group.add(all[n - 1]);
  return { inner: all[0], outer: all.at(-1) };
}
/**
 * Letters on a sheet: in its middle, a hair lower, because capitals have nothing below the line. Never wider than the sheet.
 * veil: whether what they are written on makes room when it stands before the camera. Then they do so as well.
 */
function lettering({ words: { size, text, high }, ink: [light, shade, , glow], back }, veil) {
  const [w, h] = size;
  const drawing = picture(
    w,
    h,
    (ctx) => {
      if (back) {
        ctx.fillStyle = back[0];
        ctx.fillRect(0, 0, w, h);
      }
      ctx.textBaseline = 'middle';
      ctx.fillStyle = light;
      write(ctx, text.de, w / 2, h * 0.54, high, { most: w * 0.96, align: 'center' });
    },
    { scale: 200 },
  );
  return sheet(w, h, drawing, { shade, glow, veil });
}

/**
 * A drawing that stands in the scene by itself, with a frame of its own for every joint.
 * joints: by name, each { group, at, turn }, which is where it rests. lids: the cloths before round windows, all the way
 * down, each { mesh, r, shut, rest }. material, climate: as for a crowd.
 */
export function body(one, { material = VEIL, climate } = {}) {
  const made = { ...outdoors(climate), plain: material };
  const joints = new Map();
  const lids = [];
  const build = ({ id, places, shapes, words, lids: cloths, joints: more }) => {
    const { inner, outer } = frames(places);
    for (const [matter, list] of shapes) {
      const kit = new Kit();
      kit.parts.push(...list);
      inner.add(kit.mesh([0, 0, 0], made[matter]));
    }
    for (const text of words) {
      const at = frames(text.places);
      at.inner.add(lettering(text, material !== SHARED));
      inner.add(at.outer);
    }
    for (const { lid, shape, places: where } of cloths) {
      const cloth = new Kit();
      cloth.parts.push(shape);
      const mesh = cloth.mesh([0, 0, 0], material);
      mesh.castShadow = false;
      const at = frames(where);
      at.inner.add(mesh);
      inner.add(at.outer);
      lids.push({ mesh, r: lid.r, shut: lid.shut, rest: mesh.geometry.attributes.position.array.slice() });
    }
    for (const joint of more) inner.add(build(joint));
    if (id) joints.set(id, { group: inner, at: inner.position.clone(), turn: inner.quaternion.clone() });
    return outer;
  };
  return { group: build(drawn(one)), joints, lids };
}

/* ------------------------------------------------------------------ what one bumps into */

/**
 * The solids of a drawing that stands at { x, y, z, turn }, for the ground under the feet. What only begins above the head
 * stops nobody, but the camera must not look through it. Whatever is low enough for that one leaps over, see leap.ts.
 */
export function solidOf({ solid, hurdle = null }, { x, y = 0, z, turn = 0 }) {
  const { round = [], boxes = [] } = solid ?? {};
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const at = (u, v) => ({ x: x + u * c + v * s, z: z - u * s + v * c });
  return {
    circles: round.map(({ x: u, z: v, r, high }) => ({
      ...at(u, v),
      r,
      ...(high !== undefined && { high: y + high }),
    })),
    boxes: boxes.map(({ x: u, z: v, w, d, turn: own = 0, low, high }) => ({
      place: { ...at(u, v), turn: turn + own * DEG },
      x: 0,
      z: 0,
      ...(low === undefined ? { w, d } : { w: -9, d: -9, low: y + low, wide: [w, d], roof: low > 1 }),
      ...(high !== undefined && { high: y + high }),
    })),
    bars: hurdle ? [{ x, z, turn, wide: hurdle.wide, high: hurdle.high }] : [],
  };
}
