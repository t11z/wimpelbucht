/*
 * The case of the day, for somebody who walks about on the island. Something has gone, and nobody has to care. Whoever does
 * reads the traces, looks at the board with those who may have it, and asks them in their holes, see peeping.js. Who it was
 * is up to the rules, what one has found out so far is in cases.js, and what all of it looks like in land.js.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { towards, wrap } from '../actors.js';
import { SHARED } from '../kit.js';
import { art } from '../packs/art.js';
import { body } from '../packs/draw.js';
import { calledBy, caseOn, note, notesOn, readsAs } from './cases.js';
import { seen } from './drawn.js';
import { WAYS } from './held.js';
import { card } from './offers.js';
import { casePanel } from './panels.js';
import { content, store } from './store.js';
import { inFront, strides } from './walk.js';
import { text, toWhom } from './words.js';

const TAU = Math.PI * 2;
/** Whoever has just come has so many seconds for themselves before they hear that something has gone. */
const QUIET = 3;
/** From where one sees two people who meet: so far around from their front, the best way first. */
const SIDES = [0.8, -0.8, 1.15, -1.15, 0.45, -0.45];
/** Whoever reads a trace kneels beside it, so far around from its front, the best way first, and does not hide it. */
const ASIDE = [1.05, -1.05, 0.75, -0.75, 0.5, -0.5];
const CLOSE = 0.98;
/** One looks at it from the front then, or past whatever stands there: so far away from whoever kneels. And from how high up. */
const [FRONTS, STEEP] = [[0.3, 0, 0.6, -0.3, 0.9, 1.3], 0.6];
/** Whoever reads the board does not stand in front of it: so far to its right, or to its left, and so far away from it. */
const [BESIDE, OUT] = [[-1.7, 1.7, -1.45, 1.45], 1];
/** How large something is that one holds up. Metres. */
const LARGE = 0.44;
/** How far away whoever comes for it stands, the best place first, and how much further up or down. Metres. */
const [NEAR, STEP] = [[1.35, 1.6, 1.1], 0.75];
/** So close to each other nobody has room. Metres. */
const ELBOWS = 0.6;

