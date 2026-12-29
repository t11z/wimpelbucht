/*
 * What is ripe jumps up as soon as somebody runs over it, turns once in the air, and falls into the basket of whoever it
 * was, wherever they have got to by then. The rules know one deed for a whole field. Here it comes up plant by plant
 * under one's feet, and what is left over follows by itself.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { Kit, VEIL } from '../kit.js';
import { Basket } from './basket.js';
import { picked } from './flowers.js';
import { Flurry } from './flurry.js';
import { good } from './goods.js';
import { content, store } from './store.js';
import { local, outward } from './terrain.js';
import { BED, LOOKS, sprig, standing } from './works.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
/** How long something ducks, shoots up and finds its way home, in seconds. */
const [DUCK, UP, HOME] = [0.09, 0.4, 0.42];
/** It sets out for home a little before it has got to the top. */
const TURN = DUCK + UP * 0.72;
const WHOLE = TURN + HOME;
/** So far around the feet the plants of a field notice that somebody comes. */
const NEAR = 0.95;
/** Half as wide and half as deep as a field. */
const BEDSIDE = [BED.wide / 2, BED.deep / 2];
/** So long somebody may stand still on a field before the rest of it comes along, in seconds. */
const PATIENCE = 0.8;
/** From so far away one sees something glitter where something is ripe. */
const SEEN = 17;
const EARTH = ['#A2703F', '#83562F'];
const GOLD = ['#FFE27A', '#FFB92E', 0, 1];
const CHIPS = {
  flax: { leaf: ['#B6CC74', '#8CA650'], ground: ['crumb', EARTH] },
  frostflower: { leaf: ['#9BD8C9', '#6CB9A8'], ground: ['snow'] },
};

const O = new THREE.Object3D();
/**
 * Puts O where something is, s seconds after it was picked. from: { x, y, z, turn, size }, up: how far it jumps, aside:
 * [x, z] which way, spin: how often it turns, small: it comes out of something and only grows on the way. to: the basket.
 */
function pose({ from, up, aside, spin, small, s }, to) {
  const down = s < DUCK ? Math.sin((s / DUCK) * Math.PI * 0.5) : Math.max(0, 1 - (s - DUCK) / 0.06);
  const k = clamp((s - DUCK) / UP);
  const h = clamp((s - TURN) / HOME);
  const rise = up * (1 - (1 - k) ** 2.4);
  // Slow at first, and then faster and faster, as if it was pulled on a string.
  const home = h ** 2.1;
  const long = 0.32 * Math.sin(Math.PI * clamp(k * 1.5)) - 0.34 * down;
  // It goes over the head and not through it, and falls in from above.
  const over = 0.62 * Math.sin(Math.PI * home ** 0.8);
  O.position.set(
    mix(from.x + aside[0] * k, to.x, home),
    mix(from.y + rise, to.y, home) + over,
    mix(from.z + aside[1] * k, to.z, home),
  );
  O.rotation.set(
    0.5 * Math.sin(Math.PI * k) * (spin > 0 ? 1 : -1),
    from.turn + spin * TAU * smooth(clamp((s - DUCK) / (WHOLE - DUCK))),
    0,
  );
  const size = from.size * mix(1, 0.26, home) * (small ? 0.35 + 0.65 * k : 1);
  O.scale.set(size * (1 - 0.45 * long), size * (1 + long), size * (1 - 0.45 * long));
  O.updateMatrix();
}

/** What is thrown up is always the same few shapes. */
const shapes = new Map();
const kept = (key, make) => {
  if (!shapes.has(key)) shapes.set(key, make());
  return shapes.get(key);
};
export const wareOf = (id) => {
  const flower = rules.flowerOf(content, id);
  if (!flower) return kept(id, () => good(id));
  return kept(id, () => new THREE.Group().add(picked(new Kit(), flower.plant, flower.colour).mesh()));
};

/** Goods as single things: [which, how many it stands for]. Of many only so many fly, and each of them counts for more. */
export function pieces(goods, most = 24) {
  const some = Object.entries(goods).filter(([, n]) => n > 0);
  const all = some.reduce((sum, [, n]) => sum + n, 0);
  return some.flatMap(([id, n]) => {
    const many = Math.max(1, Math.min(n, Math.round((n * Math.min(most, all)) / all)));
    return Array.from({ length: many }, (_, i) => [id, Math.floor(((i + 1) * n) / many) - Math.floor((i * n) / many)]);
  });
}

