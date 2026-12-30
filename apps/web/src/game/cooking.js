/*
 * Cooking at one's own stove: the pot, what goes into it, and the cookbook. indoors.js takes it as a part of what
 * is to be done at home. As long as somebody cooks, the pot of the stove is one that can be stirred.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { shapeOf } from '../house/things.js';
import { Kit, limb, SHARED, turned, VEIL } from '../kit.js';
import { STAR } from '../voyage/bench.js';
import { broth, cookpot, POT } from './food.js';
import { good as made, WOOD } from './goods.js';
import { head, tiles } from './panels.js';
import { row, ware } from './pictures.js';
import { sight, standOf } from './sight.js';
import { Steam } from './steam.js';
import { content, store } from './store.js';
import { because, count, join, stars, text } from './words.js';

const { kitchen: about } = content;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** How many things a pot takes. */
const SIZE = 3;
/** On the stove: where the pot stands, and where somebody stands who looks into it. */
const PLATE = [-0.24, 0.94, 0.04];
const BEFORE = [-0.24, 0.66];
/** A child is as high as the rim of the pot, hence the stool. */
const STOOL = 0.44;
const HOVER = 0.5;
/** What one cannot look over. */

const dishes = about.dishes;
const dishCalled = (id) => rules.dishCalled(content, id);
const knows = (id) => store.me.cooked.includes(id);
const heard = (id) => store.me.recipes.includes(id);
/** What there is at hand and goes into a pot, without what is in it already. */
const pantry = (used = []) => {
  const left = Object.fromEntries(about.ingredients.map(({ id }) => [id, store.reach[id] ?? 0]));
  for (const id of used) left[id] -= 1;
  return left;
};
const KINDS = {
  fruit: ['irgendein Obst', 'zweimal irgendein Obst', 'dreimal irgendein Obst'],
  vegetable: ['irgendein Gemüse', 'zweimal irgendein Gemüse', 'dreimal irgendein Gemüse'],
  any: ['noch irgendetwas', 'zweimal irgendetwas', 'irgendwelche drei Zutaten'],
};
/** The recipe in words: first what it wants by name, then what may be anything of a kind. */
export function recipe(of) {
  const times = [...new Set(of)].map((one) => [one, of.filter((other) => other === one).length]);
  const named = times.filter(([one]) => !KINDS[one]).map(([one, n]) => count(one, n));
  const loose = times.filter(([one]) => KINDS[one]).map(([one, n]) => KINDS[one][n - 1]);
  return join([...named, ...loose]);
}
/** Three things at hand that make this dish, those one has most of first, or null. */
export function waysTo(id, left = pantry()) {
  const have = Object.entries(left)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([one]) => one);
  for (const [a, one] of have.entries())
    for (const [b, two] of have.entries())
      for (const three of have.slice(b)) {
        if (b < a) continue;
        const of = [one, two, three];
        if (
          of.every((good) => left[good] >= of.filter((other) => other === good).length) &&
          rules.dishOf(content, of)?.id === id
        )
          return of;
      }
  return null;
}

/** Colours a shape anew that was painted in one colour. */
function stain(geometry, [light, shade]) {
  const { tone, shade: dark } = geometry.attributes;
  for (let i = 0; i < tone.count; i += 1) {
    tone.setXYZ(i, light.r, light.g, light.b);
    dark.setXYZ(i, shade.r, shade.g, shade.b);
  }
  tone.needsUpdate = true;
  dark.needsUpdate = true;
}
const piece = (make, material = VEIL) => {
  const kit = new Kit();
  make(kit);
  const mesh = kit.mesh([0, 0, 0], material);
  mesh.castShadow = true;
  return mesh;
};
/** A good as a thing of a certain size. at: how much of it is below the place where it is, half of it or nothing. */
export function small(id, size, at = 0.5) {
  const inner = made(id);
  const box = new THREE.Box3().setFromObject(inner);
  const [mid, whole] = [box.getCenter(V(0, 0, 0)), box.getSize(V(0, 0, 0))];
  const k = size / Math.max(whole.x, whole.y, whole.z);
  inner.scale.setScalar(k);
  inner.position.set(-mid.x * k, -(box.min.y + whole.y * at) * k, -mid.z * k);
  const group = new THREE.Group();
  group.add(inner);
  return group;
}

