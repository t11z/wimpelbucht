/*
 * Small pictures that the game takes itself. Whatever has always been there is on a sheet that was drawn beforehand. What
 * comes with a pack cannot be, so its picture is taken as soon as somebody wants to see it, and only once.
 */
import * as THREE from 'three';
import { content } from '../content.js';
import { House } from '../house/house.js';
import { H } from '../house/shape.js';
import { unpack as planOf } from '../house/share.js';
import { placeOf, shapeOf } from '../house/things.js';
import { quality, SHARED, world } from '../kit.js';
import { art } from '../packs/art.js';
import { body } from '../packs/draw.js';
import { standing } from '../packs/planted.js';
import { creature, poseOf } from '../packs/wild.js';
import { painted } from './brush.js';
import { good } from './goods.js';
import { workshop } from './works.js';

const DEG = Math.PI / 180;

/** The camera of the stage draws them as well, because a page has only so many of those. */
let renderer = null;
export const lend = (one) => {
  renderer = one;
};

/* ------------------------------------------------------------------ what a camera sees, on paper */

/** From the light that the camera counts in to what a screen shows. */
const SHOWN = Uint8ClampedArray.from({ length: 256 }, (_, n) => {
  const c = n / 255;
  return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
});
/** What this camera sees of a scene, on a canvas of w by h and with nothing behind it. */
export function photo(scene, camera, w, h) {
  const target = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
  const { background } = scene;
  const was = {
    target: renderer.getRenderTarget(),
    alpha: renderer.getClearAlpha(),
    clear: renderer.getClearColor(new THREE.Color()),
  };
  scene.background = null;
  renderer.setClearColor('#000000', 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  const raw = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(target, 0, 0, w, h, raw);
  renderer.setRenderTarget(was.target);
  renderer.setClearColor(was.clear, was.alpha);
  scene.background = background;
  target.dispose();
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h);
  // The target is upside down, and its colours have been thinned out where one looks through.
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const [from, to] = [((h - 1 - y) * w + x) * 4, (y * w + x) * 4];
      const a = raw[from + 3];
      for (let n = 0; n < 3; n += 1)
        image.data[to + n] = SHOWN[a ? Math.min(255, Math.round((raw[from + n] * 255) / a)) : 0];
      image.data[to + 3] = a;
    }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/* ------------------------------------------------------------------ a studio for one thing at a time */

/** A clear day in summer, whatever it is like outside. */
const DAY = {
  uBend: 0,
  uWind: 0,
  uNear: 0,
  uGrey: 0,
  uSnow: 0,
  uFall: 0,
  uFrost: 0,
  uYoung: 0,
  uSwap: 0,
  uLampOn: 0,
  uAirFrom: 900,
  uAirTo: 1000,
};
/** Does this as if it were such a day, and with shapes as round as on the sheets. */
function byDay(does) {
  const { uLit, uDark } = world;
  const { detail } = quality;
  const was = Object.keys(DAY).map((name) => [name, world[name].value]);
  const light = [uLit.value.clone(), uDark.value.clone()];
  const { shadowMap } = renderer;
  const { needsUpdate } = shadowMap;
  for (const [name, value] of Object.entries(DAY)) world[name].value = value;
  uLit.value.set(1, 1, 1);
  uDark.value.set(1, 1, 1);
  quality.detail = 1;
  shadowMap.needsUpdate = true;
  try {
    return does();
  } finally {
    for (const [name, value] of was) world[name].value = value;
    uLit.value.copy(light[0]);
    uDark.value.copy(light[1]);
    quality.detail = detail;
    shadowMap.needsUpdate = needsUpdate;
  }
}
/** Some of the corners of a thing, enough to know where it ends. */
function cornersOf(thing) {
  const out = [];
  thing.updateMatrixWorld(true);
  thing.traverse((o) => {
    const at = o.geometry?.attributes.position;
    if (!at) return;
    const step = Math.max(1, Math.floor(at.count / 2500));
    for (let i = 0; i < at.count; i += step)
      out.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld));
  });
  return out;
}
/**
 * Puts the camera where all of these corners fill the picture as far as they can. from: degrees around and above. Tells how
 * many metres are in the picture from left to right.
 */
