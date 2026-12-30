/*
 * Somebody with arms and legs, out of a pack. Their drawing says what they look like and where they bend. Here it becomes a
 * figure like those the game has itself, so everybody walks, sits, sleeps, waves and looks around in the same way, and
 * whoever moves in with a pack feels at home in all that the others can do.
 */
import { pairOf } from '@wimpelbucht/packs/draw';
import * as THREE from 'three';
import { clamp, ease, SEAT } from '../actors.js';
import { Face } from '../faces.js';
import { joint, UNIT } from '../figures/figures.js';
import { Kit, lifted, paint, SHARED, toon } from '../kit.js';
import { drawFace } from '../look.js';
import { CALM, movers, opens } from './alive.js';
import { into, body as made } from './draw.js';
import { asSvg } from './sketch.js';

/** So many units of the drawings are a metre. */
const METRE = 1 / UNIT;
/** Faces are drawn for a head that is so many units wide to each side. On a larger one their lines are thicker. */
const HEAD = 110;
/** Pixels for a unit of such a face. */
const SHARP = 3;
/** The face lies so many units above the head. */
const ABOVE = 1.2;
/** A head takes no shadow from its own hat, or its face looks stained. */
const SKIN = toon({ aloof: '1.0' });

/** What the parts of a face are called where faces are drawn, see look.js. */
const EYES = { round: 'rund', cat: 'katze', almond: 'mandel', button: 'knopf', sleepy: 'muede' };
const PUPILS = { slit: 'schlitz', star: 'stern', heart: 'herz' };
const TEETH = { rabbit: 'hase', fang: 'zahn', gap: 'luecke', braces: 'spange' };
const CHEEKS = { blush: 'rot', circles: 'kreise', freckles: 'punkte' };
/** How far the lids of a sleepy one hang down. */
const DROWSY = 0.36;

/** All corners of what hangs here, in its own frame. */
function pointsOf(node, visit) {
  node.updateWorldMatrix(true, true);
  const inward = node.matrixWorld.clone().invert();
  const [own, at] = [new THREE.Matrix4(), new THREE.Vector3()];
  node.traverse((o) => {
    const place = o.geometry?.attributes.position;
    if (!place) return;
    own.multiplyMatrices(inward, o.matrixWorld);
    for (let i = 0; i < place.count; i += 1) visit(at.fromBufferAttribute(place, i).applyMatrix4(own));
  });
}
function boxOf(node, wanted = () => true) {
  const box = new THREE.Box3();
  pointsOf(node, (p) => wanted(p) && box.expandByPoint(p));
  return box;
}

/* ------------------------------------------------------------------ the face */

/**
 * The picture for the front of a head, and which part of the head it covers: [left, top, right, bottom], y down. Both are
 * measured so that every head is as wide as HEAD.
 */
