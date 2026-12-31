/*
 * The chapter on an island out of a pack. One rings for whoever lives there, takes the post out of the mailbox, brings
 * what the island is missing, swaps things, and hoists the own pennant at the mast. Which of that there is, where it is
 * and what it is called comes with the island. How it is done is written here, and it is the same everywhere.
 */
import { beforeSeat } from '@wimpelbucht/packs/ground';
import { isPerch, seatOn } from '@wimpelbucht/packs/haunts';
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { SEAT, towards } from '../actors.js';
import { art } from '../packs/art.js';
import { toneOf } from '../packs/draw.js';
import { lighter } from '../packs/lamps.js';
import { landOf } from '../packs/land.js';
import { aboardOf, askable, mates, visits } from '../voyage/crew.js';
import { pennantOf } from '../voyage/emblems.js';
import { ancestors } from './ancestors.js';
import { ashore } from './ashore.js';
import { ballot } from './ballot.js';
import { boarding } from './boarding.js';
import { cargo } from './cargo.js';
import { cheering } from './cheers.js';
import { dawning } from './dawning.js';
import { seen } from './drawn.js';
import { hole, perch, RESTS, guests as wild } from './guests.js';
import { WIDE } from './hall.js';
import { Isle } from './isle.js';
import { Marvels } from './marvels.js';
import { outdoors } from './outdoors.js';
import { boatPanel, listPanel, swapPanel, timesPanel } from './panels.js';
import { rowOf } from './party.js';
import { peeping } from './peeping.js';
import { residents } from './residents.js';
import { ribbons } from './ribbons.js';
import { sleuth } from './sleuth.js';
import { KINDS } from './slide.js';
import { together } from './spots.js';
import { content, ME, store } from './store.js';
import { begun, tell } from './tales.js';
import { stateVisit } from './visit.js';
import { visit, visitors } from './visitors.js';
import { strides } from './walk.js';
import { because, giverOf, nameOf, secondsOf, signsOf, text } from './words.js';

const DEG = Math.PI / 180;
/** What the game itself puts on for a quest, by the name the pack asks for. */
const SHOWS = { aunt: stateVisit };
/** How wide a hole in the ice is, and how far above the ice whoever looks out of it. */
const HOLE = { r: 0.82, high: 0.03 };
/** What one touches of the door of a room. And whatever is wider than this is as large as a house. Metres. */
const LEAF = { r: 0.8, tall: 2.3 };
const VAST = 2;
/** Where the others get off, seen from whoever has steered: so far along the boat, and so far away from it. */
const BESIDE = [
  [0, 0],
  [-0.9, -0.7],
  [0.5, -1.1],
  [-0.5, -1.7],
];
/** So many lamps can burn at once, besides that of the boat, and one that does not. */
const LAMPS = 5;
const DARK = { x: 0, y: -100, z: 0, r: 1 };
/** What is brought flies to the bell, or, where nobody lives, up to the board. */
const TAKES = 1.2;
/** From so far away somebody still says something when another one gets their seat. */
const NEAR = 15;
/** Whoever has come has so many seconds to look around before they are told what is new, and as many more before the next. */
const [SOON, LATER] = [0.5, 3.5];
/** So many leaps in a row are worth a word. */
const ROW = 3;
const button = (act, label, icon) => ({ buttons: [{ act, label, icon, main: true }] });

/** Is this somebody who walks about, and not a thing that is alive? */
const hasLegs = (who) => Boolean(art.cast[who]?.figure ?? art.cast[who]?.body);

