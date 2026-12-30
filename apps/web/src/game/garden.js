/*
 * A garden in front of the house of a player, to look at: rows of raised beds, and in each place whatever grows
 * there. What can be done with the own one is said in gardening.js, and what comes of it is up to the rules.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { ball, grid, Kit, limb, OPEN, ring, SHARED, sweep, VEIL } from '../kit.js';
import { gardenAt, heightAt } from '../land.js';
import { grow, token } from './flowers.js';
import { growFood, VEGETABLES } from './food.js';
import { BARK, BERRY, CREAM, SOURCES, WOOD } from './goods.js';
import { GARDEN, yardOf } from './mine.js';
import { content, ME, store } from './store.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const lot = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const { columns: COLUMNS, most: MOST } = content.garden;
/** From one plant to the next, and from one row to the next. */
const STEP = { x: 1.12, z: 1.42 };
/** How wide, deep and high a row is. */
export const [WIDE, DEEP, HIGH] = [COLUMNS * STEP.x + 0.04, 0.94, 0.17];
const rowIn = (garden, r) => garden.z + (r - (MOST - 1) / 2) * STEP.z;
/** The middle of a bed, counted as the rules count them: along the rows, the first one nearest to the house. */
export const placeIn = (garden, n) => ({
  x: garden.x + ((n % COLUMNS) - (COLUMNS - 1) / 2) * STEP.x,
  z: rowIn(garden, Math.floor(n / COLUMNS)),
});
/** The same in the own garden. */
export const placeOf = (n) => placeIn(GARDEN, n);