function frame(camera, corners, [yaw, pitch], full) {
  const at = new THREE.Vector3();
  const [side, up, seen] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let far = 8;
  for (let n = 0; n < 12; n += 1) {
    camera.position.setFromSphericalCoords(far, (90 - pitch) * DEG, yaw * DEG).add(at);
    camera.lookAt(at);
    camera.updateMatrixWorld();
    let [l, r, b, t] = [9, -9, 9, -9];
    for (const corner of corners) {
      const { x, y } = seen.copy(corner).project(camera);
      [l, r, b, t] = [Math.min(l, x), Math.max(r, x), Math.min(b, y), Math.max(t, y)];
    }
    const reach = Math.tan((camera.fov / 2) * DEG) * far;
    camera.matrixWorld.extractBasis(side, up, seen);
    at.addScaledVector(side, ((l + r) / 2) * reach * camera.aspect).addScaledVector(up, ((b + t) / 2) * reach);
    far *= Math.max((r - l) / 2, (t - b) / 2) / full;
  }
  return 2 * Math.tan((camera.fov / 2) * DEG) * far * camera.aspect;
}

/** A ready house with everything in it. */
function houseOf(id) {
  const plan = planOf(content.houses[id].house);
  const group = new THREE.Group();
  const house = new House({ ground: () => -0.28 });
  house.show(plan, { still: true });
  for (const thing of plan.things) {
    const mesh = new THREE.Mesh(shapeOf(thing.what, thing.tone), SHARED);
    const [x, z] = placeOf(thing);
    mesh.position.set(x, thing.j * H, z);
    mesh.rotation.y = ((thing.turn ?? 0) * Math.PI) / 2;
    group.add(mesh);
  }
  group.add(house.group);
  for (let n = 0; n < 2; n += 1) house.live(99, { x: 12, y: 8, z: 20 });
  return group;
}
/** What has gone from an island in a case, by "island/thing". */
function goneOf(id) {
  const [island, thing] = id.split('/');
  const one = art.islands[island];
  return body({ ...one, ...one.things[one.cases.gone[thing]] }, { material: SHARED }).group;
}
/**
 * Whoever lives in a hole and answers when somebody asks who has it, by "island/hole", just as they sit or hang in there.
 * There is only their head in the picture, if they have one.
 */
function tenantOf(id) {
  const [island, hole] = id.split('/');
  const { tones, asked, cast } = art.scenes[art.islands[island].peeps[hole].scenes.at(-1).scene];
  const { parts, turn = 0 } = cast[asked.yes.find(({ line }) => line === 'yes').by];
  const { group, joints } = body({ tones, parts }, { material: SHARED });
  const [x, y, z] = Array.isArray(turn) ? turn : [0, turn, 0];
  group.rotation.set(x * DEG, y * DEG, z * DEG);
  group.userData.shows = joints.get('head')?.group;
  return group;
}
/** Somebody from the wild who holds still. Whoever has just been made needs a moment to open their eyes. */
function sitterOf(id) {
  const { group, live } = creature(id);
  for (let t = 0; t < 1.6; t += 0.05) live({ t });
  return group;
}
/** The brush wobbles in another way for everybody, but always in the same for the same one. */
const seedOf = (id) => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 100);
/**
 * How each kind is shown, just as on its sheet. from: degrees around it and above it from where one looks, and how far the
 * picture is tilted, and sun: the same for the light. Both may depend on who it is. full: how much of the picture it fills.
 * by: what becomes of it before it is made smaller.
 */
