/*
 * The others of the household. Every page says a few times a second where its own player is, and draws everybody else a
 * moment late, so that they go smoothly from one place to the next. What they do with their hands is played here again
 * as soon as it begins there.
 */
import { liftAt } from '@wimpelbucht/packs/leap';
import { bellsOn, nearOn, nextTo, restOn } from '@wimpelbucht/packs/ride';
import * as THREE from 'three';
import { Actor, clamp, ROLL, towards, wrap } from '../actors.js';
import { Avatar } from '../avatar.js';
import { H } from '../house/shape.js';
import { seated as rides } from '../packs/slide.js';
import { HOLDS } from '../packs/swing.js';
import { dressed } from '../voyage/choices.js';
import { pennantOf } from '../voyage/emblems.js';
import { recipeOf, voiceOf } from './about.js';
import { Wicker } from './basket.js';
import { canMade } from './can.js';
import { UP } from './crowned.js';
import { handsOn } from './dawning.js';
import { Fleet } from './fleet.js';
import { Flurry } from './flurry.js';
import { Jobs } from './jobs.js';
import { seated, seatOf } from './party.js';
import { lookOf, pieces, wareOf } from './reaping.js';
import { KINDS } from './slide.js';
import { ME, store } from './store.js';
import { SILENT, TheirHand } from './theirs.js';
import { isLight } from './uses.js';
import { SITS } from './walk.js';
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
/** So far away one still reads a word that somebody says. */
const HEARD = 14;
/** Whoever is waved at waves back, but not for ever. Seconds. */
const [WAVES, AGAIN] = [1.7, 5];
/** One hop from a jetty into a boat: how long and how high. Seconds, metres. */
const [HOPS, HIGH] = [0.72, 1.15];
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const round = (v, by = 100) => Math.round(v * by) / by;
/** What they do makes no noise here. */

class Friend {
  /** Where they have been lately: { at, where, x, y, z, face, pace, does }, the oldest first. */
  track = [];
  avatar = null;
  actor = null;
  /** Which clothes are drawn, as text. */
  worn = '';
  dressing = Promise.resolve();
  /** The place in a boat where they are, and the hop that gets them there: { from, since }. */
  aboard = null;
  hop = null;
  /** What they hold, and how much of the watering can is there instead of it, and of the basket. */
  hand = null;
  there = 0;
  basket = 0;
  /** For how many seconds one has been near them. */
  met = 0;
  /** At a feast: where they are in the picture one sees here, and how much of the way there they have come. */
  led = { place: null, k: 0 };
  /** What they were doing in the last picture, and how fast they were. */
  did = null;
  speed = 0;
  water = 0;
  gathers = 0;
  /** Near enough to hear a word they say. */
  close = false;
  /** On which slide they ride: { track, seat, worn, far }. */
  ride = null;
  /** How far up they keep a sun, and where: { where, k }. And whether they are pulling at its rope. */
  lifts = null;
  hauls = false;
  swing = null;