const SOIL = {
  dry: [
    ['#B98455', '#94643C'],
    ['#A2703F', '#83562F'],
  ],
  wet: [
    ['#8E5D3A', '#6E4529'],
    ['#74492E', '#5C3820'],
  ],
};
/** The earth of one row, a little heap in every place, with branches around it. */
function row(kit, [top, low]) {
  kit.add(
    grid(
      (u, v) => {
        const [x, z] = [(u - 0.5) * WIDE, (0.5 - v) * DEEP];
        const rim = clamp(Math.min(WIDE / 2 - Math.abs(x), DEEP / 2 - Math.abs(z)) / 0.1);
        return V(x, -0.12 + rim * (0.12 + HIGH * 0.72), z);
      },
      26,
      8,
    ),
    low,
  );
  const roll = lot(23);
  for (let i = 0; i < COLUMNS; i += 1) {
    const x = (i - (COLUMNS - 1) / 2) * STEP.x;
    kit.add(ball(0.42 + 0.03 * roll(), 0.075, 0.31 + 0.03 * roll(), 20), top, {
      p: [x + (roll() - 0.5) * 0.05, HIGH * 0.66, (roll() - 0.5) * 0.04],
      r: [0, (roll() - 0.5) * 16, 0],
    });
    // A few crumbs beside it.
    for (let k = 0; k < 2; k += 1)
      kit.add(ball(0.03 + 0.02 * roll(), 0.022, 0.03, 6), top, {
        p: [x + 0.5 + roll() * 0.12, HIGH * 0.72, (roll() - 0.5) * DEEP * 0.7],
      });
  }
  for (const s of [-1, 1]) {
    const ends = [-WIDE / 2 - 0.05, -WIDE / 6 + roll() * 0.5 - 0.2, WIDE / 6 + roll() * 0.5 - 0.2, WIDE / 2 + 0.05];
    for (let i = 0; i < 3; i += 1) {
      const z = s * (DEEP / 2 + 0.015 * (i % 2));
      kit.add(
        limb(
          [ends[i] - 0.03, 0.075 + roll() * 0.02, z],
          [ends[i + 1] + 0.03, 0.075 + roll() * 0.02, z],
          0.066,
          0.056,
          9,
        ),
        BARK,
      );
      if (i) kit.add(limb([ends[i], -0.2, z + s * 0.085], [ends[i], 0.19, z + s * 0.08], 0.032, 0.028, 7), WOOD[i % 3]);
    }
    kit.add(
      limb(
        [s * (WIDE / 2 + 0.02), 0.07, -DEEP / 2 - 0.06],
        [s * (WIDE / 2 + 0.03), 0.08, DEEP / 2 + 0.06],
        0.062,
        0.06,
        9,
      ),
      BARK,
    );
  }
}
/** Where a row could be: four pegs, a string, and a sign. */
function outline(kit) {
  const [w, d] = [WIDE / 2 - 0.1, DEEP / 2 - 0.05];
  const corners = [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ];
  corners.forEach(([x, z], i) => {
    const [x1, z1] = corners[(i + 1) % 4];
    kit
      .add(limb([x, -0.2, z], [x, 0.3, z], 0.034, 0.03, 8), WOOD[i % 3])
      .add(ball(0.044, 0.034, 0.044, 9), BERRY, { p: [x, 0.31, z] });
    kit.add(
      sweep(
        [
          [x, 0.24, z],
          [(x + x1) / 2, 0.14, (z + z1) / 2],
          [x1, 0.24, z1],
        ],
        0.011,
        { rows: 14, seg: 5 },
      ),
      CREAM,
    );
  });
}
/** Branches woven around posts, on three sides. Towards the house the garden is open. */
function fence(kit) {
  const [w, d] = [GARDEN.wide, GARDEN.deep];
  const posts = [
    [-w, -d + 0.35],
    [-w, -d / 4],
    [-w, d * 0.45],
    [-w, d],
  ];
  for (let i = 1; i < 8; i += 1) posts.push([-w + (i / 8) * 2 * w, d]);
  posts.push([w, d], [w, d * 0.45], [w, -d / 4], [w, -d + 0.35]);
  const roll = lot(71);
  posts.forEach(([x, z], i) => {
    const end = i === 0 || i === posts.length - 1;
    const h = end ? 0.86 : 0.5 + roll() * 0.07;
    kit.add(limb([x, -0.25, z], [x + (roll() - 0.5) * 0.04, h, z], 0.05, 0.042, 9), WOOD[i % 3]);
    if (end) kit.add(ball(0.07, 0.06, 0.07, 12), BERRY, { p: [x, h + 0.02, z] });
  });
  for (const [y, side] of [
    [0.17, 1],
    [0.32, -1],
    [0.44, 1],
  ]) {
    const line = posts.map(([x, z], i) => {
      const off = (i % 2 ? 1 : -1) * side * 0.052;
      return Math.abs(z - d) < 0.01 && Math.abs(x) < w
        ? [x, y + 0.012 * Math.sin(i * 2.3 + y * 9), z + off]
        : [x + off, y + 0.012 * Math.sin(i * 1.7 + y * 9), z];
    });
    kit.add(sweep(line, 0.026, { rows: 58, seg: 6 }), y === 0.32 ? ['#D7B98F', '#B28F62'] : BARK);
  }
}

/* ------------------------------------------------------------------ what grows */

/** The bushes of the bay, a little smaller than in the wild. How big they are at every stage. */
const BUSHES = { rhubarb: 'rhubarb', bramble: 'berries', hazel: 'nuts', rose: 'rosehips' };
const GROWN = [0.3, 0.5, 0.78, 0.9, 1];
const shapes = new Map();
/** The shape of what grows in a bed, and how big it is drawn. */
function shapeOf(bed) {
  const stage = Math.min(4, bed.grown);
  const source = BUSHES[bed.plant];
  const { season } = rules.skyOver(content, store.world, content.start.home);
  const green = Boolean(source) && !rules.growsNow(content, bed, season);
  const key = source ? `${source} ${stage > 3} ${green}` : `${bed.plant} ${stage > 3 ? bed.colour : ''} ${stage}`;
  if (!shapes.has(key)) {
    const kit = new Kit();
    if (source) {
      SOURCES[source].stay(kit, green);
      // Of rhubarb nothing would be left without its stalks.
      if (stage > 3 || source === 'rhubarb') SOURCES[source].make(kit, 0);
    } else if (VEGETABLES.includes(bed.plant)) growFood(kit, bed.plant, stage);
    else grow(kit, bed.plant, bed.colour, stage);
    shapes.set(key, kit.geometry());
  }
  return { key: source ? `${key} ${stage}` : key, shape: shapes.get(key), size: source ? GROWN[stage] * 0.6 : 1.12 };
}

