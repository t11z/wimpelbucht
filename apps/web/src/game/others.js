/*
 * The others of the household. Every page says a few times a second where its own player is, and draws everybody else a
 * moment late, so that they go smoothly from one place to the next. What they do with their hands is played here again
 * as soon as it begins there.
 */
import * as THREE from 'three';
import { Actor, clamp, ROLL, towards, wrap } from '../actors.js';
import { Avatar } from '../avatar.js';
import { H } from '../house/shape.js';
import { Boat } from '../voyage/boat.js';
import { SITES } from '../voyage/chart.js';
import { dressed } from '../voyage/choices.js';
import { pennantOf } from '../voyage/emblems.js';
import { MOORING } from '../voyage/harbour.js';
import { recipeOf, voiceOf } from './about.js';
import { canMade } from './can.js';
import { Flurry } from './flurry.js';
import { held, holdAt, WAYS } from './held.js';
import { Jobs } from './jobs.js';
import { ME, store } from './store.js';
import { nameOf } from './words.js';

/** At the most so often one says where one is, and so late the others are drawn. Milliseconds. */
const [EVERY, LATE] = [160, 260];
/** Whoever is further away than this from where they were has not walked there. Metres. */
const LEAP = 12;
/** So far away one still sees somebody, and a boat. */
const [SEEN, SAILS] = [90, 190];
/** So near one reads a name, and for so many seconds. */
const [NAMED, READS] = [13, 4.5];
/** Closer than this somebody stands inside somebody else, and so far apart they are after a step. Metres. */
const [INSIDE, APART] = [0.5, 0.85];
/** Whoever is waved at waves back, but not for ever. Seconds. */
const [WAVES, AGAIN] = [1.7, 5];
/**
 * Where the boats of the others lie while they are ashore: next to each other behind the cutter, and beside the own one
 * at a quay. Seen from the own berth: so far across, and so far along.
 */
const BESIDE = {
  bay: [
    [-8.3, 0],
    [-11, 0.3],
    [-13.7, -0.2],
  ],
  norway: [
    [-2.9, 0.2],
    [-5.7, -0.15],
    [-8.5, 0.1],
  ],
};
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const round = (v, by = 100) => Math.round(v * by) / by;
/** What they do makes no noise here. */
const SILENT = new Proxy({}, { get: () => () => {} });

class Friend {
  /** Where they have been lately: { at, where, x, y, z, face, pace, does }, the oldest first. */
  track = [];
  avatar = null;
  actor = null;
  /** Which clothes and which boat are drawn, as text. */
  worn = '';
  built = '';
  dressing = Promise.resolve();
  boat = null;
  /** What is in the hand: which of the goods, its model, and how much of it is there. */
  good = null;
  model = null;
  there = 0;
  /** For how many seconds one has been near them. */
  met = 0;
  /** What they were doing in the last picture, and how fast they were. */
  did = null;
  speed = 0;
  water = 0;

  constructor(others, id) {
    Object.assign(this, { others, id, game: others.game });
    this.hold = new THREE.Group();
    this.hold.rotation.order = 'YXZ';
    this.hold.visible = false;
    this.game.scene.add(this.hold);
    this.name = document.createElement('div');
    this.name.className = 'friend';
    others.names.append(this.name);
  }
  get player() {
    return store.world.players[this.id];
  }

  /* ---------------------------------------------------------------- what one hears of them */

