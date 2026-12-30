/*
 * The fireplace on the beach, in front of the bench. By day it is cold. In the evening it burns, and around
 * it lies a cushion for everybody who comes. At night it only glows.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { ball, Kit, limb, OPEN, slab, turned, VEIL, world } from '../kit.js';
import { heightAt } from '../land.js';
import { art } from '../packs/art.js';
import { FLAMES } from './goods.js';
import { Steam } from './steam.js';
import { content, store } from './store.js';

export const FIRE = { x: -1.25, z: -4.4 };
const RING = 2.15;
/** Who sits where, as a direction from the fire. The gap in the south-east is for the bench, the one in the west for the sea. */
const SEATS = {
  fluffi: -0.64,
  pixel: -0.2,
  flora: 0.24,
  theo: 1.42,
  bodo: 1.86,
  bolle: 2.3,
  funki: 2.74,
  hugo: 3.17,
  mimi: 3.58,
};
/** Whoever is here for a visit takes the place of one of them who is not coming tonight. Beside Fluffi one gets wet. */
const SPARE = ['theo', 'bolle', 'mimi', 'funki', 'hugo', 'bodo', 'flora', 'pixel'];
/** If all have come there is room behind them, as [direction, distance]. */
const BEHIND = [
  [2.08, 3.05],
  [1.64, 3.05],
  [2.52, 3.05],
  [1.2, 3.3],
];
/** How high one sits on a cushion. */
export const CUSHION = 0.1;
const round = (a, r = RING) => ({ x: FIRE.x + r * Math.sin(a), z: FIRE.z + r * Math.cos(a) });
/** Where the visitors sit tonight. It is looked up again as soon as anything has changed. */
const guests = { world: null, time: -1, seats: new Map() };
function guestSeat(who) {
  const { world } = store;
  if (guests.world !== world || guests.time !== world.time) {
    const comes = (one) => rules.whereabouts(content, world, one)?.habit === content.kitchen.fire;
    const free = [...SPARE.filter((one) => !comes(one)).map((one) => [SEATS[one], RING]), ...BEHIND];
    const all = rules.visitorsOf(content, world).filter((one) => SEATS[one] === undefined);
    Object.assign(guests, { world, time: world.time, seats: new Map(all.map((one, n) => [one, free[n]])) });
  }
  return guests.seats.get(who);
}
export function seatOf(who) {
  const [a, r] = (SEATS[who] === undefined ? guestSeat(who) : [SEATS[who], RING]) ?? [];
  return a === undefined ? null : { ...round(a, r), face: a + Math.PI, seat: CUSHION };
}

const [STONE, SOOT, WOOD, CUT, PAIL, HOOP, WATER, DOUGH, CRUST] = [
  ['#A9ADD0', '#868AB8'],
  ['#6E6A8E', '#524E74'],
  ['#8A5633', '#64391C'],
  ['#E8B877', '#C48F56'],
  ['#8FA6E8', '#6F86CC', 0.3],
  ['#5B6190', '#424873'],
  ['#A9DDF2', '#86C6E2', 0.6],
  ['#FFF0CC', '#EBD3A0'],
  ['#E8AE62', '#C98A3F'],
];
/** At these feasts something else stands where the fire burns. */
const TAKEN = ['blossom', 'stars'];
/**
 * Does it burn, or is there still something of it left? Nobody lights a fire in the rain. bare: the logs have been
 * put away for a feast. hosts: do people sit around it?
 */
export function burning(content, world) {
  const phase = rules.phaseOf(content, world);
  const dry = rules.skyOver(content, world, content.start.home).weather !== 'rain';
  const feast = rules.feastNow(content, world);
  const ready = feast?.stage === 'ready';
  const bare = ready && TAKEN.includes(feast.about.id);
  return { lit: phase === 'evening' && dry && !bare, glows: phase === 'night' && dry && !bare, bare, hosts: !ready };
}

/** A round cushion with a button. */
export const cushion = (kit, tone) =>
  kit
    .add(
      turned(
        [
          [0.001, 0],
          [0.24, 0],
          [0.315, 0.035],
          [0.325, 0.062],
          [0.28, 0.112],
          [0.14, 0.126],
          [0.001, 0.112],
        ],
        26,
      ),
      tone,
    )
    .add(ball(0.03, 0.02, 0.03, 8), CUT, { p: [0, 0.118, 0] });
/** The part of a tree from which logs are made, cut on both sides. */
const log = (kit, a, b, r, tone = WOOD) => kit.add(limb(a, b, r, r * 0.92, 9), tone);