/** What stands in every garden is made once. */
const cast = new Map();
function made(make, material = OPEN) {
  if (!cast.has(make)) {
    const kit = new Kit();
    make(kit);
    cast.set(make, kit.mesh([0, 0, 0], material));
  }
  return cast.get(make).clone();
}
const dryRow = (kit) => row(kit, SOIL.dry);
const wetRow = (kit) => row(kit, SOIL.wet);
/** Around the bed that is meant by the card at the lower edge. */
const marker = (kit) =>
  kit.add(
    ring(0.44, 0.024, 48, 6)
      .rotateX(-Math.PI / 2)
      .scale(1.06, 0.2, 0.92),
    ['#FFF8EC', '#FFE9A8', 0, 0.6],
  );
/** The heap of a bed once somebody has watered it: a little wider than the dry one below it. */
const PATCH = { x: 0.5, y: 0.086, z: 0.4 };
const O = new THREE.Object3D();

export class Garden {
  /** The plant that is carried to another bed right now, by the number of its bed. */
  held = null;
  plants = [];
  rows = 0;
  /** Above the hair, where something can be carried. */
  head = V(0, 0, 0);
  /** How far the water has soaked into each bed, from 0 to 1. */
  damp = Array.from({ length: COLUMNS * MOST }, () => 0);

  /** who: whose garden it is. */
  constructor(game, { parent, who = ME }) {
    Object.assign(this, { game, who, at: gardenAt(yardOf(store.world.players[who])) });
    const { x, z, level } = this.at;
    this.root = new THREE.Group();
    this.root.position.set(0, level, 0);
    parent.add(this.root);
    const around = made(fence);
    around.position.set(x, 0, z);
    this.root.add(around);
    this.lines = Array.from({ length: MOST }, (_, r) =>
      [dryRow, wetRow, outline].map((make) => {
        const one = made(make);
        one.position.set(x, 0, rowIn(this.at, r));
        this.root.add(one);
        return one;
      }),
    );
    this.sign = made(token);
    this.sign.position.set(x - 1.7, 0, rowIn(this.at, MOST - 1) - 0.1);
    this.sign.rotation.y = 0.16;
    this.mark = made(marker, SHARED);
    this.mark.castShadow = false;
    this.patches = new THREE.InstancedMesh(
      new Kit().add(ball(PATCH.x, PATCH.y, PATCH.z, 22), SOIL.wet[0]).geometry(),
      OPEN,
      COLUMNS * MOST,
    );
    Object.assign(this.patches, { count: 0, receiveShadow: true, frustumCulled: false });
    this.root.add(this.sign, this.mark, this.patches);
    this.mark.visible = false;
  }

  get state() {
    return store.world.players[this.who].garden;
  }
  /** What one bumps into. */
  get solid() {
    const { x: left, z: top, wide: w, deep: d, level } = this.at;
    const place = { x: left, z: top, turn: 0 };
    const side = (x) => ({ place, x, z: 0.18, w: 0.05, d: d - 0.18, high: level + 0.5 });
    return { boxes: [side(-w), side(w), { place, x: 0, z: d, w, d: 0.05, high: level + 0.5 }], circles: [] };
  }
  /** How much higher one stands in a bed than beside it. */
  raised(x, z) {
    const [u, v] = [Math.abs(x - this.at.x), z - this.at.z];
    if (u > WIDE / 2 || Math.abs(v) > this.at.deep) return 0;
    const r = clamp(Math.round(v / STEP.z + (MOST - 1) / 2), 0, MOST - 1);
    if (r >= this.rows) return 0;
    const inside = Math.min(WIDE / 2 - u, DEEP / 2 - Math.abs(z - rowIn(this.at, r)));
    return HIGH * clamp(0.4 + inside / 0.2) * (inside > 0 ? 1 : 0);
  }

  /** The number of the bed somebody stands in, null beside them. */
  bedAt({ x, z }) {
    const [i, r] = [
      Math.round((x - this.at.x) / STEP.x + (COLUMNS - 1) / 2),
      Math.round((z - this.at.z) / STEP.z + (MOST - 1) / 2),
    ];
    if (i < 0 || i >= COLUMNS || r < 0 || r >= this.rows || Math.abs(z - rowIn(this.at, r)) > DEEP / 2 + 0.1)
      return null;
    return r * COLUMNS + i;
  }

