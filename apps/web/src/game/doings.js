/*
 * What all the things out of doors have in common that do something when one touches them: how one gets there, what goes
 * on for a while afterwards, what flies about, and the sentence that stays on the card until one goes elsewhere.
 */
import * as THREE from 'three';
import { towards, wrap } from '../actors.js';
import { Flurry } from './flurry.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Whatever is nearer than this shows its signs by itself. What is further away has to be pointed at. */
export const NEAR = 3.4;
/** And beyond this nobody means a bush, but the ground behind it. */
const FAR = 15;
export const smooth = (k) => k * k * (3 - 2 * k);
export const mix = (a, b, k) => a + (b - a) * k;

export class Doings {
  /** For how many seconds one has been standing still. */
  still = 0;
  /** What goes on for a while. */
  going = new Set();
  /** How the child holds itself: the name of a pose, and for how many seconds more. */
  poses = new Map();
  /** What a thing has just said: { id, title, words }. */
  told = null;
  /** Only the last thing one wanted is done, once one has got there. */
  errand = 0;

  constructor(game, chapterOf) {
    Object.assign(this, { game, chapterOf });
    this.flurry = new Flurry(game.scene);
  }
  get you() {
    return this.game.actors.you;
  }
  get walk() {
    return this.chapterOf().walk;
  }
  floor(x, z) {
    return this.chapterOf().terrain.floorAt(x, z);
  }
  /** Just above the head of the child, for a word it says. */
  get head() {
    const { at, figure } = this.you;
    return V(at.x, at.y + figure.height + 0.22, at.z);
  }

  /* ---------------------------------------------------------------- what goes on for a while */

  /** step(seconds, dt) is called in every picture until it says false. end() comes in any case, also if one leaves. */
  run(step, end = () => {}) {
    this.going.add({ s: 0, step, end });
  }
  /** Something that comes a moment later, unless one has left by then. */
  after(seconds, fn) {
    this.run((s) => {
      if (s < seconds) return true;
      fn();
      return false;
    });
  }
  /** give, lean, keys or stir, for so many seconds. */
  pose(name, seconds, much = 1) {
    this.you[name] = much;
    this.poses.set(name, Math.max(seconds, this.poses.get(name) ?? 0));
  }
  /** Moves the right arm: fn(seconds) says where it is, see aim in actors.js. */
  arm(seconds, fn) {
    this.run(
      (s) => {
        this.you.aim = fn(s);
        return s < seconds;
      },
      () => (this.you.aim = null),
    );
  }

  /* ---------------------------------------------------------------- the card */

  tell(id, title = '', words = '') {
    this.told = title || words ? { id, title, words } : null;
    this.chapterOf().redraw();
  }
  /** What is on offer there, together with what it has just said. */
  card(id, buttons, { title = '', words = '' } = {}) {
    const told = this.told?.id === id ? this.told : null;
    return { title: told?.title ?? title, words: told?.words ?? words, buttons, told: Boolean(told) };
  }
  /** Is this close enough to be meant by whoever points there? */
  sees({ x, z }) {
    const { at } = this.walk;
    return Math.hypot(x - at.x, z - at.z) < FAR;
  }
  /** Something one can stand next to, as onfoot.js wants it. up: how high the eyes of the child go. */
  thing({ id, x, z, r = 1.4, stop = 0.75, lead = 0, up = 0.9, ...more }) {
    const { at } = this.walk;
    // What one looks at goes before what one has in the back, and what has just said something keeps the word.
    const way = Math.atan2(x - at.x, z - at.z) - this.you.turn;
    const on = this.told?.id === id;
    return {
      id,
      x,
      z,
      r,
      stop,
      goes: () => true,
      idle: !on,
      lead: lead - 0.25 + 0.22 * Math.cos(way) + (on ? 0.5 : 0),
      look: { x, y: this.floor(x, z) + up, z },
      ...more,
    };
  }

  /* ---------------------------------------------------------------- the way there */