export class Reaper {
  /** All that has been picked and has not been caught yet. */
  air = [];
  /** The fields on which something is still standing. */
  fields = [];
  /** When something glitters next. */
  glitter = 1;
  /** When something was heard last, so that a whole field does not rattle. */
  heard = { up: 0, home: 0 };

  /** gained(outcome, at): shows what has come in, there where it has landed. */
  constructor(game, { isle, walk, gained }) {
    Object.assign(this, { game, isle, walk, gained });
    this.flurry = new Flurry(game.scene);
    this.basket = new Basket(game.scene);
  }
  get busy() {
    return this.air.length > 0 || this.fields.length > 0;
  }
  get you() {
    return this.game.actors.you;
  }
  /** Just above the head, for the chips that say what it was. */
  get head() {
    const { at, figure } = this.you;
    return { x: at.x, y: at.y + figure.height + 0.25, z: at.z };
  }
  /** Several of them one after the other stand side by side. */
  chip(goods) {
    const { clock, hud } = this.game;
    this.row = clock - (this.last ?? -9) < 1 ? this.row + 1 : 0;
    this.last = clock;
    hud.pop(goods, this.head, { aside: [0, 1, -1, 2, -2][this.row % 5] * 84 });
  }

  /* ---------------------------------------------------------------- one thing */

  /**
   * Throws something up. put(o): moves it, null once it is gone. wait: seconds until it sets out. crumbs: [kind, tone] of
   * what falls off it. look: [geometry, material] of what lies in the basket then. land(): it has fallen in.
   */
  toss({
    from,
    put,
    up = 1,
    aside = [0, 0],
    spin = 1,
    small = false,
    wait = 0,
    leaf = null,
    crumbs = null,
    look = null,
    land = null,
  }) {
    this.air.push({
      from: { turn: 0, size: 1, ...from },
      put,
      up,
      aside,
      spin: Math.random() < 0.5 ? spin : -spin,
      small,
      s: -wait,
      leaf,
      crumbs,
      look,
      land,
    });
    this.basket.take();
  }
  /** The same with something that is a picture of its own. */
  throw(thing, more) {
    thing.visible = false;
    this.game.scene.add(thing);
    let look = null;
    thing.traverse((o) => (look ??= o.geometry ? [o.geometry, o.material] : null));
    this.toss({
      ...more,
      look,
      put(o) {
        if (!o) {
          thing.removeFromParent();
          return;
        }
        thing.visible = true;
        thing.position.copy(o.position);
        thing.rotation.copy(o.rotation);
        thing.scale.copy(o.scale);
      },
    });
  }

  /** Something that lay there, one of the spots of the island. */
  pick(spot, outcome) {
    const { one, sways } = spot;
    const thing = new THREE.Mesh(one.geometry, one.material);
    thing.castShadow = true;
    const { x, y, z } = one.position;
    // It is no longer lying there, so nothing has to shrink.
    spot.gone = 1;
    one.visible = false;
    this.throw(thing, {
      from: { x, y, z, turn: one.rotation.y },
      up: 0.9,
      spin: 0.75,
      leaf: sways ? undefined : null,
      crumbs: ['crumb', undefined],
      land: () => {
        this.chip(outcome.news.find(({ what }) => what === 'got')?.goods);
        this.done(outcome);
      },
    });
  }
  /**
   * What came out of a bed, off a plant or from under a saw: every piece of it by itself, but not more than most of them.
   * at: { x, y, z }. leaf, tone: the colours of what falls off it, null for nothing. wide: how far it flies apart.
   */
  shower(outcome, at, { flower = false, leaf = undefined, tone = flower ? null : EARTH, wide = 0.42, most = 24 } = {}) {
    const goods = outcome.news.find(({ what }) => what === 'got')?.goods ?? {};
    const all = pieces(goods, most);
    all.forEach(([id, count], n) => {
      const a = (n / all.length) * TAU + Math.random();
      const far = all.length > 1 ? wide : 0;
      this.throw(wareOf(id).clone(), {
        from: { ...at, turn: a, size: flower ? 1.05 : 0.62 },
        up: flower ? 0.85 : 0.8,
        aside: [Math.sin(a) * far, Math.cos(a) * far],
        small: !flower,
        wait: n * 0.09,
        leaf,
        crumbs: tone && ['crumb', tone],
        land: () => {
          this.chip({ [id]: count });
          if (n === all.length - 1) this.done(outcome);
        },
      });
    });
    if (!all.length) this.done(outcome);
  }
  /** Everything has come in: what else there was besides the goods, and what there is of them now. */
  done(outcome) {
    this.gained({ ok: true, news: outcome.news.filter(({ what }) => what !== 'got') }, this.head);
    this.count(outcome);
  }
  count(outcome) {
    this.game.hud.tally(outcome.news.find(({ what }) => what === 'got')?.goods ?? {});
  }

