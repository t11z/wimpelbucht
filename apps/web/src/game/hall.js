/*
 * The chapter in a room out of a pack: one that is entered on an island and that is there only once. One goes in through
 * its door, which may be somebody's mouth, talks to whoever is in there, looks out of its windows, reads what is on show
 * in its museum, and marvels at everything else. Which of that there is, and where, comes with the pack. How it is done
 * is written here, and it is the same in every room.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { towards } from '../actors.js';
import { art } from '../packs/art.js';
import { roomOf } from '../packs/room.js';
import { ballot } from './ballot.js';
import { gaze } from './gaze.js';
import { Marvels } from './marvels.js';
import { atPerson } from './offers.js';
import { onFoot } from './onfoot.js';
import { museumPanel } from './panels.js';
import { content, store } from './store.js';
import { tell } from './tales.js';
import { strides, Walk } from './walk.js';
import { Wares } from './wares.js';
import { nameOf, text } from './words.js';

const DEG = Math.PI / 180;
/** Whoever is as tall as a house takes a present at this height. */
const TALL = 2.8;
/** How far a mouth opens for whoever goes through it. 1 is as far as while it speaks. */
export const WIDE = 2.2;
const button = (act, label, icon) => ({ buttons: [{ act, label, icon, main: true }] });

/** All that somebody has ever been given, each kind once, with whom it came from. The last one first. */
function giftsFor(who) {
  const { players, shelves } = store.world;
  const days = new Map((shelves[who] ?? []).map(({ good, day }) => [good, day]));
  const all = new Map();
  for (const [id, { presents }] of Object.entries(players))
    for (const good of presents[who] ?? []) all.set(good, [...(all.get(good) ?? []), id]);
  return [...all]
    .map(([good, by]) => ({ good, by, day: days.get(good) ?? 0 }))
    .sort((a, b) => b.day - a.day || a.good.localeCompare(b.good));
}

