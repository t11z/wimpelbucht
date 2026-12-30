/*
 * Up in the lighthouse there is a telescope. Whoever looks through it sees what happens where nobody else is: a few
 * short plays each time, and now and then a resident who is busy with something. At the end there is the sea, and the
 * logbook. The child itself stays below in the meantime, as far as the rules are concerned.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { Kit, limb, OPEN, ring } from '../kit.js';
import { heightAt, PLACES } from '../land.js';
import { mix, smooth } from './doings.js';
import { card } from './offers.js';
import { clamp } from './plays/beats.js';
import { OUT } from './plays/props.js';
import { logbook, note, programme, Theatre } from './scenes.js';
import { content, homeNow, store } from './store.js';
import { nameOf, text } from './words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SCALE = 1.08;
const TOWER = { ...PLACES.tower, turn: 0.62, y: heightAt(PLACES.tower.x, PLACES.tower.z) };
/** The gallery up there: how high it is, and how far from the middle one stands. */
const TOP = { y: TOWER.y + 6.62 * SCALE, r: 0.93 * SCALE };
const DOOR = { x: TOWER.x + Math.sin(TOWER.turn) * 2.42, z: TOWER.z + Math.cos(TOWER.turn) * 2.42 };
/** What there is to say about somebody who has no note at the door. */
const SAYS = {
  idle: [
    'Steht draußen und macht nichts. Das aber gründlich.',
    'Guckt. Du guckst auch. Winken geht von hier leider nicht.',
    'Denkt nach. Worüber, sieht man durch ein Fernrohr nicht.',
    'Hier passiert gerade nichts. Du hast es aber in groß gesehen.',
  ],
  sun: [
    'Steht genau da, wo die Sonne hinkommt.',
    'Lässt sich bescheinen. Gleich kommt die andere Seite dran.',
    'Denkt nach. Worüber, sieht man durch ein Fernrohr nicht.',
    'Guckt. Du guckst auch. Winken geht von hier leider nicht.',
    'Steht draußen und macht nichts. Das aber gründlich.',
  ],
  dark: [
    'Zählt Sterne. Oder ist dabei eingeschlafen, von hier sieht das gleich aus.',
    'Steht im Dunkeln und hat es nicht eilig.',
    'Man sieht nur einen Umriss. Der Umriss guckt zurück.',
  ],
};
/** So many residents come between the plays. */
const FACES = 2;
/** A flat screen has the card beside the lens and not below it. */
const isFlat = ([w, h]) => h < 520 && w > h;

/** A telescope of brass that has been pulled out all the way. */
function brass() {
  const kit = new Kit();
  const GOLD = ['#FFD24A', '#D99A2B', 0.8];
  kit
    .add(limb([0, 0, 0], [0, 0, 0.2], 0.03, 0.03, 14), GOLD)
    .add(limb([0, 0, 0.18], [0, 0, 0.38], 0.038, 0.038, 14), ['#4F5FCC', '#3A4390', 0.6])
    .add(limb([0, 0, 0.36], [0, 0, 0.52], 0.047, 0.047, 14), GOLD);
  for (const [z, r] of [
    [0.19, 0.041],
    [0.37, 0.049],
    [0.53, 0.052],
  ])
    kit.add(ring(r, 0.009, 18, 6), ['#FFE49A', '#E0A52A', 0.8], { p: [0, 0, z] });
  return kit.mesh([0, 0, 0], OPEN);
}