  /** They are here for the first time, or have changed clothes. */
  look(about) {
    if (!about) return;
    this.about = about;
    this.name.textContent = about.name;
    const text = JSON.stringify([about.look, about.voice]);
    if (text === this.worn) return;
    this.worn = text;
    const recipe = recipeOf(about);
    this.dressing = this.dressing.then(async () => {
      const avatar = this.avatar ?? new Avatar();
      await avatar.set(dressed(recipe));
      if (this.avatar) return;
      const { game, id } = this;
      const friend = this;
      avatar.root.visible = false;
      game.scene.add(avatar.root);
      const actor = new Actor(avatar);
      Object.assign(this, { avatar, actor });
      const place = {
        at: actor.at,
        terrain: { floorAt: () => actor.at.y },
        stop() {},
        aside() {},
        from() {},
        turnTo: null,
      };
      this.jobs = new Jobs(game, { walk: place, flurry: this.others.flurry, actor, noise: SILENT });
      game.talk.people.set(id, {
        get name() {
          return nameOf(id);
        },
        get voice() {
          return voiceOf(friend.about);
        },
        actor,
        head: () => ({ x: actor.at.x, y: actor.at.y + avatar.height, z: actor.at.z }),
      });
    });
  }
  /** Where they are now, or null for whoever has gone. */
  hear(here) {
    if (!here) {
      this.track = [];
      return;
    }
    const now = performance.now();
    const last = this.track.at(-1);
    if (last && (last.where !== here.where || Math.hypot(here.x - last.x, here.z - last.z) > LEAP)) this.track = [];
    // Nobody says anything as long as they stand still. So they have set out only now.
    else if (last && now - last.at > EVERY * 2) this.track.push({ ...last, at: now - EVERY });
    this.track.push({ ...here, at: last ? Math.max(now, last.at + EVERY / 2) : now });
    if (this.track.length > 60) this.track.shift();
  }

  /** Where they were at that moment, and how fast they went. */
  spot(now) {
    const { track } = this;
    while (track.length > 1 && track[1].at <= now) track.shift();
    const [a, b] = track;
    if (!a) return null;
    if (!b || now <= a.at) return { ...a, speed: 0 };
    const k = clamp((now - a.at) / (b.at - a.at), 0, 1);
    const mix = (n) => a[n] + (b[n] - a[n]) * k;
    return {
      ...a,
      x: mix('x'),
      y: mix('y'),
      z: mix('z'),
      face: a.face + wrap(b.face - a.face) * k,
      speed: (Math.hypot(b.x - a.x, b.z - a.z) / (b.at - a.at)) * 1000,
      does: b.does ?? a.does,
    };
  }

  /* ---------------------------------------------------------------- every picture */

