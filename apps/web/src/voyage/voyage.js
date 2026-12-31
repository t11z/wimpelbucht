/*
 * Out at sea, as a chapter. The boat goes wherever somebody steers it, and everything out there has its own
 * place on the chart: other islands, a piano with a gull, rocks, and the way back home. Whoever
 * sits in the bow tells a story while the boat keeps its course. Whatever comes up over the horizon is an
 * offer, never a duty. What it brings is decided by the rules: this file shows it.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp, ease, towards, wrap } from '../actors.js';
import { gulls, whale } from '../bay.js';
import { rowOf, seatOf, steersMe } from '../game/party.js';
import { row } from '../game/pictures.js';
import { content, ME, store } from '../game/store.js';
import { tell } from '../game/tales.js';
import { callsOf, join, list, nameOf, text } from '../game/words.js';
import { isles, slip } from '../land.js';
import { art } from '../packs/art.js';
import { Atlas } from './atlas.js';
import { escaped, STAR } from './bench.js';
import { gearOf } from './boat.js';
import { Chart, lasts, SITES, toLine, WEST } from './chart.js';
import { Compass } from './compass.js';
import { herring } from './creatures.js';
import { aboardOf, thoughtsOf } from './crew.js';
import { pennantOf } from './emblems.js';
import { flotsam, marker, skerries, wake } from './flotsam.js';
import { MOORING } from './harbour.js';
import { Carried, Helm } from './helm.js';
import { Paper } from './paper.js';
import { grand, gull } from './piano.js';

/** After so many metres somebody begins to talk, and begins again. */
const TALK_AFTER = [58, 262];
/** How far one sees: beyond that everything has sunk below the edge of the world. */
const SIGHT = 132;
/** What drifts by, by its name in the rules, and what it looks like. */
const FLOATS = { bottle: 'flasche', boot: 'stiefel', box: 'kiste', wood: 'holz', umbrella: 'schirm', coconut: 'nuss' };
/** Where one gets off the boat at home. */
const JETTY = { x: -8.6, y: 0.62, z: -8.6 };
/** And whoever comes along gets off beside one. */
const MATE = { x: -7.5, y: 0.62, z: -9.15 };
/** So far away from the boat somebody in the bow gets hold of something. */
const REACH = 9;
/**
 * Around some islands one sees nothing, and only whoever has the right thing at the bow finds them. This many metres before
 * that begins all others are lost, are out of it again on the other side, have it behind them, and are seen from there.
 */
const [LOST, OUT, BEHIND, SEEN] = [12, 22, 47, 42];
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

/** "in der Bucht" at the beginning of a sentence. */
const first = (words) => words.replace(/^./, (c) => c.toUpperCase());

/**
 * home: the chapter in the bay. abroad: those on all the other islands, by their id. Whatever lives there goes on living
 * while the boat is close.
 */