/** A tower of thin planks. It is a draft, and nobody may burn it. */
export function draft(kit, place = [0, 0, 0]) {
  const [x, y, z] = place;
  for (let n = 0; n < 6; n += 1)
    for (const s of [-0.21, 0.21])
      kit.add(slab(0.58, 0.075, 0.1, 0.02, 0.012, 2), n % 2 ? CUT : WOOD, {
        p: n % 2 ? [x + s, y + 0.05 + n * 0.078, z] : [x, y + 0.05 + n * 0.078, z + s],
        r: [0, n % 2 ? 90 : 0, 0],
      });
  for (const s of [-1, 1])
    kit.add(slab(0.4, 0.05, 0.66, 0.02, 0.012, 2), CUT, { p: [x + s * 0.15, y + 0.6, z], r: [0, 0, -s * 36] });
  return kit;
}
function pail(kit, [x, y, z]) {
  kit.add(
    turned(
      [
        [0.001, 0],
        [0.12, 0],
        [0.16, 0.27],
        [0.175, 0.28],
        [0.165, 0.29],
        [0.15, 0.27],
        [0.142, 0.21],
        [0.001, 0.21],
      ],
      20,
    ),
    PAIL,
    { p: [x, y, z] },
  );
  kit.add(
    turned(
      [
        [0.001, 0],
        [0.143, 0],
      ],
      20,
    ),
    WATER,
    { p: [x, y + 0.225, z] },
  );
  for (let n = 0; n < 8; n += 1) {
    const [a, b] = [n, n + 1].map((m) => (m / 8) * Math.PI);
    kit.add(
      limb(
        [x + 0.17 * Math.cos(a), y + 0.27 + 0.1 * Math.sin(a), z + 0.05],
        [x + 0.17 * Math.cos(b), y + 0.27 + 0.1 * Math.sin(b), z + 0.05],
        0.011,
        0.011,
        5,
      ),
      HOOP,
    );
  }
}

export class Hearth {
  group = new THREE.Group();
  lit = false;
  /** Do people sit around it? */
  hosts = false;
  /** From 0 to 1, how high the fire burns. */
  power = 0;
  cushions = new Map();