const KINDS = {
  good: { size: [112, 112], from: [29, 24], sun: [-6, 53], full: 0.94, make: good },
  craft: {
    size: [112, 112],
    from: [24, 13],
    sun: [-10, 53],
    full: 0.94,
    make: (id) => workshop(id, { climate: 'summer' }).group,
  },
  piece: { size: [192, 192], from: [28, 14], sun: [-37, 47], full: 0.9, make: standing },
  gear: {
    size: [192, 192],
    from: [62, 6],
    sun: [20, 50],
    full: 0.9,
    make: (id) => body(art.gear[id], { material: SHARED }).group,
  },
  house: { size: [288, 232], from: [32, 15], sun: [-35, 47], full: 0.92, make: houseOf },
  gone: { size: [192, 192], from: [24, 16], sun: [-12, 50], full: 0.9, make: goneOf },
  suspect: { size: [208, 208], from: [8, 5], sun: [-34, 44], full: 0.68, make: tenantOf },
  wild: {
    size: [176, 176],
    from: poseOf,
    sun: (id) => [poseOf(id)[0] - 34, 53],
    full: 0.926,
    make: sitterOf,
    by: (picture, id) => painted(picture, seedOf(id)),
  },
};

function take(kind, id) {
  const { size, full, make, by } = KINDS[kind];
  const [from, light] = [KINDS[kind].from, KINDS[kind].sun].map((one) => (typeof one === 'function' ? one(id) : one));
  const [w, h] = size;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, w / h, 0.05, 400);
  const [yaw, pitch, tilt = 0] = from;
  camera.up.applyAxisAngle(new THREE.Vector3().setFromSphericalCoords(1, (90 - pitch) * DEG, yaw * DEG), tilt * DEG);
  const sun = new THREE.DirectionalLight(0xffffff, Math.PI);
  const thing = make(id);
  scene.add(thing, sun, sun.target);
  thing.updateMatrixWorld(true);
  const corners = cornersOf(thing.userData.shows ?? thing);
  const { center, radius } = new THREE.Sphere().setFromPoints(corners);
  const wide = frame(camera, corners, from, full);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(1024);
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius });
  Object.assign(sun.shadow.camera, { near: radius, far: radius * 5 });
  sun.shadow.bias = -0.0015;
  sun.shadow.normalBias = Math.min(0.03, radius * 0.02);
  sun.target.position.copy(center);
  sun.position.setFromSphericalCoords(radius * 3, (90 - light[1]) * DEG, light[0] * DEG).add(center);
  // Twice as large first, so that every edge is as soft as on a sheet.
  const large = photo(scene, camera, w * 2, h * 2);
  sun.shadow.map?.dispose();
  thing.traverse((o) => o.geometry?.dispose());
  const foot = new THREE.Vector3().project(camera);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(by ? by(large, id) : large, 0, 0, w, h);
  return { canvas, url: canvas.toDataURL('image/webp', 0.92), wide, foot: [(1 + foot.x) / 2, (1 - foot.y) / 2] };
}

const taken = new Map();
/**
 * The picture of a "good", a "craft", a "piece" for out of doors, "gear" for a boat, a ready "house", of what has "gone" from
 * an island and a "suspect" who may have it, or of somebody from the "wild" as Okto paints them, as { canvas, url }. wide: how
 * many metres it shows from left to right, and foot: where in it the thing stands, as shares from its upper left corner.
 */
export function shot(kind, id) {
  const key = `${kind} ${id}`;
  if (!taken.has(key))
    taken.set(
      key,
      byDay(() => take(kind, id)),
    );
  return taken.get(key);
}

/** Has this picture been taken already? */
export const isTaken = (kind, id) => taken.has(`${kind} ${id}`);
/** Milliseconds between two pictures that nobody waits for. */
const REST = 30;
const asked = new Map();
let last = Promise.resolve();
/**
 * The same picture as a promise. Whoever needs many of them gets one after the other, and in between the game goes on: a
 * painted one takes a slow machine a tenth of a second.
 */
export function soon(kind, id) {
  const key = `${kind} ${id}`;
  if (!asked.has(key)) {
    const before = last.catch(() => {});
    last = before.then(() => new Promise((done) => setTimeout(done, REST))).then(() => shot(kind, id));
    asked.set(key, last);
  }
  return asked.get(key);
}
