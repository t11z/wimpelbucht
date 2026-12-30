/*
 * What changes hands flies: out of one's own hand in an arc to whoever gets it, one piece after the other. And what goes
 * on board flies there in crates. Nobody waits for any of it, all of it belongs to the other one already.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { Kit, limb, slab } from '../kit.js';
import { TEAL, WOOD } from './goods.js';
import { pieces, wareOf } from './reaping.js';
import { content } from './store.js';

const TAU = Math.PI * 2;
const smooth = (k) => k * k * (3 - 2 * k);
/** So long something is in the air, and so long after one the next one sets out. Seconds. */
const [LONG, NEXT] = [0.6, 0.11];
/** How big a crate is, in metres, and how big its contents are in it. */
const [SIDE, LOW, IN] = [0.42, 0.27, 0.5];

let box = null;
/** An open crate, so that one sees what goes on board. Its upper boards are painted, for on deck everything else is made of wood too. */
export function crateOf(good) {
  if (!box) {
    const kit = new Kit();
    const half = SIDE / 2;
    kit.add(slab(SIDE, 0.024, SIDE, 0.01, 0.006, 1, 1), WOOD[2], { p: [0, 0.012, 0] });
    for (const [turn, x, z] of [
      [0, 0, half],
      [0, 0, -half],
      [90, half, 0],
      [90, -half, 0],
    ]) {
      for (const [i, y] of [0.065, 0.165].entries())
        kit.add(slab(SIDE, 0.085, 0.024, 0.01, 0.007, 1, 1), i ? TEAL : WOOD[turn ? 1 : 0], {
          p: [x, y, z],
          r: [0, turn, 0],
        });
    }
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      kit.add(
        limb(
          [x * (half - 0.025), 0, z * (half - 0.025)],
          [x * (half - 0.025), LOW * 0.86, z * (half - 0.025)],
          0.024,
          0.024,
          6,
        ),
        WOOD[1],
      );
    box = kit.mesh();
  }
  const ware = wareOf(good).clone();
  ware.scale.setScalar(IN);
  ware.position.y = 0.07;
  return new THREE.Group().add(box.clone(), ware);
}

export class Flights {
  air = [];
  /** Whoever waits until something has arrived. */
  waits = new Set();

  constructor(game) {
    this.game = game;
  }
  get on() {
    return this.air.length > 0;
  }

  /**
   * Passes goods on. from, to: () => { x, y, z }, because people move. most: so many pieces at the most, the others go with
   * them. big: how big they are on the way. high: how high the arc is. wait: seconds until the first one sets out.
   * first(), each(good, n), last(): one of them has arrived. mine: it comes out of the hand of the child. It is over once
   * the last one has arrived, or somebody has left.
   */
  pass(goods, from, to, { most = 8, big = 0.5, mine = true, ...more } = {}) {
    return this.send(
      pieces(goods, most).map(([good, n]) => ({
        good,
        n,
        thing: wareOf(good).clone(),
        big: rules.flowerOf(content, good) ? 1 : big,
      })),
      from,
      to,
      { mine, ...more },
    );
  }
  /** Whole crates, each on its own way: { good, from, to, loose, stays, land }. loose: without a crate. stays: it is put down there. */
  crates(all, more = {}) {
    return this.send(
      all.map(({ loose, ...one }) => ({
        ...one,
        thing: loose ? wareOf(one.good).clone() : crateOf(one.good),
        big: loose ? 0.5 : 0.92,
      })),
      null,
      null,
      { high: 0.9, long: 0.7, ...more },
    );
  }
  send(all, from, to, { high = 0.7, long = LONG, wait = 0, mine = false, first = null, each = null, last = null }) {
    if (!all.length) {
      first?.();
      last?.();
      return Promise.resolve();
    }
    let over = null;
    const waits = new Promise((done) => (over = done));
    this.waits.add(over);
    all.forEach(({ good, n, thing, big, stays = false, land = null, ...own }, i) => {
      thing.visible = false;
      this.game.scene.add(thing);
      this.air.push({
        thing,
        big,
        stays,
        from: own.from ?? from,
        to: own.to ?? to,
        high: high * (0.9 + 0.2 * Math.random()),
        long,
        mine,
        s: -wait - i * NEXT,
        turn: Math.random() * TAU,
        spin: Math.random() < 0.5 ? -1 : 1,
        start: null,
        land: () => {
          land?.();
          if (!i) first?.();
          each?.(good, n);
          if (i < all.length - 1) return;
          last?.();
          this.waits.delete(over);
          over();
        },
      });
    });
    return waits;
  }

  move(dt) {
    if (!this.air.length) return;
    const { noise, actors } = this.game;
    const landed = [];
    for (const one of this.air) {
      one.s += dt;
      // The hand is held out a little before the first one leaves it.
      if (one.mine && one.s > -0.16) this.holds = true;
      if (one.s < 0) continue;
      if (!one.start) {
        one.start = { ...one.from() };
        noise.toss();
      }
      const p = Math.min(1, one.s / one.long);
      const [a, b] = [one.start, one.to()];
      const k = 0.35 * p + 0.65 * smooth(p);
      const { thing } = one;
      thing.visible = true;
      thing.position.set(
        a.x + (b.x - a.x) * k,
        a.y + (b.y - a.y) * k + one.high * 4 * p * (1 - p),
        a.z + (b.z - a.z) * k,
      );
      thing.rotation.set(0.35 * Math.sin(p * Math.PI) * one.spin, one.turn + one.spin * 2.4 * p, 0);
      // Small in the hand, big in the air, and gone where it belongs.
      thing.scale.setScalar(
        Math.max(
          0.01,
          one.big * Math.min(1, 0.35 + p * 3) * (p > 0.88 && !one.stays ? 1 - ((p - 0.88) / 0.12) * 0.75 : 1),
        ),
      );
      if (p === 1) landed.push(one);
    }
    this.air = this.air.filter((one) => !landed.includes(one));
    if (this.holds) {
      this.holds = this.air.some(({ mine, s }) => mine && s < 0.12);
      actors.you.give = this.holds ? 1 : 0;
    }
    for (const one of landed) {
      one.thing.removeFromParent();
      one.land();
    }
  }
  /** Whoever leaves has passed on all of it, only without the picture. */
  clear() {
    for (const { thing } of this.air) thing.removeFromParent();
    this.air = [];
    if (this.holds) this.game.actors.you.give = 0;
    this.holds = false;
    for (const over of this.waits) over();
    this.waits.clear();
  }
}
