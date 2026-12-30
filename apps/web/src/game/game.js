/*
 * The playable slice of Wimpelbucht. This file holds what all chapters share: the stage, the voices,
 * the hands and keys, the light of the day, and the clock. The world itself is kept by store.js.
 */

import { Actor, clamp, wrap } from '../actors.js';
import { Avatar } from '../avatar.js';
import { leave, opened, placeKept } from '../door/opened.js';
import { loadDrawing } from '../faces.js';
import { suri, zipp } from '../figures/climbers.js';
import * as figures from '../figures/figures.js';
import { fluffi } from '../figures/fluffi.js';
import { gigi } from '../figures/gigi.js';
import { mimi, theo } from '../figures/movers.js';
import { bodo, funki, hugo } from '../figures/neighbours.js';
import { okto } from '../figures/okto.js';
import { world } from '../kit.js';
import { PATHS } from '../land.js';
import { art } from '../packs/art.js';
import { figureOf } from '../packs/figure.js';
import { pick, plainer, shadows } from '../plainer.js';
import { covered, eye, raise, sound, stage, step } from '../scenery.js';
import { calm, phone } from '../stage.js';
import { VOICES } from '../voice.js';
import { Bench } from '../voyage/bench.js';
import { ABROAD, SITES } from '../voyage/chart.js';
import { dressed } from '../voyage/choices.js';
import { splashes } from '../voyage/creatures.js';
import { dressing } from '../voyage/dressing.js';
import { harbour, MOORING } from '../voyage/harbour.js';
import { DECK } from '../voyage/sewing.js';
import { Talk } from '../voyage/talk.js';
import { voyage } from '../voyage/voyage.js';
import { abroad } from './abroad.js';
import { ashore } from './ashore.js';
import { boarding } from './boarding.js';
import { builder } from './builder.js';
import { charting } from './charting.js';
import { curating } from './curating.js';
import { designer } from './designing.js';
import { Garden } from './garden.js';
import { gardening } from './gardening.js';
import { Gardens } from './gardens.js';
import { goal } from './goals.js';
import { guests } from './guests.js';
import { Guide } from './guide.js';
import { hall } from './hall.js';
import { Hand } from './hand.js';
import { Household } from './household.js';
import { Hud } from './hud.js';
import { indoors } from './indoors.js';
import { Isle } from './isle.js';
import { Laws } from './laws.js';
import { Lessons } from './lessons.js';
import { living } from './living.js';
import { Menu } from './menu.js';
import { HOME } from './mine.js';
import { noises } from './noises.js';
import { outdoors } from './outdoors.js';
import { Pointer } from './pointer.js';
import { Roads } from './roads.js';
import { BAY, bayTerrain } from './sites.js';
import { slide } from './slide.js';
import { bayPlaces, together } from './spots.js';
import { content, ME, store, wareOf } from './store.js';
import { visitors } from './visitors.js';
import { retake } from './walk.js';
import { Weather } from './weather.js';
import { nameOf } from './words.js';

const $ = (id) => document.getElementById(id);
/** Where the boat lies at each island. */
const BERTHS = { bay: MOORING, ...Object.fromEntries(ABROAD.map((id) => [id, SITES[id].berth])) };
/** From the edge of the jetty one steps onto the deck of the cutter, and from there into the boats behind it. */
const [PIER, ABOARD] = [
  { x: -11.2, z: -9.15 },
  { x: -10.7, y: 0.68, z: -10.9 },
];

/** What belongs to the player, for the sewing room, the harbour and the crossing. Wares are paid for by the rules. */
const state = {
  get stars() {
    return store.me.stars;
  },
  owned: {
    includes: (piece) => store.owns(piece),
    push: (piece) => store.act({ do: 'buy', ware: wareOf(piece) }),
    [Symbol.iterator]: () => store.pieces[Symbol.iterator](),
  },
};
for (const key of ['recipe', 'name', 'flag', 'boat', 'crew', 'seen', 'sea'])
  Object.defineProperty(state, key, {
    get: () => store.self[key],
    set: (value) => (store.self[key] = value),
    enumerable: true,
  });