  /** Looks at the world again. Whatever has changed grows into the picture. */
  refresh(still = false) {
    const { beds, wet } = this.state;
    this.rows = rules.bedsOf(content, store.world.players[this.who]) / COLUMNS;
    if (this.held !== null && !beds[this.held]) this.held = null;
    // When it rains, whole rows are wet. Else it is one bed after the other.
    this.wet = wet;
    this.lines.forEach(([dry, damp, free], r) => {
      dry.visible = r < this.rows && !wet;
      damp.visible = r < this.rows && wet;
      free.visible = r >= this.rows;
    });
    if (still) this.damp = this.damp.map((_, n) => (beds[n]?.wet ? 1 : 0));
    this.seep(0);
    // Only the owner can have another one, so nobody else needs to know.
    this.sign.visible = this.rows < MOST && this.who === ME;
    for (let n = 0; n < COLUMNS * MOST; n += 1) {
      const bed = beds[n];
      const old = this.plants[n];
      if (!bed) {
        old?.pot.removeFromParent();
        this.plants[n] = null;
        continue;
      }
      const { key, shape, size } = shapeOf(bed);
      if (old?.key === key) continue;
      const pot = old?.pot ?? new THREE.Group();
      pot.clear();
      // Snow stays off the flowers, because one has to see which colour stands next to which.
      const one = new THREE.Mesh(shape, bed.colour ? VEIL : OPEN);
      one.castShadow = true;
      one.receiveShadow = true;
      const [a, b] = [Math.sin(n * 12.9898) * 43758.5453, Math.sin(n * 78.233) * 12543.123].map(
        (v) => v - Math.floor(v),
      );
      one.rotation.y = (a - 0.5) * 0.9;
      one.scale.setScalar(size * (0.95 + 0.12 * b));
      pot.add(one);
      this.root.add(pot);
      this.plants[n] = { key, pot, one, size: one.scale.x, born: still ? 1 : 0, was: old ? 0.7 : 0.1 };
    }
  }
  /** The water spreads in the beds that have got some, and has gone from them the next morning. */
  seep(dt) {
    const { beds } = this.state;
    let count = 0;
    let moved = false;
    this.damp.forEach((was, n) => {
      const want = beds[n]?.wet && !this.wet ? 1 : 0;
      const now = want > was ? Math.min(1, was + dt * 2.6) : want < was ? 0 : was;
      if (now !== was) moved = true;
      this.damp[n] = now;
      if (!now) return;
      const { x, z } = placeIn(this.at, n);
      O.position.set(x, HIGH * 0.66 - 0.05 * (1 - now), z);
      O.scale.set(0.35 + 0.65 * now, 0.6 + 0.4 * now, 0.35 + 0.65 * now);
      O.updateMatrix();
      this.patches.setMatrixAt(count, O.matrix);
      count += 1;
    });
    if (!moved && count === this.patches.count) return;
    this.patches.count = count;
    this.patches.visible = count > 0;
    this.patches.instanceMatrix.needsUpdate = true;
  }
  /** Takes a plant out of its bed, or lets go of it. */
  hold(n) {
    this.fly(this.held);
    this.fly(n);
    this.held = n;
  }
  /** Whatever changes its place gets there in an arc, from where it was. */
  fly(n, from = this.plants[n]?.pot.position) {
    if (this.plants[n]) Object.assign(this.plants[n], { from: from.clone(), way: 0 });
  }
  /** What was held has got its new bed, and if there was something in it they have changed places. */
  settled(to, from) {
    const [head, bed] = [this.head.clone(), this.spot(to)];
    for (const [n, start] of [
      [to, head],
      [from, bed],
    ]) {
      const plant = this.plants[n];
      if (!plant) continue;
      plant.born = 1;
      plant.one.scale.setScalar(plant.size);
      this.fly(n, start);
    }
  }
  /** Something pulls at a plant: how loose it is, from 0 to 1. */
  loosen(n, k) {
    if (this.plants[n]) this.plants[n].loose = k;
  }
  /** Where the roots of a bed are, in the frame of the garden. */
  spot(n) {
    const { x, z } = placeIn(this.at, n);
    return V(x, HIGH - 0.005, z);
  }
  /** Water comes down on one of them. */
  splash(n) {
    if (this.plants[n]) this.plants[n].shaken = 1;
  }
  /** Somebody has marked it, and it says that it has understood. */
  nod(n) {
    if (this.plants[n]) this.plants[n].shaken = Math.max(this.plants[n].shaken ?? 0, 0.55);
  }
  /** How high a plant stands above its bed, 0 if nothing grows there. */
  tall(n) {
    const { one, size = 1 } = this.plants[n] ?? {};
    const { geometry } = one ?? {};
    if (!geometry) return 0;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    return Math.max(0, geometry.boundingBox.max.y * size);
  }

