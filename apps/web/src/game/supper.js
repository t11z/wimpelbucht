/*
 * The board at the evening fire. Whoever has cooked something may put it there, everybody who sits around the fire
 * gets a bowl of it, and somebody gives a recipe away in return. A part of the daily life on the bay.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { towards } from '../actors.js';
import { Kit, limb, OPEN, turned } from '../kit.js';
import { heightAt } from '../land.js';
import { recipe, small } from './cooking.js';
import { board as plank, WOOD } from './goods.js';
import { FIRE, seatOf } from './hearth.js';
import { head, tiles } from './panels.js';
import { Steam } from './steam.js';
import { content, homeNow, store } from './store.js';
import { text } from './words.js';

/** In the west, where nobody sits because of the view, and at one of its ends whoever puts something there. */
const BOARD = { x: FIRE.x - 1.1, z: FIRE.z + 0.12, turn: 1.6 };
const ENDS = [
  { x: FIRE.x - 0.95, z: FIRE.z - 0.8 },
  { x: FIRE.x - 1.0, z: FIRE.z + 0.98 },
];
/** On a flat stone at each end, so that no sand gets into the soup. */
const HIGH = 0.17;
const [BOWL, SOUP, STONE] = [
  ['#C98A52', '#A56B3A', 0.2],
  ['#FFF0CC', '#F0D79A', 0.4],
  ['#A9ADD0', '#868AB8'],
];

const at = (x, z) => new THREE.Vector3(x, heightAt(x, z), z);
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
/** What somebody says who has a bowl of it and no recipe left to tell. */
const REMARKS = [
  'Ich nehme noch eine Schüssel. Nur damit nichts übrig bleibt.',
  'Am Feuer schmeckt alles nach Abenteuer. Und ein bisschen nach Rauch.',
  'Wer kocht, muss nicht abwaschen. Das ist ein altes Gesetz. Es gilt seit eben.',
  'Psst. Beim Essen hört man das Meer besser. Es schmatzt auch.',
];
const cooked = () =>
  Object.fromEntries(content.kitchen.dishes.map(({ id }) => [id, store.reach[id] ?? 0]).filter(([, n]) => n > 0));
const nameOfDish = (id) => text(rules.dishCalled(content, id)).name;