  move(t, dt, now) {
    const { others, actor, game } = this;
    const spot = this.spot(now);
    this.sail(t, dt, spot);
    if (!actor) return;
    const seen = Boolean(spot) && spot.does !== 'sleep' && others.sees(spot);
    actor.figure.root.visible = seen;
    if (!seen) {
      this.gone();
      return;
    }
    const { you } = game.actors;
    const { does = null, speed } = spot;
    if (spot.where === 'sea' || does === 'moor') {
      const { x, y, z } = this.boat ? this.boat.seat(0) : spot;
      actor.place(x, y, z, spot.face);
    } else actor.place(spot.x, spot.y ?? 0, spot.z, spot.face);
    actor.seat += ((does === 'sit' ? 1 : 0) - actor.seat) * Math.min(1, dt * 9);
    if (actor.seat < 0.01) actor.seat = 0;
    actor.lie += ((does === 'lie' ? 1 : 0) - actor.lie) * Math.min(1, dt * 9);
    if (actor.lie < 0.01) actor.lie = 0;
    actor.leap = does === 'leap' ? 1 : 0;
    // Whoever has not touched the page for a while nods off where they stand.
    const nods = this.player && !this.player.present;
    actor.doze += ((nods ? 1 : 0) - actor.doze) * Math.min(1, dt * 3);
    if (does !== this.did) this.begins(does);
    Object.assign(this, { did: does, speed });
    this.jobs.move(dt);
    this.grasp(dt, does);
    const near = Math.hypot(actor.at.x - you.at.x, actor.at.z - you.at.z);
    actor.update(dt, {
      speed: spot.where === 'sea' ? 0 : speed,
      look: near < 5 && !nods ? { x: you.at.x, y: you.at.y + you.figure.height * 0.8, z: you.at.z } : null,
      wind: game.wind,
    });
    if (does === 'door') others.usher(actor.at);
    this.call(near, dt);
  }
  /** Something new begins. */
  begins(does) {
    const { actor, others } = this;
    if (does === 'wave') {
      actor.wave(WAVES);
      actor.feel('happy', WAVES);
      others.answer(this);
    } else if (does === 'roll') actor.roll();
    else if (does === 'hop') actor.hop(2);
    if (!Jobs.knows(does)) return;
    const { x, y, z } = actor.at;
    const [s, c] = [Math.sin(actor.turn), Math.cos(actor.turn)];
    const front = (far, side = 0, high = 0) => ({ x: x + s * far + c * side, y: y + high, z: z + c * far - s * side });
    this.jobs.begin(does, {
      at: front(0.8),
      chips: front(0.55, 0, 0.8),
      spots: () => Array.from({ length: 5 }, () => front(0.9 + Math.random() * 1.6, (Math.random() - 0.5) * 2.2, 0.05)),
      tone: does === 'sow' ? ['#E0B978', '#B88D4E'] : undefined,
    });
  }
  /** What they hold in the hand, and the can while they water. */
  grasp(dt, does) {
    const { actor } = this;
    this.water = does === 'water' ? 1.2 : Math.max(0, this.water - dt);
    const good = this.water ? 'can' : (this.player?.hand ?? null);
    const free = !this.jobs.on && !actor.lie && !actor.leap && !['roll', 'sleep', 'moor', 'door'].includes(does);
    const stays = good === this.good && free && Boolean(good);
    this.there = clamp(this.there + dt * (stays ? 6 : -8), 0, 1);
    if (good !== this.good && !this.there) {
      this.good = good;
      this.hold.clear();
      this.model = good === 'can' ? { group: canMade(), how: 'can', deep: 0.2, high: 0.3 } : good ? held(good) : null;
      if (this.model) this.hold.add(this.model.group);
    }
    const { model, there } = this;
    this.hold.visible = there > 0 && Boolean(model);
    const arms =
      model && there > 0.3
        ? model.how === 'can'
          ? [null, { x: this.did === 'water' ? -1.02 : -0.1, z: 0.5 }]
          : WAYS[model.how]
        : null;
    if (arms || this.holds) actor.arms = arms ?? [null, null];
    this.holds = Boolean(arms);
    if (!this.hold.visible) return;
    this.hold.position.copy(model.how === 'can' ? actor.palm() : holdAt(actor, model));
    this.hold.rotation.set(
      (model.how === 'can' && this.did === 'water' ? 0.7 : 0) + 0.06 * actor.stride * Math.sin(actor.phase),
      actor.turn + actor.twist,
      0,
    );
    this.hold.scale.setScalar(Math.max(0.01, back(there)));
  }
  /** Their name stands above them for a moment when one meets them, or while one points at them. */
  call(near, dt) {
    const { actor, game, others } = this;
    const { chapter } = game;
    const meant = others.meant === this.id;
    this.met = near < NAMED ? this.met + dt : near > NAMED + 3 ? 0 : this.met;
    const free = Boolean(chapter.walk) && !['talk', 'night', 'play'].includes(chapter.busy);
    const show = free && (meant || (this.met > 0 && this.met < READS));
    const p = show
      ? game.eye.project({ x: actor.at.x, y: actor.at.y + actor.figure.height + 0.24, z: actor.at.z })
      : null;
    const on = Boolean(p) && !p.behind && p.x > 0 && p.x < p.w && p.y > 30 && p.y < p.h;
    this.name.classList.toggle('is-on', on);
    if (on) this.name.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
  }
  /** Not to be seen any more. */
  gone() {
    this.hold.visible = false;
    this.there = 0;
    this.met = 0;
    this.did = null;
    this.jobs?.clear();
    this.name.classList.remove('is-on');
  }

  /* ---------------------------------------------------------------- their boat */

