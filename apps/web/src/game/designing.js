/*
 * The chapter in which the land around the houses is designed. One looks down on it as on a table: a finger on
 * the ground moves the picture, a finger on something that stands there takes it along, and paths and fences
 * are drawn. Nothing here takes any time, and whatever is put away comes back as what it was made of.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp, ease } from '../actors.js';
import { BEND_GLSL, world } from '../kit.js';
import { art } from '../packs/art.js';
import { isPlanted, paintOf } from '../packs/planted.js';
import { calm } from '../stage.js';
import { wordStarts } from '../voice.js';
import { outdoor, portrait, row, ware } from './pictures.js';
import { LINKS, PLAIN, TONES } from './pieces.js';
import { content, homeNow, store } from './store.js';
import { because, nameOf, SEASONS, stars, text } from './words.js';

const $ = (id) => document.getElementById(id);
const { metre, placeOf } = rules;
const TABS = [
  ['stellen', 'Aufstellen'],
  ['wege', 'Wege und Zäune'],
].map(([id, name]) => ({ id, name, sections: [] }));
const PATHS = content.outdoors.paving.map(({ id }) => id);
/** What is put up one by one, and what is drawn. */
const STOCK = content.outdoors.pieces.filter(({ id }) => !LINKS.has(id));
const pieceOf = (id) => rules.pieceOf(content, id);
const called = (id) => text(pieceOf(id) ?? rules.pavingOf(content, id)).name;
const WIPE = 'wipe';

