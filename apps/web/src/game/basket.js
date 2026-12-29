/*
 * The basket on the left arm. How one goes round with it is in tending.js: whatever is ripe on the way comes along, but
 * only flowers if one has begun with a flower, and only fruit and crops if one has begun with those. It hangs straight
 * down from the hand however fast one runs, and whatever has fallen into it last looks out over the rim.
 */
import * as THREE from 'three';
import { ball, Kit, ring, sweep, turned } from '../kit.js';
import { BERRY, CREAM, WOOD } from './goods.js';
import { Tending } from './tending.js';

const TAU = Math.PI * 2;
/** How high the basket is, and how high the handle stands above its rim. Metres. */
const [HIGH, GRIP] = [0.17, 0.19];
/** Narrow where it would knock against the legs. */
const FLAT = 0.78;
/** So many things look out over the rim, and so big is each of them. */
const [MOST, SIZE] = [8, 0.27];
const WICKER = [
  ['#D9AE6E', '#B98A4C'],
  ['#C6975A', '#A3773E'],
];
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function weave(kit) {
  const wide = (y) => 0.125 + 0.06 * (y / HIGH) ** 0.8;
  kit.add(
    turned(
      [
        [0, 0],
        [0.12, 0],
        [0.128, 0.012],
        [wide(HIGH), HIGH],
        [wide(HIGH) - 0.02, HIGH],
        [0.11, 0.05],
        [0, 0.045],
      ],
      30,
    ),
    WICKER[1],
  );
  // Rods wound around it, one light and one dark.
  for (let i = 0; i < 6; i += 1) {
    const y = 0.018 + i * 0.026;
    kit.add(ring(wide(y) + 0.004, 0.0145, 34, 6), WICKER[i % 2], { p: [0, y, 0], r: [90, 0, 0] });
  }
  kit.add(ring(wide(HIGH) - 0.004, 0.021, 34, 8), WOOD[1], { p: [0, HIGH, 0], r: [90, 0, 0] });
  // A cloth hangs over the rim in scallops, red and white in turns.
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU;
    kit.add(ball(0.045, 0.046, 0.012, 9), i % 2 ? CREAM : BERRY, {
      p: [Math.sin(a) * (wide(HIGH) + 0.014), HIGH - 0.026, Math.cos(a) * (wide(HIGH) + 0.014)],
      r: [0, (a * 180) / Math.PI, 0],
    });
  }
  const r = wide(HIGH) - 0.008;
  kit.add(
    sweep(
      [
        [0, HIGH - 0.03, -r],
        [0, HIGH + GRIP * 0.55, -r * 0.94],
        [0, HIGH + GRIP, -r * 0.4],
        [0, HIGH + GRIP, r * 0.4],
        [0, HIGH + GRIP * 0.55, r * 0.94],
        [0, HIGH - 0.03, r],
      ],
      0.0165,
      { rows: 34, seg: 8 },
    ),
    WOOD[0],
  );
  for (const part of kit.parts) part.scale(FLAT, 1, 1);
}

/** One of them, and what looks out of it. */
export class Wicker {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.visible = false;
    this.load = new THREE.Group();
    this.root.add(this.load);
    this.scene = scene;
    /** Seconds since something fell in last. */
    this.fresh = 9;
  }
  /** Where something falls in. */
  get mouth() {
    const { x, y, z } = this.root.position;
    return { x, y: y + HIGH, z };
  }
  /** Something falls in, and looks out from now on. */
  fill(geometry, material) {
    this.fresh = 0;
    const box = geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox);
    const long = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z);
    const one = new THREE.Mesh(geometry, material);
    one.castShadow = true;
    const a = Math.random() * TAU;
    const off = 0.05 + 0.055 * Math.random();
    one.position.set(Math.sin(a) * off * FLAT, HIGH - 0.1, Math.cos(a) * off);
    one.rotation.set(Math.cos(a) * 0.5, Math.random() * TAU, -Math.sin(a) * 0.42);
    one.scale.setScalar(SIZE / long);
    this.load.add(one);
    if (this.load.children.length > MOST) this.load.remove(this.load.children[0]);
  }
  clear() {
    this.root.visible = false;
    this.load.clear();
  }
  /** Hangs it from the left hand of somebody. there: how much of it is there, comes: whether it gets more. */
  hang(actor, dt, there, comes) {
    this.fresh += dt;
    this.root.visible = there > 0;
    if (!there) return;
    if (!this.made) {
      const kit = new Kit();
      weave(kit);
      this.made = kit.mesh();
      this.root.add(this.made);
      this.scene.add(this.root);
    }
    const { x, y, z } = actor.palm(true);
    const { phase, stride } = actor;
    const turn = actor.turn + actor.twist;
    const dip = this.fresh < 0.22 ? Math.sin((this.fresh / 0.22) * Math.PI) : 0;
    this.root.position.set(x - Math.cos(turn) * 0.02, y - HIGH - GRIP + 0.02 - dip * 0.035, z + Math.sin(turn) * 0.02);
    this.root.rotation.set(0.16 * stride * Math.sin(phase + 0.7), turn, 0.09 * stride * Math.cos(phase * 0.5));
    const size = Math.max(0.01, comes ? back(there) : there);
    this.root.scale.set(size * (1 + dip * 0.1), size * (1 - dip * 0.12), size * (1 + dip * 0.1));
  }
}

export class Basket extends Tending {
  /** What the button in the corner says and shows. */
  name = 'Korb';
  icon = 'basket';
  /** That was the last one that was ripe. */
  full = false;

  /** all(kind): all that is ripe here, 'flower' or 'crop'. */
  constructor(game, { walk, all }) {
    super(game, { walk, all });
    this.wicker = new Wicker(game.scene);
  }
  get mouth() {
    return this.wicker.mouth;
  }
  /** While one picks something by hand it hangs from the other arm. For anything else one needs both. */
  get free() {
    const { you, game } = this;
    const { job, on } = game.chapter?.jobs ?? {};
    return super.free && you.over < 0.1 && you.waveFrom < 0 && (!on || job?.way === 'pick');
  }
  take(kind) {
    if (!this.there) this.wicker.clear();
    if (!this.held) this.game.noise.basket();
    super.take(kind);
  }
  add(geometry, material) {
    this.wicker.fill(geometry, material);
  }
  /** at: something is on its way into it. */
  move(dt, at) {
    const { you } = this;
    // Whoever needs the hand for something else puts the basket down.
    if (this.held && !this.free) this.drop();
    if (this.held) {
      const all = [...this.all(this.kind)];
      const some = this.passed(all).filter((one) => one.give());
      if (some.length) this.game.lessons.knows('pick');
      this.many += some.length;
      this.full ||= some.some((one) => one.last());
      this.stay(dt, all, at || some.length > 0);
    }
    this.there = clamp(this.there + dt * (this.held ? 6 : -5));
    you.carry = this.held ? 1 : 0;
    this.wicker.hang(you, dt, this.there, this.held);
  }
  gone() {
    this.drop();
    Object.assign(this, { there: 0, full: false });
    this.wicker.clear();
    this.you.carry = 0;
  }
}