  /* ---------------------------------------------------------------- a whole field */

  /** The field one stands on, if something is ripe there and it is one's own to reap. */
  ripe({ x, z }, more = 0.2) {
    return (
      this.isle.plots.find((plot) => {
        if (!this.isRipe(plot)) return false;
        const [u, v] = local(plot.lot, x, z);
        return Math.abs(u) < BEDSIDE[0] + more && Math.abs(v) < BEDSIDE[1] + more;
      }) ?? null
    );
  }
  isRipe({ kind, n }) {
    if (kind !== 'field') return false;
    const { owner, use } = this.isle.state.plots[n];
    return Boolean(use?.crop) && use.grown >= content.crops[use.crop].days && (!owner || owner === store.by);
  }
  /** From now on it is reaped. all: at once, and not one after the other under somebody's feet. */
  reap(plot, { all = false } = {}) {
    const { lot, n } = plot;
    const { crop } = this.isle.state.plots[n].use;
    const outcome = store.act({ do: 'harvest', plot: n });
    if (!outcome.ok) return outcome;
    const y = this.isle.site.height(lot.x, lot.z);
    const stems = standing(crop).map(({ x, z, look }) => {
      const [dx, dz] = outward(lot, x, z);
      return { look, from: { x: lot.x + dx, y, z: lot.z + dz, turn: lot.turn ?? 0, size: 1 } };
    });
    // The very same plants, only that now each of them can go its own way.
    const groups = Array.from({ length: LOOKS }, (_, look) => {
      const mine = stems.filter((stem) => stem.look === look);
      const mesh = new THREE.InstancedMesh(
        kept(`${crop} ${look}`, () => sprig(crop, look)),
        VEIL,
        Math.max(1, mine.length),
      );
      Object.assign(mesh, { count: mine.length, castShadow: true, receiveShadow: true, frustumCulled: false });
      mine.forEach((stem, i) => {
        O.position.set(stem.from.x, y, stem.from.z);
        O.rotation.set(0, stem.from.turn, 0);
        O.scale.setScalar(1);
        O.updateMatrix();
        mesh.setMatrixAt(i, O.matrix);
        stem.put = (o) => {
          if (!o) O.scale.setScalar(0);
          O.updateMatrix();
          mesh.setMatrixAt(i, O.matrix);
          mesh.instanceMatrix.needsUpdate = true;
        };
      });
      this.game.scene.add(mesh);
      return mesh;
    });
    const goods = outcome.news.find(({ what }) => what === 'got')?.goods ?? {};
    this.fields.push({
      plot,
      crop,
      left: stems,
      groups,
      goods,
      outcome,
      idle: all ? 1e3 : 0,
      many: stems.length,
      landed: 0,
    });
    return outcome;
  }
  /** One plant of a field sets out. */
  pull(field, stem, wait) {
    const a = Math.random() * TAU;
    this.toss({
      ...stem,
      wait,
      up: 0.95 + 0.35 * Math.random(),
      spin: 0.8 + 0.5 * Math.random(),
      aside: [Math.sin(a) * 0.22, Math.cos(a) * 0.22],
      look: [kept(`${field.crop} ${stem.look}`), VEIL],
      leaf: CHIPS[field.crop]?.leaf,
      crumbs: CHIPS[field.crop]?.ground ?? ['crumb', EARTH],
      land: () => {
        // Many plants give a few goods, so only now and then one of them is the one that counts.
        const got = (all, n) => Math.floor((all * n) / field.many + 1e-6);
        for (const [id, all] of Object.entries(field.goods)) {
          const now = got(all, field.landed + 1) - got(all, field.landed);
          if (now) this.chip({ [id]: now });
        }
        field.landed += 1;
        if (field.landed < field.many) return;
        this.end(field);
        this.done(field.outcome);
        this.game.noise.reap();
        this.you.hop(1);
        this.you.feel('happy', 2.4);
      },
    });
  }
  end(field) {
    for (const mesh of field.groups) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    this.fields = this.fields.filter((one) => one !== field);
  }

