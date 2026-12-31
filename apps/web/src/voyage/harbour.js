/*
 * The jetty as a chapter. The first time the own boat is put together under the eyes of Pixel, who inspects
 * everything that floats. Then somebody comes along, and goods are packed into crates.
 */
import * as THREE from 'three';
import { towards } from '../actors.js';
import { jettyHeight } from '../bay.js';
import { cargo, cargoBody } from '../game/cargo.js';
import { Flights } from '../game/flights.js';
import { sought } from '../game/goals.js';
import { Hold } from '../game/hold.js';
import { rowOf, waits } from '../game/party.js';
import { gear as gearPic } from '../game/pictures.js';
import { content, ME, store } from '../game/store.js';
import { because, callsOf, join, nameOf, text, whose } from '../game/words.js';
import { PLACES } from '../land.js';
import { clothes, escaped, STAR, swatches, tile } from './bench.js';
import { BOWS, Boat, gearOf, HULLS, PICTURES, PRICES, SAILS, START } from './boat.js';
import { COLOURS, PRINTS } from './choices.js';
import { aboardOf, absent, askable, mates, visits } from './crew.js';
import { pennantOf } from './emblems.js';
import { BOAT_LINES } from './lines.js';
import { Places } from './places.js';
import { bathtub } from './sewing.js';

/** Where the boat lies: beside the jetty, its bow towards the open sea. */
export const MOORING = { x: -11.1, z: -5.95, turn: -Math.PI / 2 };

const TABS = [
  { id: 'rumpf', name: 'Rumpf', part: 'hull', all: HULLS, sections: [{}] },
  { id: 'segel', name: 'Segel', part: 'sail', all: SAILS, sections: [{}] },
  { id: 'bug', name: 'Bug', part: 'bow', all: BOWS, sections: [{}] },
];
/** What is to be done before one casts off. */
const READY = [
  { id: 'mannschaft', name: 'Wer kommt mit?', sections: [{}] },
  { id: 'ladung', name: 'Ladung', sections: [{}] },
  { id: 'boot', name: 'Boot', sections: [{}] },
];
/** What the colours of a hull are for. */
const POTS = {
  deckel: ['Fässer'],
  nuss: ['Schale'],
  wanne: ['Wanne'],
  papier: ['Kanten'],
  schuh: ['Schuh', 'Rand und Tulpen'],
  schirm: ['Erste Farbe', 'Zweite Farbe'],
};
const LEAF = ['#5DBB78', '#3D9467'];

/** A picture out of the sheet of all boats: five in a row, three rows. */
function boatPic(key) {
  const n = PICTURES.indexOf(key);
  return `<i class="pic is-boot" style="background-position:${(n % 5) * 25}% ${Math.floor(n / 5) * 50}%"></i>`;
}

