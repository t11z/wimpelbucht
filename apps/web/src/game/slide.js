/*
 * The chapter on a slide out of a pack. One sits down at its start, hears what whoever lives there thinks of it, and
 * rides, in a gutter or on a rope. With the keys one steers to the left and to the right, a finger or the mouse points at
 * where one wants to be. Where the slide leads, how fast one gets there and which bell one has hit is counted out in ride.ts, by the same rules
 * with which the pack was checked. What one sees and hears of it is written here.
 */
import { nextTo, restOn, rideOn, sideOf, towards } from '@wimpelbucht/packs/ride';
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp, ease, wrap } from '../actors.js';
import { art } from '../packs/art.js';
import { seated } from '../packs/slide.js';
import { pennantOf } from '../voyage/emblems.js';
import { Flurry } from './flurry.js';
import { card } from './offers.js';
import { sign } from './pictures.js';
import { content, store } from './store.js';
import { secondsOf, text } from './words.js';

const DEG = Math.PI / 180;
/** It looks so far ahead of them, and so far above the floor. */
const [AHEAD, ABOVE] = [1.7, 0.95];
/** Below another stretch of the way it keeps this far from the ceiling. */
const HEAD = 0.95;
/** How far from the middle of the picture a finger means the rim, as a share of its width. */
const [REACH, MOST] = [0.2, 180];
/** So many pixels the card takes at the side of a flat screen. */
const BESIDE = 330;
/** Whoever presses a key in a gutter steers a little less hard than whoever goes after a place with a finger. */
const KEYS = 0.65;
/** So long the start takes, from one tone to the next, and so long one needs to get up again. */
const [BEAT, UP] = [0.5, 0.55];
const ICY = ['#DDF6FF', '#A9DCF2', 0.2, 1];
const GOLDEN = ['#FFE08A', '#FFC24A', 0.2, 1];
/** Up in the air, and in the lap. */
const [HOORAY, LAP] = [
  { x: -2.75, z: 0.5, quick: 9 },
  { x: -0.55, z: 0.1 },
];
const finger = matchMedia('(pointer: coarse)').matches;
/**
 * What differs from one kind to the other: its sign, how one is told to steer, where the hands are, and how fast one has to
 * be to be as loud as one gets. "from" is where the camera is: so far behind whoever rides, on a wide picture and on a high
 * one, and how far above, in metres and radians. "turns": so many metres ahead it looks for where the way goes on, and how
 * much it makes of that, again on a wide picture and on a high one. "bells": from so many metres before a bell on it looks
 * straight along the way instead, because only then a bell on the left is on the left of the picture as well.
 */
export const KINDS = {
  /** On a sledge, with the hands at its rope. */
  gutter: {
    icon: 'sledge',
    how: finger
      ? 'Leg einen Finger auf das Bild. Du fährst dorthin, wo er liegt.'
      : 'Du fährst der Maus hinterher. Oder du lenkst mit den Pfeiltasten.',
    hands: { x: -1.02, z: 0.16 },
    fast: 11,
    from: { wide: 6, high: 7.8, above: 0.31 },
    turns: { ahead: 1.2, wide: 1, high: 1 },
  },
  /** The hands hold on to what one hangs from. */
  rope: {
    icon: 'zip',
    how: finger
      ? 'Leg einen Finger auf das Bild. Dorthin schaukelst du.'
      : 'Du schaukelst der Maus hinterher. Oder mit den Pfeiltasten.',
    hands: { x: -2.05, z: 0.34 },
    // A key swings one out so far and holds one there. Without that one would have to swing in time with the rope.
    keys: 0.9,
    fast: 13,
    from: { wide: 6.6, high: 8.2, above: 0.27 },
    // One sees farther than down a gutter, and there is more to see than the way.
    turns: { ahead: 15, wide: 0.55, high: 0.35, bells: 15 },
    // So many seconds before a bell the hand on its side lets go and reaches out for it, and so it does that.
    reach: { before: 0.75, x: -1.05, z: 1.5, quick: 11 },
  },
};

