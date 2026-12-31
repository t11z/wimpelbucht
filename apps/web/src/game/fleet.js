/*
 * The boats of the household. While their owners are ashore they lie next to each other, at sea they go where the page of
 * whoever steers says they are, and those of guests are towed behind. Only the own one is moved by somebody else: by the
 * harbour and by the crossing. As soon as it hangs on a rope it belongs in here as well.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { Boat, gearOf } from '../voyage/boat.js';
import { SITES } from '../voyage/chart.js';
import { pennantOf } from '../voyage/emblems.js';
import { MOORING } from '../voyage/harbour.js';
import { Keel, pulled, Rope } from '../voyage/tow.js';
import { rowOf, waits } from './party.js';
import { content, ME, store } from './store.js';

/** So far away one still sees a boat. */
const SAILS = 190;
/**
 * Where the boats of the others lie while they are ashore: next to each other behind the cutter, and beside the own one
 * at a quay. Seen from the own berth: so far across, and so far along.
 */
const BESIDE = {
  home: [
    [-8.3, 0],
    [-11, 0.3],
    [-13.7, -0.2],
  ],
  abroad: [
    [-2.9, 0.2],
    [-5.7, -0.15],
    [-8.5, 0.1],
  ],
};

/** So long it takes until whoever casts off is out of the way of the others. Seconds. */
const CLEAR = 9;
const isHome = (at) => at === content.start.home;

/** The boat of one player, as it is drawn here. */
class Hull {
  boat = null;
  keel = new Keel();
  /** Where it hangs on its rope. */
  hang = null;
  rope = null;
  /** What it looks like, as text. */
  built = '';

  constructor(game, id) {
    Object.assign(this, { game, id });
    if (id === ME) this.boat = game.boat;
  }
  /** Paints it as its owner says. The own one is painted in the harbour. */
  dress(about) {
    if (this.id === ME || !about) return;
    const gear = gearOf(store.world.players[this.id]?.owned ?? []);
    const text = JSON.stringify([about.boat, about.flag, gear]);
    if (text === this.built) return;
    this.built = text;
    if (!this.boat) {
      this.boat = new Boat();
      this.boat.group.visible = false;
      this.game.scene.add(this.boat.group);
    }
    this.boat.set({ ...about.boat }, gear);
    this.boat.hoist(pennantOf(about.flag));
  }
  put({ x, z, turn }) {
    this.boat.group.position.set(x, 0, z);
    this.boat.group.rotation.y = turn;
  }
  /** The own one waits where the harbour has put it. */
  stays() {
    const { position, rotation } = this.boat.group;
    this.keel.lie({ x: position.x, z: position.z, turn: rotation.y }, 99);
  }
  hide() {
    this.keel.lose();
    this.hang = null;
    this.loose();
    if (this.id !== ME && this.boat) this.boat.group.visible = false;
  }
  loose() {
    if (this.rope) this.rope.mesh.visible = false;
  }
  tie(before) {
    if (!this.rope) {
      this.rope = new Rope();
      this.game.scene.add(this.rope.mesh);
    }
    this.rope.tie(before.end(-1), this.end(1));
  }
  /** Where a rope is made fast: 1 at the bow, -1 at the stern. */
  end(side) {
    const { hull, plan } = this.boat;
    return hull.localToWorld(new THREE.Vector3(0, plan.deck + 0.16, side * (plan.length / 2 - 0.18)));
  }
  leave() {
    this.hide();
    this.rope?.mesh.removeFromParent();
    if (this.id !== ME) this.boat?.group.removeFromParent();
  }
}

export class Fleet {
  #hulls = new Map();
  /** Who lies at which berth, by island: { row, gap }. Whoever has left leaves a gap in the row, and it closes after so many seconds. */
  #quays = {};

  /** others: who knows where everybody is, and what their boats look like. */
  constructor(others) {
    Object.assign(this, { others, game: others.game });
  }
  #hull(id) {
    if (!this.#hulls.has(id)) this.#hulls.set(id, new Hull(this.game, id));
    const hull = this.#hulls.get(id);
    hull.dress(this.others.all.get(id)?.about);
    return hull;
  }
  /** The boat of somebody, or null as long as nobody knows what it looks like. */
  boatOf(id) {
    return this.#hull(id).boat;
  }
  /** Where somebody stands in it. */
  place({ boat, place }) {
    return this.boatOf(boat)?.seat(place) ?? null;
  }
  /** Which way whoever stands in it looks. */
  turnOf(id) {
    return this.boatOf(id)?.group.rotation.y ?? 0;
  }
  /** Where the boat of somebody is drawn right now, as { x, z, turn }, or null if it is nowhere near. */
  where(id) {
    return this.#hulls.get(id)?.keel.at ?? null;
  }

