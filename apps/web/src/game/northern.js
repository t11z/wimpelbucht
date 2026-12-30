/*
 * The chapter in Norwegen. One rings at the door of a country, takes the post out of its mailbox, brings
 * what it is missing, swaps things at the sledge, and hoists the own pennant at a mast that has been
 * waiting for two hundred years.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { ease, towards } from '../actors.js';
import { SITES } from '../voyage/chart.js';
import { pennantOf } from '../voyage/emblems.js';
import { TALKS } from '../voyage/lines.js';
import { ashore } from './ashore.js';
import { visit } from './aunt.js';
import { boarding } from './boarding.js';
import { cargo } from './cargo.js';
import { hole, guests as wild } from './guests.js';
import { Isle } from './isle.js';
import { before, FLOOR, LAND, north, northLand, PLACES } from './north.js';
import { outdoors } from './outdoors.js';
import { boatPanel, listPanel, swapPanel } from './panels.js';
import { together } from './spots.js';
import { content, store } from './store.js';
import { tell } from './tales.js';
import { because, text } from './words.js';

const HOME = 'norway';
const { turn: TURN } = SITES.norway;
/** Somebody who has come along waits beside the boat. */
const BESIDE = [{ ...PLACES.beside, face: -1.9 }];
/** Two holes in the ice, and a place where something hops in the snow. */
const HOLES = [
  [-3.2, 14.2],
  [6, 11.5],
].map(north);
const SNOW = north([-4.4, 18]);
/** The talks of the quest that are played on a stage: the carpet, and the visit itself. */
const STAGED = ['carpet', 'visit'];
/** A place in front of the iceberg, in its own frame: to the right, up, and towards the sea. */
const front = (u, y, v) => {
  const { x, z } = north(before(u, v));
  return [x, y, z];
};