/* ------------------------------------------------------------------ the stage */

const canvas = $('view');
const { scene } = stage;
const talk = new Talk({
  sound,
  project: (place) => eye.project(place),
  bubbles: $('bubbles'),
  answers: $('answers'),
  live: $('live'),
});

/* ------------------------------------------------------------------ what the chapters share */

let clock = 0;
let timers = [];
let chapter = null;
let skip = null;
let direct = null;
let faded = null;
const chapters = {};
const past = [];
const PLACES = {
  sew: 'is-sewing',
  boat: 'is-mooring',
  sail: 'is-sailing',
  build: 'is-building',
  design: 'is-building',
  indoors: 'is-inside',
  hall: 'is-inside',
  slide: 'is-sliding',
  bay: 'is-ashore',
  ...Object.fromEntries(ABROAD.map((id) => [id, 'is-ashore'])),
};

export const game = {
  state,
  stage,
  scene,
  sound,
  talk,
  eye,
  covered,
  phone,
  calm,
  actors: {},
  wind: 1,
  noise: noises(sound),
  save: () => store.save(),
  get clock() {
    return clock;
  },
  /** The one that goes on right now. */
  get chapter() {
    return chapter;
  },
  /** Goes on after some seconds of the game. Whoever leaves a chapter never comes back from here. */
  wait: (seconds) => new Promise((done) => timers.push({ at: clock + seconds, done })),
  /** Drops all that was still to come. */
  forget() {
    timers = [];
    skip = null;
    talk.stop();
  },

  /** What can be done here, as buttons at the lower edge of the picture. */
  deed(html = '', { middle = false } = {}) {
    const box = $('act');
    if (box.innerHTML !== html) box.innerHTML = html;
    box.classList.toggle('is-middle', middle);
    box.hidden = !html;
  },
  hint(text, seconds = 0) {
    if (text) $('hint').textContent = text;
    $('hint').classList.toggle('is-gone', !text);
    clearTimeout(faded);
    if (seconds) faded = setTimeout(() => game.hint(), seconds * 1000);
  },
  /** Is there enough to pay with? What is bought is paid for by the rules, once it is owned. */
  pay: (stars) => state.stars + stars >= 0,

  /** Keeps what was before a change. Changes with the same key that follow at once count as one. */
  remember(key = null) {
    const last = past.at(-1);
    const { recipe, name, flag, boat } = state;
    if (key && last?.key === key && clock - last.at < 1.4) last.at = clock;
    else past.push({ key, at: clock, was: JSON.stringify({ recipe, name, flag, boat }) });
    if (past.length > 60) past.shift();
    $('undo').disabled = false;
  },

  /** What the player says: aloud, in the voice that was picked, and it goes on by itself. */
  async answer(text) {
    talk.say('you', text, { free: true });
    const seconds = Math.min(2.6, talk.left) + 0.45;
    await Promise.race([game.wait(seconds), new Promise((done) => (skip = done))]);
    skip = null;
  },
  /**
   * Plays a talk from line to line, for the sewing room and the sea. before and after hold what a line
   * sets in motion: before it is said, or once it has been read.
   */
  async play(lines, { who = null, from = 'begin', before = {}, after = {} } = {}) {
    for (let id = from; id; ) {
      const line = lines[id];
      if (line.do) await before[line.do]?.(line);
      const pick = await talk.say(line.who ?? who, line.text, {
        mood: line.mood,
        ask: line.ask?.map(([text]) => text),
      });
      if (line.do) await after[line.do]?.(line);
      if (!line.ask) id = line.go;
      else {
        await game.answer(line.ask[pick][0]);
        id = line.ask[pick][1];
      }
    }
    talk.hush();
  },
  /** Names and other things that differ from child to child. */
  fill: (text) => text.replaceAll('{name}', state.name || 'du'),
  go,
  /** Out of the sewing room: the first time to the own crate, later down from the deck. */
  dressed() {
    const first = !store.self.ready;
    store.self.ready = true;
    go(
      'bay',
      first ? { fresh: true, glide: true } : { from: { x: DECK.x + DECK.r + 0.9, z: DECK.z + 0.8, turn: Math.PI / 2 } },
    );
  },

  /** While two talk, fn holds the camera. Without one it goes back to where it was. */
  stageTalk(fn) {
    direct = fn;
    document.body.classList.toggle('is-telling', Boolean(fn));
    fn?.();
  },
  get directed() {
    return Boolean(direct);
  },
  /** Room that the answers need: at the side of a flat screen, else below. */
  room() {
    const [w, h] = stage.size;
    return h < 520 ? { beside: Math.min(380, w * 0.46) + 14, low: 14 } : { beside: 0, low: w < 700 ? 210 : 190 };
  },
  /** Shows where the next idea leads. Whoever has asked once needs not be told again that one can. */
  where(how = {}) {
    if (!how.quiet) game.lessons.knows('note');
    chapter?.where?.(how);
  },
  /** A ring where somebody has pointed. */
  mark({ x, y = null, z }) {
    const p = eye.project({ x, y: 0.1 + (y ?? chapter.terrain?.floorAt(x, z) ?? 0), z });
    const ring = document.createElement('i');
    ring.className = 'tap';
    ring.style.translate = `${p.x}px ${p.y}px`;
    $('pops').append(ring);
    setTimeout(() => ring.remove(), 600);
  },

  /** -1 is the early morning, 0 day, 1 dusk, 2 night. */
  daylight(k) {
    game.shore.dusk = Math.max(0, k);
    stage.daylight(k);
  },
  /** Is there a sky above one, or a roof? What one sees through a hole has a place of its own, and no weather. */
  get outside() {
    return !game.peeps && (Boolean(chapter?.outside) || chapter === chapters.boat);
  },
  /** Between four walls. The weather is to be seen from there as well, but it does not come in. */
  get within() {
    return Boolean(game.peeps) || chapter === chapters.indoors || chapter === chapters.hall;
  },
  /** The picture goes dark, or comes back. */
  dim(on) {
    const box = $('night');
    if (on) {
      box.innerHTML = '';
      box.hidden = false;
      void box.offsetWidth;
    }
    box.classList.toggle('is-on', on);
    return game.wait(on ? 0.9 : 0.7).then(() => {
      box.hidden = !on;
    });
  },
  /** One has gone to bed. Returns the news of the night once the last one sleeps, or null for whoever gets up again. */
  nightfall: (news) => game.household?.night(news) ?? news,
  /** A new day, and what has happened over night. Whoever has read it goes on. */
  async dawn(day, lines) {
    const box = $('night');
    box.innerHTML = `<div><p class="day">Tag <b>${day}</b></p>${lines.length ? `<ul>${lines.map((line) => `<li>${line}</li>`).join('')}</ul><button type="button" class="main-button">Aufstehen</button>` : ''}</div>`;
    if (!lines.length) return game.wait(1.7);
    const button = box.querySelector('button');
    button.focus({ preventScroll: true });
    return new Promise((done) => button.addEventListener('click', done, { once: true }));
  },
};

