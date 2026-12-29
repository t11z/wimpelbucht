/*
 * The feasts as one lives them: the stage on the beach, everybody who comes, the tune, and what happens when the
 * child joins in. What a feast takes hangs on the black board (panels.js). A part of the daily life on the bay.
 */
import * as rules from '@wimpelbucht/rules/play';
import { world } from '../kit.js';
import { heightAt, PLACES } from '../land.js';
import { CHILD, children } from './crowd.js';
import { feastPanel } from './panels.js';
import { around, STAGES, strike } from './stages.js';
import { content, ME, store } from './store.js';
import { SILENT } from './theirs.js';
import { Band } from './tunes.js';
import { count, inNights, nameOf, text } from './words.js';

/** From how far away one hears the band, and what happens there. */
const [EARSHOT, NEAR] = [24, 15];
/** Here there is a ribbon or a kite for every child, so it takes notice when one of them comes. */
const EACH = new Set(['blossom', 'kites']);
/** Nobody of the others joins in. */
const NOBODY = new Map();

/** chapter(): the bay, once it is there. */
export function feasting(game, chapter) {
  const { actors, eye, noise, sound, talk } = game;
  const { you } = actors;
  const band = new Band(sound);
  /** What stands on the beach: { id, key, … } from stages.js. */
  let stage = null;
  /** The feast that is ready, and whether it is on. */
  let now = null;
  let on = false;
  /** The child is on its way into the picture, or in it. drift: how the camera moves meanwhile. */
  let joins = false;
  let drift = 0;
  let here = false;
  /** It dances, flies its kite or lets a lantern go right now, and the pages of the others may show it. */
  let takesPart = false;
  /** What goes on there while only others join in, and who they are. */
  let shown = null;
  let mates = NOBODY;
  /** Whoever holds something, and let go of it in the next picture if nobody says so again. */
  const holding = new Map();

  const crowd = () => [...chapter().folk.here.values()].filter(({ plan }) => plan.habit === rules.FEAST);
  const actorOf = (who) => mates.get(who) ?? actors[who];
  /** Who has joined in already, as crowd.js calls them. */
  const joined = () => (now?.feast.joined ?? []).map((id) => (id === ME ? CHILD : id));
  function look() {
    const [w, h] = game.stage.size;
    const flat = h < 520;
    const { points, middle, yaws, pitch, nearest, drift: slow } = stage.view();
    const { walk } = chapter();
    const yaw = yaws.find((one) => !walk.hidden(middle, one, pitch, 9)) ?? yaws[0];
    eye.show([...points, ...around(you.at.x, you.at.y + 1.4, you.at.z, 0.35, 3)], middle, {
      yaw,
      pitch,
      margins: [flat ? 58 : 96, w < 700 ? 14 : 46, flat ? 16 : 40],
      nearest,
      pace: 2.2,
    });
    drift = slow;
  }

  async function celebrate() {
    if (!on || !stage) return;
    const { about } = now;
    const first = !now.feast.joined.includes(store.by);
    const { walk } = chapter();
    chapter().shut();
    joins = true;
    // Somebody may still stand at the place that is free.
    const { x, z } = stage.spot();
    if (Math.hypot(x - walk.at.x, z - walk.at.z) > 0.3) await walk.to(x, z, 0.12);
    // Whoever has thought better of it just walks on.
    if (chapter().busy || game.keys.size || walk.goal || !on) {
      joins = false;
      return;
    }
    // It must never fail because somebody stands in the way.
    if (Math.hypot(x - walk.at.x, z - walk.at.z) > 1.2) walk.put(x, z, stage.spot().face);
    let outcome = null;
    const mine = stage;
    await chapter().scene(first ? null : look, async () => {
      walk.turnTo = mine.spot().face;
      if (first) {
        chapter().face(about.host);
        await talk.say(about.host, text(about).begin, { mood: 'happy', feel: 3 });
        talk.hush();
        walk.turnTo = mine.spot().face;
        game.stageTalk(look);
      }
      shown = null;
      takesPart = true;
      await mine.run({
        wait: game.wait,
        word: (say, at) => game.hud.word(say, at),
        noise,
        sound,
        crowd: crowd(),
        own: true,
        kids: () => mates,
      });
      drift = 0;
      if (first) {
        outcome = chapter().attempt({ do: 'celebrate' });
        sound.fanfare();
        chapter().gained(outcome, { x: you.at.x, y: you.at.y + 1.7, z: you.at.z });
      } else noise.star();
      for (const { actor } of [...crowd(), { actor: you }]) {
        actor.feel('happy', 3.5);
        actor.hop(2);
      }
      await game.wait(1.9);
      mine.end();
      takesPart = false;
      walk.speed = 0;
      if (!first) return;
      chapter().face(about.host);
      await talk.say(about.host, text(about).end, { mood: 'happy', feel: 3 });
      talk.hush();
    });
    mine.end();
    takesPart = false;
    joins = false;
    feast.refresh();
    if (outcome?.ok)
      game.hint(
        `Im Lager liegt jetzt ${count(Object.keys(about.gift)[0], 1)}. Mit dem Zaun oben neben den Sternen findet er einen Platz.`,
        8,
      );
  }

  /** One of the others joins in, and the own child looks on, from wherever it is. */
  async function show() {
    const mine = { stage };
    shown = mine;
    const close = () => here && Math.hypot(you.at.x - mine.stage.place.x, you.at.z - mine.stage.place.z) < NEAR;
    const goesOn = () => shown === mine && stage === mine.stage && on;
    const wait = async (seconds) => {
      await game.wait(seconds);
      if (!goesOn()) throw mine;
    };
    const quiet = (what) => new Proxy(what, { get: (all, name) => (close() ? all[name].bind(all) : SILENT[name]) });
    try {
      await stage.run({
        wait,
        word: (say, at) => close() && game.hud.word(say, at),
        noise: quiet(noise),
        sound: quiet(sound),
        crowd: crowd(),
        own: false,
        kids: () => mates,
      });
      for (const { actor } of crowd()) {
        actor.feel('happy', 3.5);
        actor.hop(2);
      }
    } catch (over) {
      if (over !== mine) throw over;
    }
    if (shown === mine) shown = null;
    feast.refresh();
  }

  /** Brings something for the feast. Whoever has brought the last of it hears what comes next. */
  function bring(order, good, much = 1) {
    const { about } = rules.feastNow(content, store.world);
    const { board } = PLACES;
    const outcome = chapter().hand(
      { do: 'prepare', order, good, count: Number(much) },
      () => ({ x: board.x, y: heightAt(board.x, board.z) + 0.9, z: board.z }),
      { last: noise.put },
    );
    if (!outcome.ok || !outcome.news.some(({ what }) => what === 'ready')) return;
    chapter().shut();
    noise.star();
    game.hint(`${nameOf(about.host)}: „${text(about).ready}“`, 9);
  }

  const feast = {
    DO: {
      feast: () => chapter().open(feastPanel),
      bring,
      celebrate,
    },
    enter: () => (here = true),
    leave() {
      here = false;
      game.weather.later = 0;
      band.play(null, 0);
    },
    *things() {
      if (!stage || joins) return;
      const { about, feast } = now;
      const { x, z, r, stop, tall, wide } = stage.place;
      const joined = feast.joined.includes(store.by);
      yield {
        id: 'feast',
        x,
        z,
        r,
        stop,
        look: true,
        lead: on ? (joined ? 0.25 : 1) : 0.4,
        body: { x, z, r: wide, tall },
        offer() {
          const { name, ready } = text(about);
          if (!on)
            return { title: `${name}: ${inNights(rules.nightsToFeast(content, store.world))}`, words: `„${ready}“` };
          if (joined) return { buttons: [{ act: 'celebrate', label: 'Noch einmal', icon: 'feast', asks: true }] };
          return { title: name, buttons: [{ act: 'celebrate', label: 'Mitfeiern', icon: 'feast', main: true }] };
        },
      };
    },
    refresh() {
      const next = rules.feastNow(content, store.world);
      now = next?.stage === 'ready' && STAGES[next.about.id] ? next : null;
      on = Boolean(now) && Boolean(rules.feastOn(content, store.world));
      const colours = now ? rules.coloursOf(content, now.feast) : [];
      const each = now && EACH.has(now.about.id) ? children().join() : '';
      const key = now ? `${now.about.id} ${store.world.seed} ${colours.join()} ${each}` : null;
      if (stage?.key === key) return;
      // Whoever comes in the middle of it gets one when it is over.
      if (now && now.about.id === stage?.id && (joins || shown)) return;
      if (stage) strike(stage);
      stage = null;
      if (!now) return;
      stage = STAGES[now.about.id]({ game, colours });
      Object.assign(stage, { key, id: now.about.id });
      stage.begin(joined());
      game.shore.land.add(stage.group);
    },
    /** The light it gives, if it gives one. */
    get lamp() {
      return on ? (stage?.lamp ?? null) : null;
    },
    get solid() {
      return stage?.solid ?? [];
    },
    /** For the pages of the others. */
    get takesPart() {
      return takesPart;
    },
    /** Where one of the others is while it joins in, if that goes by what one sees here. */
    led: (who) => (on && stage?.led?.(who)) || null,
    move(t, dt) {
      const before = mates.size;
      mates = (on && game.household?.others?.feasting()) || NOBODY;
      if (mates.size && !before && !joins && !shown) show();
      const near = Math.max(
        0,
        1 - Math.hypot(you.at.x - (stage?.place.x ?? 1e3), you.at.z - (stage?.place.z ?? 1e3)) / EARSHOT,
      );
      const { busy } = chapter();
      game.weather.later = on ? (stage?.later ?? 0) : 0;
      band.play(on && here ? stage?.id : null, near ** 0.7 * (busy === 'talk' && !drift ? 0.45 : 1));
      for (const who of holding.keys()) holding.set(who, false);
      if (stage) {
        const { folk, walk } = chapter();
        const { lamp } = stage;
        const still =
          on &&
          crowd().some((one) => {
            if (one.track) return true;
            if (!one.plan.places[0].orbit) return false;
            // Nobody dances into somebody, and nobody dances on while one talks to them.
            const [u, v] = [you.at.x - one.x, you.at.z - one.z];
            return !drift && Math.hypot(u, v) < 1.05 && u * Math.sin(one.face) + v * Math.cos(one.face) > -0.25;
          });
        stage.move(t, dt, {
          on,
          folk,
          kids: mates,
          blocked: still || (joins && !drift) || (busy === 'talk' && !drift),
          dusk: game.shore.dusk,
          wind: game.wind,
          child: walk,
          holding: (who) => holding.set(who, true),
        });
        if (on && lamp) {
          const light = world.uLamps.value[2];
          if (light.x === lamp.x && light.z === lamp.z) light.w = lamp.reach;
        }
        if (drift) eye.want.yaw += drift * dt;
      }
      for (const [who, holds] of holding) {
        const actor = actorOf(who) ?? game.household?.others?.actorOf(who);
        if (actor) actor.give = holds ? 0.94 : 0;
        if (!holds) holding.delete(who);
      }
    },
  };
  game.feast = feast;
  return feast;
}
