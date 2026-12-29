/*
 * A paper bag of seeds in the left hand. The right one throws a few of them to where something is to grow. How one goes
 * round with it is in tending.js: one throw for every free bed that is marked.
 */
import * as THREE from 'three';
import { towards, wrap } from '../actors.js';
import { Kit } from '../kit.js';
import { TOOLS } from './jobs.js';
import { Tending } from './tending.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
/** So long a throw takes. That much of it until the seeds leave the hand, and until they have come down. */
const [THROW, LEAVES, LANDS] = [0.36, 0.42, 0.85];

export class Bag extends Tending {
  /** What the button in the corner says and shows. */
  name = 'Samen';
  icon = 'sprout';
  /** What the others see of it. */
  shows = 'sow';
  /** The throw that is on: { one, s, done, flown }. */
  toss = null;

  constructor(game, { walk, flurry }) {
    super(game, { walk });
    this.flurry = flurry;
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.visible = false;
    game.scene.add(this.root);
  }
  /** One hand holds it, and the other one throws. */
  get free() {
    const { you, walk, game } = this;
    return super.free && !walk.away && !game.chapter?.jobs?.on && you.over < 0.1 && you.waveFrom < 0;
  }
  get busy() {
    return Boolean(this.toss);
  }
  /** How fast one gets along meanwhile. */
  get gait() {
    return 0.55;
  }
  take() {
    if (!this.made) {
      const kit = new Kit();
      TOOLS.bag(kit);
      this.made = kit.mesh();
      this.root.add(this.made);
    }
    if (!this.held) this.game.noise.tick();
    super.take();
  }
  /** Throws some seeds there. done(ok): they lie in the ground. */
  serve(one, { done }) {
    this.toss = { one, s: 0, done, flown: false };
  }
  move(dt) {
    const { you } = this;
    // Whoever needs the hands for something else puts it away.
    if (this.held && !this.free) this.drop();
    this.there = clamp(this.there + dt * (this.held ? 7 : -7));
    this.root.visible = this.there > 0;
    if (this.toss) this.fly(dt);
    else if (this.held) you.arms[1] = { x: -0.62, z: -0.42, quick: 20 };
    if (this.held) you.arms[0] = { x: -0.95, z: -0.12, quick: 20 };
    if (!this.root.visible) return;
    const { x, y, z } = you.palm(true);
    this.root.position.set(x, y, z);
    this.root.rotation.set(0.1 * you.stride * Math.sin(you.phase + 0.7), you.turn + you.twist, 0);
    this.root.scale.setScalar(Math.max(0.01, this.held ? back(this.there) : this.there));
  }
  fly(dt) {
    const { toss, you, walk, flurry } = this;
    const { one } = toss;
    toss.s += dt;
    const k = clamp(toss.s / THROW);
    const face = towards(you.at, one);
    if (walk.speed < 0.5) walk.turnTo = face;
    const out = smooth(clamp(k / LEAVES)) * (1 - 0.6 * smooth(clamp((k - 0.6) / 0.4)));
    you.brisk = true;
    you.twist = clamp(wrap(face - you.turn), -0.9, 0.9) * Math.sin(k * Math.PI);
    you.arms[1] = { x: -(0.62 + 0.75 * out), z: mix(-0.42, 0.3, out), quick: 30 };
    if (k > LEAVES && !toss.flown) {
      toss.flown = true;
      this.game.noise.scatter(0);
      const from = you.palm();
      for (let i = 0; i < 6; i += 1)
        flurry.send(
          'crumb',
          from,
          { x: one.x + (Math.random() - 0.5) * 0.34, y: one.low + 0.02, z: one.z + (Math.random() - 0.5) * 0.3 },
          { tone: one.tone, seconds: THROW * (LANDS - LEAVES) * (0.85 + 0.3 * Math.random()), size: 1.5, stays: 0.12 },
        );
    }
    if (k > LANDS && toss.done) {
      const { done } = toss;
      toss.done = null;
      done(one.give());
    }
    if (k === 1 && this.toss) this.rest();
  }
  rest() {
    if (!this.toss) return;
    this.toss = null;
    Object.assign(this.you, { twist: 0, brisk: false });
  }
  drop() {
    if (!super.drop()) return false;
    this.rest();
    this.you.arms[0] = null;
    this.you.arms[1] = null;
    return true;
  }
  gone() {
    this.drop();
    this.there = 0;
    this.root.visible = false;
  }
}