function undo() {
  if (chapter.undo) {
    chapter.undo();
    return;
  }
  const step = past.pop();
  $('undo').disabled = !past.length;
  if (!step) return;
  Object.assign(store.self, JSON.parse(step.was));
  chapter.undone?.();
  store.save();
}

/** So far down the note with the next idea reaches. */
let noted = 0;
/** So far down reaches a slip of paper that says how something is done. Nothing else may hang above that. */
game.slipped = 0;
/** A slip is never wider than this, and rather steps down than being narrower than that. */
const [WIDEST, NARROWEST, APART] = [416, 320, 14];
/** What stands in the middle at the top steps down below all of these that would be in its way. */
const below = (box, others) => {
  box.style.top = '';
  if (!box.offsetHeight) return;
  const top = Number.parseFloat(getComputedStyle(box).top);
  const [left, right] = [-1, 1].map((side) => (innerWidth + side * box.offsetWidth) / 2);
  const low = others
    .filter((one) => one.offsetHeight)
    .map((one) => one.getBoundingClientRect())
    .filter((one) => one.left < right + 8 && one.right > left - 8 && one.bottom + 8 > top)
    .map(({ bottom }) => bottom);
  if (low.length) box.style.top = `${Math.round(Math.max(...low) + 10)}px`;
};
/** A slip lies between the note and the buttons. On a narrow screen it finds room below them, as a hint does. */
game.makeRoom = () => {
  // The note itself slides in. What it stands in stays where it is.
  const note = $('note').offsetHeight ? $('note').parentElement : null;
  const [slip, hint, tools] = ['slip', 'hint', 'tools'].map($);
  const others = note ? [note, tools] : [tools];
  const from = (note?.getBoundingClientRect().right ?? 0) + APART;
  const to = tools.getBoundingClientRect().left - APART;
  noted = note?.getBoundingClientRect().bottom ?? 0;
  Object.assign(slip.style, { left: '', maxWidth: '' });
  if (to - from < NARROWEST) below(slip, others);
  else {
    Object.assign(slip.style, { top: '', maxWidth: `${Math.min(WIDEST, to - from)}px` });
    const half = slip.offsetWidth / 2;
    slip.style.left = `${Math.round(clamp(innerWidth / 2, from + half, to - half))}px`;
  }
  game.slipped = slip.offsetHeight && !slip.matches('.is-gone') ? slip.offsetTop + slip.offsetHeight : 0;
  if (hint.closest('.is-ashore, .is-inside')) below(hint, others);
  else hint.style.top = '';
  if (game.slipped && hint.offsetTop < game.slipped + 10) hint.style.top = `${game.slipped + 10}px`;
};
const sizes = new ResizeObserver(() => game.makeRoom());
for (const id of ['hint', 'note', 'slip', 'tools']) sizes.observe($(id));
addEventListener('resize', () => game.makeRoom());