  /** Whoever comes in takes the first berth that is free, and keeps it. */
  #moored(at) {
    this.#quays[at] ??= { row: [], gap: 0 };
    const quay = this.#quays[at];
    const { row } = quay;
    const { players } = store.world;
    const here = (id) => players[id]?.at === at && !players[id].voyage;
    for (const [n, id] of row.entries())
      if (id && !here(id)) {
        row[n] = null;
        quay.gap = CLEAR;
      }
    const come = Object.keys(players).filter((id) => id !== ME && here(id) && !row.includes(id));
    for (const id of come.sort((a, b) => players[a].lot - players[b].lot)) {
      const free = row.indexOf(null);
      row[free < 0 ? row.length : free] = id;
    }
    return row;
  }
  /** Whose boats lie at an island besides the own one, the nearest to it first. */
  lying(at) {
    return this.#moored(at).filter(Boolean);
  }
  /** Where the boat of somebody lies who is ashore. */
  berth(id) {
    const { at } = store.world.players[id];
    const own = isHome(at) ? MOORING : SITES[at]?.berth;
    if (!own) return null;
    const [across, along] = BESIDE[isHome(at) ? 'home' : 'abroad'][this.#moored(at).indexOf(id)] ?? [0, 0];
    const [s, c] = [Math.sin(own.turn), Math.cos(own.turn)];
    const { x, z } = this.others.near({ x: own.x + s * along + c * across, z: own.z + c * along - s * across });
    return { x, z, turn: own.turn, lane: this.#lane(at) };
  }
  /** The cutter lies between the jetty and the boats of the others, so there is only one way out. */
  #lane(at) {
    return isHome(at) ? MOORING.turn : undefined;
  }

  /** Everything goes on on the other side of the chart. */
  shift(dx, dz) {
    for (const [id, { boat, keel, hang, rope }] of this.#hulls) {
      keel.shift(dx, dz);
      for (const p of [hang, rope?.mesh.position, id === ME ? null : boat?.group.position])
        if (p) {
          p.x += dx;
          p.z += dz;
        }
    }
  }

  /**
   * Moves all of them. The crossing asks for that itself, because it needs to know where the boat is that one sits in.
   * own: where the own boat is, if one steers it oneself.
   */
  move(t, dt, own = null) {
    const { world } = store;
    const { players } = world;
    for (const quay of Object.values(this.#quays)) {
      quay.gap -= dt;
      if (quay.gap <= 0 && quay.row.includes(null)) quay.row = quay.row.filter(Boolean);
    }
    for (const [id, hull] of this.#hulls)
      if (!players[id]) {
        hull.leave();
        this.#hulls.delete(id);
      }
    for (const id of Object.keys(players)) {
      const { voyage } = players[id];
      if (!voyage) {
        const hull = this.#hull(id);
        hull.hang = null;
        hull.loose();
        if (id === ME) hull.stays();
        else this.#lies(hull, t, dt);
      } else if (!rules.hostOf(world, id)) this.#sails(id, t, dt, own);
    }
  }
  #seen(p) {
    const { at } = this.game.eye.now;
    return Boolean(p) && Math.hypot(p.x - at.x, p.z - at.z) < SAILS;
  }
  #lies(hull, t, dt) {
    const berth = hull.boat && this.berth(hull.id);
    if (!this.#seen(berth)) {
      hull.hide();
      return;
    }
    hull.keel.lie(berth, dt);
    this.#draw(hull, t, dt, { speed: 0.6, sails: !waits() });
  }
  /** Whoever steers, and everybody they pull along. */
  #sails(id, t, dt, own) {
    const { at: from } = store.world.players[id];
    const lane = this.#lane(from);
    const row = rowOf(id).map((one) => this.#hull(one));
    const [first, ...behind] = row;
    const mine = row.some((hull) => hull.id === ME);
    let how = null;
    if (id === ME) {
      if (own) first.keel.at = { x: own.x, z: own.z, turn: own.heading };
      how = own && { speed: own.speed, sails: own.sails };
    } else {
      const spot = this.others.all.get(id)?.spot(performance.now() - this.others.late) ?? null;
      const at = spot?.where === 'sea' ? { ...this.others.near(spot), turn: spot.face } : null;
      if (at && (mine || this.#seen(at))) {
        first.keel.sail(at, 'lead', lane);
        how = { speed: spot.pace, sails: spot.pace > 0.4 };
      } else if (mine) {
        // Whoever steers is not there right now. The boat stays where it is, or waits outside the harbour.
        const { roads } = SITES[isHome(from) ? 'home' : from];
        first.keel.at ??= { ...this.others.near(roads), turn: MOORING.turn };
        how = { speed: 0, sails: false };
      } else if (spot && !at && this.#seen(first.keel.at)) {
        // One hears that they cast off a moment before one hears where they are. Until then they lie where they were.
        for (const hull of row) if (hull.boat && hull.keel.at) this.#draw(hull, t, dt, { speed: 0.6, sails: true });
        return;
      }
    }
    // One's own boat waits until one has got over there.
    if (id === ME && !own) return;
    if (!how || !first.boat) {
      for (const hull of row) hull.hide();
      return;
    }
    if (id !== ME) this.#draw(first, t, dt, { ...how, speed: Math.max(0.6, how.speed) });
    // Whoever steers is not tied to anybody any more.
    first.hang = null;
    first.loose();
    let before = first;
    for (const hull of behind) {
      if (!hull.boat) continue;
      const { length } = hull.boat.plan;
      // Where nothing is in the way it is simply pulled along from where it lies.
      if (lane === undefined) hull.hang ??= hull.keel.at && { ...hull.keel.at };
      hull.hang = pulled(hull.hang, { ...before.keel.at, length: before.boat.plan.length }, length, dt);
      hull.keel.sail(hull.hang, 'hang', lane);
      this.#draw(hull, t, dt, { speed: Math.max(0.6, how.speed * 0.8), sails: false });
      hull.tie(before);
      before = hull;
    }
  }
  #draw(hull, t, dt, { speed, sails }) {
    const { boat, keel } = hull;
    boat.group.visible = true;
    hull.put(keel.at);
    boat.move(t, dt, { speed, wind: this.game.wind, sails });
    boat.group.updateMatrixWorld(true);
  }
}