  /* ---------------------------------------------------------------- every picture */

  move(dt) {
    const { at } = this.walk;
    for (const field of [...this.fields]) {
      const [u, v] = local(field.plot.lot, at.x, at.z);
      const out = Math.max(Math.abs(u) - BEDSIDE[0], Math.abs(v) - BEDSIDE[1]);
      const far = ({ from }) => Math.hypot(from.x - at.x, from.z - at.z);
      const near = field.left.filter((stem) => far(stem) < NEAR);
      field.idle = near.length ? Math.min(field.idle, 0) : field.idle + dt;
      // Whoever stands still or goes away gets the rest of it, the nearest first.
      const rest = field.left.length > 0 && (field.idle > PATIENCE || out > 0.7);
      for (const stem of rest ? field.left : near)
        this.pull(field, stem, rest ? far(stem) * 0.1 : Math.max(0, far(stem) - 0.4) * 0.16);
      field.left = rest ? [] : field.left.filter((stem) => !near.includes(stem));
    }
    this.fly(dt);
    this.basket.move(dt, this.you, this.game.hand?.owns);
    this.shine(dt);
    this.flurry.move(dt, this.game.wind);
  }
  fly(dt) {
    if (!this.air.length) return;
    const { you, basket } = this;
    const { noise } = this.game;
    // While the hands are at something else there is no basket. Then it goes into the pocket.
    const to = basket.there ? basket.mouth : { x: you.at.x, y: you.at.y + 0.55, z: you.at.z };
    const caught = [];
    for (const one of this.air) {
      const was = one.s;
      one.s += dt;
      if (one.s < 0) continue;
      if (was <= 0) this.leaves(one);
      if (one.s >= WHOLE) {
        caught.push(one);
        continue;
      }
      pose(one, to);
      one.put(O);
    }
    if (!caught.length) return;
    this.air = this.air.filter((one) => !caught.includes(one));
    you.caught = you.t;
    if (this.game.clock - this.heard.home > 0.075) {
      noise.pick();
      this.heard.home = this.game.clock;
    }
    for (const one of caught) {
      one.put(null);
      if (one.look) basket.add(...one.look);
      one.land?.();
    }
  }
  /** What falls off when something is pulled up. */
  leaves({ from: { x, y, z }, leaf, crumbs }) {
    const { game } = this;
    if (game.clock - this.heard.up > 0.05) {
      game.noise.pluck();
      this.heard.up = game.clock;
    }
    if (leaf !== null)
      this.flurry.burst(
        'leaf',
        { x, y: y + 0.5, z },
        { ...(leaf && { tone: leaf }), many: 2, wide: 0.2, tall: 0.2, up: 1.5, out: 0.9, size: 0.8, floor: y + 0.05 },
      );
    if (crumbs)
      this.flurry.burst(
        crumbs[0],
        { x, y: y + 0.1, z },
        { ...(crumbs[1] && { tone: crumbs[1] }), many: 3, wide: 0.12, tall: 0.05, up: 2.2, out: 0.9, floor: y + 0.03 },
      );
  }
  /** Now and then something glitters on a field that waits to be reaped. */
  shine(dt) {
    this.glitter -= dt;
    if (this.glitter > 0) return;
    this.glitter = 0.16 + 0.3 * Math.random();
    const { at } = this.walk;
    const ripe = this.isle.plots.filter(
      (plot) => this.isRipe(plot) && Math.hypot(plot.lot.x - at.x, plot.lot.z - at.z) < SEEN,
    );
    if (!ripe.length) return;
    const { lot, n } = ripe[Math.floor(Math.random() * ripe.length)];
    const all = kept(`stand ${this.isle.state.plots[n].use.crop}`, () => standing(this.isle.state.plots[n].use.crop));
    const { x, z } = all[Math.floor(Math.random() * all.length)];
    const [dx, dz] = outward(lot, x, z);
    this.flurry.burst(
      'spark',
      { x: lot.x + dx, y: this.isle.site.height(lot.x, lot.z) + 0.95, z: lot.z + dz },
      { tone: GOLD, many: 2, wide: 0.12, tall: 0.1, up: 0.5, out: 0.12, size: 1.5 },
    );
  }
  /** Whoever leaves has got everything, only without the show. */
  clear() {
    for (const one of this.air) one.put(null);
    this.air = [];
    for (const field of [...this.fields]) this.end(field);
    this.flurry.clear();
    this.basket.gone(this.you);
  }
}
