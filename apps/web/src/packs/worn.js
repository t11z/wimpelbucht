/*
 * What everybody wears as long as a law wants it so: something over the head, or under the nose. A pack draws it for a head
 * that is a metre wide. Here it finds its place on everybody, whatever hair, hat or face they have.
 */
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { Kit, toon, VEIL } from '../kit.js';
import { art } from './art.js';
import { into } from './draw.js';

const DEG = Math.PI / 180;
const CLOTH = toon();
/** Nobody gets one that is larger than this, compared to their head. */
const LARGER = 1.16;
const cut = new Map();
/** The shape of something that is worn. All of them share it. */
function shapeOf(island, thing) {
  const key = `${island} ${thing}`;
  const one = art.islands[island];
  if (!cut.has(key)) {
    const shape = into(new Kit(), { ...one, ...one.things[thing] }).geometry();
    shape.computeBoundingBox();
    cut.set(key, shape);
  }
  return cut.get(key);
}
function put(shape, parent, at, size, material = CLOTH) {
  const one = new THREE.Mesh(shape, material);
  one.position.copy(at);
  one.scale.setScalar(size);
  one.castShadow = one.receiveShadow = true;
  parent.add(one);
  return one;
}

/** The picture that lies on the front of a head, and every point of the head in its own frame. */
function pointsOf({ head, face }) {
  head.updateWorldMatrix(true, true);
  const inward = head.matrixWorld.clone().invert();
  const all = [];
  let front = null;
  const visit = (o) => {
    if (!o.visible) return;
    const at = o.geometry?.attributes.position;
    if (at) {
      const own = inward.clone().multiply(o.matrixWorld);
      const points = Array.from({ length: at.count }, (_, i) =>
        new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(own),
      );
      if (o.material.map === face.texture) front = { points, geometry: o.geometry };
      all.push(...points);
    }
    for (const child of o.children) visit(child);
  };
  visit(head);
  return front && { all, front };
}
/**
 * How wide a head is, where its middle is on top, and how high up hair and hats go there. Most faces go all around the front of
 * their head. Whoever's does not says how large the head is: crown: { wide, top, deep }, where deep is how far in front of the
 * neck its middle lies.
 */
function crownOf({ crown }, { all, front }) {
  const { min, max } = new THREE.Box3().setFromPoints(front.points);
  const wide = crown?.wide ?? max.x - min.x;
  const top = crown
    ? new THREE.Vector3(0, crown.top, crown.deep ?? 0)
    : new THREE.Vector3((max.x + min.x) / 2, max.y, min.z);
  const near = all.filter((p) => Math.hypot(p.x - top.x, p.z - top.z) < wide * 0.2);
  return { wide, top, high: Math.max(top.y, ...near.map((p) => p.y)) };
}
/** So wide a shape is at so many heights, from a fifth of a head below its top to a whole one above. A handle does not count. */
const LEVELS = Array.from({ length: 13 }, (_, n) => n / 10 - 0.2);
const SIDES = 8;
function girthOf(shape) {
  const { position } = shape.attributes;
  const girth = LEVELS.map(() => Array(SIDES).fill(0));
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const side = Math.floor((Math.atan2(z, x) / Math.PI + 1) * (SIDES / 2)) % SIDES;
    LEVELS.forEach((level, n) => {
      if (Math.abs(level - y) < 0.12) girth[n][side] = Math.max(girth[n][side], Math.hypot(x, z));
    });
  }
  return girth.map((sides) => Math.min(...sides));
}
/** How much larger something has to be so that thick hair fits under it. Ears may look out. */
function roomFor(shape, { wide, top }, all) {
  const girth = girthOf(shape);
  const wants = all.flatMap((p) => {
    const most = girth[Math.round((p.y - top.y) / wide / 0.1 + 2)];
    return most ? [Math.hypot(p.x - top.x, p.z - top.z) / wide / most] : [];
  });
  return clamp(wants.sort((a, b) => a - b)[Math.floor(wants.length * 0.98)] ?? 1, 1, 1.5);
}
/** The upper edge of a drawn mouth, as a share of its picture: from the left and from below. Nothing for whoever has none. */
function brimOf(mouth) {
  const { width, height } = mouth;
  const { data } = mouth.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, width, height);
  const [columns, rows] = [[], []];
  for (let i = 3; i < data.length; i += 4)
    if (data[i] > 90) {
      const n = (i - 3) / 4;
      columns.push(n % width);
      rows.push(Math.floor(n / width));
    }
  return columns.length && [columns.reduce((sum, x) => sum + x, 0) / columns.length / width, 1 - rows[0] / height];
}
/** Where the mouth of somebody is, on the picture that lies on their head. */
function lipOf({ front }, face) {
  const brim = brimOf(face.mouths['mo-smile']);
  if (!brim) return null;
  const [u, v] = brim;
  const { uv } = front.geometry.attributes;
  const index = front.geometry.index?.array ?? front.points.map((_, i) => i);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const [cx, cy] = [uv.getX(c), uv.getY(c)];
    const [ax, ay, bx, by] = [uv.getX(a) - cx, uv.getY(a) - cy, uv.getX(b) - cx, uv.getY(b) - cy];
    const whole = ax * by - bx * ay;
    if (Math.abs(whole) < 1e-12) continue;
    const ka = ((u - cx) * by - bx * (v - cy)) / whole;
    const kb = (ax * (v - cy) - (u - cx) * ay) / whole;
    if (ka < 0 || kb < 0 || ka + kb > 1) continue;
    return new THREE.Vector3()
      .addScaledVector(front.points[a], ka)
      .addScaledVector(front.points[b], kb)
      .addScaledVector(front.points[c], 1 - ka - kb);
  }
  return null;
}

