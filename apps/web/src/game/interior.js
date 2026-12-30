/*
 * What stands in a house, to look at: the furniture of a plan and the light in its rooms. Things are told
 * apart by their number, so that one can be pushed around while the others stay. How a thing looks can change:
 * a lamp is off, a shelf holds something, and a chest that is open has a lid that moves by itself.
 */
import * as THREE from 'three';
import { H, spot } from '../house/shape.js';
import { partOf, placeOf, shapeOf, sizeOf, THINGS, TILE } from '../house/things.js';
import { VEIL, world } from '../kit.js';
import { Wares } from './wares.js';

const TAU = Math.PI * 2;

const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const box = new THREE.Box3();
const met = new THREE.Vector3();
let next = 1;

/** Gives everything in a plan a number that it keeps in all later plans made from it. */
export function numbered(plan) {
  for (const thing of plan.things) thing.id ??= next++;
  return plan;
}
/** Where a thing stands, in the frame of the house. */
export const floorAt = (thing) => {
  const [x, z] = placeOf(thing);
  return [x, thing.j * H, z];
};

/** A clock goes all the time, so its hands are never part of it. */
const LOOSE = ['uhr'];

export class Interior {
  things = new Map();
  /** How a thing looks as soon as it is there: { state, goods }, see dress(). */
  wears = () => ({});

  constructor(parent) {
    this.group = new THREE.Group();
    parent.add(this.group);
  }

  show(plan, { still = false } = {}) {
    this.plan = numbered(plan);
    const wanted = new Set(plan.things.map(({ id }) => id));
    for (const [id, { mesh }] of this.things) {
      if (wanted.has(id)) continue;
      mesh.removeFromParent();
      this.things.delete(id);
    }
    for (const thing of plan.things) {
      let one = this.things.get(thing.id);
      if (!one) {
        const mesh = new THREE.Mesh(undefined, VEIL);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.position.set(...floorAt(thing));
        mesh.rotation.y = ((thing.turn ?? 0) * Math.PI) / 2;
        this.group.add(mesh);
        one = { thing, mesh, size: still ? 1 : 0, state: false, parts: null, wares: null };
        this.things.set(thing.id, one);
        if (LOOSE.includes(thing.what)) this.loosen(one);
        this.dress(one, { ...this.wears(thing), still: true });
      }
      one.thing = thing;
      this.draw(one);
    }
    return this;
  }
  /** Draws a thing as it is now, if it is not drawn that way already. */
  draw(one) {
    const {
      thing: { what, tone },
      mesh,
      parts,
      state,
    } = one;
    const look = `${what}|${tone}|${parts ? state || true : state}`;
    if (one.look === look) return;
    one.look = look;
    mesh.geometry = shapeOf(what, tone, parts ? state || true : state);
    for (const [name, part] of Object.entries(parts ?? {})) part.geometry = partOf(what, name, tone);
  }
  /** state: another look, see THINGS. goods: what stands in it or on it, as [place, good]. */
  dress(one, { state = false, goods = null, still = false } = {}) {
    one.state = state;
    if (one.look) this.draw(one);
    if (!goods?.length && !one.wares) return;
    one.wares ??= new Wares(one.mesh, THINGS[one.thing.what]);
    one.wares.show(goods ?? [], { still });
  }
  /** Lets the parts of a thing move by themselves. They are in one.parts then, by their name. */
  loosen(one) {
    if (one.parts) return one.parts;
    const { what, tone } = one.thing;
    one.parts = {};
    for (const [name, { at, lean = 0 }] of Object.entries(THINGS[what].parts ?? {})) {
      const part = new THREE.Mesh(partOf(what, name, tone), VEIL);
      part.castShadow = part.receiveShadow = true;
      part.position.set(...at);
      // A globe turns around an axis that leans.
      part.rotation.order = 'ZYX';
      part.rotation.z = (lean * Math.PI) / 180;
      one.mesh.add(part);
      one.parts[name] = part;
    }
    if (one.look) this.draw(one);
    return one.parts;
  }
  fasten(one) {
    if (!one.parts || LOOSE.includes(one.thing.what)) return;
    for (const part of Object.values(one.parts)) part.removeFromParent();
    one.parts = null;
    this.draw(one);
  }

