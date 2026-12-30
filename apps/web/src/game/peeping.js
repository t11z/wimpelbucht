/*
 * Looking into the holes of an island that has any. It is dark in there, and one hears that there is somebody. Whoever
 * shines a light in sees who lives there: a little play that goes on with every press, and that can be seen from nowhere
 * else. The holes themselves are in land.js, and what goes on behind them in scene.js.
 */
import { beforeHole } from '@wimpelbucht/packs/scene';
import * as rules from '@wimpelbucht/rules/play';
import { Avatar } from '../avatar.js';
import { art } from '../packs/art.js';
import { toneOf } from '../packs/draw.js';
import { sceneOf } from '../packs/scene.js';
import { dressed } from '../voyage/choices.js';
import { caseOn, isOn, note, notesOn, saidIn } from './cases.js';
import { Flurry } from './flurry.js';
import { card } from './offers.js';
import { content, store } from './store.js';
import { isLight } from './uses.js';
import { strides } from './walk.js';
import { text } from './words.js';

/** One looks in from so far above, in radians. */
const PITCH = 0.07;
/** Somebody else's light is good enough if it is no further away than this. Metres. */
const CLOSE_BY = 2.6;
/** One beat of a tune, in seconds. */
const BEAT = 0.28;
/** A tune that has stayed in somebody's ear comes back so many times, the first time after so many seconds. */
const [TIMES, SOON] = [3, 7];
const DARK = { x: 0, y: -100, z: 0, r: 1 };
/** With whom one talks in there, for talk.js. */
const WHO = 'peep';

const BACK = { act: 'stop', label: 'Zurück', icon: 'door' };
const ASIDE = { ...BACK, plain: true, aside: true };