/** The pot as it stands on the stove, with whatever belongs to it. A child of what stands in the house. */
class Pot {
  /** What hangs over it: { id, group, k: how much of it is there, fall: null | 0…1 }. */
  over = [];
  dish = null;
  /** How much it boils, from 0 to 1. */
  heat = 0.15;
  colour = broth([]);
  /** The colour it is to have, or null for water. */
  goal = null;
  /** How full it is. */
  full = 0;
  stirs = 0;

  constructor() {
    this.group = new THREE.Group();
    this.pot = piece((kit) => cookpot(kit));
    this.soup = piece((kit) =>
      kit.add(
        turned(
          [
            [0, POT.soup - 0.02],
            [POT.r - 0.02, POT.soup - 0.02],
            [POT.r - 0.02, POT.soup],
            [0, POT.soup + 0.004],
          ],
          26,
        ),
        ['#D9F1F8', '#9CCDE4', 0.5],
      ),
    );
    this.bubbles = Array.from({ length: 5 }, (_, i) => {
      const mesh = piece((kit) =>
        kit.add(
          turned(
            [
              [0, -0.01],
              [0.03, 0],
              [0.026, 0.014],
              [0.014, 0.024],
              [0, 0.027],
            ],
            12,
          ),
          ['#D9F1F8', '#9CCDE4', 0.9],
        ),
      );
      mesh.castShadow = false;
      return { mesh, phase: i / 5, turn: i * 2.4 };
    });
    this.spoon = piece((kit) => {
      kit.add(limb([0, 0, 0], [0, 1, 0], 0.013, 0.013, 7), WOOD[2]);
    });
    this.steam = new Steam();
    this.steam.group.position.y = POT.high - 0.03;
    this.group.add(this.pot, this.soup, this.spoon, this.steam.group, ...this.bubbles.map(({ mesh }) => mesh));
    this.stain(this.colour);
  }
  stain(pair) {
    stain(this.soup.geometry, pair);
    for (const { mesh } of this.bubbles) stain(mesh.geometry, pair);
  }
  /** What is to hang over the pot, by name. */
  hold(ids) {
    const left = [...this.over];
    this.over = ids.map((id) => {
      const n = left.findIndex((one) => one.id === id && one.fall === null);
      if (n >= 0) return left.splice(n, 1)[0];
      const group = small(id, 0.22);
      this.group.add(group);
      group.position.set(0, HOVER + 0.2, 0);
      return { id, group, k: 0, fall: null };
    });
    for (const { group } of left) group.removeFromParent();
  }
  /** Something to eat rises from the pot, or goes away again. */
  serve(id) {
    this.dish?.group.removeFromParent();
    this.dish = id ? { group: small(id, 0.34), k: 0 } : null;
    this.goal = id ? this.goal : null;
    if (id) this.group.add(this.dish.group);
  }
  /** hand: where the stirring hand is, as seen from the pot, or null. */
  move(t, dt, wind, hand) {
    const { over, colour } = this;
    const inside = over.filter(({ fall }) => fall !== null && fall >= 0.75).map(({ id }) => id);
    if (inside.length) this.goal = broth(inside);
    const want = this.goal ?? broth([]);
    let off = 0;
    for (const n of [0, 1]) {
      off += Math.abs(colour[n].r - want[n].r) + Math.abs(colour[n].g - want[n].g) + Math.abs(colour[n].b - want[n].b);
      colour[n].lerp(want[n], ease(3.4, dt));
    }
    if (off > 0.006) this.stain(colour);
    this.full += ((this.dish ? 0 : 1) - this.full) * ease(this.dish ? 7 : 3.5, dt);
    const level = POT.soup - 0.115 * (1 - this.full);
    this.soup.position.y = level - POT.soup;

    for (const [n, one] of over.entries()) {
      const { group } = one;
      one.k = Math.min(1, one.k + dt * 3.6);
      const a = t * 0.5 + (n * Math.PI * 2) / over.length;
      const wide = over.length > 1 ? 0.19 : 0;
      const at = [Math.sin(a) * wide, HOVER + 0.03 * Math.sin(t * 2.2 + n * 2), Math.cos(a) * wide];
      let size = one.k * (1 + 0.35 * Math.sin(one.k * Math.PI));
      if (one.fall !== null) {
        one.fall = Math.min(1, one.fall + dt * 2.4);
        const f = one.fall;
        at[0] *= 1 - f;
        at[2] *= 1 - f;
        at[1] = HOVER + 0.5 * f - (HOVER + 0.5 - POT.soup + 0.08) * f * f;
        size *= f > 0.82 ? (1 - f) / 0.18 : 1;
      }
      group.position.lerp(V(...at), one.fall === null ? ease(9, dt) : 1);
      group.rotation.y = t * 0.7 + n * 2;
      group.scale.setScalar(Math.max(0.001, size));
    }

    for (const { mesh, phase, turn } of this.bubbles) {
      const k = (t * (0.5 + this.heat * 0.9) + phase) % 1;
      const round = Math.floor(t * (0.5 + this.heat * 0.9) + phase);
      const a = turn + round * 2.399;
      const r = (POT.r - 0.05) * (0.35 + 0.6 * ((round * 0.618 + phase) % 1));
      mesh.position.set(Math.sin(a) * r, level - 0.004, Math.cos(a) * r);
      mesh.scale.setScalar(
        Math.max(0.001, this.full * (k < 0.86 ? k / 0.86 : (1 - k) / 0.14) * (0.45 + this.heat * 1.1)),
      );
    }
    this.steam.move(t, wind, this.heat, this.full);

    // The spoon leans in the pot, or goes round with the hand that holds it.
    this.stirs += ((hand ? 1 : 0) - this.stirs) * ease(9, dt);
    const round = t * 6.4;
    const low = V(
      0.07 * Math.sin(round) * this.stirs + 0.05 * (1 - this.stirs),
      0.06,
      0.07 * Math.cos(round) * this.stirs - 0.03 * (1 - this.stirs),
    );
    const rest = V(-0.13, 0.36, 0.1);
    const high = hand ? rest.lerp(hand, this.stirs) : rest;
    const along = high.clone().sub(low);
    this.spoon.position.copy(low);
    this.spoon.quaternion.setFromUnitVectors(UP, along.clone().normalize());
    this.spoon.scale.set(1, along.length() + 0.06 * this.stirs, 1);

    if (this.dish) {
      const { dish } = this;
      dish.k = Math.min(1, dish.k + dt * 1.5);
      const k = 1 - (1 - dish.k) ** 3;
      dish.group.position.set(0, POT.soup + (HOVER + 0.02 - POT.soup) * k + 0.018 * Math.sin(t * 2), 0);
      dish.group.rotation.y = 0.35 * Math.sin(t * 0.8) + (1 - k) * 5;
      dish.group.scale.setScalar(Math.max(0.001, k * (1 + 0.3 * Math.sin(k * Math.PI))));
    }
  }
  /** Something falls in. */
  drop(n) {
    if (this.over[n]) this.over[n].fall = 0;
  }
  empty() {
    for (const { group } of this.over) group.removeFromParent();
    this.over = [];
  }
}