  /** At sea they stand in it. While they are ashore it waits beside the own one. */
  sail(t, dt, spot) {
    const { game, others, player, about } = this;
    if (!player || !about) {
      if (this.boat) this.boat.group.visible = false;
      return;
    }
    const sails = spot?.where === 'sea';
    const place = sails ? { ...others.near(spot), turn: spot.face } : player.voyage ? null : others.berth(this);
    const { at } = game.eye.now;
    const there = place && Math.hypot(place.x - at.x, place.z - at.z) < SAILS;
    if (this.boat) this.boat.group.visible = Boolean(there);
    if (!there) return;
    this.boat ??= new Boat();
    const text = JSON.stringify([about.boat, about.flag]);
    if (text !== this.built) {
      this.built = text;
      this.boat.set({ ...about.boat });
      this.boat.hoist(pennantOf(about.flag));
      game.scene.add(this.boat.group);
    }
    this.boat.group.visible = true;
    this.boat.group.position.set(place.x, 0, place.z);
    this.boat.group.rotation.y = place.turn;
    this.boat.move(t, dt, {
      speed: sails ? Math.max(0.6, spot.pace) : 0.6,
      wind: game.wind,
      sails: !sails || spot.pace > 0.4,
    });
    this.boat.group.updateMatrixWorld(true);
  }

  /** They have moved away. */
  leave() {
    this.gone();
    this.hold.removeFromParent();
    this.name.remove();
    this.avatar?.root.removeFromParent();
    this.boat?.group.removeFromParent();
    this.game.talk.people.delete(this.id);
  }
}

export class Others {
  /** Everybody else by their ids. */
  all = new Map();
  /** Whom one points at. */
  meant = null;
  /** What was said last of oneself, and when. */
  #told = { at: 0, last: null };
  #waved = -99;
  /** For how many seconds one has been standing about. */
  #idle = 0;

  constructor(game, { link, chapters }) {
    Object.assign(this, { game, link, chapters });
    this.flurry = new Flurry(game.scene);
    this.names = document.createElement('div');
    this.names.className = 'friends';
    this.names.setAttribute('aria-hidden', 'true');
    document.getElementById('bubbles').before(this.names);
    link.on(({ what, who }) => {
      if (what === 'whole') this.#told.last = null;
      if (what === 'whole' || what === 'deed') this.look();
      else if (what === 'member') this.meets(who);
    });
    this.look();
  }

  /** Looks who there is, or what has become of one of them. */
  look(only = null) {
    const { members } = this.link;
    const { players } = store.world;
    for (const [id, friend] of this.all)
      if (!players[id]) {
        friend.leave();
        this.all.delete(id);
      }
    for (const id of Object.keys(players)) {
      if (id === ME || (only && id !== only)) continue;
      const known = this.all.get(id);
      const friend = known ?? new Friend(this, id);
      this.all.set(id, friend);
      const { about = null, here = null } = members[id] ?? {};
      friend.look(about);
      if (here !== friend.here || !known) {
        friend.here = here;
        friend.hear(here);
      }
    }
  }

  /** One of them has moved, come, gone or changed clothes. */
  meets(who) {
    const about = this.all.get(who)?.about;
    const where = this.all.get(who)?.here?.where;
    this.look(who);
    const friend = this.all.get(who);
    if (friend && (friend.about !== about || friend.here?.where !== where)) this.chapters.bay.isle.meet();
  }

  /* ---------------------------------------------------------------- where everybody is */

  /** Who of them is on this island right now, for the maps. */
  *ashore(island) {
    for (const { id, here, player } of this.all.values())
      if (here && here.where !== 'sea' && here.does !== 'sleep' && player?.at === island)
        yield { who: id, x: here.x, z: here.z, plays: true };
  }