async function pictureOf({ ink, eyes, brows, mouth, cheeks, marks }, wide) {
  const unit = HEAD / wide;
  const [ex, ey] = eyes.at.map((v) => v * unit);
  const [rx, ry] = eyes.size.map((v) => v * unit);
  const at = {
    ex,
    ey,
    eye: { rx, ry, r: 0.77 * Math.min(rx, ry) },
    // Whoever has no mouth has one all the same, which nobody sees, because it is what moods are told with.
    my: mouth ? mouth.at * unit : ey - ry * 2,
    mouth: mouth ? mouth.wide * unit : 1,
    bows: mouth?.look === 'snout',
    hidden: !mouth,
  };
  const recipe = {
    eyes: EYES[eyes.look],
    pupils: PUPILS[eyes.pupil],
    lashes: eyes.lashes,
    brows: brows ? { thick: 'dick' }[brows.look] : 'keine',
    teeth: TEETH[mouth?.teeth] ?? 'keine',
    cheeks: CHEEKS[cheeks?.look] ?? 'keine',
    hair: 'keine',
    colours: {
      fur: '#FFFFFF',
      line: ink,
      iris: eyes.iris,
      bead: eyes.iris,
      brows: brows?.ink,
      blush: cheeks?.ink ?? '#FFFFFF',
      freckles: cheeks?.ink,
      mark: '#B9C6DA',
    },
  };
  const still = marks ? asSvg(marks, { ink }, unit) : [];

  // Brows fly up and eyes grow wide, and all of that needs room as well.
  const deep = Math.max(17, at.mouth);
  const boxes = [
    { x: ex + (rx + 10) * 1.16 + 2, top: ey + ry * 1.25 + 42, low: ey - ry * 1.3 - 4 },
    ...(cheeks ? [{ x: ex + rx + 20, top: ey, low: ey - ry - 26 }] : []),
    ...(mouth ? [{ x: deep + 6, top: at.my + 12, low: at.my - deep - 6 }] : []),
  ];
  for (const { area, stroke, oval, wide: edge = 0 } of marks ?? []) {
    const [u, v, a, b] = oval ?? [0, 0, 0, 0];
    for (const [x, y] of area ??
      stroke ?? [
        [u + a, v + b],
        [u - a, v - b],
      ])
      boxes.push({ x: (Math.abs(x) + edge) * unit, top: (y + edge) * unit, low: (y - edge) * unit });
  }
  const x = Math.max(...boxes.map((one) => one.x));
  const region = [-x, -Math.max(...boxes.map((one) => one.top)), x, -Math.min(...boxes.map((one) => one.low))];
  const face = await Face.of(drawFace(recipe, at), region, { still, scale: SHARP });
  if (eyes.look === 'sleepy') {
    Object.assign(face, { drowsy: DROWSY, key: '' });
    face.draw();
  }
  return { face, region };
}

/**
 * The skin that carries the picture: whatever of a head looks to the front where the picture is. head: a shape in the units of
 * the drawings. share: how much of a unit of the face one of those is.
 */
function maskOf(head, [x0, y0, x1, y1], share) {
  const { position, normal } = head.attributes;
  const { array: index } = head.index;
  const [at, out, uv] = [[], [], []];
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    const [a, b, c] = corners.map((k) => [position.getX(k) * share, position.getY(k) * share]);
    // Seen from the front, its corners go round to the left.
    if ((b[0] - a[0]) * (c[1] - a[1]) <= (b[1] - a[1]) * (c[0] - a[0])) continue;
    const [xs, ys] = [0, 1].map((axis) => [a[axis], b[axis], c[axis]]);
    if (Math.max(...xs) < x0 || Math.min(...xs) > x1 || Math.max(...ys) < -y1 || Math.min(...ys) > -y0) continue;
    for (const [m, k] of corners.entries()) {
      n.fromBufferAttribute(normal, k);
      p.fromBufferAttribute(position, k).addScaledVector(n, ABOVE);
      at.push(p.x, p.y, p.z);
      out.push(n.x, n.y, n.z);
      uv.push(([a, b, c][m][0] - x0) / (x1 - x0), ([a, b, c][m][1] + y1) / (y1 - y0));
    }
  }
  const mask = new THREE.BufferGeometry();
  mask.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  mask.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3));
  mask.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return paint(mask, ['#FFFFFF', '#E9DCE6', 0, 0]);
}

/** A head without anything on it but its face. */
async function headOf({ skull, face: drawn }, tones) {
  const shape = into(new Kit(), { parts: skull, tones }).geometry();
  shape.scale(METRE, METRE, METRE);
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox;
  const wide = (max.x - min.x) / 2;
  const { face, region } = await pictureOf(drawn, wide * UNIT);
  const mask = maskOf(shape, region, HEAD / wide);
  // Both are lit alike, from a little further up than they are.
  const middle = (min.z + max.z) / 2;
  for (const one of [shape, mask]) {
    one.translate(0, 0, -middle);
    lifted(one, 0.28).translate(0, 0, middle);
  }
  const meshes = [
    new THREE.Mesh(shape, SKIN),
    new THREE.Mesh(mask, toon({ map: face.texture, transparent: true, decal: 2, aloof: '1.0' })),
  ];
  meshes[0].castShadow = true;
  meshes[1].renderOrder = 2;
  for (const mesh of meshes) mesh.receiveShadow = true;
  return { face, meshes, crown: { wide: wide * 2, top: max.y, deep: middle } };
}