  constructor(others, id) {
    Object.assign(this, { others, id, game: others.game });
    this.can = new THREE.Group();
    this.can.rotation.order = 'YXZ';
    this.can.visible = false;
    this.game.scene.add(this.can);
    this.wicker = new Wicker(this.game.scene);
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
      const walk = {
        at: actor.at,
        terrain: { floorAt: () => actor.at.y },
        steps: 0,
        turnTo: null,
        stop() {},
        aside() {},
        from() {},
        sit() {},
        get speed() {
          return friend.speed;
        },
        get heading() {
          return actor.turn;
        },
        get away() {
          return friend.did === 'door';
        },
        get chair() {
          return friend.did === 'sit' ? { seat: { key: 'theirs' } } : null;
        },
      };
      this.jobs = new Jobs(game, { walk, flurry: this.others.flurry, actor, noise: SILENT });
      this.walk = walk;
      this.hand = new TheirHand(this, walk);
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
      sees: a.sees && b.sees ? { ...a.sees, x: a.sees.x + (b.sees.x - a.sees.x) * k } : a.sees,
    };
  }

  /* ---------------------------------------------------------------- every picture */

  /** Whoever dances does so in the ring one sees here, wherever theirs is right now. */
  dance(spot, dt) {
    const { led, game, id } = this;
    const place = spot.does === 'feast' ? game.feast?.led(id) : null;
    if (place) led.place = place;
    led.k = clamp(led.k + (place ? dt : -dt) * 1.8, 0, 1);
    if (!led.k) return;
    const k = led.k * led.k * (3 - 2 * led.k);
    const { x, z, face, speed } = led.place;
    spot.x += (x - spot.x) * k;
    spot.z += (z - spot.z) * k;
    spot.face += wrap(face - spot.face) * k;
    spot.speed += (speed - spot.speed) * k;
  }

  move(t, dt, now) {
    const { others, actor, game } = this;
    const spot = this.spot(now);
    this.lifts = spot?.sees?.what === 'sun' ? { where: spot.where, k: spot.sees.x } : null;
    if (!actor) return;
    const place = this.sits(spot, t);
    const seen = Boolean(place) || (Boolean(spot) && spot.does !== 'sleep' && others.sees(spot));
    actor.figure.root.visible = seen;
    if (!seen) {
      this.gone();
      return;
    }
    this.dance(spot, dt);
    const { you } = game.actors;
    const { does = null, speed } = spot;
    if (does === 'slide' && this.slides(t, dt, spot)) return;
    this.stops();
    if (does === 'swing' && this.swings(dt, spot)) return;
    this.lets();
    const lift = does === 'leap' && !place ? this.lift(spot) : null;
    if (place) actor.place(place.x, place.y, place.z, place.turn);
    else actor.place(spot.x, lift === null ? (spot.y ?? 0) : lift.y, spot.z, spot.face);
    actor.seat += ((does === 'sit' ? 1 : 0) - actor.seat) * Math.min(1, dt * 9);
    if (actor.seat < 0.01) actor.seat = 0;
    actor.lie += ((does === 'lie' ? 1 : 0) - actor.lie) * Math.min(1, dt * 9);
    if (actor.lie < 0.01) actor.lie = 0;
    actor.leap = lift ? Math.min(1, lift.up * 3) : does === 'leap' || place?.leaps ? 1 : 0;
    actor.lean = does === 'peep' ? 1 : does === 'crouch' ? 0.55 : 0;
    actor.crouch = does === 'crouch' ? 1 : 0;
    actor.free = spot.where === 'sea';
    // Whoever has not touched the page for a while nods off where they stand.
    const nods = this.player && !this.player.present;
    actor.doze += ((nods ? 1 : 0) - actor.doze) * Math.min(1, dt * 3);
    if (does !== this.did) this.begins(does);
    const near = Math.hypot(actor.at.x - you.at.x, actor.at.z - you.at.z);
    Object.assign(this, { did: does, speed, where: spot.where, close: near < HEARD });
    if (!place) this.walk.steps += speed * dt;
    this.jobs.move(dt);
    this.pours(dt, does);
    this.picks(dt, does);
    this.pulls(does);
    actor.update(dt, {
      speed: place ? 0 : speed,
      look:
        this.hand.look ??
        (near < 5 && !nods ? { x: you.at.x, y: you.at.y + you.figure.height * 0.8, z: you.at.z } : null),
      wind: game.wind,
    });
    this.hand.follow(dt, spot.used);
    if (does === 'door') others.usher(actor.at);
    this.call(near, dt);
  }
  /**
   * They ride down a slide, on something of their own that has their pennant on it. They only say where they are. How one
   * sits there, and which bell rings, is found out here. False if there is no slide.
   */
  slides(t, dt, spot) {
    const { actor, game, others } = this;
    const land = others.chapters[spot.where]?.land;
    const at = land?.own(spot);
    if (!this.ride) {
      const off = ({ one, course }) => {
        const p = nextTo(one, course, nearOn(one, course, at).far);
        return Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z);
      };
      const [track] = [...(land?.slides.values() ?? [])].sort((a, b) => off(a) - off(b));
      if (!track) return false;
      this.ride = { track, seat: track.another(), worn: null, far: 0 };
      this.jobs.clear();
      const { hands } = KINDS[track.one.kind];
      actor.arms = [hands, hands];
    }
    const { ride, about } = this;
    const { track, seat } = ride;
    const { far, right } = nearOn(track.one, track.course, at);
    const { you } = game.actors;
    const near = Math.hypot(spot.x - you.at.x, spot.z - you.at.z);
    for (const n of bellsOn(track.one, ride.far, far, right)) {
      track.ring(n);
      game.noise.slideBell(track.one.bells[n].tone, 0.4 * Math.max(0, 1 - near / SEEN));
    }
    ride.far = far;
    const flag = JSON.stringify(about.flag);
    if (flag !== ride.worn) {
      ride.worn = flag;
      seat.wear(pennantOf(about.flag));
    }
    const lies = restOn(track.one, track.course, { far, right, speed: spot.speed, aside: 0, nod: 0 });
    const rest = { ...lies, turn: spot.face };
    seat.put(rest);
    seat.move(t, 0.5 + spot.speed * 0.35);
    Object.assign(actor, { seat: 1, lie: 0, leap: 0 });
    const ahead = nextTo(track.one, track.course, far + 7, 0, 1);
    rides(actor, track.one, rest, { ...land.spot([rest.x, rest.z]), y: rest.y }, () =>
      actor.update(dt, { look: { ...land.spot([ahead.x, ahead.z]), y: ahead.y }, wind: game.wind }),
    );
    Object.assign(this, { did: 'slide', speed: spot.speed, where: spot.where, close: near < HEARD });
    this.call(near, dt);
    return true;
  }
  /** They have got up from it. */
  /** On a swing, which then moves as they say. True as long as there is one where they are. */
  swings(dt, spot) {
    const { actor, game, others } = this;
    if (this.swing?.gone) this.lets();
    if (!this.swing) {
      const { land, isle } = others.chapters[spot.where] ?? {};
      const far = ({ rest }) => Math.hypot(rest.x - spot.x, rest.z - spot.z);
      const hanging = [...(land?.seats ?? []), ...(isle?.yard?.seats ?? [])].filter(({ swing }) => swing);
      const [seat = null] = hanging.sort((a, b) => far(a) - far(b));
      if (!seat) return false;
      this.swing = seat;
      this.jobs.clear();
      actor.arms = [HOLDS, HOLDS];
    }
    const { swing, rest, face } = this.swing;
    const { you } = game.actors;
    const near = Math.hypot(rest.x - you.at.x, rest.z - you.at.z);
    const along = (spot.x - rest.x) * Math.sin(face) + (spot.z - rest.z) * Math.cos(face);
    if (swing.follow(along, dt)) {
      swing.actor.chime();
      game.noise.slideBell(86, Math.max(0, 1 - near / SEEN));
      if (near < HEARD * 2) actor.feel('happy', 2.6);
    }
    const { x, y, z } = swing.place();
    Object.assign(actor, { seat: 1, lie: 0, leap: 0 });
    actor.place(x, y - SITS, z, face);
    actor.update(dt, { wind: game.wind });
    swing.carry(actor);
    Object.assign(this, { did: 'swing', speed: 0, where: spot.where, close: near < HEARD });
    this.call(near, dt);
    return true;
  }
  /** Off the swing again. It swings out by itself. */
  lets() {
    if (!this.swing) return;
    this.swing = null;
    this.actor.arms = [null, null];
  }
  stops() {
    if (!this.ride) return;
    this.ride.seat.leave();
    this.ride = null;
    this.actor.arms = [null, null];
    this.actor.figure.root.rotation.set(0, this.actor.turn, 0);
  }
  /**
   * How high they are in the middle of a leap over something low, as { y, up }: they do not say often enough where they are
   * for that. Null if there is nothing like that where they leap.
   */
  lift(spot) {
    const { terrain } = this.others.chapters[spot.where] ?? {};
    if (!terrain?.bars.length) return null;
    const up = liftAt(terrain.bars, spot, spot.face);
    return { y: terrain.floorAt(spot.x, spot.z) + up, up };
  }
  /** Something new begins. */
  begins(does) {
    const { actor, others } = this;
    if (this.did === 'cheer') actor.arms = [null, null];
    if (does === 'wave') {
      actor.wave(WAVES);
      actor.feel('happy', WAVES);
      others.answer(this);
    } else if (does === 'roll') actor.roll();
    else if (does === 'hop') actor.hop(2);
    else if (does === 'cheer') {
      actor.hop(2);
      actor.feel('happy', 2.6);
      actor.arms = [UP, UP];
    }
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
  /** The can, while they water. Everything else that they hold is in theirs.js. */
  pours(dt, does) {
    const { actor, can } = this;
    this.water = does === 'water' ? 1.2 : Math.max(0, this.water - dt);
    this.there = clamp(this.there + dt * (this.water && !this.jobs.on ? 6 : -8), 0, 1);
    can.visible = this.there > 0;
    if (!can.visible) {
      if (this.holds) actor.arms = [null, null];
      this.holds = false;
      return;
    }
    if (!can.children.length) can.add(canMade());
    this.holds = this.there > 0.3;
    if (this.holds) actor.arms = [null, { x: does === 'water' ? -1.02 : -0.1, z: 0.5 }];
    can.position.copy(actor.palm());
    can.rotation.set((does === 'water' ? 0.7 : 0) + 0.06 * actor.stride * Math.sin(actor.phase), actor.turn, 0);
    can.scale.setScalar(Math.max(0.01, back(this.there)));
  }
  /** At a rope with a sun on its other end. */
  pulls(does) {
    const on = does === 'haul' && Boolean(this.lifts);
    if (on) this.actor.arms = handsOn(this.lifts.k);
    else if (this.hauls) this.actor.arms = [null, null];
    this.hauls = on;
  }
  /** The basket, for as long as they go round with it. They keep it while they pick something by hand. */
  picks(dt, does) {
    const { actor, wicker } = this;
    const on = does === 'gather' || (does === 'pick' && this.gathers > 0);
    this.gathers = on ? 1.2 : Math.max(0, this.gathers - dt);
    if (!this.basket && this.gathers) wicker.clear();
    this.basket = clamp(this.basket + dt * (this.gathers ? 6 : -5), 0, 1);
    actor.carry = this.gathers ? 1 : 0;
    wicker.hang(actor, dt, this.basket, this.gathers > 0);
  }
  /** What they have got just now lies in it. */
  got(news) {
    if (!this.gathers) return;
    for (const { what, goods } of news)
      if (what === 'got')
        for (const [id] of pieces(goods, 5)) {
          this.wicker.fill(...lookOf(wareOf(id)));
          this.actor.caught = this.actor.t;
        }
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
    this.stops();
    this.lets();
    this.can.visible = false;
    this.wicker.clear();
    Object.assign(this, { there: 0, basket: 0, gathers: 0 });
    if (this.hand?.shown) this.hand.clear();
    this.met = 0;
    this.did = null;
    this.jobs?.clear();
    this.name.classList.remove('is-on');
  }

  /**
   * Where they stand in a boat, as { x, y, z, turn, leaps }, or null for whoever is ashore. The rules know who sits where,
   * and that a boat lies at another place on their own page does not matter here.
   */
  sits(spot, t) {
    const { others, player, actor } = this;
    // Whoever has just landed says so a moment later.
    const seat =
      seatOf(this.id) ??
      (spot?.does === 'moor'
        ? { boat: this.id, place: 0 }
        : spot?.where === 'sea' && !player?.voyage
          ? this.aboard
          : null);
    const p = seat && spot && others.reaches(seat.boat) ? others.fleet.place(seat) : null;
    const same = this.aboard?.boat === seat?.boat && this.aboard?.place === seat?.place;
    // From the quay into a boat, from one boat into the next, and back again.
    if (!same && spot) this.hop = actor.figure.root.visible ? { from: actor.at.clone(), since: t } : null;
    this.aboard = seat ?? null;
    const to = p ?? (this.hop && spot ? { x: spot.x, y: spot.y ?? 0, z: spot.z } : null);
    if (!to) return null;
    const turn = p ? others.fleet.turnOf(seat.boat) : spot.face;
    const k = this.hop ? (t - this.hop.since) / HOPS : 1;
    if (k >= 1) {
      this.hop = null;
      return p && { x: p.x, y: p.y, z: p.z, turn, leaps: false };
    }
    const { from } = this.hop;
    return {
      x: from.x + (to.x - from.x) * k,
      y: from.y + (to.y - from.y) * k + HIGH * Math.sin(k * Math.PI),
      z: from.z + (to.z - from.z) * k,
      turn,
      leaps: true,
    };
  }

  /** They have moved away. */
  leave() {
    this.gone();
    this.can.removeFromParent();
    this.hand?.root.removeFromParent();
    this.name.remove();
    this.avatar?.root.removeFromParent();
    this.game.talk.people.delete(this.id);
  }
}

