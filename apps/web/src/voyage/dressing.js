/*
 * Fluffi's sewing room as a chapter: a welcome, a bench with all there is to choose, and at the end
 * a name and a pennant. The child stands on a spool that turns, and looks out of the picture as if
 * it were a mirror.
 */
import * as THREE from 'three';
import { clamp, ease, towards, wrap } from '../actors.js';
import { UNIT } from '../figures/figures.js';
import { NECK } from '../skull.js';
import { escaped, icon, part, STAR, swatches } from './bench.js';
import { COLOURS, dressed, firstOf, pitches, priceOf, SHOP, surprise, TABS, viewOfPiece } from './choices.js';
import { herring } from './creatures.js';
import { pennantOf } from './emblems.js';
import { NAMES, REMARKS, SAYS, VOICED, WELCOME } from './lines.js';
import { codeOf, readCode } from './pattern.js';
import { sewingRoom } from './sewing.js';
import { EMBLEMS, emblem } from './signs.js';

const RAD = Math.PI / 180;
/** Points on a ring, to be kept in the picture. */
const ring = (at, r, y) =>
  [0, 1, 2, 3, 4, 5].map((i) => [at.x + r * Math.sin(i * 60 * RAD), at.y + y, at.z + r * Math.cos(i * 60 * RAD)]);
const HATS = { mask: 0.34, hat: 0.16 };
const PLACES = ['top', 'bottom', 'shoes', 'hat', 'eyewear', 'neck', 'ear', 'mask', 'back', 'tail'];
/** Fills in the places where nothing has ever been worn. */
const complete = (r) => {
  for (const place of PLACES) r.wear[place] ??= { kind: 'nichts', a: '#E0527B', b: '#FFD24A', print: 'uni' };
  return r;
};

