/*
 * Where it is always night somebody can pull up a morning: there is a rope, a mast, and a sun that has been sewn for it. The
 * farther up it gets, the lighter it is. Whoever lives there comes to have breakfast, and about the first one there is a lot
 * to be said. After a while the sun goes down again by itself. Everybody of the household who is there sees all of it,
 * whoever has pulled, so every page tells the others how far its own player has got.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp, ease } from '../actors.js';
import { snore } from '../bay.js';
import { art } from '../packs/art.js';
import { seen } from './drawn.js';
import { card } from './offers.js';
import { portrait } from './residents.js';
import { content, ME, store } from './store.js';
import { tell } from './tales.js';
import { text } from './words.js';

const HOW = matchMedia('(pointer: coarse)').matches
  ? 'Zieh das Seil mit dem Finger nach unten.'
  : 'Zieh das Seil mit der Maus nach unten, oder drück die Leertaste.';
/**
 * So many heights of the picture a finger has to go for all of the way, so much of it one pull at the button is worth, and
 * so much a second whoever keeps the arrow key down gets.
 */
const [REACH, PULL, KEPT] = [1.5, 0.12, 0.3];
/** So often each hand takes hold of the rope on the way, how far down and up the arms go for that, and inwards. Radians. */
const GRIPS = 9;
const [LOW, HIGH, INWARDS] = [-0.75, -2.35, -0.36];
/** From here on the next word is said while one pulls. */
const COUNTS = [0.2, 0.45, 0.7, 0.92];
/** Seconds: so long the sun stays up, and so long wherever somebody has let go of it. */
const [STAYS, HOLDS] = [80, 3];
/** How fast it comes down at the most, and how soon it is as fast as that: by itself, and because the evening has come. */
const [SINKS, DROPS] = [
  [0.085, 0.05],
  [0.5, 1.2],
];
/** As soon as it is so light everybody comes to see that. */
const CALLS = 0.3;
/** So many seconds after sitting down whoever is not used to mornings falls asleep. */
const TIRED = 7;
/** Within so many metres one hears what is said about it, and whoever is so near to the table has breakfast as well. */
const [HEARS, NEAR] = [34, 18];
/** Whoever is closer to the middle of a seat than this sits on it, and so far from its place a table may be. */
const [ON, TABLE] = [0.4, 4];
/** Nobody has been there for so many seconds, so it has gone down in the meantime. */
const GONE = 6;

/** Hand over hand: one of them pulls while the other one reaches up again. k: how far the sun has got. */
export const handsOn = (k) =>
  [0, 0.5].map((late) => {
    const turn = (k * GRIPS + late) % 1;
    const up = turn < 0.5 ? 1 - turn * 2 : turn * 2 - 1;
    return { x: LOW + (HIGH - LOW) * up, z: INWARDS, quick: 20 };
  });

/** Where the days come by themselves there is nothing to pull at. */
const NONE = { live() {}, sees: undefined, hauls: false, news: null };

/**
 * land: the island. chapter(): the one that goes on there. stand(place, face): the child goes to a place and looks at
 * something. stays(place): where somebody sits down, as folk.js wants it.
 */
