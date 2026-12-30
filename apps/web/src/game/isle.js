/*
 * What the rules know about an island, put into the picture: what can be gathered, what stands on
 * the plots, the houses with those who live in them, and the own house.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { smoke } from '../bay.js';
import { unpack } from '../house/share.js';
import { Kit, VEIL } from '../kit.js';
import { lean } from '../land.js';
import { outdoors } from '../packs/draw.js';
import { Dwelling } from './dwelling.js';
import { sourceOf } from './goods.js';
import { lotOf } from './mine.js';
import { withShelf } from './presents.js';
import { TONES } from './sites.js';
import { content, ME, store } from './store.js';
import { Terrain } from './terrain.js';
import { BED, bed, fed, pegs, plants, wetRow, workshop } from './works.js';
import { Yard } from './yard.js';

const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
/** What a law puts there twice stands beside itself: so far away, and so large. Metres. */
const TWIN = { far: 0.62, size: 0.84, turn: 0.7 };
/** Everything of the scene may stand in front of the child, so all of it can turn to glass. */
const mesh = (kit, material = VEIL) => kit.mesh([0, 0, 0], material);

/** The pennant of somebody who has not chosen one yet. */
const PLAIN = ['#F2F0F7', '#CFCBE0', 0.3];

/** The same shape for all spots that look alike. part: what is picked, or what stays behind. */
const shapes = new Map();
function shapeOf(id, look, part = 'make') {
  const key = `${id} ${look} ${part}`;
  if (!shapes.has(key)) {
    const kit = new Kit();
    sourceOf(id)[part](kit, look);
    shapes.set(key, kit.geometry());
  }
  return shapes.get(key);
}

/** The wet rows of all fields have the same five shapes. */
const rows = new Map();
const soaked = (row) => rows.get(row) ?? rows.set(row, wetRow(new Kit(), row).geometry()).get(row);

/** The rows that have been reaped are gone, and the others do not move for it. */
function thin({ green }, reaped = []) {
  const all = green?.children.slice(0, BED.rows) ?? [];
  for (const [row, one] of all.entries()) one.visible = !reaped.includes(row);
}

export class Isle {
  spots = [];
  plots = [];
  homes = new Map();
  /** The houses of the others in the household, by who lives in them. */
  friends = new Map();
  smokes = new Map();

  constructor(game, { site, terrain, parent }) {
    Object.assign(this, { game, site, terrain, id: site.id, about: content.islands[site.id] });
    /** Whatever stays out in the open, for body(). */
    this.open = { material: outdoors(this.about.climate).plain, climate: this.about.climate };
    this.root = new THREE.Group();
    parent.add(this.root);
    for (const { id, spots } of this.about.sources) for (let n = 0; n < spots; n += 1) this.sprout(id, n);
    this.plots = this.lots().map((lot, n) => ({ lot, n, sign: null, group: null, home: null, grow: 1 }));
    for (const [who, lot] of Object.entries(site.homes ?? {}))
      this.homes.set(
        who,
        this.house(lot, site.flags?.[who] ?? TONES[who]).show(withShelf(unpack(this.livesIn(who).house)), {
          still: true,
        }),
      );
    if (site.home) this.home = this.house(site.home).show(store.me.house, { still: true });
    // Where the ground has been measured, something can be put up.
    if (this.about.map && site.yard)
      this.yard = new Yard(game, { id: site.id, height: site.height, terrain, parent: this.root, at: site.yard });
    this.refresh(true);
  }
  get state() {
    return store.world.islands[this.id];
  }

  /* ---------------------------------------------------------------- what can be gathered */