export function dressing(game) {
  const { state, talk, eye, sound, bench, actors, stage, avatar } = game;
  const { you, fluffi } = actors;
  complete(state.recipe);
  const room = sewingRoom();
  game.scene.add(room.group, ...room.poles, room.line);
  const fish = herring();
  let phase = 'welcome';
  let [tab, section, side] = ['koerper', 0, 'a'];
  /** The piece from the shop that was put on last. */
  let tried = null;
  const spin = { at: 0, to: 0, speed: 0 };

  /* ---------------------------------------------------------------- Fluffi has something to say */

  const turns = new Map();
  const oneOf = (key, list) => {
    const n = turns.get(key) ?? 0;
    turns.set(key, n + 1);
    return list[n % list.length];
  };
  let lately = '';
  function tell(text, key = text) {
    if (talk.waiting || !text) return;
    const line = (Array.isArray(text) ? oneOf(key, text) : text).replaceAll('{name}', state.name);
    if (line === lately) return;
    lately = line;
    talk.say('fluffi', line, { free: true });
  }
  const remark = (...keys) => {
    const key = keys.find((k) => REMARKS[k]);
    if (key) tell(REMARKS[key], key);
  };

  /* ---------------------------------------------------------------- pieces and what they cost */

  /** Every piece remembers how it was dyed the last time. */
  const dyed = new Map();
  const owned = () => new Set(state.owned);
  const paid = (place, kind) => !priceOf(place, kind) || state.owned.includes(`${place} ${kind}`);
  const unpaid = () => SHOP.filter(([place, kind]) => state.recipe.wear[place]?.kind === kind && !paid(place, kind));
  /** What a place goes back to once a piece from the shop is taken off. */
  const plain = { bottom: 'kurz', shoes: 'turnschuh' };
  function put(place, kind) {
    const w = state.recipe.wear[place];
    dyed.set(`${place} ${w.kind}`, { a: w.a, b: w.b, print: w.print });
    if (paid(place, w.kind) && w.kind !== 'nichts') plain[place] = w.kind;
    if (kind !== 'nichts') {
      const [a, b, print = 'uni'] = firstOf(place, kind);
      Object.assign(w, dyed.get(`${place} ${kind}`) ?? { a, b, print });
    }
    w.kind = kind;
    const { wear } = state.recipe;
    if (kind === 'nichts') return;
    if (place === 'hat') wear.mask.kind = 'nichts';
    if (place === 'mask') wear.hat.kind = 'nichts';
    if (place === 'back' && wear.neck.kind === 'umhang') wear.neck.kind = 'nichts';
    if (kind === 'umhang') wear.back.kind = 'nichts';
  }
  const takeOff = (place) => put(place, ['bottom', 'shoes'].includes(place) ? plain[place] : 'nichts');

  /* ---------------------------------------------------------------- the bench */

  const open = () => TABS.find((t) => t.id === tab);
  const part_ = () => open().sections[section];
  const share = () => {
    const [low, high] = pitches(state.recipe.voice.timbre);
    return clamp((state.recipe.voice.pitch - low) / (high - low), 0, 1);
  };
  function draw() {
    if (phase === 'name') return drawName();
    if (phase === 'pattern') return drawPattern();
    const { parts } = part_();
    const worn = tried ?? unpaid().at(-1)?.slice(0, 2) ?? null;
    const body = parts
      .map((p) => part(p.voices ? { ...p, pitch: share() } : p, state.recipe, { side, owned: owned(), worn }))
      .join('');
    bench.show({ tabs: TABS, tab, section, body, view: `${tab} ${section}` });
    const last = unpaid().find(([place, kind]) => tried?.[0] === place && tried[1] === kind) ?? unpaid().at(-1);
    const price = last?.[3];
    const buy = last
      ? `<p class="tried">${last[2]}<button type="button" class="main-button" data-do="buy:${last[0]}:${last[1]}"${price > state.stars ? ' aria-disabled="true"' : ''}>Kaufen ${price}${STAR}</button></p>`
      : '';
    game.deed(
      `${buy}<button type="button" class="plain-button is-pattern" data-do="pattern" aria-label="Schnittmuster" title="Schnittmuster">${icon('muster')}<span>Schnittmuster</span></button><button type="button" class="main-button" data-do="ready">Fertig</button>`,
    );
  }
  /** From where the child is seen right now, in steps of five degrees. */
  const turned = () => Math.round(-spin.at / RAD / 5) * 5;
  let shown = 0;
  /** A line may only end behind a hyphen. */
  const codeNow = () => codeOf(state.recipe, shown).replaceAll('-', '-<wbr>');
  /** The looks as a code, to be passed on, and a place to put in another one. */
  function drawPattern(text = '', wrong = false) {
    shown = turned();
    bench.show({
      view: 'pattern',
      body: `<h2>Dein Schnittmuster</h2>
        <p class="lead">In diesem Code steckt, wie du gerade aussiehst. Wer ihn unten einsetzt, trägt dasselbe. Dein Name steht nicht darin.</p>
        <output id="code" class="code">${codeNow()}</output>
        <div class="acts"><button type="button" class="act-button" data-do="copy">${icon('kopie')}Kopieren</button></div>
        <h2 class="is-second">Ein anderes einsetzen</h2>
        <form class="name"><input id="pattern" class="is-code" value="${escaped(text)}" data-slide="pattern" aria-label="Code eines Schnittmusters" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button type="submit" class="act-button" data-do="sew">Einsetzen</button></form>
        ${wrong ? '<p class="lead is-wrong" role="alert">Den Code kann ich nicht lesen. Fehlt ein Zeichen, oder sind zwei vertauscht?</p>' : ''}`,
    });
    game.deed('<button type="button" class="main-button" data-do="again">Weiter nähen</button>');
  }
  /** Puts on what a code says. The voice stays the own one. */
  function sew(text) {
    const found = readCode(text);
    if (!found) return false;
    game.remember();
    const next = complete(found.recipe);
    next.voice = state.recipe.voice;
    state.recipe = next;
    tried = unpaid().at(-1)?.slice(0, 2) ?? null;
    face(found.turn);
    game.dress();
    game.save();
    drawPattern();
    look();
    you.hop(1);
    you.feel('happy', 2);
    sound.fanfare();
    tell(SAYS.sewn, 'sewn');
    return true;
  }
  /** Copies the code. Where a page may not do that by itself, the code is marked, ready to be copied by hand. */
  async function copy() {
    const box = document.getElementById('code');
    const range = document.createRange();
    range.selectNodeContents(box);
    const marked = window.getSelection();
    marked.removeAllRanges();
    marked.addRange(range);
    let done = false;
    try {
      done = document.execCommand('copy');
      if (!done) {
        await navigator.clipboard.writeText(box.textContent);
        done = true;
      }
    } catch {
      done = false;
    }
    if (done) tell(SAYS.copied, 'copied');
    game.hint(
      done
        ? 'Kopiert. Jetzt kannst du den Code irgendwo einfügen.'
        : 'Der Code ist markiert. Kopiere ihn mit der Hand.',
    );
    sound.tone(done ? 700 : 300, { to: done ? 1050 : 240, seconds: 0.12, level: 0.05 });
  }
  function drawName() {
    const { flag } = state;
    const pot = (id, name) =>
      `<button type="button" data-do="side:${id}" aria-pressed="${side === id}"><i style="background:${flag[id]}"></i>${name}</button>`;
    bench.show({
      view: 'name',
      body: `<h2>Dein Name</h2>
        <div class="name"><input id="name" maxlength="12" value="${escaped(state.name)}" data-slide="name" aria-label="Dein Name" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"><button type="button" class="tool is-round" data-do="fate" aria-label="Anderer Name" title="Anderer Name">${icon('wuerfel')}</button></div>
        <h2 class="is-second">Dein Wimpel</h2>
        <div class="marks" style="--a:${flag.a}">${Object.entries(EMBLEMS)
          .map(
            ([id, [name]]) =>
              `<button type="button" data-do="sign:${id}" aria-pressed="${id === flag.sign}"><i class="flag">${emblem(id, flag.b, flag.a)}</i>${name}</button>`,
          )
          .join('')}</div>
        <div class="scope" role="group" aria-label="Welche Farbe?">${pot('a', 'Stoff')}${pot('b', 'Zeichen')}</div>${swatches(`flag:${side}`, 'cloth', flag[side])}`,
    });
    game.deed(
      '<button type="button" class="plain-button" data-do="again">Zurück</button><button type="button" class="main-button" data-do="harbour">Fertig</button>',
    );
  }

  /* ---------------------------------------------------------------- where one looks */

  function look(now = false) {
    const upright = stage.size[0] < stage.size[1];
    const at = room.stand;
    const tall = avatar.height;
    const { wear } = dressed(state.recipe);
    const top =
      tall +
      0.06 +
      Math.max(...Object.entries(HATS).map(([place, more]) => (wear[place].kind === 'nichts' ? 0 : more)));
    const here = (y) => new THREE.Vector3(at.x, at.y + y, at.z);
    // The bubble hangs above the head, so there is room for it.
    const [w, h] = stage.size;
    const small = upright && w < 700;
    const margins = [h < 520 ? 138 : small ? 134 : 178, w < 700 ? 18 : 34, h < 520 ? 16 : small ? 24 : 92];
    const yaw = upright ? 0.86 : 0.62;
    if (phase === 'welcome') {
      const f = room.bath;
      const points = [...ring(at, 0.5, 0), ...ring(at, 0.4, top), ...ring(f, 0.62, 0), ...ring(f, 0.4, 1.5)];
      eye.show(points, new THREE.Vector3((at.x + f.x) / 2, at.y + 0.7, (at.z + f.z) / 2), {
        yaw: 0.2,
        pitch: 0.12,
        margins: [margins[0], margins[1], h < 520 ? 14 : 150],
        beside: h < 520 ? Math.min(380, w * 0.46) : 0,
        pace: 2.6,
      });
    } else if (phase === 'name') {
      // The child and, beside its head, the pennant on the line.
      const { x, y, z } = room.hook;
      const low = small || h < 520 ? 0.5 : -0.1;
      eye.show(
        [
          ...ring(at, 0.5, low),
          ...ring(at, 0.4, top),
          [x - 0.66, y + 0.15, z],
          [x + 0.66, y + 0.15, z],
          [x, y - 1.5, z],
        ],
        here(0.8),
        {
          yaw: 0.6,
          pitch: 0.04,
          margins: [margins[0] - (upright || h < 720 ? 0 : 60), margins[1], margins[2]],
          pace: 3,
        },
      );
    } else {
      const { view } =
        phase === 'pattern'
          ? { view: 'whole' }
          : part_().parts[0].shop && tried
            ? { view: viewOfPiece(tried[0]) }
            : part_();
      if (view === 'head')
        eye.show([...ring(at, 0.4, tall * 0.6), ...ring(at, 0.42, top)], here(tall * 0.8), {
          yaw,
          pitch: 0.06,
          margins,
          pace: 4,
        });
      else if (view === 'feet')
        eye.show([...ring(at, 0.42, -0.1), ...ring(at, 0.4, 0.5)], here(0.2), { yaw, pitch: 0.34, margins, pace: 4 });
      else
        eye.show([...ring(at, 0.55, -0.12), ...ring(at, view === 'behind' ? 0.8 : 0.5, top)], here(tall * 0.5), {
          yaw,
          pitch: 0.1,
          margins,
          pace: 4,
        });
    }
    if (now) eye.jump();
  }
  /** Turns the spool so that what is being chosen faces the reader. */
  const face = (yaw = 0) => Object.assign(spin, { to: -yaw * RAD, speed: 0 });
  const turnTo = (place) => face({ behind: 152 }[viewOfPiece(place)] ?? 0);

  /* ---------------------------------------------------------------- the pennant on the line */

  let flag = null;
  function hang() {
    flag?.removeFromParent();
    flag?.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
    });
    flag = null;
    if (phase !== 'name') return;
    flag = pennantOf(state.flag);
    flag.position.copy(room.hook);
    game.scene.add(flag);
  }

  /* ---------------------------------------------------------------- the fish in the hood */

  const swim = { from: -1, at: new THREE.Vector3() };
  function hide() {
    // Its head sticks out beside the child's ear, on the side away from Fluffi.
    avatar.trunk.add(fish.group);
    fish.group.scale.setScalar(1.25 / UNIT);
    fish.group.position.set(104, NECK - 92 + 4, -40);
    fish.group.rotation.set(-0.62, 1.2, 0, 'YXZ');
  }
  function release() {
    if (!fish.group.parent || fish.group.parent === game.scene) return;
    game.scene.attach(fish.group);
    swim.at.copy(fish.group.position);
    swim.from = game.clock;
    sound.tone(320, { to: 900, seconds: 0.22, level: 0.07 });
  }
  function moveFish(t) {
    if (!fish.group.parent) return;
    fish.flap(t, swim.from < 0 ? 0.5 + 0.5 * Math.max(0, Math.sin(t * 1.3)) : 1);
    if (swim.from < 0) return;
    const k = (t - swim.from) / 1.05;
    const goal = { x: room.stand.x - 3.3, z: room.stand.z + 3.1 };
    const y = swim.at.y + 3.1 * k - (swim.at.y + 3.1) * k * k;
    fish.group.position.set(swim.at.x + (goal.x - swim.at.x) * k, y, swim.at.z + (goal.z - swim.at.z) * k);
    fish.group.rotation.set(-0.9 + 2.1 * k, Math.atan2(goal.x - swim.at.x, goal.z - swim.at.z), 0, 'YXZ');
    if (k < 1) return;
    fish.group.removeFromParent();
    game.splash.at(goal.x, goal.z, 0.8);
    sound.tone(900, { to: 180, seconds: 0.18, level: 0.06 });
  }

  /* ---------------------------------------------------------------- from step to step */

  async function welcome() {
    phase = 'welcome';
    bench.hide();
    look();
    you.feel('amazed', 4);
    await game.wait(1.1);
    await game.play(WELCOME, { before: {}, after: { open: () => {} } });
    release();
    you.wave(1.4);
    await game.wait(0.55);
    state.seen.welcome = true;
    choose();
  }
  function choose() {
    phase = 'dress';
    draw();
    look();
    hang();
    game.save();
    if (!state.seen.turned) {
      state.seen.turned = true;
      game.hint(game.phone ? 'Wisch über deine Figur, um sie zu drehen.' : 'Zieh an deiner Figur, um sie zu drehen.');
      game.wait(6.5).then(() => game.hint());
    }
  }
  async function ready() {
    const back = unpaid();
    for (const [place] of back) takeOff(place);
    if (back.length) await game.dress();
    tried = null;
    phase = 'name';
    face(0);
    if (!state.name) state.name = NAMES[Math.floor(Math.random() * NAMES.length)];
    side = 'a';
    draw();
    look();
    hang();
    you.hop(2);
    you.feel('happy', 3);
    sound.fanfare();
    tell(back.length ? SAYS.back : SAYS.name);
  }

  let speech = 0;
  /** The child tries out its voice. */
  function sayAloud(comment = false) {
    const [mine, hers] = VOICED[state.recipe.voice.timbre];
    const turn = (speech += 1);
    game.answer(mine).then(() => {
      if (comment && turn === speech) tell(hers);
      else if (turn === speech) talk.hush();
    });
  }
  let later = null;

  return {
    look,
    enter() {
      complete(state.recipe);
      for (const id of ['bolle', 'pixel', 'flora']) actors[id].figure.root.visible = false;
      // Here the tub belongs to the room. The other one comes along on the crossing.
      for (const one of [game.tub, game.boat.group]) one.visible = false;
      fluffi.figure.root.visible = true;
      avatar.root.visible = true;
      Object.assign(spin, { at: 0, to: 0, speed: 0 });
      // The faces look towards the camera, so the sun does too.
      stage.shineFrom([5, 25, 21]);
      talk.area = () => {
        // A bubble never covers the face of the child, only the air above it.
        const [right, bottom] = game.covered();
        const head = eye.project({ x: you.at.x, y: you.at.y + avatar.height + 0.02, z: you.at.z });
        const flat = stage.size[1] < 520;
        // On a flat screen it hangs between the buttons at the upper edge.
        return [
          flat ? 24 : 92,
          right,
          Math.max(bottom, head.h - Math.max(head.y, flat ? 140 : 200)),
          flat ? 158 : 0,
          74,
        ];
      };
      if (state.seen.welcome) choose();
      else {
        hide();
        welcome();
      }
    },
    leave() {
      bench.hide();
      stage.shineFrom();
      fish.group.removeFromParent();
      swim.from = -1;
      for (const [place] of unpaid()) takeOff(place);
      tried = null;
      phase = 'dress';
      hang();
      game.dress();
    },
    undone() {
      if (phase === 'welcome') return;
      game.dress();
      draw();
      look();
      hang();
      tell(SAYS.undo);
      sound.tone(520, { to: 390, seconds: 0.12, level: 0.05 });
    },
    move(t, dt) {
      room.move(t, game.calm ? 0.4 : game.wind);
      moveFish(t);
      flag?.userData.flutter(t, game.wind);
      const { keys } = game;
      if (keys.has('ArrowLeft')) spin.speed = -2.4;
      if (keys.has('ArrowRight')) spin.speed = 2.4;
      if (spin.speed) {
        spin.at += spin.speed * dt;
        spin.speed *= Math.exp(-4 * dt);
        if (Math.abs(spin.speed) < 0.05) spin.speed = 0;
        spin.to = null;
      } else if (spin.to !== null) spin.at += wrap(spin.to - spin.at) * ease(6, dt);
      if (phase === 'pattern' && turned() !== shown) {
        shown = turned();
        document.getElementById('code').innerHTML = codeNow();
      }
      const lens = stage.camera.position;
      const yaw = phase === 'welcome' ? Math.atan2(lens.x - you.at.x, lens.z - you.at.z) - 0.35 : eye.want.yaw;
      room.spool.rotation.y = spin.at + yaw;
      you.place(room.stand.x, room.stand.y, room.stand.z, yaw + spin.at);
      const hers = fluffi.figure.height;
      you.update(dt, {
        look: phase === 'welcome' ? { x: room.bath.x, y: room.bath.y + hers * 0.8, z: room.bath.z } : lens,
        wind: game.wind,
      });
      fluffi.at.copy(room.bath);
      const glance =
        phase === 'welcome'
          ? { x: you.at.x, y: you.at.y + avatar.height * 0.75, z: you.at.z }
          : talk.bubble?.id === 'fluffi' && Math.sin(t * 0.7) > 0.2
            ? lens
            : { x: you.at.x, y: you.at.y + avatar.height * 0.7, z: you.at.z };
      fluffi.update(dt, {
        look: glance,
        face: towards(room.bath, { x: (you.at.x + lens.x * 2) / 3, z: (you.at.z + lens.z * 2) / 3 }),
        wind: game.wind,
      });
    },
    drag(dx) {
      if (phase === 'welcome') return;
      spin.to = null;
      spin.speed = clamp(dx * 0.55, -7, 7);
      spin.at += dx * 0.006;
      game.hint();
    },
    tap(x, y) {
      const [mine, hers] = [you, fluffi].map((a) =>
        eye.project({ x: a.at.x, y: a.at.y + a.figure.height * 0.6, z: a.at.z }),
      );
      if (phase === 'welcome') return;
      const near = (p) => Math.hypot(p.x - x, p.y - y);
      if (near(hers) < near(mine) && near(hers) < 120) {
        fluffi.wave(1.4);
        fluffi.feel('happy', 2);
        tell(SAYS.poke, 'poke');
      } else if (near(mine) < 200) {
        you.hop(1);
        you.feel('happy', 1.6);
      }
    },
    slide(name, value) {
      const { recipe } = state;
      if (name === 'pattern') {
        // A code that was pasted in and can be read needs no further button.
        if (readCode(value)) sew(value);
        return;
      }
      if (name === 'name') {
        state.name = value.trim();
        clearTimeout(later);
        later = setTimeout(() => {
          game.save();
          if (state.name) tell(state.name.length > 9 ? SAYS.named[1] : SAYS.named[0], state.name);
        }, 900);
        return;
      }
      game.remember(name);
      if (name === 'size') {
        recipe.size = Number(value);
        look();
      } else {
        if (name === 'pitch') {
          const [low, high] = pitches(recipe.voice.timbre);
          recipe.voice.pitch = Math.round(low + (high - low) * value);
        } else recipe.voice.pace = Number(value);
        clearTimeout(later);
        later = setTimeout(() => sayAloud(), 260);
      }
      game.dress();
      game.save();
    },
    act(verb, a, b, c, live) {
      const { recipe } = state;
      const { wear } = recipe;
      if (phase === 'welcome') return;
      if (verb === 'tab') {
        tab = a;
        section = 0;
        side = 'a';
        face(part_().yaw);
        draw();
        look();
        sound.tone(660, { to: 760, seconds: 0.07, level: 0.035 });
        if (tab === 'laden') tell(SAYS.shop);
        if (part_().mood) you.feel(part_().mood, 4);
        return;
      }
      if (verb === 'section') {
        section = Number(a);
        side = 'a';
        face(part_().yaw);
        if (part_().mood) you.feel(part_().mood, 5);
        draw();
        look();
        return;
      }
      if (verb === 'side') {
        side = a;
        draw();
        return;
      }
      if (verb === 'speak') return sayAloud();
      if (verb === 'ready') return ready();
      if (verb === 'again') {
        phase = 'dress';
        choose();
        return;
      }
      if (verb === 'pattern') {
        phase = 'pattern';
        draw();
        look();
        tell(SAYS.pattern, 'pattern');
        sound.tone(660, { to: 760, seconds: 0.07, level: 0.035 });
        return;
      }
      if (verb === 'copy') return copy();
      if (verb === 'sew') {
        const text = document.getElementById('pattern').value;
        if (text.trim() && !sew(text)) {
          drawPattern(text, true);
          sound.tone(240, { to: 180, seconds: 0.14, level: 0.05 });
        }
        return;
      }
      if (verb === 'harbour') {
        state.name = state.name || NAMES[0];
        return game.dressed();
      }
      if (verb === 'buy') {
        const price = priceOf(a, b);
        if (!game.pay(-price)) {
          tell(SAYS.poor, 'poor');
          sound.tone(240, { to: 180, seconds: 0.14, level: 0.05 });
          return;
        }
        state.owned.push(`${a} ${b}`);
        game.save();
        [1, 1.25, 1.5].forEach((f, i) => sound.bell(659.3 * f, i * 0.09, 0.05));
        you.hop(2);
        you.feel('happy', 2.5);
        tell(SAYS.bought, 'bought');
        draw();
        return;
      }
      if (verb === 'fate') {
        game.remember();
        state.name = NAMES.filter((n) => n !== state.name)[Math.floor(Math.random() * (NAMES.length - 1))];
        draw();
        tell(SAYS.named[0], state.name);
        return;
      }

      game.remember(live ? `${verb} ${a} ${b}` : null);
      sound.tone(520 + Math.random() * 180, { to: 780, seconds: 0.08, level: 0.045 });
      if (verb === 'sign') {
        state.flag.sign = a;
        hang();
      } else if (verb === 'flag') {
        state.flag[a] = b;
        hang();
      } else if (verb === 'dice') {
        if (phase === 'name') {
          const pick = (list) => list[Math.floor(Math.random() * list.length)];
          const cloth = pick(COLOURS)[0];
          Object.assign(state.flag, {
            sign: pick(Object.keys(EMBLEMS)),
            a: cloth,
            b: pick(COLOURS.filter(([hex]) => hex !== cloth && contrast(hex, cloth) > 1.7))[0],
          });
          hang();
        } else {
          const next = complete(surprise());
          next.voice = recipe.voice;
          state.recipe = next;
          tried = null;
          face(0);
          you.hop(1);
          tell(SAYS.dice, 'dice');
        }
      } else if (verb === 'pick') {
        recipe[a] = { true: true, false: false }[b] ?? b;
        if (a === 'teeth') you.feel('happy', 4);
        remark(`${a} ${b}`, `${a} *`);
      } else if (verb === 'dye') {
        recipe.colours[a] = b;
        if (a === 'fur') remark('fur *');
        if (c !== 'live' && a === 'hair') recipe.colours.brows = undefined;
      } else if (verb === 'wear') {
        put(a, b);
        tried = null;
        you.feel('happy', 1.4);
        remark(`${a} ${b}`);
      } else if (verb === 'shop') {
        if (wear[a].kind === b) {
          takeOff(a);
          tried = null;
          face(0);
        } else {
          put(a, b);
          tried = [a, b];
          turnTo(a);
          you.feel('happy', 1.4);
          remark(`${a} ${b}`);
        }
        look();
      } else if (verb === 'cloth') {
        wear[a][b] = c;
        if (b === 'print') remark(`print ${c}`);
        else if (!live) remark(`dye ${COLOURS.find(([hex]) => hex === c)?.[1]}`);
      } else if (verb === 'timbre') {
        // The slider keeps its place, whatever range the new voice has.
        const k = share();
        recipe.voice.timbre = a;
        const [low, high] = pitches(a);
        recipe.voice.pitch = Math.round(low + (high - low) * k);
        sayAloud(true);
      }
      if (phase !== 'name') game.dress();
      // While a colour is being mixed the pot must stay where it is.
      if (live !== 'live' && c !== 'live') draw();
      game.save();
    },
    enterKey() {
      return false;
    },
  };
}

/** How far two colours are apart in brightness, by the rule for text on a page. */
function contrast(a, b) {
  const [x, y] = [a, b].map((hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl + 0.05;
  });
  return Math.max(x, y) / Math.min(x, y);
}