/* ------------------------------------------------------------------ the whole figure */

/** id: who it is. one: how they come with the pack, see art.js. */
export async function figureOf(id, { body: { legs, trunk, arms, head, moves = [] }, tones }) {
  const root = new THREE.Group();
  const hop = joint(root, [0, 0, 0]);
  const joints = new Map();
  /** Something that turns around its hinge, with all that is drawn on it, in the units of the drawings. */
  function hang(parent, hinge, parts, more = []) {
    const pivot = hinge.map((v) => v * METRE);
    const own = parts.length ? made({ parts, tones }, { material: SHARED }) : { group: new THREE.Group(), joints: [] };
    own.group.traverse((o) => {
      o.position.multiplyScalar(METRE);
      o.geometry?.scale(METRE, METRE, METRE);
    });
    const all = [...more, ...own.group.children];
    for (const node of all) {
      if (node.geometry) node.geometry.translate(...pivot.map((v) => -v));
      else node.position.sub(new THREE.Vector3(...pivot));
    }
    for (const [name, one] of own.joints) joints.set(name, { ...one, at: one.group.position.clone() });
    return joint(parent, pivot, ...all);
  }
  const both = (parent, { hinge: [x, y, z], ...pair }) =>
    pairOf(pair).map((parts, n) => hang(parent, [n ? x : -x, y, z], parts));

  const feet = both(hop, legs);
  const middle = hang(hop, trunk.hinge, trunk.parts);
  const lap = boxOf(middle).min.y + trunk.hinge[1] * METRE;
  /** What hangs on the body and gives way when they lie down. */
  const loose = middle.children.filter((node) => !node.geometry);
  const hands = both(middle, arms);
  const { face, meshes, crown } = await headOf(head, tones);
  const top = hang(middle, head.hinge, head.parts ?? [], meshes);
  const [, neck, nape] = head.hinge.map((v) => v * METRE);

  /* what the game wants to know about a body, measured on the body itself */

  const arm = hang(new THREE.Group(), arms.hinge, arms.parts);
  const low = boxOf(arm).min.y;
  const palm = boxOf(arm, ({ y }) => y < low * 0.8);
  // Whoever sits rests on the thighs, or on whatever of the body is lower than they are.
  const hip = legs.hinge[1] * METRE;
  const thigh = -boxOf(feet[1], ({ y }) => y > -40 && y < 16).min.z;
  const under = Math.min(lap, hip - Math.max(0, thigh) - 9);

  const now = { ...CALM };
  const { put } = movers(joints, moves, now, METRE);
  put();
  root.scale.setScalar(UNIT);
  return {
    id,
    root,
    hop,
    trunk: middle,
    head: top,
    legs: feet,
    armL: hands[0],
    armR: hands[1],
    face,
    loose,
    height: boxOf(hop).max.y * UNIT,
    grip: [(palm.min.x + palm.max.x) / 2, low * 0.94, (palm.min.z + palm.max.z) / 2],
    crown: { wide: crown.wide, top: crown.top - neck, deep: crown.deep - nape },
    sinks: under - SEAT * METRE,
    live({ t, dt, step, s, mood, talking, gaze, joy }) {
      Object.assign(now, { t, mood, talks: talking ? t + 1 : 0, jump: joy ? t - 0.45 : -9, step: step * s });
      now.gaze = [clamp(gaze.x, -1, 1), clamp(gaze.y * 2, -1, 0.4)];
      now.open += (opens(now) - now.open) * ease(16, dt);
      put();
    },
  };
}
