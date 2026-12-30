/*
 * The people one meets on an island: where they are and what they do, whom they look at, and what they have
 * to say. The rules know which of their habits it is; the site knows what it looks like (habits.js).
 * Whoever is in their house is not to be seen out here.
 */
import { leapFrom, liftAt } from '@wimpelbucht/packs/leap';
import * as rules from '@wimpelbucht/rules/play';
import { ease, towards, wrap } from '../actors.js';
import { wordStarts } from '../voice.js';
import { seatOf } from './party.js';
import { groundOf, Track } from './roads.js';
import { content, store } from './store.js';

const PACE = 1.35;
/** Whoever is called runs at least as fast as this and at most as fast as that. */
const HASTE = [3.4, 8];
/** Whoever is faster than this leaps over what is low, and everybody else goes around it. */
const LEAPS = 2.4;
/** Where somebody begins or ends to be seen: so many metres behind the own door. */
const BEHIND = 0.7;
/** Whoever is further away than this comes and goes without being seen. */
const SIGHT = 34;
/** So many metres somebody runs at most when they are called. */
const FETCH = 20;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** What somebody does while they stay at a place, every few seconds anew. */
const ACTS = {
  wave: [9, (a) => a.wave(1.9)],
  hop: [3.1, (a) => (a.hop(3), a.feel('happy', 2))],
  think: [7, (a) => a.feel('thinking', 4.5)],
  peer: [7, (a) => a.peer(4)],
  knead: [1.15, (a) => a.knock()],
  knock: [2.6, (a) => (a.knock(), a.feel('happy', 2))],
  count: [2.2, (a, n) => (n % 6 === 5 ? a.feel('amazed', 1.8) : a.knock())],
  listen: [8, (a, n) => a.feel(n % 2 ? 'amazed' : 'thinking', 4)],
  gaze: [6, (a) => a.feel('happy', 3)],
  /** Somebody has a good time, and somebody else is only amazed. */
  cheer: [2.6, (a, n) => (n % 4 === 3 ? a.wave(1.8) : a.hop(1 + (n % 2)), a.feel('happy', 2.4))],
  marvel: [5, (a, n) => a.feel(n % 2 ? 'happy' : 'amazed', 3)],
  cosy: [9, (a, n) => a.feel(['happy', 'neutral', 'caring', 'neutral', 'thinking'][n % 5], 5)],
};
/** What they call when somebody comes near. It is never to be read, only its melody is heard. */
const HAILS = {
  bolle: 'Hohoho! Hey, hey!',
  pixel: 'Bip-bip! Bip, hey!',
  flora: 'Huhu! Huhu, hey!',
  hugo: 'Hey! Hey hey! Hehe!',
  bodo: 'Hoho! Hey hey!',
  funki: 'Ro-ar! Hey hey!',
  gigi: 'Hey... huhu!',
  okto: 'Blubb blubb! Huhu!',
  mimi: 'Oh... hihi... hey.',
  theo: 'Ohoho... hey...',
  zipp: 'Hey hey hey! Hui!',
  suri: 'Aha! Hey! Hihi!',
};
/** How much room one leaves for whoever stands in the way. */
const ROOM = 0.85;
/** Whoever looks up looks there. */
const UP = { gaze: 5.2, listen: 0.6 };

export class Folk {
  here = new Map();
  /** Somebody who has just leapt ashore: { who, x, z }. */
  landed = null;

  constructor(game, isle) {
    Object.assign(this, { game, isle });
  }
  get known() {
    return Object.values(store.world.islands).flatMap(({ traces }) => traces);
  }

  /** What somebody does out here now, or null if they are not to be seen. */
  plan(who) {
    const { isle } = this;
    const where = rules.whereabouts(content, store.world, who);
    if (where?.island !== isle.id || !['outside', 'along'].includes(where.place)) return null;
    const along = where.place === 'along';
    // Whoever has come along looks around, unless somebody waits for them.
    const made = along
      ? (isle.site.awaits?.(who) ?? isle.site.visits?.(who, where.habit, isle))
      : isle.site.habits?.(who, where.habit, isle);
    const spots = made ? null : isle.site.outside[who];
    if (!made && !spots) return null;
    const places = made ? made.places : [spots[Math.floor(this.lot('spot', who) * spots.length)]];
    // Somebody may have put a bench just there.
    return {
      along,
      habit: where.habit,
      ...made,
      places: made?.swims ? places : places.map((place) => isle.yard?.aside(place) ?? place),
    };
  }
  lot(what, who) {
    const { seed, day } = store.world;
    return rules.chance(rules.seedOf(seed, what, who, day))();
  }