export function lookout(game, doings, chapterOf) {
  const { noise, eye } = game;
  const { you } = game.actors;
  const tube = brass();
  tube.visible = false;
  game.shore.land.add(tube);
  /** The round hole one looks through. Everything around it is dark. */
  const hole = document.createElement('div');
  hole.className = 'lens';
  hole.hidden = true;
  document.querySelector('main').insertBefore(hole, document.getElementById('pops'));

  /** Towards the tower, as seen from somewhere. */
  const back = ({ x, z }) => Math.atan2(TOWER.x - x, TOWER.z - z);

  /** From where one sees somebody best: from in front, or a little to the side. null: something is in the way everywhere. */
  function clear(at, face, dist, pitch) {
    const { walk } = chapterOf();
    const side = [0.35, -0.35, 0.05, 0.75, -0.75, 1.1, -1.1].find((k) => !walk.hidden(at, face + k, pitch, dist));
    return side === undefined ? null : face + side;
  }
  /** Whoever is out on the island, going round once: { title, words, look(): what the lens shows, or null }. */
  function faces() {
    const { folk, isle } = chapterOf();
    const day = rules.phaseOf(content, store.world) === 'day';
    const { weather } = rules.skyOver(content, store.world, isle.id);
    const all = [...folk.here.values()]
      .filter(({ leaves, who }) => !leaves && content.homes[who])
      .map((one) => {
        const { who, actor } = one;
        const { habits = {} } = text(homeNow(who));
        return {
          title: nameOf(who),
          words: habits[rules.whereabouts(content, store.world, who)?.habit],
          says: day ? (weather === 'sun' ? 'sun' : 'idle') : 'dark',
          turn: back(actor.at),
          look() {
            // Whoever is on the way somewhere shows only their back. All others stay as long as somebody looks at them.
            if (one.track || one.leaves || one.lent) return null;
            one.stays = Math.max(40, one.stays ?? 0);
            const at = V(actor.at.x, actor.at.y + actor.figure.height * 0.6, actor.at.z);
            const yaw = clear(at, actor.turn, 5.2, 0.16);
            return yaw === null ? null : { at, yaw, wide: 3, pitch: 0.16, pace: 8 };
          },
        };
      });
    // Another day begins with somebody else, and nobody hears the same twice in a row.
    all.sort((a, b) => a.turn - b.turn);
    const first = store.world.day % Math.max(1, all.length);
    const told = {};
    for (const one of all)
      if (!one.words)
        one.words =
          SAYS[one.says][(store.world.day + (told[one.says] = (told[one.says] ?? -1) + 1)) % SAYS[one.says].length];
    return [...all.slice(first), ...all.slice(0, first)];
  }
  const sea = {
    title: 'Das Meer',
    words: 'Viel Wasser, wenig Wellen. Ganz hinten könnte Norwegen sein. Oder ein Krümel auf dem Glas.',
    last: true,
    look: () => ({ at: V(OUT.x, 1.6, OUT.z), yaw: back(OUT), wide: 15, pitch: 0.07, pace: 8 }),
  };

  /** How whoever looks stands up there. turn: which way, angle: at which side of the lamp, if not just there. */
  const child = { angle: null, turn: 0, high: TOP.y };
  /** The lens as it lies on the page: { size, w, h, right, low }, the last two for what the card covers. */
  let lens = { size: 400, right: 0, low: 0 };
  /** From how far one has to look so that so many metres fit into the lens. */
  const reach = (wide) =>
    (wide * game.stage.size[1]) / (lens.size * 2 * Math.tan((game.stage.camera.fov * Math.PI) / 360));
  const theatre = (game.theatre = new Theatre(game, chapterOf, { child, reach }));

  async function climb() {
    const chapter = chapterOf();
    if (!(await doings.goTo(DOOR, 0.35)) || chapter.busy) return;
    const { walk } = chapter;
    const { figure } = you;
    const act = document.getElementById('act');
    /** 1 while the lens closes, how far it is open, and what one sees through it. */
    let shut = 0;
    let open = 0;
    let still = null;
    const view = () => theatre.on?.stage.view ?? still;
    const [top, stands] = [
      V(TOWER.x, TOP.y + 0.6, TOWER.z),
      (a) => ({ x: TOWER.x + Math.sin(a) * TOP.r, z: TOWER.z + Math.cos(a) * TOP.r, y: TOP.y, turn: a }),
    ];
    let facing = TOWER.turn;
    const outside = () =>
      eye.stand(top, {
        yaw: facing + 0.75,
        pitch: 0.2,
        dist: game.stage.size[0] < game.stage.size[1] ? 9.5 : 7.4,
        frame: [0, 0],
        pace: 2,
      });
    /** The lens lies in the middle of what the card leaves free. */
    const place = () => {
      const [w, h] = game.stage.size;
      const flat = isFlat([w, h]);
      const [wide, high] = flat
        ? [act.offsetHeight ? act.offsetLeft - 6 : w, h]
        : [w, act.offsetHeight ? act.offsetTop - 4 : h];
      const size = Math.min(wide * 0.96, high * 0.95);
      lens = { size, right: w - wide, low: h - high, x: wide / 2, y: high / 2 };
    };
    const scope = () => {
      const r = lens.size * smooth(clamp(open));
      Object.assign(hole.style, {
        width: `${r}px`,
        height: `${r}px`,
        left: `${lens.x - r / 2}px`,
        top: `${lens.y - r / 2}px`,
      });
      const now = view();
      if (now)
        eye.stand(now.at, {
          yaw: now.yaw,
          pitch: now.pitch,
          dist: reach(now.wide),
          frame: [lens.right, lens.low],
          pace: now.pace,
        });
    };
    noise.door();
    await chapter.play(outside, async ({ next, show, each }) => {
      figure.root.visible = false;
      noise.stairs(true);
      await game.wait(1.1);
      noise.stairs(true);
      await game.wait(0.9);
      const plays = programme(chapter).map((id) => ({ id }));
      const list = plays.flatMap((one, n) => [one, ...(n < FACES ? [{ face: n }] : [])]);
      const people = faces();
      facing = back(OUT) + Math.PI;
      outside();
      walk.guide(1e9, () => (child.angle === null ? stands(facing) : { ...stands(child.angle), turn: child.turn }));
      await game.wait(0.1);
      figure.root.visible = true;
      tube.visible = true;
      const held = each(() => {
        you.give = 1;
        const palm = you.palm();
        const { turn } = you;
        tube.position.set(
          palm.x - Math.sin(turn) * 0.12,
          you.at.y + figure.height * 0.66,
          palm.z - Math.cos(turn) * 0.12,
        );
        tube.rotation.set(0, turn, 0);
      });
      await game.wait(1.7);
      // From here on one looks through it.
      hole.hidden = false;
      document.body.classList.add('is-scope');
      [open, shut] = [0, 1];
      const runs = each((t, dt) => {
        theatre.move(dt, game.wind ?? 0);
        const stage = theatre.on?.stage;
        if (stage) stage.blink = Math.max(0, stage.blink - dt);
        open = clamp(open + (shut || stage?.blink ? -dt : dt) / 0.24);
        scope();
      });
      const close = async () => {
        shut = 1;
        while (open > 0) await game.wait(0);
      };
      /** Shows a card. Only then one knows how much room there is for the lens. */
      const say = (about, buttons) => {
        show(
          card({
            ...about,
            buttons: [...buttons, { act: 'stop', label: 'Runter', icon: 'down', plain: true, aside: true }],
          }),
        );
        place();
      };
      /** Points the lens at something else and opens it again. The card has to be there already. */
      const turnTo = () => {
        facing = back(view().at) + Math.PI;
        game.stageTalk(() => {
          place();
          scope();
        });
        eye.jump();
        noise.click();
        shut = 0;
      };
      /** One play from its first sentence to its last. What has been pressed in the end, or null if there is no room for it today. */
      const perform = async ({ id }) => {
        await close();
        theatre.close();
        still = null;
        if (!theatre.open(id, TOWER)) return null;
        const { beats } = theatre.on;
        for (const beat of beats) {
          say({ words: beat.say }, []);
          if (beat === beats[0]) turnTo();
          if ((await next(theatre.begin(beat), ['stop'])) === 'stop') return 'stop';
        }
        note(id);
        say({ words: beats.at(-1).say }, [
          { act: 'next', label: 'Weiter', icon: 'next', main: true },
          { act: 'again', label: 'Noch mal', icon: 'again', plain: true },
        ]);
        return (await next(240, ['next', 'tap', 'again', 'stop'])) ?? 'next';
      };
      const visit = async (one) => {
        const seen = one.look();
        if (!seen) return null;
        await close();
        theatre.close();
        still = seen;
        const { title, words, last } = one;
        const log = { act: 'log', label: 'Logbuch', icon: 'book', plain: !last || isFlat(game.stage.size) };
        say(
          { title, words },
          last
            ? [log, { act: 'again', label: 'Von vorn', icon: 'again', plain: true }]
            : [{ act: 'next', label: 'Weiter', icon: 'next', main: true }],
        );
        turnTo();
        return (await next(240, last ? ['log', 'again', 'stop'] : ['next', 'tap', 'stop'])) ?? 'stop';
      };
      const read = async () => {
        await close();
        show(
          `<div class="offer is-log"><b>Logbuch</b><ol>${logbook()
            .map(({ day, log, tip }) =>
              day ? `<li><i>${day}. Tag</i>${log}</li>` : `<li class="is-blank"><i>?</i>${tip}</li>`,
            )
            .join(
              '',
            )}</ol></div><div class="deeds"><button type="button" class="main-button" data-do="next"><span>Zuklappen</span></button></div>`,
        );
        act.querySelector('ol').scrollTop = 0;
        noise.page();
        await next(600, ['next', 'stop']);
        noise.page();
      };
      for (let did = 'again'; did !== 'stop'; ) {
        for (const one of [...list, sea]) {
          do
            did = one.id
              ? await perform(one)
              : one.last
                ? await visit(one)
                : await visit(people.shift() ?? { look: () => null });
          while (did === 'again' && !one.last);
          while (did === 'log') {
            await read();
            did = await visit(sea);
          }
          if (did === 'stop') break;
        }
        // Whoever begins again sees something else, as long as there is something.
        if (did === 'again') list.splice(0, list.length, ...programme(chapter).map((id) => ({ id })));
      }
      show('');
      await close();
      theatre.close();
      still = null;
      runs();
      held();
      you.give = 0;
      document.body.classList.remove('is-scope');
      hole.hidden = true;
      tube.visible = false;
      figure.root.visible = false;
      facing = TOWER.turn;
      walk.put(DOOR.x, DOOR.z, TOWER.turn);
      game.stageTalk(null);
      walk.look(0, { now: true });
      noise.stairs(false);
      await game.wait(1.1);
      figure.root.visible = true;
      noise.latch();
    });
    doings.tell('tower', 'Wieder unten.', 'Von hier sieht man auch etwas, nur weniger davon.');
  }

  const thing = () => {
    const asleep = (game.shore.dusk ?? 0) < 0.42;
    return {
      ...doings.thing({
        id: 'tower',
        ...DOOR,
        r: 1.9,
        stop: 0.35,
        lead: 0.25,
        top: 2.4,
        large: true,
        at: isTower,
        offer: () =>
          doings.card('tower', [
            { act: 'use:climb', label: asleep ? 'Leise hochsteigen' : 'Hochsteigen', icon: 'scope', main: true },
          ]),
      }),
      look: { x: TOWER.x, y: TOWER.y + 5, z: TOWER.z },
    };
  };
  return {
    DEEDS: { climb },
    *things() {
      const { walk } = doings;
      if (!walk.chair && !walk.away && Math.hypot(DOOR.x - walk.at.x, DOOR.z - walk.at.z) < 3) yield thing();
    },
    hit: (p) => (isTower(p) ? thing() : null),
    leave() {
      theatre.close();
      document.body.classList.remove('is-scope');
      hole.hidden = true;
      tube.visible = false;
      you.figure.root.visible = true;
    },
  };
}
const isTower = (p) => {
  const y = (p.y - TOWER.y) / SCALE;
  return (
    y > 0 && y < 8.6 && Math.hypot(p.x - TOWER.x, p.z - TOWER.z) < SCALE * mix(1.45, 0.9, Math.min(1, y / 6.4)) + 0.1
  );
};
