/*
 * The camera of the second draft. It knows what the page covers with panels and keeps whatever
 * matters in the part that is left.
 */
import * as THREE from 'three';
import { ease, wrap } from '../actors.js';
import { world } from '../kit.js';
import { heightAt } from '../land.js';
import { calm, fit } from '../stage.js';

const view = () => ({ yaw: 0.5, pitch: 0.2, dist: 8, at: new THREE.Vector3(), frame: [0, 0] });
const v = new THREE.Vector3();
const ray = new THREE.Raycaster();

export class Eye {
  now = view();
  want = view();
  pace = 4;
  /** How far in front of whom one looks at things turn to glass, if a chapter wants something else than usual. */
  clear = null;

  /** covered(): pixels taken at the right and at the bottom of the page. */
  constructor(stage, covered) {
    Object.assign(this, { stage, covered });
  }

  /**
   * Brings all points into the free part of the page. at: what the camera turns around,
   * margins: pixels to be left at the top, at each side and at the bottom. beside: pixels at the right
   * that something else needs, for example answers on a flat screen.
   */
  show(points, at, { yaw, pitch, margins = [72, 28, 28], beside = 0, nearest = 1.6, pace = 4 }) {
    const { stage, want } = this;
    const [hidden, bottom] = this.covered();
    const right = hidden + beside;
    const [w, h] = stage.size;
    const [top, side, low] = margins;
    const per = (2 * Math.tan((stage.camera.fov * Math.PI) / 360)) / h;
    const free = [Math.max(120, w - right - 2 * side), Math.max(120, h - bottom - top - low)];
    const { dist, shift } = fit(points, at, { yaw, pitch }, free, per, nearest);
    Object.assign(want, { yaw, pitch, dist, frame: [right + 2 * shift[0], bottom + low - top - 2 * shift[1]] });
    want.at.copy(at);
    this.pace = pace;
  }
  /** Stands at a given distance from a place. */
  stand(at, { yaw, pitch, dist, frame = [0, 0], pace = 4 }) {
    Object.assign(this.want, { yaw, pitch, dist, frame });
    this.want.at.copy(at);
    this.pace = pace;
  }
  /** Goes along with something that moves, so that the camera never lags behind it. */
  ride(dx, dz) {
    this.now.at.x += dx;
    this.now.at.z += dz;
  }
  /** Everything around the camera is somewhere else all of a sudden, and so is the camera. */
  shift(dx, dz) {
    for (const { at } of [this.now, this.want]) {
      at.x += dx;
      at.z += dz;
    }
  }
  /** Is there at once, without a way in between. */
  jump() {
    const { now, want } = this;
    Object.assign(now, { yaw: want.yaw, pitch: want.pitch, dist: want.dist, frame: [...want.frame] });
    now.at.copy(want.at);
    this.stage.frame(now.frame);
    this.move(0);
  }

  move(dt) {
    const { now, want, stage } = this;
    const k = calm ? 1 : ease(this.pace, dt);
    now.yaw += wrap(want.yaw - now.yaw) * k;
    now.pitch += (want.pitch - now.pitch) * k;
    now.dist += (want.dist - now.dist) * k;
    now.at.lerp(want.at, k);
    if (now.frame[0] !== want.frame[0] || now.frame[1] !== want.frame[1]) {
      now.frame = now.frame.map((a, n) =>
        Math.abs(want.frame[n] - a) < 0.5 ? want.frame[n] : a + (want.frame[n] - a) * k,
      );
      stage.frame(now.frame);
    }
    const { camera } = stage;
    const flat = Math.cos(now.pitch) * now.dist;
    camera.position.set(
      now.at.x + Math.sin(now.yaw) * flat,
      now.at.y + Math.sin(now.pitch) * now.dist,
      now.at.z + Math.cos(now.yaw) * flat,
    );
    camera.position.y = Math.max(camera.position.y, Math.max(0, heightAt(camera.position.x, camera.position.z)) + 0.45);
    camera.lookAt(now.at);
    camera.updateMatrixWorld();
    stage.aim(now.at);
    // Whatever stands between the camera and whom it looks at turns to glass, a post right in front of them too.
    world.uNear.value = Math.max(0.6, now.dist - (this.clear ?? 1.7));
  }

  /** Where a place in the world lies on the page. */
  project(place) {
    const {
      camera,
      size: [w, h],
    } = this.stage;
    v.copy(place);
    const { x, z } = world.uFocus.value;
    v.y -= world.uBend.value * ((v.x - x) ** 2 + (v.z - z) ** 2);
    v.applyMatrix4(camera.matrixWorldInverse);
    const behind = v.z > -0.1;
    v.applyMatrix4(camera.projectionMatrix);
    return { x: (v.x * 0.5 + 0.5) * w, y: (0.5 - v.y * 0.5) * h, w, h, behind };
  }
  /** A test for places, given as x and z: could they be in the picture? Only the direction counts. */
  get seen() {
    const { camera } = this.stage;
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) + 0.3;
    const { x, z } = camera.position;
    const { yaw } = this.now;
    return (px, pz) => Math.hypot(px - x, pz - z) < 7 || Math.abs(wrap(Math.atan2(x - px, z - pz) - yaw)) < half;
  }
  /** The place on the water that somebody points at. The ray follows the bend step by step. */
  onWater(x, y) {
    const {
      camera,
      size: [w, h],
    } = this.stage;
    ray.setFromCamera(v.set((x / w) * 2 - 1, 1 - (y / h) * 2, 0), camera);
    const { origin, direction } = ray.ray;
    const { x: fx, z: fz } = world.uFocus.value;
    for (let s = 1; s < 120; s += 0.4) {
      const p = new THREE.Vector3().copy(direction).multiplyScalar(s).add(origin);
      if (p.y < -world.uBend.value * ((p.x - fx) ** 2 + (p.z - fz) ** 2)) return p;
    }
    return null;
  }
}
