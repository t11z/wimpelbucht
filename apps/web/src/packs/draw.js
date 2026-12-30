/*
 * From the drawings of the packs to something that stands in the scene. A drawing is data. Here the game lends it its
 * shapes, and those are all that a drawing can reach.
 */
import { draw, inkOf } from '@wimpelbucht/packs/draw';
import * as THREE from 'three';
import { picture, sheet, write } from '../bay.js';
import { ball, band, grid, Kit, limb, paint, plate, put, ring, slab, sweep, through, turned, VEIL } from '../kit.js';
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
  plate,
  crag,
  grid,
  put,
  paint,
};
const drawn = ({ parts, tones }) => draw(LENT, { parts }, tones);

/** One of the tones of a pack, as the shapes of the game take it. */
export const toneOf = ({ tones }, name) => inkOf(tones[name]);

/* ------------------------------------------------------------------ as a part of something larger */

/** All shapes of a drawing where they are as long as nothing moves. */
const still = ({ id, places, shapes, joints }, without) => {
  if (without.includes(id)) return [];
  const all = [...shapes.values()].flat().concat(joints.flatMap((joint) => still(joint, without)));
  for (const shape of all) for (const place of places) put(shape, place);
  return all;
};
/** Is this only made of shapes, so that it can become a part of something larger? Letters, lids, joints and hats cannot. */
export const isStill = ({ parts, wears }) =>
  !wears &&
  parts.every((part) => !['joint', 'lid', 'words'].includes(part.shape) && (part.shape !== 'group' || isStill(part)));
/** Adds a drawing to a kit that holds more than this one thing. without: joints that are left out, with all that hangs on them. */
export function into(kit, one, { without = [] } = {}) {
  kit.parts.push(...still(drawn(one), without));
  return kit;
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
/** Letters on a sheet: in its middle, a hair lower, because capitals have nothing below the line. Never wider than the sheet. */
function lettering({ words: { size, text, high }, ink: [light, shade, , glow], back }) {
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
  return sheet(w, h, drawing, { shade, glow, veil: true });
}

/**
 * A drawing that stands in the scene by itself, with a frame of its own for every joint.
 * joints: by name, each { group, at, turn }, which is where it rests. lids: the cloths before round windows, all the way
 * down, each { mesh, r, shut, rest }.
 */
export function body(one, { material = VEIL } = {}) {
  const joints = new Map();
  const lids = [];
  const build = ({ id, places, shapes, words, lids: cloths, joints: more }) => {
    const { inner, outer } = frames(places);
    const kit = new Kit();
    kit.parts.push(...[...shapes.values()].flat());
    if (kit.parts.length) inner.add(kit.mesh([0, 0, 0], material));
    for (const text of words) {
      const at = frames(text.places);
      at.inner.add(lettering(text));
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
 * stops nobody, but the camera must not look through it.
 */
export function solidOf({ solid }, { x, y = 0, z, turn = 0 }) {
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
  };
}