/**
 * Where bubbles may be while one is on foot: below the buttons at the top and a slip of paper, if there are any, and
 * beside the bench. A flat page has no room to give away, and while somebody speaks all of that is gone.
 */
const onLand = () => {
  const [right, bottom] = covered();
  const top = stage.size[1] >= 520 ? 78 : direct ? 22 : Math.max(62, Math.round(noted) + 18);
  return [game.peeps ? 8 : direct ? top : Math.max(top, game.slipped + 12), right, bottom, 0];
};
/** Turns to another chapter, from wherever one is. args: where one comes from, and what for. */
export function go(id, args = {}) {
  game.forget();
  game.stageTalk(null);
  past.length = 0;
  $('undo').disabled = true;
  game.deed();
  game.hint();
  game.lessons?.leave();
  chapter?.leave?.(id);
  for (const name of new Set(Object.values(PLACES))) document.body.classList.toggle(name, PLACES[id] === name);
  document.body.classList.toggle('is-away', PLACES[id] !== 'is-ashore');
  chapter = chapters[id];
  talk.area = onLand;
  store.save();
  chapter.enter(args);
}

/* ------------------------------------------------------------------ hands and keys */

const act = (verb, ...rest) => {
  sound.unlock();
  game.hint();
  // Whatever is missing can be looked for from wherever one reads that it is.
  if (verb === 'seek') game.guide.seek(...rest, { open: true });
  else chapter.act?.(verb, ...rest);
};
game.act = act;
const bench = new Bench($('bench'), { act, slide: (name, value) => chapter.slide?.(name, value) });
game.bench = bench;
for (const id of ['act', 'tools'])
  $(id).addEventListener('click', (e) => {
    const button = e.target.closest('[data-do]');
    // A key of a piano has sounded already when the finger came down, and a tool has been taken. A click without a finger
    // comes from the keyboard.
    if (button && !(button.matches('[data-now], [data-tool]') && e.detail)) act(...button.dataset.do.split(':'));
  });