  /**
   * Looks up who is out now. Whoever begins something else sets out for it, as long as somebody is there to see it.
   * landed: { who, x, z } somebody who has just leapt ashore here.
   */
  refresh() {
    const { game, here, landed } = this;
    const { day } = store.world;
    this.landed = null;
    /** Has anybody looked at this day before? */
    const known = this.day === day;
    this.day = day;
    for (const who of Object.keys(game.actors)) {
      if (who === 'you') continue;
      const plan = this.plan(who);
      const off = landed?.who === who ? { seat: 0, ...landed } : null;
      const one = off ? null : here.get(who);
      const sign = plan ? `${day} ${plan.habit} ${plan.along}` : null;
      if (one?.called) continue;
      if (one && one.sign === sign && !one.leaves) continue;
      if (one?.leaves && !plan) continue;
      if (plan) {
        const next = this.someone(who, { sign, plan, day, along: plan.along });
        // Whoever has just come begins beside the boat. Nobody knows how long all others have been here.
        const begins = plan.late || (plan.from && (off || known));
        next.n = begins ? 0 : Math.floor(this.lot('from', who) * plan.places.length);
        this.begin(next, { last: off ?? (one?.day === day ? one : (known && plan.from) || null), known });
        here.set(who, next);
      } else if (off && this.home(who)) {
        // Whoever is back goes home from there.
        const next = this.someone(who, { day, plan: { places: [off] } });
        here.set(who, next);
        this.stand(next, off);
        this.sendHome(next);
      } else if (one && one.day === day && !one.along && this.home(who) && !seatOf(who)) this.sendHome(one);
      else this.drop(who);
    }
    this.solid();
  }
  /** Somebody out here, before they have done anything. */
  someone(who, more) {
    const still = { met: false, n: 0, turn: 0, speed: 0, rise: 0, seat: 0, acted: 0, waits: 0, aside: 0 };
    return { who, actor: this.game.actors[who], ...still, ...more };
  }
  /**
   * Somebody drops everything and comes running to a place, also out of their house. Nobody waits for that for long: they
   * begin where one does not see them yet. Resolves as soon as they are there.
   */
  async summon(who, place) {
    const last = this.here.get(who);
    const plan = { places: [place], habit: 'bell', along: false, pace: HASTE[0] };
    const one = Object.assign(last ?? this.someone(who, { day: store.world.day }), {
      plan,
      sign: 'bell',
      called: true,
      leaves: false,
      along: false,
      met: true,
      n: 0,
      waits: 0,
      aside: 0,
    });
    const from = last ?? this.home(who)?.door.at ?? place;
    one.track = this.track(from, place, plan);
    const { length } = one.track;
    let far = 0;
    while (far < Math.min(length, FETCH) && (far < 6 || this.sees(one.track.at(length - far)))) far += 1;
    one.s = Math.max(0, length - far);
    plan.pace = clamp(far / 2.2, ...HASTE);
    one.speed = plan.pace;
    this.here.set(who, one);
    this.stand(one, one.track.at(one.s));
    one.seat = 0;
    this.solid();
    for (let s = 0; one.track && s < 5; s += 0.1) await this.game.wait(0.1);
  }
  /** Whoever has come running goes on with what they have been doing, or back home. */
  dismiss(who) {
    const one = this.here.get(who);
    if (!one?.called) return;
    one.called = false;
    this.refresh();
  }
  drop(who) {
    this.here.delete(who);
    this.game.actors[who].figure.root.visible = false;
    this.game.actors[who].seat = 0;
    this.solid();
  }
  /** The house of somebody on this island. */
  home(who) {
    return this.isle.doors.find(([one]) => one === who)?.[1] ?? null;
  }
  /** Something new stands around. Whoever is in its way, or was on the way to where it is now, goes somewhere else. */
  makeRoom() {
    const { yard } = this.isle;
    if (!yard) return;
    for (const [who, one] of this.here) {
      if (one.leaves || one.along || one.plan.swims || one.plan.late) continue;
      const plan = this.plan(who);
      if (!plan) continue;
      const moved = plan.places.some(
        (p, n) => Math.hypot(p.x - (one.plan.places[n]?.x ?? 1e3), p.z - (one.plan.places[n]?.z ?? 1e3)) > 0.05,
      );
      if (!moved && yard.aside(one) === one) continue;
      one.plan = plan;
      one.n = Math.min(one.n, plan.places.length - 1);
      this.begin(one, { last: one, known: true });
    }
    this.solid();
  }
  solid() {
    this.isle.terrain.put('folk', {
      circles: [...this.here.values()]
        .filter(({ plan }) => !plan.swims)
        .map((one) => (one.circle = { x: one.x, z: one.z, r: 0.34 })),
    });
  }

