/*
 * The chapter on an island out of a pack. One rings for whoever lives there, takes the post out of the mailbox, brings
 * what the island is missing, swaps things, and hoists the own pennant at the mast. Which of that there is, where it is
 * and what it is called comes with the island. How it is done is written here, and it is the same everywhere.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { towards } from '../actors.js';
import { art } from '../packs/art.js';
import { landOf } from '../packs/land.js';
import { pennantOf } from '../voyage/emblems.js';
import { ashore } from './ashore.js';
import { ballot } from './ballot.js';
import { boarding } from './boarding.js';
import { cargo } from './cargo.js';
import { hole, guests as wild } from './guests.js';
import { WIDE } from './hall.js';
import { Isle } from './isle.js';
import { Marvels } from './marvels.js';
import { outdoors } from './outdoors.js';
import { boatPanel, listPanel, swapPanel, timesPanel } from './panels.js';
import { residents } from './residents.js';
import { together } from './spots.js';
import { content, store } from './store.js';
import { tell } from './tales.js';
import { stateVisit } from './visit.js';
import { strides } from './walk.js';
import { because, giverOf, nameOf, secondsOf, signsOf, text } from './words.js';

const DEG = Math.PI / 180;
/** What the game itself puts on for a quest, by the name the pack asks for. */
const SHOWS = { aunt: stateVisit };
/** How wide a hole in the ice is, and how far above the ice whoever looks out of it. */
const HOLE = { r: 0.82, high: 0.03 };
/** Where the others get off, seen from whoever has steered: so far along the boat, and so far away from it. */
const BESIDE = [
  [0, 0],
  [-0.9, -0.7],
  [0.5, -1.1],
  [-0.5, -1.7],
];
/** What is brought flies to the bell, or, where nobody lives, up to the board. */
const TAKES = 1.2;
/** Whoever has come has so many seconds to look around before they are told what is new, and as many more before the next. */
const [SOON, LATER] = [0.5, 3.5];
const button = (act, label, icon) => ({ buttons: [{ act, label, icon, main: true }] });