$('act').addEventListener('pointerdown', (e) => {
  const button = e.target.closest('[data-now], [data-tool]');
  if (!button || e.button) return;
  if (button.matches('[data-now]')) {
    act(...button.dataset.do.split(':'));
    return;
  }
  sound.unlock();
  // The box keeps hold of the finger, wherever that goes. The sign itself may be gone by then.
  if (chapter.strokes?.press(button, e)) $('act').setPointerCapture(e.pointerId);
});
$('act').addEventListener('pointermove', (e) => chapter.strokes?.draw(e));
for (const end of ['pointerup', 'pointercancel']) $('act').addEventListener(end, (e) => chapter.strokes?.lift(e));
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', () => chapter.redo?.());
/** What the settings say about the household. Whoever plays alone finds out there how to get to one. */
const { Hosting: Home } =
  import.meta.env.MODE === 'alone' ? await import('./moving.js') : await import('../door/hosting.js');
const menu = new Menu($('menu'), {
  sound,
  changed: (name) => name === 'camera' && retake(),
  // In the trial bay there is nothing to learn, one only looks around.
  lessons: () => (store.probing ? null : game.lessons),
  home: (sheet) => new Home(sheet),
  // Whoever plays alone finds nothing at the title but the way back.
  title: opened.link && leave,
});
$('gear').addEventListener('click', () => menu.show());
document.addEventListener('visibilitychange', () => sound.pause(document.hidden));

/** Goes on with a talk. True if there was one to go on with. */
function onward() {
  if (skip) {
    skip();
    return true;
  }
  return talk.advance();
}
const grip = new Map();
canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(e.pointerId);
  grip.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0 });
  if (grip.size === 1 && e.button === 0) chapter.press?.(e.clientX, e.clientY, e.pointerType !== 'mouse');
  else chapter.release?.(true);
});
const span = () => {
  const [a, b] = [...grip.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};
/** How two fingers lie to each other. */
const tilt = () => {
  const [a, b] = [...grip.values()];
  return Math.atan2(b.y - a.y, b.x - a.x);
};
canvas.addEventListener('pointermove', (e) => {
  const g = grip.get(e.pointerId);
  if (!g) {
    if (e.pointerType === 'mouse') chapter.hover?.(e.clientX, e.clientY);
    return;
  }
  const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
  const two = grip.size === 2;
  const [before, slant] = two ? [span(), tilt()] : [0, 0];
  Object.assign(g, { x: e.clientX, y: e.clientY });
  g.far = Math.max(g.far, Math.hypot(g.x - g.x0, g.y - g.y0));
  if (two) {
    chapter.zoom?.(before / Math.max(20, span()));
    chapter.slip?.(dx / 2, dy / 2, wrap(tilt() - slant));
  } else if (g.far > 7) chapter.drag?.(dx, dy, e.clientX, e.clientY);
});
const lift = (e) => {
  const g = grip.get(e.pointerId);
  // The end of a pinch is no tap.
  if (grip.size === 2) for (const one of grip.values()) one.far = 99;
  if (!grip.delete(e.pointerId)) return;
  chapter.release?.(e.type !== 'pointerup');
  if (e.type === 'pointerup' && g.far <= 7 && !onward()) chapter.tap?.(e.clientX, e.clientY, e.pointerType !== 'mouse');
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', () => chapter.hover?.(null));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    chapter.zoom?.(Math.exp(clamp(e.deltaY, -160, 160) * 0.0012));
  },
  { passive: false },
);

