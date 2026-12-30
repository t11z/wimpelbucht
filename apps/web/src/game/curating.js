/*
 * Okto's gallery: what one can do at the easel, the walk along the lines with the bench open, and the scene in
 * which somebody is painted. ashore.js takes it as a part of what only the bay has.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { world } from '../kit.js';
import { painted } from './brush.js';
import { STUDIO, WINGS, wingOf } from './gallery.js';
import { model } from './guests.js';
import { atPerson } from './offers.js';
import { head } from './panels.js';
import { animal } from './pictures.js';
import { content, store } from './store.js';
import { join, SEASONS, stars, text } from './words.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { gallery: about } = content;
const nameOf = (id) => text(rules.creatureOf(content, id)).name;
const worth = (id) => rules.creatureOf(content, id).stars;
const swims = (id) => ['jetty', 'icehole'].includes(rules.creatureOf(content, id).at[0]);
/** Whose portrait hangs here. The gallery belongs to everybody in the household. */
const hung = () => [...new Set(Object.values(store.world.players).flatMap(({ portraits }) => portraits ?? []))];
const NAMES = { water: 'Wasser', meadow: 'Wiese', beach: 'Strand' };

/** Okto and the easel are one: somebody is waiting to be painted, or one looks at those who have been. */
export function atOkto() {
  const { sitters } = store.me;
  const news =
    !store.me.greeted.includes(about.by) && Boolean(rules.homeTalk(content, store.world, store.me, about.by));
  const [talk, gift] = atPerson(about.by, { fresh: news }).buttons;
  const look = { act: 'gallery', label: 'Galerie ansehen', icon: 'frame', main: !news };
  if (sitters.length) {
    const some =
      sitters.length > 3 ? [...sitters.slice(0, 2).map(nameOf), `${sitters.length - 2} andere`] : sitters.map(nameOf);
    return {
      title: `${join(some)} ${sitters.length > 1 ? 'warten' : 'wartet'} auf ein Porträt.`,
      buttons: [
        { act: 'portray', label: 'Malen lassen', icon: 'brush', main: true },
        { ...look, main: false, plain: true },
        { ...talk, main: false, plain: true },
      ],
    };
  }
  const empty = !hung().length && !news;
  return {
    words: empty ? 'Die Blätter sind noch leer. Gäste gibt es am Steg, auf der Wiese und unter dem Sand.' : '',
    buttons: [...(news ? [talk, look] : [look, { ...talk, plain: true }]), ...(gift ? [gift] : [])],
  };
}

const WHERE = {
  jetty: 'unter dem Steg',
  icehole: 'im Eisloch in Norwegen',
  meadow: 'auf den Wiesen der Bucht',
  garden: 'dort, wo in deinem Garten etwas blüht',
  lamp: 'an der Laterne über Oktos Staffelei',
  snow: 'auf dem Schnee in Norwegen',
  beach: 'unter dem Sand am Südstrand',
};
const PHASES = { day: 'am Tag', evening: 'am Abend', night: 'in der Nacht' };
const SKIES = {
  sun: 'bei Sonne',
  cloud: 'bei Wolken',
  rain: 'bei Regen',
  wind: 'bei Wind',
  fog: 'bei Nebel',
  snow: 'bei Schnee',
};
/** Where and when one may meet somebody. */
function trail({ at, seasons, phases, weather }) {
  const times = [
    seasons ? `im ${join(seasons.map((season) => SEASONS[season]))}` : 'das ganze Jahr',
    phases && phases.length < 3 ? join(phases.map((phase) => PHASES[phase])) : '',
    weather ? join(weather.map((sky) => SKIES[sky])) : '',
  ]
    .filter(Boolean)
    .join(', ');
  return `${join(at.map((haunt) => WHERE[haunt])).replace(/^./, (c) => c.toUpperCase())}. ${times.replace(/^./, (c) => c.toUpperCase())}.`;
}
/** Could one meet them right now? */
function isAbout({ at, seasons, phases, weather }) {
  const phase = rules.phaseOf(content, store.world);
  return Object.entries(content.islands).some(([island, { haunts = {} }]) => {
    if (!at.some((haunt) => haunts[haunt])) return false;
    const sky = rules.skyOver(content, store.world, island);
    return (
      (!seasons || seasons.includes(sky.season)) &&
      (!phases || phases.includes(phase)) &&
      (!weather || weather.includes(sky.weather))
    );
  });
}