export function abroad(game, id) {
  const { talk, actors, sound, noise, eye, stage, state } = game;
  const { you } = actors;
  const about = content.islands[id];
  const { places, plots, spots, haunts, sea, laws: looks } = art.islands[id];
  const signs = signsOf(id);
  const { crew: remarks, lines, laws: decrees } = text(about);
  const land = landOf(game.scene, id);
  const level = ({ x, z }) => land.point([x - about.place.x, 0, z - about.place.z]).y;

  /* ---------------------------------------------------------------- who is there */

  const quests = Object.values(content.quests).filter(({ island }) => island === id);
  const known = (quest) => [...(store.me.quests[quest]?.notes ?? []), ...store.world.islands[id].traces];
  const shows = new Map(
    quests.flatMap((quest) => {
      const make = SHOWS[art.quests[quest.id]?.stage];
      return make
        ? [[quest.id, make(game, { quest, land, known: () => known(quest.id), chapter: () => chapter })]]
        : [];
    }),
  );
  const all = (what) => [...shows.values()].flatMap((show) => what(show) ?? []);
  for (const [who, { actor, head }] of [...land.people, ...all(({ people }) => Object.entries(people))])
    talk.people.set(who, { name: nameOf(who), voice: content.cast[who].voice, actor, head, pen: art.cast[who]?.pen });
  /** Whoever the island belongs to. */
  const host = land.people.get(about.host)?.actor ?? null;
  const leap = () => {
    for (const { actor } of land.people.values()) actor.jump();
  };

  /* ---------------------------------------------------------------- what this island asks for */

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
  const waiting = () => quests.find((quest) => !store.me.quests[quest.id]) ?? null;
  const hoisted = () => store.me.pennants.includes(id);
  const lived = () => Boolean(store.me.lived[id]?.length);
  /** The pennant is on its way up, and nobody else touches it. */
  let hoisting = false;

  /* ---------------------------------------------------------------- where one looks */

  const { bell, mast } = places;
  const at = Object.fromEntries(
    ['bell', 'mail', 'list', 'swap', 'mast', 'law'].flatMap((what) =>
      places[what] ? [[what, land.place(places[what])]] : [],
    ),
  );
  /** Whoever the island belongs to, and the child beside them. */
  const atBell = () => {
    const [w, h] = stage.size;
    const { beside, low } = game.room();
    const { points, look, ...view } = land.view(bell.view, w < h);
    eye.show(points, look, {
      ...view,
      margins: [h < 520 ? 150 : w < 700 ? 176 : 190, w < 700 ? 14 : 50, low],
      beside,
      pace: 2,
    });
  };
  const atMast = () => {
    const [w, h] = stage.size;
    const flat = h < 520;
    const { points, look, ...view } = land.view(mast.view, w < h);
    eye.show(points, look, { ...view, margins: [flat ? 24 : 90, w < 700 ? 14 : 40, flat ? 14 : 70], pace: 1.5 });
  };
  const grounds = plots.map(([x, z, r]) => ({ ...land.spot([x, z]), r }));
  const atPlot = (ground) => () => {
    const { x, z, r } = ground;
    const y = level(ground);
    const points = [
      [x - r, y, z - r],
      [x + r, y, z - r],
      [x - r, y, z + r],
      [x + r, y, z + r],
      [x, y + 3, z],
    ];
    eye.show(points, new THREE.Vector3(x, y + 0.6, z), {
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

  /* ---------------------------------------------------------------- its rooms */

  /** Every room there: { id, by: where one asks for it, way: from in front of its door to where nobody sees one any more }. */
  const rooms = new Map(
    about.rooms.map((room) => {
      const { by, way, mouth } = art.rooms[room.id].entry;
      return [
        room.id,
        { id: room.id, by, way: way.map(land.point), texts: text(room), door: land.people.get(mouth)?.actor },
      ];
    }),
  );
  /** Nobody walks into a house where they have never rung. */
  const waysIn = (by) => (store.knows(id) ? [...rooms.values()].filter((room) => room.by === by) : []);
  const enters = ({ id: room, texts }, main) => ({ act: `enter:${room}`, label: texts.enter, icon: 'door', main });

  /* ---------------------------------------------------------------- its slides */

  /** Every slide there: { id, about, texts, one: what it looks like, track: as something in the scene }. */
  const slides = new Map(
    about.slides.map((slide) => [
      slide.id,
      { id: slide.id, about: slide, texts: text(slide), one: art.slides[slide.id], track: land.slides.get(slide.id) },
    ]),
  );
  /** The best times, as the board shows them. */
  const timesOf = (slide) =>
    rules.timesOn(store.world, slide).map(({ who, time }) => ({
      who,
      time: secondsOf(time),
      name: giverOf(who),
      own: who === store.by,
      bells: store.world.players[who]?.slides[slide.id]?.bells ?? null,
    }));
  /** Writes the best times on the boards. */
  const records = () => {
    for (const { about: slide, track } of slides.values()) track.write(timesOf(slide));
  };
  /** Where one can ride, what waits at the end, and the board. */
  const atSlides = [...slides.values()].flatMap(({ id: slide, texts, one }) => {
    const { start, off, board } = one;
    const go = button(`slide:${slide}`, texts.go, 'sledge');
    const { x, z } = land.slides.get(slide).course.at(land.slides.get(slide).course.long);
    const waits = { at: off.at, reach: 1.5, body: { at: [x, z], r: 0.8, tall: 1.1 } };
    return [
      ...(start.room ? [] : [{ id: `start ${slide}`, ...land.place(start), stop: 0.35, offer: () => go }]),
      {
        id: `sledge ${slide}`,
        ...land.place(waits),
        stop: 0.35,
        offer: () => (store.me.slides[slide] ? go : { title: texts.seat.name, words: texts.seat.words, buttons: [] }),
      },
      {
        id: `board ${slide}`,
        ...land.place(board),
        stop: 0.3,
        look: true,
        offer: () => button(`times:${slide}`, texts.board, 'list'),
      },
    ];
  });

  /* ---------------------------------------------------------------- its laws */

  /** The law that holds, as the world has it, and what one of them says. */
  const lawNow = () => store.world.islands[id].law;
  const lawOf = (law) => text(about.laws.find((one) => one.id === law));
  const marvels = new Marvels(game);
  /** What a law has put there can be looked at for as long as it holds. */
  const relics = about.laws.flatMap(({ id: law }) => {
    const { curio } = looks[law] ?? {};
    if (!curio) return [];
    const when = () => lawNow().id === law;
    return [{ id: `law ${law}`, ...land.place(curio), stop: 0.35, when, offer: () => marvels.offer(law) }];
  });
  const polls = places.votes
    ? ballot(game, {
        isle: id,
        votes: places.votes,
        ground: land,
        chapter: () => chapter,
        counts: () => leap(),
        thanks: (words) => talk.say(about.host, words, { mood: 'happy' }),
      })
    : null;
  /** What is swapped there changes with some of the laws, and then one is told why. */
  function terms() {
    const { id: law, adds = {}, goes = 0 } = rules.lawAt(content, store.world, id) ?? {};
    if (!goes && !Object.keys(adds).length) return '';
    const { title, text: says } = lawOf(law);
    return `<b>${decrees.today}: ${title}.</b> ${says}`;
  }
  /** Another law holds, and one has not been told yet. Whoever lives there only talks to people they know. */
  const isNews = () => {
    const { since = 0 } = lawNow() ?? {};
    return since > 0 && store.knows(id) && store.self.seen.laws?.[id] !== since;
  };
  /** For how long nothing has been going on there. */
  let quiet = 0;
  async function proclaim() {
    const { id: law, since, won } = lawNow();
    const { seen } = store.self;
    const [ahead, behind] = won ?? [0, 0];
    const lines = !seen.laws?.[id] ? [decrees.first] : ahead > behind ? decrees.won : decrees.tied;
    const { title, text: says } = lawOf(law);
    seen.laws = { ...seen.laws, [id]: since };
    store.save();
    host?.jump();
    const line = lines[since % lines.length];
    await talk.say(
      about.host,
      line.replaceAll('{law}', title).replaceAll('{for}', ahead).replaceAll('{against}', behind),
      { mood: 'happy' },
    );
    await talk.say(about.host, says);
    talk.hush();
  }

  /* ---------------------------------------------------------------- talks */

  const cues = {
    /** The post is out of the box. */
    letter: () => noise.page(),
    bell: () => ring(),
    drip: () => host?.feel('caring', 6),
    gift() {
      noise.star();
      host?.feel('happy', 4);
    },
  };
  /** One of the talks that belong to the island itself. */
  const chat = (key) =>
    tell(game, {
      talk: about.talks[key],
      lines,
      key,
      who: about.host,
      known: store.isle.traces,
      before: ({ cue }) => cues[cue]?.(),
    });
  /** One talk of a quest. */
  function speak(quest, key) {
    const show = shows.get(quest.id);
    return tell(game, {
      talk: quest.talks[key],
      lines: text(quest).lines,
      key,
      who: about.host,
      known: known(quest.id),
      async before(node) {
        chapter.walk.turnTo = towards(you.at, show?.frame(key, node) ?? at.bell.body);
        if (show?.loud(node.cue)) talk.hush();
        await (show?.cues[node.cue] ?? cues[node.cue])?.();
      },
      after: ({ cue }) => show?.after[cue]?.(),
    });
  }

  function ring() {
    host?.chime();
    sound.bell(1318.5, 0, 0.07);
    sound.bell(1046.5, 0.35, 0.07);
  }
  /** What is brought to the island goes in here. */
  const entrance = () => (bell ? land.point(bell.takes) : { ...at.list.body, y: level(at.list.body) + TAKES });
  /** The next step of a quest: its talk, what it takes, and what comes of it. */
  async function advance(quest, next) {
    if (Object.keys(next.takes).length)
      chapter.flights.pass(next.takes, () => you.palm(), entrance, { wait: 0.3, first: () => noise.crate() });
    const { answers, stopped } = await speak(quest, next.talk);
    shows.get(quest.id)?.over();
    if (stopped) return;
    const had = lived();
    chapter.gained(chapter.attempt({ do: 'step', quest: quest.id, answers }), {
      x: you.at.x,
      y: you.at.y + 2.2,
      z: you.at.z,
    });
    if (!had && lived()) lately = true;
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

  const DO = {
    async ring() {
      await chapter.scene(atBell, async () => {
        const on = running();
        const show = on?.ready ? shows.get(on.quest.id) : null;
        const grand = Boolean(show?.grand(on.next.talk));
        // On a stage one stands where the show wants one.
        await stand(grand ? show.stand : at.bell, at.bell.body);
        atBell();
        ring();
        if (grand) show.begin();
        await game.wait(1.1);
        if (!store.knows(id)) {
          await chat('hello');
          store.meets(id);
          store.save();
          if (isNews()) await proclaim();
        } else if (on?.ready) await advance(on.quest, on.next);
        else if (on?.next.wait) await speak(on.quest, on.next.wait);
        else await chat(hoisted() ? 'again' : lived() ? 'lived' : 'still');
        if (grand) show.end();
      });
      proud();
    },
    async mail() {
      const quest = waiting();
      if (!quest) return;
      noise.page();
      await chapter.scene(atBell, async () => {
        store.meets(id);
        await stand(at.bell, at.bell.body);
        atBell();
        await game.wait(0.4);
        await advance(quest, rules.stepOf(quest));
      });
    },
    /** Goes in. If somebody's mouth is the door, they open it. */
    async enter(room) {
      const { way, door, texts } = rooms.get(room);
      await chapter.scene(atBell, async () => {
        await stand(way[0], way[1]);
        door?.gape(WIDE);
        noise.door();
        if (door && texts.open) talk.say(about.host, texts.open, { free: true });
        await game.wait(0.7);
        const { seconds, at: spot } = strides(way);
        chapter.walk.guide(seconds, spot);
        await game.wait(Math.max(0.1, seconds - 0.8));
        await game.dim(true);
        door?.gape(0);
      });
      game.go('hall', { isle: id, room });
    },
    list: () => chapter.open(listPanel),
    swap: () => chapter.open(() => swapPanel({ lead: terms() })),
    marvel(law) {
      marvels.look(law, lawOf(law).curio);
      noise.page();
      chapter.redraw();
    },
    ...polls?.DO,
    boat: () => chapter.open(boatPanel),
    times: (slide) => chapter.open(() => timesPanel(slides.get(slide), timesOf(slides.get(slide).about))),
    /** To the start of a slide: on foot if it is near, and else one is there all of a sudden. */
    async slide(slide) {
      const { start } = slides.get(slide).one;
      await chapter.scene(
        () => chapter.walk.look(0),
        async () => {
          const { x, z } = land.spot(start.at);
          if (!start.room && Math.hypot(you.at.x - x, you.at.z - z) < start.reach + 1) {
            const { seconds, at: spot } = strides([{ ...chapter.walk.at }, ...start.way.map(land.point)]);
            chapter.walk.guide(seconds, spot);
            await game.wait(Math.max(0.1, seconds - 0.8));
          }
          await game.dim(true);
        },
      );
      game.go('slide', { isle: id, slide });
    },
    deliver(order, n) {
      const had = lived();
      // It is taken in, and the bell rings.
      const outcome = chapter.hand({ do: 'deliver', order, count: Number(n) }, entrance, {
        high: 2.4,
        long: 0.95,
        most: 10,
        first() {
          noise.crate();
          host?.chime();
          sound.bell(1318.5, 0, 0.05);
        },
      });
      if (!outcome.ok) return;
      const board = at.list.body;
      chapter.gained(outcome, { ...board, y: level(board) + 2.2 });
      host?.feel('happy', 4);
      if (!outcome.news.some(({ what }) => what === 'lived')) return;
      leap();
      if (!had) {
        lately = true;
        chapter.shut();
        proud();
      }
    },
    async hoist() {
      hoisting = true;
      const outcome = chapter.attempt({ do: 'hoist' });
      if (!outcome.ok) {
        hoisting = false;
        return;
      }
      store.meets(id);
      const plot = outcome.news.find(({ what }) => what === 'plot');
      await chapter.scene(atMast, async () => {
        const { walk } = chapter;
        await stand(at.mast, at.mast.body);
        await game.wait(0.5);
        land.hoist(pennantOf(state.flag));
        hoisting = false;
        for (let i = 0; i < 9; i += 1)
          sound.tone(392 * 2 ** (i / 9), { at: i * 0.31, seconds: 0.16, level: 0.035, type: 'triangle' });
        host?.feel('amazed', 4);
        await game.wait(3.1);
        sound.fanfare();
        you.hop(3);
        you.feel('happy', 8);
        leap();
        for (const { actor } of chapter.folk.here.values()) {
          actor.hop(3);
          actor.feel('happy', 6);
          actor.wave(2);
        }
        await game.wait(1.8);
        if (about.talks?.hoisted) {
          await stand(at.bell, at.bell.body);
          game.stageTalk(atBell);
          host?.feel('caring', 7);
          await chat('hoisted');
        }
        if (plot) {
          game.stageTalk(atPlot(grounds[plot.plot]));
          await game.wait(2.8);
        } else chapter.gained(outcome);
        walk.slow = 1;
      });
      if (plot) game.hint(signs.plot, 8);
    },
    ...cargo(
      game,
      () => chapter.open(boatPanel),
      () => ({
        flights: chapter.flights,
        shore: { x: you.at.x + Math.sin(you.turn) * 0.7, y: you.at.y + 0.35, z: you.at.z + Math.cos(you.turn) * 0.7 },
      }),
    ),
    cast() {
      const outcome = store.act({ do: 'sail', crew: store.me.crew });
      if (outcome.ok) game.go('sail');
      else game.hint(because(outcome), 4);
    },
  };

  /* ---------------------------------------------------------------- what one stands at */

  const berth = { ...land.spot(sea.berth.at), turn: sea.berth.turn * DEG };
  const quay = { ...land.spot(places.quay.at), turn: places.quay.turn * DEG };
  /** A place near the one where one gets off the boat: so far along it, towards its bow, and so far away from it. */
  const nearQuay = (along, off) => {
    const [s, c] = [Math.sin(berth.turn), Math.cos(berth.turn)];
    const across = off * Math.sign((quay.x - berth.x) * c - (quay.z - berth.z) * s);
    return land.terrain.settle({ x: quay.x + s * along + c * across, z: quay.z + c * along - s * across });
  };
  /** Somebody who has come along waits beside the boat. */
  const mate = { ...land.spot(places.mate.at), face: places.mate.turn * DEG };
  /** What can be done at each of these places, if the island has it. */
  const OFFERS = {
    bell: {
      large: true,
      look: true,
      offer() {
        const inside = waysIn('bell');
        if (!inside.length) return button('ring', 'Klingeln', 'door');
        // Whoever is waited for rings first.
        const first = Boolean(running()?.ready);
        return {
          buttons: [
            { act: 'ring', label: 'Klingeln', icon: 'talk', main: first },
            ...inside.map((room, n) => enters(room, !first && !n)),
          ],
        };
      },
    },
    mail: {
      offer: () => (waiting() ? button('mail', 'Post herausnehmen', 'list') : { title: signs.empty, buttons: [] }),
    },
    list: { look: true, offer: () => button('list', 'Liste lesen', 'list') },
    swap: { offer: () => button('swap', 'Tauschen', 'crate') },
    mast: {
      offer() {
        if (hoisted()) return { title: 'Hier weht dein Wimpel.', buttons: [] };
        if (lived()) return button('hoist', 'Wimpel hissen', 'pennant');
        return { title: signs.bare, words: signs.how, buttons: [] };
      },
    },
    law: {
      look: true,
      offer() {
        const { id: law, next } = lawNow();
        const { title, text: says } = lawOf(law);
        const [one, two] = next.map((other) => lawOf(other).title);
        const asks = decrees.next.replace('{one}', one).replace('{other}', two);
        return { title: `${decrees.today}: ${title}`, words: `${says} ${asks}`, buttons: [] };
      },
    },
  };
  const extras = [
    ...Object.entries(at).map(([what, place]) => ({ id: what, ...place, stop: 0.3, ...OFFERS[what] })),
    ...all((show) => show.extras),
    ...atSlides,
    ...relics,
    ...(polls ? [polls.thing] : []),
    {
      id: 'quay',
      large: true,
      ...quay,
      r: places.quay.reach,
      stop: 0.4,
      body: { ...berth, r: 2.5, tall: 5.4 },
      offer: () => button('boat', 'Zum Boot', 'sail'),
    },
  ];
  /** All spots of a kind, as places in the world. */
  const spread = (table) =>
    Object.fromEntries(Object.entries(table).map(([kind, list]) => [kind, list.map(land.spot)]));
  const goods = at.swap && { ...at.swap.body, y: level(at.swap.body) + places.swap.high };
  const site = {
    id,
    counters: Object.fromEntries(goods ? about.trades.map(({ by }) => [by, goods]) : []),
    spots: spread(spots),
    plots: grounds,
    height: land.terrain.height,
    yard: [about.place.x, about.place.z],
    extras,
    outside: Object.fromEntries(
      Object.keys(actors)
        .filter((who) => who !== 'you')
        .map((who) => [who, [mate]]),
    ),
  };
  const isle = new Isle(game, { site, terrain: land.terrain, parent: game.scene });

  /* ---------------------------------------------------------------- who turns up there */

  const wilds = spread(haunts);
  const holes = wilds.icehole ?? [];
  for (const { x, z } of holes) {
    const ice = hole();
    ice.position.set(x, level({ x, z }), z);
    isle.root.add(ice);
  }
  land.terrain.put('holes', { circles: holes.map((one) => ({ ...one, r: HOLE.r })), boxes: [] });
  function whereabouts(haunt, n) {
    const spot = wilds[haunt]?.[n];
    return spot ? { ...spot, y: level(spot) + (haunt === 'icehole' ? HOLE.high : 0) } : null;
  }

  const settled = residents(game, {
    isle: id,
    land,
    chapter: () => chapter,
    atHost: atBell,
    taken: (who) => all((show) => Boolean(show.has?.(who))).includes(true),
  });
  /** What everybody there wants to see or hear once: who has come to stay, and which law holds. */
  async function herald() {
    const { news } = settled;
    if (news) await chapter.scene(news.look, news.tell);
    else if (isNews()) await chapter.scene(atBell, proclaim);
    else return;
    quiet = -LATER;
  }

  /* ---------------------------------------------------------------- all of it */

  const chapter = ashore(game, {
    isle,
    terrain: land.terrain,
    start: () => quay,
    // All who have slept here get up at the same time, so each of them has a place of their own.
    wake: () => {
      const here = Object.values(store.world.players).filter(({ at, lot }) => at === id && lot < store.me.lot);
      return { ...nearQuay(...BESIDE[here.length]), turn: quay.turn };
    },
    own: together(
      settled,
      wild(game, { island: id, parent: isle.root, places: whereabouts, chapter: () => chapter }),
      outdoors(game, () => chapter),
      // The own boat lies between the quay and those of the others.
      boarding(game, {
        island: id,
        chapter: () => chapter,
        edge: (n) => nearQuay(0.9 + 0.7 * n, -0.4),
        over: () => [game.boat.seat(0)],
      }),
      {
        DO,
        /** The doors one can walk against. The second place on the way in is the threshold. */
        *doors() {
          for (const by of Object.keys(at))
            for (const { way } of waysIn(by)) yield { id: by, sill: way[1], leads: towards(way[0], way[1]), wide: 0.8 };
        },
        guest: (who) => remarks[who]?.ashore,
        enter() {
          chapter.visible = true;
          marvels.hush();
          quiet = 0;
        },
        refresh() {
          for (const show of shows.values()) show.refresh();
          land.refresh(store.world.islands[id], { mail: Boolean(waiting()) });
          records();
          polls?.refresh();
          if (!mast || hoisting || hoisted() === land.flies) return;
          if (hoisted()) land.hoist(pennantOf(state.flag), { still: true });
          else land.lower();
        },
        move(t, dt, { busy }) {
          const wet = chapter.folk.here.get('fluffi');
          game.tub.visible = Boolean(wet);
          if (wet) game.tub.position.set(wet.x, level(wet), wet.z);
          const [gaze = { x: you.at.x, y: you.at.y + 1.2, z: you.at.z }] = all(({ gaze: one }) => one);
          chapter.live(t, dt, gaze);
          game.shore.lamp(0, game.boat.lantern, 5.5);
          chapter.light();
          if (!busy) chapter.walk.face(land.fronts);
          quiet = busy ? Math.min(quiet, 0) : quiet + dt;
          if (quiet > SOON) herald();
        },
      },
    ),
  });
  /** Where the boat lies while something else needs its room. */
  Object.defineProperty(chapter, 'berth', { get: () => all((show) => show.berth(berth))[0] ?? null });
  Object.defineProperty(chapter, 'visible', {
    get: () => land.visible,
    set(on) {
      land.visible = isle.root.visible = on;
      for (const { root } of shows.values()) root.visible = on;
      settled.look();
    },
  });
  /** Somebody may answer the bell who lives elsewhere. As long as one is here they are heard above it. */
  let elsewhere = null;
  const { enter, leave } = chapter;
  function hears(on) {
    const { host: who } = about;
    if (!who || !bell || land.people.has(who)) return;
    if (on) elsewhere = talk.people.get(who);
    const [x, z] = bell.body.at;
    const head = land.point([x, bell.body.tall + 0.5, z]);
    talk.people.set(who, on ? { ...elsewhere, actor: null, head: () => head } : elsewhere);
  }
  return Object.assign(chapter, {
    enter(args) {
      hears(true);
      enter(args);
    },
    leave(to) {
      const { walk } = chapter;
      // All islands share one camera, and the next one has its front somewhere else.
      if (walk.facing) walk.angle.yaw = walk.facing.yaw;
      walk.facing = null;
      leave(to);
      hears(false);
    },
    land,
    host,
    mate,
    residents: settled,
    /** Whatever goes on there by itself, also while one looks at it from the boat. gaze: whom those with eyes look at. */
    live(t, dt, gaze) {
      for (const show of shows.values()) show.move(t, dt);
      settled.live(dt, gaze);
      land.move(t, dt, gaze, game.wind);
    },
    /** Where one stands in front of the door of a room. */
    porch: (room) => rooms.get(room).way[0],
    /** One comes out of there again. */
    outOf(room) {
      const { way, door } = rooms.get(room);
      const [first, ...rest] = [...way].reverse();
      game.go(id, { from: { ...first, turn: towards(first, rest[0]), yaw: (bell?.view.turn ?? 0) * DEG } });
      chapter.scene(atBell, async () => {
        eye.jump();
        door?.gape(WIDE);
        game.dim(false);
        await game.wait(0.25);
        const { seconds, at: spot } = strides([first, ...rest]);
        await chapter.walk.guide(seconds, spot);
        door?.gape(0);
        noise.latch();
        game.keys.clear();
        chapter.walk.slow = 1;
      });
    },
    records,
    /** One gets up again at the start of a slide, without having been down. */
    offSlide(slide) {
      const { start } = slides.get(slide).one;
      if (start.room) {
        game.go('hall', { isle: id, room: start.room, slide });
        return;
      }
      const [first, ...rest] = [...start.way].reverse().map(land.point);
      game.go(id, { from: { ...first, turn: towards(first, rest[0]) } });
      game.dim(false);
    },
    /** The first lamp is the lantern of the boat. */
    light: () => land.lamps.forEach((lamp, n) => game.shore.lamp(1 + n, lamp, lamp.r)),
    /** What one sees from the boat while it is being made fast, and whom one looks at. */
    arrival: (upright) => land.view(places.quay.view, upright),
    face: () => land.people.get(about.host)?.face() ?? { ...mate, y: level(mate) + 1.2 },
    /** Where one gets off the boat, and where whoever has come along does. */
    start: { ...quay, yaw: places.quay.camera * DEG, y: level(quay) },
    crew: { ...mate, y: level(mate) },
    /** Where the guests on board get off, each next to whoever has steered. */
    beside: (n) => ({
      ...nearQuay(...BESIDE[n]),
      turn: quay.turn,
      yaw: places.quay.camera * DEG,
    }),
  });
}