export function harbour(game) {
  const { state, talk, eye, sound, bench, actors, stage, avatar } = game;
  const boat = new Boat();
  const tub = bathtub();
  const spots = new Places(() => game.clock);
  boat.group.visible = false;
  tub.visible = false;
  game.scene.add(boat.group, tub);
  /** The boat and all who may be on it are shared with the crossing. */
  Object.assign(game, { boat, tub, spots, hold: new Hold(boat) });
  /** What is being tried on at the bow. What somebody owns for it hangs there anyway, nobody has to choose. */
  let lent = null;
  const gear = () => lent ?? gearOf(store.me.owned);
  // Its lamp burns wherever the page opens, and that may be an island, before the boat has been given its berth.
  boat.set({ ...state.boat }, gear());

  const wooden = (x, z) => () => new THREE.Vector3(x, jettyHeight(PLACES.jetty.x - x), z);
  /** Where those who live here wait on the jetty. */
  const FRONT = {
    pixel: wooden(-8.05, -8.25),
    bolle: wooden(-6.75, -8.55),
    flora: wooden(-5.5, -8.3),
    fluffi: wooden(-4.15, -8.6),
  };
  /** Whoever is here for a visit looks through the gaps between them. */
  const BACK = [-7.4, -4.8, -6.1, -3.5].map((x) => wooden(x, -9.25));
  /** The place of everybody who can be asked today. */
  let homes = {};

  /** build: the boat is put together. crew: somebody comes along, and the hold is packed. */
  let phase = 'build';
  let page = 'mannschaft';
  let [tab, side] = ['rumpf', 'a'];
  let tried = null;
  /** The last part of each kind that belongs to the player. */
  const mine = { hull: START.hull, sail: START.sail, bow: START.bow };
  const fall = { from: -9 };
  const pop = { rig: -9, prow: -9, fore: -9 };
  /** Has somebody who has looked for an island in vain been shown already what it takes to find it? */
  let isShown = false;

  /* ---------------------------------------------------------------- Pixel has something to say */

  const turns = new Map();
  let lately = '';
  function tell(key, { free = true, ware = '' } = {}) {
    const lines = BOAT_LINES[key];
    if (!lines || talk.waiting) return null;
    const n = turns.get(key) ?? 0;
    turns.set(key, n + 1);
    const line = (Array.isArray(lines) ? lines[n % lines.length] : lines).replace('{ware}', ware);
    if (line === lately) return null;
    lately = line;
    return talk.say('pixel', line, { free });
  }

  /* ---------------------------------------------------------------- parts and what they cost */

  const PARTS = ['hull', 'sail', 'bow'];
  const paid = (part, id) => !PRICES[`${part} ${id}`] || state.owned.includes(`${part} ${id}`);
  const unpaid = () => PARTS.filter((part) => !paid(part, state.boat[part]));
  /** A part or a piece of gear on the counter: under which name it is owned, what it is called, and what it costs. */
  function offered(part, id) {
    if (part === 'gear') return { key: id, name: text(content.shop[id]).name, price: content.shop[id].price };
    const key = `${part} ${id}`;
    return { key, name: { hull: HULLS, sail: SAILS, bow: BOWS }[part][id].name, price: PRICES[key] };
  }
  function dress() {
    boat.set({ ...state.boat }, gear());
    game.hold.dress();
    for (const part of PARTS) if (paid(part, state.boat[part])) mine[part] = state.boat[part];
  }
  function giveBack() {
    const back = unpaid();
    for (const part of back) state.boat[part] = mine[part];
    const isBack = back.length > 0 || lent !== null;
    lent = null;
    if (isBack) dress();
    return isBack;
  }
  function flag() {
    boat.flag?.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
    });
    boat.hoist(pennantOf(state.flag));
  }
  game.hoistOwn = flag;

  /* ---------------------------------------------------------------- the bench */

  const flights = new Flights(game);
  /** The crates wait on the jetty, right beside the boat. */
  const pile = { x: MOORING.x + 1.7, y: jettyHeight(PLACES.jetty.x - MOORING.x - 1.7) + 0.1, z: PLACES.jetty.z - 0.1 };
  const hold = cargo(
    game,
    () => draw(),
    () => ({ flights, shore: pile }),
  );
  /** The other players who are on board already. Then nobody else is needed for company. */
  const guests = () => rowOf(ME).slice(1);
  let aboard = 0;

  /** What does more than look good. There is room to say what it is for, and whoever needs it is told. */
  function gears() {
    const all = Object.entries(content.shop).filter(([, one]) => one.gear === 'bow');
    if (!all.length) return '';
    const isle = sought();
    const tiles = all.map(([id, ware]) => {
      const { name, note } = text(ware);
      const helps = isle && content.islands[isle].needs.gear === id;
      const more = helps ? `<b>Damit findest du ${escaped(callsOf(isle).to)}.</b>` : '';
      return tile(`fit:${id}`, gearPic(id), `${escaped(name)}<small>${escaped(note)}</small>${more}`, {
        on: gear() === id,
        price: ware.price,
        own: state.owned.includes(id),
      });
    });
    return `<h3>Ausrüstung</h3><div class="tiles is-gears">${tiles.join('')}</div>`;
  }
  function draw() {
    if (phase === 'crew') return drawCrew();
    const { part, all } = TABS.find((t) => t.id === tab);
    const now = state.boat;
    const tiles = `<div class="tiles is-kinds is-boats${part === 'hull' ? '' : ' is-four'}">${Object.entries(all)
      .map(([id, { name }]) => {
        const key = `${part} ${id}`;
        return tile(`${part}:${id}`, boatPic(key), name, {
          on: now[part] === id,
          price: PRICES[key],
          own: state.owned.includes(key),
        });
      })
      .join('')}</div>`;
    let colours = '';
    if (part === 'hull') {
      const [a, b] = POTS[now.hull];
      const pot = (id, name) =>
        `<button type="button" data-do="side:${id}" aria-pressed="${side === id}"><i style="background:${now[id]}"></i>${name}</button>`;
      colours = b
        ? `<div class="scope" role="group" aria-label="Welche Farbe?">${pot('a', a)}${pot('b', b)}</div>${swatches(`paint:${side}`, 'cloth', now[side])}`
        : `<h3>${a}</h3>${swatches('paint:a', 'cloth', now.a)}`;
    } else if (part === 'sail') colours = clothes('cloth', { a: now.c, b: now.d, print: now.print }, side);
    const lead = {
      hull: 'Alle Boote sind gleich schnell. Nimm, was dir gefällt.',
      sail: 'Oben am Mast weht dein eigener Wimpel.',
      bow: 'Wer vorn sitzt, guckt für alle.',
    }[part];
    const more = part === 'bow' ? gears() : '';
    bench.show({
      tabs: TABS,
      tab,
      section: 0,
      body: `<p class="lead">${lead}</p>${tiles}${colours}${more}`,
      view: tab,
    });
    const open = [...unpaid().map((p) => [p, now[p]]), ...(lent ? [['gear', lent]] : [])];
    const last = open.find((one) => tried?.join() === one.join()) ?? open.at(-1);
    const { name, price } = last ? offered(...last) : {};
    const buy = last
      ? `<p class="tried">${escaped(name)}<button type="button" class="main-button" data-do="buy:${last.join(':')}"${price > state.stars ? ' aria-disabled="true"' : ''}>Kaufen ${price}${STAR}</button></p>`
      : '';
    game.deed(`${buy}<button type="button" class="main-button" data-do="ready">Fertig</button>`);
  }
  /** Friends stand in the boat already, and their own ones come along. */
  function company() {
    const all = guests();
    const names = escaped(join(all.map(nameOf)));
    return all.length > 1
      ? `<h2>Ihr fahrt zusammen</h2><p class="lead">${names} sind an Bord. Ihre Boote kommen am Seil hinterher.</p>`
      : `<h2>Ihr fahrt zusammen</h2><p class="lead">${names} ist an Bord. ${escaped(whose(all[0]))} Boot kommt am Seil hinterher.</p>`;
  }
  function drawCrew() {
    const ready = state.crew || guests().length;
    const body =
      page === 'ladung'
        ? `<h2>Was nimmst du mit?</h2><p class="lead">Ein Tipp packt eine Kiste voll. Ein Tipp auf die Kiste packt sie wieder aus.</p>${cargoBody()}`
        : guests().length
          ? company()
          : `<h2>Wer kommt mit?</h2><p class="lead">Unterwegs redet man. Mit jedem über etwas anderes.</p>${mates(Object.keys(homes), state.crew)}`;
    bench.show({ tabs: READY, tab: page, section: 0, view: page, body });
    game.deed(
      `<button type="button" class="plain-button" data-do="ashore">An Land</button><button type="button" class="main-button" data-do="cast"${ready ? '' : ' aria-disabled="true"'}>Leinen los</button>`,
    );
  }

  /* ---------------------------------------------------------------- where one looks */

  function look(now = false) {
    const [w, h] = stage.size;
    const upright = w < h;
    const { x, z } = MOORING;
    // A small screen shows the hull in full and the pennant only with the sail.
    const small = upright && w < 700;
    const high = small && (phase === 'crew' || tab !== 'segel') ? 3.9 : 5.62;
    const box = [
      [x - 2.1, 0, z + 1.2],
      [x + 2.1, 0, z + 1.2],
      [x - 2.1, 1, z + 1],
      [x, high, z],
      [x + 1.1, high - 0.6, z],
    ];
    const people = [
      [-7.4, 0.7, -8.2],
      [-7.4, 2.1, -8.2],
    ];
    if (phase === 'crew' && !small) people.push([-3.4, 0.7, -8.5], [-3.4, 2.4, -8.5]);
    const margins = [h < 520 ? 60 : 84, w < 700 ? 12 : 30, h < 520 ? 14 : small ? 74 : upright ? 26 : 96];
    const yaw = phase === 'crew' ? 0.14 : 0.26;
    eye.show([...box, ...people], new THREE.Vector3(x + (phase === 'crew' ? 2.4 : 0.8), 2.2, z), {
      yaw,
      pitch: 0.12,
      margins,
      pace: 2.6,
    });
    if (now) eye.jump();
  }

  /* ---------------------------------------------------------------- who is on board */

  async function takes(id) {
    const before = state.crew;
    if (before === id) return;
    state.crew = id;
    game.save();
    drawCrew();
    // Whoever gets the seat back need not go on about having lost it.
    if (talk.bubble?.id === id) talk.hush();
    if (before) {
      spots.leap(before, homes[before], { high: 1.3, seconds: 0.7 });
      // A visitor who loses the seat gets home without any help.
      if (visits(before, 'bay')) talk.say(before, aboardOf(before).yields, { free: true });
    }
    actors[id].feel('happy', 3);
    sound.tone(360, { to: 720, seconds: 0.2, level: 0.05 });
    await spots.leap(id, () => boat.seat(1), { high: 1.3, seconds: 0.7 });
    if (state.crew !== id || phase !== 'crew') return;
    fall.dip = game.clock;
    sound.tone(210, { to: 120, seconds: 0.16, level: 0.06 });
    actors[id].wave(1.4);
  }
  function crewPhase() {
    phase = 'crew';
    page = 'mannschaft';
    if (giveBack()) tell('back');
    else tell('crew');
    tried = null;
    draw();
    look();
    for (const id of Object.keys(homes)) if (spots.of.has(id)) actors[id].feel('happy', 2.5);
  }

  return {
    look,
    enter() {
      const isle = sought();
      const missing = isle ? offered('gear', content.islands[isle].needs.gear) : null;
      // Whoever has looked for an island in vain is shown once what it takes. After that Pixel only says where to find it.
      const isLed = missing !== null && !isShown && missing.price <= state.stars;
      if (missing) tab = 'bug';
      // Whoever knows the own boat already chooses somebody to come along.
      phase = state.seen.boat && !isLed ? 'crew' : 'build';
      page = 'mannschaft';
      aboard = guests().length;
      // Whoever came along to see the bay takes it for granted that they go back together.
      state.crew = !aboard && visits(store.me.crew, 'bay') ? store.me.crew : null;
      side = 'a';
      spots.of.clear();
      // Whoever is on board already stands first.
      const all = askable('bay').sort((a, b) => (b === state.crew) - (a === state.crew));
      const back = all.filter((id) => !FRONT[id]);
      homes = Object.fromEntries(all.map((id) => [id, FRONT[id] ?? BACK[back.indexOf(id) % BACK.length]]));
      for (const id of all) {
        // Pixel never misses it when something is put into the water.
        const here = !absent(id) || id === 'pixel';
        Object.assign(actors[id], { seat: 0 }).figure.root.visible = here;
        if (here) spots.put(id, id === state.crew ? () => boat.seat(1) : homes[id]);
      }
      spots.put('you', () => boat.seat(0));
      avatar.root.visible = true;
      boat.group.visible = true;
      tub.visible = true;
      boat.group.position.set(MOORING.x, 0, MOORING.z);
      boat.group.rotation.y = MOORING.turn;
      dress();
      flag();
      talk.area = () => {
        const [right, bottom] = game.covered();
        // On a flat screen a bubble hangs between the buttons at the upper edge.
        return stage.size[1] < 520 ? [24, right, bottom, 158, 74] : [78, right, bottom, 0];
      };
      draw();
      look();
      if (isLed) {
        isShown = true;
        bench.end();
        game.wait(0.8).then(() => tell('here', { ware: missing.name }));
      } else if (phase === 'crew') {
        if (missing) tell('sought', { ware: missing.name });
        else if (!state.crew) tell('crew');
      } else if (!state.seen.boat) {
        state.seen.boat = true;
        fall.from = game.clock + 0.4;
        game.wait(1.2).then(() => tell('first'));
      }
    },
    leave(id) {
      flights.clear();
      giveBack();
      tried = null;
      bench.hide();
      if (id !== 'sail') tub.visible = false;
    },
    /** While one is on an island the boat lies there and waits. */
    rest(t, dt, berth = MOORING) {
      if (!boat.group.visible) {
        boat.group.visible = true;
        dress();
        flag();
      }
      boat.group.position.set(berth.x, 0, berth.z);
      boat.group.rotation.y = berth.turn;
      boat.move(t, dt, { speed: 0.6, wind: game.wind, sails: !waits() });
    },
    undone() {
      dress();
      flag();
      draw();
      sound.tone(520, { to: 390, seconds: 0.12, level: 0.05 });
    },
    key(letter) {
      if (letter !== 'escape') return false;
      this.act('ashore');
      return true;
    },
    /** Another player has got in or out. Whoever was asked along before makes room for them. */
    changed() {
      const now = guests().length;
      if (now === aboard) return;
      aboard = now;
      const { crew } = state;
      if (now && crew) {
        state.crew = null;
        spots.leap(crew, homes[crew], { high: 1.3, seconds: 0.7 });
      }
      if (phase === 'crew') drawCrew();
    },
    move(t, dt) {
      // A new hull falls into the water, with whoever stands in it.
      const k = t - fall.from;
      let y = 0;
      if (k < 0) y = fall.from - t < 1 ? 1.1 : 0;
      else if (k < 0.34) y = 1.1 * (1 - (k / 0.34) ** 2);
      else if (k < 2.4) y = -0.3 * Math.exp(-3.4 * (k - 0.34)) * Math.sin(8.5 * (k - 0.34));
      if (k >= 0.34 && !fall.wet) {
        fall.wet = true;
        if (k < 1) {
          game.splash.at(MOORING.x + 1.5, MOORING.z + 0.9, 1.3);
          game.splash.at(MOORING.x - 1.4, MOORING.z + 1.1, 1.1);
          sound.tone(300, { to: 90, seconds: 0.24, level: 0.09 });
        }
      }
      const dip = t - (fall.dip ?? -9);
      if (dip < 2) y -= 0.13 * Math.exp(-3 * dip) * Math.sin(8 * dip);
      boat.group.position.y = y;
      boat.move(t, dt, { speed: 0.6, wind: game.wind });
      for (const [name, at] of Object.entries(pop)) {
        const q = Math.min(1, (t - at) / 0.42);
        boat[name].scale.setScalar(q >= 1 ? 1 : 0.55 + 0.45 * (1 - (1 - q) ** 3) + 0.16 * Math.sin(q * Math.PI));
      }
      boat.group.updateMatrixWorld(true);
      flights.move(dt);
      spots.move();
      const lens = stage.camera.position;
      const place = (id, height = 0) => {
        const at = spots.at(id);
        actors[id].at.set(at.x, at.y + height, at.z);
        return at;
      };
      place('you');
      const { x, z } = MOORING;
      const { you } = actors;
      const crowd = [...spots.of.keys()].filter((id) => id !== 'you');
      you.update(dt, {
        look:
          phase === 'crew'
            ? (game.household?.others?.actorOf(guests()[0]) ?? actors[state.crew ?? crowd[crowd.length >> 1]]).at
            : talk.bubble?.id === 'pixel'
              ? { x: actors.pixel.at.x, y: 1.6, z: actors.pixel.at.z }
              : lens,
        face: 0.35,
        wind: game.wind,
      });
      tub.visible = spots.of.has('fluffi');
      for (const id of crowd) {
        const at = place(id, id === 'fluffi' ? 0.05 : 0);
        if (id === 'fluffi') tub.position.copy(at);
        const onBoard = state.crew === id;
        const face = onBoard ? 0.3 : towards(at, { x: (x * 2 + lens.x) / 3, z: (z * 2 + lens.z) / 3 });
        const seesBoat = { x, y: 1.4 + (id === 'pixel' ? 0.8 * Math.sin(t * 0.5) : 0), z };
        actors[id].update(dt, { look: onBoard || talk.bubble?.id === id ? lens : seesBoat, face, wind: game.wind });
      }
    },
    tap(px, py) {
      const near = Object.keys(homes)
        .filter((id) => spots.of.has(id))
        .map((id) => {
          const p = eye.project({
            x: actors[id].at.x,
            y: actors[id].at.y + actors[id].figure.height * 0.55,
            z: actors[id].at.z,
          });
          return [Math.hypot(p.x - px, p.y - py), id];
        })
        .sort((a, b) => a[0] - b[0])[0];
      if (near[0] > 90) return;
      if (phase === 'crew' && !absent(near[1]) && !guests().length) takes(near[1]);
      else if (near[1] === 'pixel') {
        actors.pixel.feel('happy', 2);
        tell('poke');
      } else actors[near[1]].wave(1.4);
    },
    act(verb, a, b, live) {
      const { boat: now } = state;
      if (hold[verb]) {
        hold[verb](a, b);
        return;
      }
      if (verb === 'tab' && phase === 'crew') {
        if (a === 'boot') {
          phase = 'build';
          look();
        } else page = a;
        draw();
        if (tab === 'bug' && sought()) bench.end();
        sound.tone(660, { to: 760, seconds: 0.07, level: 0.035 });
        return;
      }
      if (verb === 'tab') {
        [tab, side] = [a, 'a'];
        draw();
        look();
        sound.tone(660, { to: 760, seconds: 0.07, level: 0.035 });
        return;
      }
      if (verb === 'side') {
        side = a;
        draw();
        return;
      }
      if (verb === 'ready') {
        sound.fanfare();
        crewPhase();
        return;
      }
      if (verb === 'ashore') {
        game.go('bay', { from: { x: PLACES.jetty.x - 4.6, z: PLACES.jetty.z, turn: Math.PI / 2, yaw: -1.78 } });
        return;
      }
      if (verb === 'mate') {
        takes(a);
        return;
      }
      if (verb === 'cast') {
        const friends = guests().length > 0;
        if (!state.crew && !friends) {
          tell('alone');
          return;
        }
        const outcome = store.act({ do: 'sail', crew: friends ? null : state.crew });
        if (outcome.ok) game.go('sail');
        else game.hint(because(outcome), 4);
        return;
      }
      if (verb === 'buy') {
        const { key, price } = offered(a, b);
        if (!game.pay(-price)) {
          tell('poor');
          sound.tone(240, { to: 180, seconds: 0.14, level: 0.05 });
          return;
        }
        state.owned.push(key);
        if (a === 'gear') lent = null;
        dress();
        game.save();
        [1, 1.25, 1.5].forEach((f, i) => sound.bell(659.3 * f, i * 0.09, 0.05));
        actors.you.hop(2);
        actors.you.feel('happy', 2.5);
        tell('bought');
        draw();
        return;
      }
      if (phase === 'crew') return;
      if (verb === 'fit') {
        // A second tap takes off again what nobody has paid for.
        lent = state.owned.includes(a) || lent === a ? null : a;
        if (lent) tried = ['gear', a];
        pop.fore = game.clock;
        dress();
        draw();
        sound.tone(lent ? 520 : 440, { to: lent ? 780 : 330, seconds: 0.08, level: 0.045 });
        if (lent) {
          actors.you.feel('happy', 1.4);
          tell('fit *');
        }
        return;
      }
      if (!PARTS.includes(verb) && !['paint', 'cloth', 'dice'].includes(verb)) return;

      game.remember(live ? `${verb} ${a}` : null);
      if (verb === 'dice') {
        const any = (list) => list[Math.floor(Math.random() * list.length)];
        for (const part of PARTS)
          now[part] = any(Object.keys({ hull: HULLS, sail: SAILS, bow: BOWS }[part]).filter((id) => paid(part, id)));
        const cloth = any(COLOURS)[0];
        Object.assign(now, {
          a: any(COLOURS)[0],
          b: any(COLOURS)[0],
          c: cloth,
          d: any(COLOURS.filter(([hex]) => hex !== cloth))[0],
          print: any(PRINTS)[0],
        });
        fall.from = t0();
        pop.rig = game.clock;
        tell('dice');
      } else if (PARTS.includes(verb)) {
        if (now[verb] === a) return;
        now[verb] = a;
        tried = [verb, a];
        // A leaf is green, until somebody dyes it.
        if (a === 'blatt' && !now.dyed) Object.assign(now, { c: LEAF[0], d: LEAF[1], print: 'uni' });
        if (verb === 'hull') fall.from = t0();
        if (verb === 'sail') pop.rig = game.clock;
        if (verb === 'bow') pop.prow = game.clock;
        sound.tone(520, { to: 780, seconds: 0.08, level: 0.045 });
        actors.you.feel(verb === 'hull' ? 'amazed' : 'happy', 1.4);
        tell(`${verb} ${a}`);
      } else if (verb === 'paint') {
        now[a] = b;
        if (!live) tell('paint *');
      } else if (verb === 'cloth') {
        now[{ a: 'c', b: 'd', print: 'print' }[a]] = b;
        now.dyed = true;
        if (!live) tell('cloth *');
      }
      dress();
      if (!live) draw();
      game.save();
    },
  };

  /** From now on the boat falls into the water. */
  function t0() {
    fall.wet = false;
    return game.clock;
  }
}