  /** The house one is in, as the pages name it to each other, or null outside. */
  get within() {
    const { house } = this.game.chapter ?? {};
    return this.game.within && house ? `home:${house.who ?? ME}` : null;
  }
  /** Could one see somebody there? */
  sees({ where, x, y, z }) {
    if (where.startsWith('home:')) {
      if (where !== this.within) return false;
      const { home, level } = this.game.chapter.house;
      return (y - home.at.y) / H < level + 0.6;
    }
    const { at } = this.game.eye.now;
    const p = this.near({ x, z });
    return Math.hypot(p.x - at.x, p.z - at.z) < (where === 'sea' ? SAILS : SEEN);
  }
  /** Out at sea everything is also on the other side of the chart. */
  near(p) {
    const { chapter, eye } = this.game;
    return chapter === this.chapters.sail ? chapter.chart.near(p, eye.now.at) : p;
  }
  /** Where the boat of somebody lies who is ashore. */
  berth(friend) {
    const { at } = friend.player;
    const own = at === 'bay' ? MOORING : SITES[at]?.berth;
    if (!own) return null;
    const { players } = store.world;
    const n = Object.keys(players)
      .filter((id) => id !== ME && players[id].at === at && !players[id].voyage)
      .sort((a, b) => players[a].lot - players[b].lot)
      .indexOf(friend.id);
    const [across, along] = BESIDE[at]?.[n] ?? [0, 0];
    const [s, c] = [Math.sin(own.turn), Math.cos(own.turn)];
    return { ...this.near({ x: own.x + s * along + c * across, z: own.z + c * along - s * across }), turn: own.turn };
  }
  /** Doors open for them as well. */
  usher(at) {
    const { isle, house } = this.game.chapter;
    const homes = house ? [house.home] : isle ? isle.houses : [];
    for (const home of homes) {
      const way = home.ways.find((one) => Math.hypot(one.at.x - at.x, one.at.z - at.z) < 2.6);
      if (way) home.usher(way.key, at);
    }
  }

  /** Where one is oneself, for the pages of the others. */
  get mine() {
    const { game, chapters } = this;
    const { chapter } = game;
    const { you } = game.actors;
    const { last } = this.#told;
    if (chapter === chapters.sail) {
      const { at, heading, speed } = chapter.helm;
      return { where: 'sea', x: at.x, y: 0, z: at.z, face: heading, pace: speed };
    }
    const { walk, house, isle, jobs, can, busy } = chapter;
    // Whoever builds, sews or looks after the boat stands where they stood.
    if (!walk) return last && { ...last, pace: 0, does: chapter === chapters.boat ? 'moor' : undefined };
    const through = Boolean(walk.passage) && !walk.passage.crossed;
    const home = house ? `home:${house.who ?? ME}` : last?.where.startsWith('home:') ? last.where : null;
    const out = (house?.isle ?? isle).id;
    const does =
      busy === 'night'
        ? 'sleep'
        : walk.passage
          ? 'door'
          : walk.chair && !walk.chair.up
            ? walk.chair.seat.lie
              ? 'lie'
              : 'sit'
            : jobs?.job && jobs.job.s !== null
              ? jobs.job.way
              : can?.pour
                ? 'water'
                : you.waveFrom >= 0
                  ? 'wave'
                  : you.leap
                    ? 'leap'
                    : you.t - you.rollFrom < ROLL
                      ? 'roll'
                      : undefined;
    return {
      where: Boolean(house) === through ? out : (home ?? out),
      x: you.at.x,
      y: you.at.y,
      z: you.at.z,
      face: wrap(you.turn),
      pace: walk.speed,
      does,
    };
  }
  /** Says where one is, if that is news. */
  tell() {
    const now = performance.now();
    const { at, last } = this.#told;
    if (now - at < EVERY || !store.link || this.link.line.state !== 'open') return;
    const { mine } = this;
    if (!mine) return;
    const here = {
      ...mine,
      x: round(mine.x),
      y: round(mine.y),
      z: round(mine.z),
      face: round(mine.face, 1000),
      pace: round(mine.pace, 10),
    };
    const same =
      last &&
      here.where === last.where &&
      here.does === last.does &&
      Math.hypot(here.x - last.x, here.y - last.y, here.z - last.z) < 0.02 &&
      Math.abs(wrap(here.face - last.face)) < 0.04 &&
      here.pace > 0.1 === last.pace > 0.1;
    if (same) return;
    this.#told = { at: now, last: here };
    this.link.here(here);
  }