/** island(id): the chapter ashore. */
export function slide(game, island) {
  const { talk, actors, sound, noise, eye, stage, hud } = game;
  const { you } = actors;
  const flurry = new Flurry(game.scene);
  /** What one gets to see of the ride: the time, and the bells that have rung. */
  const board = document.createElement('div');
  board.className = 'ride';
  board.hidden = true;
  board.setAttribute('aria-hidden', 'true');
  document.querySelector('main').insertBefore(board, document.getElementById('pops'));

  /** The slide one is on: { isle, id, about, texts, one, track, shore, ride, free }. */
  let here = null;
  /** ready: at the top. set: about to start. ride, over: at the bottom. up: one gets up from the sledge. */
  let phase = null;
  /** What one steers with: keys or a pointer, and how far to the side that points. */
  const hand = { by: null, side: 0 };
  /** How far one leans to the side, how much snow is still to be thrown up, and how far one has got up. */
  let [lean, spray, risen] = [0, 0, 0];
  /** How much the camera cares for the next bell, and nothing else: 0 to 1. */
  let keen = 0;
  /** Which of the remarks was the last one. */
  let turn = 0;
  /** How one steers has been said on the way. */
  let told = false;
  /** What is on the sledge: whose pennant. */
  let worn = null;

  const world = ({ x, y, z }) => ({ ...here.land.spot([x, z]), y });
  const host = () => content.islands[here.isle].host ?? null;

  /* ---------------------------------------------------------------- where one looks */

  /**
   * How much room there is above each metre of the way. Where it does not run below itself that is the whole sky, and
   * above a rope there is nothing else.
   */
  function roofs({ long, at }, { kind, thick, wide }) {
    if (kind === 'rope') return [];
    const all = Array.from({ length: Math.ceil(long) + 1 }, (_, n) => at(n));
    return all.map((low, n) =>
      all.reduce(
        (free, { x, y, z }, k) =>
          Math.abs(n - k) > 5 && y > low.y + 0.6 && Math.hypot(x - low.x, z - low.z) < wide / 2 + 0.9
            ? Math.min(free, y - thick - low.y)
            : free,
        Number.POSITIVE_INFINITY,
      ),
    );
  }
  /** Behind whoever rides, and down low where there is something above. */
  function follow(pace) {
    const { track, ride, free, one } = here;
    const { rider } = ride;
    const { course } = track;
    const [w, h] = stage.size;
    const shape = h > w ? 'high' : 'wide';
    const { from: its, turns } = KINDS[one.kind];
    const dist = its[shape];
    const from = Math.floor(rider.far + AHEAD - dist);
    const room = Math.min(...free.slice(Math.max(0, from - 1), Math.max(1, from + 6)));
    const pitch = Math.min(its.above, Math.asin(clamp((room - HEAD - ABOVE) / dist, 0.02, 1)));
    const at = world(nextTo(one, course, rider.far + AHEAD, rider.right * 0.6, ABOVE));
    // Where the way is about to turn it turns a little earlier, and not all at once.
    const soon = turns.bells ? [1, 3, 5, 7] : [Math.min(1.2, turns.ahead)];
    const now = soon.reduce((sum, far) => sum + course.at(rider.far + far).turn, 0) / soon.length;
    eye.stand(new THREE.Vector3(at.x, at.y, at.z), {
      yaw: now + (course.at(rider.far + turns.ahead).turn - now) * turns[shape] * (1 - keen) + Math.PI,
      pitch,
      dist,
      pace,
    });
  }
  /** The eyes of whoever lives there, if they can be seen from out here. */
  const face = () => here.land.people.get(host())?.face() ?? null;
  /** Whoever lives there and has legs, as soon as they are here as well. */
  const mate = () => (here.one.start.comes ? actors[host()] : null);
  /** They come to where one starts, or to where one arrives: "start" or "off". On the way down they are always faster. */
  function comes(where) {
    if (!mate()) return;
    const { shore, one, track } = here;
    const { x, z } = world(track.course.at(where === 'off' ? track.course.long : 0));
    shore.bring(one[where].comes, { x, z });
  }
  /** Around the one who sits there. */
  const around = (tall = 1.7, far = 1) => {
    const { x, y, z } = you.at;
    return [
      [x - far, y, z - far],
      [x + far, y, z + far],
      [x, y + tall, z],
    ];
  };
  /** A place on the island, so many metres above its ground. */
  const beyond = ([x, z], high) => {
    const at = here.land.spot([x, z]);
    return [at.x, here.land.terrain.floorAt(at.x, at.z) + high, at.z];
  };
  /** What is left of the picture between the bubble and the card. On a flat screen the card is beside it, not below. */
  const room = (top, low) => {
    const [w, h] = stage.size;
    const flat = h < 520;
    return { margins: [flat ? 206 : top, w < 700 || flat ? 16 : 60, flat ? 14 : low], beside: flat ? BESIDE : 0 };
  };
  /** At the top: a little from the side, so that one sees whoever is about to go. And whoever has something to say. */
  function atStart() {
    const its = face();
    if (!its) {
      const beside = mate() ? [beyond(here.one.start.comes, 2)] : [];
      eye.show([...around(1.8, 1.3), ...beside], new THREE.Vector3(you.at.x, you.at.y + 0.9, you.at.z), {
        yaw: here.track.course.at(0).turn + Math.PI + (mate() ? 1.3 : 0.85),
        pitch: 0.26,
        ...room(120, 200),
        nearest: 6.4,
        pace: 2.4,
      });
      return;
    }
    const middle = new THREE.Vector3(its.x, its.y, its.z).lerp(you.at, 0.5);
    const eyes = [-1.8, 1.8].flatMap((off) => [
      [its.x + off, its.y + 1, its.z],
      [its.x + off, its.y - 1, its.z],
    ]);
    eye.show([...around(2, 1.2), ...eyes], middle, {
      // From where one sees them as well when one rings at their door.
      yaw: (art.islands[here.isle].places.bell?.view.turn ?? 0) * DEG,
      pitch: 0.12,
      ...room(180, 200),
      nearest: 8,
      pace: 2.4,
    });
  }
  /** At the bottom: whoever has arrived, and behind them whoever has something to say about it. */
  function atEnd() {
    const { x, y, z } = you.at;
    const its = face();
    if (mate()) {
      const { comes: at, camera } = here.one.off;
      const beside = [-0.6, 0.6].flatMap((off) => [beyond([at[0] + off, at[1]], 2.4), beyond([at[0] + off, at[1]], 0)]);
      eye.show([...around(1.8, 0.9), ...beside], new THREE.Vector3(x, y + 0.9, z), {
        yaw: camera * DEG,
        pitch: 0.16,
        ...room(200, 170),
        nearest: 6.4,
        pace: 1.7,
      });
      return;
    }
    // From down there one looks up to them, and what they say hangs above their eyes.
    eye.show([...around(1.8, 0.7), ...(its ? [[its.x, its.y + 1.6, its.z]] : [])], new THREE.Vector3(x, y + 1.1, z), {
      yaw: its ? Math.atan2(x - its.x, z - its.z) : you.turn + 0.5,
      pitch: its ? 0.045 : 0.13,
      ...room(226, 170),
      nearest: 5.6,
      pace: 1.7,
    });
  }
  const look = () => {
    if (phase === 'ready') atStart();
    else if (phase === 'over') atEnd();
    else if (phase !== 'up') follow(phase === 'set' ? 3.4 : 5.5);
  };

  /* ---------------------------------------------------------------- the one who rides */

  /** They sit on the sledge, wherever that is, and lean into the bend with it. */
  function sit(dt) {
    const { track, ride, one } = here;
    const { rider } = ride;
    const rest = restOn(one, track.course, rider);
    track.seat.put(rest);
    track.seat.move(game.clock, 0.5 + rider.speed * 0.35);
    const { x, z } = you.at;
    const other = mate();
    const its = other ? { x: other.at.x, y: other.at.y + other.figure.height * 0.8, z: other.at.z } : face();
    const look =
      phase === 'over' || (other && phase === 'ready') ? its : world(nextTo(one, track.course, rider.far + 7, 0, 1));
    seated(you, one, rest, world(rest), () => you.update(dt, { look, wind: game.wind }));
    lean += (clamp(rider.aside * 0.1, -0.3, 0.3) - lean) * ease(7, dt);
    you.figure.trunk.rotation.z += lean;
    return [you.at.x - x, you.at.z - z];
  }
  /** Up from the sledge, to where one stands afterwards. */
  function rise(dt) {
    risen = Math.min(1, risen + dt / UP);
    const { from, to } = here.leap;
    const k = risen * risen * (3 - 2 * risen);
    you.seat = 1 - k;
    you.figure.root.rotation.set(from.tilt * (1 - k), 0, from.roll * (1 - k));
    you.at.set(
      from.x + (to.x - from.x) * k,
      from.y + (to.y - from.y) * k + 0.35 * Math.sin(k * Math.PI),
      from.z + (to.z - from.z) * k,
    );
    you.turn = from.turn + wrap(to.turn - from.turn) * k;
    you.update(dt, { wind: game.wind });
  }
  const arms = (way) => {
    you.arms = [way, way];
  };

  /* ---------------------------------------------------------------- the ride */

  /** The next bell, and how far ahead it is. */
  const comingUp = () => {
    const { one, ride } = here;
    const { far } = ride.rider;
    const next = one.bells.filter(({ at }) => at > far).sort((a, b) => a.at - b.at)[0];
    return next ? { ...next, away: next.at - far } : null;
  };
  /** On a rope: an arm for the next bell, as soon as one has swung to its side at all. The other hand holds on. */
  function reaches(dt) {
    const { reach, hands, turns } = KINDS[here.one.kind];
    if (!reach) return;
    const { rider } = here.ride;
    const next = rider.over ? null : comingUp();
    keen += ((next && next.away < turns.bells ? 1 : 0) - keen) * ease(3.2, dt);
    if (rider.over || board.classList.contains('is-done')) return;
    const side = next && next.away < reach.before * rider.speed ? Math.sign(next.side) : 0;
    const way = side * rider.right > 0.15 ? side : 0;
    // Whoever rides looks away from us: their right arm is the one on the left of a figure that is drawn from the front.
    you.arms = [way > 0 ? reach : hands, way < 0 ? reach : hands];
  }
  /** Which way one steers right now. What was used last counts. */
  function steer() {
    const { keys } = game;
    const side = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    if (side) hand.by = 'keys';
    if (hand.by === 'pointer') return towards(here.one, hand.side);
    const { keys: far } = KINDS[here.one.kind];
    return side && far ? towards(here.one, side * far) : () => side * KEYS;
  }
  const points = (x) => {
    const [w] = stage.size;
    Object.assign(hand, { by: 'pointer', side: clamp((x - w / 2) / Math.min(MOST, w * REACH), -1, 1) });
  };
  function count() {
    const { about, ride } = here;
    const { time, rung } = ride.rider;
    const bells = Array.from({ length: about.bells }, (_, n) => (rung.includes(n) ? ' class="is-on"' : ''));
    const html = bells.map((on) => `<i${on}>${sign('bell')}</i>`).join('');
    const [clock, row] = board.children;
    clock.textContent = secondsOf(time * 100, board.classList.contains('is-done') ? 2 : 1);
    if (row.dataset.rung !== rung.join()) {
      row.dataset.rung = rung.join();
      row.innerHTML = html;
    }
  }
  /** Something is thrown up from the ice: at the runners, or at the rim. */
  function snow(much, { aside = 0, up = 0.7, tone, kind = 'snow', size = 0.75 } = {}) {
    const { track, ride } = here;
    const { rider } = ride;
    const at = world(nextTo(here.one, track.course, Math.max(0, rider.far - 0.6), rider.right + aside, 0.1));
    const { turn: to } = track.course.at(rider.far);
    const back = rider.speed * 0.25;
    flurry.burst(kind, at, {
      tone,
      many: much,
      wide: 0.28,
      tall: 0.03,
      up,
      out: 0.5,
      way: [Math.sin(to) * back, Math.cos(to) * back],
      floor: at.y - 0.06,
      size,
    });
  }
  const HAPPENS = {
    bell({ n }) {
      const { track, one } = here;
      const { tone, at, side } = one.bells[n];
      track.ring(n);
      noise.slideBell(tone);
      const p = world(nextTo(one, track.course, at, side * sideOf(one), 1.2));
      flurry.burst('spark', p, { tone: GOLDEN, many: 12, wide: 0.12, up: 1.2, out: 1.1, size: 1.7 });
      you.feel('happy', 1.6);
    },
    bump({ hard }) {
      const aside = Math.sign(here.ride.rider.right) * 0.25;
      snow(Math.round(6 + hard * 3), { aside, up: 1.6, size: 1.1 });
      sound.tone(170, { to: 80, seconds: 0.13, level: Math.min(0.12, 0.05 + hard * 0.02), type: 'triangle' });
      you.feel('amazed', 0.7);
    },
    line() {
      for (const [n, hz] of [784, 1046.5, 1318.5].entries())
        sound.tone(hz, { at: n * 0.07, seconds: 0.18, level: 0.06, type: 'triangle' });
      you.feel('happy', 9);
      arms(HOORAY);
      board.classList.add('is-done');
    },
    end: arrive,
  };
  /** Over ice: snow flies up behind the runners. */
  function glides(dt, fast) {
    const { rider } = here.ride;
    sound.slides(fast, rider.snow);
    spray += dt * (3 + 14 * fast + 26 * rider.snow);
    if (spray < 1 || rider.over) return;
    snow(Math.floor(spray), { up: 0.5 + fast + rider.snow });
    if (rider.blank) snow(2, { kind: 'spark', tone: ICY, size: 1.3, up: 0.6 });
    spray %= 1;
  }
  /** Through the air: whatever the wind has with it comes along for a while. */
  function flies(dt, fast) {
    const { rider } = here.ride;
    sound.whirrs(fast, rider.blank);
    spray = rider.blank && !rider.over ? spray + dt * 14 : 0;
    if (spray < 1) return;
    snow(Math.floor(spray), { kind: 'leaf', aside: 0.5 * Math.sign(rider.right), up: 1.2, size: 0.9 });
    spray %= 1;
    you.feel('amazed', 0.8);
  }
  function ride(dt) {
    const { rider, move } = here.ride;
    for (const event of move(dt, steer())) HAPPENS[event.what](event);
    const { kind } = here.one;
    const fast = rider.over ? 0 : clamp(rider.speed / KINDS[kind].fast, 0, 1);
    if (kind === 'rope') flies(dt, fast);
    else glides(dt, fast);
    reaches(dt);
    count();
    // Whoever has not found out yet how one steers is told on the way.
    if (!mine() && !hand.by && rider.far > 14 && !told) {
      told = true;
      game.hint(KINDS[kind].how, 5);
    }
  }

  /* ---------------------------------------------------------------- before and after */

  /** Everything is back at the start, and one sits on it. */
  function load() {
    const { one, track } = here;
    here.ride = rideOn(one, track.course);
    Object.assign(hand, { by: null, side: 0 });
    [lean, spray, risen, keen] = [0, 0, 0, 0];
    track.solid(true);
    you.seat = 1;
    you.feel('neutral', 0);
    arms(KINDS[one.kind].hands);
    const flag = JSON.stringify(store.self.flag);
    if (worn?.flag !== flag || worn.track !== track) {
      worn?.track.seat.wear(null);
      track.seat.wear(pennantOf(store.self.flag));
      worn = { flag, track };
    }
    board.innerHTML = '<b></b><span data-rung="none"></span>';
    board.classList.remove('is-done');
    sit(0);
    count();
  }
  const mine = () => store.me.slides[here.id] ?? null;
  /** Whoever lives there says it themselves. Where nobody lives it is written on the card. */
  function remark(line, { title, words, buttons }) {
    const who = host();
    game.deed(card({ title, words: who ? words : `${line} ${words}`, buttons }));
    // Whoever cannot be seen from here is heard from above.
    const from = face() ? null : () => ({ ...you.at, y: you.at.y + 1.9 });
    if (who) talk.say(who, line, { free: true, from });
  }
  function ready() {
    phase = 'ready';
    board.hidden = true;
    const { texts, about, one } = here;
    const { how, icon } = KINDS[one.kind];
    comes('start');
    const best = mine();
    const [first, ...more] = texts.start;
    remark(best ? more[(store.world.day + turn++) % more.length] : first, {
      title: texts.name,
      words: best
        ? `Deine Bestzeit: ${secondsOf(best.time)} Sekunden.${about.bells ? ` Glocken: ${best.bells} von ${about.bells}.` : ''}`
        : how,
      buttons: [
        { act: 'start', label: 'Los!', icon, main: true },
        { act: 'back', label: 'Zurück', icon: 'out', plain: true, aside: true },
      ],
    });
  }
  /** Two tones, and with the third one it goes. */
  async function start() {
    phase = 'set';
    talk.hush();
    game.deed();
    board.hidden = false;
    told = false;
    await game.wait(0.35);
    for (const hz of [440, 440]) {
      sound.tone(hz, { seconds: 0.16, level: 0.07, type: 'triangle' });
      await game.wait(BEAT);
    }
    sound.tone(880, { seconds: 0.4, level: 0.08, type: 'triangle' });
    phase = 'ride';
    comes('off');
  }
  /** Down there. The rules take it down, and whoever lives there has something to say. */
  function arrive() {
    const { rider } = here.ride;
    const { id, texts, about, one } = here;
    const time = Math.round(rider.time * 100);
    const before = mine();
    const outcome = store.act({ do: 'slide', slide: id, time, bells: rider.rung.length });
    phase = 'over';
    sound.slides(0);
    sound.whirrs(0);
    game.hint();
    board.hidden = true;
    here.shore.records();
    const news = outcome.ok ? outcome.news : [];
    const how = news.find(({ what, who }) => what === 'slid' && who === store.by) ?? {};
    const stars = news.reduce((sum, one) => sum + (one.what === 'stars' && one.who === store.by ? one.count : 0), 0);
    if (stars) {
      hud.pop(null, { x: you.at.x, y: you.at.y + 1, z: you.at.z }, { stars, aside: 90 });
      noise.star();
    }
    const well = how.first || how.lead || how.full || how.best;
    if (well) sound.fanfare();
    arms(well ? HOORAY : LAP);
    mate()?.feel('happy', 4);
    if (well) mate()?.hop(3);
    const { first, lead, bells, best, again } = texts.end;
    const line =
      (how.first && first) ||
      (how.lead && lead) ||
      (how.full && bells) ||
      (how.best && best) ||
      again[(store.world.day + turn++) % again.length];
    const place = 1 + rules.timesOn(store.world, about).findIndex(({ who }) => who === store.by);
    const facts = [
      how.best && !how.first && 'Neue Bestzeit!',
      how.best && `Platz ${place} auf der Tafel.`,
      !how.best && before && `Deine Bestzeit: ${secondsOf(before.time)}.`,
      about.bells && `Glocken: ${rider.rung.length} von ${about.bells}.`,
    ];
    remark(line, {
      title: `${secondsOf(time)} Sekunden`,
      words: facts.filter(Boolean).join(' '),
      buttons: [
        { act: 'again', label: 'Noch mal', icon: KINDS[one.kind].icon, main: true },
        { act: 'done', label: 'Fertig', icon: 'out', plain: true, aside: true },
      ],
    });
  }

  const DO = {
    start,
    async again() {
      phase = 'set';
      talk.hush();
      game.deed();
      await game.dim(true);
      load();
      comes('start');
      follow(5);
      eye.jump();
      await game.dim(false);
      start();
    },
    /** Up from the sledge, and one is on foot again. */
    async done() {
      const { off } = here.one;
      const {
        land,
        track,
        one,
        ride: { rider },
      } = here;
      const { x, y, z } = you.at;
      const { tilt, roll, turn: was } = restOn(one, track.course, rider);
      const spot = land.spot(off.at);
      phase = 'up';
      talk.hush();
      game.deed();
      board.hidden = true;
      arms(null);
      here.leap = {
        from: { x, y, z, tilt, roll, turn: was },
        to: { ...spot, y: land.terrain.floorAt(spot.x, spot.z), turn: off.turn * DEG },
      };
      await game.wait(UP);
      const from = { ...spot, turn: off.turn * DEG, yaw: off.camera * DEG };
      game.go(here.isle, { from, glide: true });
    },
    async back() {
      const { isle, id } = here;
      phase = 'set';
      talk.hush();
      game.deed();
      await game.dim(true);
      island(isle).offSlide(id);
    },
  };

  return {
    outside: true,
    /** How far they have come, as ride.ts counts it. */
    get rider() {
      return here?.ride.rider ?? null;
    },
    /** What the others see of one. */
    get rides() {
      if (!here) return null;
      const { x, y, z } = world(restOn(here.one, here.track.course, here.ride.rider));
      return { where: here.isle, x, y, z, face: wrap(you.turn), pace: here.ride.rider.speed, does: 'slide' };
    },
    /** isle: the island it is on. slide: which of its slides. */
    enter({ isle, slide: id }) {
      const shore = island(isle);
      const about = content.islands[isle].slides.find((one) => one.id === id);
      const one = art.slides[id];
      const track = shore.land.slides.get(id);
      here = {
        isle,
        id,
        about,
        texts: text(about),
        one,
        track,
        shore,
        land: shore.land,
        free: roofs(track.course, one),
      };
      shore.visible = true;
      you.figure.root.visible = true;
      load();
      ready();
      look();
      eye.jump();
      game.dim(false);
    },
    leave() {
      const { root } = you.figure;
      you.seat = 0;
      arms(null);
      root.rotation.set(0, you.turn, 0);
      board.hidden = true;
      sound.slides(0);
      sound.whirrs(0);
      flurry.clear();
      talk.hush();
      if (mate()) here.shore.goes();
      here.track.solid(false);
      here.track.seat.rest();
      worn?.track.seat.wear(null);
      worn = null;
      here = null;
      phase = null;
    },
    move(t, dt) {
      here.shore.life(t, dt);
      if (phase === 'ride') ride(dt);
      if (phase === 'up') rise(dt);
      else {
        const [dx, dz] = sit(dt);
        if (phase === 'ride') eye.ride(dx, dz);
      }
      look();
      flurry.move(dt, game.wind);
    },
    act: (verb) => phase !== 'set' && phase !== 'up' && phase !== 'ride' && DO[verb]?.(),
    press: (x) => points(x),
    drag: (_dx, _dy, x) => points(x),
    hover(x) {
      if (x !== null) points(x);
      else if (hand.by === 'pointer') hand.by = null;
    },
    /** A finger that is gone steers no longer. */
    release() {
      if (finger && hand.by === 'pointer') hand.by = null;
    },
    enterKey() {
      const main = document.querySelector('#act .main-button');
      main?.click();
      return Boolean(main);
    },
    key(letter) {
      const plain = letter === 'escape' && document.querySelector('#act .plain-button');
      if (!plain) return false;
      plain.click();
      return true;
    },
    resize: look,
  };
}