  /** here: the bed that is meant, if one is. child: who walks here. mine: they can take a plant along. */
  move(t, dt, { here = null, child, wind = 1, mine = true }) {
    const { eye } = this.game;
    this.root.visible = Math.hypot(eye.now.at.x - this.at.x, eye.now.at.z - this.at.z) < 90;
    if (!this.root.visible) return;
    this.seep(dt);
    const { at, turn } = child;
    if (mine) {
      child.load += ((this.held === null ? 0 : 1) - child.load) * Math.min(1, dt * 9);
      this.head.set(at.x, at.y - this.at.level + child.figure.height + 0.02, at.z);
      if (child.load < 0.01) child.load = 0;
    }
    this.plants.forEach((plant, n) => {
      if (!plant) return;
      const { pot, one } = plant;
      if (plant.born < 1) {
        plant.born = Math.min(1, plant.born + dt * 2.2);
        one.scale.setScalar(plant.size * Math.max(0.05, plant.was + (1 - plant.was) * back(plant.born)));
      }
      const held = n === this.held;
      const place = placeIn(this.at, n);
      /** Puts it there, or on the way there. */
      const stand = (to, up = 0) => {
        plant.way = Math.min(1, (plant.way ?? 1) + dt * 2.9);
        const k = plant.way * plant.way * (3 - 2 * plant.way);
        if (k < 1) pot.position.lerpVectors(plant.from, to, k).add(V(0, 0.42 * Math.sin(k * Math.PI), 0));
        else pot.position.copy(to);
        pot.position.y += up;
      };
      // Whatever has just drunk stretches, and stands a little prouder for a moment.
      if (plant.shaken) {
        plant.shaken = Math.max(0, plant.shaken - dt * 1.4);
        const up = Math.sin((1 - plant.shaken) * 15) * plant.shaken * 0.2;
        one.scale.set(plant.size * (1 - up * 0.5), plant.size * (1 + up), plant.size * (1 - up * 0.5));
      }
      const [sx, sz] = [Math.sin(t * 1.5 + n * 1.7) * 0.022 * wind, Math.cos(t * 1.2 + n * 2.3) * 0.022 * wind];
      if (held) {
        // On the head it can be seen from all sides, and both hands hold on to it.
        stand(this.head);
        pot.rotation.set(sx * 2.4, turn, sz * 2.4);
        return;
      }
      const { loose = 0 } = plant;
      stand(this.spot(n), 0.13 * loose);
      // Whoever walks through the beds treads on nothing: the plants lean out of the way.
      const [dx, dz] = [place.x - at.x, place.z - at.z];
      const far = Math.hypot(dx, dz);
      const lean = far < 0.8 && far > 0.01 ? ((1 - far / 0.8) * 0.75) / far : 0;
      pot.rotation.set(sx + dz * lean, 0, sz - dx * lean + 0.16 * loose * Math.sin(loose * 11));
    });
    const place = here === null ? null : placeIn(this.at, here);
    this.mark.visible = Boolean(place);
    if (!place) return;
    this.mark.position.set(place.x, Math.floor(here / COLUMNS) < this.rows ? HIGH - 0.02 : 0.05, place.z);
    this.mark.scale.setScalar(1 + 0.035 * Math.sin(t * 4));
  }
  /** The height a hand reaches to, for whatever pops out of a bed. */
  above = (n) => {
    const { x, z } = placeIn(this.at, n);
    return { x, y: heightAt(x, z) + 0.9, z };
  };
}