/** island(id): the chapter outside. */
export function hall(game, island) {
  const { talk, actors, noise, eye, stage, shore, scene } = game;
  const { you } = actors;
  const walk = new Walk(game, { terrain: null, child: you, angle: { yaw: 0, pitch: 0.22, dist: 9.4 } });
  /** Every room that somebody has been to, by its id: { room, about, texts, slides, people, wares, marvels, ballot }. */
  const rooms = new Map();
  let here = null;
  /** How somebody is known to the talks as long as one is outside. */
  let outside = [];

  function open(isle, id) {
    if (rooms.has(id)) return rooms.get(id);
    const all = content.islands[isle].rooms;
    const n = all.findIndex((one) => one.id === id);
    const room = roomOf(scene, id, { island: isle, n });
    const { museum, votes } = room.places;
    const { host } = content.islands[isle];
    const one = {
      room,
      about: all[n],
      texts: text(all[n]),
      /** The slides that begin in there. */
      slides: content.islands[isle].slides
        .filter(({ id: slide }) => art.slides[slide].start.room === id)
        .map((slide) => ({ id: slide.id, texts: text(slide), start: art.slides[slide.id].start })),
      people: peopleOf(room),
      wares: museum ? new Wares(room.group, { spots: museum.spots, room: museum.room, turn: museum.turn * DEG }) : null,
      marvels: new Marvels(game),
      ballot: votes
        ? ballot(game, {
            isle,
            votes,
            ground: room,
            chapter: () => chapter,
            counts() {
              for (const [who, { alive }] of one.people) if (who !== host) alive.jump();
            },
            thanks: (words) => talk.say(host, words, { mood: 'happy' }),
          })
        : null,
      /** The law everybody in there minds, and whether what is on show has been put there once already. */
      law: null,
      shown: false,
    };
    rooms.set(id, one);
    return one;
  }
  /** Everybody in there, as the talks and onfoot.js want them. */
  function peopleOf(room) {
    const all = Object.entries(art.rooms[room.id].people).map(([who, one]) => {
      const { actor, made } = room.people.get(who);
      const place = (at) => () => made.group.localToWorld(new THREE.Vector3(...at));
      const stands = {
        ...actor,
        at: place([0, 0, 0])(),
        turn: room.turn + made.group.rotation.y,
        figure: { height: Math.min(TALL, one.head[1]), root: made.group },
        hop: actor.jump,
        wave: actor.jump,
      };
      return [who, { ...one, alive: actor, actor: stands, head: place(one.head), face: place(one.face) }];
    });
    return new Map(all);
  }

  /* ---------------------------------------------------------------- where one looks */

  /** Whoever is as large as the room is seen from where the pack says, and the child with them. */
  function viewOf(who) {
    const { view } = here.people.get(who) ?? {};
    if (!view) return null;
    return () => {
      const [w, h] = stage.size;
      const { beside, low } = game.room();
      const { points, look, ...more } = here.room.view(view, w < h);
      eye.show(points, look, {
        ...more,
        margins: [h < 520 ? 84 : w < 700 ? 150 : 170, w < 700 ? 14 : 50, low],
        beside,
        pace: 2.2,
      });
    };
  }
  /** The light, the sky and the sea are those of the room, or those outside. */
  function inside(on) {
    const { room } = here;
    room.visible = on;
    shore.open = !on;
    island(room.island).visible = !on;
    stage.enter(on ? room : null);
    if (on) room.glow(shore.lamp);
    here.shut = null;
  }
  const glance = gaze(game, {
    here: () => here,
    chapter: () => chapter,
    island: () => island(here.room.island),
    inside,
  });
  /** Whose mouth the door is, if it is one. */
  const mouth = () => here.people.get(here.room.entry.mouth)?.alive ?? null;

  /* ---------------------------------------------------------------- what there is */

  const folk = {
    /** Nobody walks around in here. */
    here: new Map(),
    get known() {
      return Object.values(store.world.islands).flatMap(({ traces }) => traces);
    },
    fresh: (who) => (!store.me.greeted.includes(who) && rules.homeTalk(content, store.world, store.me, who)) || null,
  };

  const place = {
    walk,
    folk,
    person: (who) => here.people.get(who)?.actor,
    view: viewOf,
    /** What becomes of a present. */
    keeps: (who) => (who === here.about.museum ? 'Danach steht es im Museum.' : ''),
    *doors() {
      const { room } = here;
      const [at, from] = [room.spot(room.places.door.at), room.spot(room.places.door.from)];
      const leads = towards(at, from);
      const sill = { x: at.x + Math.sin(leads) * 0.6, z: at.z + Math.cos(leads) * 0.6 };
      yield { id: 'door', sill, leads, wide: 0.8 };
    },
    *things() {
      const { room, texts, people, marvels } = here;
      const { door, windows, museum } = room.places;
      yield {
        id: 'door',
        ...room.place(door),
        stop: 0.35,
        large: true,
        offer: () => button('out', texts.leave, 'out'),
      };
      if (windows)
        yield {
          id: 'windows',
          ...room.place(windows),
          stop: 0.4,
          large: true,
          at: glance.hit,
          offer: () => button('gaze', texts.view, 'scope'),
        };
      for (const [who, one] of people)
        yield {
          id: `person ${who}`,
          who,
          ...room.place(one),
          stop: 0.5,
          lead: 0.2,
          large: true,
          look: one.face(),
          // The signs of somebody as large as the room hang below their eyes, also where the room is a hand high.
          ...(one.view && { top: -1.35, large: false }),
          offer: () => atPerson(who, { fresh: Boolean(folk.fresh(who)) }),
        };
      if (museum)
        yield {
          id: 'museum',
          ...room.place(museum),
          stop: 0.4,
          large: true,
          offer: () => button('museum', texts.museum.name, 'book'),
        };
      for (const { id, texts: its, start } of here.slides)
        yield {
          id: `slide ${id}`,
          ...room.place(start),
          stop: 0.35,
          offer: () => button(`slide:${id}`, its.go, 'sledge'),
        };
      for (const [id, one] of Object.entries(room.curios))
        yield {
          id: `curio ${id}`,
          ...room.place(one),
          stop: 0.35,
          offer: () => marvels.offer(id),
        };
      if (here.ballot) yield here.ballot.thing;
    },
    refresh() {
      const { room, wares, about } = here;
      const { law = null } = store.world.islands[room.island];
      if (law && law.id !== here.law) {
        here.law = law.id;
        room.wear(art.islands[room.island].laws[law.id]?.wears ?? null);
      }
      here.ballot?.refresh();
      const all = about.museum ? giftsFor(about.museum).slice(0, wares.spots.length) : [];
      wares?.show(
        all.map(({ good }, n) => [n, good]),
        { still: !here.shown },
      );
      here.shown = true;
    },
    move(t, dt) {
      const { room, wares } = here;
      if (glance.on) glance.move(t, dt);
      else {
        const look = { x: you.at.x, y: you.at.y + 1.2, z: you.at.z };
        room.move(t, dt, { look, out: stage.out, dusk: shore.dusk });
        // Whenever they blink it gets dark in here for a moment.
        if (Math.abs(room.shut - (here.shut ?? 9)) > 0.004) {
          here.shut = room.shut;
          stage.daylight(stage.time);
        }
      }
      wares?.move(dt);
      return null;
    },
    leave() {
      glance.leave();
      walk.led?.done(false);
      walk.led = null;
    },
    DO: {
      gaze: glance.look,
      museum: () => chapter.open(() => museumPanel(here.texts.museum, giftsFor(here.about.museum))),
      /** Whoever touches the same thing again hears the next thing about it, and in the end the first one again. */
      marvel(id) {
        const { texts, marvels, room } = here;
        marvels.look(id, texts.curios[id]);
        const { swings } = room.curios[id];
        if (swings) {
          room.actors.get(swings).chime();
          noise.icicles();
        }
        chapter.redraw();
      },
      votes: () => here.ballot.DO.votes(),
      vote: (law) => here.ballot.DO.vote(law),
      /** Out through the hatch, and one sits at the start. */
      async slide(id) {
        const { room, slides } = here;
        const { way } = slides.find((one) => one.id === id).start;
        const { seconds, at } = strides([{ ...walk.at }, ...way.map(room.point)]);
        await chapter.scene(
          () => walk.look(0),
          async () => {
            noise.latch();
            walk.guide(seconds, at);
            await game.wait(Math.max(0.1, seconds - 0.8));
            await game.dim(true);
          },
        );
        game.go('slide', { isle: room.island, slide: id });
      },
      async out() {
        const { room } = here;
        const { at, from } = room.places.door;
        const way = [{ ...walk.at }, room.point([at[0], 0, at[1]]), room.point([from[0], 0, from[1]])];
        await chapter.scene(viewOf(room.entry.mouth) ?? (() => walk.look(0)), async () => {
          mouth()?.gape(WIDE);
          await game.wait(0.3);
          const { seconds, at: spot } = strides(way);
          walk.guide(seconds, spot);
          await game.wait(Math.max(0.1, seconds - 0.8));
          await game.dim(true);
          mouth()?.gape(0);
        });
        island(room.island).outOf(room.id);
      },
    },
  };

  /** What a line of a talk sets in motion. */
  const cues = {
    /** They shut their eyes. */
    dark: () => mouth()?.doze(1.5),
    drip: () => mouth()?.feel('caring', 5),
    gift: () => noise.star(),
  };
  /** Somebody is in there for the first time. */
  async function hello() {
    const { about, texts, room } = here;
    await game.wait(0.6);
    await tell(game, {
      talk: about.hello,
      lines: texts.lines,
      key: 'hello',
      who: content.islands[room.island].host,
      known: folk.known,
      before: ({ cue }) => cues[cue]?.(),
    });
    store.meets(`${room.island}.${room.id}`);
    store.save();
  }

  /** Somebody comes back in through the hatch above. */
  function climbsIn(id) {
    const { room, slides } = here;
    const { way } = slides.find((one) => one.id === id).start;
    const [first, ...rest] = way.map(room.point).reverse();
    walk.put(first.x, first.z, towards(first, rest[0]));
    walk.at.y = first.y;
    you.at.copy(walk.at);
    walk.angle.yaw = room.turn + room.places.door.camera * DEG;
    inside(true);
    chapter.begin();
    chapter.scene(
      () => walk.look(0),
      async () => {
        eye.jump();
        game.dim(false);
        const { seconds, at } = strides([first, ...rest]);
        await walk.guide(seconds, at);
        noise.latch();
        game.keys.clear();
      },
    );
  }

  const chapter = onFoot(game, place);
  Object.defineProperties(chapter, {
    /** The room one is in. */
    room: { get: () => here?.room ?? null },
    /** Whoever looks out of a window sees the weather. */
    outside: { get: () => glance.on },
  });
  const { leave } = chapter;
  return Object.assign(chapter, {
    /** isle: the island one comes from. room: which of its rooms. slide: one comes back from the start of this one. */
    enter({ isle, room: id, slide = null }) {
      here = open(isle, id);
      here.marvels.hush();
      const { room, people, about } = here;
      const { door } = room.places;
      outside = [...people].map(([who, { actor, head }]) => {
        const was = talk.people.get(who);
        talk.people.set(who, {
          name: nameOf(who),
          voice: content.cast[who].voice,
          pen: art.cast[who]?.pen,
          actor,
          head,
        });
        return [who, was];
      });
      // Whoever has a word to say in here and is somewhere else is heard from above.
      for (const { who } of Object.values(about.hello ?? {})) {
        const was = talk.people.get(who);
        if (who === 'you' || people.has(who) || outside.some(([one]) => one === who)) continue;
        talk.people.set(who, { ...was, actor: null, head: () => room.point([0, 3, 0]) });
        outside.push([who, was]);
      }
      walk.terrain = room.terrain;
      if (slide) {
        climbsIn(slide);
        return;
      }
      // Whoever comes in through somebody's mouth stops where one talks to them.
      const inner = art.rooms[id].people[room.entry.mouth]?.at;
      const [from, to, near] = [door.from, door.at, inner ?? door.at].map(([u, v]) => room.point([u, 0, v]));
      walk.put(from.x, from.z, towards(from, to));
      // The way in may lead below something one can walk on as well.
      walk.at.y = 0;
      you.at.copy(walk.at);
      walk.angle.yaw = room.turn + door.camera * DEG;
      inside(true);
      chapter.begin();
      chapter.scene(viewOf(room.entry.mouth) ?? (() => walk.look(0)), async () => {
        eye.jump();
        mouth()?.gape(WIDE);
        game.dim(false);
        const { seconds, at } = strides(inner ? [from, to, near] : [from, to]);
        await game.wait(0.25);
        await walk.guide(seconds, at);
        mouth()?.gape(0);
        // Whoever still holds the key that has brought them in would walk right out again.
        game.keys.clear();
        if (about.hello && !store.knows(`${isle}.${id}`)) await hello();
        walk.slow = 1;
      });
    },
    leave(id) {
      leave(id);
      for (const [who, was] of outside) if (was) talk.people.set(who, was);
      outside = [];
      inside(false);
      shore.lampsHome();
    },
  });
}