/** hearth: the fire. chapter(): the bay, once it is there. */
export function suppers(game, hearth, chapter) {
  const { actors, noise, talk, eye } = game;
  const { you } = actors;
  const table = new THREE.Group();
  table.position.copy(at(BOARD.x, BOARD.z));
  table.rotation.y = BOARD.turn;
  const kit = new Kit();
  kit.add(plank(1.02, 0.06, 0.4, 0.016), WOOD[0], { p: [0, HIGH - 0.03, 0] });
  for (const s of [-1, 1])
    kit.add(
      turned(
        [
          [0.001, -0.06],
          [0.15, -0.04],
          [0.17, 0.05],
          [0.12, HIGH - 0.06],
          [0.001, HIGH - 0.06],
        ],
        12,
      ),
      STONE,
      { p: [s * 0.32, 0, 0], r: [0, s * 40, 0], s: [1, 1, 0.9] },
    );
  table.add(kit.mesh([0, 0, 0], OPEN));
  const steam = new Steam(6);
  steam.group.position.y = HIGH + 0.24;
  table.add(steam.group);
  game.shore.land.add(table);
  /** What stands on the board: { id, mesh, k }. */
  let served = null;
  /** Everybody's bowl: { mesh, k }. */
  const bowls = new Map();
  /** Those who are waiting for theirs, while it is being handed around. */
  let waits = null;

  function bowl(who) {
    if (!bowls.has(who)) {
      const one = new Kit();
      one
        .add(
          turned(
            [
              [0.001, 0],
              [0.06, 0],
              [0.075, 0.012],
              [0.118, 0.07],
              [0.124, 0.076],
              [0.112, 0.074],
              [0.1, 0.06],
              [0.001, 0.056],
            ],
            20,
          ),
          BOWL,
        )
        .add(
          turned(
            [
              [0.104, 0.06],
              [0.001, 0.064],
            ].reverse(),
            20,
          ),
          SOUP,
        );
      one.add(limb([0.03, 0.06, 0], [0.17, 0.125, 0.03], 0.012, 0.009, 6), WOOD[2]);
      const mesh = one.mesh([0, 0, 0], OPEN);
      game.shore.land.add(mesh);
      bowls.set(who, { mesh, k: 0 });
    }
    const { mesh } = bowls.get(who);
    const { x, z, face, seat } = seatOf(who);
    // On the knees, where a warm bowl belongs.
    mesh.position.copy(at(x + 0.33 * Math.sin(face), z + 0.33 * Math.cos(face)));
    mesh.position.y = heightAt(x, z) + seat + 0.17;
    mesh.rotation.y = face;
    return bowls.get(who);
  }
  /** Who sits at the fire right now, with a place of one's own. */
  const seated = () =>
    [...chapter().folk.here.entries()]
      .filter(([who, { plan, track }]) => plan.habit === 'fire' && !track && seatOf(who))
      .map(([who]) => who);

  function look() {
    const ring = ({ x, z }, r, y) =>
      [0, 1, 2, 3, 4].map((n) => [x + r * Math.sin(n * 1.257), heightAt(x, z) + y, z + r * Math.cos(n * 1.257)]);
    const heads = seated().flatMap((who) => ring(actors[who].at, 0.4, 1.15));
    const [w, h] = game.stage.size;
    const middle = at(FIRE.x - 0.3, FIRE.z);
    middle.y += 0.7;
    eye.show([...ring(BOARD, 0.6, 0), ...ring(you.at, 0.45, 1.35), ...heads], middle, {
      yaw: -1.42,
      pitch: 0.36,
      margins: [h < 520 ? 60 : 110, w < 700 ? 18 : 50, h < 520 ? 24 : 70],
      nearest: 4.6,
      pace: 2.6,
    });
  }
  /** The end of the board that is nearer. */
  const nearer = () => {
    const [far, close] = ENDS.map(({ x, z }) => Math.hypot(x - you.at.x, z - you.at.z));
    return ENDS[far < close ? 0 : 1];
  };
  const panel = () => ({
    view: 'supper',
    body: `${head('Etwas fürs Feuer', 'Alle, die hier sitzen, bekommen eine Schüssel davon.')}${tiles(cooked(), 'serve')}`,
  });

  async function serve(good) {
    const { walk } = chapter();
    const why = store.why({ do: 'serve', good });
    if (why) {
      chapter().attempt({ do: 'serve', good });
      return;
    }
    chapter().shut();
    const { x, z } = nearer();
    await walk.to(x, z, 0.2);
    // Whoever has thought better of it and walks away takes the food along.
    if (chapter().busy || game.keys.size || Math.hypot(BOARD.x - walk.at.x, BOARD.z - walk.at.z) > 1.9) return;
    let told = null;
    await chapter().scene(look, async () => {
      walk.turnTo = towards(you.at, table.position);
      waits = new Set(rules.guestsAtFire(content, store.world));
      await game.wait(0.7);
      const outcome = chapter().attempt({ do: 'serve', good }, noise.put);
      if (!outcome.ok) {
        waits = null;
        return;
      }
      const { glad, recipe: id, teller } = outcome.news.find(({ what }) => what === 'meal');
      await game.wait(0.9);
      for (const who of seated()) {
        waits?.delete(who);
        noise.tick();
        actors[who].feel('happy', 4);
        await game.wait(0.24);
      }
      waits = null;
      await game.wait(0.6);
      chapter().gained(outcome, { x: table.position.x, y: table.position.y + 0.9, z: table.position.z });
      for (const who of glad.slice(0, 2)) {
        chapter().face(who);
        await talk.say(who, text(homeNow(who)).loved[good], { mood: 'amazed', feel: 3 });
      }
      if (id || !glad.length) {
        chapter().face(teller);
        const { of } = rules.dishCalled(content, id) ?? {};
        await talk.say(
          teller,
          id
            ? `Dafür bekommst du ein Rezept: ${nameOfDish(id)}. In den Topf: ${recipe(of)}.`
            : REMARKS[store.world.day % REMARKS.length],
          { mood: 'happy', feel: 3 },
        );
      }
      talk.hush();
      told = id;
    });
    if (told) game.hint(`${nameOfDish(told)} steht jetzt als Rezept in deinem Kochbuch.`, 6);
  }

  return {
    DO: {
      supper: () => chapter().open(panel),
      serve,
    },
    *things() {
      if (!hearth.hosts) return;
      yield {
        id: 'supper',
        ...nearer(),
        r: 1.5,
        stop: 0.25,
        lead: store.home.pot || !Object.keys(cooked()).length ? 0 : 0.6,
        body: { x: BOARD.x, z: BOARD.z, r: 0.55, tall: 0.7 },
        offer() {
          const { pot } = store.home;
          if (pot) return { words: `Heute gibt es: ${nameOfDish(pot)}.` };
          if (!Object.keys(cooked()).length) return { words: 'Auf dem Brett ist noch Platz für etwas Gekochtes.' };
          return {
            words: 'Auf dem Brett ist noch Platz.',
            buttons: [{ act: 'supper', label: 'Etwas hinstellen', icon: 'pot', main: true }],
          };
        },
      };
    },
    refresh() {
      const { pot } = store.home;
      table.visible = hearth.hosts;
      const id = hearth.hosts ? pot : null;
      if (served?.id !== id) {
        served?.mesh.removeFromParent();
        served = id ? { id, mesh: small(id, 0.46, 0), k: 0 } : null;
        if (served) table.add(served.mesh);
      }
    },
    get solid() {
      // Between the board and the water there is no room for anybody either.
      return hearth.hosts
        ? [
            { x: BOARD.x, z: BOARD.z, r: 0.3 },
            { x: BOARD.x - 0.42, z: BOARD.z, r: 0.34 },
          ]
        : [];
    },
    move(t, dt) {
      steam.group.visible = Boolean(served);
      if (served) {
        served.k = Math.min(1, served.k + dt * 1.9);
        const { k, mesh } = served;
        mesh.scale.setScalar(Math.max(0.02, back(Math.min(1, k * 1.6))));
        mesh.position.y = HIGH + (k < 1 ? 0.55 * (1 - k) ** 2 : 0);
        steam.move(t, game.wind, 0.35);
      }
      if (!served && !bowls.size) return;
      const has = served ? seated().filter((who) => !waits?.has(who)) : [];
      for (const who of has) bowl(who);
      for (const [who, one] of bowls) {
        one.k = Math.max(0, Math.min(1, one.k + (has.includes(who) ? dt : -dt) * 3.4));
        one.mesh.visible = one.k > 0;
        one.mesh.scale.setScalar(Math.max(0.01, back(one.k)));
      }
    },
  };
}
