/*
 * Whatever is picked jumps up, turns once in the air, and flies to whoever it was, wherever they have got to by then: into
 * the basket if they have it on their arm, and into their pocket if not. The rules know one deed for a row of a field.
 * Here it comes up plant by plant.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { Kit, VEIL } from '../kit.js';
import { Basket } from './basket.js';
import { picked } from './flowers.js';
import { Flurry } from './flurry.js';
import { good } from './goods.js';
import { content, store } from './store.js';
import { outward } from './terrain.js';
import { sprig, standing } from './works.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
/** How long something ducks, shoots up and finds its way home, in seconds. */
const [DUCK, UP, HOME] = [0.09, 0.4, 0.42];
/** It sets out for home a little before it has got to the top. */
const TURN = DUCK + UP * 0.72;
const WHOLE = TURN + HOME;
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

/** How it looks once it lies in a basket: [geometry, material]. */
export function lookOf(thing) {
  let look = null;
  thing.traverse((o) => (look ??= o.geometry ? [o.geometry, o.material] : null));
  return look;
}

export class Reaper {
  /** All that has been picked and has not been caught yet. */
  air = [];
  /** When something glitters next. */
  glitter = 1;
  /** When something was heard last, so that a whole field does not rattle. */
  heard = { up: 0, home: 0 };

  /** ripe(kind): all that is ripe here. gained(outcome, at): shows what has come in, there where it has landed. */
  constructor(game, { isle, walk, ripe, gained }) {
    Object.assign(this, { game, isle, walk, gained });
    this.flurry = new Flurry(game.scene);
    this.basket = new Basket(game, { walk, all: ripe });
  }
  get busy() {
    return this.air.length > 0;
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
  }
  /** The same with something that is a picture of its own. */
  throw(thing, more) {
    thing.visible = false;
    this.game.scene.add(thing);
    this.toss({
      ...more,
      look: lookOf(thing),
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

  /* ---------------------------------------------------------------- a field */

  /** The rows of a field that wait to be reaped, if they are one's own to reap. */
  waiting({ kind, n }) {
    const { owner, use } = this.isle.state.plots[n] ?? {};
    return kind === 'field' && (!owner || owner === store.by) ? rules.ripeRows(content, use) : [];
  }
  /** One row jumps up, first the plants that are nearest. The rules have given for it whatever outcome says. */
  reap(plot, n, outcome) {
    const { lot } = plot;
    const { crop } = this.isle.state.plots[plot.n].use;
    const { at } = this.walk;
    const y = this.isle.site.height(lot.x, lot.z);
    const stems = standing(crop)
      .filter(({ row }) => row === n)
      .map(({ x, z, look }) => {
        const [dx, dz] = outward(lot, x, z);
        const from = { x: lot.x + dx, y, z: lot.z + dz, turn: lot.turn ?? 0 };
        return { look, from, far: Math.hypot(from.x - at.x, from.z - at.z) };
      })
      .sort((a, b) => a.far - b.far);
    stems.forEach(({ look, from, far }, i) => {
      const thing = new THREE.Mesh(
        kept(`${crop} ${look}`, () => sprig(crop, look)),
        VEIL,
      );
      Object.assign(thing, { castShadow: true, receiveShadow: true });
      const a = Math.random() * TAU;
      this.throw(thing, {
        from,
        wait: Math.max(0, far - 0.5) * 0.13,
        up: 0.95 + 0.35 * Math.random(),
        spin: 0.8 + 0.5 * Math.random(),
        aside: [Math.sin(a) * 0.22, Math.cos(a) * 0.22],
        leaf: CHIPS[crop]?.leaf,
        crumbs: CHIPS[crop]?.ground ?? ['crumb', EARTH],
        land: () => {
          // Many plants give a few goods, so only the first one of them says how many.
          if (!i) this.chip(outcome.news.find(({ what }) => what === 'got')?.goods);
          if (i === stems.length - 1) this.done(outcome);
        },
      });
      // Until its turn has come it stands there as before.
      thing.visible = true;
      thing.position.set(from.x, from.y, from.z);
      thing.rotation.y = from.turn;
    });
  }

  /* ---------------------------------------------------------------- every picture */

  move(dt) {
    const { basket, you } = this;
    this.fly(dt);
    basket.move(dt, this.busy);
    // That was the last one, and all of it is in the basket.
    if (basket.full && !this.busy) {
      basket.full = false;
      this.game.noise.reap();
      you.hop(1);
      you.feel('happy', 2.4);
    }
    this.shine(dt);
    this.flurry.move(dt, this.game.wind);
  }
  fly(dt) {
    if (!this.air.length) return;
    const { you, basket } = this;
    const { noise } = this.game;
    // Whoever has no basket with them has pockets.
    const to = basket.held ? basket.mouth : { x: you.at.x, y: you.at.y + 0.55, z: you.at.z };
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
      if (one.look && basket.held) basket.add(...one.look);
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
    const ripe = this.isle.plots
      .filter(({ lot }) => Math.hypot(lot.x - at.x, lot.z - at.z) < SEEN)
      .map((plot) => [plot, this.waiting(plot)])
      .filter(([, rows]) => rows.length);
    if (!ripe.length) return;
    const [{ lot, n }, rows] = ripe[Math.floor(Math.random() * ripe.length)];
    const { crop } = this.isle.state.plots[n].use;
    const all = kept(`stand ${crop}`, () => standing(crop)).filter(({ row }) => rows.includes(row));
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
    this.flurry.clear();
    this.basket.gone();
  }
}
