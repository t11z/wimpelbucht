/*
 * A seat that hangs from something, as one sees it: it moves whatever hangs there, and whoever sits on it. How far and how
 * fast it goes is counted out in swing.ts, by the same numbers with which the pack was checked.
 */
import { angleAt, paceOf, ringsAt, swingOn, swungBy } from '@wimpelbucht/packs/swing';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { SITS } from '../game/walk.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** So far one leans back on the way to the front, and over on the way back. Radians. */
const LEAN = 0.2;
/** The legs reach out to the front, and hang down on the way back. */
const [REACH, HANG] = [0.3, 0.75];
/** Both hands hold on to the ropes, and stay there whatever way one leans: so much the arms go along. */
export const HOLDS = { x: -0.25, z: 2 };
const STAY = 0.65;
/** Below this nothing swings any more. */
const STILL = 0.002;
const spin = new THREE.Quaternion();

export class Swing {
  /** How it swings right now, see swing.ts. */
  now = { angle: 0, speed: 0, pushed: false, stops: false };
  /** For so many pictures more somebody else says where it is. */
  #held = 0;

  /** made: the thing it belongs to, out of draw.js. actor: what moves the joints of that. hung: see swing.ts. */
  constructor({ group, joints }, actor, hung) {
    Object.assign(this, { group, actor, hung, joint: joints.get(hung.joint) });
    this.rest = this.joint.turn.clone();
    this.axis = V(Math.cos(hung.turn), 0, -Math.sin(hung.turn));
    this.seat = V(...hung.at).sub(V(...hung.from));
  }
  /** Somebody sits on it. */
  get taken() {
    return this.#held > 0;
  }
  /** Where the seat is right now, in the world. */
  place() {
    this.joint.group.updateWorldMatrix(true, false);
    return this.joint.group.localToWorld(this.seat.clone());
  }
  /** Where it is at some other angle. */
  spot(angle) {
    this.group.updateWorldMatrix(true, false);
    return this.group.localToWorld(V(...swungBy(this.hung, angle, this.hung.at)));
  }
  #hang() {
    const { joint, actor, now } = this;
    joint.turn.copy(this.rest).premultiply(spin.setFromAxisAngle(this.axis, -now.angle));
    joint.group.quaternion.copy(joint.turn);
    actor.put();
  }
  /** It swings on by itself. True if it has got far enough to the front for a bell that hangs there. */
  move(dt) {
    const { now, hung } = this;
    if (!now.angle && !now.speed) return false;
    const before = now.angle;
    swingOn(now, hung, dt);
    if (Math.abs(now.angle) + Math.abs(now.speed) < STILL) Object.assign(now, { angle: 0, speed: 0 });
    this.#hang();
    return this.#rings(before);
  }
  #rings(before) {
    const near = ringsAt(this.hung);
    return Boolean(this.hung.bell) && before < near && this.now.angle >= near;
  }
  /** Whoever sits there moves it themselves in this picture and the next one. */
  hold() {
    this.#held = 2;
  }
  /** Nobody has to do anything: it swings out if nobody sits there. */
  rests(dt) {
    if (this.#held) this.#held -= 1;
    else {
      this.now.stops = false;
      this.move(dt);
    }
  }
  /**
   * Somebody who is far away swings on it, and has only said where they are. along: metres in front of where they sit at
   * rest. True if they have hit the bell.
   */
  follow(along, dt) {
    const { now, hung } = this;
    const before = now.angle;
    now.angle = angleAt(hung, along, SITS);
    if (dt > 0) now.speed = (now.angle - before) / dt;
    this.hold();
    this.#hang();
    return this.#rings(before);
  }
  /** Turns whoever sits there with it, after everything else about them has been done. k: how much they sit there, up to 1. */
  carry(actor, k = 1) {
    const { root, legs, armL, armR } = actor.figure;
    const pace = clamp(paceOf(this.now, this.hung), -1, 1);
    root.rotation.set(-(this.now.angle + LEAN * pace) * k, actor.turn, 0);
    // Whatever way they lean, they sit where the seat is.
    root.position.y += SITS * k;
    root.position.sub(V(0, SITS * k, 0).applyEuler(root.rotation));
    for (const [n, leg] of legs.entries())
      leg.rotation.x += k * ((pace > 0 ? -REACH : -HANG) * pace + 0.07 * (n ? 1 : -1) * (1 - Math.abs(pace)));
    for (const arm of [armL, armR]) arm.rotation.x += STAY * pace * k;
  }
}