  /** One thing to pick up. What grows has a place of its own, what the sea brings has none. */
  sprout(id, n) {
    const { looks, reach, sways, stay } = sourceOf(id);
    const put = (part) => {
      const one = new THREE.Mesh(shapeOf(id, n % looks, part), stay ? this.open.material : VEIL);
      one.castShadow = true;
      one.receiveShadow = true;
      this.root.add(one);
      return one;
    };
    // The bush stays where it is, only what hangs on it is picked.
    const bush = stay ? put('stay') : null;
    const s = { source: id, n, spot: n, reach, sways, one: put('make'), bush, twin: null, gone: 1, rest: 0 };
    if (this.about.laws.some(({ doubles }) => doubles === id)) {
      s.twin = s.one.clone();
      s.twin.scale.setScalar(TWIN.size);
      s.twin.rotation.y = TWIN.turn;
      s.one.add(s.twin);
    }
    const place = this.site.spots[id]?.[n];
    this.spots.push(
      place ? this.lay(s, { ...place, turn: ((n * 2.4) % 6.28) + 0.4 }) : Object.assign(s, { sea: true }),
    );
  }
  lay(s, { x, z, turn }) {
    Object.assign(s, { x, z });
    for (const one of [s.one, s.bush]) {
      if (!one) continue;
      one.position.set(x, Math.max(this.site.height(x, z), -0.5) - 0.02, z);
      // What grows stands upright, what the sea has left lies on the slope.
      if (s.sways || s.bush) one.rotation.y = turn;
      else lean(one, this.site.height, { x, z, turn });
    }
    s.twin?.position.set(TWIN.far, 0, 0);
    return s;
  }
  /** What lies there today. For more hands there is more of it: the sea brings more, and the bushes bear more. */
  scatter(still) {
    const { season } = rules.skyOver(content, store.world, this.id);
    const hands = rules.handsOf(store.world, store.by);
    const { doubles } = rules.lawAt(content, store.world, this.id) ?? {};
    for (const source of this.about.sources) {
      const { id, spots } = source;
      if (!this.site.spots[id])
        for (let n = this.spots.filter((s) => s.source === id).length; n < spots * hands; n += 1) this.sprout(id, n);
      const open = rules.inSeason(source.seasons, season);
      for (const s of this.spots) {
        if (s.source !== id) continue;
        if (s.twin) s.twin.visible = doubles === id;
        const all = s.sea
          ? [s.n].filter((n) => n < spots * hands)
          : Array.from({ length: hands }, (_, more) => s.n + more * spots);
        const spot = all.find((n) => rules.isThere(content, store.world, this.id, source, n));
        const there = spot !== undefined;
        s.open = open;
        if (there) s.spot = spot;
        if (there && s.sea) this.wash(s, source);
        if (s.there === there) continue;
        s.there = there;
        if (still) s.gone = there ? 0 : 1;
      }
    }
  }
  /** Puts a thing where the sea has left it. Nothing lies on a way, in a fire or under a bench. */
  wash(s, source) {
    const { terrain, site } = this;
    this.bare ??= new Terrain({ height: site.height, inside: terrain.inside });
    for (const name of ['bay', 'stones', 'garden', 'yard'])
      if (terrain.parts.has(name)) this.bare.put(name, terrain.parts.get(name));
    const last = this.state.picked[source.id]?.[s.spot];
    const free = (x, z) =>
      rules.groundAt(this.about.map, Math.floor(x), Math.floor(z)) !== 'way' &&
      this.bare.free(x, z, 0.5) &&
      !site.keep.some((p) => Math.hypot(p.x - x, p.z - z) < p.r);
    const { looks } = sourceOf(source.id);
    const at = site.wash(store.world.seed, source, s.spot, last === undefined ? 0 : last + source.every, free);
    s.one.geometry = shapeOf(source.id, Math.floor(at.look * looks));
    this.lay(s, at);
  }
  lots() {
    return this.site.plots;
  }
  house(lot, tone = null) {
    return new Dwelling({ lot, height: this.site.height, parent: this.root, tone });
  }

  /** Looks at the world again. Whatever has changed grows into the picture. */
  refresh(still = false) {
    const built = this.plots.map((plot) => this.draw(plot, still)).some(Boolean);
    let moved = this.home ? this.befriend(still) : false;
    if (this.home && this.home.text !== store.me.house) {
      this.home.show(store.me.house, { still });
      moved = true;
    }
    if (built || moved || still) this.settle();
    this.yard?.refresh(still);
    this.scatter(still);
    this.greet();
    return this;
  }
  /** The others live on the lots beside the own one. True if a house there has come, changed or gone. */
  befriend(still) {
    const { players } = store.world;
    let moved = false;
    for (const [who, home] of this.friends)
      if (!players[who]) {
        home.remove();
        this.friends.delete(who);
        moved = true;
      }
    for (const [who, player] of Object.entries(players)) {
      if (who === ME) continue;
      const known = this.friends.get(who);
      const home = known ?? this.house(lotOf(player), PLAIN);
      if (!known) this.friends.set(who, home);
      const { a, b } = store.link?.members[who]?.about?.flag ?? {};
      if (a && home.colours !== a + b) {
        home.colours = a + b;
        home.dye([a, b, 0.3]);
      }
      if (home.text === player.house) continue;
      home.show(player.house, { still: still || !known });
      moved = true;
    }
    return moved;
  }
  /** One of the household has come or gone, or has another pennant. */
  meet() {
    if (this.home) this.befriend(true);
    this.greet();
  }
  /** What somebody is like at home here, also if they have not come home yet. */
  livesIn(who) {
    const later = content.moved[who];
    return later?.island === this.id ? later : content.homes[who];
  }
  /** Who is in, and who is out. */
  greet() {
    for (const [who, home] of this.doors) {
      const where = who ? rules.whereabouts(content, store.world, who) : null;
      home.home = where?.place === 'inside' && where.island === this.id;
      home.awake = home.home && !where.asleep;
    }
    for (const [who, home] of this.friends) {
      const { asleep } = store.world.players[who] ?? {};
      home.home = asleep || store.link?.members[who]?.here?.where === `home:${who}`;
      home.awake = home.home && !asleep;
    }
  }
  /** All houses besides the own one: who lives in them, and the house. Nobody has moved into some yet. */
  get doors() {
    return [...this.homes].concat(this.plots.flatMap(({ home }) => (home ? [[home.who, home]] : [])));
  }
  /** The house of a resident, of a player, or without a name the own one. */
  homeOf(who) {
    return who ? (this.friends.get(who) ?? this.doors.find(([one]) => one === who)?.[1] ?? null) : this.home;
  }
  /** All houses there are, whoever lives in them. */
  get houses() {
    return [...this.doors.map(([, home]) => home), ...this.friends.values(), ...(this.home ? [this.home] : [])];
  }