export function voyage(game, { home, abroad }) {
  const { state, talk, eye, sound, actors, stage, scene, avatar, boat, tub, spots } = game;
  const { you } = actors;
  /** Where the boat is that goes in front. */
  const at = new THREE.Vector3();
  /** What stays from one journey to the next: places that were seen, the pennant, and whether the chart is known. */
  const sea = {
    get met() {
      return state.sea.met;
    },
    // Whoever sits in the boat of somebody else has no say in where to. The own pennant waits for the next journey.
    get flag() {
      return lead ? null : state.sea.flag;
    },
    set flag(flag) {
      if (!lead) state.sea.flag = flag;
    },
    get opened() {
      return state.sea.opened;
    },
    set opened(yes) {
      state.sea.opened = yes;
    },
  };

  const chart = new Chart();
  const paper = new Paper(chart, (id) => Boolean(SITES[id].charted || sea.met.includes(id)));
  const own = new Helm(at, chart);
  const carried = new Carried(at);
  let helm = own;
  /** Who steers, if it is not oneself. */
  let lead = null;
  const others = () => game.household?.others ?? null;
  /** The boat that goes in front: the own one, or the one that one travels in. */
  const ship = () => (lead && others()?.fleet.boatOf(lead)) || boat;
  /** All who are on board besides oneself. */
  const party = () => rowOf(lead ?? ME).filter((id) => id !== ME);

  /* ---------------------------------------------------------------- what there is out there */

  const foam = wake(scene);
  const birds = gulls();
  // Every small island is one of four, so four of them are modelled and stand in several places.
  const kinds = skerries();
  const piano = grand();
  const bird = gull();
  piano.raft.add(bird.root);
  bird.root.position.set(0, piano.keys, 0.46);
  piano.group.position.set(SITES.piano.x, 0, SITES.piano.z);
  piano.group.rotation.y = SITES.piano.turn;
  const giant = whale();
  const buoy = marker();
  const out = new THREE.Group();
  out.add(birds.group, piano.group, giant, buoy.group);
  out.visible = false;
  scene.add(out);
  const rocks = [];
  for (const place of chart.rocks) {
    const mesh = kinds[place.kind].mesh.clone();
    // They are too far away for anybody to see their shadows.
    mesh.traverse((o) => (o.castShadow = false));
    mesh.rotation.y = place.turn;
    mesh.visible = false;
    out.add(mesh);
    rocks.push({ ...place, mesh });
  }
  const fishes = [0, 1, 2].map(() => {
    const fish = herring();
    fish.group.scale.setScalar(1.7);
    fish.group.visible = false;
    scene.add(fish.group);
    return { ...fish, from: -9, way: null };
  });
  const above =
    (figure, more = 0) =>
    () =>
      figure.getWorldPosition(new THREE.Vector3()).add({ x: 0, y: more, z: 0 });
  talk.people.set('gull', {
    name: 'Möwe',
    voice: { pitch: 590, pace: 1.25, timbre: 'reedy' },
    actor: bird,
    head: above(bird.root, bird.height),
  });

  /* ---------------------------------------------------------------- the state of a journey */

  /** Whoever one looks at on board: a resident with stories to tell, or another player, or null for nobody. */
  let who = null;
  /** What they say on the way. Another player says something else, or nothing. */
  let says = null;
  const resident = () => Boolean(says);
  /** Their figure. Whoever is alone out there has only themselves. */
  const mate = () => actors[who] ?? others()?.actorOf(who) ?? you;
  let view = 'behind';
  let things = [];
  let tests = [];
  let puffAt = 0;
  let fishAt = 9;
  let dive = -99;
  /** A question at the lower edge of the picture: its buttons, and what is called with the answer. */
  let offer = null;
  /** Where the camera was when it began to go round the boat. */
  let swing = null;
  /** How far somebody has turned the view away from the course, and when that was. holds: it does not turn back by itself. */
  const glance = { yaw: 0, pitch: 0, from: -99, holds: false };
  const turning = () => game.clock - glance.from < 0.4;
  /** What somebody pointed at and is now being steered to, and whether the boat was on its way to the pennant. */
  let chase = null;
  let detour = false;
  let trip = {};
  /** What somebody in the bow points at, for whoever steers: { x, z, until }. And what the others have pointed at already. */
  let pointed = null;
  const seen = new Map();
  /** How far the story of this passenger has been told. It goes on, on the next journey as well. */
  let told = { chat: null, parts: new Set() };
  let track = [];

  /** The island where the boat is being made fast, or was made fast the last time. */
  let landing = null;
  /** On the day of the state visit the gull is not at home. */
  const away = () => store.self.seen.visit === store.world.day;
  /** Goes on as soon as something is true. Whoever leaves never comes back from here. */
  const until = (test) => new Promise((done) => tests.push({ test, done }));
  const far = (p) => chart.far(p, at);
  const upright = () => stage.size[0] < stage.size[1];
  /** Nobody talks, nobody lands, nothing waits for an answer. */
  const free = () => view === 'behind' && !helm.goal && !talk.bubble && !offer && !atlas.open;

  /** A remark goes by itself, and it never interrupts anybody. Not everybody has one for everything. */
  function remark(text, id = who, mood = null) {
    if (text && !talk.waiting) talk.say(id, text, { free: true, mood });
  }
  /** The same remark does not come twice on one journey. */
  function aside(what, mood = null) {
    if (trip.said.has(what) || !free()) return false;
    trip.said.add(what);
    remark(says?.[what], who, mood);
    return true;
  }
  const quiet = () => until(() => !talk.bubble);

  /** Has seen something with its own eyes, so from now on it is on the chart. */
  function meet(id) {
    if (sea.met.includes(id)) return;
    sea.met.push(id);
    game.save();
  }

  /* ---------------------------------------------------------------- finds */

  /** A place ahead on the way the boat takes by itself, or straight ahead, and a little to the side. */
  function ahead(distance, side = 0) {
    let [x, z, left] = [at.x, at.z, distance];
    let angle = helm.course;
    for (const p of helm.way ?? []) {
      const d = Math.hypot(p.x - x, p.z - z);
      angle = Math.atan2(p.x - x, p.z - z);
      if (d >= left) break;
      [x, z, left] = [p.x, p.z, left - d];
    }
    const wide = side * (upright() ? 0.72 : 1);
    return {
      x: x + Math.sin(angle) * left + Math.cos(angle) * wide,
      z: z + Math.cos(angle) * left - Math.sin(angle) * wide,
    };
  }
  /** find: one of those that the rules have put into the sea for this journey. */
  function float(find, distance, side) {
    const { x, z } = ahead(distance, side);
    if (chart.clear(x, z) < 5) return false;
    adrift(find, x, z);
    return true;
  }
  function adrift(find, x, z) {
    const thing = flotsam(FLOATS[find]);
    thing.group.position.set(x, 0, z);
    thing.group.rotation.y = 0.5;
    scene.add(thing.group);
    things.push({ ...thing, find, x, z, taken: null, by: null });
  }
  function drop(thing) {
    thing.group.removeFromParent();
    thing.group.traverse((o) => o.geometry?.dispose());
    things = things.filter((other) => other !== thing);
    // Whatever nobody has picked up drifts by once more.
    if (thing.taken === null && !trip.adrift.includes(thing.find)) trip.adrift.push(thing.find);
    if (chase === thing) resume();
  }
  /** Back on the way to the pennant after a small detour. */
  function resume() {
    chase = null;
    if (detour) sailThere();
    detour = false;
  }
  function toast(html, seconds) {
    const box = document.createElement('div');
    box.className = 'find';
    box.innerHTML = html;
    document.getElementById('signs').replaceChildren(box);
    game.wait(seconds).then(() => {
      box.classList.add('is-gone');
      setTimeout(() => box.remove(), 450);
    });
  }
  function take(thing) {
    // Somebody else may have been faster. Then it is on board already.
    if (!store.act({ do: 'catch', find: thing.find }).ok) thing.taken ??= game.clock;
  }
  /** by: who has pulled it out of the water. Everybody on board has something from it. */
  function caught(find, news, by) {
    trip.found += 1;
    const thing = things.find((one) => one.find === find && one.taken === null);
    if (thing) {
      Object.assign(thing, { taken: game.clock, by });
      thing.sign.visible = false;
      if (chase === thing) resume();
      game.splash.at(thing.x, thing.z, 0.9);
    }
    [1, 1.26, 1.5].forEach((f, i) => sound.bell(587.3 * f, i * 0.08, 0.05));
    you.feel('happy', 2.5);
    if (by === ME) you.hop(1);
    const mine = news.some(({ who: whose = by }) => whose === ME);
    const { stars = 0, gives, ...rest } = content.sea.finds.find(({ id }) => id === find);
    const { name, note } = text(rest);
    const gain = !mine ? '' : `<em>${stars ? `+${stars}${STAR}` : row(gives, { plus: '+' })}</em>`;
    toast(
      `${gain}<span><b>${escaped(name)}</b>${escaped(mine ? note : 'Du hast heute schon genug gefunden. Den hier bekommen die anderen.')}</span>`,
      5.5,
    );
    const line = says?.find[(trip.found - 1) % says.find.length];
    game.wait(1.7).then(() => remark(line));
  }
  /** Things drift by, one after the other. The longer somebody is out, the longer it takes until the next one. */
  function drift() {
    if (lead || !trip.adrift.length || things.length || helm.sailed < trip.nextFind || !free() || helm.speed < 1.5)
      return;
    if (far(SITES.piano) < 70 && !trip.piano && !away()) return;
    const side = (trip.floated % 2 ? -1 : 1) * (4.2 + (trip.floated % 3) * 0.5);
    if (!float(trip.adrift[0], 47, side)) {
      trip.nextFind = helm.sailed + 15;
      return;
    }
    trip.adrift.shift();
    trip.floated += 1;
    trip.nextFind = helm.sailed + 47 + (trip.floated < 3 ? 110 : 190);
  }

  /* ---------------------------------------------------------------- the boat */

  own.tell = (what, target) => {
    if (what === 'shore') {
      sound.tone(150, { to: 90, seconds: 0.14, level: 0.09 });
      game.splash.at(at.x + Math.sin(helm.heading) * 1.6, at.z + Math.cos(helm.heading) * 1.6, 0.8);
      aside('shore', 'amazed');
      if (!helm.sails) showSails();
    } else if (what === 'there' && !target.berth) {
      // The pennant has done its duty.
      setFlag(null);
      sound.bell(784, 0, 0.05);
      sound.bell(1046.5, 0.14, 0.05);
      you.hop(1);
      showSails();
      aside('there', 'happy');
    }
  };
  /** How much the boat hurries: in a talk it dawdles before whatever is still to come. */
  function patience() {
    if (view !== 'talk') return 1;
    let room = 99;
    if (!trip.piano) room = Math.min(room, far(SITES.piano) - 50);
    if (helm.target?.berth) room = Math.min(room, helm.left - 40);
    else room = Math.min(room, chart.clear(at.x + Math.sin(helm.heading) * 8, at.z + Math.cos(helm.heading) * 8) - 6);
    return clamp(room / 24, 0.06, 1);
  }
  function steers(dt) {
    const { keys } = game;
    const hand = view === 'behind' && !atlas.open;
    if (chase) own.steer(Math.atan2(chase.x - at.x, chase.z - at.z));
    const before = own.sails;
    const moved = own.move(dt, { keys, hand, talk: view === 'talk', pace: patience() });
    if (hand && keys.size) {
      chase = null;
      detour = false;
      game.hint();
    }
    if (before !== own.sails) showSails();
    return moved;
  }
  function navigate(dt) {
    const there = lead && (others()?.fleet.where(lead) ?? { x: at.x, z: at.z, turn: carried.heading });
    eye.ride(...(there ? carried.move(dt, there) : steers(dt)));
    around();
    const last = track.at(-1);
    if (!last || far({ x: last[0], z: last[1] }) > 8) track.push([at.x, at.z]);
    if (track.length > 700) track.shift();
  }

  /** Whoever sails over an edge of the chart comes in again at the opposite one, with everything around them. */
  function around() {
    const [dx, dz] = chart.slip(at.x, at.z);
    if (!dx && !dz) return;
    helm.shift(dx, dz);
    others()?.fleet.shift(dx, dz);
    eye.shift(dx, dz);
    foam.shift(dx, dz);
    game.splash.shift(dx, dz);
    for (const thing of things) {
      thing.x += dx;
      thing.z += dz;
      thing.group.position.x += dx;
      thing.group.position.z += dz;
    }
    for (const { way } of fishes)
      for (const p of way ? [way.from, way.to] : []) {
        p.x += dx;
        p.z += dz;
      }
    giant.position.x += dx;
    giant.position.z += dz;
    slip.value.x -= dx;
    slip.value.y -= dz;
    trip.rounds.x -= Math.sign(dx);
    trip.rounds.z -= Math.sign(dz);
  }
  /** Foam at the bow and behind the stern. */
  function churn(t) {
    const { speed, heading } = helm;
    if (speed < 0.7 || t < puffAt) return;
    puffAt = t + 0.3 / speed;
    const { half, length } = ship().plan;
    const [s, c] = [Math.sin(heading), Math.cos(heading)];
    const put = (x, z, away, size, life) =>
      foam.drop(t, at.x + x * c + z * s, at.z - x * s + z * c, { dx: away * c, dz: -away * s, size, life });
    const much = 0.55 + speed / 9;
    for (const side of [-1, 1]) {
      put(
        side * half * (0.5 + Math.random() * 0.2),
        -length * 0.44,
        side * (0.2 + Math.random() * 0.12),
        (0.12 + Math.random() * 0.2) * much,
        2.2 + Math.random() * 0.6,
      );
      put(
        side * half * 0.8,
        length * 0.3,
        side * (0.6 + Math.random() * 0.3),
        (0.09 + Math.random() * 0.1) * much,
        0.8 + Math.random() * 0.4,
      );
    }
    put(
      (Math.random() - 0.5) * half * 1.1,
      -length * 0.5,
      0,
      (0.12 + Math.random() * 0.2) * much,
      1.2 + Math.random() * 0.5,
    );
  }

  /* ---------------------------------------------------------------- fish, whale, rocks */

  function leap(from, to, high = 1.5, seconds = 1.05) {
    const fish = fishes.find((f) => !f.way);
    if (!fish) return;
    Object.assign(fish, { from: game.clock, way: { from, to, high, seconds } });
    fish.group.visible = true;
    game.splash.at(from.x, from.z, 0.6);
  }
  function moveFishes(t) {
    if (t > fishAt && helm.speed > 2) {
      fishAt = t + 7 + Math.random() * 8;
      // They jump beside the boat and in the same direction.
      const [s, c] = [Math.sin(helm.heading), Math.cos(helm.heading)];
      const beside = (on, side) => ({ x: at.x + s * on + c * side, z: at.z + c * on - s * side });
      const [on, side] = [4 + Math.random() * 5, 3.4 + Math.random() * 4];
      if (chart.clear(beside(on, side).x, beside(on, side).z) < 5) return;
      leap(beside(on, side), beside(on + 3.2, side + 0.6));
      if (Math.random() < 0.5)
        game.wait(0.28).then(() => leap(beside(on - 0.9, side + 0.9), beside(on + 2.2, side + 1.5), 1.2));
    }
    for (const fish of fishes) {
      if (!fish.way) continue;
      const { from, to, high, seconds } = fish.way;
      const k = (t - fish.from) / seconds;
      if (k >= 1) {
        fish.way = null;
        fish.group.visible = false;
        game.splash.at(to.x, to.z, 0.55);
        sound.tone(760, { to: 210, seconds: 0.12, level: 0.02 });
        continue;
      }
      fish.group.position.set(
        from.x + (to.x - from.x) * k,
        -0.15 + 4 * high * k * (1 - k),
        from.z + (to.z - from.z) * k,
      );
      const run = Math.hypot(to.x - from.x, to.z - from.z);
      fish.group.rotation.set(
        -Math.atan2(4 * high * (1 - 2 * k), run),
        Math.atan2(to.x - from.x, to.z - from.z),
        0,
        'YXZ',
      );
      fish.flap(t, 0.8);
    }
  }
  function moveWhale(t) {
    const k = t - dive;
    giant.visible = k >= 0 && k < 5.2;
    if (!giant.visible) return;
    const up = smooth(0, 1.1, k) * (1 - smooth(3.9, 5.2, k));
    giant.position.y = -3.4 + 3.1 * up + 0.08 * Math.sin(t * 1.6);
    giant.rotation.z = 0.24 * (1 - up);
    const { spout } = giant.userData;
    const jet = smooth(1.1, 1.4, k) * (1 - smooth(2.7, 3.1, k));
    spout.visible = jet > 0.02;
    spout.scale.set(1, Math.max(0.01, jet * (1 + 0.08 * Math.sin(t * 21))), 1);
  }

  /** Only a few places at a time make foam and shallows, so the nearest ones do. */
  function shallows() {
    const near = [];
    for (const rock of rocks) {
      const { x, z } = chart.near(rock, at);
      const d = Math.hypot(x - at.x, z - at.z);
      rock.mesh.visible = d < SIGHT;
      if (!rock.mesh.visible) continue;
      rock.mesh.position.set(x, 0, z);
      near.push([d - rock.r, { x, z, r: rock.r }]);
    }
    for (const { land } of abroad.values())
      if (land.visible) for (const round of land.foam) near.push([far(round) - round.r, round]);
    near.sort((a, b) => a[0] - b[0]);
    for (const [n, place] of isles.value.entries()) {
      const found = near[n]?.[1];
      if (found) place.set(found.x, found.z, found.r);
      else place.set(0, 9999, 0);
    }
  }

  /* ---------------------------------------------------------------- where one looks */

  /** The outline of somebody as four points, as wide as they are from where the camera stands. */
  const body = ({ at: p, figure }, low = 0.1) => {
    const [c, s] = [Math.cos(eye.want.yaw), Math.sin(eye.want.yaw)];
    const side = (w, y) => [p.x + w * c, p.y + y, p.z - w * s];
    return [side(-0.42, low), side(0.42, low), side(-0.3, figure.height), side(0.3, figure.height)];
  };
  /** In a talk one looks at the boat from the side on which the sun shines. */
  let side = 1;
  const abeam = (s) => helm.heading + s * (Math.PI / 2 + 0.2);
  /** Something worth seeing: the view turns until it is in the picture, unless somebody is looking around. */
  let thing = null;
  const show = (x, z, seconds = 1e9) => (thing = { x, z, until: game.clock + seconds });
  function towardsThing(axis, upright) {
    if (!thing || game.clock > thing.until || Math.abs(glance.yaw) > 0.1) return 0;
    const a = wrap(Math.atan2(thing.x - at.x, thing.z - at.z) - axis);
    return Math.abs(a) > 2.2 ? 0 : a - clamp(a, upright ? -0.12 : -0.36, 0.36);
  }
  function look(now = false) {
    const [w, h] = stage.size;
    const upright = w < h;
    const flat = h < 520;
    const small = w < 700;
    const wide = small ? 14 : 40;
    // In a talk there must be room for the bubble above and for the answers below. On a flat screen
    // the answers stand at the right.
    const margins = flat ? [134, 62, 12] : [small ? 196 : 212, wide, small ? 214 : 200];
    const beside = flat ? Math.min(380, w * 0.46) : 0;
    const high = new THREE.Vector3(at.x, 1.5, at.z);
    const other = mate();
    // Whoever reads on while the boat sails away from there looks at the boat again.
    const shot = view === 'piano' && far(SITES.piano) > 14 ? 'behind' : view;
    if (shot === 'leave' || shot === 'home') {
      // A look back at the bay: the boat in front, the village on its hill beside it. In an upright
      // picture the village stands above the boat, so the camera goes higher.
      const points = [
        ...body(you),
        ...body(other),
        [at.x, 5.4, at.z],
        [at.x - 3.2, 0, at.z],
        ...(upright
          ? [
              [7, 10.5, -31.4],
              [15, 13, -36],
            ]
          : [[37, 13, -32.6]]),
      ];
      const room = flat ? [28, 30, 24] : [upright ? 130 : 100, small ? 16 : 60, upright ? 170 : 80];
      eye.show(points, new THREE.Vector3(at.x + 3, 2.6, at.z - 1), {
        yaw: upright ? -0.66 : -0.48,
        pitch: upright ? 0.27 : 0.09,
        margins: room,
        nearest: 13,
        pace: shot === 'home' ? 1.1 : 1.7,
      });
    } else if (shot === 'behind') {
      const { heading } = helm;
      const towed = party().length;
      // Whoever stands in one of the boats behind looks over that one, and everybody else a little ahead of the first.
      const mine = sat && sat.boat !== sat.lead ? others()?.fleet.where(sat.boat) : null;
      if (mine) high.set(mine.x, high.y, mine.z);
      const front = (upright ? 2.4 : 3) - (mine ? 0 : 1.3 * towed);
      high.x += Math.sin(heading) * front;
      high.z += Math.cos(heading) * front;
      // An upright picture is narrow. There the boat keeps to the right, and the course to the left of it.
      const next = {
        yaw:
          heading +
          Math.PI -
          (upright ? 0.2 : 0.24) +
          glance.yaw +
          towardsThing(heading - (upright ? 0.2 : 0.24), upright),
        // The boats that are towed belong into the picture as well.
        pitch: clamp((upright ? 0.33 : 0.27) + 0.06 * towed + glance.pitch, 0.1, 1.05),
        dist: (upright ? 15.5 : 13.6) + 3.2 * towed,
        frame: upright ? [-w * (small ? 0.3 : 0.4), -70] : [0, 10],
        pace: turning() ? 11 : 2,
      };
      if (swing) {
        // Once around the boat, slowly at both ends, so that nobody loses sight of where they are.
        const k = smooth(0, 3.6, game.clock - swing.at);
        const mix = (a, b) => a + (b - a) * k;
        next.yaw = swing.yaw + wrap(next.yaw - swing.yaw) * k;
        for (const what of ['pitch', 'dist']) next[what] = mix(swing[what], next[what]);
        next.frame = next.frame.map((v, n) => mix(swing.frame[n], v));
        next.pace = 14;
        high.lerpVectors(new THREE.Vector3(at.x, 0, at.z).add(swing.off), high, k);
        if (k >= 1) swing = null;
      }
      eye.stand(high, next);
    } else if (shot === 'talk') {
      eye.show(
        [...body(you), ...body(other)],
        new THREE.Vector3((you.at.x + other.at.x) / 2, 1.2, (you.at.z + other.at.z) / 2),
        { yaw: abeam(side), pitch: 0.07, margins, beside, nearest: 4.2, pace: 2.3 },
      );
    } else if (shot === 'piano') {
      const p = piano.group.position;
      const points = [
        [p.x - 1.5, 0.1, p.z],
        [p.x - 1.1, 1.9, p.z],
        [p.x + 0.8, 2, p.z],
        [p.x, 0.2, p.z + 0.7],
        ...body(other, 0.4),
      ];
      if (!upright && !flat) points.push(...body(you, 0.3));
      eye.show(points, new THREE.Vector3((p.x + at.x) / 2, 1.1, p.z + 0.4), {
        yaw: 0.16,
        pitch: 0.1,
        margins,
        beside,
        nearest: 4.6,
        pace: 1.9,
      });
    } else {
      // Whoever lives there, with the boat that comes alongside.
      const { points, look: spot, ...from } = landing.arrival(upright);
      eye.show([...points, ...body(you, 0.2), ...(upright || flat ? [] : body(other, 0.2))], spot, {
        ...from,
        margins: [flat ? 40 : 110, wide, flat ? 24 : 90],
        pace: 1.7,
      });
    }
    if (now) eye.jump();
  }
  /** Whoever has looked around looks ahead again after a while, but not as long as the boat lies still. */
  function settle(dt) {
    if (glance.holds || helm.speed < 0.6 || game.clock - glance.from < 2.4) return;
    const k = 1 - ease(1.7, dt);
    glance.yaw *= k;
    glance.pitch *= k;
  }

  /* ---------------------------------------------------------------- who does what on board */

  /** Where one sits oneself: { boat, place }. Whoever has just landed still sits there for a moment. */
  let sat = null;
  /** Where somebody stands on board. Alone out there the own boat is the only one. */
  const seat = (id, place) => {
    const taken = id === 'you' || id === ME ? sat : seatOf(id);
    return (taken && others()?.fleet.place(taken)) ?? boat.seat(place);
  };
  function people(dt) {
    const cam = eye.want.yaw;
    const other = mate();
    // Whoever travels in one of the boats behind looks where that one goes.
    const heading = lead ? (others()?.fleet.turnOf(seatOf(ME)?.boat ?? lead) ?? helm.heading) : helm.heading;
    const put = (id) => {
      const p = spots.at(id);
      actors[id].at.set(p.x, p.y + (id === 'fluffi' ? 0.05 : 0), p.z);
      if (id === 'fluffi') tub.position.copy(p);
    };
    put('you');
    if (resident()) put(who);
    const eyes = (a) => ({ x: a.at.x, y: a.at.y + a.figure.height * 0.74, z: a.at.z });
    /** Turned to somebody, but never quite away from the reader. */
    const half = (a, b, share) => {
      const angle = towards(a.at, b);
      return angle + wrap(cam - angle) * share;
    };
    let [mine, theirs, lookMine, lookTheirs] = [heading, heading, null, null];
    if (view === 'behind') {
      const near = things.filter((t) => !t.taken).sort((a, b) => far(a) - far(b))[0];
      const target =
        far(SITES.piano) < 60
          ? { x: SITES.piano.x, y: 1, z: SITES.piano.z }
          : near && far(near) < 30
            ? { x: near.x, y: 0.4, z: near.z }
            : giant.visible
              ? { x: giant.position.x, y: 1, z: giant.position.z }
              : inSight(100);
      // Nobody turns their head all the way round.
      const ahead =
        target && Math.abs(wrap(Math.atan2(target.x - at.x, target.z - at.z) - heading)) < 1.9 ? target : null;
      [lookMine, lookTheirs] = [ahead, ahead];
      // Somebody shows whoever steers where to go.
      if (pointed && game.clock < pointed.until) lookMine = { x: pointed.x, y: 0.4, z: pointed.z };
      if (talk.bubble?.id === who) {
        theirs = half(other, you.at, 0.5);
        lookTheirs = eyes(you);
      }
    } else if (view === 'talk') {
      [mine, theirs] = [cam - 0.6 * side, cam + 0.6 * side];
      [lookMine, lookTheirs] = [eyes(other), eyes(you)];
    } else if (view === 'piano') {
      const p = bird.root.getWorldPosition(new THREE.Vector3());
      const target = { x: p.x, y: p.y + 0.7, z: p.z };
      [mine, theirs] = [half(you, p, 0.38), half(other, p, 0.42)];
      [lookMine, lookTheirs] = [target, target];
    } else if (view === 'home') {
      const mates = { x: 1.5, y: 1.8, z: -10 };
      [mine, theirs] = [half(you, mates, 0.45), half(other, mates, 0.45)];
      [lookMine, lookTheirs] = [mates, mates];
    } else if (view !== 'leave') {
      const face = landing.greeter();
      [mine, theirs] = [half(you, face, 0.36), half(other, face, 0.42)];
      [lookMine, lookTheirs] = [face, face];
    }
    you.update(dt, { look: lookMine, face: mine, wind: game.wind });
    // The other players move by themselves.
    if (resident()) other.update(dt, { look: lookTheirs, face: theirs, wind: game.wind });
    // Those who stay behind wave until the boat is small. Then they go wherever they are today.
    if (trip.behind && far(SITES.home.berth) > 64) settleHome();
    for (const id of trip.behind ?? []) {
      put(id);
      actors[id].update(dt, { look: { x: at.x, y: 1.5, z: at.z }, face: towards(actors[id].at, at), wind: game.wind });
    }
    if (who === 'fluffi') tub.visible = true;
  }

  /** Everybody of the bay is where they are today, and whoever sails along is not among them. */
  function settleHome() {
    trip.behind = null;
    home.folk.refresh();
    if (resident()) actors[who].figure.root.visible = true;
    if (who !== 'fluffi') tub.visible = false;
  }

  /* ---------------------------------------------------------------- the piano */

  const key = (hz, level = 0.09, at_ = 0) => {
    sound.tone(hz, { at: at_, seconds: 1.5, level, type: 'triangle' });
    sound.tone(hz * 2, { at: at_, seconds: 0.7, level: level * 0.3 });
    sound.tone(hz * 3, { at: at_, seconds: 0.35, level: level * 0.12 });
  };
  /** The song has one note so far. From afar it is all one hears. */
  let songAt = 0;
  function practise(t) {
    if (view === 'piano' || t < songAt) return;
    const d = far(piano.group.position);
    songAt = t + [0.5, 0.5, 1.4][Math.floor(t * 2) % 3];
    if (d > 74) return;
    key(659.3, 0.06 * (1 - d / 80));
    piano.sing(t, 0.15);
    bird.hopTo(0.15);
  }
  const PLAYED = {
    async plink() {
      bird.hopTo(0.15);
      await game.wait(0.3);
      key(659.3);
      piano.sing(game.clock, 0.15);
      await game.wait(0.45);
    },
    async low() {
      bird.hopTo(-1);
      await game.wait(0.32);
      key(98, 0.16);
      key(147, 0.07);
      piano.sing(game.clock, -1);
      await game.wait(0.9);
      const p = piano.group.position;
      giant.position.set(p.x - 1.6, -3, p.z - 9);
      giant.rotation.y = 0.32;
      dive = game.clock;
      game.splash.at(p.x - 0.2, p.z - 7.6, 3);
      await game.wait(1.1);
      sound.tone(118, { to: 176, seconds: 0.9, level: 0.12 });
      sound.tone(176, { to: 131, at: 0.85, seconds: 1, level: 0.1 });
      you.feel('amazed', 3);
      mate().feel('amazed', 3);
      await game.wait(0.7);
    },
    async high() {
      bird.hopTo(1);
      await game.wait(0.32);
      key(2093, 0.05);
      piano.sing(game.clock, 1);
      await game.wait(0.5);
      const p = piano.group.position;
      for (const [i, [x, z]] of [
        [-2.6, 1.9],
        [1.7, 2.2],
        [-0.4, -3.2],
      ].entries()) {
        leap({ x: p.x + x, z: p.z + z }, { x: p.x + x + 1.9, z: p.z + z + 0.3 }, 1.6 + i * 0.3);
        await game.wait(0.22);
      }
      mate().feel('amazed', 2.5);
      await game.wait(0.5);
    },
    async cluster() {
      bird.hopTo(0);
      await game.wait(0.32);
      [261.6, 329.6, 392, 493.9, 587.3].forEach((hz, i) => key(hz, 0.07, i * 0.012));
      for (let i = 0; i < 5; i += 1) piano.sing(game.clock + i * 0.05, (i - 2) / 2);
      bird.feel('amazed', 3);
      you.hop(1);
      await game.wait(0.9);
    },
  };

  /* ---------------------------------------------------------------- where to */

  /** The nearest island that is no further away than this, as something to look at. */
  function inSight(metres) {
    const [id] = [...abroad.keys()]
      .filter((one) => far(SITES[one]) < metres && !veiled.has(one))
      .sort((a, b) => far(SITES[a]) - far(SITES[b]));
    return id ? { x: SITES[id].x, y: abroad.get(id).land.tall * 0.4, z: SITES[id].z } : null;
  }
  const flagSpot = () => (sea.flag?.site ? SITES[sea.flag.site] : sea.flag);
  /** Has somebody been there already? Only then a journey can be shortened. */
  const reached = (id) => id === 'home' || store.me.routes.includes(id) || (id === 'piano' && sea.met.includes(id));
  function setFlag(flag) {
    sea.flag = flag;
    game.save();
    buoy.group.visible = Boolean(flag) && !flag.site;
    if (buoy.group.visible) buoy.set(pennantOf(state.flag));
  }
  /** The boat makes its way to the pennant by itself. */
  function sailThere(over = []) {
    const spot = flagSpot();
    if (!spot || lead) return;
    chase = null;
    detour = false;
    glance.from = -99;
    helm.follow(sea.flag.site === 'piano' ? ALONGSIDE : spot, over);
    trip.offered = helm.sailed;
    showSails();
  }
  /** What one has seen before does not have to be seen again: most of the way is over at once. */
  function shortcut() {
    const spot = sea.flag?.site ? SITES[sea.flag.site] : null;
    if (!spot || !reached(sea.flag.site)) return;
    sailThere();
    const rest = helm.left - 84;
    if (rest < 30) return;
    trip.short = true;
    wash();
    [392, 523.3, 659.3].forEach((hz, i) =>
      sound.tone(hz, { at: i * 0.12, seconds: 0.3, level: 0.04, type: 'triangle' }),
    );
    game.wait(0.45).then(() => {
      let left = rest;
      while (helm.way?.length && left > 0) {
        const [next] = helm.way;
        const d = Math.hypot(next.x - at.x, next.z - at.z);
        const step = Math.min(d, left, 60);
        helm.heading = helm.course = Math.atan2(next.x - at.x, next.z - at.z);
        at.x += Math.sin(helm.heading) * step;
        at.z += Math.cos(helm.heading) * step;
        left -= step;
        if (step === d && helm.way.length > 1) helm.way.shift();
        around();
        track.push([at.x, at.z]);
      }
      helm.sailed += rest;
      // The time that would have gone by is gone.
      trip.time += rest / 5.2;
      for (const thing of [...things]) drop(thing);
      trip.nextFind = helm.sailed + 40;
      look(true);
    });
  }

  const sailButton = document.getElementById('sails');
  function showSails() {
    sailButton.setAttribute('aria-pressed', String(helm.sails));
    sailButton.title = helm.sails ? 'Segel einholen' : 'Segel setzen';
    sailButton.setAttribute('aria-label', sailButton.title);
  }
  function turnSails() {
    if (view !== 'behind' || helm.goal || atlas.open || lead) return;
    helm.sails = !helm.sails;
    showSails();
    sound.tone(helm.sails ? 260 : 420, { to: helm.sails ? 430 : 240, seconds: 0.22, level: 0.05, type: 'triangle' });
    if (!helm.sails && chart.clear(at.x, at.z) > 12) game.wait(1.6).then(() => !helm.sails && aside('stop', 'caring'));
  }
  sailButton.addEventListener('click', turnSails);

  const atlas = new Atlas(document.getElementById('atlas'), {
    chart,
    paper,
    sound,
    see: () => ({
      at,
      heading: helm.heading,
      flag: sea.flag,
      track,
      emblem: state.flag,
      reached,
      steered: lead && nameOf(lead),
    }),
    plant: setFlag,
    sail: () => sailThere(),
    skip: shortcut,
    shut: () => stage.canvas.focus({ preventScroll: true }),
  });
  const dial = document.getElementById('compass');
  const compass = new Compass(dial, { chart, paper });
  function openAtlas() {
    if (view !== 'behind' || atlas.open || helm.goal) return;
    game.hint();
    game.keys.clear();
    sea.opened = true;
    atlas.show();
  }
  dial.addEventListener('click', openAtlas);
  /** What the compass points at: always home, whatever is on the chart, and above all the pennant. */
  function bearings() {
    const spot = flagSpot();
    const site = sea.flag ? sea.flag.site : 'home';
    const marks = Object.keys(SITES)
      .filter((id) => paper.met(id))
      .map((id) => {
        return { id, ...chart.near(id === 'home' ? SITES.home.berth : SITES[id], at), main: id === site };
      });
    if (spot && !sea.flag.site) marks.push({ id: 'flag', ...chart.near(spot, at), main: true, emblem: state.flag });
    const main = marks.find((m) => m.main);
    const metres = helm.way && sea.flag ? helm.left : far(main);
    compass.draw({
      at,
      heading: helm.heading,
      up: eye.now.yaw + Math.PI,
      marks,
      name: sea.flag ? (site ? SITES[site].name : 'Dein Wimpel') : 'Nach Hause',
      time: lasts(metres),
      track,
    });
  }

  /* ---------------------------------------------------------------- what one can do right now */

  /** A story somebody would like to tell as soon as there is a moment for it. */
  let wish = null;
  let asked = false;
  let shown = '';
  /** Does the boat head for where it has cast off a moment ago? */
  function comesBack() {
    const { x, z } = chart.near(SITES[trip.away].berth, at);
    return helm.sailed > 14 && Math.cos(Math.atan2(x - at.x, z - at.z) - helm.heading) > 0.6;
  }
  /** A harbour close by that nobody is making for yet. Whoever has just left is not asked to come back. */
  function port() {
    if (helm.way || helm.goal) return null;
    for (const id of ['home', ...abroad.keys()])
      if ((trip.away === null || trip.away !== id) && !veiled.has(id))
        if (far(SITES[id].berth) < 26 || far(SITES[id].roads) < 9) return id;
    return null;
  }
  function chances() {
    if (view !== 'behind' || helm.goal || swing) return [];
    if (offer) return offer.buttons;
    if (busy) return [];
    if (lead) return [...(lies() ? [['gull', 'Mit der Möwe reden', true]] : []), ['own', 'Ins eigene Boot steigen']];
    const list = [];
    const harbour = port();
    if (harbour)
      list.push([
        `land:${harbour}`,
        harbour === 'home' ? 'Zu Hause anlegen' : `${first(callsOf(harbour).in)} anlegen`,
        true,
      ]);
    else if (wish && !helm.way && !asked && open())
      list.push(['listen', `${talk.people.get(who).name} erzählen lassen`, true]);
    if (sea.flag && !helm.way && sea.flag.site !== harbour) list.push(['follow', 'Zum Wimpel', !list.length]);
    // Whoever knows a place already need not look for it on the chart.
    if (!sea.flag && !helm.way && !harbour && helm.sailed < 90) {
      const known = [...abroad.keys()].filter((id) => id !== trip.from && reached(id) && !hopeless(id));
      const ways = known.map((id) => [`course:${id}`, first(callsOf(id).to)]);
      if (trip.from !== 'bay') ways.unshift(['course:home', 'Nach Hause']);
      list.push(...ways.map((way, n) => [...way, !n]));
    }
    if (helm.way && sea.flag?.site && reached(sea.flag.site) && helm.left > 130 && helm.sailed - trip.offered < 70)
      list.push(['short', 'Abkürzen']);
    return list;
  }
  function buttons() {
    const html = chances()
      .map(
        ([verb, label, main]) =>
          `<button type="button" class="${main ? 'main' : 'plain'}-button" data-do="${verb}">${escaped(label)}</button>`,
      )
      .join('');
    if (html === shown) return;
    shown = html;
    game.deed(html, { middle: true });
  }
  /** Far enough from everything for a longer talk. Whoever has cut the way short wants to get there. */
  const open = () =>
    !(trip.short && helm.way) &&
    chart.clear(at.x, at.z) > 20 &&
    !(far(SITES.piano) < 68 && !trip.piano && !away()) &&
    (!helm.way || helm.left > 74) &&
    !things.some((t) => !t.taken && far(t) < 34);
  /** Asks something with buttons and waits for the answer, or until the boat has decided by itself. */
  async function ask(options, test) {
    const picked = await Promise.race([
      new Promise((done) => (offer = { buttons: options, choose: done })),
      until(() => test() !== null).then(test),
    ]);
    offer = null;
    return picked;
  }

  /** Lies alongside the piano, with a gull that has not said anything yet. Seen from another page a boat never lies quite still. */
  const lies = () =>
    helm.speed < (lead ? 1 : 0.3) &&
    far(SITES.piano) < 8 &&
    !away() &&
    !store.me.voyage?.met.includes('gull') &&
    !trip.over;

  /* ---------------------------------------------------------------- the others on board */

  /** Who of them is still talking to the gull. */
  const talking = () => party().filter((id) => others()?.all.get(id)?.here?.does === 'talk');
  /** Shows whoever steers something out there. */
  function point({ x, z }) {
    pointed = { x, z, until: game.clock + 4 };
    rings(x, z);
  }
  /** Circles on the water, where somebody points. */
  async function rings(x, z) {
    sound.tone(520, { to: 660, seconds: 0.07, level: 0.03 });
    for (let n = 0; n < 3; n += 1) {
      game.splash.at(x, z, 1.5);
      await game.wait(0.75);
    }
  }
  /** What the others on board point at. */
  function points() {
    for (const id of party()) {
      const sees = others()?.all.get(id)?.here?.sees;
      const sign = sees?.what === 'there' ? `${sees.x} ${sees.z}` : null;
      if (sign && seen.get(id) !== sign && view === 'behind') {
        const { x, z } = chart.near(sees, at);
        rings(x, z);
        show(x, z, 3);
        game.hint(`${nameOf(id)} zeigt dorthin.`, 4);
      }
      seen.set(id, sign);
    }
  }
  /** The sea is the same for everybody on board: what floats there comes from the page of whoever steers. */
  function watch() {
    const { here } = others()?.all.get(lead) ?? {};
    const { what = null, ...spot } = (here?.where === 'sea' && here.sees) || {};
    for (const one of [...things]) if (one.taken === null && one.find !== what) drop(one);
    if (!what) return;
    const { x, z } = chart.near(spot, at);
    if (Object.hasOwn(FLOATS, what)) {
      if (!things.some(({ find }) => find === what)) adrift(what, x, z);
    } else if (what === 'whale' && game.clock - dive > 9) surface(x, z);
  }
  /** Somebody has got on board, or has left. */
  function company() {
    const { voyage: on } = store.me;
    if (!on) return;
    const next = lead ?? on.crew ?? party()[0] ?? null;
    if (next === who) return;
    who = next;
    says = who && aboardOf(who);
    if (resident()) spots.put(who, () => seat(who, 1));
  }
  /** Gets to another place on board, in one leap. */
  function change() {
    const now = store.me.voyage && seatOf(ME);
    if (!now || (now.boat === sat?.boat && now.place === sat.place)) return;
    const stood = sat;
    sat = now;
    trip.n = rowOf(now.lead).indexOf(ME);
    if (stood) spots.leap('you', () => seat('you', 0), { high: 1.2, seconds: 0.72 });
    else spots.put('you', () => seat('you', 0));
  }

  /* ---------------------------------------------------------------- the story */

  /** While something is going on, nothing else begins. */
  let busy = false;
  /** Waits for its turn, and takes it. */
  async function turn(test) {
    do await until(() => !busy && free() && test());
    while (busy);
    busy = true;
  }
  const telling = (on) => document.body.classList.toggle('is-telling', on);

  /** One part of the story that the passenger has to tell. */
  async function chat(story, part) {
    await quiet();
    side = Math.abs(wrap(abeam(1) + 0.9)) <= Math.abs(wrap(abeam(-1) + 0.9)) ? 1 : -1;
    view = 'talk';
    telling(true);
    game.hint();
    await game.wait(1.1);
    await tell(game, {
      talk: story.talks[part],
      lines: text(story).lines,
      key: part,
      who,
      async before({ cue }) {
        if (cue !== 'flash') return;
        // Pixel takes the only picture it has room for.
        const box = document.createElement('div');
        box.className = 'flash';
        document.querySelector('.bay').append(box);
        setTimeout(() => box.remove(), 700);
        sound.tone(1900, { to: 700, seconds: 0.05, level: 0.06 });
        sound.tone(900, { at: 0.07, seconds: 0.05, level: 0.05 });
        await game.wait(0.7);
      },
      after: ({ cue }) => cue === 'still' && you.feel('happy', 3),
    });
    telling(false);
    view = 'behind';
  }
  /** Stars that somebody or something out here has given, with a word about them. */
  function reward(outcome, title, note) {
    const stars = outcome.ok ? outcome.news.find(({ what }) => what === 'stars')?.count : 0;
    if (!stars) return;
    [1, 1.26, 1.5, 2].forEach((f, i) => sound.bell(587.3 * f, i * 0.08, 0.05));
    toast(`<em>+${stars}${STAR}</em><span><b>${escaped(title)}</b>${escaped(note)}</span>`, 5);
  }
  /** Everything is white for a moment, and meanwhile time goes by. kept: also when the picture changes. */
  function wash(kept = false) {
    const veil = document.createElement('div');
    veil.className = kept ? 'wash is-kept' : 'wash';
    document.querySelector('.bay').append(veil);
    setTimeout(() => veil.remove(), 1300);
  }
  /** Carries whatever was on board into the store. */
  function unload(hold) {
    if (Object.keys(hold).length && store.act({ do: 'unload', goods: hold }).ok)
      game.hint(`Im Lager: ${list(hold)}.`, 6);
  }
  /** Ashore. The rules put down where one is and what the boat has brought, and the walk goes on from the boat. */
  async function arrive(id, from, beside) {
    trip.over = true;
    if (sea.flag && (sea.flag.site === id || (id === 'bay' && sea.flag.site === 'home'))) setFlag(null);
    store.act({ do: 'land', at: id });
    store.afloat = 0;
    state.seen.trips = store.me.trips;
    sound.tone(360, { to: 720, seconds: 0.2, level: 0.05 });
    const leaps = [spots.leap('you', () => new THREE.Vector3(from.x, from.y, from.z), { high: 1.2, seconds: 0.72 })];
    if (beside && resident())
      leaps.push(
        game
          .wait(0.16)
          .then(() =>
            spots.leap(who, () => new THREE.Vector3(beside.x, beside.y, beside.z), { high: 1.2, seconds: 0.72 }),
          ),
      );
    await Promise.all(leaps);
    sound.tone(210, { to: 120, seconds: 0.16, level: 0.05 });
    const mate = beside && resident() ? { who, x: beside.x, z: beside.z } : null;
    game.go(id, { from: { x: from.x, z: from.z, turn: from.turn, yaw: from.yaw }, glide: true, mate });
  }
  /** Something that is worth stars once. */
  function feat(id) {
    const outcome = store.act({ do: 'achieve', feat: id });
    const { name, note } = text(content.sea.feats[id]);
    reward(outcome, name, note);
    return outcome.ok;
  }

  /** A talk with the gull. ready: does the boat lie still by now? */
  async function visit(ready) {
    view = 'piano';
    telling(true);
    await until(ready);
    await quiet();
    const next = rules.seaTalk(content, store.me, 'gull');
    const source = next.quest ? content.quests[next.quest] : content.sea.encounters.find(({ id }) => id === 'gull');
    const { answers } = await tell(game, {
      talk: next.talk,
      lines: text(source).lines,
      key: next.id,
      who: 'gull',
      known: store.me.quests[next.quest]?.notes,
      before: ({ cue }) => PLAYED[cue]?.(),
    });
    reward(store.act({ do: 'meet', who: 'gull', answers }), 'Zwei Sterne', 'Sie riechen ein bisschen nach Taste.');
    bird.feel('happy', 4);
    telling(false);
    view = 'behind';
  }
  /** Nobody casts off while somebody on board still talks to the gull, unless they want to. */
  async function lingers() {
    if (!talking().length) return;
    own.sails = false;
    showSails();
    const names = talking().map(nameOf);
    game.hint(`${join(names)} ${names.length > 1 ? 'reden' : 'redet'} noch mit der Möwe.`);
    await ask([['on', 'Weiterfahren', true]], () => (talking().length ? null : 'on'));
    game.hint();
  }
  /** The whale comes up, looks around and goes down again. all: does everybody on board see it? */
  function surface(x, z, all = false) {
    giant.userData.all = all;
    giant.position.set(x, -3, z);
    giant.rotation.y = eye.now.yaw + 0.16;
    dive = game.clock;
    show(x, z, 4.6);
    game.splash.at(x, z, 3);
    sound.tone(118, { to: 176, at: 0.9, seconds: 0.9, level: 0.1 });
    sound.tone(176, { to: 131, at: 1.75, seconds: 1, level: 0.08 });
    you.feel('amazed', 3);
  }

  const STORIES = {
    /** A look back at the bay, and then the view swings round to the open sea. */
    async out() {
      busy = true;
      if (trip.from === 'bay') {
        for (const id of trip.behind) actors[id].wave(5);
        if (!game.calm) view = 'leave';
        await game.wait(1.2);
        remark(says?.off, who, 'happy');
        await game.wait(2.9);
        if (view === 'leave') {
          const { yaw, pitch, dist, frame, at: spot } = eye.now;
          swing = { at: game.clock, yaw, pitch, dist, frame: [...frame], off: spot.clone().sub(at) };
          view = 'behind';
        }
        await game.wait(1.6);
      } else {
        abroad.get(trip.from).host?.feel('caring', 6);
        await game.wait(1);
      }
      busy = false;
      const tap = game.phone ? 'Tipp' : 'Klick';
      const steer = game.phone
        ? 'Ein Tipp aufs Wasser lenkt es.'
        : 'Ein Klick aufs Wasser oder die Pfeiltasten lenken es.';
      if (store.me.trips <= 3) {
        game.hint(helm.way ? `Das Boot findet den Weg allein. ${steer}` : `Freie Fahrt! ${steer}`);
        await game.wait(9);
        game.hint();
      }
      if (trip.from !== 'bay') {
        await until(() => helm.sailed > 26 && free());
        if (resident()) remark(thoughtsOf(who, trip.from).leaving, who, 'thinking');
        return;
      }
      await until(() => !sea.opened && helm.sailed > 190 && free() && !busy);
      game.hint(`${tap} auf den Kompass, dann öffnet sich die große Seekarte.`);
      await game.wait(8);
      game.hint();
    },
    /** What there is to do for whoever does not steer. */
    async ride() {
      await game.wait(3.2);
      if (store.me.trips > 3 || !others()?.all.get(lead)?.here) return;
      const tap = game.phone ? 'Ein Tipp' : 'Ein Klick';
      game.hint(`${nameOf(lead)} steuert. ${tap} aufs Wasser zeigt, wohin du möchtest.`);
      await game.wait(8);
      game.hint();
    },
    /** Whoever sits in the bow begins to tell when the boat finds its way alone. Whoever steers is asked. */
    async talks() {
      const story = content.chats[store.me.voyage.chat];
      if (!story || !resident()) return;
      if (told.chat !== story.id) told = { chat: story.id, parts: new Set() };
      const isNew = !store.me.heard.includes(story.id);
      // A short way has only time for one part. The other one comes on the way back, as soon as there is water all around.
      for (const [n, part] of ['one', 'two'].filter((part) => !told.parts.has(part)).entries()) {
        await until(() => helm.sailed > TALK_AFTER[n] && open());
        wish = part;
        await turn(() => (asked || Boolean(isNew && helm.way && helm.speed > 2)) && open());
        [wish, asked] = [null, false];
        told.parts.add(part);
        await chat(story, part);
        busy = false;
        if (trip.nextFind < helm.sailed + 6) trip.nextFind = helm.sailed + 6;
      }
      store.act({ do: 'listen' });
      told = { chat: null, parts: new Set() };
    },
    /** The piano: one hears it from afar, then sees it, and may go there. */
    async music() {
      for (;;) {
        await turn(() => far(SITES.piano) < 57 && !away() && !helm.goal && !store.me.voyage?.met.includes('gull'));
        const { see, after, passed } = says ?? {};
        const first = !trip.piano;
        const known = store.me.heard.some((id) => id.startsWith('gull.'));
        trip.piano = true;
        meet('piano');
        if (first && !known) remark(see, who, 'amazed');
        show(SITES.piano.x, SITES.piano.z);
        const near = () =>
          helm.target === ALONGSIDE || far(SITES.piano) < 7.5 ? 'visit' : far(SITES.piano) > 60 ? 'pass' : null;
        const pick = await ask(
          [
            ['pass', 'Weiterfahren'],
            ['visit', 'Hinfahren', true],
          ],
          near,
        );
        thing = null;
        if (pick === 'visit') {
          const on = helm.way && helm.target !== ALONGSIDE;
          const course = helm.heading;
          if (helm.target !== ALONGSIDE) helm.follow(ALONGSIDE);
          showSails();
          await until(() => helm.goal || helm.target !== ALONGSIDE);
          if (helm.goal) {
            await until(() => far(helm.goal) < 11);
            await visit(() => helm.goal.reached);
            helm.goal = null;
            helm.target = null;
            if (sea.flag?.site === 'piano') setFlag(null);
            await lingers();
            if (on && sea.flag) sailThere();
            else helm.steer(on ? WEST : course);
            await game.wait(1.4);
            if (!known) remark(after);
          }
        } else if (first && pick === 'pass') {
          await until(() => far(SITES.piano) > 26 || helm.speed < 0.3);
          remark(passed);
        }
        busy = false;
        await until(() => far(SITES.piano) > 76);
      }
    },
    /** Back at the own jetty, also for whoever turns round right after casting off. Whatever was on board is carried into the store. */
    async home() {
      await until(() => helm.goal && helm.target === SITES.home);
      busy = true;
      await until(() => far(helm.goal) < 9);
      view = 'home';
      telling(true);
      await until(() => helm.goal.reached);
      for (const { actor } of home.folk.here.values()) {
        actor.hop(2);
        actor.wave(3);
        actor.feel('happy', 5);
      }
      you.hop(2);
      sound.fanfare();
      remark(says?.home, who, 'happy');
      await quiet();
      const hold = { ...store.me.hold };
      await arrive('bay', { ...JETTY, turn: 1.35, yaw: -1.78 }, MATE);
      unload(hold);
    },
    /** Small things that happen out there, whenever there is room for them. */
    async whale() {
      await until(
        () =>
          helm.sailed > (trip.from === 'bay' ? 430 : 150) &&
          !busy &&
          free() &&
          helm.speed > 2 &&
          chart.clear(at.x, at.z) > 34 &&
          !things.length &&
          Object.values(SITES).every((site) => far(site) > 92),
      );
      const p = ahead(27, upright() ? -4 : -9);
      if (chart.clear(p.x, p.z) < 9) return;
      surface(p.x, p.z, true);
      await game.wait(2.1);
      aside('whale', 'amazed');
    },
    /** Once around the own island: nobody has seen it from behind. */
    async round() {
      let last = null;
      let sum = 0;
      await until(() => {
        const { x, z } = SITES.home;
        const d = Math.hypot(at.x - x, at.z - z);
        const a = Math.atan2(at.x - x, at.z - z);
        if (d > SITES.home.r + 66) [last, sum] = [null, 0];
        else {
          if (last !== null) sum += wrap(a - last);
          last = a;
        }
        return Math.abs(sum) > 6;
      });
      await turn(() => true);
      busy = false;
      aside('round', 'happy');
      feat('coast');
    },
    /** Straight on until one is back where one came from: over an edge of the chart, and home from the other side. */
    async world() {
      await until(() => (trip.rounds.x || trip.rounds.z) && far(SITES.home) < SITES.home.r + 74 && !busy);
      const axis = trip.rounds.x ? 'x' : 'z';
      trip.world = true;
      Object.assign(trip.rounds, { x: 0, z: 0 });
      show(SITES.home.x, SITES.home.z, 5);
      aside('around', 'amazed');
      sound.fanfare();
      if (!feat(axis === 'x' ? 'west' : 'north'))
        toast(
          `<span><b>${escaped(text(content.sea.feats[axis === 'x' ? 'west' : 'north']).name)}</b>Schon wieder. Die Welt ist wirklich rund.</span>`,
          5,
        );
      STORIES.world();
    },
    async lost() {
      let since = game.clock;
      await until(() => {
        if (sea.flag || helm.speed < 2 || busy || chart.clear(at.x, at.z) < 14) since = game.clock;
        return game.clock - since > 48 && aside('lost', 'thinking');
      });
    },
    /** The bay comes in sight again. */
    async haven() {
      await until(() => far(SITES.home) > SITES.home.r + 131);
      await until(
        () =>
          far(SITES.home) < SITES.home.r + 78 &&
          !busy &&
          !trip.rounds.x &&
          !trip.rounds.z &&
          !trip.world &&
          aside('haven', 'happy'),
      );
      show(SITES.home.x, SITES.home.z, 5);
    },
  };
  /** An island comes in sight, and whoever wants to makes fast there. */
  async function sighted(id) {
    const site = SITES[id];
    const there = abroad.get(id);
    const lands = () => Boolean(helm.goal) && helm.target === site;
    // Whoever has just left does not discover it. But they may think better of it, and turn round at once.
    if (trip.from === id) await until(() => lands() || far(site) > 60);
    for (;;) {
      // Whoever has got there while others were still talking makes fast all the same.
      await until(() => lands() || (!busy && free() && far(site) < 88 && !veiled.has(id)));
      if (!trip.seen.has(id) && !reached(id) && !lands()) {
        if (resident()) remark(thoughtsOf(who, id).sight, who, 'amazed');
        show(site.x, site.z, 5);
      }
      trip.seen.add(id);
      await until(() => lands() || far(site) > 110);
      if (!lands()) continue;
      busy = true;
      await until(() => far(helm.goal) < 20);
      landing = there;
      view = 'door';
      telling(true);
      await until(() => helm.goal.reached);
      if (!found(id) && id !== trip.from) {
        // Whoever had the light has left at the last moment, and so nobody sees the jetty any more.
        Object.assign(helm, { goal: null, target: null });
        view = 'behind';
        telling(false);
        busy = false;
        continue;
      }
      mate().hop(1);
      there.host?.feel('amazed', 4);
      await game.wait(0.5);
      await arrive(id, there.start, there.crew);
    }
  }
  /* ---------------------------------------------------------------- islands that hide */

  /** Those that nobody finds without the right thing at the bow, and of these the ones that nobody here can see. */
  const hiding = [...abroad.keys()].filter((id) => content.islands[id].needs);
  const veiled = new Set();
  const found = (id) => rules.findsIt(content, store.world, ME, id);
  /** Nobody is sent there who knows by now that they would not find it. */
  const hopeless = (id) => !found(id) && store.knows(`${id}.lost`);
  /** Within so many metres of its middle one sees nothing. */
  const rim = (id) => art.islands[id].night?.r ?? SITES[id].r + 17;
  /** Is one right in front of it, and does not see it? Whoever has just cast off there still knows where it is. */
  const misses = (id) => !found(id) && (id !== trip.from || veiled.has(id)) && far(SITES[id]) < rim(id) + LOST;
  /** Whether an island is to be seen. As long as one looks at it, none of them vanishes. */
  function shows(id, there) {
    const near = far(SITES[id]) < SIGHT + 8;
    if (found(id)) veiled.delete(id);
    else if (!near || !(there.visible || id === trip.from)) veiled.add(id);
    there.visible = near && !veiled.has(id);
    if (veiled.has(id)) game.dark.moored.delete(id);
    return there.visible;
  }

  /** For a moment nobody sees anything at all, neither the sea nor whoever is on it. */
  let blind = false;
  function blinds(on) {
    blind = on;
    return game.dim(on);
  }
  /** One looks back at what one has just come out of. */
  function looksBack() {
    Object.assign(glance, { yaw: Math.PI * 0.88, pitch: 0.05, from: game.clock, holds: true });
    look(true);
  }
  /**
   * Puts the boat to the other side, straight through the middle. beyond: where it is on the way to, if that is somewhere
   * else. Then it comes out where nothing is in between any more.
   */
  function crosses(id, beyond) {
    const { x, z } = chart.near(SITES[id], at);
    const straight = Math.atan2(x - at.x, z - at.z);
    const isFree = (p) => {
      if (chart.clear(p.x, p.z) < 8) return false;
      if (!beyond) return true;
      const to = chart.near(beyond.roads ?? beyond, p);
      return toLine(x, z, [p.x, p.z, to.x, to.z, rim(id) + LOST]) > 4;
    };
    const places = [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3].map((aside) => {
      const turn = wrap(straight + aside);
      return { turn, x: x + Math.sin(turn) * (rim(id) + OUT), z: z + Math.cos(turn) * (rim(id) + OUT) };
    });
    const out = places.find(isFree) ?? places[0];
    helm.steer(out.turn);
    Object.assign(helm, { heading: out.turn, turning: 0 });
    at.set(out.x, 0, out.z);
    around();
    track.push([at.x, at.z]);
    for (const thing of [...things]) drop(thing);
    trip.nextFind = helm.sailed + 40;
    if (beyond) helm.follow(beyond);
    showSails();
  }

  /** How often somebody has been told that they have missed it once more. */
  const missed = new Map();
  /**
   * What is said to whoever has missed an island, or has "found" it. It comes over the radio, unless whoever says it sits in
   * the bow. waits: do the lines wait for their reader?
   */
  async function hears(id, what, waits = false) {
    const { needs } = text(content.islands[id]);
    const { says: whom } = content.islands[id].needs;
    const aboard = who === whom;
    if (aboard && what === 'found') return;
    const n = missed.get(id) ?? 0;
    if (what === 'again') missed.set(id, n + 1);
    const lines = { lost: needs.lost, again: [needs.again[n % needs.again.length]], found: [needs.found] }[what];
    if (!aboard) {
      // Nobody is to be seen who speaks, so the bubble hangs where the hints are.
      game.hint();
      const { voice, pen } = talk.people.get(whom);
      talk.people.set('radio', { name: `${nameOf(whom)} über Funk`, voice, pen, actor: null, head: null });
      game.noise.radio();
      await game.wait(0.45);
    }
    const speaker = aboard ? whom : 'radio';
    for (const line of aboard ? [needs.aboard] : lines) {
      if (waits) await talk.say(speaker, line);
      else {
        await quiet();
        remark(line, speaker);
      }
    }
    if (waits) talk.hush();
  }

  /** Whoever cannot find an island gets into the dark, and out of it again on the other side. */
  async function strays(id) {
    const site = SITES[id];
    for (;;) {
      await turn(() => misses(id));
      const { target, way } = helm;
      const isThere = (p) => chart.far(p, site) < rim(id) + OUT;
      const beyond = way && !isThere(target.roads ?? target) ? target : null;
      game.hint();
      game.noise.gust();
      await blinds(true);
      if (sea.flag && isThere(flagSpot())) setFlag(null);
      // Nobody on board should see how that is done, and the others hear of it a little later.
      await game.wait(party().length ? 1.2 : 0.6);
      veiled.add(id);
      crosses(id, beyond);
      looksBack();
      await blinds(false);
      await until(() => far(site) > rim(id) + BEHIND || misses(id));
      if (!misses(id)) await missedIt(id, beyond);
      glance.holds = false;
      busy = false;
    }
  }
  /** It lies behind one now. The first time one is told why, and asked where to. */
  async function missedIt(id, beyond) {
    const isFirst = !store.knows(`${id}.lost`);
    store.meets(`${id}.lost`);
    game.save();
    if (!isFirst) return hears(id, 'again');
    if (!beyond) {
      helm.sails = false;
      showSails();
    }
    telling(true);
    await hears(id, 'lost', true);
    telling(false);
    if (beyond) return;
    const options = [
      ['home', 'Nach Hause', true],
      ['on', 'Weiterfahren'],
    ];
    if ((await ask(options, () => (helm.sails ? 'on' : null))) === 'home') return course('home');
    helm.sails = true;
    showSails();
  }
  /** Whoever only travels along sees nothing either, until whoever steers has come out again. */
  async function straysAlong() {
    const isDark = () => {
      const { here } = others()?.all.get(lead) ?? {};
      return here?.where === 'sea' && here.sees?.what === 'dark';
    };
    for (;;) {
      await until(isDark);
      const since = game.clock;
      const [id] = [...hiding].sort((a, b) => far(SITES[a]) - far(SITES[b]));
      await blinds(true);
      await until(() => !isDark() || game.clock - since > 6);
      // Where the others are is always a little behind what they do.
      await game.wait(0.4);
      veiled.add(id);
      looksBack();
      await blinds(false);
      await until(() => far(SITES[id]) > rim(id) + BEHIND || game.clock - since > 12);
      const isFirst = !store.knows(`${id}.lost`);
      store.meets(`${id}.lost`);
      game.save();
      await hears(id, isFirst ? 'lost' : 'again');
      glance.holds = false;
      await until(() => !isDark());
    }
  }
  /** Whoever finds it for the first time hears that they have been seen. */
  async function hailed(id) {
    if (store.knows(`${id}.found`)) return;
    await turn(() => found(id) && id !== trip.from && far(SITES[id]) < rim(id) + SEEN);
    store.meets(`${id}.found`);
    game.save();
    await hears(id, 'found');
    busy = false;
  }

  /** Follows a course that somebody has picked from a button. */
  function course(id) {
    setFlag({ site: id });
    sailThere();
  }
  /** At the piano one lies alongside, with the bow to the west. */
  const ALONGSIDE = {
    ...SITES.piano,
    berth: { x: SITES.piano.x + 4.55, z: SITES.piano.z + 1.0, turn: WEST },
    roads: { x: SITES.piano.x + 15, z: SITES.piano.z + 3 },
  };

  /** Takes away all that belongs to one crossing. */
  function clear() {
    tests = [];
    for (const thing of [...things]) drop(thing);
    document.getElementById('signs').replaceChildren();
    document.querySelectorAll('.wash:not(.is-kept)').forEach((e) => e.remove());
    shown = '';
    game.deed();
    game.hint();
    offer = null;
    chase = null;
    detour = false;
    swing = null;
    thing = null;
    wish = null;
    asked = false;
    busy = false;
    dive = -99;
    giant.visible = false;
    pointed = null;
    seen.clear();
    glance.holds = false;
    if (blind) blinds(false);
    if (atlas.open) atlas.close();
    for (const place of isles.value) place.set(0, 9999, 0);
    for (const fish of fishes) {
      fish.way = null;
      fish.group.visible = false;
    }
  }

  /** Of all that happens out there this is for whoever only travels along. The rest is up to whoever steers. */
  const RIDES = ['ride', 'round', 'world', 'haven'];
  function begin(which) {
    for (const id of which) STORIES[id]();
  }
  /** All that happens to whoever steers, except for some of it. */
  function tellAll(...but) {
    begin(Object.keys(STORIES).filter((id) => ![...but, 'ride'].includes(id)));
    for (const id of abroad.keys()) sighted(id);
    for (const id of hiding) {
      strays(id);
      hailed(id);
    }
  }
  /** From here on one steers oneself: one has climbed over into the own boat, or whoever steered has gone. */
  function takeHelm() {
    const { x, z, turn } = others()?.fleet.where(ME) ?? { x: at.x, z: at.z, turn: helm.heading };
    clear();
    [lead, helm] = [null, own];
    own.put(x, z, turn);
    own.sails = false;
    trip.adrift = [...store.me.voyage.finds];
    trip.nextFind = 40;
    sailButton.hidden = false;
    showSails();
    company();
    setFlag(sea.flag);
    tellAll('out');
    game.hint(game.phone ? 'Jetzt steuerst du. Tipp aufs Wasser.' : 'Jetzt steuerst du. Klick aufs Wasser.', 6);
  }
  /** Where the guests get off: beside whoever has steered. */
  const beside = (id, n) =>
    id === 'bay'
      ? { ...[JETTY, { x: -7.3, z: -8.2 }, { x: -6.2, z: -9 }, { x: -5.1, z: -8.2 }][n], turn: 1.35, yaw: -1.78 }
      : abroad.get(id).beside(n);

  return {
    outside: true,
    look,
    chart,
    get helm() {
      return helm;
    },
    atlas,
    sea,
    /** Does this resident have a part in the picture here? */
    carries: (id) => id === who || Boolean(trip.behind?.includes(id)),
    /** What there is to be seen out here, for the others on board: { what, x, z }. */
    get sees() {
      if (lead)
        return pointed && game.clock < pointed.until ? { what: 'there', x: pointed.x, z: pointed.z } : undefined;
      if (!party().length) return undefined;
      if (blind) return { what: 'dark', x: at.x, z: at.z };
      const [thing_] = things.filter(({ taken }) => taken === null);
      if (thing_) return { what: thing_.find, x: thing_.x, z: thing_.z };
      if (giant.visible && giant.userData.all) return { what: 'whale', x: giant.position.x, z: giant.position.z };
      return undefined;
    },
    /** Is somebody talking to the gull here? */
    get talks() {
      return view === 'piano' && document.body.classList.contains('is-telling');
    },
    /** Whoever steers has made fast somewhere, so everybody gets off. */
    async landed() {
      if (!lead || trip.over) return;
      trip.over = true;
      const id = store.me.at;
      const hold = { ...store.me.hold };
      store.afloat = 0;
      state.seen.trips = store.me.trips;
      wash(true);
      sound.tone(360, { to: 720, seconds: 0.2, level: 0.05 });
      await game.wait(0.45);
      game.go(id, { from: beside(id, trip.n) });
      if (id === 'bay') unload(hold);
    },
    changed(action, news, by) {
      if (action.do === 'catch' && (by === ME || party().includes(by))) caught(action.find, news, by);
    },
    get view() {
      return view;
    },
    get things() {
      return things;
    },
    get trip() {
      return trip;
    },
    get busy() {
      return busy;
    },
    /** The clock of the world stands still while somebody reads the chart. */
    get paused() {
      return atlas.open;
    },
    draw(t) {
      atlas.draw(t);
    },
    enter() {
      const { voyage: on, at: from } = store.me;
      lead = steersMe();
      helm = lead ? carried : own;
      [who, says, sat] = [null, null, null];
      clear();
      const berth = from === 'bay' ? MOORING : SITES[from].berth;
      trip = {
        said: new Set(),
        found: 0,
        adrift: [...on.finds],
        floated: 0,
        nextFind: 14,
        time: 0,
        piano: false,
        seen: new Set(),
        away: from === 'bay' ? 'home' : from,
        from,
        behind: null,
        offered: 0,
        rounds: { x: 0, z: 0 },
      };
      track = [];
      out.visible = true;
      foam.mesh.visible = true;
      boat.group.visible = true;
      avatar.root.visible = true;
      dial.hidden = false;
      sailButton.hidden = Boolean(lead);
      eye.clear = 2.6;
      boat.set({ ...state.boat }, gearOf(store.me.owned));
      game.hold.dress();
      game.hoistOwn();
      if (lead) {
        const { x, z, turn } = others()?.fleet.where(lead) ?? berth;
        carried.put(x, z, turn);
      } else {
        own.put(berth.x, berth.z, berth.turn);
        own.cast();
        boat.group.position.copy(at);
        boat.group.rotation.y = own.heading;
        boat.group.updateMatrixWorld(true);
      }
      showSails();
      Object.assign(glance, { yaw: 0, pitch: 0, from: -99, holds: false });
      veiled.clear();
      view = 'behind';
      company();
      if (on.crew) state.crew = on.crew;
      // Whoever was on the jetty a moment ago stays there and waves.
      if (from === 'bay' && !lead) trip.behind = [...spots.of.keys()].filter((id) => ![who, 'you'].includes(id));
      change();
      if (resident()) actors[who].figure.root.visible = true;
      tub.visible = who === 'fluffi' || Boolean(trip.behind?.includes('fluffi'));
      if (!trip.behind) settleHome();
      bird.feel('neutral', 0);
      talk.area = () => (stage.size[1] < 520 ? [24, 150, 0, 158, 74] : [84, 0, 0, 0]);
      if (lead) {
        buoy.group.visible = false;
        look();
        begin(RIDES);
        straysAlong();
        for (const id of hiding) hailed(id);
        if (!others()?.all.get(lead)?.here)
          game.hint(`${nameOf(lead)} ist gerade nicht da. Du kannst in dein eigenes Boot steigen.`, 8);
        return;
      }
      // The pennant on the chart shows the way to the next island one has not been to, and first to those one finds.
      const next = [...abroad.keys()]
        .filter((id) => SITES[id].charted && !reached(id) && !hopeless(id))
        .sort((a, b) => found(b) - found(a))[0];
      if (from === 'bay' && next) sea.flag ??= { site: next };
      if (from !== 'bay') sea.flag ??= { site: 'home' };
      if (sea.flag?.site === trip.away) sea.flag = null;
      setFlag(sea.flag);
      const site = SITES[from === 'bay' ? 'home' : from];
      if (sea.flag) sailThere([site.roads]);
      else own.steer(from === 'bay' ? WEST : Math.atan2(site.roads.x - site.x, site.roads.z - site.z));
      look();
      tellAll();
    },
    leave() {
      clear();
      store.afloat = 0;
      telling(false);
      out.visible = false;
      foam.mesh.visible = false;
      dial.hidden = true;
      sailButton.hidden = true;
      tub.visible = false;
      eye.clear = null;
      slip.value.set(0, 0);
      game.shore.lampsHome();
    },
    resize() {
      atlas.resize();
    },
    move(t, dt) {
      // In a talk nobody changes places. That is done as soon as it is over.
      if (lead && !steersMe() && !busy && store.me.voyage && view === 'behind') takeHelm();
      const fleet = others()?.fleet;
      if (lead) {
        fleet?.move(t, dt);
        navigate(dt);
        watch();
      } else {
        navigate(dt);
        boat.group.position.copy(at);
        boat.group.rotation.y = helm.heading;
        boat.move(t, dt, { speed: helm.speed, lean: -helm.turning, wind: game.wind, sails: helm.sails });
        boat.group.updateMatrixWorld(true);
        const { x, z } = at;
        fleet?.move(t, dt, { x, z, heading: helm.heading, speed: helm.speed, sails: helm.sails });
        points();
      }
      company();
      change();
      settle(dt);
      spots.move();
      churn(t);
      foam.move(t);
      drift();
      moveFishes(t);
      moveWhale(t);
      birds.group.position.set(at.x + 4, 0, at.z + 10);
      birds.move(t);
      piano.group.visible = far(SITES.piano) < SIGHT && !away();
      if (piano.group.visible) {
        practise(t);
        piano.move(t);
        bird.move(dt, view === 'piano' ? { x: at.x - 1, y: 1.6, z: at.z + 1.4 } : null);
      }
      for (const [id, there] of abroad) {
        if (!shows(id, there)) continue;
        there.live(t, dt, { x: at.x, y: 1.6, z: at.z });
        there.isle.move(t, dt, at, stage.camera.position, game.wind);
      }
      const { visible } = game.shore.land;
      home.isle.root.visible = visible;
      if (visible && far(SITES.home) < SITES.home.r + 76) home.isle.move(t, dt, at, stage.camera.position, game.wind);
      if (!trip.behind) home.folk.move(t, dt, you);
      if (resident()) actors[who].figure.root.visible = true;
      shallows();
      if (buoy.group.visible) {
        const { x, z } = chart.near(sea.flag, at);
        buoy.group.position.set(x, 0, z);
        buoy.move(t, game.wind, eye.now.yaw);
        // Whoever has steered there by hand has arrived as well.
        if (!sea.flag.site && !helm.way && view === 'behind' && far(sea.flag) < 3) helm.tell('there', sea.flag);
      }
      for (const thing of [...things]) {
        const d = far(thing);
        thing.move(t, d, eye.now.yaw);
        if (thing.taken !== null) {
          // It jumps on board and is gone.
          const k = (t - thing.taken) / 0.7;
          const to = seat(thing.by ?? ME, 0);
          thing.group.position.set(
            thing.x + (to.x - thing.x) * k,
            to.y * k + 1.9 * Math.sin(k * Math.PI),
            thing.z + (to.z - thing.z) * k,
          );
          thing.group.scale.setScalar(Math.max(0.01, 1 - 0.75 * k));
          if (k >= 1) drop(thing);
        } else if (lead) continue;
        else if (d < 2.5) take(thing);
        else if (d > 22 && Math.cos(Math.atan2(thing.x - at.x, thing.z - at.z) - helm.heading) < -0.2) drop(thing);
      }
      people(dt);
      if (trip.away && (far(SITES[trip.away].berth) > 45 || comesBack())) trip.away = null;
      // The later it is, the longer somebody has been out. Whoever stays out sails into the night.
      trip.time += dt;
      if (!trip.over) store.afloat = Math.min(1, trip.time / 110);
      // Halfway the weather of one island ends and that of the other begins.
      const under = [...abroad.keys()].reduce(
        (near, id) => (far(SITES[id]) < far(SITES[near === 'bay' ? 'home' : near]) ? id : near),
        'bay',
      );
      if (game.weather.place !== under) game.weather.at(under);
      game.shore.lampsHome();
      // Of all the lamps in the row of boats the one that shines farthest lights the way.
      const boats = rowOf(lead ?? ME).map((id) => (id === ME ? boat : others()?.fleet.boatOf(id)));
      const lights = boats.flatMap((one) => (one ? [one.light] : []));
      game.shore.lamp(0, ...lights.reduce((most, one) => (one[1] > most[1] ? one : most), ship().light));
      for (const there of abroad.values()) if (there.visible) there.light(dt, at);
      if (tests.length) {
        const done = tests.filter(({ test }) => test());
        tests = tests.filter((one) => !done.includes(one));
        for (const one of done) one.done();
      }
      buttons();
      look();
      bearings();
    },
    tap(x, y) {
      if (view !== 'behind' || helm.goal) return;
      const hit = (place, reach) => {
        const p = eye.project(place);
        return !p.behind && Math.hypot(p.x - x, p.y - y) < reach;
      };
      // Whoever points at something that drifts means that, not the water beside it.
      const find = things.find((t) => !t.taken && hit({ x: t.x, y: 0.8, z: t.z }, 60));
      glance.from = -99;
      if (lead) {
        const there = find ?? eye.onWater(x, y);
        if (find && far(find) < REACH) take(find);
        else if (there) point(there);
        return;
      }
      if (piano.group.visible && far(SITES.piano) < 80 && hit({ x: SITES.piano.x, y: 1, z: SITES.piano.z }, 60)) {
        if (offer) offer.choose('visit');
        else helm.follow(ALONGSIDE);
        showSails();
        return;
      }
      for (const [id, { land }] of abroad) {
        const { [id]: site } = SITES;
        // Whoever points at its foot, its middle or its top means the island.
        const meant = [0.12, 0.4, 0.7].some((k) => hit({ x: site.x, y: land.tall * k, z: site.z }, 70));
        if (!land.visible || far(site) > 110 || !meant) continue;
        helm.follow(site);
        showSails();
        return;
      }
      const spot = find ?? eye.onWater(x, y);
      detour = Boolean(find && sea.flag && (helm.way || detour));
      chase = find ?? null;
      game.hint();
      if (spot) {
        helm.steer(Math.atan2(spot.x - at.x, spot.z - at.z));
        foam.drop(game.clock, spot.x, spot.z, { size: 0.7, life: 0.9 });
      } else {
        // Somebody points above the edge of the sea: that way, then.
        const [w] = stage.size;
        const half = Math.tan((stage.camera.fov * Math.PI) / 360) * stage.camera.aspect;
        helm.steer(eye.now.yaw + Math.PI - Math.atan(((x / w) * 2 - 1) * half));
      }
      showSails();
      sound.tone(520, { to: 660, seconds: 0.07, level: 0.03 });
    },
    drag(dx, dy) {
      if (view !== 'behind') return;
      const per = stage.size[0] < 700 ? 0.0072 : 0.0052;
      Object.assign(glance, {
        yaw: wrap(glance.yaw - dx * per),
        pitch: clamp(glance.pitch + dy * per * 0.7, -0.17, 0.75),
        from: game.clock,
      });
    },
    key(letter) {
      if (letter !== 'm') return false;
      openAtlas();
      return true;
    },
    act(verb, id) {
      if (offer?.buttons.some(([name]) => name === verb)) offer.choose(verb);
      else if (verb === 'own') store.act({ do: 'board', boat: null });
      else if (verb === 'gull' && lies() && !busy) {
        busy = true;
        visit(() => true).then(() => (busy = false));
      } else if (verb === 'short') shortcut();
      else if (verb === 'follow') sailThere();
      else if (verb === 'course') course(id);
      else if (verb === 'listen') asked = true;
      else if (verb === 'land') {
        helm.follow(SITES[id]);
        showSails();
      }
    },
  };
}