export class Others {
  /** Everybody else by their ids. */
  all = new Map();
  /** Whom one points at. */
  meant = null;
  /** How late they are drawn, in milliseconds. */
  late = LATE;
  /** The residents who stand in the boats of others right now. */
  #crew = new Set();
  /** What was said last of oneself, and when. */
  #told = { at: 0, last: null };
  #waved = -99;
  #invited = { id: null, at: -99 };
  /** For how many seconds one has been standing about. */
  #idle = 0;

  constructor(game, { link, chapters }) {
    Object.assign(this, { game, link, chapters });
    this.flurry = new Flurry(game.scene);
    this.fleet = new Fleet(this);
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
    const { about, here } = this.all.get(who) ?? {};
    this.look(who);
    const friend = this.all.get(who);
    if (friend && (friend.about !== about || friend.here?.where !== here?.where)) this.chapters.bay.isle.meet();
    if (friend?.here?.does === 'moor' && here?.does !== 'moor') this.#invites(friend);
  }
  /** Somebody is about to cast off. Whoever is on the same island could come along. */
  #invites({ id, player }) {
    const { chapter, clock } = this.game;
    if (!chapter.walk || chapter.walk.ride || chapter.busy || player?.at !== store.me.at) return;
    if (clock - this.#invited.at < 90) return;
    this.#invited = { id, at: clock };
    this.game.hint(`${nameOf(id)} macht das Boot klar. Am Steg kannst du mitfahren.`, 7);
  }
  /** Somebody has cast off, so nobody can come along any more. */
  gone(id) {
    if (id === this.#invited.id && this.game.clock - this.#invited.at < 7) this.game.hint();
  }

  /* ---------------------------------------------------------------- where everybody is */

  /** Who of them takes part in the feast right now, and their figures. */
  feasting() {
    const who = new Map();
    for (const { id, actor, did } of this.all.values()) if (actor && did === 'feast') who.set(id, actor);
    return who;
  }
  actorOf(id) {
    return this.all.get(id)?.actor ?? null;
  }

  /** Who of them is on this island right now, for the maps. */
  *ashore(island) {
    for (const { id, here, player } of this.all.values()) {
      if (!here || here.where === 'sea' || here.does === 'sleep' || player?.at !== island) continue;
      // A room lies somewhere else. For the map whoever is in there stands at its door.
      const { x, z } = here.where.startsWith('room:') ? this.chapters[island].porch(here.where.slice(5)) : here;
      yield { who: id, x, z, plays: true };
    }
  }

  /** The house or the room one is in, as the pages name it to each other, or null outside. */
  get within() {
    const { house, room } = this.game.chapter ?? {};
    if (!this.game.within) return null;
    return room ? `room:${room.id}` : house ? `home:${house.who ?? ME}` : null;
  }
  /** Does somebody hold something that burns, so close to this place on the same island? One need not see them for that. */
  shines({ x, z }, far) {
    const now = performance.now() - LATE;
    return [...this.all.values()].some((friend) => {
      const spot = friend.spot(now);
      const { hand } = friend.player ?? {};
      if (!hand || !isLight(hand) || spot?.used !== 1 || spot.where !== store.me.at) return false;
      return Math.hypot(spot.x - x, spot.z - z) < far;
    });
  }
  /** Could one see somebody there? */
  sees({ where, x, y, z }) {
    if (where.startsWith('home:')) {
      if (where !== this.within) return false;
      const { home, level } = this.game.chapter.house;
      return (y - home.at.y) / H < level + 0.6;
    }
    if (where.startsWith('room:')) return where === this.within;
    const { at } = this.game.eye.now;
    const p = this.near({ x, z });
    return Math.hypot(p.x - at.x, p.z - at.z) < (where === 'sea' ? SAILS : SEEN);
  }
  /** Is the boat of somebody in sight? */
  reaches(id) {
    return Boolean(id === ME ? this.game.boat : this.fleet.where(id));
  }
  /** Out at sea everything is also on the other side of the chart. */
  near(p) {
    const { chapter, eye } = this.game;
    return chapter === this.chapters.sail ? chapter.chart.near(p, eye.now.at) : p;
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
      const { helm, sees, talks } = chapter;
      const { at, heading, speed } = helm;
      return {
        where: 'sea',
        x: at.x,
        y: 0,
        z: at.z,
        face: heading,
        pace: speed,
        does: talks ? 'talk' : undefined,
        sees,
      };
    }
    if (chapter.rides) return chapter.rides;
    const { walk, house, room, isle, jobs, round, busy } = chapter;
    // Whoever builds, sews or looks after the boat stands where they stood.
    if (!walk) return last && { ...last, pace: 0, does: chapter === chapters.boat ? 'moor' : undefined };
    const through = Boolean(walk.passage) && !walk.passage.crossed;
    const home = house ? `home:${house.who ?? ME}` : last?.where.startsWith('home:') && !room ? last.where : null;
    const out = room ? `room:${room.id}` : (house?.isle ?? isle).id;
    const does =
      busy === 'night'
        ? 'sleep'
        : game.feast?.takesPart
          ? 'feast'
          : walk.passage
            ? 'door'
            : walk.chair && !walk.chair.up && !walk.chair.seat.podium
              ? walk.chair.seat.lie
                ? 'lie'
                : walk.chair.seat.swing && walk.chair.k === 1
                  ? 'swing'
                  : 'sit'
              : jobs?.job && jobs.job.s !== null
                ? jobs.job.way
                : round?.tool
                  ? round.tool.shows
                  : game.peeps
                    ? 'peep'
                    : chapter.hauls
                      ? 'haul'
                      : you.crouch
                        ? 'crouch'
                        : walk.chair?.cheers
                          ? 'cheer'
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
      used: game.hand.used || undefined,
      sees: chapter.sees,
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
      sees: mine.sees && { what: mine.sees.what, x: round(mine.sees.x), z: round(mine.sees.z) },
    };
    const same =
      last &&
      here.where === last.where &&
      here.does === last.does &&
      here.used === last.used &&
      here.sees?.what === last.sees?.what &&
      here.sees?.x === last.sees?.x &&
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