  /* ---------------------------------------------------------------- what one can do with them */

  /** Everybody one could wave at. */
  *things() {
    for (const { id, actor, did } of this.all.values()) {
      if (!actor?.figure.root.visible || did === 'moor') continue;
      const { x, z } = actor.at;
      yield {
        id: `friend ${id}`,
        x,
        z,
        r: 3,
        stop: 2.3,
        // Whatever there is to do at the place where they stand goes first.
        lead: -2,
        idle: true,
        body: { x, z, r: 0.55, tall: actor.figure.height + 0.1 },
        offer: () => ({ buttons: [{ act: `wave:${id}`, label: `${nameOf(id)} winken`, icon: 'talk', main: true }] }),
      };
    }
  }
  wave(id) {
    const { you } = this.game.actors;
    const { actor } = this.all.get(id) ?? {};
    const { walk } = this.game.chapter;
    if (actor && walk) walk.turnTo = towards(you.at, actor.at);
    this.#wave();
  }
  #wave() {
    const { you } = this.game.actors;
    this.#waved = this.game.clock;
    you.wave(WAVES);
    you.feel('happy', WAVES + 0.4);
    this.game.noise.hail();
  }
  /** Somebody has waved. Whoever is not busy waves back. */
  answer({ actor }) {
    const { game } = this;
    const { you } = game.actors;
    const { chapter, clock } = game;
    const near = Math.hypot(actor.at.x - you.at.x, actor.at.z - you.at.z) < 9;
    if (!near || !chapter.walk || chapter.busy || chapter.jobs?.on || clock - this.#waved < AGAIN) return;
    if (chapter.walk.speed < 0.4 && !chapter.walk.chair) chapter.walk.turnTo = towards(you.at, actor.at);
    this.#wave();
  }

  /** Nobody stays standing inside somebody else, as after the same door: whoever has nothing to do takes a step aside. */
  #room(dt) {
    const { chapter, keys } = this.game;
    const { walk, busy, jobs } = chapter;
    const idle =
      walk && !busy && !walk.away && !walk.chair && !walk.goal && !jobs?.on && !keys.size && walk.speed < 0.1;
    this.#idle = idle ? this.#idle + dt : Math.min(0, this.#idle);
    if (this.#idle < 0.4) return;
    const { at, terrain } = walk;
    for (const { id, actor, speed } of this.all.values()) {
      if (!actor?.figure.root.visible || speed > 0.3 || Math.abs(actor.at.y - at.y) > 0.6) continue;
      const far = Math.hypot(at.x - actor.at.x, at.z - actor.at.z);
      if (far > INSIDE) continue;
      const away = far > 0.05 ? towards(actor.at, at) : ME < id ? 0 : Math.PI;
      const spot = [0, 0.9, -0.9, 1.8, -1.8]
        .map((off) => ({
          x: actor.at.x + Math.sin(away + off) * APART,
          z: actor.at.z + Math.cos(away + off) * APART,
        }))
        .find(({ x, z }) => terrain.free(x, z));
      if (spot) walk.to(spot.x, spot.z, 0.08);
      this.#idle = -1.5;
      return;
    }
  }

  move(t, dt) {
    const now = performance.now() - LATE;
    const { id = '' } = this.game.chapter.aimed ?? {};
    this.meant = id.startsWith('friend ') ? id.slice(7) : null;
    for (const friend of this.all.values()) friend.move(t, dt, now);
    this.flurry.move(dt, this.game.wind);
    this.#room(dt);
    this.tell();
  }
}