const REMARKS = [
  'Fertig! Acht Arme, und der Pinsel war natürlich im letzten.',
  'Bitte nicht anfassen. Das Bild ist noch nass. Das Modell auch.',
  'So. Einmal stillhalten hat gereicht, das schaffen die wenigsten Menschen.',
  'Sehr ähnlich. Nur das Bild hat noch keinen Hunger.',
];
const DRY = [0, 2, 3];

/** chapter(): the chapter on the bay. */
export function curating(game, gallery, chapter) {
  const { eye, noise, hud, talk } = game;
  const okto = game.actors[about.by];
  let wing = 'water';
  let chosen = null;
  let lit = null;
  /** For how many portraits the likeness of the child has been drawn. */
  let mine = false;
  const inside = (u, y, v) => {
    const { x, z, turn } = STUDIO;
    return [
      x + u * Math.cos(turn) + v * Math.sin(turn),
      gallery.place.position.y + y,
      z - u * Math.sin(turn) + v * Math.cos(turn),
    ];
  };

  /* ---------------------------------------------------------------- the walk along the lines */

  /** Holds the camera in front of some sheets. */
  function before(places, { nearest = 3, low = 30, pace = 3.2 } = {}) {
    const all = places.map(({ at }) => at);
    const middle = all.reduce((sum, at) => sum.add(at), V(0, 0, 0)).divideScalar(all.length);
    const [{ south }] = places;
    const [, h] = game.stage.size;
    eye.show(
      all.flatMap(({ x, y, z }) => [
        [x - 0.36, y - 0.42, z],
        [x + 0.36, y - 0.42, z],
        [x - 0.36, y + 0.42, z],
        [x + 0.36, y + 0.42, z],
      ]),
      middle,
      { yaw: Math.atan2(south.x, south.z), pitch: 0.07, margins: [h < 520 ? 14 : 46, 22, low], nearest, pace },
    );
  }
  const slots = (ids) => ids.map((id) => gallery.slots.get(id));
  const look = () =>
    before(chosen ? slots([chosen]) : slots(WINGS.find(({ id }) => id === wing).ids), { nearest: chosen ? 2.2 : 3 });

  function panel() {
    const has = hung();
    const { sitters, portraits } = store.me;
    const { ids } = WINGS.find(({ id }) => id === wing);
    const sheet = (id) => {
      const creature = rules.creatureOf(content, id);
      const done = has.includes(id);
      const waits = sitters.includes(id);
      const near = !done && !waits && isAbout(creature);
      const label = done || waits ? nameOf(id) : 'Noch niemand';
      return `<button type="button" class="leaf is-sheet${done ? ' is-in' : waits ? ' is-new' : ''}${near ? ' is-near' : ''}${chosen === id ? ' is-asked' : ''}" data-do="sheet:${id}" aria-label="${label}" title="${label}">${animal(id, { sketch: !done && !waits })}</button>`;
    };
    let said =
      '<p class="gigi">Tippe auf ein leeres Blatt, dann erfährst du, wo jemand wohnt. Mit einem Punkt: Dort ist vielleicht gerade jemand.</p>';
    if (chosen) {
      const creature = rules.creatureOf(content, chosen);
      const { name, note } = text(creature);
      if (has.includes(chosen)) said = `<p class="gigi"><b>${name}</b> ${note}</p>`;
      else if (sitters.includes(chosen)) said = `<p class="gigi"><b>${name}</b> ${note} Wartet auf ein Porträt.</p>`;
      else
        said = `<p class="gigi"><b>Noch ohne Namen</b> ${trail(creature)} Das Porträt ist ${stars(creature.stars)} wert.</p>`;
    }
    const all = about.creatures.length;
    const left = about.you - portraits.length;
    const lead = `${has.length} von ${all} Porträts hängen. ${left > 1 ? `Nach ${left === about.you ? about.you : `${left} weiteren`} malt Okto auch dich.` : left ? 'Nach dem nächsten malt Okto auch dich.' : 'Deins hängt am östlichen Ende der Leine.'}`;
    return {
      view: `gallery ${wing}`,
      body: `${head('Oktos Galerie', lead)}<div class="scope is-wings" role="group" aria-label="Teil der Galerie">${WINGS.map(({ id, ids: some }) => `<button type="button" data-do="wing:${id}" aria-pressed="${id === wing}">${NAMES[id]} <small>${some.filter((one) => has.includes(one)).length}/${some.length}</small></button>`).join('')}</div><div class="leaves is-wide">${ids.map(sheet).join('')}</div>`,
      foot: said,
    };
  }
  function open() {
    chapter().open(panel);
    game.stageTalk(look);
  }

  /* ---------------------------------------------------------------- the child as Okto sees it */

  /** Draws the child as it looks right now: head and shoulders, from the front. */
  function likeness() {
    const {
      stage,
      scene,
      avatar,
      actors: { you },
    } = game;
    const { renderer, sun } = stage;
    const px = 384;
    const target = new THREE.WebGLRenderTarget(px, px, { samples: 4 });
    const high = you.figure.height;
    const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 30);
    const at = you.at.clone().add(V(0, high * 0.69, 0));
    const far = (high * 0.44) / Math.tan((10 * Math.PI) / 180);
    const turn = you.turn + 0.22;
    camera.position.set(at.x + Math.sin(turn) * far, at.y + 0.06, at.z + Math.cos(turn) * far);
    camera.lookAt(at);
    camera.updateMatrixWorld();
    // Only the child and the sun are on this layer.
    camera.layers.set(5);
    const lights = [];
    scene.traverse((o) => o.isLight && lights.push(o));
    for (const one of lights) one.layers.enable(5);
    const parts = [];
    avatar.root.traverse((o) => parts.push(o));
    for (const one of parts) one.layers.enable(5);
    const { background } = scene;
    const was = {
      near: world.uNear.value,
      focus: world.uFocus.value.clone(),
      target: renderer.getRenderTarget(),
      alpha: renderer.getClearAlpha(),
      clear: renderer.getClearColor(new THREE.Color()),
      turn: avatar.head.rotation.clone(),
      shown: avatar.root.visible,
    };
    world.uNear.value = 0;
    world.uFocus.value.set(you.at.x, 0, you.at.z);
    scene.background = null;
    avatar.root.visible = true;
    avatar.head.rotation.set(0, 0.1, 0.03);
    avatar.face.set({ mood: 'happy', mouth: null, blink: 0, gx: 0, gy: 2 });
    renderer.setClearColor('#000000', 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    const raw = new Uint8Array(px * px * 4);
    renderer.readRenderTargetPixels(target, 0, 0, px, px, raw);
    renderer.setRenderTarget(was.target);
    renderer.setClearColor(was.clear, was.alpha);
    scene.background = background;
    avatar.root.visible = was.shown;
    avatar.head.rotation.copy(was.turn);
    world.uNear.value = was.near;
    world.uFocus.value.copy(was.focus);
    for (const one of parts) one.layers.disable(5);
    for (const one of lights) one.layers.disable(5);
    target.dispose();
    sun.updateMatrixWorld();
    // The target holds linear light, upside down.
    const srgb = Uint8ClampedArray.from({ length: 256 }, (_, n) => {
      const c = n / 255;
      return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
    });
    const plain = Object.assign(document.createElement('canvas'), { width: px, height: px });
    const ctx = plain.getContext('2d');
    const image = ctx.createImageData(px, px);
    for (let y = 0; y < px; y += 1)
      for (let x = 0; x < px; x += 1) {
        const [from, to] = [((px - 1 - y) * px + x) * 4, (y * px + x) * 4];
        const a = raw[from + 3];
        for (let n = 0; n < 3; n += 1)
          image.data[to + n] = srgb[a ? Math.min(255, Math.round((raw[from + n] * 255) / a)) : 0];
        image.data[to + 3] = a;
      }
    ctx.putImageData(image, 0, 0);
    return painted(plain, 77);
  }
  /** The largest sheet of all, at the eastern end of the line. */
  function drawChild(k = 1) {
    const art = likeness();
    const { name } = store.self;
    gallery.portrait((ctx, w, h) => {
      ctx.fillStyle = '#FFFBF2';
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = 'round';
      for (let i = 0; i < 17; i += 1) {
        const y = 14 + i * 10.4;
        ctx.globalAlpha = 0.62;
        ctx.strokeStyle = ['#FFE08A', '#FBD2DF', '#BDE3F5'][(i * 5) % 3];
        ctx.lineWidth = 15 + ((i * 7) % 9);
        ctx.beginPath();
        ctx.moveTo(16 + ((i * 11) % 13), y + 6);
        ctx.quadraticCurveTo(w / 2, y - 9, w - 16 - ((i * 5) % 12), y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(art, 3, 2, w - 6, w - 6);
      ctx.fillStyle = '#4A4F86';
      ctx.textAlign = 'center';
      ctx.font = '800 27px "Shantell Sans"';
      const said = name || 'Du';
      const wide = ctx.measureText(said).width;
      if (wide > w - 20) ctx.font = `800 ${Math.floor((27 * (w - 20)) / wide)}px "Shantell Sans"`;
      ctx.fillText(said, w / 2, 216);
    }, k);
    mine = true;
  }

  /* ---------------------------------------------------------------- somebody is painted */

  async function portray() {
    const { me } = store;
    const ids = [...me.sitters];
    const seen = hung();
    const before12 = me.portraits.length < about.you;
    for (const id of ids) gallery.hold.add(id);
    if (!chapter().attempt({ do: 'portray' }).ok) {
      gallery.hold.clear();
      return;
    }
    const child = game.actors.you;
    const { walk } = chapter();
    const view = () => {
      const [w, h] = game.stage.size;
      const points = [
        [-1.55, 0, 0.6],
        [1.6, 0, 0.6],
        [-1.4, 2, 0.6],
        [1.55, 1.5, 0.7],
        [1.4, 0, 1.6],
        [-1.5, 0, 1.7],
        [0, 2.1, 0.6],
      ].map((p) => inside(...p));
      eye.show(points, V(...inside(0, 1.05, 0.7)), {
        yaw: STUDIO.turn + 0.16,
        pitch: 0.17,
        margins: [h < 520 ? 20 : 74, 20, h < 520 ? 20 : w < 700 ? 90 : 60],
        nearest: 3.6,
        pace: 2.6,
      });
    };
    await chapter().play(view, async (play) => {
      let hurry = false;
      const wait = async (seconds) => {
        if (await play.next(hurry ? seconds * 0.4 : seconds, ['tap', 'keys'])) hurry = true;
      };
      // The child watches from the side, so that everything can be seen.
      const [x, , z] = inside(-2.35, 0, 2.05);
      walk.held = false;
      await Promise.race([walk.to(x, z, 0.12), game.wait(1.8)]);
      walk.stop();
      walk.held = true;
      walk.turnTo = STUDIO.turn + Math.PI - 1.05;
      for (const [n, id] of ids.entries()) {
        const one = model(id, 'seat');
        gallery.sit(one, swims(id));
        gallery.painted(null);
        play.show(`<div class="offer"><b>${nameOf(id)}</b></div>`);
        noise.put();
        okto.feel('thinking', 9);
        await wait(n ? 0.35 : 0.8);
        const steps = 14;
        const long = n > 3 ? 0.9 : n ? 1.5 : 2.7;
        for (let k = 1; k <= steps; k += 1) {
          gallery.painted(id, k / steps);
          if (k % 4 === 1) noise.stroke();
          await wait(long / steps);
        }
        okto.feel('happy', 3);
        noise.yes();
        await wait(0.7);
      }
      play.show('');
      await talk.say(
        about.by,
        REMARKS[swims(ids.at(-1)) ? store.world.day % REMARKS.length : DRY[store.world.day % DRY.length]],
        { mood: 'happy' },
      );
      talk.hush();
      // On the line they go, one after the other.
      gallery.sit(null);
      gallery.painted(null);
      for (const { id: part } of WINGS) {
        const fresh = ids.filter((id) => wingOf(id) === part);
        if (!fresh.length) continue;
        game.stageTalk(() => before(slots(fresh), { nearest: 3.4, pace: 3.6 }));
        await wait(0.75);
        for (const id of fresh) {
          gallery.hold.delete(id);
          gallery.refresh(hung());
          const { at } = gallery.slots.get(id);
          noise.pin();
          hud.pop(null, { x: at.x, y: at.y + 0.2, z: at.z }, { stars: worth(id) });
          if (!seen.includes(id)) noise.star();
          await wait(fresh.length > 3 ? 0.5 : 0.95);
        }
        await wait(0.5);
      }
      if (before12 && store.me.portraits.length >= about.you) await paintChild(play);
      child.wave(1.2);
    });
  }
  /** Twelve are on the line, and somebody has been standing beside the easel all the time. */
  async function paintChild(play) {
    game.stageTalk(() => {
      const points = [
        [-2.7, 0, 2],
        [0.7, 0, 0.7],
        [-2.35, 1.7, 2],
        [0.4, 1.8, 0.6],
      ].map((p) => inside(...p));
      eye.show(points, V(...inside(-0.9, 0.95, 1.3)), {
        yaw: STUDIO.turn + 0.9,
        pitch: 0.12,
        margins: [70, 24, 90],
        nearest: 3.6,
        pace: 2.6,
      });
    });
    okto.feel('amazed', 4);
    await talk.say(
      about.by,
      'Halt! Bleib so. Zwölf Bilder lang stehst du schon neben der Staffelei, und keines ist von dir.',
      { mood: 'amazed' },
    );
    talk.hush();
    okto.feel('thinking', 6);
    game.actors.you.feel('happy', 8);
    for (let n = 0; n < 5; n += 1) {
      noise.stroke();
      await play.next(0.5, ['tap', 'keys']);
    }
    drawChild();
    game.stageTalk(() => before([gallery.you], { nearest: 2.7 }));
    await play.next(0.7, ['tap']);
    noise.fanfare();
    await talk.say(about.by, 'Das größte Blatt habe ich aufgehoben. Ich wusste nur nicht, für wen.', {
      mood: 'caring',
    });
    talk.hush();
  }

  return {
    DO: {
      gallery() {
        chosen = null;
        open();
      },
      wing(id) {
        wing = id;
        chosen = null;
        noise.page();
        open();
      },
      sheet(id) {
        chosen = chosen === id ? null : id;
        noise.page();
        open();
      },
      portray,
    },
    refresh() {
      gallery.refresh(hung());
      okto.figure.wear(rules.skyOver(content, store.world, content.start.home).season);
      if (chapter()?.busy === 'play') return;
      const [next] = store.me.sitters;
      gallery.sit(next ? model(next, 'seat') : null, next ? swims(next) : false);
      if (!mine && store.me.portraits.length >= about.you) drawChild();
    },
    leave() {
      if (lit) game.shore.lampsHome();
      lit = false;
      gallery.hold.clear();
    },
    /** The lamp of the gate shines here as long as the child is on this beach. */
    move() {
      const { at } = game.actors.you;
      const near = Math.hypot(at.x - STUDIO.x, at.z - STUDIO.z) < 15;
      if (near === lit) return;
      lit = near;
      if (near) game.shore.lamp(3, gallery.lamp, 5);
      else game.shore.lampsHome();
    },
  };
}