const ARROWS = { w: 'ArrowUp', a: 'ArrowLeft', s: 'ArrowDown', d: 'ArrowRight' };
const keys = new Set();
game.keys = keys;
addEventListener('keydown', (e) => {
  sound.unlock();
  if (e.target.closest?.('input, textarea')) return;
  const letter = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (letter === 'z' || letter === 'y')) {
    if (letter === 'y' || e.shiftKey) chapter.redo?.();
    else undo();
    e.preventDefault();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (talk.choose && /^[1-9]$/.test(e.key)) {
    talk.choose(Number(e.key) - 1);
    return;
  }
  if (talk.choose && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const buttons = [...$('answers').querySelectorAll('button')];
    const at = buttons.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    buttons[(at + buttons.length) % buttons.length].focus();
    e.preventDefault();
    return;
  }
  const inPage = e.target.tagName === 'BUTTON';
  if ((e.key === 'Enter' || e.key === ' ') && !inPage && !e.repeat) {
    game.enter = true;
    if (onward() || chapter.enterKey?.()) e.preventDefault();
    return;
  }
  if (letter === 'e') game.enter = true;
  if (!e.repeat && chapter.key?.(letter)) {
    e.preventDefault();
    return;
  }
  // Whatever could be shut is shut by now.
  if (!e.repeat && letter === 'escape') {
    keys.clear();
    menu.show();
    e.preventDefault();
    return;
  }
  if (/^Arrow|^[wasd]$/.test(e.key) && !(inPage && e.target.closest('#bench'))) {
    keys.add(ARROWS[letter] ?? e.key);
    e.preventDefault();
  }
});
addEventListener('keyup', (e) => {
  if (['enter', ' ', 'e'].includes(e.key.toLowerCase())) game.enter = false;
  keys.delete(ARROWS[e.key.toLowerCase()] ?? e.key);
});
addEventListener('blur', () => {
  game.enter = false;
  keys.clear();
});

/* ------------------------------------------------------------------ the clock */

/** The island one is on foot on right now, in one of its rooms or on one of its slides as well, or null. */
const ground = () =>
  [chapters.hall, chapters.slide, chapters[store.me.at]].includes(chapter) && !store.me.voyage ? store.me.at : null;
let frames = 0;
/** The figures of all residents. */
const crowd = [];
export function tick(dt, blind = false) {
  if (menu.open || game.household?.halted) return;
  // Whoever reads a map has all the time in the world. The game waits, and nothing of it is drawn.
  if (game.guide?.map.open) {
    if (!blind) game.guide.map.draw(performance.now() / 1000);
    return;
  }
  if (chapter?.paused) {
    if (!blind) chapter.draw(performance.now() / 1000);
    return;
  }
  clock += dt;
  frames += 1;
  world.uTime.value = clock;
  world.uWind.value = calm ? 0.4 : game.wind;
  const due = timers.filter((t) => t.at <= clock);
  if (due.length) {
    timers = timers.filter((t) => t.at > clock);
    for (const { done } of due) done();
  }
  chapter?.move?.(clock, dt);
  // The day goes on with what is done. Light and weather follow slowly.
  game.laws.move(dt, ground());
  game.weather.move(dt, eye);
  // The own boat waits where one has gone ashore, as long as nobody sits in it.
  if (chapter && !['boat', 'sail'].some((id) => chapters[id] === chapter))
    chapters.boat.rest(clock, dt, chapter.berth ?? BERTHS[store.me.at]);
  // What is on board stands on deck, wherever the boat is.
  game.hold.look();
  game.shore.hour = game.weather.shown;
  game.shore.move(clock, dt, calm ? 0.4 : game.wind, eye);
  game.splash.move(clock);
  eye.move(dt);
  game.guide.move(dt, blind);
  game.household?.move(clock, dt);
  chapter?.paint?.();
  talk.place();
  game.pointer.move();
  // Shadows follow every second picture, on phones every third.
  if (frames % (phone ? 3 : 2) === 0) stage.shade();
  if (blind) return;
  pick(crowd, stage.camera.position);
  stage.draw(dt);
}

/* ------------------------------------------------------------------ setting up */