  /** Goes to something until it is this close, and looks at it. False if one has gone elsewhere meanwhile, or wants something else by now. */
  async goTo({ x, z }, stop = 0.8) {
    const chapter = this.chapterOf();
    const { walk } = chapter;
    const mine = (this.errand += 1);
    const far = () => Math.hypot(x - walk.at.x, z - walk.at.z);
    if (walk.chair) return false;
    // If something is in the way, one does it from where one has got to.
    if (far() > stop + 0.14 && !(await walk.to(x, z, stop)) && (walk.goal || this.game.keys.size || far() > stop + 1.2))
      return false;
    if (mine !== this.errand || (chapter.busy && chapter.busy !== 'panel')) return false;
    walk.turnTo = Math.atan2(x - walk.at.x, z - walk.at.z);
    walk.aside(x, z);
    return true;
  }
  /**
   * Holds the camera where one sees the child from the front, together with what it is busy with, from the clearest side.
   * at: { x, y, z }, wide and high: how much there is to see around it. yaws: from where, if it matters.
   */
  watch({ x, y, z }, { wide = 0.6, high = 0.8, pitch = 0.22, yaws = null, nearest = 3.4, pace = 3, low = null } = {}) {
    const { game, walk, you } = this;
    const { eye, stage } = game;
    const facing = towards(walk.at, { x, z });
    const middle = V(mix(walk.at.x, x, 0.45), mix(walk.at.y + 0.7, y + high / 2, 0.45), mix(walk.at.z, z, 0.45));
    const [{ yaw }] = (yaws ?? [0.95, -0.95, 1.4, -1.4, 0.6, -0.6, 2.1, -2.1].map((side) => facing + side))
      .map((angle, n) => ({
        yaw: angle,
        cost: (walk.hidden(middle, angle, pitch, 5) ? 4 : 0) + n * 0.12 + Math.abs(wrap(angle - eye.now.yaw)) * 0.4,
      }))
      .sort((a, b) => a.cost - b.cost);
    const round = (px, py, pz, r) =>
      [0, 1, 2, 3].map((n) => [px + r * Math.sin(n * 1.571), py, pz + r * Math.cos(n * 1.571)]);
    return () => {
      const [w, h] = stage.size;
      const flat = h < 520;
      const { at, figure } = you;
      const points = [
        ...round(at.x, at.y, at.z, 0.4),
        ...round(at.x, at.y + figure.height + 0.1, at.z, 0.4),
        ...round(x, y, z, wide),
        ...round(x, y + high, z, wide * 0.7),
      ];
      eye.show(points, middle, {
        yaw,
        pitch,
        margins: [flat ? 40 : 96, flat ? 20 : w < 700 ? 24 : 60, low ?? (flat ? 72 : 150)],
        nearest,
        pace,
      });
    };
  }

  /* ---------------------------------------------------------------- every picture */

  move(dt) {
    const chapter = this.chapterOf();
    const { walk } = chapter;
    this.still = walk.speed < 0.1 && !walk.away ? this.still + dt : 0;
    const { told } = this;
    if (told && !chapter.busy && !walk.away && (chapter.here ? chapter.here.id !== told.id : walk.speed > 1))
      this.told = null;
    for (const [name, left] of this.poses) {
      if (left > dt) this.poses.set(name, left - dt);
      else {
        this.poses.delete(name);
        this.you[name] = 0;
      }
    }
    for (const one of [...this.going]) {
      one.s += dt;
      if (one.step(one.s, dt) !== false) continue;
      this.going.delete(one);
      one.end();
    }
    this.flurry.move(dt, this.game.wind);
  }
  /** Everything is over, because one has left. */
  clear() {
    this.errand += 1;
    const all = [...this.going];
    this.going.clear();
    for (const one of all) one.end();
    for (const name of this.poses.keys()) this.you[name] = 0;
    this.poses.clear();
    this.told = null;
    this.flurry.clear();
  }
}