  /** Residents who travel with somebody else stand in that boat. Whoever sits in one's own is moved by the crossing. */
  #travel(t, dt) {
    const { game, chapters } = this;
    const { chapter, actors, tub, wind } = game;
    const now = new Set();
    for (const [id, seat] of seated()) {
      const actor = id === 'you' ? null : actors[id];
      if (!actor || chapter === chapters.boat || (chapter === chapters.sail && chapter.carries(id))) continue;
      const p = this.reaches(seat.boat) ? this.fleet.place(seat) : null;
      if (!p) continue;
      now.add(id);
      const wet = id === 'fluffi';
      actor.figure.root.visible = true;
      actor.seat = 0;
      actor.at.set(p.x, p.y + (wet ? 0.05 : 0), p.z);
      if (wet) {
        tub.visible = true;
        tub.position.copy(p);
      }
      actor.update(dt, { face: this.fleet.turnOf(seat.boat), wind });
    }
    for (const id of this.#crew) {
      if (now.has(id) || chapter === chapters.boat || (chapter === chapters.sail && chapter.carries(id))) continue;
      if (!Object.keys(store.world.islands).some((isle) => chapters[isle]?.folk.here.has(id)))
        actors[id].figure.root.visible = false;
      if (id === 'fluffi') tub.visible = false;
    }
    this.#crew = now;
  }

  /** Nobody stays standing inside somebody else, as after the same door: whoever has nothing to do takes a step aside. */
  #room(dt) {
    const { chapter, keys } = this.game;
    const { walk, busy, jobs } = chapter;
    const idle =
      walk &&
      !busy &&
      !walk.away &&
      !walk.chair &&
      !walk.ride &&
      !walk.goal &&
      !jobs?.on &&
      !keys.size &&
      walk.speed < 0.1;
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
    // Out at sea the crossing has moved the boats already.
    if (this.game.chapter !== this.chapters.sail) this.fleet.move(t, dt);
    for (const friend of this.all.values()) friend.move(t, dt, now);
    this.#travel(t, dt);
    this.flurry.move(dt, this.game.wind);
    this.#room(dt);
    this.tell();
  }
}