/** island: which one. land: how it looks, see land.js. chapter(): where one walks about. */
export function sleuth(game, { island: id, land, chapter }) {
  const { eye, noise, sound, stage, talk } = game;
  const { you } = game.actors;
  const { cases, things, tones } = art.islands[id];
  const { peeps } = text(content.islands[id]);
  if (!cases) return {};
  const place = land.place(cases.board);
  let quiet = 0;
  /** What has been said about the case at the top of the screen, as long as nobody has looked into it. */
  let hint = null;

  /** Something new has been noted down. What hangs on the board and what one is looking for change with it. */
  function notes(more) {
    note(id, more);
    chapter().changed();
  }
  /** Whoever looks into it no longer has to be told. */
  function heard() {
    if (hint && document.getElementById('hint').textContent === hint) game.hint();
    hint = null;
  }
  /** While there is something to look at, the words stand beside it on flat screens. */
  const reading = (on) => document.body.classList.toggle('is-reading', on);

  /* ---------------------------------------------------------------- where one looks */

  /** Room for the card, and on small screens beside it. */
  function framed(more) {
    const [w, h] = stage.size;
    const { beside, low } = game.room();
    return { margins: [h < 520 ? 24 : w < 700 ? 90 : 70, w < 700 ? 14 : 50, low], beside, pace: 3, ...more };
  }
  /** Everybody else who stands around, but for this one. */
  const others = (but = null) =>
    chapter()
      .crowd()
      .filter((one) => one !== but);
  const isTaken = ({ x, z }, crowd) => crowd.some(({ at }) => Math.hypot(at.x - x, at.z - z) < ELBOWS);
  /**
   * The side from which nothing and nobody stands in the way, and rather one not far from where one looks from already.
   * also: what else one would like to see from there.
   */
  function sideOf(at, front, pitch, dist, { sides = SIDES, near = 0.3, crowd = others(), also = [] } = {}) {
    const { walk } = chapter();
    return sides
      .map((side, n) => {
        const yaw = front + side;
        const hidden = walk.hidden(at, yaw, pitch, dist) ? 4 : 0;
        const missed = also.filter((one) => walk.hidden(one, yaw, pitch, dist)).length;
        const turned = Math.abs(wrap(yaw - eye.now.yaw)) * near;
        return [hidden + missed + inFront([{ at }], at, yaw, dist, crowd) + n * 0.1 + turned, yaw];
      })
      .sort(([a], [b]) => a - b)[0][1];
  }
  const kneeling = new WeakMap();
  /** Where one kneels to read a trace: on its right, on its left, where the sign is, or in front of it if it is narrow there. */
  function kneels(clue, crowd = others()) {
    if (!kneeling.has(clue)) {
      const { terrain } = land;
      const { at, turn, stand } = clue;
      const beside = ASIDE.map((aside) => {
        const angle = turn + aside;
        return { x: at.x + CLOSE * Math.sin(angle), z: at.z + CLOSE * Math.cos(angle), side: Math.sign(aside) };
      });
      const fits = (p) => terrain.free(p.x, p.z, 0.36) && terrain.clear(stand, p, 0.2);
      kneeling.set(clue, [...beside.filter(fits), { ...stand, side: 0 }]);
    }
    // Two who read the same one kneel on both sides of it.
    const all = kneeling.get(clue);
    return all.find((p) => !isTaken(p, crowd)) ?? all[0];
  }
  function over({ at, y, turn }, { x, z, side }) {
    const [w, h] = stage.size;
    const middle = new THREE.Vector3(at.x, y + 0.2, at.z);
    const round = Array.from({ length: 6 }, (_, n) => (n * TAU) / 6);
    const sign = new THREE.Vector3(at.x - 0.8 * Math.cos(turn), y + 0.5, at.z + 0.8 * Math.sin(turn));
    const points = [
      ...round.map((a) => [at.x + 0.6 * Math.sin(a), y, at.z + 0.6 * Math.cos(a)]),
      // The sign, and whoever reads, as far as there is room for them.
      sign.toArray(),
      ...(w > h ? [[x, y + 1, z]] : []),
    ];
    const sides = side ? FRONTS.map((one) => -side * one) : SIDES;
    const yaw = sideOf(middle, turn, STEEP, 4, { sides, near: 0.05, also: [sign] });
    return () => eye.show(points, middle, framed({ yaw, pitch: STEEP, nearest: 2 }));
  }
  /** All that hangs on the board, as large as there is room for it. */
  function atBoard() {
    const [, h] = stage.size;
    const all = [cases.board.sheet, ...cases.board.pictures].map(({ at, turn = 0, size: [wide, high] }) => {
      const { x, y, z } = land.point(at);
      const angle = (turn * Math.PI) / 180;
      return { x, y, z, u: (Math.cos(angle) * wide) / 2, w: (-Math.sin(angle) * wide) / 2, v: high / 2 };
    });
    const middle = new THREE.Vector3();
    for (const { x, y, z } of all) middle.add({ x: x / all.length, y: y / all.length, z: z / all.length });
    const points = all.flatMap(({ x, y, z, u, v, w }) => [
      [x - u, y - v, z - w],
      [x + u, y - v, z + w],
      [x - u, y + v, z - w],
      [x + u, y + v, z + w],
    ]);
    eye.show(points, middle, {
      yaw: ((cases.board.sheet.turn ?? 0) * Math.PI) / 180 + 0.22,
      pitch: 0.12,
      margins: h < 520 ? [20, 20, 20] : [90, 34, 40],
      nearest: 1.2,
      pace: 2.4,
    });
  }

  /* ---------------------------------------------------------------- the traces and the board */

  async function read(n) {
    const today = caseOn(id);
    const clue = land.clues.all[n];
    if (!today || !clue) return;
    const { walk } = chapter();
    const there = kneels(clue);
    const { x, z } = there;
    let then = null;
    heard();
    reading(true);
    await chapter().play(over(clue, there), async ({ next, show }) => {
      const { seconds, at } = strides([{ ...walk.at }, { x, z, y: walk.terrain.floorAt(x, z) }]);
      await walk.guide(Math.max(0.2, seconds), at);
      walk.turnTo = towards({ x, z }, clue.at);
      Object.assign(you, { crouch: 1, lean: 0.55 });
      noise.step();
      await game.wait(0.45);
      const { found } = notesOn(id);
      if (!found.includes(n)) {
        noise.pin();
        notes({ found: [...found, n].sort(), told: true });
      } else noise.page();
      const all = notesOn(id).found.length === today.traces.length;
      const board = { act: 'cases', label: 'Steckbriefe', icon: 'list' };
      const on = { act: 'stop', label: 'Weiter', icon: 'next' };
      show(
        card({
          title: `Spur ${n + 1}, Zettel von ${toWhom(today.about.by)}`,
          words: readsAs(today, n),
          // Whoever has read them all wants to know who fits.
          buttons: all
            ? [
                { ...board, main: true },
                { ...on, plain: true },
              ]
            : [
                { ...on, main: true },
                { ...board, plain: true },
              ],
        }),
      );
      then = await next(900, ['stop', 'tap', 'cases']);
      show('');
      Object.assign(you, { crouch: 0, lean: 0 });
    });
    reading(false);
    if (then === 'cases') opens();
  }
  /** What one knows by now, as a notebook that one has with one everywhere. */
  function opens() {
    heard();
    chapter().open(() => casePanel(id));
    if (!notesOn(id).read) notes({ read: true, told: true });
  }
  /** A step to the side, out of the picture. False if one goes somewhere else instead. */
  async function stepsAside() {
    const { walk } = chapter();
    const { at, turn = 0 } = cases.board.sheet;
    const { x, z } = land.spot([at[0], at[2]]);
    const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
    const there = BESIDE.map((right) => ({ x: x + right * c + OUT * s, z: z - right * s + OUT * c })).find(
      (p) => walk.terrain.free(p.x, p.z) && walk.terrain.clear(walk.at, p),
    );
    if (!there) return true;
    const way = strides([{ ...walk.at }, { ...there, y: walk.terrain.floorAt(there.x, there.z) }]);
    const ok = await walk.guide(Math.max(0.2, way.seconds), way.at);
    if (ok) walk.turnTo = towards(there, { x, z });
    return ok;
  }
  /** Reads on the board what has gone and who may have it. */
  async function reads() {
    if (!caseOn(id)) return;
    noise.page();
    game.stageTalk(atBoard);
    if (!(await stepsAside())) {
      game.stageTalk(null);
      return;
    }
    opens();
    game.stageTalk(atBoard);
  }

  /* ---------------------------------------------------------------- how it ends */

  /** A place for whoever comes, on the same stretch of the stairs, with nothing in between. */
  function besides() {
    const { terrain } = chapter().walk;
    const crowd = others();
    const high = terrain.floorAt(you.at.x, you.at.z);
    const all = NEAR.flatMap((far, i) =>
      Array.from({ length: 16 }, (_, n) => {
        const [x, z] = [you.at.x + far * Math.sin((n * TAU) / 16), you.at.z + far * Math.cos((n * TAU) / 16)];
        const step = Math.abs(terrain.floorAt(x, z) - high);
        return { x, z, step, cost: i * 0.3 + step + (isTaken({ x, z }, crowd) ? 2 : 0) };
      }),
    ).filter(({ x, z, step }) => step < STEP && terrain.free(x, z, 0.4) && terrain.clear(you.at, { x, z }, 0.2));
    return all.sort((a, b) => a.cost - b.cost)[0] ?? null;
  }
  /**
   * Whoever had it has given it back. One holds it up, and whoever looks after the board comes for it, if they are on the
   * island at all. hole: where it was, see land.js.
   */
  async function solves(hole) {
    const { about, texts, thing } = caseOn(id);
    const { by } = about;
    // Whoever has asked nobody else before is a born detective.
    const first = !notesOn(id).asked.length;
    const outcome = chapter().attempt({ do: 'solve', who: hole.id });
    if (!outcome.ok) return;
    const { solved, rank } = outcome.news.find(({ what }) => what === 'solved');
    const { walk, folk, flights } = chapter();
    const there = rules.whereabouts(content, store.world, by);
    const spot = there?.island === id && !['away', 'along'].includes(there.place) ? besides() : null;

    const found = body({ tones, ...things[cases.gone[thing]] }, { material: SHARED }).group;
    const box = new THREE.Box3().setFromObject(found);
    const size = LARGE / Math.max(...box.getSize(new THREE.Vector3()));
    /** What one holds up is above one's head, with both arms out so that it does not fall. */
    const above = () => ({ x: you.at.x, y: you.at.y + you.figure.height + 0.03 - box.min.y * size, z: you.at.z });
    const out = hole.turn;
    const middle = () => new THREE.Vector3(you.at.x, you.at.y + 1, you.at.z);
    const yaw = sideOf(middle(), out, 0.2, 5, { crowd: others(folk.here.get(by)?.actor) });
    const near = () => {
      const { x, y, z } = you.at;
      const points = [
        [x - 0.7, y, z - 0.7],
        [x + 0.7, y, z + 0.7],
        [x, y + 2.1, z],
      ];
      eye.show(points, middle(), framed({ yaw, pitch: 0.16, nearest: 4.2 }));
    };
    await chapter().play(near, async ({ next, show, each }) => {
      walk.turnTo = yaw;
      found.scale.setScalar(0.01);
      game.scene.add(found);
      let t = 0;
      const holds = each((_, dt) => {
        t += dt;
        const { x, y, z } = above();
        found.position.set(x, y, z);
        found.rotation.y = you.turn;
        found.scale.setScalar(size * Math.min(1, 0.05 + t * 4));
        you.arms = WAYS.head;
      });
      noise.star();
      you.feel('happy', 8);
      you.hop(2);
      // Beside whoever holds it up, so that nothing hides it.
      chapter().gained(outcome, {
        x: you.at.x + 0.85 * Math.cos(yaw),
        y: you.at.y + 1.3,
        z: you.at.z - 0.85 * Math.sin(yaw),
      });
      game.hint(`Wieder da: ${texts.things[thing].name}.`, 6);
      await Promise.all([
        game.wait(1.9),
        spot && folk.summon(by, { x: spot.x, z: spot.z, face: towards(spot, you.at) }),
      ]);
      const { closed } = texts.suspects[hole.id];
      if (spot) {
        const actor = chapter().face(by);
        await game.wait(0.5);
        holds();
        found.removeFromParent();
        you.arms = [null, null];
        await flights.send(
          [{ thing: found, big: size }],
          above,
          () => ({ x: actor.at.x, y: actor.at.y + actor.figure.height * 0.5, z: actor.at.z }),
          { mine: true, high: 0.35, long: 0.6 },
        );
        noise.put();
        actor.hop(2);
        actor.feel('happy', 8);
        await talk.say(by, closed, { mood: 'happy' });
        if (first) await talk.say(by, texts.straight, { mood: 'amazed' });
        talk.hush();
      } else {
        reading(true);
        show(
          card({
            title: `Zettel von ${toWhom(by)}`,
            words: closed,
            buttons: [{ act: 'stop', label: 'Weiter', icon: 'next', main: true }],
          }),
        );
        await next(900, ['stop', 'tap']);
        show('');
        reading(false);
        holds();
        found.removeFromParent();
        you.arms = [null, null];
      }
    });
    found.traverse((o) => o.geometry?.dispose());
    if (spot) folk.dismiss(by);
    if (rank === null) return;
    sound.fanfare();
    you.hop(3);
    game.hint(`${texts.pass}: ${calledBy({ about, texts }, solved)}`, 8);
  }

  /* ---------------------------------------------------------------- what one comes across */

  const board = {
    id: 'cases',
    ...seen(place),
    stop: 0.3,
    look: true,
    large: true,
    when: () => Boolean(caseOn(id)),
    offer: () => ({ buttons: [{ act: 'cases', label: 'Steckbriefe lesen', icon: 'list', main: true }] }),
  };
  return {
    solves,
    *things() {
      yield board;
      const { found } = notesOn(id);
      const crowd = others();
      for (const clue of land.clues.all) {
        const { n, at, y } = clue;
        const { x, z } = kneels(clue, crowd);
        yield {
          id: `clue ${found.includes(n) ? 'read' : 'open'} ${n}`,
          x,
          z,
          r: 1.1,
          stop: 0.15,
          look: { ...at, y },
          body: { ...at, y, r: 0.75, tall: 0.75 },
          offer: () => ({ buttons: [{ act: `clue:${n}`, label: 'Spur ansehen', icon: 'scope', main: true }] }),
        };
      }
    },
    DO: {
      clue: (n) => read(Number(n)),
      cases: reads,
      /** Somebody on the board cannot have been it, or may have been it after all. */
      cross(hole) {
        const { asked, out } = notesOn(id);
        // Whoever has been asked already, or has given it back, is no longer up to the one who looks for it.
        if (caseOn(id)?.solved !== false || asked.includes(hole)) return;
        noise.pat(1);
        notes({ out: out.includes(hole) ? out.filter((one) => one !== hole) : [...out, hole] });
      },
      /** Where a trace lies that one has not read yet. */
      trail(n) {
        const clue = land.clues.all[Number(n)];
        if (!clue) return;
        const { texts, traces } = caseOn(id);
        chapter().shut();
        game.guide.go({ ...clue.stand, name: `Spur ${Number(n) + 1}, ${texts.spots[traces[n].spot]}` });
      },
    },
    enter() {
      quiet = 0;
    },
    leave() {
      reading(false);
      Object.assign(you, { crouch: 0, lean: 0 });
    },
    refresh() {
      const today = caseOn(id);
      const { asked, out } = notesOn(id);
      const papers = today
        ? [
            { island: id, thing: today.thing, name: today.texts.things[today.thing].name, solved: today.solved },
            ...today.pictures.map((hole) => ({
              island: id,
              hole,
              name: peeps[hole].name,
              out: !today.solved && (asked.includes(hole) || out.includes(hole)),
              has: today.solved && hole === today.who,
            })),
          ]
        : [];
      land.clues.refresh({
        today: today && !today.solved ? today.traces.map((one) => ({ spot: one.spot, trait: one.trait })) : [],
        papers,
      });
    },
    move(_, dt, { busy }) {
      const today = caseOn(id);
      if (!today || today.solved || notesOn(id).told) return;
      quiet = busy ? 0 : quiet + dt;
      if (quiet < QUIET) return;
      notes({ told: true });
      noise.page();
      hint = `Verschwunden: ${today.texts.things[today.thing].name}. Mehr dazu: ${today.texts.board}.`;
      game.hint(hint, 10);
    },
  };
}