  /** Can the child see this place? */
  sees({ x, z }) {
    const { you } = this.game.actors;
    const far = Math.hypot(x - you.at.x, z - you.at.z);
    return far < SIGHT && (far < 9 || this.game.eye.seen(x, z));
  }
  track(from, to, { swims = false, pace = PACE }) {
    if (swims) return new Track([from, to]);
    const [a, b] = [from, to].map(({ x, z }) => ({ x, z }));
    const road = this.isle.roads?.from(a, b);
    if (road) return road;
    // Where there are no paths one goes around whatever stands in between.
    const { terrain } = this.isle;
    const way = (leaps) => groundOf(terrain, { leaps }).way(a, b);
    const around = pace < LEAPS && terrain.bars.length ? way(false) : null;
    const { x, z } = around?.at(-1) ?? { x: 1e9, z: 1e9 };
    return new Track([a, ...((Math.hypot(x - b.x, z - b.z) < 0.1 ? around : way(true)) ?? [b])]);
  }

  /** Somebody begins something. last: what they did until now. known: whoever comes out now has been at home. */
  begin(one, { last, known }) {
    const { plan } = one;
    const goal = plan.places[one.n];
    if (plan.late) {
      const [from, to] = plan.places;
      one.track = this.track(from, to, plan);
      one.s = clamp(plan.late(store.clock), 0, 1) * one.track.length;
      if (last?.track && last.plan.late && this.sees(last)) one.s = Math.min(one.s, this.nearest(one.track, last));
      this.stand(one, one.track.at(one.s));
      return;
    }
    if (last && this.sees(last)) {
      one.track = this.track(last, goal, plan);
      one.s = 0;
      this.stand(one, one.track.at(0));
      one.seat = last.seat ?? 0;
      return;
    }
    const from = last ?? (known && !one.along ? this.home(one.who)?.door.at : null);
    if (from && this.sees(goal)) {
      one.track = this.track(from, goal, plan);
      if (!last) one.track = this.doorway(one.who, one.track, 'out');
      // They come into the picture from where nobody has looked.
      let s = 0;
      for (let m = 0; m < one.track.length; m += 1) if (!this.sees(one.track.at(m))) s = m;
      one.s = s;
      this.stand(one, one.track.at(s));
      return;
    }
    this.arrive(one, { still: true });
  }
  nearest(track, p) {
    let best = [1e9, 0];
    for (let s = 0; s <= track.length; s += 0.5) {
      const q = track.at(s);
      const far = Math.hypot(q.x - p.x, q.z - p.z);
      if (far < best[0]) best = [far, s];
    }
    return best[1];
  }
  stand(one, { x, z, turn = null }) {
    const { lift = 0, y = null } = one.plan.places[one.n];
    Object.assign(one, { x, z, y: y ?? this.isle.terrain.floorAt(x, z) + (one.track ? 0 : lift) });
    if (turn !== null) one.actor.turn = turn;
    one.face = one.actor.turn;
    one.actor.place(x, one.y, z, one.actor.turn);
  }
  /** Somebody has got to a place and stays for a while. */
  arrive(one, { still = false } = {}) {
    const place = one.plan.places[one.n];
    one.track = null;
    one.speed = 0;
    one.face = place.face ?? one.actor.turn;
    /** From where they stand to what they sit on. */
    one.behind = [Math.sin(one.face), Math.cos(one.face)].map((v) => -v * (place.back ?? 0));
    const [a, b] = place.stay ?? [1e9, 1e9];
    one.stays = a + Math.random() * (b - a);
    one.acted = still ? Math.random() * 5 : 0.8;
    one.times = 0;
    if (!still) return;
    one.stays *= Math.random();
    one.seat = place.seat ? 1 : 0;
    this.stand(one, { x: place.x, z: place.z, turn: one.face });
  }
  /** A way that begins or ends in front of the own door goes on into the house. leads: "in" or "out". */
  doorway(who, track, leads) {
    const home = this.home(who);
    const { mid, out } = home.door;
    const [x, z] = home.out(...mid.map((v, n) => v - out[n] * BEHIND));
    return Object.assign(new Track(leads === 'in' ? [...track.corners, { x, z }] : [{ x, z }, ...track.corners]), {
      home,
      leads,
    });
  }
  /** How far one still is from the threshold of the own door, negative behind it. Nothing for whoever is on another way. */
  toDoor({ track, s }) {
    if (!track?.leads) return null;
    return (track.leads === 'in' ? track.length - s : s) - BEHIND;
  }
  /** The door opens for whoever comes home or goes out. */
  usher(one, near) {
    const off = this.toDoor(one);
    if (off === null || off > (one.track.leads === 'in' ? 1.25 : 0.75)) return;
    const { home } = one.track;
    if (home.near?.group.visible && home.usher(home.door.key, one) && near) this.game.noise.door();
  }
  /** Somebody goes home and is gone once the door has closed behind them. */
  sendHome(one) {
    const { at } = this.home(one.who).door;
    if (!this.sees(one)) return this.drop(one.who);
    Object.assign(one, {
      leaves: true,
      sign: null,
      n: 0,
      plan: { places: [{ x: at.x, z: at.z }], pace: Math.max(PACE, one.plan.pace ?? 0) },
    });
    one.track = this.doorway(one.who, this.track(one, at, one.plan), 'in');
    one.s = 0;
    return one;
  }