export function northern(game) {
  const { talk, actors, sound, noise, eye, stage, state } = game;
  const { you } = actors;
  const land = northLand(game.scene);
  const { berg } = land;
  const guests = visit(game.scene, { game, berg });
  talk.people.set(HOME, {
    name: 'Norwegen',
    voice: { pitch: 98, pace: 0.62, timbre: 'round' },
    actor: berg,
    head: berg.head,
  });
  talk.people.set('herring', {
    name: 'Hering',
    voice: { pitch: 880, pace: 1.1, timbre: 'reedy' },
    actor: berg.herring,
    head: guests.head.herring,
  });
  talk.people.set('aunt', {
    name: 'Die Tante',
    voice: { pitch: 122, pace: 0.7, timbre: 'round' },
    actor: guests.lady,
    head: guests.head.aunt,
  });

  /* ---------------------------------------------------------------- what this island asks for */

  const quests = Object.values(content.quests).filter(({ island }) => island === HOME);
  const known = (id) => [...(store.me.quests[id]?.notes ?? []), ...store.world.islands[HOME].traces];
  /** The quest that is on, with its next step and what is still missing for it. */
  function running() {
    const { me, world } = store;
    for (const quest of quests) {
      const run = me.quests[quest.id];
      const next = run && rules.stepOf(quest, run);
      if (next)
        return {
          quest,
          next,
          ready:
            next.needs.every((need) => rules.isMet(need, me, run, world.day)) &&
            !rules.lacking(store.reach, next.takes),
        };
    }
    return null;
  }
  /** A quest nobody has begun yet. Its letter waits in the mailbox. */
  const waiting = () => quests.find(({ id }) => !store.me.quests[id]) ?? null;
  const hoisted = () => store.me.pennants.includes(HOME);
  const lived = () => Boolean(store.me.lived[HOME]?.length);
  /** What a state visit has left behind, and whether it is still going on today. */
  function settle() {
    const run = store.me.quests.aunt;
    const { quest } = running() ?? {};
    const steps = content.quests.aunt.steps.map(({ id }) => id);
    const at = quest?.id === 'aunt' ? steps.indexOf(rules.stepOf(quest, run).id) : run ? steps.length : 0;
    guests.stay({
      laid: at > steps.indexOf('carpet'),
      here: store.self.seen.visit === store.world.day,
      written: store.isle.traces?.includes('guestbook') ?? false,
    });
  }

  /* ---------------------------------------------------------------- where one looks */

  /** The iceberg from the front, and the child beside its door. */
  const atDoor =
    (more = {}) =>
    () => {
      const [w, h] = stage.size;
      const [upright, flat] = [w < h, h < 520];
      const { beside, low } = game.room();
      const points = [front(-2.3, 0.5, 5.2), front(-2.2, 6.1, 3), front(2.1, 6.1, 3), front(2.4, 0.5, 5.6)];
      eye.show(points, new THREE.Vector3(...front(upright ? 0.2 : 0.6, 2.9, 4)), {
        yaw: TURN - (upright ? 0.24 : 0.36),
        pitch: 0.1,
        margins: [flat ? 96 : w < 700 ? 176 : 190, w < 700 ? 14 : 50, low],
        beside,
        nearest: 8,
        pace: 2,
        ...more,
      });
    };
  const atMast = () => {
    const [w, h] = stage.size;
    const flat = h < 520;
    const points = [front(-1.4, 0.5, 6), front(1.2, 7.8, 4), front(4.6, 7.6, 5), front(3.6, 0.4, 7.6)];
    eye.show(points, new THREE.Vector3(...front(1.6, 4, 4.6)), {
      yaw: TURN - 0.5,
      pitch: 0.06,
      margins: [flat ? 24 : 90, w < 700 ? 14 : 40, flat ? 14 : 70],
      nearest: 8,
      pace: 1.5,
    });
  };
  /** At a state visit all of them cannot be in one picture. The iceberg is in both, so the camera has a short way. */
  const atGuests = (who, side) => () => {
    const [w, h] = stage.size;
    const [upright, flat] = [w < h, h < 520];
    const { beside, low } = game.room();
    const views = {
      right: [front(-2.2, 0.5, 5), front(-1.9, 6.1, 3), front(11.2, 0.2, 4.2), front(8.4, 3.6, 4.2)],
      left: [front(-5.6, 0.5, 8), front(-5, 2.7, 7.7), front(2, 6.1, 3), front(2.4, 0.5, 5.6)],
      // An upright picture is too narrow for more than one of them.
      [HOME]: [front(-2, 0.5, 5.2), front(-1.9, 6.1, 3), front(2.4, 6.1, 3), front(3.6, 0.5, 5.6)],
      aunt: [front(2.6, 0.4, 4.6), front(9.6, 0.1, 4.2), front(7, 3.5, 4.2), front(9.4, 3.3, 4.2)],
      herring: [front(-3.4, 0.5, 5), front(-3.2, 2.3, 4.9), front(1.2, 3.4, 3.4), front(1.1, 0.5, 5.2)],
      gull: [front(-5.8, 0.4, 8), front(-5.5, 2.8, 7.7), front(-1.6, 3, 5), front(-1.4, 0.4, 5.6)],
    };
    const points = views[upright ? who : side];
    const middle = points.reduce(([x, y, z], [a, b, c]) => [x + a / 4, y + b / 4, z + c / 4], [0, 0, 0]);
    eye.show(points, new THREE.Vector3(...middle), {
      yaw: TURN - (side === 'right' ? 0.44 : 0.3),
      pitch: side === 'right' ? 0.2 : 0.14,
      margins: [flat ? 96 : w < 700 ? 176 : 190, w < 700 ? 14 : 44, low],
      beside,
      nearest: 6,
      pace: 1.9,
    });
  };
  const atGround =
    ({ x, z, r }) =>
    () => {
      const points = [
        [x - r, FLOOR, z - r],
        [x + r, FLOOR, z - r],
        [x - r, FLOOR, z + r],
        [x + r, FLOOR, z + r],
        [x, FLOOR + 3, z],
      ];
      eye.show(points, new THREE.Vector3(x, FLOOR + 0.6, z), {
        yaw: 0.2,
        pitch: 0.42,
        margins: [110, 40, 120],
        nearest: 9,
        pace: 1.5,
      });
    };
  /** The child gets to a place first, and turns to whom it talks to. */
  async function stand(place, face) {
    const { walk } = chapter;
    walk.held = false;
    const there = walk.to(place.x, place.z, 0.2);
    await Promise.race([there, game.wait(2.4)]);
    walk.stop();
    walk.held = true;
    walk.turnTo = towards(you.at, face);
  }

  /* ---------------------------------------------------------------- talks */

  const about = content.islands[HOME];
  const cues = {
    /** The post is out of the box. */
    letter: () => noise.page(),
    bell: () => ring(),
    drip: () => berg.feel('caring', 6),
    carpet: () => guests.lay(),
    blush: () => guests.blush(guests.here ? 1 : 0.34),
    async arrive() {
      store.self.seen.visit = store.world.day;
      guests.playing(true);
      berg.feel('amazed', 6);
      await guests.arrive();
      you.feel('amazed', 3);
    },
    async anthem() {
      for (const { actor } of [{ actor: you }, ...chapter.folk.here.values()]) actor.feel('happy', 8);
      await guests.anthem(known('aunt'));
      you.hop(2);
    },
    book: () => guests.open(),
    gift() {
      noise.star();
      berg.feel('happy', 4);
    },
  };
  /** Once a line has been read. */
  const later = { carpet: () => guests.mend() };
  const cue = (node) => (node.cue ? cues[node.cue]?.(node) : null);
  /** Who is in the picture while somebody speaks. Whoever has just been seen stays in it as long as possible. */
  const sides = { aunt: 'right', herring: 'left', gull: 'left' };
  let turned = null;
  let side = 'right';
  function frame(id, node) {
    const who = node.who ?? HOME;
    if (STAGED.includes(id)) {
      side = sides[who] ?? side;
      // The carpet and the guest are what one wants to see while they arrive, whoever is about to speak.
      game.stageTalk(
        atGuests(node.cue === 'arrive' ? 'aunt' : who, node.cue === 'carpet' || node.cue === 'arrive' ? 'right' : side),
      );
      turned = who;
    }
    chapter.walk.turnTo = towards(you.at, guests.at[who] ?? PLACES.face);
  }
  /**
   * For a guest of this size the boat makes room, and whoever has come along stands where they can see something.
   * The gull is here now, and not at sea. Gives everything back in the end.
   */
  let room = 0;
  let makes = false;
  function clearStage(on) {
    makes = on;
    const { here } = chapter.folk;
    for (const one of here.values()) {
      const to = on ? { ...PLACES.mate, face: TURN - 2.6 } : { ...PLACES.beside, face: BESIDE[0].face };
      Object.assign(one, to);
      one.actor.place(to.x, FLOOR, to.z, to.face);
    }
    if (on) {
      atSea = talk.people.get('gull');
      talk.people.set('gull', { ...atSea, actor: guests.bird, head: guests.head.gull });
    } else if (atSea) talk.people.set('gull', atSea);
  }
  let atSea = null;
  /** One of the talks that belong to the island itself. */
  const chat = (id) =>
    tell(game, {
      talk: about.talks[id],
      lines: text(about).lines,
      key: id,
      who: HOME,
      known: store.isle.traces,
      before: cue,
    });
  /** One talk of a quest. */
  const speak = (quest, id) =>
    tell(game, {
      talk: quest.talks[id],
      lines: text(quest).lines,
      key: id,
      who: HOME,
      known: known(quest.id),
      async before(node) {
        frame(id, node);
        // While something is going on nobody needs the last line any more.
        if (['carpet', 'arrive', 'anthem'].includes(node.cue)) talk.hush();
        await cue(node);
      },
      after: (node) => later[node.cue]?.(),
    });

  function ring() {
    berg.chime();
    sound.bell(1318.5, 0, 0.07);
    sound.bell(1046.5, 0.35, 0.07);
  }
  /** The next step of a quest: its talk, what it takes, and what comes of it. */
  async function advance(quest, next) {
    if (Object.keys(next.takes).length)
      chapter.flights.pass(next.takes, () => you.palm(), entrance, { wait: 0.3, first: () => noise.crate() });
    const { answers, stopped } = await speak(quest, next.talk);
    guests.playing(false);
    turned = null;
    if (stopped) return;
    const before_ = lived();
    chapter.gained(chapter.attempt({ do: 'step', quest: quest.id, answers }), {
      x: you.at.x,
      y: you.at.y + 2.2,
      z: you.at.z,
    });
    if (!before_ && lived()) lately = true;
  }
  let lately = false;
  /** Whoever has just lived through something is told where the pennant belongs. */
  function proud() {
    if (!lately) return;
    lately = false;
    sound.fanfare();
    you.hop(3);
    if (!hoisted()) game.hint('Dein Wimpel darf jetzt an den Mast.', 7);
  }

  /** What is brought to the country goes in here. */
  const entrance = () => {
    const [x, y, z] = front(0.35, 1.1, 3.5);
    return { x, y, z };
  };
  const DO = {
    async ring() {
      await chapter.scene(atDoor(), async () => {
        const on = running();
        const grand = on?.ready && STAGED.includes(on.next.talk);
        // Whoever stands right in front of the door at a state visit stands on the carpet.
        await stand(grand ? PLACES.guests : PLACES.door, PLACES.face);
        atDoor()();
        ring();
        if (grand) clearStage(true);
        await game.wait(1.1);
        if (!store.self.seen.hello) {
          await chat('hello');
          store.self.seen.hello = true;
          store.save();
        } else if (on?.ready) await advance(on.quest, on.next);
        else if (on?.next.wait) await speak(on.quest, on.next.wait);
        else await chat(hoisted() ? 'again' : lived() ? 'lived' : 'still');
        if (grand) clearStage(false);
      });
      proud();
    },
    async mail() {
      const quest = waiting();
      if (!quest) return;
      noise.page();
      await chapter.scene(atDoor(), async () => {
        store.self.seen.hello = true;
        await stand(PLACES.door, PLACES.face);
        atDoor()();
        await game.wait(0.4);
        await advance(quest, rules.stepOf(quest));
      });
    },
    list: () => chapter.open(listPanel),
    swap: () => chapter.open(swapPanel),
    boat: () => chapter.open(boatPanel),
    deliver(order, n) {
      const had = lived();
      // It goes in through the door, and the bell rings.
      const outcome = chapter.hand({ do: 'deliver', order, count: Number(n) }, entrance, {
        high: 2.4,
        long: 0.95,
        most: 10,
        first() {
          noise.crate();
          berg.chime();
          sound.bell(1318.5, 0, 0.05);
        },
      });
      if (!outcome.ok) return;
      chapter.gained(outcome, { ...PLACES.board, y: FLOOR + 2.2 });
      berg.feel('happy', 4);
      if (!outcome.news.some(({ what }) => what === 'lived')) return;
      berg.jump();
      if (!had) {
        lately = true;
        chapter.shut();
        proud();
      }
    },
    async hoist() {
      const outcome = chapter.attempt({ do: 'hoist' });
      if (!outcome.ok) return;
      store.self.seen.hello = true;
      await chapter.scene(atMast, async () => {
        const { walk } = chapter;
        await stand(PLACES.stand, PLACES.mast);
        await game.wait(0.5);
        berg.hoist(pennantOf(state.flag));
        for (let i = 0; i < 9; i += 1)
          sound.tone(392 * 2 ** (i / 9), { at: i * 0.31, seconds: 0.16, level: 0.035, type: 'triangle' });
        berg.feel('amazed', 4);
        await game.wait(3.1);
        sound.fanfare();
        you.hop(3);
        you.feel('happy', 8);
        berg.jump();
        for (const { actor } of chapter.folk.here.values()) {
          actor.hop(3);
          actor.feel('happy', 6);
          actor.wave(2);
        }
        await game.wait(1.8);
        await stand(PLACES.door, PLACES.face);
        game.stageTalk(atDoor());
        berg.feel('caring', 7);
        await chat('hoisted');
        const plot = outcome.news.find(({ what }) => what === 'plot');
        if (plot) {
          game.stageTalk(atGround(LAND.plots[plot.plot]));
          await game.wait(2.8);
        } else chapter.gained(outcome);
        walk.slow = 1;
      });
      game.hint('Der Platz gehört nur dir. Hier wachsen Eisblumen, und eine Eissäge läuft auch.', 8);
    },
    ...cargo(
      game,
      () => chapter.open(boatPanel),
      () => ({
        flights: chapter.flights,
        shore: { x: you.at.x + Math.sin(you.turn) * 0.7, y: FLOOR + 0.35, z: you.at.z + Math.cos(you.turn) * 0.7 },
      }),
    ),
    cast() {
      const outcome = store.act({ do: 'sail', crew: store.me.crew });
      if (outcome.ok) game.go('sail');
      else game.hint(because(outcome), 4);
    },
  };

  /* ---------------------------------------------------------------- what one stands at */

  const button = (act, label, icon) => ({ buttons: [{ act, label, icon, main: true }] });
  const extras = [
    {
      id: 'bell',
      large: true,
      ...PLACES.door,
      r: 3,
      stop: 0.3,
      look: true,
      body: PLACES.face,
      offer: () => button('ring', 'Klingeln', 'door'),
    },
    {
      id: 'mail',
      ...PLACES.box,
      r: 1.7,
      stop: 0.3,
      body: PLACES.mail,
      offer: () =>
        waiting()
          ? button('mail', 'Post herausnehmen', 'list')
          : { title: 'Leer. Die Post kommt dienstags.', buttons: [] },
    },
    {
      id: 'list',
      ...PLACES.list,
      r: 2.3,
      stop: 0.3,
      look: true,
      body: PLACES.board,
      offer: () => button('list', 'Liste lesen', 'list'),
    },
    {
      id: 'swap',
      ...PLACES.sledge,
      r: 2.3,
      stop: 0.3,
      body: PLACES.goods,
      offer: () => button('swap', 'Tauschen', 'crate'),
    },
    {
      id: 'mast',
      ...PLACES.stand,
      r: 1.9,
      stop: 0.3,
      body: PLACES.mast,
      offer() {
        if (hoisted()) return { title: 'Hier weht dein Wimpel.', buttons: [] };
        if (lived()) return button('hoist', 'Wimpel hissen', 'pennant');
        return {
          title: 'Ein Mast ohne Wimpel',
          words: 'Hier hisst, wer etwas mit Norwegen erlebt hat. Die Liste am Steg genügt, oder die Post.',
          buttons: [],
        };
      },
    },
    {
      id: 'book',
      ...PLACES.book,
      r: 1.5,
      stop: 0.3,
      look: true,
      body: PLACES.pages,
      when: () => guests.book.visible,
      offer: () => ({
        title: 'Gästebuch',
        words: 'Seite eins: „Kleines Land, großer Empfang. Ich komme wieder.“ Seite zwei ist auch für sie.',
        buttons: [],
      }),
    },
    {
      id: 'quay',
      large: true,
      ...PLACES.quay,
      r: 2.6,
      stop: 0.4,
      body: { ...SITES.norway.berth, r: 2.5, tall: 5.4 },
      offer: () => button('boat', 'Zum Boot', 'sail'),
    },
  ];
  const site = {
    id: HOME,
    counters: { [HOME]: { ...PLACES.goods, y: FLOOR + 0.75 } },
    spots: { icicles: LAND.icicles },
    plots: LAND.plots,
    height: LAND.height,
    yard: [SITES.norway.x, SITES.norway.z],
    extras,
    outside: Object.fromEntries(
      Object.keys(actors)
        .filter((id) => id !== 'you')
        .map((id) => [id, BESIDE]),
    ),
  };
  const isle = new Isle(game, { site, terrain: land.terrain, parent: game.scene });
  const quay = { ...PLACES.quay, turn: -2.2 };
  for (const { x, z } of HOLES) {
    const ice = hole();
    ice.position.set(x, FLOOR, z);
    isle.root.add(ice);
  }
  land.terrain.put('holes', { circles: HOLES.map((at) => ({ ...at, r: 0.82 })), boxes: [] });
  const places = (haunt, spot) =>
    haunt === 'icehole'
      ? HOLES[spot] && { ...HOLES[spot], y: FLOOR + 0.03 }
      : haunt === 'snow' && !spot
        ? { ...SNOW, y: FLOOR }
        : null;
  const chapter = ashore(game, {
    isle,
    terrain: land.terrain,
    start: () => quay,
    wake: () => quay,
    own: together(
      wild(game, { island: HOME, parent: isle.root, places, chapter: () => chapter }),
      outdoors(game, () => chapter),
      boarding(game, {
        island: HOME,
        chapter: () => chapter,
        // The own boat lies between the ice and those of the others.
        edge: (n) => north([8.1 - 0.7 * n, 5.3]),
        over: () => [game.boat.seat(0)],
      }),
      {
        DO,
        guest: (who) => TALKS[who]?.home,
        enter() {
          land.visible = true;
          isle.root.visible = true;
          guests.root.visible = true;
          if (hoisted() && !berg.up) {
            berg.hoist(pennantOf(state.flag));
            berg.move(4, null, 1);
          } else if (!hoisted()) berg.reset();
        },
        refresh() {
          settle();
          land.refresh(store.world.islands[HOME], about, { mail: Boolean(waiting()) });
        },
        move(t, dt) {
          guests.move(t, dt);
          room += ((makes ? 1 : 0) - room) * ease(makes ? 1.3 : 2.2, dt);
          const { tub } = game;
          const wet = chapter.folk.here.get('fluffi');
          tub.visible = Boolean(wet);
          if (wet) tub.position.set(wet.x, FLOOR, wet.z);
          land.move(
            t,
            dt,
            turned && turned !== HOME ? guests.at[turned] : { x: you.at.x, y: you.at.y + 1.2, z: you.at.z },
            game.wind,
          );
          game.shore.lamp(0, game.boat.lantern, 5.5);
          game.shore.lamp(1, berg.lantern(), 4.8);
        },
      },
    ),
  });
  // Where one gets off the boat, and where whoever has come along does.
  Object.defineProperty(chapter, 'berth', {
    get() {
      const { x, z, turn } = SITES.norway.berth;
      return room < 0.004
        ? null
        : { x: x + (PLACES.away.x - x) * room, z: z + (PLACES.away.z - z) * room, turn: turn + 0.6 * room };
    },
  });
  return Object.assign(chapter, {
    land,
    berg,
    guests,
    start: { ...quay, turn: -2.13, yaw: 0.82, y: FLOOR },
    crew: { ...PLACES.beside, y: FLOOR },
  });
}
