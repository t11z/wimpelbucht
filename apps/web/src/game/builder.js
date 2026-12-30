/*
 * The chapter in which the own house is built, where it stands. One works on a drawing: planning costs
 * nothing, and the drawing is kept until it is built. What it takes is the difference between the house
 * that stands and the one that is drawn, so whatever is torn down comes back into the store.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { field, TILES as GRID, LEVELS, N, parse, roomKey, surprise } from '../house/plan.js';
import { H, R, spot } from '../house/shape.js';
import { pack, unpack } from '../house/share.js';
import { findPlace, placeOf, sizeOf, THINGS, TILE, tidy, trouble } from '../house/things.js';
import { facts, REMARKS, WISHES } from '../house/wishes.js';
import { world } from '../kit.js';
import { wordStarts } from '../voice.js';
import { aids } from './aids.js';
import { Flurry } from './flurry.js';
import { dressOwn } from './furniture.js';
import { Interior, numbered } from './interior.js';
import { portrait, row } from './pictures.js';
import { content, store } from './store.js';
import { because } from './words.js';
import { paints, STOREYS, workbench } from './workbench.js';

const $ = (id) => document.getElementById(id);
const same = (a, b) => a.length === b.length && a.every((v, n) => v === b[n]);
/** How one looks at the house from outside, and how steeply into a room. */
const START = { yaw: 0.6, pitch: 0.3 };
const INTO = 0.86;
/** Where the child stands while the house is seen from outside, and nobody inside is ever waved at. */
const ASIDE = 3.8;
const AWAY = { at: { x: 1e4, y: 0, z: 1e4 }, figure: { height: 1 } };
/** So many strokes nail down what has been paid for, so far apart, in so many places at once at the most. */
const [STROKES, BEAT, PLACES] = [4, 0.17, 14];
const CHIP = ['#EBCB98', '#C99F68'];
const DUST = ['#F1E2C6', '#D8C3A0'];

const BODO = { name: 'Bodo', voice: { pitch: 175, pace: 0.9, timbre: 'warm' } };
/** Bodo has a plan, of course. Each step waits until the one before is done. */
const STEPS = [
  {
    words: 'Ich habe einen Plan. Schritt eins: Tipp auf eine Wand.',
    done: (s) => s.pick?.key && s.plan.offers(s.pick.key).length > 1,
  },
  { words: 'Schritt zwei: Such dir in der Werkbank aus, was daraus wird.', done: (s) => s.past.length > 0 },
  {
    words: 'Schritt drei: Ein Plus antippen. Dann wächst das Haus.',
    done: (s) => s.past.some((p) => p.rooms().length < s.plan.rooms().length),
  },
  {
    words: 'Schritt vier: Hineingehen. Innen ist es genauso groß wie außen. Das schafft nicht jedes Haus.',
    done: (s) => s.level !== null,
  },
  {
    words: 'Schritt fünf: Einrichten. Mit einem Herd wird aus jedem Zimmer eine Küche.',
    done: (s) => s.past.some((p) => p.things.length < s.plan.things.length),
  },
  {
    words:
      'Schritt sechs: Bezahlen. Unten steht, was noch fehlt. Bis dahin ist alles nur Papier, und Papier habe ich genug.',
    done: (s) => s.built,
  },
  { words: 'Das war der ganze Plan. Ab hier bist du der Baumeister.', done: () => false },
];

/** Colours for a house from the dice, always from combinations that go together. */
const DRESSES = [
  { wand: 'mint', ziegel: 'beere', laden: 'sonne', tuer: 'beere', stoff: 'bretter' },
  { wand: 'sonne', ziegel: 'petrol', laden: 'beere', tuer: 'petrol', stoff: 'putz' },
  { wand: 'himmel', ziegel: 'terrakotta', laden: 'tinte', tuer: 'sonne', stoff: 'bretter' },
  { wand: 'lavendel', ziegel: 'tinte', laden: 'sonne', tuer: 'beere', stoff: 'schindeln' },
  { wand: 'koralle', ziegel: 'tinte', laden: 'petrol', tuer: 'petrol', stoff: 'klinker' },
  { wand: 'rosa', ziegel: 'lavendel', laden: 'tinte', tuer: 'tinte', stoff: 'putz' },
  { wand: 'holz', ziegel: 'reet', laden: 'petrol', tuer: 'beere', stoff: 'latten' },
  { wand: 'creme', ziegel: 'terrakotta', laden: 'tinte', tuer: 'tinte', stoff: 'putz', rahmen: 'holz' },
  { wand: 'apfel', ziegel: 'blatt', laden: 'beere', tuer: 'holz', stoff: 'bretter' },
  { wand: 'tinte', ziegel: 'sonne', laden: 'sonne', tuer: 'sonne', stoff: 'schindeln' },
];
function dressUp(plan, n) {
  for (const [key, value] of Object.entries(DRESSES[n % DRESSES.length])) plan.want(key, value);
  // Every third house gets a roof of its own kind on its highest room.
  const top = plan.rooms().at(-1);
  if (n % 3 === 0) plan.want('dach', ['kuppel', 'zipfel', 'zelt'][Math.floor(n / 3) % 3], roomKey(...top));
  else if (n % 3 === 1) plan.want('dach', ['zelt', 'pult'][Math.floor(n / 3) % 2]);
  if (n % 4 === 2) plan.want('fenster', ['rund', 'breit', 'erker'][Math.floor(n / 4) % 3]);
  return plan;
}