export function abroad(game, id) {
  const { talk, actors, sound, noise, eye, stage, state } = game;
  const { you } = actors;
  const about = content.islands[id];
  const { places, plots, spots, haunts, sea, laws: looks, homes } = art.islands[id];
  const signs = signsOf(id);
  const { lines, laws: decrees, cheers: said } = text(about);
  const land = landOf(game.scene, id);
  const level = ({ x, z }) => land.point([x - about.place.x, 0, z - about.place.z]).y;
  const lights = lighter(LAMPS);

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
  /** Somebody with legs is not at the bell all day. They come when it rings, and then go on with what they have been doing. */
  const walks = hasLegs(about.host) && content.cast[about.host].lives === id;
  /** Whoever the island belongs to. */
  const host = land.people.get(about.host)?.actor ?? (walks ? actors[about.host] : null);
  const leap = () => {
    for (const { actor } of land.people.values()) actor.jump();
    for (const { actor } of chapter.folk.here.values()) {
      actor.hop(3);
      actor.feel('happy', 6);
    }
  };

  /* ---------------------------------------------------------------- what this island asks for */

  /** The quests that go on there, at the "bell" or at the "mail"box, and the one that has its turn. */
  const goingOn = (where) => begun(id).filter(({ quest }) => (art.quests[quest.id]?.at ?? 'bell') === where);
  const running = (where) => goingOn(where)[0] ?? null;
  /** A quest nobody has begun yet. Its letter waits in the mailbox. */
  const waiting = () => quests.find((quest) => !store.me.quests[quest.id]) ?? null;
  const hoisted = () => store.me.pennants.includes(id);
  const lived = () => Boolean(store.me.lived[id]?.length);
  /** The pennant is on its way up, and nobody else touches it. */
  let hoisting = false;

  /* ---------------------------------------------------------------- where one looks */

  const { bell, mail, mast } = places;
  const at = Object.fromEntries(
    ['bell', 'mail', 'list', 'swap', 'mast', 'law'].flatMap((what) =>
      places[what] ? [[what, seen(land.place(places[what]))]] : [],
    ),
  );
  /** Whoever has something to say there, and the child beside them. */
  const talksAt = (place) => () => {
    const [w, h] = stage.size;
    const { beside, low } = game.room();
    const { points, look, ...view } = land.view(place.view, w < h);
    eye.show(points, look, {
      ...view,
      margins: [h < 520 ? 150 : w < 700 ? 176 : 190, w < 700 ? 14 : 50, low],
      beside,
      pace: 2,
    });
  };
  const atBell = talksAt(bell);
  /** Letters are read beside the bell, unless the mailbox has a place of its own. */
  const post = mail?.view ? { ground: at.mail, look: talksAt(mail) } : { ground: at.bell, look: atBell };
  const atMast = () => {
    const [w, h] = stage.size;
    const flat = h < 520;
    const { points, look, ...view } = land.view(mast.view, w < h);
    eye.show(points, look, { ...view, margins: [flat ? 24 : 90, w < 700 ? 14 : 40, flat ? 14 : 70], pace: 1.5 });
  };
  const grounds = plots.map(([x, z, r, turn]) => ({ ...land.spot([x, z]), r, turn: turn * DEG }));
  const atPlot = (ground) => () => {
    const { x, z, r, turn } = ground;
    const y = level(ground);
    const points = [
      [x - r, y, z - r],
      [x + r, y, z - r],
      [x - r, y, z + r],
      [x + r, y, z + r],
      [x, y + 3, z],
    ];
    eye.show(points, new THREE.Vector3(x, y + 0.6, z), {
      yaw: turn + 0.2,
      pitch: 0.42,
      margins: [110, 40, 120],
      nearest: 9,
      pace: 1.5,
    });
  };
  /** Whoever the island belongs to comes running to a place, if that is what they do. face: what they look at there. */
  async function bring(spot, face) {
    if (!walks) return;
    const place = land.spot(spot);
    await chapter.folk.summon(about.host, { ...place, face: towards(place, face) });
  }
  /** where: "bell" or "mast". */
  async function comes(where) {
    await bring(places[where].comes, you.at);
    if (walks) chapter.walk.turnTo = towards(you.at, host.at);
  }
  const goes = () => walks && chapter.folk.dismiss(about.host);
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

  /* ---------------------------------------------------------------- what there is to cheer about */

  const cheers = cheering(game, {
    island: id,
    who: about.host,
    words: walks ? said : {},
    terrain: land.terrain,
    chapter: () => chapter,
  });
  const tapes = ribbons(game, { land, chapter: () => chapter, tore: cheers.tore });
  /** One leap after the other, as walk.js counts them. */
  let leaps = null;

  /* ---------------------------------------------------------------- its rooms */

  /**
   * Every room there: { id, texts, way: from in front of its door to where nobody sees one any more, mouth: whose mouth the
   * door is, and door: they themselves }.
   */
  const rooms = new Map(
    about.rooms.map((room) => {
      const { way, mouth } = art.rooms[room.id].entry;
      return [
        room.id,
        { id: room.id, texts: text(room), way: way.map(land.point), mouth, door: land.people.get(mouth)?.actor },
      ];
    }),
  );
  /** Nobody walks into a house where they have never rung. */
  const waysIn = () => (store.knows(id) ? [...rooms.values()] : []);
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
    const go = button(`slide:${slide}`, texts.go, KINDS[one.kind].icon);
    const { x, z } = land.slides.get(slide).course.at(land.slides.get(slide).course.long);
    const waits = { at: off.at, reach: 1.5, body: { at: [x, z], r: 0.8, tall: 1.1 } };
    return [
      ...(start.room ? [] : [{ id: `start ${slide}`, ...seen(land.place(start)), stop: 0.35, offer: () => go }]),
      {
        id: `sledge ${slide}`,
        ...seen(land.place(waits)),
        stop: 0.35,
        // Nobody rides from down here who has not seen yet how one gets up there. So they are shown the way.
        offer: () => (store.me.slides[slide] ? go : button(`find:${slide}`, 'Zur Abfahrt', KINDS[one.kind].icon)),
      },
      {
        id: `board ${slide}`,
        ...seen(land.place(board)),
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
    return [{ id: `law ${law}`, ...seen(land.place(curio)), stop: 0.35, when, offer: () => marvels.offer(law) }];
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
    host?.jump?.();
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
  /** One of the talks that belong to the island itself. From the evening on it may be another one. */
  const chat = (of) => {
    const dark = `${of}-dark`;
    const key = about.talks[dark] && rules.phaseOf(content, store.world) !== 'day' ? dark : of;
    return tell(game, {
      talk: about.talks[key],
      lines,
      key,
      who: about.host,
      known: store.isle.traces,
      before: ({ cue }) => cues[cue]?.(),
    });
  };
  /** Who has come running to the mailbox, and whose voice comes out of it meanwhile, with what they were before. */
  const [called, voices] = [new Set(), new Map()];
  /** Whoever is not there and has something to say all the same is heard out of the mailbox. */
  function sounds(who, there) {
    if (voices.has(who) !== there) return;
    if (there) {
      talk.people.set(who, voices.get(who));
      voices.delete(who);
      return;
    }
    const own = talk.people.get(who);
    const { body } = at.mail;
    const head = new THREE.Vector3(body.x, level(body) + body.tall + 0.3, body.z);
    voices.set(who, own);
    talk.people.set(who, { ...own, actor: null, head: () => head });
  }
  /**
   * Whoever has the next word at the mailbox comes to it, if they are on the island at all. What somebody has written, or
   * somebody says who is far away, one hears out of the box. Returns whom one looks at.
   */
  async function calls({ who, cue }) {
    const { body } = at.mail;
    const still = land.people.has(who);
    const near =
      cue !== 'letter' &&
      (still || (Boolean(mail.comes[who]) && rules.whereabouts(content, store.world, who)?.island === id));
    sounds(who, near);
    // A thing stays where it stands, whoever talks to it.
    if (!near || still) return body;
    if (!called.has(who)) {
      called.add(who);
      const place = land.spot(mail.comes[who]);
      talk.hush();
      await chapter.folk.summon(who, { ...place, face: towards(place, you.at) });
    }
    return actors[who].at;
  }
  /** Where one rings whoever the island belongs to is heard, and everybody one can see. All others have written. */
  function answers({ who = about.host }) {
    const there = who === about.host || land.people.has(who) || chapter.folk.here.has(who);
    sounds(who, there);
    return there ? at.bell.body : at.mail.body;
  }
  /** Everybody has their own voice again. */
  function silence() {
    for (const [who, own] of voices) talk.people.set(who, own);
    voices.clear();
  }
  /** Everybody goes on with what they have been doing. */
  function adjourn() {
    silence();
    for (const who of called) chapter.folk.dismiss(who);
    called.clear();
  }
  /** One talk of a quest. calls(node): somebody has to be asked for the next line. */
  function speak(quest, key, { calls: asks } = {}) {
    const show = shows.get(quest.id);
    // A show brings along everybody who has something to say in it.
    asks ??= show ? () => at.bell.body : answers;
    return tell(game, {
      talk: quest.talks[key],
      lines: text(quest).lines,
      key,
      who: about.host,
      known: known(quest.id),
      async before(node) {
        chapter.walk.turnTo = towards(you.at, show?.frame(key, node) ?? (await asks(node)));
        if (show?.loud(node.cue)) talk.hush();
        await (show?.cues[node.cue] ?? cues[node.cue])?.();
      },
      after: ({ cue }) => show?.after[cue]?.(),
    });
  }

  function ring() {
    land.ring();
    sound.bell(1318.5, 0, 0.07);
    sound.bell(1046.5, 0.35, 0.07);
  }
  /** What is brought to the island goes in here. */
  const entrance = () => (bell ? land.point(bell.takes) : { ...at.list.body, y: level(at.list.body) + TAKES });
  /** The next step of a quest: its talk, what it takes, and what comes of it. False if one has broken off. */
  async function advance(quest, next, how) {
    if (Object.keys(next.takes).length)
      chapter.flights.pass(next.takes, () => you.palm(), entrance, { wait: 0.3, first: () => noise.crate() });
    const { answers, stopped } = await speak(quest, next.talk, how);
    shows.get(quest.id)?.over();
    if (stopped) return false;
    const had = lived();
    chapter.gained(chapter.attempt({ do: 'step', quest: quest.id, answers }), {
      x: you.at.x,
      y: you.at.y + 2.2,
      z: you.at.z,
    });
    if (!had && lived()) lately = true;
    return true;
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

  /** Into one of its rooms. to: the slide that begins in there, for whoever is on the way to it. */
  async function goesIn(room, { to = null } = {}) {
    const { way, mouth, door, texts } = rooms.get(room);
    await chapter.scene(atBell, async () => {
      await stand(way[0], way[1]);
      door?.gape(WIDE);
      noise.door();
      if (door && texts.open) talk.say(mouth, texts.open, { free: true });
      await game.wait(0.7);
      const { seconds, at: spot } = strides(way);
      chapter.walk.guide(seconds, spot);
      await game.wait(Math.max(0.1, seconds - 0.8));
      await game.dim(true);
      door?.gape(0);
    });
    game.go('hall', { isle: id, room, to });
  }

  const DO = {
    async ring() {
      await chapter.scene(atBell, async () => {
        const on = running('bell');
        const show = on?.ready ? shows.get(on.quest.id) : null;
        const grand = Boolean(show?.grand(on.next.talk));
        // On a stage one stands where the show wants one.
        await stand(grand ? show.stand : at.bell, at.bell.body);
        atBell();
        ring();
        if (grand) show.begin();
        await game.wait(walks ? 0.5 : 1.1);
        await comes('bell');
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
      adjourn();
      goes();
      proud();
    },
    /** Takes the letter out, or goes on with what it began if that happens here. */
    async mail() {
      const letter = waiting();
      const on = letter ? { quest: letter, next: rules.stepOf(letter), ready: true } : running('mail');
      if (!on) return;
      const how = mail.view ? { calls } : {};
      if (letter) noise.page();
      await chapter.scene(post.look, async () => {
        // Whoever reads a letter beside the bell has met who lives there.
        if (!mail.view) store.meets(id);
        await stand(post.ground, post.ground.body);
        post.look();
        await game.wait(0.4);
        if (!on.ready) await speak(on.quest, on.next.wait, how);
        for (let now = on; now?.ready && (await advance(now.quest, now.next, how)); ) {
          // Whoever the next step needs may be standing there already, and then it goes on at once.
          now = goingOn('mail').find(({ quest }) => quest === on.quest);
          if (Object.keys(now?.next.takes ?? {}).length) break;
        }
      });
      adjourn();
      proud();
    },
    /** Goes in. If somebody's mouth is the door, they open it. */
    enter: (room) => goesIn(room),
    /**
     * Goes all the way up to where a slide begins, as somebody would do it who knows where that is. Whoever has something
     * better to do on the way only has to walk somewhere else.
     */
    async find(slide) {
      const { one, texts } = slides.get(slide);
      const { start } = one;
      const { walk } = chapter;
      game.hint(texts.seat.words, 7);
      if (!start.room) {
        const { x, z } = land.spot(start.at);
        if (await walk.to(x, z, 0.35)) await DO.slide(slide);
        return;
      }
      const [{ x, z }] = rooms.get(start.room).way;
      if (!(await walk.to(x, z, 0.35))) return;
      // It is somebody's roof. One rings first.
      if (!store.knows(id)) await DO.ring();
      if (store.knows(id)) await goesIn(start.room, { to: slide });
    },
    list: () => chapter.open(listPanel),
    swap: () => chapter.open(() => swapPanel({ lead: terms() })),
    marvel(law) {
      marvels.look(law, lawOf(law).curio);
      noise.page();
      chapter.redraw();
    },
    ...polls?.DO,
    boat: () => chapter.open(boat),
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
          land.ring();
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
        for (const { actor } of chapter.folk.here.values()) actor.wave(2);
        await game.wait(1.8);
        if (about.talks?.hoisted) {
          if (walks) {
            await comes('mast');
            chapter.face(about.host);
          } else {
            await stand(at.bell, at.bell.body);
            game.stageTalk(atBell);
          }
          host?.feel('caring', 7);
          await chat('hoisted');
        }
        if (plot) {
          game.stageTalk(atPlot(grounds[plot.plot]));
          await game.wait(2.8);
        } else chapter.gained(outcome);
        walk.slow = 1;
      });
      goes();
      if (plot) game.hint(signs.plot, 8);
    },
    ...cargo(
      game,
      () => chapter.open(boat),
      () => ({
        flights: chapter.flights,
        shore: { x: you.at.x + Math.sin(you.turn) * 0.7, y: you.at.y + 0.35, z: you.at.z + Math.cos(you.turn) * 0.7 },
      }),
    ),
    /** Somebody else is asked to come along. */
    mate(who) {
      const before = asked ?? store.me.crew;
      if (who === before) return;
      asked = who;
      noise.yes();
      const one = chapter.folk.here.get(before);
      // A visitor who loses the seat gets home without any help.
      if (one && visits(before, id) && Math.hypot(one.x - you.at.x, one.z - you.at.z) < NEAR)
        talk.say(before, aboardOf(before).yields, { free: true });
      chapter.open(boat);
    },
    async cast() {
      const { folk } = chapter;
      const crew = asked ?? store.me.crew;
      const deed = { do: 'sail', crew };
      const one = folk.here.get(crew);
      // Whoever still looks around drops everything and comes running.
      if (crew && !store.why(deed) && !(one && !one.track && Math.hypot(one.x - mate.x, one.z - mate.z) < 1))
        await chapter.scene(null, () => folk.summon(crew, mate));
      const outcome = store.act(deed);
      folk.dismiss(crew);
      if (outcome.ok) game.go('sail');
      else game.hint(because(outcome), 4);
    },
  };
  /** Who has been asked to come along on the way back. As long as nobody has, it is whoever came along on the way here. */
  let asked = null;
  /** The boat, and who could come along. Nobody asks whether whoever came along wants to go back. */
  function boat() {
    const { crew } = store.me;
    const all = rowOf(ME).length > 1 ? [] : askable(id).sort((a, b) => (b === crew) - (a === crew));
    return boatPanel(all.some((who) => who !== crew) ? mates(all, asked ?? crew) : '');
  }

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
      vast: at.bell.body.r > VAST,
      look: true,
      offer() {
        const inside = waysIn();
        if (!inside.length) return button('ring', signs.ring, 'door');
        // Whoever is waited for rings first.
        const first = Boolean(running('bell')?.ready);
        return {
          buttons: [
            { act: 'ring', label: signs.ring, icon: 'talk', main: first },
            ...inside.map((room, n) => enters(room, !first && !n)),
          ],
        };
      },
    },
    mail: {
      offer() {
        if (waiting()) return button('mail', 'Post herausnehmen', 'list');
        const on = running('mail');
        return on && (on.ready || on.next.wait)
          ? button('mail', 'Am Briefkasten reden', 'talk')
          : { title: signs.empty, buttons: [] };
      },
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
    // Whoever points at a door means that door, however large the house around it is.
    ...[...rooms.values()].map((room) => {
      const [out, sill] = room.way;
      return seen({
        id: `door ${room.id}`,
        x: out.x,
        z: out.z,
        r: 1,
        lead: -1,
        stop: 0.35,
        body: { x: sill.x, z: sill.z, ...LEAF },
        when: () => store.knows(id),
        offer: () => ({ buttons: [enters(room, true)] }),
      });
    }),
    seen({
      id: 'quay',
      large: true,
      ...quay,
      r: places.quay.reach,
      stop: 0.4,
      body: { ...berth, r: 2.5, tall: 5.4 },
      offer: () => button('boat', 'Zum Boot', 'sail'),
    }),
  ];
  /** All spots of a kind, as places in the world. */
  const spread = (table) =>
    Object.fromEntries(Object.entries(table).map(([kind, list]) => [kind, list.map(land.spot)]));
  const goods = at.swap && { ...at.swap.body, y: level(at.swap.body) + places.swap.high };
  /** Where somebody stays for a while, and what they do there, as folk.js wants it. */
  const stays = ({ at: place, turn, seat, from, act = null, stay }) => {
    // What one sits on is in the way. So one stops in front of it or beside it, turns around and sits down from there.
    const stops = seat ? beforeSeat({ at: place, turn, from }) : place;
    return {
      ...land.spot(stops),
      face: turn * DEG,
      ...(seat && { seat: seat - SEAT, onto: place.map((v, n) => v - stops[n]) }),
      act,
      stay,
    };
  };
  /** What somebody does out of doors who has a house there. */
  const habits = (who, habit) => {
    const one = homes[who]?.habits[habit];
    return one ? { ...one, places: one.places.map(stays) } : null;
  };
  /** What somebody looks at who is only here for a visit. An island without any stops is seen from the quay. */
  const stops = Object.fromEntries(
    Object.entries(art.islands[id].stops).map(([stop, one]) => [stop, { ...stays(one), when: one.when }]),
  );
  const looksAround = Object.keys(stops).length ? (who) => visit(who, id, { mate, stops }) : null;
  /** Somebody has come along because of whom one had to fetch them. They run ahead as soon as they are ashore. */
  function awaits(who) {
    const spot = mail?.comes[who];
    if (!spot || !goingOn('mail').some(({ next }) => next.needs.some(({ crew }) => crew === who))) return null;
    const place = land.spot(spot);
    return { habit: 'awaited', from: mate, pace: 3.6, places: [{ ...place, face: towards(place, at.mail.body) }] };
  }
  const site = {
    id,
    counters: Object.fromEntries(goods ? about.trades.map(({ by }) => [by, goods]) : []),
    spots: spread(spots),
    plots: grounds,
    height: land.terrain.height,
    yard: [about.place.x, about.place.z],
    homes: Object.fromEntries(
      Object.entries(homes).map(([who, one]) => [who, { ...land.spot(one.at), turn: one.turn * DEG }]),
    ),
    flags: Object.fromEntries(Object.entries(homes).map(([who, { flag }]) => [who, toneOf(art.islands[id], flag)])),
    habits,
    awaits,
    visits: looksAround,
    cheers,
    /** What one can sit on there. More of it may come with every list. */
    get seats() {
      return land.seats;
    },
    extras,
    outside: Object.fromEntries(
      Object.keys(actors)
        .filter((who) => who !== 'you')
        .map((who) => [who, [mate]]),
    ),
  };
  const isle = new Isle(game, { site, terrain: land.terrain, parent: game.scene });
  const search = sleuth(game, { island: id, land, chapter: () => chapter });
  const peeps = peeping(game, { island: id, land, chapter: () => chapter, solves: (hole) => search.solves(hole) });

  /* ---------------------------------------------------------------- who turns up there */

  /** What the game itself puts on the ground for them: how it is made, how wide it is, and how high up one sits or swims there. */
  const BASES = { icehole: [hole, HOLE.r, HOLE.high], meadow: [perch, 0.4, RESTS] };
  /**
   * All places where somebody may turn up, by their haunts. Where a pack has put something up for them they are at some
   * point of it, whoever wants to meet them has to stand at a certain place, and it may have a lid that opens.
   */
  const bases = [];
  const wilds = Object.fromEntries(
    Object.entries(haunts).map(([haunt, all]) => [
      haunt,
      all.map((place, n) => {
        if (isPerch(place)) {
          const [x, y, z] = seatOn(place, art.haunts[haunt]?.at ?? [0, 0, 0]);
          const lid = land.lids.get(`${haunt} ${n}`) ?? null;
          return { ...land.spot([x, z]), y, stand: land.spot(place.stand), turn: place.turn * DEG, lid };
        }
        const spot = land.spot(place);
        const [make, r, high] = BASES[haunt] ?? [];
        if (!make) return { ...spot, y: level(spot) };
        const base = make();
        base.position.set(spot.x, level(spot), spot.z);
        base.rotation.y = n * 2.1;
        isle.root.add(base);
        bases.push({ ...spot, r });
        return { ...spot, y: level(spot) + high };
      }),
    ]),
  );
  land.terrain.put('holes', { circles: bases, boxes: [] });
  const whereabouts = (haunt, n) => wilds[haunt]?.[n] ?? null;

  const mornings = dawning(game, { isle: id, land, chapter: () => chapter, stand, stays });
  const settled = residents(game, {
    isle: id,
    land,
    chapter: () => chapter,
    atHost: atBell,
    taken: (who) => all((show) => Boolean(show.has?.(who))).includes(true),
  });
  /** What everybody there wants to see or hear once: that it is morning, who has come to stay, and which law holds. */
  async function herald() {
    const news = mornings.news ?? settled.news;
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
      mornings,
      wild(game, { island: id, parent: isle.root, places: whereabouts, chapter: () => chapter }),
      ancestors(game, { island: id, land, chapter: () => chapter }),
      outdoors(game, () => chapter),
      // The own boat lies between the quay and those of the others.
      boarding(game, {
        island: id,
        chapter: () => chapter,
        edge: (n) => nearQuay(0.9 + 0.7 * n, -0.4),
        over: () => [game.boat.seat(0)],
      }),
      peeps,
      search,
      visitors(id, () => chapter),
      {
        DO,
        /** The doors one can walk against. The second place on the way in is the threshold. */
        *doors() {
          for (const { id: room, way } of waysIn())
            yield { id: `door ${room}`, sill: way[1], leads: towards(way[0], way[1]), wide: 0.8 };
        },
        enter() {
          chapter.visible = true;
          asked = null;
          marvels.hush();
          quiet = 0;
        },
        refresh() {
          for (const show of shows.values()) show.refresh();
          land.refresh(store.world.islands[id], {
            mail: Boolean(waiting()),
            phase: rules.phaseOf(content, store.world),
          });
          records();
          polls?.refresh();
          if (!mast || hoisting || hoisted() === land.flies) return;
          if (hoisted()) land.hoist(pennantOf(state.flag), { still: true });
          else land.lower();
        },
        move(t, dt, { busy }) {
          if (peeps.inside) return;
          const wet = chapter.folk.here.get('fluffi');
          game.tub.visible = Boolean(wet);
          if (wet) game.tub.position.set(wet.x, level(wet), wet.z);
          const [gaze = { x: you.at.x, y: you.at.y + 1.2, z: you.at.z }] = all(({ gaze: one }) => one);
          chapter.live(t, dt, gaze);
          game.shore.lamp(0, ...game.boat.light);
          chapter.light(dt);
          tapes.move(dt);
          const { leaps: done } = chapter.walk;
          if (done !== leaps && done.many && done.many % ROW === 0) cheers.leapt();
          leaps = done;
          game.laws.hush = settled.hush(you.at);
          if (!busy) chapter.walk.face(land.fronts);
          quiet = busy ? Math.min(quiet, 0) : quiet + dt;
          if (quiet > SOON) herald();
        },
      },
    ),
  });
  /** Where the boat lies while something else needs its room. */
  Object.defineProperty(chapter, 'berth', { get: () => all((show) => show.berth(berth))[0] ?? null });
  /** What the pages of the others are told besides where one is: how far up one keeps the sun, and that one pulls at it. */
  for (const what of ['sees', 'hauls']) Object.defineProperty(chapter, what, { get: () => mornings[what] });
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
    if (!who || !bell || walks || land.people.has(who)) return;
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
      cheers.ends();
      // All islands share one camera, and the next one has its front somewhere else.
      if (walk.facing) walk.angle.yaw = walk.facing.yaw;
      walk.facing = null;
      leave(to);
      silence();
      hears(false);
    },
    land,
    host,
    mate,
    residents: settled,
    /** Whatever goes on there by itself, also while one looks at it from the boat. gaze: whom those with eyes look at. */
    live(t, dt, gaze) {
      for (const show of shows.values()) show.move(t, dt);
      mornings.live(dt);
      settled.live(dt, gaze);
      land.move(t, dt, gaze, game.wind);
      game.dark.moored.set(id, land.moored);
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
    bring,
    goes,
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
    /** The first lamp is the lantern of the boat. The others are those nearest to somebody. */
    light(dt, { x, y = 1, z } = you.at) {
      const burn = lights(land.lamps, { x, y, z }, dt);
      // Whatever burns in somebody's hand takes the place of the lamp that is farthest away.
      const { spared } = game.shore;
      for (let n = 0; n < LAMPS; n += 1) {
        const lamp = burn[n] ?? DARK;
        if (spared && n === LAMPS - 1) game.shore.lamp(1 + n, spared.at, spared.r);
        else game.shore.lamp(1 + n, lamp, lamp.r);
      }
    },
    /** What one sees from the boat while it is being made fast, and whom one looks at. */
    arrival: (upright) => land.view(places.quay.view, upright),
    greeter: () => land.people.get(about.host)?.face() ?? { ...mate, y: level(mate) + 1.2 },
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