  /** Sets the hands of all clocks. hourOf(thing): how many minutes since midnight it shows, and whether it has stopped. */
  clocks(t, hourOf) {
    for (const { thing, parts } of this.things.values()) {
      if (!parts?.hour) continue;
      const [minutes, stopped = false] = hourOf(thing);
      parts.hour.rotation.z = (-TAU * (minutes % 720)) / 720;
      parts.minute.rotation.z = (-TAU * (minutes % 60)) / 60;
      parts.bob.rotation.z = stopped ? 0 : 0.13 * Math.sin(t * Math.PI + thing.id);
    }
  }
  /** level: the storey one looks into. Whatever stands above it is not to be seen. held: what is being pushed. */
  live(dt, level, held = null) {
    for (const [id, one] of this.things) {
      const { mesh } = one;
      const thing = held?.id === id ? held.at : one.thing;
      one.wares?.move(dt);
      mesh.visible = thing.j <= level;
      const lift = held?.id === id && held.moved ? 0.14 : 0;
      const [x, y, z] = floorAt(thing);
      const k = ease(18, dt);
      mesh.position.x += (x - mesh.position.x) * k;
      mesh.position.y += (y + lift - mesh.position.y) * k;
      mesh.position.z += (z - mesh.position.z) * k;
      const want = ((thing.turn ?? 0) * Math.PI) / 2;
      mesh.rotation.y += Math.atan2(Math.sin(want - mesh.rotation.y), Math.cos(want - mesh.rotation.y)) * k;
      if (one.size === 1) continue;
      one.size = Math.min(1, one.size + dt * 3.4);
      mesh.scale.setScalar(Math.max(0.02, back(one.size)));
    }
  }

  /** The thing a ray meets first on this storey: { id, thing, far }. The ray in the frame of the house. */
  hit(ray, level) {
    let best = null;
    for (const [id, { mesh, thing }] of this.things) {
      if (thing.j !== level) continue;
      const { flat } = THINGS[thing.what];
      const [w, d] = sizeOf(thing);
      const { max } = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
      const [x, y, z] = floorAt(thing);
      box.min.set(x - (w * TILE) / 2, y, z - (d * TILE) / 2);
      box.max.set(x + (w * TILE) / 2, y + Math.max(flat ? 0.05 : 0.35, Math.min(max.y, 1.9)), z + (d * TILE) / 2);
      if (!ray.intersectBox(box, met)) continue;
      // A carpet lies under everything else.
      const far = met.distanceTo(ray.origin) + (flat ? 0.3 : 0);
      if (!best || far < best.far) best = { id, thing, far };
    }
    return best;
  }

  /** Lights the lamps of a storey, those nearest to a place first. home: the dwelling. at: { x, z } in its frame. */
  lamps(home, level, at, dim = false) {
    const { plan } = this;
    const list = [];
    for (const [i, k, j] of dim ? [] : plan.rooms())
      if (j === level && !plan.floorless(i, k, j)) list.push([spot(i, k)[0], j * H + 1.9, spot(i, k)[1], 3.7]);
    for (const thing of plan.things)
      if (THINGS[thing.what].light && thing.j === level && this.things.get(thing.id)?.state !== 'off')
        list.push([placeOf(thing)[0], level * H + 1.5, placeOf(thing)[1], dim ? 2.1 : 3]);
    list.sort((p, q) => Math.hypot(p[0] - at.x, p[2] - at.z) - Math.hypot(q[0] - at.x, q[2] - at.z));
    world.uLamps.value.forEach((v, n) => {
      if (!list[n]) {
        v.set(0, -100, 0, 1);
        return;
      }
      const [x, y, z, reach] = list[n];
      const [wx, wz] = home.out(x, z);
      v.set(wx, home.at.y + y, wz, reach);
    });
  }

  dispose() {
    this.group.removeFromParent();
    this.things.clear();
  }
}