export function builder(game) {
  const { stage, eye, sound, noise, actors, hud, bench, shore } = game;
  const { you } = actors;
  const caster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const veil = world.uVeil.value.clone();
  const flurry = new Flurry(game.scene);

  /** The page's part of it: the lift between the storeys, and at the foot Bodo with the bill. */
  const lift = document.createElement('div');
  lift.className = 'lift';
  lift.setAttribute('role', 'group');
  lift.setAttribute('aria-label', 'Außen oder Stockwerk');
  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.innerHTML = '<div class="talk" hidden></div><div class="strip" hidden></div>';
  const [saying, strip] = foot.children;

  /** Everything the workbench and the helpers need to know. */
  const site = {
    isle: null,
    folk: null,
    home: null,
    house: null,
    interior: null,
    plan: null,
    past: [],
    future: [],
    built: false,
    /** What is picked: { key } a border, { room } a room by its floor, { thing } a piece of furniture. */
    pick: null,
    mode: 'bauen',
    /** The storey one looks into, or null from outside, and the room in the middle of the picture. */
    level: null,
    focus: [1, 1],
    /** Paint only here, or the whole house. */
    scope: 'here',
    /** Furniture on its way: { id, start, at, no, moved, dx, dz }. hover: where a mouse points. */
    grab: null,
    hover: null,
    gripped: false,
    liked: new Set(),
    fresh: new Set(),
    differs: false,

    /** What the page hides at the right and at the bottom, the bill included. */
    covered() {
      const [right, bottom] = game.covered();
      return [right, bottom + (strip.hidden ? 0 : strip.offsetHeight + 14)];
    },
    panes: () => [lift, ...saying.children, strip],
    onScreen(x, y, z) {
      const [wx, wz] = site.home.out(x, z);
      return eye.project({ x: wx, y: site.home.at.y + y, z: wz });
    },
    /** The ray under a place on the page, in the frame of the house. */
    rayAt(x, y) {
      const [w, h] = stage.size;
      caster.setFromCamera(pointer.set((x / w) * 2 - 1, 1 - (y / h) * 2), stage.camera);
      return caster.ray.applyMatrix4(site.home.group.matrixWorld.clone().invert());
    },
    /** What lies under the pointer: { thing }, { key } or { room }. */
    under(x, y, touch) {
      const { house, interior, mode, level } = site;
      const ray = site.rayAt(x, y);
      const hit = house.hit(ray, { wide: touch ? 0.16 : 0.03 });
      if (mode === 'moebel' && level !== null) {
        const thing = interior.hit(ray, level);
        if (thing && thing.far < (hit ? hit.far + 0.4 : Infinity)) return { thing: thing.id };
      }
      if (!hit) return null;
      if (hit.piece.kind === 'floor') return { room: hit.piece.room };
      return ['wall', 'roof', 'terrace', 'yard'].includes(hit.piece.kind) ? { key: hit.key } : null;
    },
  };
  const help = aids(game, site, { add: addRoom, turn: turnThing });
  $('site').append(lift, foot);

  const seen = () => store.self.seen;
  const roomsOn = (j) => site.plan.rooms().filter((r) => r[2] === j && !site.plan.floorless(...r));
  const cellsOf = (i, k) => site.house.roofs.find((r) => r.isIn(i, k))?.cells ?? [[i, k]];
  /** The room of a storey that lies nearest to another one. */
  const nearest = (j, [i, k]) =>
    roomsOn(j)
      .map(([a, b]) => [a, b, Math.hypot(a - i, b - k)])
      .sort((p, q) => p[2] - q[2])[0]
      ?.slice(0, 2) ?? [1, 1];

  /* ---------------------------------------------------------------- changing the drawing */

  /** Every change goes through here, so every change can be taken back. */
  function change(next, { sounds = noise.knock, keep = false } = {}) {
    if (!next) return false;
    site.past.push(site.plan);
    if (site.past.length > 400) site.past.shift();
    site.future.length = 0;
    const lost = keep ? [] : tidy(next);
    adopt(next, { sounds });
    if (lost.length)
      say(
        'bodo',
        lost.length > 1
          ? `${lost.length} Möbel hatten keinen Platz mehr. Das Holz kommt zurück ins Lager.`
          : `${THINGS[lost[0].what].name}: kein Platz mehr. Das Material kommt zurück ins Lager.`,
      );
    return true;
  }
  function adopt(next, { sounds = null, still = false, quiet = false } = {}) {
    const before = site.plan;
    const plan = numbered(next);
    site.plan = plan;
    const { pick, house, interior } = site;
    if (
      (pick?.key && !plan.context(pick.key)) ||
      (pick?.room && (!plan.isRoom(...pick.room) || plan.floorless(...pick.room))) ||
      (pick?.thing && !plan.things.some((t) => t.id === pick.thing))
    )
      site.pick = null;
    if (site.level !== null && !roomsOn(site.level).length)
      site.level = roomsOn(0).length ? Math.max(...[0, 1, 2].filter((j) => roomsOn(j).length)) : null;
    if (site.level !== null) site.focus = nearest(site.level, site.focus);
    house.show(plan, { still });
    interior.show(plan, { still });
    // What is drawn is kept, until it is built or thrown away.
    const { me } = store;
    const text = pack(plan);
    site.differs = !rules.isSame(rules.unpack(text), rules.unpack(me.house));
    const drawing = site.differs ? text : null;
    if (drawing !== me.drawing) store.act({ do: 'draw', house: drawing });
    sounds?.();
    judge(before, quiet);
    render();
    look();
    stand();
  }
  function step(from, to) {
    if (!from.length) return;
    to.push(site.plan);
    adopt(from.pop(), { sounds: noise.tick, quiet: true });
  }
  /** Another house on the same lot. The old one can be brought back. */
  function another(next) {
    site.pick = null;
    if (site.level !== null) {
      site.level = null;
      view.pitch = START.pitch;
      if (site.mode === 'moebel') site.mode = 'bauen';
    }
    change(next, { sounds: noise.grow });
  }

  function setBorder(key, state) {
    const { plan } = site;
    if (plan.of(key) !== state) change(plan.with(key, state), { sounds: noise.border[state] });
  }
  /** The next state this border can take. */
  function turnBorder(key) {
    const offers = site.plan.offers(key);
    if (offers.length < 2) noise.no();
    else setBorder(key, offers[(offers.indexOf(site.plan.of(key)) + 1) % offers.length]);
  }
  function addRoom(i, k) {
    const j = site.plan.high[field(i, k)];
    if (!change(site.plan.add(i, k), { sounds: noise.grow }) || site.level !== j) return;
    site.focus = [i, k];
    look();
    stand();
  }

  /* ---------------------------------------------------------------- what it takes, and building it */

  const priceOf = (plan) => rules.bill(plan, content.building);
  /** What lies in furniture that goes away with this drawing. It moves to the crates. */
  const emptied = (text) => rules.movedAlong(rules.unpack(store.me.house), rules.unpack(text), store.me.used).left;
  const EMPTIED = 'Was in dem Möbel lag, liegt jetzt in deinen Kisten.';
  /** The bill for the drawing: { text, due, back, missing }. */
  function cost() {
    const text = pack(site.plan);
    const { due, back } = rules.change(priceOf(rules.unpack(store.me.house)), priceOf(rules.unpack(text)));
    return { text, due, back: rules.sum(back, emptied(text)), missing: rules.lacking(store.reach, due) };
  }
  /** As much of the drawing as the store allows, as a house one can live in, or null. */
  function firstPart() {
    const from = rules.unpack(store.me.house);
    const paid = priceOf(from);
    const { reach } = store;
    const part = rules.partOf(
      from,
      rules.unpack(pack(site.plan)),
      (house) => !rules.lacking(reach, rules.change(paid, priceOf(house)).due),
    );
    return part && rules.pack(part);
  }
  /** What was only drawn until now gets nailed down. was: the house as it stood. at: where one looks, if no room is new. */
  let nails = null;
  function hammer(was, at) {
    const { home, plan, level } = site;
    const spots = plan
      .rooms()
      .filter(([i, k, j]) => j >= was.high[field(i, k)] && (level === null || j === level))
      .flatMap(([i, k, j]) => {
        const [u, v] = spot(i, k);
        return [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].map(([a, b]) => {
          // In front of the wall, and not in it.
          const [x, z] = home.out(u + a * (R / 2 + 0.2), v + b * (R / 2 + 0.2));
          const [cx, cz] = home.out(u, v);
          return { x, y: home.at.y + H * (j + 0.2 + 0.6 * Math.random()), z, way: [(x - cx) * 0.7, (z - cz) * 0.7] };
        });
      });
    for (let n = spots.length; n > PLACES; n -= 1) spots.splice(Math.floor(Math.random() * n), 1);
    nails = { s: 0, n: 0, at, spots: spots.length ? spots : [at] };
  }
  /** The whole house shakes with every stroke. After the last one the dust comes down, and one sees what it has cost. */
  function strike(dt) {
    nails.s += dt;
    const shakes = nails.n ? Math.max(0, 1 - (nails.s - (nails.n - 1) * BEAT) / (BEAT * 1.4)) : 0;
    site.house.group.scale.set(1 + 0.012 * shakes, 1 - 0.028 * shakes, 1 + 0.012 * shakes);
    if (nails.n === STROKES) {
      if (!shakes) nails = null;
      return;
    }
    if (nails.s < nails.n * BEAT) return;
    const last = nails.n === STROKES - 1;
    const floor = site.home.at.y + (site.level ?? 0) * H + 0.03;
    // From outside one is further away.
    const big = site.level === null ? 1 : 0.55;
    for (const at of nails.spots) {
      const { way } = at;
      flurry.burst('crumb', at, {
        tone: CHIP,
        many: 5,
        wide: 0.7,
        tall: 0.7,
        up: 2.4,
        out: 1.3,
        way,
        size: 4.4 * big,
        floor,
      });
      if (last)
        flurry.burst('snow', at, {
          tone: DUST,
          many: 7,
          wide: 1.1,
          tall: 0.9,
          up: 1.1,
          out: 1.4,
          way,
          size: 9 * big,
          floor,
        });
    }
    noise.nail(nails.n);
    nails.n += 1;
    if (!last) return;
    noise.build();
    nails.done();
  }

  /** Asks the rules to build it. quiet: nothing was due, so there is nothing to celebrate. */
  function build(text, { quiet = false } = {}) {
    const was = unpack(store.me.house);
    const { due } = rules.change(priceOf(rules.unpack(store.me.house)), priceOf(rules.unpack(text)));
    const left = Object.keys(emptied(text)).length > 0;
    const outcome = store.act({ do: 'build', house: text });
    if (!outcome.ok) {
      noise.no();
      const lacks = Object.keys(outcome.goods ?? {}).length > 0;
      game.hint(`${because(outcome)}${lacks ? ` ${game.guide.lacks(outcome.goods)}` : ''}`, lacks ? 9 : 6);
      return false;
    }
    site.built = true;
    if (left) game.hint(EMPTIED, 5);
    site.differs = !rules.isSame(rules.unpack(pack(site.plan)), rules.unpack(store.me.house));
    if (quiet) return true;
    const { home, level, focus } = site;
    const [x, z] = level === null ? [home.at.x, home.at.z] : home.out(...spot(...focus));
    const at = { x, y: home.at.y + (level === null ? home.top * 0.7 : level * H + 1.5), z };
    hammer(was, at);
    nails.done = () => {
      hud.pop(due, at, { out: true });
      const got = outcome.news.find(({ what }) => what === 'got')?.goods;
      if (got) hud.pop(got, at);
    };
    return true;
  }

  /** At the foot of the picture: what the drawing takes, and the buttons that go with it. */
  function bill() {
    const done = '<button type="button" class="plain-button" data-do="done">Fertig</button>';
    if (!site.differs) {
      strip.innerHTML = `<div class="deeds">${done}</div>`;
    } else {
      const { due, back, missing } = cost();
      const has = (goods) => Object.keys(goods).length > 0;
      const words = has(due) ? row(due, { need: true, seek: true }) : '<b>Kostet nichts.</b>';
      const part =
        missing && firstPart()
          ? '<button type="button" class="plain-button" data-do="begin">Schon mal anfangen</button>'
          : '';
      strip.innerHTML = `<div class="bill-line">${words}${has(back) ? `<span class="back">Zurück kommt ${row(back)}</span>` : ''}</div>
        <div class="deeds"><button type="button" class="main-button" data-do="raise"${missing ? ' aria-disabled="true"' : ''}>So bauen</button>${part}${done}</div>`;
    }
    strip.hidden = false;
  }

  /* ---------------------------------------------------------------- who says what */

  let spoken = null;
  const bodo = () =>
    `<button type="button" class="who" data-do="ask" aria-label="Bodo fragen, wie es weitergeht">${portrait('bodo')}</button>`;
  /** One bubble at a time, beside the face of whoever talks. It goes by itself. */
  function say(id, text) {
    const who = id === 'bodo' ? BODO : WISHES.find((w) => w.id === id);
    const words = wordStarts(text, 2).map((w) => ({ ...w, start: w.start * 0.6, ms: w.ms * 0.6 }));
    const seconds = (words.at(-1).start + words.at(-1).ms) / 1000;
    saying.innerHTML = `${id === 'bodo' ? bodo() : `<span class="who">${portrait(id)}</span>`}<div class="words" data-do="hush"><b>${who.name}</b><p>${words.map(({ word, start }) => `<span class="w" style="animation-delay:${Math.round(start)}ms">${word}</span>`).join(' ')}</p></div>`;
    saying.hidden = false;
    $('live').textContent = `${who.name}: ${text}`;
    spoken = { id, since: game.clock, until: game.clock + seconds + 3.2 + text.length * 0.05 };
    sound.speak(words, who.voice);
  }
  /** Only the face stays, for whoever wants to ask Bodo. */
  function hush() {
    spoken = null;
    saying.innerHTML = bodo();
    saying.hidden = false;
  }
  function onward(asked = false) {
    const now = seen().builder ?? 0;
    let next = now;
    while (next < STEPS.length - 1 && STEPS[next].done(site)) next += 1;
    if (next === now && !asked) return;
    seen().builder = next;
    // Whoever has put the first steps away does not need his plan either, unless they ask him.
    if (asked || !seen().unasked) say('bodo', STEPS[next].words);
  }
  /** After every change: who likes it now, and does Bodo have something to say? */
  function judge(before, quiet) {
    const { plan, liked, fresh } = site;
    const f = facts(plan);
    const glad = [];
    fresh.clear();
    for (const w of WISHES) {
      if (!w.test(plan, f)) liked.delete(w.id);
      else if (!liked.has(w.id)) {
        liked.add(w.id);
        glad.push(w);
        fresh.add(w.id);
      }
    }
    if (quiet) return;
    seen().said ??= [];
    const said = seen().said;
    // Bodo only remarks on what has just become so.
    const old = before && facts(before);
    const news = REMARKS.filter(
      (r) => !said.includes(r.id) && r.test(plan, f, before) && !(before && r.test(before, old, before)),
    );
    const [first] = glad.filter(({ id }) => !said.includes(`glad ${id}`));
    if (glad.length) noise.yes();
    if (first) {
      said.push(`glad ${first.id}`, ...news.map(({ id }) => id));
      say(first.id, first.glad);
      return;
    }
    // Whoever is still talking may finish, unless it is Bodo with his plan.
    if (spoken && game.clock - spoken.since < 2.6) return;
    const [remark] = news;
    if (!remark) return onward();
    said.push(remark.id);
    say('bodo', remark.text);
  }

  /* ---------------------------------------------------------------- furniture */

  const thingOf = (id) => site.plan.things.find((t) => t.id === id);
  function addThing(what) {
    const { plan, focus, level } = site;
    const place = findPlace(plan, what, [...focus, level ?? 0], { tone: THINGS[what].tone });
    if (!place) {
      noise.no();
      say('bodo', `${THINGS[what].name} passt hier nicht mehr hinein. Es muss noch jemand durchgehen können.`);
      return;
    }
    const next = plan.copy();
    next.things.push(place);
    numbered(next);
    site.pick = { thing: place.id };
    change(next, { sounds: noise.put, keep: true });
  }
  /** Changes a thing, if it can stand there. */
  function adjust(id, changes, sounds = noise.put) {
    const next = site.plan.copy();
    const thing = next.things.find((t) => t.id === id);
    if (!thing) return false;
    Object.assign(thing, changes);
    return !trouble(next, thing) && change(next, { sounds, keep: true });
  }
  /** Clockwise like the arrow, on the spot if possible, otherwise a step aside. */
  function turnThing() {
    const thing = thingOf(site.pick?.thing);
    if (!thing) return false;
    const [w, d] = sizeOf(thing);
    const near = [thing.x + w / 2, thing.z + d / 2];
    const rest = site.plan.copy();
    rest.things = rest.things.filter((t) => t.id !== thing.id);
    for (let n = 1; n < 4; n += 1) {
      const place = findPlace(rest, thing.what, [thing.i, thing.k, thing.j], {
        near,
        tone: thing.tone,
        turn: ((thing.turn ?? 0) + 4 - n) % 4,
      });
      if (!place) continue;
      const [a, b] = sizeOf(place);
      if (Math.hypot(place.x + a / 2 - near[0], place.z + b / 2 - near[1]) < 2.3)
        return adjust(thing.id, { x: place.x, z: place.z, turn: place.turn });
    }
    noise.no();
    say('bodo', 'Zum Drehen ist hier zu wenig Platz. Zieh es erst ein Stück weiter in die Mitte.');
    return false;
  }
  /** The tile under the pointer on the floor of the open storey. */
  function tileUnder(x, y) {
    const { origin, direction } = site.rayAt(x, y);
    const t = (site.level * H - origin.y) / direction.y;
    if (!(t > 0)) return null;
    const [px, pz] = [origin.x + direction.x * t, origin.z + direction.z * t];
    const [i, k] = [Math.floor(px / R + N / 2), Math.floor(pz / R + N / 2)];
    if (i < 0 || k < 0 || i >= N || k >= N) return null;
    const [mx, mz] = spot(i, k);
    return { i, k, x: (px - mx) / TILE + GRID / 2, z: (pz - mz) / TILE + GRID / 2 };
  }
  function push(x, y) {
    const { plan, level, grab } = site;
    const tile = tileUnder(x, y);
    if (!tile || !plan.isRoom(tile.i, tile.k, level) || plan.floorless(tile.i, tile.k, level)) {
      grab.no = 'outside';
      return;
    }
    const [w, d] = sizeOf(grab.start);
    const at = {
      ...grab.start,
      i: tile.i,
      k: tile.k,
      j: level,
      x: clamp(Math.round(tile.x + grab.dx - w / 2), 0, GRID - w),
      z: clamp(Math.round(tile.z + grab.dz - d / 2), 0, GRID - d),
    };
    if (['i', 'k', 'x', 'z'].every((n) => at[n] === grab.at[n])) return;
    grab.at = at;
    grab.no = trouble(
      plan,
      at,
      plan.things.filter((t) => t.id !== grab.id),
    );
    if (!grab.no) noise.tick();
  }

  /* ---------------------------------------------------------------- the camera and the child */

  const view = { ...START, zoom: 1, dist: 20 };
  /** Points the camera at the house, or into the room in focus. */
  function look() {
    const { plan, home, house, level, focus } = site;
    const [right, bottom] = site.covered();
    const [w, h] = stage.size;
    const top = h < 520 ? 60 : 72;
    const wide = w - right > h - bottom - top;
    const points = [];
    const at = new THREE.Vector3();
    if (level === null) {
      const used = [];
      for (let k = 0; k < N; k += 1)
        for (let i = 0; i < N; i += 1) {
          const [x, z] = spot(i, k);
          const storeys = plan.high[field(i, k)];
          if (storeys) {
            used.push([x, z]);
            const out = R / 2 + 0.3;
            for (const [a, b] of [
              [-out, -out],
              [out, -out],
              [out, out],
              [-out, out],
            ])
              points.push([x + a, -0.5, z + b], [x + a, storeys * H + 0.4, z + b]);
            points.push([x, storeys * H + 1.9, z]);
          } else if (plan.canAdd(i, k))
            for (const a of [-1.4, 1.4]) for (const b of [-1.4, 1.4]) points.push([x + a, home.ground(x, z), z + b]);
        }
      const [tx, ty, tz] = house.tip;
      points.push([tx, ty + 0.6, tz]);
      // The child belongs in the picture where it is wide enough.
      if (wide) points.push([aside(), -0.6, ASIDE], [aside() + 0.6, 0.9, ASIDE]);
      const middle = [0, 1].map((n) => (Math.min(...used.map((u) => u[n])) + Math.max(...used.map((u) => u[n]))) / 2);
      at.set(middle[0], Math.max(...plan.high) * H * 0.4, middle[1]);
    } else {
      const [x, z] = spot(...focus);
      const out = R / 2 + (w - right > 600 ? 1.5 : 0.7);
      for (const [a, b] of [
        [-out, -out],
        [out, -out],
        [out, out],
        [-out, out],
      ])
        points.push([x + a, level * H, z + b], [x + a * 0.8, level * H + 1.7, z + b * 0.8]);
      at.set(x, level * H + 0.6, z);
    }
    const toWorld = ([x, y, z]) => {
      const [wx, wz] = home.out(x, z);
      return [wx, home.at.y + y, wz];
    };
    const [, foot_] = game.covered();
    eye.show(points.map(toWorld), new THREE.Vector3(...toWorld([at.x, at.y, at.z])), {
      yaw: view.yaw,
      pitch: view.pitch,
      margins: [top, w - right > 700 ? 28 : 12, bottom - foot_ + (h > 500 ? 14 : 6)],
      nearest: level === null ? 13 : 7,
      pace: 5.5,
    });
    view.dist = eye.want.dist;
    house.open(level, level === null ? null : { x: spot(...focus)[0], z: spot(...focus)[1] });
    eye.clear = level === null ? 8.5 : 4;
  }
  /** Beside the house, and beside the lots where a room could still grow. */
  const aside = () =>
    Math.min(
      7.6,
      Math.max(
        ...[0, 1, 2].filter((i) => [0, 1, 2].some((k) => site.plan.high[field(i, k)])).map((i) => spot(i, 0)[0]),
      ) +
        R +
        2.5,
    );
  /**
   * Nobody stands in the picture while one builds. This is where the child will be once one is done: in the room one
   * looks at, where there is room, and otherwise beside the house.
   */
  let stood = '';
  function stand() {
    const { plan, home, isle, level, focus } = site;
    const place =
      level === null
        ? null
        : (findPlace(plan, 'tisch', [...focus, level], { near: [3, 4] }) ??
          findPlace(plan, 'stuhl', [...focus, level], { near: [3, 4] }));
    const sign = place ? [level, place.i, place.k, place.x, place.z].join() : `aside ${aside()}`;
    if (sign === stood) return;
    stood = sign;
    if (place) {
      const [x, z] = home.out(...placeOf(place));
      you.place(x, home.at.y + level * H, z, view.yaw);
    } else {
      const [ax, az] = home.out(aside(), ASIDE);
      const { x, z } = isle.terrain.settle({ x: ax, z: az });
      you.place(x, isle.terrain.floorAt(x, z), z, 0.5);
    }
  }
  function goTo(level, room = null) {
    const before = site.level;
    site.level = level;
    if (level !== null) {
      site.focus = room ?? nearest(level, site.focus);
      if (before === null) view.pitch = Math.max(view.pitch, INTO);
    } else {
      if (before !== null) view.pitch = START.pitch;
      if (site.mode === 'moebel') site.mode = 'bauen';
      shore.lampsHome();
    }
    const { pick } = site;
    const on = pick?.key
      ? level === null
        ? null
        : parse(pick.key).axis === 'y'
          ? -1
          : parse(pick.key).j
      : pick && (pick.room?.[2] ?? thingOf(pick.thing).j);
    if (pick && on !== level) site.pick = null;
    if (before !== level) view.zoom = 1;
    noise.tick();
    onward();
    render();
    look();
    stand();
  }

  /* ---------------------------------------------------------------- the bench */

  function render() {
    const { plan, level } = site;
    // The bill first: how high it is decides how much of the picture is left.
    bill();
    bench.show(workbench(site));
    site.fresh.clear();
    $('undo').disabled = !site.past.length;
    $('redo').disabled = !site.future.length;
    lift.innerHTML = `<button type="button" data-do="level:" aria-pressed="${level === null}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 11v8.5h15V11" fill="#BFEDE6" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m2.5 12 9.5-8 9.5 8Z" fill="#E0527B" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span class="long">Außen</span></button><hr>${[
      2, 1, 0,
    ]
      .filter((j) => plan.high.some((h) => h > j))
      .map(
        (j) =>
          `<button type="button" data-do="level:${j}" aria-pressed="${level === j}"${roomsOn(j).length ? '' : ' disabled'}><span class="long">${STOREYS[j]}</span><span class="short" aria-hidden="true">${j ? `${j}.` : 'E'}</span></button>`,
      )
      .join('')}`;
  }
  const choose = (pick) => {
    site.pick = pick;
    noise.tick();
    render();
    if (pick?.key && !seen().builder && site.plan.offers(pick.key).length < 2)
      say('bodo', 'Die Haustür bleibt, sonst kommt keiner mehr hinein. Nimm die Wand daneben.');
    else onward();
  };

  async function copy() {
    const area = $('code');
    let done = false;
    try {
      await navigator.clipboard.writeText(area.value);
      done = true;
    } catch {
      area.focus();
      area.select();
    }
    $('code-note').textContent = done ? 'Kopiert.' : 'Der Bauplan ist markiert. Jetzt kopieren.';
  }
  let dice = Math.floor(Math.random() * 1e6);
  const DO = {
    close: () => choose(null),
    tab(id) {
      const { pick, level } = site;
      if (id === 'moebel' ? !pick?.thing : pick?.thing) site.pick = null;
      site.mode = id;
      if (id === 'moebel' && level === null) goTo(0);
      else choose(site.pick);
    },
    level: (j) => goTo(j === '' ? null : Number(j)),
    state: (s, key) => setBorder(key, Number(s)),
    window: (w) => change(site.plan.copy().want('fenster', w, site.pick.key)),
    roof(form) {
      const { i, k, j } = parse(site.pick.key);
      const next = site.plan.copy();
      // Joined roofs change as a whole, a dome or a cap sits on one room.
      for (const [x, z] of ['kuppel', 'zipfel'].includes(form) ? [[i, k]] : cellsOf(i, k))
        next.want('dach', form, roomKey(x, z, j));
      change(next);
    },
    ridge() {
      const { i, k, j } = parse(site.pick.key);
      const next = site.plan.copy();
      const turned = site.plan.wish('first', roomKey(...cellsOf(i, k)[0], j)) ? 0 : 1;
      for (const [x, z] of cellsOf(i, k)) next.want('first', turned, roomKey(x, z, j));
      change(next);
    },
    add: (i, k) => addRoom(Number(i), Number(k)),
    remove(i, k) {
      site.pick = null;
      change(site.plan.remove(Number(i), Number(k)), { sounds: noise.gone });
    },
    scope(where) {
      site.scope = where;
      render();
    },
    tone(what, id) {
      const { list, whole } = paints(site);
      const { place, all } = list.find((l) => l.what === what);
      const next = site.plan.copy();
      if (whole || all || site.scope === 'all' || !place) next.want(what, id);
      else if (what === 'ziegel') {
        const { i, k, j } = parse(site.pick.key);
        for (const [x, z] of cellsOf(i, k)) next.want(what, id, roomKey(x, z, j));
      } else next.want(what, id, place);
      change(next, { sounds: noise.paint, keep: true });
    },
    flowers: (on) => change(site.plan.copy().want('blumen', Number(on)), { sounds: noise.paint, keep: true }),
    who(id) {
      const w = WISHES.find((one) => one.id === id);
      say(id, site.liked.has(id) ? w.glad : typeof w.wish === 'function' ? w.wish(facts(site.plan)) : w.wish);
    },
    example: (id) => another(unpack(content.houses[id].house)),
    surprise: () => another(dressUp(surprise((dice += 1)), dice)),
    drop() {
      another(unpack(store.me.house));
    },
    copy,
    load() {
      const next = unpack($('code').value);
      if (next) return another(next);
      noise.no();
      $('code-note').textContent = 'Das ist kein Bauplan. Vielleicht fehlt am Anfang oder am Ende ein Stück.';
    },
    thing: addThing,
    stow() {
      const next = site.plan.copy();
      next.things = next.things.filter((t) => t.id !== site.pick.thing);
      site.pick = null;
      change(next, { sounds: noise.gone, keep: true });
    },
    dye: (tone) => adjust(site.pick.thing, { tone }, noise.paint),
    ask: () => onward(true),
    hush,
    raise() {
      if (!build(cost().text)) return;
      onward();
      render();
    },
    begin() {
      const part = firstPart();
      if (!part || !build(part)) return;
      say('bodo', 'Mehr gibt das Lager nicht her. Ich lege einen Bleistift dorthin, wo wir aufgehört haben.');
      render();
    },
    done: finish,
  };
  const act = (verb, ...rest) => DO[verb]?.(...rest);
  for (const root of [lift, foot])
    root.addEventListener('click', (e) => {
      const button = e.target.closest('[data-do]');
      if (button && !button.disabled) game.act(...button.dataset.do.split(':'));
    });

  /* ---------------------------------------------------------------- coming and going */

  /** The house as it stands, with everything that was only drawn taken away again. */
  function restore() {
    const { home, interior } = site;
    home.text = null;
    home.show(store.me.house, { still: true });
    interior.show(home.plan, { still: true });
  }
  /** What costs nothing is simply so. Everything else stays a drawing until it is paid. */
  function finish() {
    let left = false;
    if (site.differs) {
      const { text, due } = cost();
      if (!Object.keys(due).length) {
        left = Object.keys(emptied(text)).length > 0;
        build(text, { quiet: true });
      }
    }
    const { isle, folk, home, level } = site;
    const waits = site.differs;
    restore();
    const { x, z } = you.at;
    const [i, k] = site.focus;
    if (
      level !== null &&
      !stood.startsWith('aside') &&
      home.plan.isRoom(i, k, level) &&
      !home.plan.floorless(i, k, level)
    )
      game.go('indoors', { isle, folk, at: { x, z, level } });
    else
      game.go(isle.id, { from: { x: home.door.at.x, z: home.door.at.z, turn: home.door.face + Math.PI }, glide: true });
    if (waits) game.hint('Dein Bauplan bleibt liegen, bis alles da ist.', 5);
    else if (left) game.hint(EMPTIED, 5);
  }

  const chapter = {
    outside: true,
    site,
    get terrain() {
      return site.isle.terrain;
    },
    /** isle, folk: the island and its people. level: the storey one comes from, null from outside. */
    enter({ isle, folk, level = null }) {
      const { home } = isle;
      const house = home.detail();
      home.inside = dressOwn(home.inside ?? new Interior(home.group));
      home.open = true;
      // Whoever builds wants to see the colour of the roof, not the snow on it.
      house.bare = true;
      Object.assign(site, {
        isle,
        folk,
        home,
        house,
        interior: home.inside,
        pick: null,
        mode: 'bauen',
        past: [],
        future: [],
        grab: null,
        hover: null,
        gripped: false,
        built: false,
      });
      const at = home.group.worldToLocal(you.at.clone());
      site.level = level;
      site.focus = [at.x, at.z].map((v) => clamp(Math.floor(v / R + N / 2), 0, N - 1));
      Object.assign(view, {
        yaw: level === null ? START.yaw : eye.now.yaw,
        pitch: level === null ? START.pitch : INTO,
        zoom: 1,
      });
      world.uVeil.value.set(7, 10);
      if (level === null) shore.lampsHome();
      you.figure.root.visible = false;
      you.calm = false;
      stood = '';
      help.enter();
      site.plan = null;
      site.liked.clear();
      adopt(numbered(unpack(store.me.drawing ?? store.me.house)), { quiet: true });
      site.fresh.clear();
      hush();
      game.lessons.knows('build');
      if (!seen().unasked && (seen().builder ?? 0) < STEPS.length - 1) game.wait(1.2).then(() => onward(true));
    },
    leave(id) {
      nails = null;
      site.house.group.scale.setScalar(1);
      flurry.clear();
      help.leave();
      bench.hide();
      saying.hidden = true;
      strip.hidden = true;
      sound.hush?.();
      world.uVeil.value.copy(veil);
      eye.clear = null;
      const { home, isle } = site;
      home.near.bare = false;
      for (const other of isle.houses) other.group.visible = true;
      if (home.text !== store.me.house || home.near.plan !== home.plan) restore();
      if (id === 'indoors') return;
      home.open = false;
      home.near.open(null);
      shore.lampsHome();
    },
    act,
    undo: () => step(site.past, site.future),
    redo: () => step(site.future, site.past),
    changed() {
      hud.stars();
    },

    /** A finger or a button goes down. Furniture under it can be pushed around. */
    press(x, y, touch) {
      site.gripped = true;
      if (site.mode !== 'moebel' || site.level === null) return;
      const id = site.under(x, y, touch)?.thing;
      if (!id) return;
      const start = thingOf(id);
      const tile = tileUnder(x, y);
      const [w, d] = sizeOf(start);
      const inRoom = tile && tile.i === start.i && tile.k === start.k;
      site.grab = {
        id,
        start,
        at: start,
        no: null,
        moved: false,
        dx: inRoom ? clamp(start.x + w / 2 - tile.x, -1.5, 1.5) : 0,
        dz: inRoom ? clamp(start.z + d / 2 - tile.z, -1.5, 1.5) : 0,
      };
    },
    drag(dx, dy, x, y) {
      const { grab } = site;
      if (grab) {
        if (!grab.moved) {
          grab.moved = true;
          choose({ thing: grab.id });
        }
        push(x, y);
        return;
      }
      view.yaw -= dx * 0.0065;
      view.pitch += dy * 0.005;
    },
    /** cancel: the page took the finger away, or a second one came down. */
    release(cancel = false) {
      site.gripped = false;
      const { grab } = site;
      site.grab = null;
      if (!grab?.moved || cancel) return;
      if (grab.no) noise.no();
      else adjust(grab.id, { i: grab.at.i, k: grab.at.k, j: grab.at.j, x: grab.at.x, z: grab.at.z });
    },
    hover(x, y) {
      site.hover = x === null ? null : { x, y };
    },
    zoom(k) {
      view.zoom = clamp(view.zoom * k, 0.35, 1.7);
    },
    tap(x, y, touch) {
      const { mode, level, pick, focus } = site;
      const found = site.under(x, y, touch);
      if (!found) {
        if (pick) choose(null);
      } else if (found.thing) choose({ thing: found.thing });
      else if (found.room) {
        const [i, k, j] = found.room;
        // Through an open wall one steps right in.
        if (level === null) return goTo(j, [i, k]);
        if (!same(focus, [i, k])) {
          site.focus = [i, k];
          look();
          stand();
        }
        choose(mode === 'moebel' ? null : { room: found.room });
      } else if (mode === 'moebel') choose(null);
      else if (mode === 'bauen' && pick?.key === found.key) turnBorder(found.key);
      else choose({ key: found.key });
    },
    key(letter) {
      const { pick, mode } = site;
      if (letter === 'escape') pick ? choose(null) : finish();
      else if (pick?.thing && letter === 'r') turnThing();
      else if (pick?.thing && (letter === 'delete' || letter === 'backspace')) DO.stow();
      else if (pick?.key && mode === 'bauen' && ['1', '2', '3'].includes(letter))
        DO.state(Number(letter) - 1, pick.key);
      else return false;
      return true;
    },

    move(t, dt) {
      const { isle, folk, home, interior, level, focus, grab } = site;
      const { keys } = game;
      const press = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);
      view.yaw += press('ArrowRight', 'ArrowLeft') * dt * 1.7;
      view.pitch = clamp(view.pitch + press('ArrowUp', 'ArrowDown') * dt * 1.1, level === null ? 0.05 : 0.42, 1.4);
      Object.assign(eye.want, { yaw: view.yaw, pitch: view.pitch, dist: view.dist * view.zoom });
      eye.pace = site.gripped ? 9 : 5.5;
      const { position } = stage.camera;
      folk.move(t, dt, AWAY, null);
      isle.move(t, dt, home.at, position, game.wind);
      interior.live(dt, level ?? LEVELS, grab);
      interior.clocks(t, () => [game.weather.shown]);
      if (level !== null) interior.lamps(home, level, { x: spot(...focus)[0], z: spot(...focus)[1] });
      // A neighbour's house between the camera and the building site steps out of the way.
      const [ax, az] = [home.at.x - position.x, home.at.z - position.z];
      const far = Math.hypot(ax, az) || 1;
      for (const other of isle.houses) {
        if (other === home) continue;
        const [bx, bz] = [other.at.x - position.x, other.at.z - position.z];
        const along = (bx * ax + bz * az) / far;
        other.group.visible = along > far - 6 || Math.abs(bx * az - bz * ax) / far > 8;
      }
      help.move(dt);
      if (nails) strike(dt);
      flurry.move(dt, game.wind);
      if (spoken && game.clock > spoken.until) hush();
    },
    resize() {
      render();
      look();
    },
  };
  return chapter;
}