  /** One plot. True if something else stands there now. */
  draw(plot, still) {
    const state = this.state.plots[plot.n];
    const use = state?.use ?? null;
    // An earned plot is not there before somebody has earned it.
    const sign =
      state === undefined
        ? 'none'
        : JSON.stringify(
            use &&
              (use.kind === 'field'
                ? [use.kind, use.crop, use.grown, use.fed]
                : use.kind === 'workshop'
                  ? [use.kind, use.craft]
                  : [use.kind, use.house, use.who]),
          );
    // Water does not make another field of it: it spreads in one row after the other.
    plot.wet = use?.kind === 'field' ? use.wet : [];
    if (still || use?.kind !== 'field')
      plot.damp = Array.from({ length: BED.rows }, (_, row) => (plot.wet.includes(row) ? 1 : 0));
    thin(plot, use?.reaped);
    if (sign === plot.sign) return false;
    const other =
      plot.sign === null || plot.kind !== (use?.kind ?? null) || (use?.kind === 'workshop' && plot.craft !== use.craft);
    plot.sign = sign;
    if (use?.kind === 'home') {
      plot.group?.removeFromParent();
      plot.group = null;
      plot.home ??= this.house(plot.lot, TONES.gigi);
      if (use.who) plot.home.dye(TONES[use.who]);
      plot.home.who = use.who;
      plot.home.show(use.who ? withShelf(unpack(use.house)) : use.house, { still });
      Object.assign(plot, { kind: 'home', craft: null });
      return true;
    }
    plot.home?.remove();
    plot.group?.removeFromParent();
    plot.group?.traverse((o) => o.geometry?.dispose());
    Object.assign(plot, {
      home: null,
      group: null,
      kind: use?.kind ?? null,
      craft: use?.craft ?? null,
      soaked: [],
      shop: null,
      green: null,
    });
    if (sign === 'none') return other;
    const { x, z, turn = 0 } = plot.lot;
    const group = new THREE.Group();
    group.position.set(x, this.site.height(x, z), z);
    group.rotation.y = turn;
    if (!use) group.add(mesh(pegs(new Kit(), Math.min(4.6, plot.lot.r - 1.2)), this.open.material));
    else if (use.kind === 'workshop') {
      plot.shop = workshop(use.craft, this.open);
      group.add(plot.shop.group);
    } else {
      group.add(mesh(bed(new Kit())));
      if (use.crop) {
        const grown = Math.min(1, use.grown / content.crops[use.crop].days);
        const green = new THREE.Group();
        // Once it is ripe the rows go one after the other, so each of them is a thing of its own.
        const rows = grown < 1 ? [null] : Array.from({ length: BED.rows }, (_, row) => row);
        for (const row of rows) green.add(mesh(plants(new Kit(), use.crop, grown, row)));
        if (use.fed) green.add(mesh(fed(new Kit())));
        group.add(green);
        plot.green = green;
        thin(plot, use?.reaped);
      }
    }
    this.root.add(group);
    plot.group = group;
    plot.grow = still ? 1 : 0;
    plot.whole = other;
    return other;
  }