async function setUp() {
  game.shore = await raise();
  game.shore.lives(HOME);
  game.laws = new Laws();
  talk.manner = () => game.laws.manner;
  game.weather = new Weather(game, scene);
  game.splash = splashes(scene);
  await step('Die Bewohner räumen auf');
  const garden = new Garden(game, { parent: game.shore.land });
  garden.refresh(true);
  const spots = bayPlaces(game.shore, garden);
  const gardens = new Gardens(game, { parent: game.shore.land, own: garden });
  const terrain = bayTerrain(game.shore.solid, gardens, spots.solid);
  gardens.terrain = terrain;
  const drawn = {
    bolle: figures.bolle,
    pixel: figures.pixel,
    flora: figures.flora,
    fluffi,
    hugo,
    bodo,
    funki,
    gigi,
    okto,
    mimi,
    theo,
    zipp,
    suri,
  };
  /** Everybody has a name and a voice, also whoever only ever writes letters. */
  for (const [id, { voice }] of Object.entries(content.cast))
    if (!talk.people.has(id))
      talk.people.set(id, { name: nameOf(id), voice, pen: art.cast[id]?.pen, actor: null, head: null });
  /** Those of the game are built from the drawings of Plauderkiste, and whoever has come with a pack has brought their own. */
  const everybody = [
    ...Object.entries(drawn).map(([id, make]) => [
      id,
      async () => {
        const drawing = await loadDrawing(id);
        return () => make(drawing);
      },
    ]),
    ...Object.entries(art.cast).flatMap(([id, one]) => (one.body ? [[id, async () => () => figureOf(id, one)]] : [])),
  ];
  for (const [id, ready] of everybody) {
    const make = await ready();
    const figure = await make();
    await plainer(figure, make);
    const actor = new Actor(figure);
    game.actors[id] = actor;
    figure.root.visible = false;
    crowd.push(figure);
    scene.add(figure.root);
    talk.people.set(id, {
      name: nameOf(id),
      voice: VOICES[id] ?? content.cast[id]?.voice,
      pen: art.cast[id]?.pen,
      actor,
      head: () => ({ x: actor.at.x, y: actor.at.y + actor.figure.height, z: actor.at.z }),
    });
  }
  shadows(stage, () => crowd);
  await step('Jemand wird an Land gespült');
  const avatar = new Avatar();
  await avatar.set(dressed(state.recipe));
  game.avatar = avatar;
  game.actors.you = new Actor(avatar);
  scene.add(avatar.root);
  const { you } = game.actors;
  talk.people.set('you', {
    get name() {
      return state.name || 'Du';
    },
    get voice() {
      return state.recipe.voice;
    },
    actor: you,
    head: () => ({ x: you.at.x, y: you.at.y + avatar.height, z: you.at.z }),
  });
  game.hud = new Hud(game);
  game.pointer = new Pointer(game);
  game.lessons = new Lessons(game);
  await step('Pixel prüft, ob Boote schwimmen');
  chapters.sew = dressing(game);
  chapters.boat = harbour(game);
  await step('Bolle heizt den Ofen an');
  const isle = new Isle(game, { site: BAY, terrain, parent: scene });
  isle.roads = new Roads(PATHS, terrain);
  chapters.indoors = indoors(game);
  chapters.build = builder(game);
  chapters.design = designer(game);
  const doorstep = () => ({ x: isle.home.door.at.x, z: isle.home.door.at.z, turn: isle.home.door.face + Math.PI });
  const here = () => chapters.bay;
  const own = together(
    gardening(game, garden, here),
    gardens,
    curating(game, game.shore.gallery, here),
    guests(game, { island: BAY.id, parent: game.shore.land, places: spots.places, chapter: here }),
    living(game, here),
    visitors(BAY.id, here),
    outdoors(game, here, { bay: true }),
    charting(game, here),
    boarding(game, {
      island: BAY.id,
      chapter: here,
      edge: (n) => ({ x: PIER.x + n * 0.8, z: PIER.z }),
      over: () => [ABOARD],
    }),
  );
  chapters.bay = ashore(game, { isle, terrain, start: doorstep, wake: doorstep, own });
  await step('Der Hering fegt die Fußmatte');
  const islands = new Map(ABROAD.map((id) => [id, abroad(game, id)]));
  Object.assign(chapters, Object.fromEntries(islands));
  chapters.hall = hall(game, (id) => islands.get(id));
  chapters.slide = slide(game, (id) => islands.get(id));
  game.guide = new Guide(game, chapters);
  game.hand = new Hand(game);
  await step('Die Seekarte trocknet');
  chapters.sail = voyage(game, { home: chapters.bay, abroad: islands });
}