  /** Has somebody still something to tell today? */
  fresh(who) {
    const talk = !store.me.greeted.includes(who) && rules.homeTalk(content, store.world, store.me, who);
    return talk ? { ...talk, isNew: !store.me.heard.includes(`${who}.${talk.id}`) } : null;
  }

  /**
   * Somebody minds who comes near: waves, turns around and looks. Returns them if one can talk to them.
   * speed, face: how they walk meanwhile. up: how far above the ground they look by themselves.
   */
  mind(one, dt, child, { busy = false, wind = this.game.wind, speed = 0, face: along = null, up = 0 } = {}) {
    const { actor, who } = one;
    const far = Math.hypot(one.x - child.at.x, one.z - child.at.z);
    if (one.asleep) {
      actor.feel('asleep', 1);
      actor.update(dt, { wind: 0.2 });
      return null;
    }
    if (far < 5.5 && !one.met && !busy) {
      one.met = true;
      actor.wave(1.8);
      actor.feel('happy', 2.4);
      this.hail(who);
    } else if (far > 14) one.met = false;
    const to = towards(actor.at, child.at);
    // Whoever sits only turns the head.
    const sits = actor.figure.sits || one.seat > 0.5;
    const back = Math.abs(wrap(one.face - actor.turn)) > 0.2 ? one.face : null;
    const face =
      along ??
      (sits ? one.face : busy || far < 3.4 ? (Math.abs(wrap(to - actor.turn)) > 0.4 || busy ? to : null) : back);
    const look =
      busy || far < (up ? 4 : 9)
        ? { x: child.at.x, y: child.at.y + child.figure.height * 0.72, z: child.at.z }
        : up
          ? { x: one.x + 9 * Math.sin(one.face), y: one.y + up * 2, z: one.z + 9 * Math.cos(one.face) }
          : null;
    actor.update(dt, { look, face, wind, speed });
    return far < 4 && !one.leaves ? { ...one, far } : null;
  }

  /** A greeting in the voice they talk with, but never two of them at once, and nobody cuts in on anybody with it. */
  hail(who) {
    const { sound, clock, talk } = this.game;
    const voice = content.cast[who]?.voice;
    if (!voice || talk.bubble || clock - (this.hailed ?? -9) < 4) return;
    this.hailed = clock;
    sound.speak(wordStarts(HAILS[who] ?? 'Ahoi!', 3), voice, 0.6);
  }