/** Three-legged, and only as high as it has to be. */
const stool = () =>
  piece((kit) => {
    kit.add(
      turned(
        [
          [0, STOOL - 0.045],
          [0.17, STOOL - 0.045],
          [0.185, STOOL - 0.02],
          [0.17, STOOL],
          [0, STOOL],
        ],
        24,
      ),
      ['#7FD8CE', '#35A99D', 0.4],
    );
    for (const a of [0.5, 2.6, 4.7])
      kit.add(
        limb(
          [Math.sin(a) * 0.1, STOOL - 0.03, Math.cos(a) * 0.1],
          [Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19],
          0.022,
          0.018,
          8,
        ),
        WOOD[0],
      );
  }, SHARED);

/** chapter(): the chapter indoors, with house: where one is. */
export function cooking(game, chapter) {
  const { noise, hud, eye } = game;
  const { you } = game.actors;
  /** One stands at the stove: { thing, mesh, front: where it looks, side and tilt: of the camera, place: where one stands, middle }. */
  let at = null;
  let pot = null;
  /** What one stands on, and how far one is up. */
  let step = null;
  let lift = 0;
  let chosen = [];
  /** What has just come out of the pot: { id, fresh }. */
  let result = null;
  let page = 'pot';
  let asked = null;

  /* ---------------------------------------------------------------- at the stove */

  const localTo = (mesh, [x, y, z]) => mesh.localToWorld(V(x, y, z));
  async function begin(id) {
    const { house, terrain, walk } = chapter();
    const one = [...house.interior.things.values()].find(({ thing }) => thing.id === id);
    if (!one || at) return;
    const { mesh, thing } = one;
    mesh.updateWorldMatrix(true, false);
    const front = mesh.rotation.y + (house.home.lot.turn ?? 0);
    const place = localTo(mesh, [BEFORE[0], 0, BEFORE[1]]);
    const free = terrain.free(place.x, place.z, 0.12);
    if (free && !(await walk.to(place.x, place.z, 0.07))) return;
    if (chapter().busy || chapter().house !== house) return;
    at = {
      thing,
      mesh,
      front,
      place: free ? place : null,
      middle: localTo(mesh, [PLATE[0], PLATE[1] + 0.2, PLATE[2]]),
    };
    pot = new Pot();
    pot.group.position.set(...PLATE);
    mesh.geometry = shapeOf(thing.what, thing.tone, true);
    mesh.add(pot.group);
    if (free) {
      step?.removeFromParent();
      step = stool();
      step.position.set(BEFORE[0], 0, BEFORE[1]);
      mesh.add(step);
    }
    chosen = [];
    result = null;
    page = 'pot';
    noise.lid();
    show();
  }
  function end() {
    if (!at) return;
    at.mesh.geometry = shapeOf(at.thing.what, at.thing.tone);
    pot.group.removeFromParent();
    Object.assign(you, { give: 0, stir: 0 });
    chapter().walk.turnTo = null;
    at = null;
    pot = null;
  }
  function down() {
    step?.removeFromParent();
    step = null;
    lift = 0;
  }
  /** From beside the stove one sees pot and face. A house is built as one likes, so the best place for the camera has to be looked for. */
  function choose() {
    const { middle, front } = at;
    const child = at.place ?? you.at;
    const tall = chapter().terrain.y + you.figure.height + (at.place ? STOOL : 0);
    // The rim of the pot, and the cheek that is turned to the stove.
    const cheek = V(middle.x - child.x, 0, middle.z - child.z).setLength(0.26);
    const points = [
      [0.2, 0],
      [-0.2, 0],
      [0, 0.2],
      [0, -0.2],
    ].map(([x, z]) => V(middle.x + x, middle.y + 0.1, middle.z + z));
    points.push(...[0.24, 0.42].map((down) => V(child.x, tall - down, child.z).add(cheek)));
    const brow = V(child.x, tall - 0.36, child.z);
    const [w, h] = game.stage.size;
    const [right, bottom] = game.covered();
    const best = { cost: 99 };
    for (const side of [1.6, -1.6, 1.85, -1.85, 2.1, -2.1, 1.35, -1.35, 1.1, -1.1])
      for (const tilt of [0.42, 0.64]) {
        Object.assign(at, { side, tilt });
        look();
        const { hidden, near } = sight(chapter().house.home, eye.want, points, {
          own: at.mesh,
          fov: game.stage.camera.fov,
          wide: (w - right) / (h - bottom),
        });
        const turn = Math.abs(Math.atan2(Math.sin(front + side - eye.now.yaw), Math.cos(front + side - eye.now.yaw)));
        // Whoever cooks must not stand before the pot either.
        const line = new THREE.Line3(standOf(eye.want), middle);
        const over = line.closestPointToPoint(brow, true, V()).distanceTo(brow) < 0.34 ? 2 : 0;
        const cost =
          (hidden + over) * 0.8 +
          near * 5 +
          Math.max(0, 1.6 - Math.abs(side)) * 1.4 +
          (tilt > 0.5 ? 0.2 : 0) +
          turn * 0.12;
        if (cost < best.cost) Object.assign(best, { side, tilt, cost });
      }
    Object.assign(at, best);
  }
  /** Holds the camera: the pot, what hangs above it, and the head of whoever cooks. */
  function look() {
    const { middle, front, side, tilt } = at;
    const ring = (x, y, z, r) =>
      [0, 1, 2, 3, 4, 5].map((n) => [x + r * Math.sin(n * 1.047), y, z + r * Math.cos(n * 1.047)]);
    const { x, y, z } = middle;
    const child = at.place ?? you.at;
    const top = at.place ? you.figure.height + STOOL : you.figure.height;
    const floor = chapter().terrain.y;
    const flat = game.stage.size[1] < 520;
    eye.show(
      [
        ...ring(x, y - 0.22, z, 0.36),
        ...ring(x, y + 0.52, z, 0.36),
        ...ring(child.x, floor + top - 0.1, child.z, 0.26),
        ...ring(child.x, floor + top - 0.62, child.z, 0.3),
      ],
      V(x, y + 0.12, z).lerp(V(child.x, floor + top - 0.35, child.z), 0.35),
      { yaw: front + side, pitch: tilt, margins: [flat ? 14 : 76, flat ? 18 : 30, 24], nearest: 2.1, pace: 3.4 },
    );
  }
  function show() {
    chapter().open(panel);
    if (at.side === undefined) choose();
    game.stageTalk(look);
  }

  /* ---------------------------------------------------------------- the bench */

  const tabs = () =>
    `<div class="scope is-wings" role="group" aria-label="Kochen oder nachschlagen"><button type="button" data-do="leaf:pot" aria-pressed="${page === 'pot'}">Topf</button><button type="button" data-do="leaf:book" aria-pressed="${page === 'book'}">Kochbuch <small>${store.me.cooked.length}/${dishes.length}</small></button></div>`;
  function panel() {
    if (page === 'book') return bookPage();
    return result ? dishPage() : potPage();
  }
  function dishPage() {
    const { stars: worth, ...rest } = dishCalled(result.id);
    const { name, note } = text(rest);
    return {
      view: 'dish',
      body: `${head('Kochen')}${tabs()}<div class="dished">${ware(result.id)}<div><b>${name}</b><p>${note}</p>${result.fresh ? `<span class="earns">Neu im Kochbuch: ${worth}${STAR}</span>` : ''}</div></div>`,
      foot: '<button type="button" class="main-button is-wide" data-do="again">Noch etwas kochen</button>',
    };
  }
  function potPage() {
    const left = pantry(chosen);
    const some = Object.values(left).some((n) => n > 0);
    const full = chosen.length === SIZE;
    const dish = full ? rules.dishOf(content, chosen) : null;
    const missing = SIZE - chosen.length;
    const said = !full
      ? `Es ${missing > 1 ? 'fehlen' : 'fehlt'} noch ${['', 'eine Zutat', 'zwei Zutaten', 'drei Zutaten'][missing]}.`
      : knows(dish.id)
        ? `Das wird: ${text(dish).name}.`
        : heard(dish.id)
          ? `Nach dem Rezept wird das: ${text(dish).name}.`
          : 'So etwas hast du noch nie gekocht.';
    const slots = Array.from({ length: SIZE }, (_, n) =>
      chosen[n]
        ? `<button type="button" class="slot is-full" data-do="outof:${n}" aria-label="${count(chosen[n], 1)} wieder herausnehmen" title="Wieder herausnehmen">${ware(chosen[n])}</button>`
        : '<span class="slot"></span>',
    ).join('');
    const lead = store.me.cooked.length ? '' : 'Drei Zutaten kommen in den Topf. Etwas Essbares wird immer daraus.';
    return {
      view: 'stove',
      foot: `<p>${said}</p><div class="slots">${slots}</div><button type="button" class="main-button" data-do="stir"${full ? '' : ' disabled'}>Umrühren</button>`,
      body: `${head('Kochen', lead)}${tabs()}
        ${some ? `<h3>In deinen Kisten</h3>${full ? tiles(left) : tiles(left, 'into')}` : chosen.length ? '' : '<p class="lead">In deinen Kisten liegt gerade nichts zum Kochen. Beeren und Nüsse findest du draußen, Gemüse wächst in deinem Garten. Samen dafür hat Gigi.</p>'}`,
    };
  }
  function bookPage() {
    const leaf = ({ id }) => {
      const state = knows(id) ? 'is-in' : heard(id) ? 'is-told' : '';
      const label = state ? text(dishCalled(id)).name : 'Noch nie gekocht';
      return `<button type="button" class="leaf ${state}${asked === id ? ' is-asked' : ''}" data-do="recipe:${id}" style="--petal:#f3c98b;--deep:#a5703f" aria-label="${label}" title="${label}">${state ? ware(id) : '?'}</button>`;
    };
    return {
      view: 'cookbook',
      body: `${head('Kochbuch')}${tabs()}<div class="leaves">${dishes.map(leaf).join('')}</div>`,
      foot: asked
        ? entry(dishCalled(asked))
        : '<p class="gigi">Tippe auf ein Gericht. Zu denen, die noch fehlen, gibt es einen Hinweis.</p>',
    };
  }
  /** One dish in the cookbook: what is known about it, and if it can be cooked right now. */
  function entry({ id, of, stars: worth, ...rest }) {
    const { name, hint, note } = text(rest);
    if (!knows(id) && !heard(id))
      return `<p class="gigi"><b>Noch ohne Namen</b> ${hint} Das erste Mal ist ${stars(worth)} wert.</p>`;
    const ways = waysTo(id);
    const named = rules.sum(...of.filter((one) => !KINDS[one]).map((one) => ({ [one]: 1 })));
    return `<div class="gigi"><b>${name}</b> ${knows(id) ? note : `Das hat dir jemand am Feuer verraten. Das erste Mal ist ${stars(worth)} wert.`}<p>${recipe(of).replace(/^./, (c) => c.toUpperCase())}.</p>${ways ? '' : row(named, { need: true, seek: true })}<div class="acts"><button type="button" class="act-button" data-do="gather:${id}"${ways ? '' : ' disabled'}>${ways ? 'Zutaten nehmen' : 'Dafür fehlt dir etwas'}</button></div></div>`;
  }

  /* ---------------------------------------------------------------- what the buttons do */

  function clear() {
    if (!result) return;
    result = null;
    pot.serve(null);
  }
  const refill = (sound) => {
    sound();
    clear();
    pot.hold(chosen);
    show();
  };
  async function stir() {
    if (chosen.length < SIZE || !at) return;
    const of = [...chosen];
    const why = store.why({ do: 'cook', of });
    if (why) {
      noise.no();
      game.hint(because(why, { do: 'cook' }), 4);
      return;
    }
    await chapter().scene(look, async () => {
      for (const n of of.keys()) {
        pot.drop(n);
        await game.wait(0.34);
        noise.plop(n);
        await game.wait(0.12);
      }
      Object.assign(you, { give: 1, stir: 1 });
      pot.heat = 1;
      for (let n = 0; n < 7; n += 1) {
        noise.bubble();
        await game.wait(0.27);
      }
      Object.assign(you, { give: 0, stir: 0 });
      pot.empty();
      const outcome = chapter().attempt({ do: 'cook', of });
      chosen = [];
      if (!outcome.ok || !pot) return;
      const { id, fresh } = outcome.news.find(({ what }) => what === 'dish');
      result = { id, fresh };
      pot.serve(id);
      pot.heat = 0.25;
      if (fresh) noise.star();
      else noise.yes();
      you.feel(fresh ? 'amazed' : 'happy', 2.2);
      await game.wait(0.5);
      const above = { x: at.middle.x, y: at.middle.y + 0.7, z: at.middle.z };
      for (const { what, who, count: n } of outcome.news)
        if (what === 'stars' && who === store.by) hud.pop(null, above, { stars: n });
      hud.tally({ [id]: 1 });
      await game.wait(1.1);
    });
    if (at) show();
  }
  const DO = {
    cook: (id) => begin(Number(id)),
    leaf(which) {
      page = which;
      noise.page();
      show();
    },
    into(good) {
      if (chosen.length === SIZE || pantry(chosen)[good] < 1) return;
      chosen = [...chosen, good];
      refill(noise.pick);
    },
    outof(n) {
      chosen = chosen.toSpliced(Number(n), 1);
      refill(noise.put);
    },
    recipe(id) {
      asked = id;
      noise.page();
      show();
    },
    gather(id) {
      const ways = waysTo(id);
      if (!ways) return;
      chosen = ways;
      page = 'pot';
      refill(noise.pick);
    },
    stir,
    again: () => refill(noise.lid),
  };

  return {
    DO,
    offer: (thing) => ({ buttons: [{ act: `cook:${thing.id}`, label: 'Kochen', icon: 'pot', main: true }] }),
    get cooks() {
      return Boolean(at);
    },
    move(t, dt) {
      const { busy, walk } = chapter();
      if (at && busy === null) end();
      if (step) {
        const up = at ? STOOL : 0;
        lift += (up - lift) * ease(8, dt);
        if (at) {
          walk.at.x += (at.place.x - walk.at.x) * ease(8, dt);
          walk.at.z += (at.place.z - walk.at.z) * ease(8, dt);
        }
        you.at.set(walk.at.x, walk.at.y + lift + 0.1 * Math.sin(Math.PI * clamp01(lift / STOOL)), walk.at.z);
        if (!at && lift < 0.02) down();
      }
      if (!at) return;
      walk.turnTo = Math.atan2(at.middle.x - you.at.x, at.middle.z - you.at.z);
      pot.group.updateWorldMatrix(true, false);
      pot.move(t, dt, game.wind, you.stir ? pot.group.worldToLocal(you.palm()) : null);
    },
    leave() {
      end();
      down();
    },
  };
}