/** island: which one. land: how it looks, see land.js. solves(hole): whoever lives there has what somebody is looking for. */
export function peeping(game, { island: id, land, chapter, solves }) {
  const { eye, noise, shore, stage, state, talk } = game;
  const { you } = game.actors;
  const one = art.islands[id];
  const about = content.islands[id];
  const texts = text(about).peeps;
  const flurry = new Flurry(game.scene);

  const seen = () => store.self.seen.peeps?.[id] ?? [];
  /** What a hole has to say once all the others have been looked into. */
  const news = () => {
    const all = seen();
    const last = land.holes.all.find(({ id: name }) => texts[name].news && !all.includes(name));
    return last && land.holes.all.every((hole) => hole === last || all.includes(hole.id)) ? texts[last.id].news : null;
  };

  function hum(tune, level) {
    let at = 0;
    for (const [tone, beats] of tune) {
      noise.key(440 * 2 ** ((tone - 69) / 12), { at: at * BEAT, long: beats * BEAT * 0.9, level });
      at += beats;
    }
    return at * BEAT;
  }
  const SOUNDS = {
    ...noise,
    flap: () => noise.flap(true),
    creak: () => noise.creak(true),
    squeak: () => noise.squeak(true),
    hop: noise.jump,
    pop: () => noise.plop(2),
    thud: () => noise.pat(0),
    drip: () => noise.plop(4),
    bell: () => noise.slideBell(88),
    chime: () => [0, 1, 2].forEach((n) => noise.chime(n)),
    whoosh: () => noise.whoosh(0.8, true),
    tune: () => scene?.tune && hum(scene.tune, 0.05),
  };

  /* ---------------------------------------------------------------- in and out */

  /** What one looks at through the hole right now, or null. */
  let scene = null;
  /** Everything that has to be put back once one no longer looks in, whatever has happened in between. */
  function inside(next) {
    scene = next;
    const on = Boolean(next);
    for (const name of ['is-gazing', 'is-peeping']) document.body.classList.toggle(name, on);
    chapter().visible = !on;
    shore.open = !on;
    you.figure.root.visible = !on;
    stage.enter(next);
    if (!on) shore.lampsHome();
  }
  function out() {
    talk.people.delete(WHO);
    you.lean = 0;
    game.peeps = false;
    if (!scene) return;
    const gone = scene;
    inside(null);
    gone.remove();
  }
  /** The whole hole, and as large as there is room for it. */
  function through() {
    const [w, h] = stage.size;
    const flat = h < 520 && w > h;
    const { low } = game.room();
    eye.show(scene.rim, scene.middle, {
      yaw: 0,
      pitch: PITCH,
      margins: flat ? [12, 12, 12] : [w < 700 ? 84 : 26, w < 700 ? 12 : 28, w < 700 ? low : low - 20],
      beside: flat ? Math.min(330, w * 0.39) + 14 : 0,
      nearest: 1,
      pace: 3,
    });
  }

  /* ---------------------------------------------------------------- light */

  /** What shines and is within reach: { good } for something of one's own, or {} for the light of somebody close by. */
  function light() {
    const { hand, household } = game;
    const { reach } = store;
    if (hand.id && isLight(hand.id)) return { good: hand.id };
    if (household?.others.shines(you.at, CLOSE_BY)) return {};
    const good = Object.keys(content.goods).find((name) => isLight(name) && reach[name] > 0);
    return good ? { good } : null;
  }
  /** Takes it into the hand and lights it, if it is not burning yet. */
  async function kindle({ good }) {
    if (!good) return;
    const { hand } = game;
    if (hand.id !== good && !hand.take(good)) return;
    for (let n = 0; n < 60 && hand.shown !== good; n += 1) await game.wait(0);
    if (hand.shown === good && !hand.mine.on) hand.mine.use();
  }
  /** What to look for if there is nothing: what one gets on this island, or else whatever shines. */
  const wanted =
    about.trades.flatMap(({ gives }) => Object.keys(gives)).find(isLight) ?? Object.keys(content.goods).find(isLight);

  /* ---------------------------------------------------------------- one after the other */

  /** As long as it is dark one only hears somebody. Returns whether there is light at last. */
  async function dark(lines, { next, show }) {
    const { line } = scene.dark;
    let shown = null;
    for (;;) {
      const near = Boolean(light());
      if (near !== shown)
        show(
          card({
            words: lines[line],
            swap: near ? null : [{ [wanted]: 1 }],
            buttons: near
              ? [{ act: 'light', label: 'Hineinleuchten', icon: 'light', main: true }, ASIDE]
              : [{ ...BACK, main: true }],
          }),
        );
      shown = near;
      // Somebody with a light may come by at any time.
      const did = await next(0.7, ['light', 'stop']);
      if (!did) continue;
      if (did !== 'light') return false;
      const still = light();
      if (!still) continue;
      show('');
      await kindle(still);
      return true;
    }
  }
  /**
   * All that happens in the light, from the first beat to the last. hears(line): one of the lines is being said. Returns
   * whether one has seen the end of it.
   */
  async function plays(lines, { next, show }, hears = null) {
    const last = scene.beats.length - 1;
    for (let n = 0; n <= last; n += 1) {
      const { line, by } = scene.begin(n);
      const words = line ? lines[line] : '';
      hears?.(line);
      talk.hush();
      if (by) {
        talk.people.set(WHO, { ...talk.people.get(WHO), ...scene.speaker(by) });
        talk.say(WHO, words, { free: true, stays: true });
      }
      const again = { act: 'again', label: 'Noch mal', icon: 'again', plain: true, aside: true };
      show(
        card({
          words: by ? '' : words,
          buttons:
            n < last
              ? [{ act: 'next', label: 'Weiter', icon: 'next', main: true }, ASIDE]
              : [{ ...BACK, main: true }, again],
        }),
      );
      for (;;) {
        const did = await next(words ? 900 : scene.long, ['next', 'tap', 'stop', 'again']);
        if (did === 'again') {
          scene.again();
          scene.shine(1);
          n = -1;
          break;
        }
        if (did === 'stop' || (!did && words)) return n === last;
        // Whoever has read faster than it goes sees at once how it ends, and with the next press goes on.
        if (did && !(scene.done && talk.full)) {
          scene.finish();
          if (by) talk.complete();
          continue;
        }
        if (did) noise.page();
        break;
      }
    }
    return true;
  }

  /** What somebody is looking for, if whoever lives in this hole has it. */
  function lootOf(hole) {
    const { who, thing } = caseOn(id);
    return who === hole.id ? { tones: one.tones, ...one.things[one.cases.gone[thing]] } : null;
  }
  /** asks: one does not only look, one asks whoever lives there whether they have what has gone from the island. */
  async function peep(hole, { asks = false } = {}) {
    const { walk } = chapter();
    const lines = { ...texts[hole.id].lines, ...(asks ? saidIn(id, hole.id) : {}) };
    /** Those of the lines that say whether they have it. */
    const said = new Set();
    const [x, z] = beforeHole(hole.peep, hole.thing.hole);
    const place = land.spot([x, z]);
    const front = hole.turn + Math.PI;
    /** Past the ear of whoever looks in. */
    const near = () =>
      eye.stand(hole.at, { yaw: hole.turn + 0.55, pitch: 0.2, dist: 3, frame: [0, 0], pace: scene ? 4 : 2 });
    await chapter().play(
      () => (scene ? through() : near()),
      async (play) => {
        const { seconds, at } = strides([{ ...walk.at }, { ...place, y: walk.terrain.floorAt(place.x, place.z) }]);
        await walk.guide(Math.max(0.2, seconds), at);
        walk.turnTo = front;
        you.lean = 1;
        noise.swish();
        await game.wait(0.45);
        game.peeps = true;
        await game.dim(true);
        const { bark, edge, groove = edge, wall = bark } = one.ground.tones;
        const own = hole.peep.wall && toneOf(one, hole.peep.wall);
        const made = await sceneOf(game.scene, hole.scene.scene, {
          from: about.place,
          frame: hole.drawn,
          name: hole.text,
          tips: hole.peep.tips,
          bark: own
            ? { bark: own, groove: [own[1], own[1]] }
            : { bark: toneOf(one, wall), groove: toneOf(one, groove) },
          day: store.world.day,
          async you() {
            const figure = new Avatar();
            await figure.set(dressed(state.recipe));
            return figure;
          },
          sounds: (name) => SOUNDS[name]?.(),
          asked: asks ? { has: lootOf(hole) } : null,
        });
        if (!game.peeps) {
          // One has been taken somewhere else in the meantime, and nobody waits for this any more.
          made.remove();
          await new Promise(() => {});
        }
        inside(made);
        talk.people.set(WHO, { name: hole.text });
        through();
        eye.jump();
        await game.dim(false);
        const before = news();
        let done = false;
        // Whoever has come to ask does not listen at the door first.
        const lit = asks && light();
        if (lit) await kindle(lit);
        if (lit || (await dark(lines, play))) {
          scene.shine(1);
          done = await plays(lines, play, (line) => said.add(line));
        }
        play.show('');
        talk.hush();
        const { tune, catching } = scene;
        await game.dim(true);
        if (asks && said.size) {
          store.self.seen.asks = (store.self.seen.asks ?? 0) + 1;
          if (said.has('heard')) note(id, { asked: [...new Set([...notesOn(id).asked, hole.id])] });
          store.save();
        } else if (done) {
          const { self } = store;
          self.seen.peeps = { ...self.seen.peeps, [id]: [...new Set([...seen(), hole.id])] };
          store.save();
          if (catching) ear = { tune, left: TIMES, wait: SOON, notes: 0 };
        }
        out();
        refresh();
        game.stageTalk(null);
        walk.look(0, { now: true });
        await game.dim(false);
        if (!before && news()) game.hint(news(), 8);
      },
    );
    if (said.has('yes')) await solves(hole);
    else if (said.has('heard')) chapter().changed();
  }
  /** Is there a reason to ask whoever lives there? Whoever has said no has nothing more to say. */
  const suspects = content.islands[id].cases?.suspects ?? {};
  const isAsked = (hole) => hole in suspects && isOn(id) && !notesOn(id).asked.includes(hole);

  /* ---------------------------------------------------------------- what stays in one's ear */

  let ear = null;
  function hums(dt) {
    flurry.move(dt, game.wind);
    if (!ear) return;
    ear.wait -= dt;
    if (ear.wait > 0 || chapter().busy) return;
    if (!ear.notes) {
      ear.until = hum(ear.tune, 0.028);
      you.feel('happy', ear.until);
    }
    const { x, y, z } = you.at;
    flurry.burst('note', { x, y: y + 1.35, z }, { many: 1, wide: 0.3, up: 0.8, out: 0.5 });
    ear.notes += 1;
    ear.wait = 0.55;
    if (ear.notes * ear.wait < ear.until) return;
    ear.left -= 1;
    ear.notes = 0;
    ear.wait = 16 + 14 * Math.random();
    if (!ear.left) ear = null;
  }

  function refresh() {
    land.holes.refresh({
      phase: rules.phaseOf(content, store.world),
      day: store.world.day,
      seen: seen(),
      name: state.name,
    });
  }
  const spots = land.holes.all.map((hole) => {
    const [x, z] = beforeHole(hole.peep, hole.thing.hole);
    return {
      id: `${WHO} ${hole.id}`,
      ...land.spot([x, z]),
      r: 1.2,
      stop: 0.12,
      look: hole.at,
      top: hole.at.y,
      body: { x: hole.at.x, z: hole.at.z, y: hole.at.y - 0.4, r: 0.5, tall: 1.3 },
      offer() {
        const asks = isAsked(hole.id);
        const looks = { act: `${WHO}:${hole.id}`, label: 'Hineingucken', icon: 'scope', main: !asks };
        return {
          buttons: asks ? [{ act: `asks:${hole.id}`, label: 'Verhören', icon: 'talk', main: true }, looks] : [looks],
        };
      },
    };
  });
  let wait = 0;
  return {
    /** Does one look into a hole right now? Then everything on the island itself can rest. */
    get inside() {
      return Boolean(scene);
    },
    *things() {
      yield* spots;
    },
    DO: { [WHO]: (name) => peep(land.holes.of(name)), asks: (name) => peep(land.holes.of(name), { asks: true }) },
    refresh,
    leave() {
      out();
      ear = null;
      flurry.clear();
    },
    move(_, dt) {
      if (!scene) {
        const { x, y, z } = you.at;
        land.holes.move(dt, stage.camera.position, { x, y: y + 0.95, z });
        hums(dt);
        return;
      }
      const { make, every } = scene.dark;
      wait -= dt;
      if (make && scene.shining < 0.02 && wait <= 0) {
        SOUNDS[make]();
        wait = every;
      }
      scene.move(dt, stage.camera.position);
      stage.close();
      stage.shade();
      const burn = scene.lamps();
      for (let n = 0; n < 6; n += 1) {
        const lamp = burn[n] ?? DARK;
        shore.lamp(n, lamp, lamp.r);
      }
    },
  };
}