export function dawning(game, { isle: id, land, chapter, stand, stays }) {
  const { talk, noise, stage } = game;
  const { you } = game.actors;
  const about = content.islands[id];
  const { dawn } = art.islands[id];
  if (!dawn) return NONE;
  const said = text(about);
  const met = `${id}.dawn`;
  const rope = seen(land.place(dawn));
  const grip = land.point(dawn.grip);
  const table = land.spot(dawn.sits ?? dawn.at);
  const view = portrait(game, land, dawn.view, { card: true });
  const [up, close] = [dawn.up, dawn.close].map((one) => portrait(game, land, one));
  /** Whoever falls asleep over it, and says something once it is over. */
  const { down: sleeper } = about.dawn;

  /**
   * k: how far up it is, as one sees it. goal: how far up whoever is pulling wants it, or null. mine: how far up the own
   * player keeps it, and for how many more seconds. falls: how fast it comes down. top: it has got all the way up. feast:
   * the first breakfast is going on, and first: it was the last one. ends: somebody still has to say something about that.
   * seen: when it has been looked at last.
   */
  const now = {
    k: 0,
    goal: null,
    mine: 0,
    left: 0,
    falls: 0,
    top: false,
    feast: false,
    first: false,
    ends: false,
    seen: -99,
  };
  /** Whoever has come because of it: { who, here }, and here resolves as soon as they are there. */
  let guests = null;
  /** For how many seconds one of them has been sitting there, and what one sees once they are asleep. */
  let sat = 0;
  let zzz = null;
  /** Lines that come by turns do not begin with the same one every day. */
  const turns = { up: store.world.day, down: store.world.day };

  const far = ({ x, z }) => Math.hypot(you.at.x - x, you.at.z - z);
  const isHere = () => game.chapter === chapter();
  /** How far up the others keep it. */
  function theirs() {
    let most = 0;
    for (const { lifts } of game.household?.others?.all.values() ?? [])
      if (lifts?.where === id) most = Math.max(most, lifts.k);
    return most;
  }
  function next(what, all) {
    turns[what] += 1;
    return all[turns[what] % all.length];
  }

  /* ---------------------------------------------------------------- who comes */

  /** all: also whoever is somewhere else today. Nobody wants to miss the first one. */
  function gather({ all = false } = {}) {
    if (guests) return guests.here;
    const { folk } = chapter();
    const who = Object.keys(dawn.comes).filter(
      (one) => all || rules.whereabouts(content, store.world, one)?.island === id,
    );
    sat = 0;
    guests = { who, here: Promise.all(who.map((one) => folk.summon(one, stays(dawn.comes[one])))) };
    return guests.here;
  }
  /** Somebody who has come, as folk.js knows them. */
  const guest = (who) => (guests?.who.includes(who) ? chapter().folk.here.get(who) : null) ?? null;
  function nods(who, on) {
    const one = guest(who);
    if (one) one.plan.nods = on;
  }
  /** Everybody goes on with what they have been doing. */
  function part() {
    if (!guests) return;
    const { who } = guests;
    nods(sleeper, false);
    guests = null;
    for (const one of who) chapter().folk.dismiss(one);
  }
  /** Whoever sleeps at the table is seen to do so from afar. */
  function dreams() {
    const one = guest(sleeper);
    const sleeps = Boolean(one?.asleep) && land.visible;
    if (sleeps && !zzz) {
      const at = new THREE.Vector3();
      zzz = { at, ...snore(at) };
      land.group.parent.add(zzz.group);
    }
    if (!zzz) return;
    zzz.group.visible = sleeps;
    if (!sleeps) return;
    zzz.at.copy(one.actor.at).setY(one.actor.at.y + one.actor.figure.height - 1);
    zzz.move(game.clock, 0.5, game.eye.now.yaw);
  }

  /* ---------------------------------------------------------------- the first breakfast */

  /**
   * The free seat that is nearest to where one is meant to sit. If several of the household look for one at the same time
   * each of them begins with another one, and every page finds the same order for that.
   */
  function seat() {
    const off = ({ middle: { x, z } }, at) => Math.hypot(x - at.x, z - at.z);
    // Whoever lives here may still be on the way, and finds their seat empty.
    const kept = Object.values(dawn.comes).map(stays);
    const seats = land.seats
      .filter((one) => !one.swing && !one.podium && off(one, table) < TABLE)
      .filter((one) => !kept.some(({ x, z, onto: [dx, dz] }) => off(one, { x: x + dx, z: z + dz }) < ON))
      .sort((one, other) => off(one, table) - off(other, table));
    const friends = [...(game.household?.others?.all ?? [])].filter(([, { actor }]) => actor);
    const others = [...chapter().folk.here.values(), ...friends.map(([, friend]) => friend)].map(
      ({ actor }) => actor.at,
    );
    const before = friends.filter(
      ([
        who,
        {
          actor: { at },
        },
      ]) => who < ME && Math.hypot(at.x - table.x, at.z - table.z) < NEAR,
    );
    const turns = seats.map((_, n) => seats[(before.length + n) % seats.length]);
    return turns.find((one) => !others.some((at) => off(one, at) < ON)) ?? null;
  }
  /** One goes to the table and sits down, as long as there is room. */
  async function sits() {
    const { walk } = chapter();
    const place = walk.chair ? null : seat();
    if (!place) return;
    Object.assign(walk, { held: false, turnTo: null });
    await Promise.race([walk.to(place.x, place.z, 0.7), game.wait(5)]);
    walk.stop();
    walk.held = true;
    walk.sit(place);
    await game.wait(0.7);
  }
  async function breakfast() {
    Object.assign(now, { feast: true, mine: 1 });
    await Promise.all([gather({ all: true }), sits()]);
    let looked = false;
    await tell(game, {
      talk: about.talks.dawn,
      lines: said.lines,
      key: 'dawn',
      who: about.host,
      known: store.isle.traces,
      before({ who = about.host, cue }) {
        // First of all one looks at the sun, and then at whoever sits there and talks.
        game.stageTalk(looked && dawn.comes[who] ? close : up);
        looked = true;
        if (cue === 'peek') land.people.get(who)?.actor.peek(Number.POSITIVE_INFINITY);
      },
      after({ who = about.host, cue }) {
        if (cue === 'nod') nods(who, true);
      },
    });
    for (const { actor } of land.people.values()) actor.peek?.(0);
    store.meets(met);
    store.save();
    Object.assign(now, { feast: false, first: true, left: STAYS });
    chapter().changed();
  }
  /** Whoever is near and has never had one is part of it, whoever has pulled the sun up. */
  const isNews = () => now.top && !now.feast && store.knows(id) && !store.knows(met) && far(table) < NEAR;

  /* ---------------------------------------------------------------- pulling */

  const offers = () =>
    rules.dawnAt(content, store.world, id) === 'now'
      ? { buttons: [{ act: 'dawn', label: said.dawn.name, icon: 'sun', main: true }] }
      : { words: said.dawn.wait };

  async function pull() {
    if (now.top || rules.dawnAt(content, store.world, id) !== 'now') return;
    const first = !store.knows(met);
    await chapter().play(view, async ({ next: does, show, each, letters, drag, looks }) => {
      letters({ ' ': 'pull' });
      gather({ all: first });
      await stand(land.spot(dawn.at), grip);
      game.keys.clear();
      now.goal = now.k;
      const more = (much) => {
        now.goal = clamp(now.goal + much, 0, 1);
      };
      drag((_, dy) => more(Math.max(0, dy) / (stage.size[1] * REACH)));
      const heldAt = () => Math.floor(now.k * GRIPS * 2);
      let [held, count] = [heldAt(), COUNTS.filter((from) => from <= now.k).length];
      /** Whoever has understood what to do need not go on reading it. */
      const says = (words) =>
        show(
          card({
            words,
            buttons: [
              { act: 'pull', label: 'Ziehen', icon: 'sun', main: true },
              { act: 'stop', label: 'Loslassen', icon: 'hand' },
            ],
          }),
        );
      let hint = first;
      says(hint ? HOW : '');
      const off = each((_, dt) => {
        if (game.keys.has('ArrowDown')) more(dt * KEPT);
        you.arms = handsOn(now.k);
        looks({ x: grip.x, y: grip.y + 0.4 + 4 * now.k, z: grip.z });
        if (heldAt() > held) {
          held = heldAt();
          noise.ropes(0.5 + now.k / 2);
          noise.mark(Math.floor(held * 0.7));
        }
        if (first && now.k >= COUNTS[count]) {
          talk.say(about.dawn.pulls, said.dawn.pulls[count], { free: true, mood: count > 2 ? 'amazed' : 'happy' });
          count += 1;
        }
        if (now.top) game.act('top');
        if (hint && now.k > 0.12) {
          hint = false;
          says('');
        }
      });
      for (;;) {
        const did = await does(120, ['pull', 'tap', 'stop', 'top']);
        if (did === 'stop' || did === 'top') break;
        if (did) more(PULL);
      }
      off();
      show('');
      you.arms = [null, null];
      Object.assign(now, { goal: null, mine: now.k, left: now.top ? STAYS : HOLDS });
      if (!now.top) return;
      if (!store.isle.traces.includes(about.dawn.leaves)) chapter().attempt({ do: 'dawn' });
      you.hop(2);
      you.feel('happy', 5);
      await game.wait(first ? 2.4 : 1.2);
    });
    if (isNews()) await chapter().scene(up, breakfast);
  }

  /** It is all the way up, and everybody on the island can hear that. */
  async function tops() {
    const near = clamp(1.1 - far(grip) / 70, 0.15, 1);
    noise.click();
    noise.crow(near);
    noise.daybreak(near);
    land.ring();
    if (isNews() || !store.knows(met)) return;
    await game.wait(1.8);
    if (now.top && !chapter().busy && far(grip) < HEARS)
      talk.say(about.dawn.up, next('up', said.dawn.up), { free: true, mood: 'happy' });
  }
  /** It goes down. Whoever has slept at the table wakes up, and wonders. */
  async function ends() {
    const [first, ...others] = said.dawn.down;
    const line = now.first || !others.length ? first : next('down', others);
    Object.assign(now, { top: false, first: false, ends: true });
    await game.wait(2.2);
    nods(sleeper, false);
    await game.wait(1.2);
    if (guest(sleeper) && far(grip) < HEARS && !chapter().busy)
      talk.say(sleeper, line, { free: true, mood: 'thinking' });
    await game.wait(4);
    now.ends = false;
  }

  return {
    DO: { dawn: pull },
    *things() {
      if (now.top || !store.knows(id) || !rules.dawnAt(content, store.world, id)) return;
      yield { id: 'dawn', ...rope, stop: 0.3, lead: 0.4, look: grip, offer: offers };
    },
    leave() {
      Object.assign(now, { goal: null, first: false });
      part();
    },
    /** What whoever has not had it yet gets to see, as soon as the sun is up: { look, tell }. */
    get news() {
      return isNews() ? { look: up, tell: breakfast } : null;
    },
    /** How far up it is because of the own player, for all the others, and whether they see one pull. */
    get sees() {
      return now.goal !== null || now.mine ? { what: 'sun', x: now.k, z: 0 } : undefined;
    },
    get hauls() {
      return now.goal !== null;
    },
    /** Also while one looks at the island from the boat. */
    live(dt) {
      const { clock } = game;
      if (clock - now.seen > GONE && now.goal === null) Object.assign(now, { k: 0, mine: 0, falls: 0, top: false });
      now.seen = clock;
      const day = rules.phaseOf(content, store.world) === 'day';
      if (now.goal === null && now.mine && !now.feast) {
        now.left -= dt;
        if (!day || (now.left < 0 && !chapter().busy)) now.mine = 0;
      }
      const want = Math.max(now.goal ?? now.mine, theirs());
      if (want >= now.k) {
        now.falls = 0;
        now.k = Math.min(want, now.k + Math.max(dt * 0.01, (want - now.k) * ease(8, dt)));
      } else {
        const [fast, soon] = day ? SINKS : DROPS;
        now.falls = Math.min(fast, now.falls + dt * soon);
        now.k = Math.max(want, now.k - now.falls * dt);
        if (now.top && now.k < 0.97) ends();
      }
      if (!now.top && now.k > 0.998) {
        Object.assign(now, { k: 1, top: true });
        tops();
      }
      land.rise(now.k);
      // Nobody leaves as long as the sun is up, even if it is time to go.
      land.held = now.feast || now.k > 0.03;
      game.dark.risen.set(id, now.k);
      if (!isHere()) return;
      if (now.k > CALLS && !now.falls) gather();
      else if (!now.k && !now.ends && now.goal === null) part();
      if (now.top && !now.feast && guest(sleeper)?.seat > 0.95) {
        sat += dt;
        if (sat > TIRED) nods(sleeper, true);
      }
      dreams();
    },
  };
}