  /** Whoever is called waits a moment. */
  call(who) {
    const one = this.here.get(who);
    if (one) Object.assign(one, { waits: 6, stays: Math.max(6, one.stays ?? 0) });
  }

  /** One goes on with what one does. far: how far away the child is. reads: see move. */
  go(one, dt, child, far, busy, reads) {
    const { plan, actor } = one;
    const place = plan.places[one.n];
    if (plan.late && one.track) {
      const goal = clamp(plan.late(store.clock), 0, 1) * one.track.length;
      if (!this.sees(one)) one.s = Math.max(one.s, goal);
      const more = goal - one.s > 0.05 && !busy && far > 1.6;
      one.speed += ((more ? plan.pace : 0) - one.speed) * ease(4, dt);
      this.step(one, dt, goal);
      if (one.s >= one.track.length - 0.05) {
        one.n = 1;
        this.arrive(one);
      }
      return;
    }
    if (one.track) {
      // One stops for whoever comes along, but not for ever.
      // After a talk one gets a moment for a present.
      one.waits = busy ? 4 : Math.max(0, one.waits - dt);
      const blocked = this.swerve(one, dt, child);
      if (far > 5) one.greeted = false;
      if (reads && !busy) one.waits = 0;
      else if (far < 2.5 && !one.greeted && !one.leaves && !one.called) Object.assign(one, { greeted: true, waits: 5 });
      // Nobody stops in the air.
      const stops = !one.lift && (busy || blocked || (one.waits > 0 && far < 9));
      const left = one.track.length - one.s;
      const hurry = this.game.weather.hurry > 1 ? 2 : 1;
      const pace = (plan.pace ?? PACE) * hurry * Math.min(1, 0.3 + left * 0.8);
      one.seat = Math.max(0, one.seat - dt * 3);
      one.speed += ((stops || one.seat ? 0 : pace) - one.speed) * ease(stops ? 12 : 5, dt);
      this.step(one, dt, one.track.length);
      this.usher(one, far < 16);
      if (left > 0.05) return;
      if (one.leaves) {
        if (far < 16 && one.track.home?.near?.ajar) this.game.noise.latch();
        this.drop(one.who);
        return;
      }
      this.arrive(one);
      return;
    }
    one.seat = clamp(one.seat + (place.seat ? dt : -dt) * 2.4, 0, 1);
    if (place.orbit) {
      const { x, z, face, speed } = place.orbit();
      Object.assign(one, { x, z, face, speed });
      return;
    }
    if (busy) {
      one.stays = Math.max(one.stays, 2.5);
      return;
    }
    const act = ACTS[place.act];
    one.acted -= dt;
    if (act && one.acted < 0 && far > 3.4) {
      one.acted = act[0] * (0.85 + Math.random() * 0.4);
      act[1](actor, one.times++);
    }
    one.stays -= dt;
    if (one.stays > 0 || plan.places.length < 2 || (far < 3.4 && one.stays > -6)) return;
    const to = (one.n + 1) % plan.places.length;
    one.track = this.track(one, plan.places[to], plan);
    Object.assign(one, { n: to, s: 0, waits: 0, greeted: far < 5 });
  }
  step(one, dt, goal) {
    one.s = Math.min(Math.max(goal, one.s), one.s + one.speed * dt);
    const { x, z, turn } = one.track.at(one.s);
    Object.assign(one, { x: x + one.aside * Math.cos(turn), z: z - one.aside * Math.sin(turn) });
    if (turn !== null) one.face = turn;
  }
  /** Walks around whoever stands in the way: the child, or somebody who has arrived already. True if there is no room for that. */
  swerve(one, dt, child) {
    const { track, plan } = one;
    const ground = this.isle.roads?.ground ?? groundOf(this.isle.terrain);
    const here = track.at(one.s);
    const left = track.length - one.s;
    const [dx, dz] = [Math.sin(here.turn), Math.cos(here.turn)];
    let want = 0;
    let stuck = false;
    const goal = plan.places[one.n];
    // Nobody sits down on somebody else.
    if (goal.seat && left < 1.3 && Math.hypot(child.at.x - goal.x, child.at.z - goal.z) < 0.6) stuck = true;
    for (const other of plan.swims ? [] : [child.at, ...this.here.values()]) {
      if (other === one || other.track) continue;
      const [u, v] = [other.x - here.x, other.z - here.z];
      const along = u * dx + v * dz;
      const beside = u * dz - v * dx;
      if (along < -0.5 || along > Math.min(2.4, left + 0.2) || Math.abs(beside) > ROOM) continue;
      const ways = [beside - ROOM, beside + ROOM].sort((a, b) => Math.abs(a - one.aside) - Math.abs(b - one.aside));
      const free = ways.find((w) =>
        [0.4, 1].every((k) =>
          ground.free(
            other.x - (beside - w) * dz - dx * 0.5 * (1 - k),
            other.z + (beside - w) * dx - dz * 0.5 * (1 - k),
            0.2,
          ),
        ),
      );
      if (free === undefined) {
        if (along < 1.1) stuck = true;
      } else if (Math.abs(free) > Math.abs(want)) want = free;
    }
    // Nobody walks aside where it goes through a door.
    const off = this.toDoor(one);
    if (left < 0.7 || (off !== null && off < 1.5)) want = 0;
    one.aside += (want - one.aside) * ease(want ? 3.4 : 2.2, dt);
    // Whoever is about to walk into the child stops first.
    const close = Math.hypot(one.x + dx * 0.35 - child.at.x, one.z + dz * 0.35 - child.at.z) < 0.5;
    return stuck || close || this.lands(one, child);
  }
  /** Is somebody about to leap over something, and the child stands where they would come down? */
  lands(one, child) {
    const [dx, dz] = [Math.sin(one.face) * 0.3, Math.cos(one.face) * 0.3];
    const leap = leapFrom(this.isle.terrain.bars, { x: one.x + dx, z: one.z + dz }, one.face);
    return Boolean(leap) && Math.hypot(leap.to.x - child.at.x, leap.to.z - child.at.z) < 0.7;
  }