/** The hat and the hair somebody has as ever. A headscarf is no hat, because there is no hair under it. */
function ownOf({ recipe, parts, hat = null }) {
  if (!recipe) return { hat };
  return { hat: recipe.wear.hat?.kind === 'kopftuch' ? null : parts.get('hat head'), hair: parts.get('hair') };
}

/**
 * Whatever came with a pack and has a place for it wears it as well: { made, wears } is what draw.js has made of a thing, and
 * what its drawing says. Returns how to take it off again.
 */
export function dressed(island, { thing, on }, all) {
  const shape = shapeOf(island, thing);
  const worn = all.flatMap(({ made, wears }) => {
    const perch = wears?.[on];
    if (!perch) return [];
    const { joint, at, turn = [0, 0, 0], size } = perch;
    const one = put(shape, joint ? made.joints.get(joint).group : made.group, new THREE.Vector3(...at), size, VEIL);
    one.rotation.set(...turn.map((v) => v * DEG));
    return [one];
  });
  return () => {
    for (const one of worn) one.removeFromParent();
  };
}
/** Puts it on somebody. Returns how to take it off again, or null if there is no place for it. See custom.wears in actors.js. */
export const wearing =
  (island, { thing, on }) =>
  (figure) => {
    const shape = shapeOf(island, thing);
    const { hat, hair } = on === 'head' ? ownOf(figure) : {};
    if (hat) hat.visible = false;
    const head = pointsOf(figure);
    if (!head) return null;
    const crown = crownOf(figure, head);
    const { wide, top, high } = crown;
    if (on === 'lip') {
      const lip = lipOf(head, figure.face);
      const one = lip && put(shape, figure.head, lip, wide);
      return one && (() => one.removeFromParent());
    }
    // Thick hair gets a larger one and is pressed together a little as well.
    const room = hair ? roomFor(shape, crown, head.all) : 1;
    const size = wide * Math.min(room, LARGER);
    hair?.scale.set(size / wide / room, 1, size / wide / room);
    // It hides whatever is on the head. If that is higher than it is itself, it sits so much higher that nothing gets through.
    top.y += Math.max(0, high + wide * 0.03 - top.y - size * shape.boundingBox.max.y);
    const one = put(shape, figure.head, top, size);
    return () => {
      one.removeFromParent();
      hair?.scale.set(1, 1, 1);
      if (hat) hat.visible = true;
    };
  };