/** Why something cannot stand there, as a sign beside it. */
const WHY = {
  way: 'Der Weg bleibt frei',
  house: 'Zu dicht am Haus',
  taken: 'Da steht schon etwas',
  ground: 'Hier geht es nicht',
};
/** What one might not find out by oneself. */
const NOTES = {
  lantern: 'Geht von selbst an, sobald es dunkel wird.',
  mast: 'Zwei Masten nah beieinander teilen sich eine Wimpelleine.',
  pinwheel: 'Je mehr Wind, desto schneller.',
  birdbath: 'Tagsüber badet hier ein Rotkehlchen. Zuschauer mag es nicht.',
  firebowl: 'Brennt am Abend, wenn es trocken ist.',
  fountain: 'Im Winter friert er zu. Den Wal stört das nicht.',
  castle: 'Steht bis zum nächsten Regen.',
  snowman: 'Bleibt, solange Winter ist.',
  maypole: 'Tanzen darf man auch allein.',
  lampion: 'Geht von selbst an, sobald es dunkel wird.',
  kite: 'Steigt von selbst. Bei Wind höher.',
  startree: 'Leuchtet im Dunkeln. Das Kabel gehört Hugo.',
};
for (const id of ['bench', 'chair', 'stump', 'table']) NOTES[id] = 'Hier kann man sich hinsetzen.';
for (const id of LINKS) NOTES[id] = 'Wo ein Weg hindurchführt, wird daraus ein Tor.';
/** The same about something that has come with a pack, by what it can do. */
function noteOf(what) {
  if (!isPlanted(what)) return NOTES[what];
  const { seats = [], lamps = [] } = art.pieces[what];
  const { washes, seasons } = rules.pieceOf(content, what);
  const swings = seats.filter((seat) => seat.swings).length;
  return [
    swings && 'Hier kann man schaukeln.',
    seats.length > swings && 'Hier kann man sich hinsetzen.',
    lamps.length && NOTES.lantern,
    washes && NOTES.castle,
    seasons && `Bleibt, solange ${seasons.map((season) => SEASONS[season]).join(' oder ')} ist.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** The paint with which something has come. */
const OWN = 'own';

const START = { pitch: 0.95, dist: 17 };
const NEAREST = 7;
const FURTHEST = 36;
/** Half the room that a finger needs. */
const THUMB = 28;
/** How far the pointer has to be over the edge of a metre before a line goes on there. */
const STICKY = 0.16;
const RED = '#E0527B';
const GREEN = '#27BFB0';
const GOLD = '#FFD24A';
const raw = (hex) => new THREE.Vector3(...[1, 3, 5].map((n) => Number.parseInt(hex.slice(n, n + 2), 16) / 255));

/** A thin film of colour on the ground. */
function film(colour, alpha) {
  const mesh = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
      uniforms: { ...world, uInk: { value: raw(colour) }, uAlpha: { value: alpha } },
      vertexShader: `${BEND_GLSL} void main() { gl_Position = projectionMatrix * viewMatrix * vec4(bend((modelMatrix * vec4(position, 1.0)).xyz), 1.0); }`,
      fragmentShader: 'uniform vec3 uInk; uniform float uAlpha; void main() { gl_FragColor = vec4(uInk, uAlpha); }',
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  return mesh;
}
/** Lies over w by d metres of ground. */
function sheet(x, z, w, d, ground) {
  const [nx, nz] = [w * 2, d * 2];
  const position = [];
  const index = [];
  for (let k = 0; k <= nz; k += 1)
    for (let i = 0; i <= nx; i += 1) {
      const [px, pz] = [x + 0.04 + (i / nx) * (w - 0.08), z + 0.04 + (k / nz) * (d - 0.08)];
      position.push(px, ground(px, pz) + 0.09, pz);
      if (i === nx || k === nz) continue;
      const a = k * (nx + 1) + i;
      index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}
/** A dashed circle on the ground. */
function hoop(x, z, r, ground) {
  const position = [];
  const index = [];
  const dashes = 44;
  for (let n = 0; n < dashes; n += 1)
    for (let i = 0; i < 4; i += 1) {
      const a = ((n + (i / 3) * 0.6) / dashes) * Math.PI * 2;
      for (const far of [r - 0.09, r + 0.09]) {
        const [px, pz] = [x + Math.sin(a) * far, z + Math.cos(a) * far];
        position.push(px, ground(px, pz) + 0.1, pz);
      }
      if (i === 3) continue;
      const p = (n * 4 + i) * 2;
      index.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

const ARROW = '<path d="M19 12a7 7 0 1 1-2.3-5.2"/><path d="m17.5 2.5-.3 4.8-4.8-.4"/>';
const line = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const STAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.800 2.700 6.200 6.700.6-5.100 4.400 1.500 6.600-5.800-3.500-5.800 3.500 1.500-6.600-5.100-4.400 6.700-.6Z" fill="#FFD24A" stroke="#C88A14" stroke-width="1.500" stroke-linejoin="round"/></svg>';
const ICONS = {
  close: `<path d="m5.500 5.500 13 13m0-13-13 13" ${line} stroke-width="2.600"/>`,
  gone: `<path d="M12 3v10m-4-4 4 4 4-4M4 14v6h16v-6" ${line} stroke-width="2.200"/>`,
  add: '<path d="M12 5v14M5 12h14" fill="none" stroke="#C63E68" stroke-width="3" stroke-linecap="round"/>',
  wipe: `<path d="m13 4 7 7-8.500 8.500H8L3.800 15.300Z" fill="#F7A6C4" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/><path d="m8.500 8.500 7 7M7 19.500h13.500" ${line} stroke-width="1.700"/>`,
};
const tile = (act, picture, name, { on = false, more = '' } = {}) =>
  `<button type="button" class="tile" data-do="${act}" aria-pressed="${on}">${picture}${name}${more}</button>`;
const button = (act, art, label, off = false) =>
  `<button type="button" class="act-button" data-do="${act}"${off ? ' disabled' : ''}>${art === 'star' ? STAR : `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[art]}</svg>`}${label}</button>`;
const head = (title, where) =>
  `<div class="head"><div><h2>${title}</h2>${where ? `<p class="where">${where}</p>` : ''}</div><button type="button" class="shut" data-do="close" aria-label="Auswahl aufheben"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.close}</svg></button></div>`;
const swatch = (id, name, [a, b], on) =>
  `<button type="button" class="swatch" style="--a:${a};--b:${b}" data-do="dye:${id}" aria-label="${name}" title="${name}" aria-pressed="${on}"></button>`;
/** All the colours for a piece. Whatever has come with a pack can also be again as it was painted there. */
const tones = (what, tone) => {
  const now = tone ?? PLAIN[what] ?? OWN;
  const own = isPlanted(what) ? paintOf(art.pieces[what]) : null;
  return `<h3>Farbe</h3><div class="swatches">${own ? swatch(OWN, 'Wie am Anfang', [own.light, own.shade], now === OWN) : ''}${Object.entries(
    TONES,
  )
    .map(([id, [name, both]]) => swatch(id, name, both, id === now))
    .join('')}</div>`;
};

export function designer(game) {
  const { stage, eye, sound, noise, actors, hud, bench } = game;
  const { you } = actors;
  const canvas = $('view');
  const caster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const veil = world.uVeil.value.clone();

  /** The page's part of it: the arrow and the sign in the picture, the button that turns it, and who talks. */
  const box = document.createElement('div');
  box.hidden = true;
  box.innerHTML = `<div class="pins"><button type="button" class="plus is-spin" hidden><svg viewBox="0 0 24 24" aria-hidden="true">${ARROW}</svg></button><p class="tag" aria-hidden="true" hidden></p></div>
    <button type="button" class="tool is-round turner" data-do="round" aria-label="Bild drehen" title="Bild drehen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 14.500 12 10l8.500 4.500L12 19Z" fill="#A9DD8C" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M5 9.500A8.500 6 0 0 1 18.500 8M19.500 4.200 18.700 8.400l-4.200-.8" ${line} stroke-width="2.100"/></svg></button>
    <div class="foot"><div class="talk" hidden></div><div class="strip"><div class="deeds"><button type="button" class="plain-button" data-do="done">Fertig</button></div></div></div>`;
  canvas.after(box);
  const [spin, tag] = box.querySelector('.pins').children;
  const [saying, strip] = box.querySelector('.foot').children;

  const site = {
    isle: null,
    folk: null,
    yard: null,
    id: null,
    land: null,
    mode: 'stellen',
    brush: null,
    tones: {},
    flower: null,
    /** What is picked: the metre a piece begins at. sheet: a drawing one could buy. ask: whose wish one looks at. */
    pick: null,
    sheet: null,
    ask: null,
    grab: null,
    stroke: null,
    hover: null,
    gripped: false,
    past: [],
    future: [],
  };
  const view = { yaw: 0, pitch: START.pitch, dist: START.dist, x: 0, z: 0 };
  const frame = film(GOLD, 0.5);
  const spot = film(GREEN, 0.5);
  const ring = film(RED, 0.85);

  const outdoors = () => store.world.islands[site.id].outdoors;
  /** A piece as the rules keep it, with where it begins. */
  const standing = (key) => {
    const one = key && outdoors().pieces[key];
    if (!one) return null;
    const [x, z] = placeOf(key);
    return { ...one, x, z };
  };
  const covered = () => {
    const [right, bottom] = game.covered();
    return [right, bottom];
  };

  /* ---------------------------------------------------------------- pointing at the ground */

  /**
   * What lies under a place on the page: { key } a piece, or { x, z } on the ground, in the metres of the island.
   * hit(x, y, z): stops the ray early.
   */
  function trace(x, y, hit = null) {
    const [w, h] = stage.size;
    caster.setFromCamera(pointer.set((x / w) * 2 - 1, 1 - (y / h) * 2), stage.camera);
    const { origin, direction } = caster.ray;
    const { x: fx, z: fz } = world.uFocus.value;
    const bend = world.uBend.value;
    const { yard } = site;
    const [ox, oz] = yard.at;
    const at = (s) => {
      const [px, pz] = [origin.x + direction.x * s, origin.z + direction.z * s];
      return [px - ox, origin.y + direction.y * s + bend * ((px - fx) ** 2 + (pz - fz) ** 2), pz - oz];
    };
    const step = 0.16;
    for (let s = 1.2; s < 120; s += step) {
      const [px, py, pz] = at(s);
      if (py > 7) continue;
      const key = hit?.(px, py, pz);
      if (key) return { key };
      if (py >= yard.ground(px, pz)) continue;
      const [gx, , gz] = at(s - step / 2);
      return { x: gx, z: gz };
    }
    return null;
  }
  /** The piece somebody points at, as its key. Thin things are only met near their middle. */
  function under(x, y, touch) {
    const { yard } = site;
    const taken = rules.takenBy(content, outdoors());
    if (!taken.size) return null;
    const isIn = (px, py, pz) => {
      const key = taken.get(metre(Math.floor(px), Math.floor(pz)));
      const one = key && yard.ones.get(`p ${key}`);
      if (!one) return null;
      const high = py - yard.ground(px, pz);
      if (high > yard.tall(one)) return null;
      const thin = ['lantern', 'mast', 'pinwheel'].includes(one.what) && high > 0.3 && high < yard.tall(one) - 0.7;
      return thin && Math.hypot(px - one.x, pz - one.z) > (touch ? 0.42 : 0.24) ? null : key;
    };
    const found = trace(x, y, isIn);
    if (!found || found.key || !touch) return found?.key ?? null;
    // A finger may be a little beside it.
    let best = null;
    for (const [key, one] of yard.ones) {
      if (one.kind !== 'piece') continue;
      const [w, d] = one.size;
      const far = Math.hypot(
        Math.max(0, Math.abs(found.x - one.x) - w / 2),
        Math.max(0, Math.abs(found.z - one.z) - d / 2),
      );
      if (far < 0.45 && (!best || far < best.far)) best = { key: key.slice(2), far };
    }
    return best?.key ?? null;
  }

  /* ---------------------------------------------------------------- changing something */

  /**
   * One deed with what was there before, so that it can be taken back: { was, now } for a piece, each null or
   * the piece with its x and z, or { metres, was, now } for paths, with the kinds metre by metre.
   */
  function deed({ was, now, metres = null }) {
    if (metres) {
      const kinds = new Map();
      for (const [n, one] of metres.entries())
        if (was[n] !== now[n]) kinds.set(now[n], [...(kinds.get(now[n]) ?? []), one]);
      const news = [];
      for (const [what, some] of kinds)
        for (let n = 0; n < some.length; n += 64) {
          const part = some.slice(n, n + 64);
          const outcome = store.act(what ? { do: 'pave', what, metres: part } : { do: 'bare', metres: part });
          if (!outcome.ok) return outcome;
          news.push(...outcome.news);
        }
      return { ok: true, news };
    }
    const put = ({ what, x, z, turn, tone, flower }) => store.act({ do: 'put', what, x, z, turn, tone, flower });
    if (was && now && was.what === now.what && was.flower === now.flower)
      return store.act({ do: 'adjust', x: was.x, z: was.z, to: [now.x, now.z], turn: now.turn, tone: now.tone });
    if (!was) return put(now);
    const gone = store.act({ do: 'lift', x: was.x, z: was.z });
    if (!gone.ok || !now) return gone;
    const outcome = put(now);
    if (!outcome.ok) put(was);
    return outcome;
  }
  const back = ({ was, now, ...one }) => ({ ...one, was: now, now: was });

  /** Something is missing, or it cannot stand there. */
  function refuse(outcome, action = {}) {
    noise.no();
    const lacks = Object.keys(outcome.goods ?? {}).length > 0;
    game.hint(
      `${WHY[outcome.reason] ? `${WHY[outcome.reason]}.` : because(outcome, action)}${lacks ? ` ${game.guide.lacks(outcome.goods)}` : ''}`,
      lacks ? 9 : 6,
    );
  }
  /** Whoever has been waiting for this says so. */
  function told({ news = [] }) {
    const happy = news.find(({ what }) => what === 'pleased')?.who;
    if (!happy) return;
    say(happy, text(homeNow(happy)).yard.glad);
    noise.star();
    if (site.ask === happy) ask(null);
  }
  /** Takes what it cost out of the store, in the picture. */
  function paid(goods, at, out = true) {
    if (Object.keys(goods).length) hud.pop(goods, at, { out });
  }

  /** Every change of a piece goes through here, so every change can be taken back. */
  function change(one, { sounds = noise.put, from = [] } = {}) {
    const outcome = deed(one);
    if (!outcome.ok) {
      refuse(outcome, { do: 'put' });
      return false;
    }
    site.past.push([one]);
    site.future.length = 0;
    sounds?.();
    site.yard.refresh(false, { from });
    told(outcome);
    const {
      x,
      z,
      size: [w, d],
    } = site.yard.piece(metre((one.now ?? one.was).x, (one.now ?? one.was).z), one.now ?? one.was);
    attend(x, z, Math.max(w, d) / 2);
    return true;
  }
  function step(from, to, turn) {
    const steps = from.pop();
    if (!steps) return;
    letGo();
    for (const one of turn ? [...steps].reverse() : steps) {
      const outcome = deed(turn ? back(one) : one);
      if (outcome.ok) continue;
      refuse(outcome);
      break;
    }
    to.push(steps);
    noise.tick();
    site.pick = null;
    site.yard.refresh();
    keepUp();
    render();
  }
  /** Drops what is picked if it is gone, and the child steps out of whatever has grown around it. */
  function keepUp() {
    if (site.pick && !standing(site.pick)) site.pick = null;
    const { terrain } = site.isle;
    if (!terrain.free(you.at.x, you.at.z, 0.28)) attend(...local(you.at), 0);
  }
  const local = ({ x, z }) => [x - site.yard.at[0], z - site.yard.at[1]];
  /**
   * Nobody stands in the picture while one builds. This is where the child will be once one is done: near the work, and
   * never in the middle of it. x, z: where something has been done, r: how far that reaches.
   */
  function attend(x, z, r = 0) {
    const { terrain } = site.isle;
    const [ox, oz] = site.yard.at;
    const [cx, cz] = [x + ox, z + oz];
    const stuck = !terrain.free(you.at.x, you.at.z, 0.28);
    if (!stuck && Math.hypot(you.at.x - cx, you.at.z - cz) < 5.5 + r) return;
    let best = null;
    for (let far = r + 1; far < r + 4.6; far += 0.5)
      for (let i = 0; i < 16; i += 1) {
        const a = view.yaw + 0.75 + (i / 16) * Math.PI * 2;
        const [px, pz] = [cx + Math.sin(a) * far, cz + Math.cos(a) * far];
        if (terrain.free(px, pz, 0.42)) {
          best = [px, pz];
          break;
        }
        if (best) break;
      }
    if (!best) return;
    const [px, pz] = best;
    you.place(px, terrain.floorAt(px, pz), pz, Math.atan2(cx - px, cz - pz));
  }

  /* ---------------------------------------------------------------- putting something up */

  const flowersThere = () =>
    Object.keys(store.reach).filter((good) => store.reach[good] > 0 && rules.flowerOf(content, good));
  /** Which side of a piece looks at the camera. */
  const facing = () => ((Math.round(view.yaw / (Math.PI / 2)) % 4) + 4) % 4;
  /** Is there a house between the camera and this place? */
  function hidden(x, z) {
    const { isle, yard } = site;
    const eyeAt = stage.camera.position;
    const goal = { x: x + yard.at[0], y: yard.ground(x, z) + 0.4, z: z + yard.at[1] };
    for (const home of isle.houses) {
      if (Math.hypot(home.at.x - goal.x, home.at.z - goal.z) > 16) continue;
      for (let k = 0.02; k < 0.7; k += 0.02) {
        const [px, py, pz] = ['x', 'y', 'z'].map((n) => goal[n] + (eyeAt[n] - goal[n]) * k);
        if (
          py < home.at.y + home.top &&
          home.rooms.some(([u, v]) => Math.abs(px - home.at.x - u) < 1.9 && Math.abs(pz - home.at.z - v) < 1.9)
        )
          return true;
      }
    }
    return false;
  }
  /** The free place nearest to the middle of the picture. Paths stay free as long as there is anything else. */
  function freeSpot(what, turn) {
    const { size, on } = pieceOf(what);
    const [w, d] = turn % 2 ? [size[1], size[0]] : size;
    const { paving } = outdoors();
    const taken = rules.takenBy(content, outdoors());
    const [x0, z0] = [Math.round(view.x - w / 2), Math.round(view.z - d / 2)];
    const all = [];
    const reach = on ? 40 : 13;
    for (let x = x0 - reach; x <= x0 + reach; x += 1)
      for (let z = z0 - reach; z <= z0 + reach; z += 1) {
        const far = Math.hypot(x + w / 2 - view.x, z + d / 2 - view.z);
        if (far <= reach) all.push([far + (paving[metre(x, z)] ? 4 : 0), x, z]);
      }
    let behind = null;
    for (const [, x, z] of all.sort((a, b) => a[0] - b[0])) {
      if (rules.whyNotThere(content, store.world, site.id, { what, turn }, [x, z], { taken, land: site.land }))
        continue;
      if (!hidden(x + w / 2, z + d / 2)) return [x, z];
      behind ??= [x, z];
    }
    return behind;
  }
  function add(what) {
    const about = pieceOf(what);
    if (!rules.canDraw(content, store.me, what)) {
      noise.tick();
      Object.assign(site, { pick: null, sheet: what });
      return render();
    }
    const there = flowersThere();
    if (about.flower && !there.length) {
      noise.no();
      return game.hint('In einen Kübel gehört eine Blume. Die wachsen in deinem Garten.', 6);
    }
    const turn = facing();
    const at = freeSpot(what, turn);
    if (!at) {
      noise.no();
      return game.hint(
        about.on
          ? 'Dafür braucht es Sand. Zieh das Bild an den Strand.'
          : 'Hier ist kein Platz mehr. Zieh das Bild ein Stück weiter.',
        6,
      );
    }
    const [x, z] = at;
    const flower = about.flower ? (there.includes(site.flower) ? site.flower : there[0]) : null;
    const now = { x, z, what, turn, tone: about.tones ? (site.tones[what] ?? null) : null, flower };
    if (!change({ was: null, now })) return;
    const { yard } = site;
    paid(rules.costOf(about, flower), { x: x + yard.at[0] + 0.5, y: yard.ground(x, z) + 1, z: z + yard.at[1] + 0.5 });
    pick(metre(x, z));
    // On a small picture one wants to see where it has gone, and to get hold of it.
    const { x: mx, z: mz } = yard.piece(metre(x, z), now);
    const p = eye.project({ x: mx + yard.at[0], y: yard.ground(mx, mz) + 0.4, z: mz + yard.at[1] });
    const [right, bottom] = covered();
    const [wide, high] = [p.w - right, p.h - bottom];
    if (p.x < wide * 0.2 || p.x > wide * 0.8 || p.y < high * 0.28 || p.y > high * 0.72)
      Object.assign(view, { x: mx, z: mz });
  }
  function pick(key) {
    if (site.pick !== key) noise.tick();
    Object.assign(site, { pick: key, sheet: null });
    if (key) site.brush = null;
    render();
  }
  function adjust(changes, sounds) {
    const was = standing(site.pick);
    if (!was) return false;
    const now = { ...was, ...changes };
    if (!change({ was, now }, { sounds, from: [metre(now.x, now.z)] })) return false;
    site.pick = metre(now.x, now.z);
    render();
    return true;
  }
  /** Clockwise like the arrow, around the middle, a metre aside if there is no other way. */
  function turnPiece() {
    const was = standing(site.pick);
    if (!was) return false;
    const { size } = pieceOf(was.what);
    const { yard } = site;
    const { x: mx, z: mz } = yard.piece(site.pick, was);
    const taken = rules.takenBy(content, outdoors());
    for (let n = 1; n < 4; n += 1) {
      const turn = (was.turn + 4 - n) % 4;
      const [w, d] = turn % 2 ? [size[1], size[0]] : size;
      const all = [];
      for (let x = Math.floor(mx - w / 2) - 1; x <= mx - w / 2 + 1; x += 1)
        for (let z = Math.floor(mz - d / 2) - 1; z <= mz - d / 2 + 1; z += 1)
          all.push([Math.hypot(x + w / 2 - mx, z + d / 2 - mz), x, z]);
      const found = all
        .sort((a, b) => a[0] - b[0])
        .find(
          ([, x, z]) =>
            !rules.whyNotThere(content, store.world, site.id, { what: was.what, turn }, [x, z], {
              ignore: site.pick,
              taken,
              land: site.land,
            }),
        );
      if (found && found[0] < 1.2) return adjust({ x: found[1], z: found[2], turn });
    }
    noise.no();
    game.hint('Zum Drehen ist hier zu wenig Platz.', 4);
    return false;
  }
  function stow() {
    const was = standing(site.pick);
    if (!was || !change({ was, now: null }, { sounds: noise.gone })) return;
    const { yard } = site;
    paid(
      rules.costOf(pieceOf(was.what), was.flower),
      { x: was.x + yard.at[0] + 0.5, y: yard.ground(was.x, was.z) + 1, z: was.z + yard.at[1] + 0.5 },
      false,
    );
    pick(null);
  }

  /* ---------------------------------------------------------------- taking something along */

  function grip(key, x, y) {
    const start = standing(key);
    const g = trace(x, y);
    if (!start || !g) return;
    const about = site.yard.piece(key, start);
    // Whoever takes hold of the top of a mast points far behind its foot.
    const [dx, dz] = [about.x - g.x, about.z - g.z];
    const far = Math.hypot(dx, dz);
    const k = far > 1.2 ? 1.2 / far : 1;
    site.grab = {
      key,
      start,
      at: start,
      no: null,
      moved: false,
      dx: far > 1.2 ? 0 : dx * k,
      dz: far > 1.2 ? 0 : dz * k,
      group: null,
      live: null,
      x,
      y,
    };
  }
  /** What is held hovers a little above the ground. */
  function lift() {
    const { grab, yard } = site;
    const one = yard.piece(metre(grab.at.x, grab.at.z), grab.at);
    const old = grab.group;
    if (!old || LINKS.has(one.what)) {
      grab.group = yard.single(one);
      grab.live = yard.lively(one) ?? null;
      if (grab.live) {
        grab.live.group.rotation.y = (one.turn * Math.PI) / 2;
        grab.group.add(grab.live.group);
      }
      grab.goal = grab.group.position.clone();
      if (old) {
        grab.group.position.copy(old.position);
        old.removeFromParent();
        old.traverse((o) => o.geometry?.dispose());
      }
      yard.root.add(grab.group);
    }
    grab.goal.set(one.x, LINKS.has(one.what) ? yard.ground(one.x, one.z) : yard.level(one), one.z);
  }
  function carry(x, y) {
    const { grab } = site;
    Object.assign(grab, { x, y });
    const g = trace(x, y);
    if (!g) return;
    const { size } = pieceOf(grab.start.what);
    const [w, d] = grab.start.turn % 2 ? [size[1], size[0]] : size;
    const at = { ...grab.at, x: Math.round(g.x + grab.dx - w / 2), z: Math.round(g.z + grab.dz - d / 2) };
    if (at.x === grab.at.x && at.z === grab.at.z) return;
    grab.at = at;
    grab.no = rules.whyNotThere(content, store.world, site.id, at, [at.x, at.z], { ignore: grab.key, land: site.land });
    if (!grab.no) noise.tick();
    lift();
  }
  /** Nothing is held any more. */
  function letGo() {
    const { grab, yard } = site;
    site.grab = null;
    if (!grab?.group) return grab;
    grab.group.removeFromParent();
    grab.group.traverse((o) => o.geometry?.dispose());
    yard.hold(null);
    return grab;
  }

  /* ---------------------------------------------------------------- drawing */

  function begin(cell) {
    site.stroke = {
      last: cell,
      step: null,
      seen: new Set([metre(...cell)]),
      todo: [cell],
      over: false,
      waits: 0,
      along: 0,
      sum: {},
      wiped: false,
    };
  }
  function draw(x, y) {
    const { stroke } = site;
    Object.assign(stroke, { x, y });
    const g = trace(x, y);
    if (!g || stroke.over) return;
    const [lx, lz] = stroke.last;
    const next = [
      [g.x, lx],
      [g.z, lz],
    ].map(([v, l]) => (v < l - STICKY || v > l + 1 + STICKY ? Math.floor(v) : l));
    // From metre to metre over their sides, so that fences hold together at every corner.
    let [cx, cz] = stroke.last;
    for (let n = 0; n < 80 && (cx !== next[0] || cz !== next[1]); n += 1) {
      const [dx, dz] = [next[0] - cx, next[1] - cz];
      if (Math.abs(dx) >= Math.abs(dz)) {
        cx += Math.sign(dx);
        stroke.along = 0;
      } else {
        cz += Math.sign(dz);
        stroke.along = 1;
      }
      const key = metre(cx, cz);
      if (stroke.seen.has(key)) continue;
      stroke.seen.add(key);
      stroke.todo.push([cx, cz]);
    }
    stroke.last = [cx, cz];
  }
  /** What a brush makes of one metre: a deed, or null if there is nothing to do or nothing to be done. */
  function touchOf(cell, { along = 0, toggle = false } = {}) {
    const { brush } = site;
    const key = metre(...cell);
    const { paving, pieces } = outdoors();
    const [x, z] = cell;
    const old = pieces[key];
    const link = old && LINKS.has(old.what) ? { ...old, x, z } : null;
    if (brush === WIPE)
      return link ? { was: link, now: null } : paving[key] ? { metres: [cell], was: [paving[key]], now: [null] } : null;
    if (PATHS.includes(brush)) {
      if (paving[key] === brush) return toggle ? { metres: [cell], was: [brush], now: [null] } : null;
      const ground = site.land(x, z);
      return ground && ground !== 'house' ? { metres: [cell], was: [paving[key] ?? null], now: [brush] } : null;
    }
    const tone = pieceOf(brush).tones ? (site.tones[brush] ?? null) : null;
    const now = { x, z, what: brush, turn: along, tone, flower: null };
    if (link) {
      if (link.what === brush && link.tone === tone) return toggle ? { was: link, now: null } : null;
      return { was: link, now: { ...now, turn: link.turn } };
    }
    return rules.whyNotThere(content, store.world, site.id, now, cell, { land: site.land }) ? null : { was: null, now };
  }
  const priceOf = ({ was, now, metres }) => {
    const cost = (one) =>
      metres
        ? one[0]
          ? rules.pavingOf(content, one[0]).cost
          : {}
        : one
          ? rules.costOf(pieceOf(one.what), one.flower)
          : {};
    return [cost(now), cost(was)];
  };
  /** Does what the finger has drawn since the last time. */
  function flow() {
    const { stroke, yard } = site;
    const todo = stroke.todo.splice(0, 12);
    let done = 0;
    for (const cell of todo) {
      const one = touchOf(cell, stroke);
      if (!one) continue;
      const outcome = deed(one);
      if (!outcome.ok) {
        if (outcome.reason !== 'way') {
          refuse(outcome);
          stroke.over = true;
        }
        break;
      }
      told(outcome);
      const [due, returned] = priceOf(one);
      for (const [good, n] of Object.entries(due)) stroke.sum[good] = (stroke.sum[good] ?? 0) + n;
      for (const [good, n] of Object.entries(returned)) stroke.sum[good] = (stroke.sum[good] ?? 0) - n;
      if (!stroke.step) {
        stroke.step = [];
        site.past.push(stroke.step);
        site.future.length = 0;
      }
      stroke.step.push(one);
      stroke.end = cell;
      done += 1;
    }
    if (!done) return;
    (site.brush === WIPE ? noise.gone : noise.put)();
    yard.refresh();
  }
  /** The line is done. Paths become one deed, so that taking them back is one as well. */
  function endStroke(cancel = false) {
    const { stroke, yard } = site;
    if (!stroke) return;
    while (stroke.todo.length && !stroke.over && !cancel) flow();
    site.stroke = null;
    const { step: list, sum, end } = stroke;
    if (!list) return;
    const paths = list.filter(({ metres }) => metres);
    const merged = paths.length
      ? [
          {
            metres: paths.flatMap(({ metres }) => metres),
            was: paths.flatMap(({ was }) => was),
            now: paths.flatMap(({ now }) => now),
          },
        ]
      : [];
    list.splice(0, list.length, ...list.filter(({ metres }) => !metres), ...merged);
    const at = { x: end[0] + yard.at[0] + 0.5, y: yard.ground(...end) + 1, z: end[1] + yard.at[1] + 0.5 };
    for (const out of [true, false])
      paid(
        Object.fromEntries(
          Object.entries(sum)
            .filter(([, n]) => (out ? n > 0 : n < 0))
            .map(([good, n]) => [good, Math.abs(n)]),
        ),
        at,
        out,
      );
    attend(end[0] + 0.5, end[1] + 0.5);
    keepUp();
    render();
  }
  /** One tap with a brush: a single metre, and the same tap takes it away again. */
  function dab(x, y) {
    const g = trace(x, y);
    if (!g) return;
    const cell = [Math.floor(g.x), Math.floor(g.z)];
    const one = touchOf(cell, { toggle: true });
    if (!one) {
      const [cx, cz] = cell;
      const ground = site.land(cx, cz);
      const no =
        site.brush === WIPE
          ? null
          : PATHS.includes(site.brush)
            ? ground === 'house'
              ? 'house'
              : 'ground'
            : rules.whyNotThere(content, store.world, site.id, { what: site.brush, turn: 0 }, cell, {
                land: site.land,
              });
      if (no) refuse({ reason: no });
      return;
    }
    const outcome = deed(one);
    if (!outcome.ok) return refuse(outcome);
    site.past.push([one]);
    site.future.length = 0;
    const [due, returned] = priceOf(one);
    const at = {
      x: cell[0] + site.yard.at[0] + 0.5,
      y: site.yard.ground(...cell) + 1,
      z: cell[1] + site.yard.at[1] + 0.5,
    };
    paid(due, at);
    paid(returned, at, false);
    (Object.keys(due).length ? noise.put : noise.gone)();
    site.yard.refresh();
    told(outcome);
    attend(cell[0] + 0.5, cell[1] + 0.5);
    keepUp();
    render();
  }

  /* ---------------------------------------------------------------- who wishes for what */

  let spoken = null;
  /** One bubble at a time, beside the face of whoever talks. It goes by itself. */
  function say(who, words) {
    const { name, voice } = game.talk.people.get(who);
    const parts = wordStarts(words, 2).map((w) => ({ ...w, start: w.start * 0.6, ms: w.ms * 0.6 }));
    const seconds = (parts.at(-1).start + parts.at(-1).ms) / 1000;
    saying.innerHTML = `<span class="who">${portrait(who)}</span><div class="words" data-do="hush"><b>${name}</b><p>${parts.map(({ word, start }) => `<span class="w" style="animation-delay:${Math.round(start)}ms">${word}</span>`).join(' ')}</p></div>`;
    saying.hidden = false;
    $('live').textContent = `${name}: ${words}`;
    spoken = { until: game.clock + seconds + 3.4 + words.length * 0.05 };
    sound.speak(parts, voice);
  }
  function hush() {
    spoken = null;
    saying.hidden = true;
  }
  const wishes = () => rules.wishesOn(content, store.world, site.id);
  /** Whose wish one looks at: the picture goes there, and a circle shows how near is near enough. */
  function ask(who) {
    const wish = who && wishes().find((one) => one.who === who);
    site.ask = wish ? who : null;
    ring.visible = Boolean(wish);
    if (!wish) return;
    const { door } = wish;
    ring.geometry.dispose();
    ring.geometry = hoop(door.x + 0.5, door.z + 0.5, rules.NEAR, site.yard.ground);
    Object.assign(view, { x: door.x + 0.5, z: door.z + 2.5, dist: Math.max(view.dist, 17) });
    // Nobody wants to look at the back of a house.
    view.yaw += Math.round((0 - view.yaw) / (Math.PI * 2)) * Math.PI * 2 - view.yaw;
    say(who, text(homeNow(who)).yard.wish);
  }

  /* ---------------------------------------------------------------- the bench */

  /** What there is in the store of what is used out here. */
  function pantry() {
    const used = [...content.outdoors.paving, ...content.outdoors.pieces].flatMap(({ cost }) => Object.keys(cost));
    const have = Object.fromEntries(
      [...new Set(used)].flatMap((good) => (store.reach[good] > 0 ? [[good, store.reach[good]]] : [])),
    );
    return Object.keys(have).length
      ? `<div class="pantry">Im Lager ${row(have)}</div>`
      : '<div class="pantry">Das Lager ist leer.</div>';
  }
  const priced = (id) => {
    const about = pieceOf(id) ?? rules.pavingOf(content, id);
    if (pieceOf(id) && !rules.canDraw(content, store.me, id))
      return `<span class="due">${STAR}${rules.drawingOf(content, id).price}</span>`;
    return Object.keys(about.cost).length ? row(about.cost, { need: true }) : '<span class="due">umsonst</span>';
  };
  function stock() {
    const { season } = rules.skyOver(content, store.world, site.id);
    const there = STOCK.filter(({ seasons }) => !seasons || seasons.includes(season));
    return `<div class="stock is-furniture">${there.map(({ id }) => tile(`add:${id}`, outdoor(id), called(id), { more: priced(id) })).join('')}</div>`;
  }
  function wishing() {
    const all = wishes();
    if (!all.length) return '';
    const now = all.find(({ who }) => who === site.ask);
    const faces = `<h3>Wer sich etwas wünscht</h3><div class="faces wishes">${all.map(({ who }) => `<button type="button" class="face" data-do="who:${who}" aria-pressed="${who === site.ask}" aria-label="${nameOf(who)} hat einen Wunsch" title="${nameOf(who)}">${portrait(who)}</button>`).join('')}</div>`;
    if (!now) return faces;
    const there = rules.countNear(content, outdoors(), now.door, now.what);
    return `${faces}<div class="stock is-furniture">${tile(LINKS.has(now.what) ? `brush:${now.what}` : `add:${now.what}`, outdoor(now.what), called(now.what), { more: priced(now.what) })}</div><p class="reason">${there} von ${now.count} im Kreis. Dafür gibt es ${stars(now.stars)}.</p>`;
  }
  /** One piece that is picked, and what can be done with it. */
  function piece(one) {
    const about = pieceOf(one.what);
    const there = flowersThere();
    const flowers = about.flower ? [...new Set([one.flower, ...there])] : [];
    return `${head(called(one.what), noteOf(one.what))}
      <div class="acts">${button('stow', 'gone', 'Einpacken')}${button('more', 'add', 'Noch eins')}</div>
      ${about.tones ? tones(one.what, one.tone) : ''}
      ${flowers.length > 1 ? `<h3>Blume</h3><div class="pocket">${flowers.map((good) => `<button type="button" data-do="plant:${good}" aria-pressed="${good === one.flower}" aria-label="${text(content.goods[good]).one}" title="${text(content.goods[good]).one}">${ware(good)}</button>`).join('')}</div>` : ''}
      <p class="reason">Ziehen verschiebt.${LINKS.has(one.what) ? '' : ' Der Pfeil darüber dreht.'} Beim Einpacken kommt alles Material zurück.</p>
      <h3>Dazustellen</h3>${pantry()}${stock()}`;
  }
  /** A drawing that has not been bought yet. */
  function drawing(id) {
    const { id: ware, price } = rules.drawingOf(content, id);
    const { cost } = pieceOf(id);
    return `${head(called(id), 'Dafür braucht es eine Bauzeichnung.')}
      <div class="tiles is-sheet"><div class="tile">${outdoor(id)}</div></div>
      <p class="reason">Einmal gekauft, gilt sie für immer. Jedes Stück kostet dann nur noch Material: ${row(cost, { need: true, seek: true })}</p>
      <div class="acts">${button(`draw:${ware}`, 'star', `Zeichnung kaufen, ${stars(price)}`, store.me.stars < price)}</div>
      ${store.me.stars < price ? `<p class="reason">Du hast ${stars(store.me.stars)}.</p>` : ''}
      <h3>Aufstellen</h3>${stock()}`;
  }
  function placing() {
    const one = standing(site.pick);
    if (one) return piece(one);
    if (site.sheet) return drawing(site.sheet);
    return `<h2>Draußen gestalten</h2><p class="lead">Tippe etwas an, dann steht es vor dir. Ziehen verschiebt es, daneben ziehen bewegt das Bild.</p>${wishing()}<h3>Aufstellen</h3>${pantry()}${stock()}`;
  }
  function drawingLines() {
    const { brush } = site;
    const tiles = (ids) =>
      `<div class="stock is-furniture">${ids.map((id) => tile(`brush:${id}`, outdoor(id), called(id), { on: id === brush, more: priced(id) })).join('')}`;
    const lead = !brush
      ? 'Such dir etwas aus und zieh es über die Wiese.'
      : brush === WIPE
        ? 'Zieh über alles, was weg soll. Das Material kommt zurück.'
        : 'Ziehen malt, Antippen nimmt ein Stück wieder weg. Zwei Finger bewegen das Bild.';
    return `<h2>Wege und Zäune</h2><p class="lead">${lead}</p>${pantry()}
      <h3>Wege</h3>${tiles(PATHS)}</div>
      <h3>Zäune</h3>${tiles([...LINKS])}${`<button type="button" class="tile" data-do="brush:${WIPE}" aria-pressed="${brush === WIPE}"><span class="wipe"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.wipe}</svg></span>Wegnehmen</button>`}</div>
      ${brush && brush !== WIPE && pieceOf(brush)?.tones ? tones(brush, site.tones[brush]) : ''}
      <p class="reason">Auf Wegen läufst du schneller. Wo ein Zaun über einen Weg geht, wird daraus ein Tor.</p>`;
  }
  function render() {
    bench.show({
      tabs: TABS,
      tab: site.mode,
      view: `${site.mode}|${site.pick ?? site.sheet ?? site.brush ?? ''}|${site.ask ?? ''}`,
      body: site.mode === 'stellen' ? placing() : drawingLines(),
    });
    $('undo').disabled = !site.past.length;
    $('redo').disabled = !site.future.length;
  }

  const DO = {
    close: () => pick(null),
    tab(id) {
      noise.tick();
      Object.assign(site, { mode: id, pick: null, sheet: null, brush: null });
      render();
    },
    add,
    more() {
      const one = standing(site.pick);
      if (!one) return;
      site.tones[one.what] = one.tone;
      if (one.flower) site.flower = one.flower;
      if (LINKS.has(one.what)) return DO.brush(one.what);
      add(one.what);
    },
    brush(id) {
      noise.tick();
      Object.assign(site, {
        mode: 'wege',
        pick: null,
        sheet: null,
        brush: site.brush === id && site.mode === 'wege' ? null : id,
      });
      render();
    },
    dye(id) {
      const tone = id === OWN ? null : id;
      if (site.mode === 'wege') {
        site.tones[site.brush] = tone;
        noise.paint();
        return render();
      }
      const one = standing(site.pick);
      if (!one) return;
      site.tones[one.what] = tone;
      adjust({ tone }, noise.paint);
    },
    plant(flower) {
      const one = standing(site.pick);
      if (!one || one.flower === flower) return;
      site.flower = flower;
      adjust({ flower }, noise.sow);
    },
    stow,
    draw(ware) {
      const outcome = store.act({ do: 'buy', ware });
      if (!outcome.ok) return refuse(outcome);
      noise.star();
      const what = site.sheet;
      site.sheet = null;
      add(what);
      render();
    },
    who(id) {
      if (site.ask === id) {
        ask(null);
        hush();
      } else ask(id);
      site.sheet = null;
      render();
    },
    round() {
      noise.tick();
      view.yaw = (Math.floor(view.yaw / (Math.PI / 2) + 0.05) + 1) * (Math.PI / 2);
    },
    hush,
    done: () => finish(),
  };
  const act = (verb, ...rest) => DO[verb]?.(...rest);
  box.addEventListener('click', (e) => {
    const one = e.target.closest('[data-do]');
    if (one && !one.disabled) game.act(...one.dataset.do.split(':'));
  });

  /* ---------------------------------------------------------------- what helps in the picture */

  let spun = 0;
  /** Where the arrow was tapped last. It waits there a moment, in case the piece had to step aside. */
  let held = null;
  let slip = [0, 0];
  let at = null;
  function spinAround() {
    sound.unlock();
    if (at) held = { at, until: game.clock + 0.9 };
    if (turnPiece()) {
      spun += 90;
      spin.firstElementChild.style.rotate = `${spun}deg`;
      return;
    }
    spin.classList.remove('is-stuck');
    void spin.offsetWidth;
    spin.classList.add('is-stuck');
  }
  // A finger that lets go counts at once. After a drag, browsers now and then swallow the click of a quick tap.
  let tapped = -1;
  spin.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') return;
    tapped = e.timeStamp;
    spinAround();
  });
  spin.addEventListener('click', (e) => {
    if (tapped > 0 && e.timeStamp - tapped < 700) tapped = -1;
    else spinAround();
  });
  /** A fence follows its neighbours. Only one that stands alone can be turned. */
  const canTurn = (one) => !LINKS.has(one.what) || (!one.gate && !Object.keys(one.sides ?? {}).length);
  function placeSpin(dt) {
    const { yard, pick: key, grab } = site;
    const one = key && !grab?.moved ? yard.ones.get(`p ${key}`) : null;
    spin.hidden = !(one && canTurn(one));
    if (spin.hidden) {
      [held, slip, at] = [null, [0, 0], null];
      return;
    }
    const name = `${called(one.what)} drehen`;
    if (spin.title !== name) {
      spin.title = name;
      spin.setAttribute('aria-label', name);
    }
    const top = { x: one.x + yard.at[0], y: yard.level(one) + yard.tall(one), z: one.z + yard.at[1] };
    const far = Math.max(...one.size) * 0.4;
    let { x } = eye.project(top);
    let y =
      eye.project({ x: top.x - Math.sin(eye.now.yaw) * far, y: top.y, z: top.z - Math.cos(eye.now.yaw) * far }).y - 24;
    const [w, h] = stage.size;
    const [right, bottom] = covered();
    x = clamp(x, THUMB, w - right - THUMB);
    y = clamp(y, document.querySelector('.top').getBoundingClientRect().bottom + THUMB, h - bottom - THUMB);
    if (held && (game.clock > held.until || site.gripped)) held = null;
    if (held) slip = [held.at[0] - x, held.at[1] - y];
    else slip = slip.map((v) => (calm || Math.abs(v) < 0.5 ? 0 : v * (1 - ease(9, dt))));
    at = [x + slip[0], y + slip[1]];
    spin.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
  }
  let framed = '';
  /** The film below what is picked or held, and below the metre that a brush would touch. */
  function placeMarks() {
    const { yard, grab, pick: key, brush, hover, mode, gripped } = site;
    const there = grab?.moved ? grab.at : standing(key);
    frame.visible = Boolean(there);
    if (there) {
      const {
        size: [w, d],
      } = yard.piece(metre(there.x, there.z), there);
      const sign = [there.x, there.z, w, d].join();
      if (sign !== framed) {
        framed = sign;
        frame.geometry.dispose();
        frame.geometry = sheet(there.x, there.z, w, d, yard.ground);
      }
      frame.material.uniforms.uInk.value.copy(raw(grab?.moved ? (grab.no ? RED : GREEN) : GOLD));
    }
    let words = '';
    let place = null;
    let no = false;
    spot.visible = false;
    if (grab?.moved && grab.no) {
      no = true;
      words = grab.no === 'ground' && pieceOf(grab.start.what).on ? 'Nur auf Sand' : (WHY[grab.no] ?? WHY.ground);
      place = eye.project({
        x: grab.at.x + yard.at[0] + 0.5,
        y: yard.ground(grab.at.x, grab.at.z) + 0.2,
        z: grab.at.z + yard.at[1] + 0.5,
      });
      place.y += 16;
    } else if (hover && !gripped) {
      if (mode === 'wege' && brush) {
        const g = trace(hover.x, hover.y);
        canvas.style.cursor = 'crosshair';
        if (g) {
          const cell = [Math.floor(g.x), Math.floor(g.z)];
          const good = touchOf(cell, { toggle: true });
          spot.visible = Boolean(good) || brush !== WIPE;
          const sign = cell.join();
          if (spot.name !== sign) {
            spot.name = sign;
            spot.geometry.dispose();
            spot.geometry = sheet(...cell, 1, 1, yard.ground);
          }
          spot.material.uniforms.uInk.value.copy(raw(good ? GREEN : RED));
        }
      } else {
        const found = under(hover.x, hover.y, false);
        canvas.style.cursor = found ? 'pointer' : 'grab';
        if (found && found !== key) words = called(outdoors().pieces[found].what);
        place = { x: hover.x + 14, y: hover.y + 34 };
      }
    }
    tag.hidden = !words;
    if (!words) return;
    if (tag.textContent !== words) tag.textContent = words;
    tag.classList.toggle('is-no', no);
    tag.style.transform = `translate(${clamp(place.x - (no ? tag.offsetWidth / 2 : 0), 8, stage.size[0] - tag.offsetWidth - 8).toFixed(0)}px, ${place.y.toFixed(0)}px)`;
  }

  /* ---------------------------------------------------------------- the camera */

  /** Moves the picture by so many pixels. */
  function pan(dx, dy) {
    const per = (2 * Math.tan((stage.camera.fov * Math.PI) / 360) * eye.now.dist) / stage.size[1];
    const [s, c] = [Math.sin(eye.now.yaw), Math.cos(eye.now.yaw)];
    const [u, v] = [-dx * per, (dy * per) / Math.sin(eye.now.pitch)];
    const { x, z } = view;
    view.x += c * u - s * v;
    view.z += -s * u - c * v;
    keepOnMap();
    eye.ride(view.x - x, view.z - z);
  }
  /** One can look as far as there is something to design. */
  function keepOnMap() {
    const { x, z, rows } = content.islands[site.id].map;
    view.x = clamp(view.x, x + 1, x + rows[0].length - 1);
    view.z = clamp(view.z, z + 1, z + rows.length - 1);
  }
  function aim(pace) {
    const [right, bottom] = covered();
    const [ox, oz] = site.yard.at;
    const [, h] = stage.size;
    eye.stand(new THREE.Vector3(view.x + ox, Math.max(0, site.yard.ground(view.x, view.z)) + 0.4, view.z + oz), {
      yaw: view.yaw,
      pitch: view.pitch,
      dist: view.dist,
      frame: [right, bottom - (h < 520 ? 40 : 56)],
      pace,
    });
  }

  /* ---------------------------------------------------------------- coming and going */

  function finish() {
    const { x, z } = site.isle.terrain.settle({ x: you.at.x, z: you.at.z });
    game.go(site.id, { from: { x, z, turn: you.turn }, glide: true });
  }

  const chapter = {
    outside: true,
    site,
    view,
    get terrain() {
      return site.isle.terrain;
    },
    enter({ isle, folk }) {
      const { yard } = isle;
      Object.assign(site, {
        isle,
        folk,
        yard,
        id: isle.id,
        land: rules.landOf(content, store.world, isle.id),
        mode: 'stellen',
        brush: null,
        pick: null,
        sheet: null,
        ask: null,
        grab: null,
        stroke: null,
        hover: null,
        gripped: false,
        past: [],
        future: [],
      });
      const [x, z] = local(you.at);
      // The metres run with the compass, and so does the picture, at least to begin with.
      Object.assign(view, {
        x,
        z,
        pitch: START.pitch,
        dist: stage.size[0] < 700 ? START.dist + 2 : START.dist,
        yaw: Math.round(eye.now.yaw / (Math.PI / 2)) * (Math.PI / 2),
      });
      keepOnMap();
      yard.root.add(frame, spot, ring);
      for (const one of [frame, spot, ring]) one.visible = false;
      framed = '';
      spot.name = '';
      box.hidden = false;
      document.body.classList.add('is-designing');
      world.uVeil.value.set(5, 8);
      eye.clear = 5;
      you.figure.root.visible = false;
      you.calm = false;
      hush();
      render();
      aim(2.6);
      if (store.self.seen.design) return;
      store.self.seen.design = true;
      game.hint('Auf dem Boden ziehen bewegt das Bild, mit zwei Fingern oder dem Mausrad kommst du näher.', 8);
    },
    leave() {
      endStroke(true);
      letGo();
      hush();
      sound.hush?.();
      bench.hide();
      box.hidden = true;
      canvas.style.cursor = '';
      document.body.classList.remove('is-designing');
      for (const one of [frame, spot, ring]) one.removeFromParent();
      world.uVeil.value.copy(veil);
      eye.clear = null;
      site.folk.makeRoom();
    },
    act,
    undo: () => step(site.past, site.future, true),
    redo: () => step(site.future, site.past, false),

    press(x, y, touch) {
      site.gripped = true;
      if (site.mode !== 'stellen') return;
      const key = under(x, y, touch);
      // A long fence is easily caught by accident, so it has to be picked first.
      if (key && (key === site.pick || !LINKS.has(outdoors().pieces[key].what))) grip(key, x, y);
    },
    drag(dx, dy, x, y) {
      const { grab, mode, brush, gripped } = site;
      if (!gripped) {
        view.yaw -= dx * 0.0065;
        view.pitch = clamp(view.pitch + dy * 0.005, 0.42, 1.4);
        return;
      }
      if (mode === 'wege' && brush) {
        if (site.stroke) return draw(x, y);
        const g = trace(x - dx, y - dy);
        if (!g) return;
        begin([Math.floor(g.x), Math.floor(g.z)]);
        return draw(x, y);
      }
      if (!grab) return pan(dx, dy);
      if (!grab.moved) {
        grab.moved = true;
        if (site.pick !== grab.key) pick(grab.key);
        lift();
        site.yard.hold(grab.key);
      }
      carry(x, y);
    },
    /** cancel: the page took the finger away, or a second one came down. */
    release(cancel = false) {
      site.gripped = false;
      if (site.stroke) {
        // Two fingers never come down at the same moment. What the first one has drawn until then was not meant.
        const slipOfHand = cancel && site.stroke.seen.size < 4;
        endStroke();
        if (slipOfHand && site.past.length) {
          chapter.undo();
          site.future.pop();
          render();
        }
        return;
      }
      const grab = letGo();
      if (!grab?.moved) return;
      const { at: now, start, no } = grab;
      if (cancel || (now.x === start.x && now.z === start.z)) return;
      if (no) return noise.no();
      if (change({ was: start, now }, { from: [metre(now.x, now.z)] })) pick(metre(now.x, now.z));
    },
    hover(x, y) {
      site.hover = x === null ? null : { x, y };
    },
    zoom(k) {
      view.dist = clamp(view.dist * k, NEAREST, FURTHEST);
    },
    /** Two fingers together: they move the picture and turn it. */
    slip(dx, dy, turn) {
      pan(dx, dy);
      view.yaw += turn;
      eye.now.yaw += turn;
    },
    tap(x, y, touch) {
      if (site.mode === 'wege' && site.brush) return dab(x, y);
      const key = under(x, y, touch);
      if (site.mode === 'stellen') {
        if (key || site.pick || site.sheet) pick(key);
        return;
      }
      // Whoever taps on a hedge wants more of it.
      const g = trace(x, y);
      const what = key ? outdoors().pieces[key].what : g && outdoors().paving[metre(Math.floor(g.x), Math.floor(g.z))];
      if (what && (LINKS.has(what) || PATHS.includes(what))) DO.brush(what);
    },
    key(letter) {
      if (letter === 'escape') {
        if (site.pick || site.sheet) pick(null);
        else if (site.brush) DO.brush(site.brush);
        else finish();
      } else if (letter === 'q' || letter === 'e') {
        const turn = letter === 'q' ? 1 : -1;
        view.yaw = (Math.round(view.yaw / (Math.PI / 2)) + turn) * (Math.PI / 2);
      } else if (site.pick && letter === 'r') turnPiece();
      else if (site.pick && (letter === 'delete' || letter === 'backspace')) stow();
      else return false;
      return true;
    },

    move(t, dt) {
      const { isle, folk, yard, grab, stroke } = site;
      const { keys } = game;
      const push = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);
      const speed = 560 * dt;
      const [ax, ay] = [push('ArrowRight', 'ArrowLeft'), push('ArrowDown', 'ArrowUp')];
      if (ax || ay) pan(-ax * speed, -ay * speed);
      // Whoever carries something to the edge of the picture wants to go further.
      const hand = grab?.moved ? grab : stroke;
      if (hand?.x !== undefined) {
        const [w, h] = stage.size;
        const [right, bottom] = covered();
        const edge = Math.min(46, h * 0.07);
        const [ex, ey] = [
          hand.x < edge ? 1 : hand.x > w - right - edge ? -1 : 0,
          hand.y < edge + 34 ? 1 : hand.y > h - bottom - edge ? -1 : 0,
        ];
        // Not at once: most who come close to the edge only pass by.
        hand.edge = ex || ey ? (hand.edge ?? 0) + dt : 0;
        if (hand.edge > 0.35) {
          pan(ex * speed * 0.7, ey * speed * 0.7);
          if (grab?.moved) carry(hand.x, hand.y);
          else draw(hand.x, hand.y);
        }
      }
      if (stroke) {
        stroke.waits -= dt;
        if (stroke.todo.length && stroke.waits <= 0) {
          stroke.waits = 0.07;
          flow();
        }
      }
      if (grab?.group) {
        const { group, goal, live } = grab;
        group.position.lerp(new THREE.Vector3(goal.x, goal.y + 0.22, goal.z), ease(18, dt));
        live?.move(t, dt, {
          wind: game.wind,
          dusk: game.shore?.dusk ?? 0,
          wet: yard.wet,
          frozen: yard.frozen,
          near: 9,
          eyes: null,
        });
      }
      aim(site.gripped ? 12 : 5.5);
      const [ox, oz] = yard.at;
      folk.move(t, dt, { at: { x: 1e4, y: 0, z: 1e4 }, figure: { height: 1 } }, null);
      isle.move(t, dt, { x: view.x + ox, z: view.z + oz }, stage.camera.position, game.wind);
      ring.material.uniforms.uAlpha.value = 0.62 + 0.2 * Math.sin(t * 3);
      placeMarks();
      placeSpin(dt);
      if (spoken && game.clock > spoken.until) hush();
    },
    resize() {
      render();
      aim(20);
    },
  };
  void strip;
  return chapter;
}