/** Where the game goes on: out at sea, on the island where one was, or in front of the mirror. */
const whereNow = () => (!store.self.ready ? 'sew' : store.me.voyage ? 'sail' : store.me.at);
/** Whoever has only got something new goes on right where they stood. glide: the camera is there already, and stays. */
function goesOn({ glide }) {
  const at = whereNow();
  const spot = placeKept();
  if (spot?.at !== at) {
    go(at, { glide });
    return;
  }
  // On land something may stand there by now.
  go(at, { from: { ...spot, ...chapters[at].terrain?.settle({ x: spot.x, z: spot.z }) } });
  if (at === 'sail') return;
  const idea = goal();
  // Folded away, the note does not say where the new island lies.
  if (spot.paid && store.self.folded && idea) game.hint(idea.text, 9);
}

/** Puts the recipe on. While one picture of it is being drawn, the newest change waits its turn. */
let busy = false;
let again = false;
game.dress = async () => {
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  do {
    again = false;
    await game.avatar.set(dressed(state.recipe));
  } while (again);
  busy = false;
};

store.on((action, news, before, by) => {
  const had = before.players[ME]?.stars;
  if (store.me.stars !== had) game.hud?.stars(store.me.stars > had);
  if (by === ME) game.lessons?.did(action);
  game.hud?.recount();
  if (['sleep', 'land', 'rest'].includes(action.do)) game.weather?.look();
  chapter?.changed?.(action, news, by);
});
addEventListener('resize', () => {
  chapter?.resize?.();
  chapter?.look?.(true);
  direct?.();
  eye.stage.frame(eye.now.frame);
  game.guide?.map.resize();
  if (menu.open) stage.draw(0);
});

let still = false;
let last = 0;
setUp()
  .then(() => {
    // A new version of the page goes on with the same child in the same world.
    window.claude?.hot?.snapshot?.(() => ({ spiel: store.snapshot() }));
    game.hud.stars();
    game.weather.look({ now: true });
    if (opened.link) game.household = new Household(game, { chapters, again: () => go(whereNow(), { fresh: true }) });
    // From the title one walks right into the picture, as long as it goes on in the bay.
    const near = opened.title && ['sew', content.start.home].includes(whereNow());
    if (!near) document.body.classList.remove('has-view');
    goesOn({ glide: near });
    if (!near) eye.jump();
    // For the checks: the page can be driven step by step.
    window.spiel = {
      game,
      store,
      state,
      talk,
      eye,
      stage,
      scene,
      go,
      act,
      chapters,
      step: async (n = 1, dt = 0.05, blind = false) => {
        for (let i = 1; i <= n; i += 1) {
          tick(dt, blind || i < n);
          await new Promise((done) => setTimeout(done, 0));
        }
      },
      set still(v) {
        still = v;
      },
      get chapter() {
        return chapter;
      },
    };
    requestAnimationFrame(function run(t) {
      requestAnimationFrame(run);
      const dt = clamp((t - last) / 1000, 0.001, 0.05);
      last = t;
      if (!still && !document.hidden) tick(dt);
    });
    $('loading').classList.add('is-done');
    document.body.classList.remove('is-before');
    setTimeout(() => $('loading').remove(), 700);
  })
  .catch((error) => {
    console.error(error);
    $('loading-text').textContent = 'Beim Aufbauen ist etwas schiefgegangen. Bitte die Seite neu laden.';
  });