  /** tones: the colour of everybody's cushion. Whoever is only here for a visit has one in the colour they write with. */
  constructor(tones) {
    this.tones = tones;
    const floor = heightAt(FIRE.x, FIRE.z);
    this.group.position.set(FIRE.x, floor, FIRE.z);
    const ground = (x, z) => heightAt(FIRE.x + x, FIRE.z + z) - floor;
    const kit = new Kit();
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const [x, z] = [0.47 * Math.sin(a), 0.47 * Math.cos(a)];
      kit.add(
        turned(
          [
            [0.001, 0],
            [0.13, 0.03],
            [0.115, 0.14],
            [0.001, 0.18],
          ],
          9,
        ),
        STONE,
        { p: [x, ground(x, z) - 0.03, z], r: [0, i * 47, 0], s: [1 + (i % 3) * 0.12, 1 + (i % 2) * 0.18, 1] },
      );
    }
    kit.add(
      turned(
        [
          [0.4, 0],
          [0.36, 0.012],
          [0.001, 0.02],
        ],
        20,
      ),
      SOOT,
    );
    const logs = new Kit();
    for (const a of [10, 70, 130]) {
      const [s, c] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
      log(logs, [-0.33 * s, 0.05, -0.33 * c], [0.3 * s, 0.17, 0.3 * c], 0.055);
    }
    this.group.add(kit.mesh([0, 0, 0], OPEN));
    this.logs = logs.mesh([0, 0, 0], OPEN);
    this.group.add(this.logs);
    // What glows when it is dark: the ends of the logs.
    const embers = new Kit();
    for (let i = 0; i < 7; i += 1)
      embers.add(ball(0.05, 0.035, 0.05, 8), ['#FFB52E', '#F08A24', 0, 1], {
        p: [0.17 * Math.sin(i * 0.9 + 0.3), 0.075 + (i % 3) * 0.02, 0.17 * Math.cos(i * 0.9 + 0.3)],
      });
    this.embers = embers.mesh([0, 0, 0], VEIL);
    this.group.add(this.embers);
    this.flames = [
      [0, 0, 0.17, 0.66, 0],
      [0.12, 0.05, 0.12, 0.46, 0],
      [-0.12, 0.04, 0.12, 0.5, 0],
      [0.05, 0.11, 0.11, 0.42, 1],
      [-0.07, -0.1, 0.11, 0.42, 1],
      [-0.03, 0.13, 0.07, 0.27, 2],
      [0.03, -0.12, 0.07, 0.25, 2],
    ].map(([x, z, r, h, tone], n) => {
      const one = new Kit();
      one.add(
        turned(
          [
            [0.001, 0],
            [r * 0.82, h * 0.1],
            [r, h * 0.27],
            [r * 0.62, h * 0.6],
            [r * 0.2, h * 0.88],
            [0.001, h],
          ],
          12,
        ),
        FLAMES[tone],
      );
      const mesh = one.mesh([0, 0, 0], VEIL);
      mesh.position.set(x, 0.09, z);
      mesh.castShadow = false;
      this.group.add(mesh);
      return { mesh, n };
    });
    const spark = new Kit().add(ball(0.019, 0.019, 0.019, 6), FLAMES[2]).geometry();
    this.sparks = Array.from({ length: 6 }, (_, n) => {
      const mesh = new THREE.Mesh(spark, VEIL);
      this.group.add(mesh);
      return { mesh, phase: n / 6 };
    });
    this.fume = new Steam(9);
    this.fume.group.position.y = 0.62;
    this.fume.group.scale.setScalar(2.1);
    this.group.add(this.fume.group);
    this.ground = ground;
    for (const who of Object.keys(SEATS)) {
      const mesh = this.cushion(who);
      const { x: u, z: v } = mesh.position;
      // Beside Fluffi stands a pail of water, and near Bodo a draft.
      if (who === 'fluffi' || who === 'bodo') {
        const more = new Kit();
        const at = who === 'fluffi' ? round(SEATS.fluffi - 0.27, RING - 0.1) : round(1.66, 1.12);
        const [p, q] = [at.x - FIRE.x - u, at.z - FIRE.z - v];
        (who === 'fluffi' ? pail : draft)(more, [p, ground(p + u, q + v) - ground(u, v), q]);
        mesh.add(more.mesh([0, 0, 0], OPEN));
      }
    }
    this.look({});
  }
  /** Somebody's cushion, at the place where they sit tonight. */
  cushion(who) {
    if (!this.cushions.has(who)) {
      const pen = art.cast[who]?.pen ?? '#8C9BF2';
      const tone = this.tones[who] ?? [pen, `#${new THREE.Color(pen).multiplyScalar(0.62).getHexString()}`, 0.3];
      const mesh = cushion(new Kit(), tone).mesh([0, 0, 0], OPEN);
      mesh.userData.cushion = who;
      this.cushions.set(who, mesh);
      this.group.add(mesh);
    }
    const mesh = this.cushions.get(who);
    const { x, z } = seatOf(who) ?? FIRE;
    mesh.position.set(x - FIRE.x, this.ground(x - FIRE.x, z - FIRE.z) - 0.012, z - FIRE.z);
    return mesh;
  }

  /** What one bumps into. */
  solid = { circles: [{ ...FIRE, r: 0.5 }] };

  /** lit: does it burn? glows: is there still something of it left? who: all for whom there is a cushion. */
  look({ lit = false, glows = false, bare = false, hosts = true, who = [] }) {
    Object.assign(this, { lit, glows, hosts: lit && hosts });
    this.logs.visible = !bare;
    for (const mesh of this.cushions.values()) mesh.visible = false;
    for (const one of who) if (seatOf(one)) this.cushion(one).visible = true;
  }
  move(t, dt, wind) {
    const want = this.lit ? 1 : 0;
    this.power += Math.max(-dt * 0.5, Math.min(dt * 0.35, want - this.power));
    const { power } = this;
    const on = power > 0.02;
    this.embers.visible = this.glows || on;
    if (this.embers.visible) this.embers.scale.setScalar(0.92 + 0.08 * Math.sin(t * 1.7));
    this.fume.group.visible = on;
    if (on) this.fume.move(t, wind * 1.6, 0.75, power);
    for (const { mesh, n } of this.flames) {
      mesh.visible = on;
      if (!on) continue;
      const lick = 0.5 + 0.27 * Math.sin(t * (7.1 + n * 1.3) + n * 2) + 0.23 * Math.sin(t * (11.7 - n) + n);
      mesh.scale.set(power * (0.86 + 0.16 * lick), power * (0.66 + 0.62 * lick), power * (0.86 + 0.16 * lick));
      mesh.rotation.set(0.1 * Math.sin(t * 5.3 + n), n + t * 0.4, -0.05 * wind + 0.13 * Math.sin(t * 6.1 + n * 1.7));
    }
    for (const { mesh, phase } of this.sparks) {
      const k = (t * 0.42 + phase) % 1;
      mesh.visible = on && k > 0.05;
      mesh.position.set(
        0.14 * Math.sin(phase * 40 + k * 6) + k * 0.25 * wind,
        0.35 + k * 1.5,
        0.14 * Math.cos(phase * 31 + k * 5),
      );
      mesh.scale.setScalar(Math.max(0.01, power * (1 - k)));
    }
    // One of the six lamps belongs to the fire as long as nobody else needs it.
    const lamp = world.uLamps.value[2];
    if (lamp.x === FIRE.x && lamp.z === FIRE.z)
      lamp.w =
        0.4 + power * (5.4 + 0.22 * Math.sin(t * 9.3) + 0.16 * Math.sin(t * 14.9)) + (this.glows && !on ? 0.9 : 0);
  }
  /** Is there light here? */
  get bright() {
    return this.lit || this.glows || this.power > 0.02;
  }
}

/** A long stick with dough at its end, for the right hand. reach: how far down the hand is, in units of the drawing. */
export function skewer(reach) {
  const kit = new Kit();
  const [from, to] = [-reach * 0.8, -reach - 232];
  kit.add(limb([0, from, 6], [0, to, 6], 3.2, 2.2, 7), WOOD);
  for (let n = 0; n < 4; n += 1)
    kit.add(ball(11 - n, 8.5, 11 - n, 10), n % 2 ? CRUST : DOUGH, { p: [n % 2 ? 1.5 : -1.5, to + 10 + n * 12, 6] });
  return kit;
}