  /** The water runs from the middle of a row to both of its ends. The next morning it is gone. */
  seep(plot, dt) {
    if (plot.kind !== 'field' || !plot.group) return;
    plot.damp.forEach((was, row) => {
      const want = plot.wet.includes(row);
      const now = want ? Math.min(1, was + dt * 2.2) : 0;
      plot.damp[row] = now;
      if (!now && !plot.soaked[row]) return;
      const one = (plot.soaked[row] ??= new THREE.Mesh(soaked(row), VEIL));
      if (!one.parent) {
        one.receiveShadow = true;
        plot.group.add(one);
      }
      one.visible = now > 0;
      one.scale.x = Math.max(0.05, 1 - (1 - now) ** 2);
    });
  }

  /** Tells the ground what one bumps into now. */
  settle() {
    const boxes = [];
    const circles = [];
    const take = (solid) => {
      boxes.push(...solid.boxes);
      circles.push(...solid.circles);
    };
    for (const home of [...this.homes.values(), ...this.friends.values()]) take(home.solid);
    if (this.home) take(this.home.solid);
    for (const { home, shop, lot } of this.plots) {
      if (home) take(home.solid);
      if (shop) take(shop.solidAt({ ...lot, y: this.site.height(lot.x, lot.z) }));
    }
    this.terrain.put('isle', { boxes, circles });
  }

  /** What lies within reach of somebody at this place. */
  near(x, z) {
    return this.spots.filter((s) => s.there && s.rest <= 0 && Math.hypot(s.x - x, s.z - z) < s.reach);
  }
  /** The plot somebody stands on or in front of. */
  plotAt(x, z) {
    let best = null;
    for (const plot of this.plots) {
      if (plot.sign === 'none') continue;
      const far = Math.max(Math.abs(x - plot.lot.x), Math.abs(z - plot.lot.z));
      const reach = plot.kind === 'field' ? BED.wide / 2 + 1.1 : plot.kind === 'workshop' ? 3.5 : 5.2;
      if (far < reach && (!best || far < best.far)) best = { plot, far };
    }
    return best?.plot ?? null;
  }

  /** at: where one is looking, for all that need not be drawn far away. */
  move(t, dt, at, eye, wind) {
    this.yard?.move(t, dt, at, eye, wind);
    for (const s of this.spots) {
      const want = s.there ? 0 : 1;
      s.rest = Math.max(0, s.rest - dt);
      if (s.gone !== want) s.gone = want > s.gone ? Math.min(1, s.gone + dt * 5) : Math.max(0, s.gone - dt * 1.6);
      const near = Math.hypot(at.x - s.x, at.z - s.z) < 90;
      s.one.visible = s.gone < 1 && near;
      if (s.bush) {
        s.bush.visible = s.open && near;
        s.bush.rotation.z = Math.sin(t * 1.7 + s.x) * 0.03 * (0.5 + wind);
      }
      if (!s.one.visible) continue;
      s.one.scale.setScalar(Math.max(0.001, want ? 1 - s.gone : back(1 - s.gone)));
      if (s.sways) s.one.rotation.z = Math.sin(t * 1.7 + s.x) * 0.045 * (0.5 + wind);
    }
    for (const plot of this.plots) {
      if (plot.grow < 1 && plot.group) {
        plot.grow = Math.min(1, plot.grow + dt * 2.4);
        const tall = Math.max(0.02, back(plot.grow));
        if (plot.whole) plot.group.scale.set(0.9 + 0.1 * tall, tall, 0.9 + 0.1 * tall);
        else plot.green?.scale.set(1, tall, 1);
      }
      this.seep(plot, dt);
      if (plot.green && plot.group) plot.green.rotation.z = Math.sin(t * 1.4 + plot.n) * 0.012 * (0.5 + wind);
    }
    for (const home of [...this.doors.map(([, one]) => one), ...this.friends.values()]) {
      home.live(t, dt, at, eye, wind);
      this.puff(home, t, wind, eye);
    }
    this.home?.live(t, dt, at, eye, wind);
    if (this.home) this.puff(this.home, t, wind, eye, true);
  }
  /** Smoke rises from the chimney of whoever is in, but not into the face of whoever looks. */
  puff(home, t, wind, eye, always = false) {
    let one = this.smokes.get(home);
    const from = home.near?.smokes?.[0];
    const on = Boolean(from) && home.near.group.visible && !home.open && (always || home.home);
    if (!on) {
      if (one) one.group.visible = false;
      return;
    }
    if (one?.text !== home.text) {
      one?.group.removeFromParent();
      one = { ...smoke(home.group.localToWorld(new THREE.Vector3(...from))), text: home.text };
      this.root.add(one.group);
      this.smokes.set(home, one);
    }
    one.group.visible = eye.distanceToSquared(one.group.position) > 60;
    if (one.group.visible) one.move(t, wind);
  }
}
