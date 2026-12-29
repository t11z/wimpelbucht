/*
 * Who stands where, on the jetty, in the boat or on an island. A place may move, as a boat does.
 * From one place to another one leaps.
 */
import * as THREE from 'three';

export class Places {
  of = new Map();

  /** clock(): the time of the game. */
  constructor(clock) {
    this.clock = clock;
  }
  /** Stands there from now on. place() returns a point in the world. */
  put(id, place) {
    this.of.get(id)?.leap?.done();
    this.of.set(id, { place, leap: null });
  }
  /** Gets there in one leap, and says when it has landed. */
  leap(id, place, { high = 0.9, seconds = 0.62 } = {}) {
    const from = this.at(id).clone();
    this.of.get(id).leap?.done();
    return new Promise((done) => this.of.set(id, { place, leap: { from, start: this.clock(), high, seconds, done } }));
  }
  /** Where somebody is right now. */
  at(id) {
    const { place, leap } = this.of.get(id);
    const to = place();
    if (!leap) return to;
    const k = Math.min(1, (this.clock() - leap.start) / leap.seconds);
    const at = new THREE.Vector3().lerpVectors(leap.from, to, k);
    at.y += Math.sin(k * Math.PI) * leap.high;
    return at;
  }
  /** Ends the leaps whose time is over. */
  move() {
    for (const spot of this.of.values()) {
      const { leap } = spot;
      if (!leap || this.clock() - leap.start < leap.seconds) continue;
      spot.leap = null;
      leap.done();
    }
  }
  flying(id) {
    return Boolean(this.of.get(id)?.leap);
  }
}