  /**
   * child: who walks here. busy: who is being talked to right now. reads: does the child look at a card? Then nobody stops
   * for them, or they would stand in front of what it is about.
   */
  move(t, dt, child, busy = null, reads = false) {
    let nearest = null;
    const { you } = this.game.actors;
    for (const one of [...this.here.values()]) {
      // Whoever plays along in front of the telescope has no time for anything else.
      if (one.lent) continue;
      const { actor, plan } = one;
      const talks = busy === one.who;
      one.asleep = Boolean(plan.nods) && one.seat > 0.95;
      this.go(one, dt, child, Math.hypot(one.x - child.at.x, one.z - child.at.z), talks, reads);
      if (!this.here.has(one.who)) continue;
      const place = plan.places[one.n];
      const off = this.toDoor(one);
      const y =
        off !== null && off < 1.4
          ? one.track.home.doorstep(one, off)
          : (place.y ?? this.isle.terrain.floorAt(one.x, one.z) + (place.lift ?? 0) + (place.seat ?? 0) * one.seat);
      one.y += (y - one.y) * ease(12, dt);
      const { bars } = this.isle.terrain;
      one.lift = one.track && bars.length ? liftAt(bars, one, one.face) : 0;
      if (bars.length) actor.leap = Math.min(1, one.lift * 3);
      const [bx, bz] = one.behind ?? [0, 0];
      actor.at.set(one.x + bx * one.seat, one.y + one.lift, one.z + bz * one.seat);
      actor.seat = one.seat;
      if (one.circle) Object.assign(one.circle, { x: one.x, z: one.z });
      // Through a telescope one looks at somebody without being near.
      const { at: sight } = this.game.eye.now;
      const far = Math.min(
        Math.hypot(one.x - you.at.x, one.z - you.at.z),
        Math.hypot(one.x - sight.x, one.z - sight.z),
      );
      // Whoever is out of sight and throws no shadow into the picture need not be drawn.
      actor.figure.root.visible = far < 12 || (far < 60 && this.game.eye.seen(one.x, one.z));
      const goes = one.track || place.orbit;
      const walks = goes && one.speed > 0.12;
      const near = this.mind(one, dt, child, {
        busy: talks,
        speed: goes ? one.speed : 0,
        face: walks ? one.face : null,
        up: one.track ? 0 : (UP[place.act] ?? 0),
      });
      if (near && (!nearest || near.far < nearest.far)) nearest = near;
    }
    return nearest;
  }
}
