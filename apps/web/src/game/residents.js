/*
 * Whoever lives on an island out of a pack, or in one of its rooms, and stays where they are: one goes there, talks to
 * them and brings them something. Where that is and what one sees meanwhile comes with the pack. Some of them come to stay
 * only once there is room for them. From then on they are there, and nobody misses how they arrive: everybody sees it once,
 * as soon as they know the island and have a moment to look around. Others are gone at some times of the day, and one sees
 * once how they leave.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { towards } from '../actors.js';
import { snore } from '../bay.js';
import { LEAVES } from '../packs/alive.js';
import { art } from '../packs/art.js';
import { swimmer } from './aunt.js';
import { atPerson } from './offers.js';
import { content, store } from './store.js';
import { tell } from './tales.js';
import { Touching } from './touching.js';
import { Wares } from './wares.js';
import { nameOf, text } from './words.js';

const DEG = Math.PI / 180;
/** Whoever is as tall as a house takes a present at this height. */
const TALL = 2.8;
/** The figures of the game that can come to stay, by the name the pack asks for. */
const FIGURES = { aunt: swimmer };
/** Whoever is within so many metres hears what somebody says in passing who leaves. */
const HEARS = 34;
/** What one does with somebody, and the sign for it. */
const HANDS = { purr: 'pet', sneeze: 'feather' };

/** Somebody who never walks, as onfoot.js wants whoever one talks to. at: where they take something. */
export const standing = (actor, { at, turn, tall, root }) => ({
  ...actor,
  at,
  turn,
  figure: { height: Math.min(TALL, tall), root },
  hop: actor.jump,
  wave: actor.jump,
});

/** What one sees while one talks to somebody large: what the pack says, and the child with them. ground: an island or a room. */
export const portrait =
  (game, ground, view, { card = false } = {}) =>
  () => {
    const { eye, stage } = game;
    const [w, h] = stage.size;
    const flat = h < 520;
    const { beside, low } = card ? { beside: 0, low: flat ? 76 : 150 } : game.room();
    const { points, look, ...more } = ground.view(view, w < h);
    const top = card ? (flat ? 14 : 90) : flat ? 84 : w < 700 ? 150 : 170;
    eye.show(points, look, { ...more, margins: [top, w < 700 ? 14 : 50, low], beside, pace: 2.2 });
  };

/**
 * All who live out of doors on this island. land: the island. chapter(): the one that goes on there. atHost: the camera on
 * whom the island belongs to. taken(who): they are part of a show right now, and not at home.
 */
export function residents(game, { isle: id, land, chapter, atHost, taken }) {
  const { talk } = game;
  const { you } = game.actors;
  const about = content.islands[id];
  const known = (who) => !content.homes[who].hello || store.knows(`${id}.${who}`);
  const touching = new Touching(game, { chapter });
  /** What everybody has said last, by whom and to what. */
  const said = new Map();

  const all = Object.entries(art.islands[id].people).map(([who, one]) => {
    const place = land.place(one);
    const { figure } = art.cast[who];
    const { stand, shelf } = one;
    const spot = stand && {
      ...land.point([stand.at[0], stand.above ?? 0, stand.at[1]]),
      turn: (stand.turn ?? 0) * DEG,
    };
    const own = figure ? FIGURES[figure](game, spot) : null;
    if (own) {
      land.group.parent.add(own.root);
      land.bear(own);
    }
    return {
      who,
      place,
      own,
      view: portrait(game, land, one.view),
      /** What one sees while they leave, and who comes to see that. */
      parting: one.parting && {
        look: portrait(game, land, one.parting.view),
        /** From where one looks after them. */
        after: portrait(game, land, one.parting.sky ?? one.parting.view),
        comes: one.parting.comes,
      },
      /** What else one can do with them, by its name: { does, name, lines, place }. */
      touches: new Map(
        Object.entries(one.touches).map(([touch, { does, place: own }]) => [
          touch,
          { does, ...text(content.homes[who]).touches[touch], place: own ? land.place(own) : null },
        ]),
      ),
      dozes: Boolean(one.dozes),
      hush: one.hush ?? 0,
      zzz: null,
      /** Where their presents stand. */
      wares: shelf
        ? new Wares(land.group, {
            spots: shelf.spots.map((at) => Object.values(land.own(land.point(at)))),
            room: shelf.room,
            turn: shelf.turn * DEG,
          })
        : null,
      shown: false,
      /** Whom the talks knew under this name before. */
      before: null,
      /** They are on their way in. */
      comes: false,
      there: false,
      /** They can be heard: also while they say goodbye, when nobody can go to them any more. */
      heard: false,
    };
  });
  /** Whoever comes with a drawing is on the island as soon as they live there. A figure of the game is asked for itself. */
  const actorOf = ({ who, own }) => own ?? land.people.get(who);
  const lives = ({ who }) =>
    (!content.cast[who].stays || store.world.islands[id].traces.includes(who)) &&
    rules.whereabouts(content, store.world, who)?.place !== 'away';

  /** Looks who is there. Whoever takes part in a show is not at home meanwhile. */
  function look(one) {
    const { who, own } = one;
    const heard = Boolean(actorOf(one)) && (one.comes || known(who)) && !taken(who);
    one.there = heard && lives(one);
    if (own) own.root.visible = one.there && land.visible;
    if (heard === one.heard) return;
    one.heard = heard;
    if (heard) {
      one.before = talk.people.get(who) ?? null;
      const { actor, head } = actorOf(one);
      if (one.dozes) actor.doze(Number.POSITIVE_INFINITY);
      talk.people.set(who, {
        name: nameOf(who),
        voice: content.cast[who].voice,
        pen: art.cast[who].pen,
        actor,
        head,
      });
    } else if (one.before) talk.people.set(who, one.before);
  }
  const find = (who) => all.find((one) => one.who === who && one.there) ?? null;
  /** Whoever is asleep has something to say to that as well. */
  function dreams(one) {
    if (!one.zzz && one.there) {
      const { x, y, z } = actorOf(one).head();
      one.zzz = snore(new THREE.Vector3(x, y - 1.2, z));
      one.zzz.group.scale.setScalar(1);
      land.group.parent.add(one.zzz.group);
    }
    if (!one.zzz) return;
    one.zzz.group.visible = one.there && land.visible;
    if (one.zzz.group.visible) one.zzz.move(game.clock, 1, game.eye.now.yaw);
  }
  /** They come, and everybody there has something to say to that. While there is something to be seen one looks there. */
  async function welcome(one) {
    const { who, view } = one;
    const { hello } = content.homes[who];
    await tell(game, {
      talk: hello,
      lines: text(content.homes[who]).lines,
      key: 'hello',
      who,
      known: store.world.islands[id].traces,
      async before({ who: speaker = who, cue }) {
        game.stageTalk(speaker === about.host && !cue ? atHost : view);
        chapter().walk.turnTo = towards(you.at, one.place.body);
        if (cue === 'wave') actorOf(one).actor.jump();
        if (cue !== 'arrive') return;
        talk.hush();
        one.comes = true;
        look(one);
        await one.own?.arrive();
      },
    });
    store.meets(`${id}.${who}`);
    store.save();
    one.comes = false;
  }

  /** The next of some lines that belong together, one after the other. */
  function next(key, lines) {
    const n = said.has(key) ? said.get(key) + 1 : store.world.day;
    said.set(key, n);
    return lines[n % lines.length];
  }

  /**
   * It is time to go for somebody, and one is there for the first time. Whoever has something to say to that comes along, and
   * all of them look on until nothing is left but the stars.
   */
  async function goodbye(one) {
    const { who, parting } = one;
    const { actor } = land.people.get(who);
    const { folk, walk } = chapter();
    const guests = Object.entries(parting.comes);
    land.stay();
    await Promise.all(
      guests.map(([other, spot]) => {
        const place = land.spot(spot);
        return folk.summon(other, { ...place, face: towards(place, one.place.body) });
      }),
    );
    walk.turnTo = towards(you.at, one.place.body);
    let goes = false;
    /** All look after them until there is hardly anything left to be seen. */
    async function leave() {
      if (goes) return;
      goes = true;
      talk.hush();
      game.stageTalk(parting.after);
      land.part(0.5);
      game.noise.skyward();
      await game.wait(1.6);
      you.wave();
      for (const [other] of guests) folk.here.get(other)?.actor.wave();
      await game.wait(LEAVES * 0.92 - 1.1);
    }
    await tell(game, {
      talk: content.homes[who].parting,
      lines: text(content.homes[who]).lines,
      key: 'parting',
      who,
      known: store.world.islands[id].traces,
      async before({ cue }) {
        if (cue === 'leave') await leave();
        if (!goes) game.stageTalk(parting.look);
        if (cue !== 'yawn') return;
        talk.hush();
        await yawn(actor);
      },
    });
    await leave();
    for (const [other] of guests) folk.dismiss(other);
    store.meets(`${id}.${who}.parting`);
    store.save();
  }
  /** Opens the eyes, shuts them again over the mouth, which opens as far as it goes, and is awake. */
  async function yawn(actor) {
    actor.doze(0);
    await game.wait(1.1);
    game.noise.yawn();
    actor.doze(1.7);
    actor.gape(2.6);
    await game.wait(1.5);
    actor.gape(0);
    await game.wait(0.8);
  }
  /** Whoever has seen that before only hears it in passing. */
  async function goesOn(one) {
    const { who, place } = one;
    const { actor } = land.people.get(who);
    land.stay();
    const near = Math.hypot(you.at.x - place.x, you.at.z - place.z) < HEARS;
    await yawn(actor);
    if (near && !chapter().busy) talk.say(who, next(`${who} goes`, text(content.homes[who]).goes), { free: true });
    await game.wait(1.4);
    land.part();
    if (near) game.noise.skyward();
  }
  /** Somebody whose time is over and who waits for a goodbye. Before anybody knows the island nobody can say it. */
  const leaving = (seen) =>
    all.find(({ who }) => land.leaving.includes(who) && store.knows(`${id}.${who}.parting`) === seen);

  /** One strokes somebody, or whatever else one can do with them. */
  async function touch(who, name) {
    const one = find(who);
    const { does, lines, place } = one.touches.get(name);
    const { body } = place ?? one.place;
    const { above = 0, tall } = body;
    const from = { x: body.x, y: land.terrain.floorAt(body.x, body.z) + above + tall / 2, z: body.z };
    chapter().walk.turnTo = towards(you.at, from);
    talk.hush();
    touching.begin({
      who,
      does,
      actor: actorOf(one).actor ?? actorOf(one),
      from,
      says: () => talk.say(who, next(`${who} ${name}`, lines), { free: true }),
    });
  }
  const button = (who, name, { does, name: label }) => ({
    act: `touch:${who}:${name}`,
    label,
    icon: HANDS[does],
    plain: true,
  });

  return {
    DO: { touch },
    /** Everybody who is there now, for the maps: { who, x, z }. */
    get here() {
      return all.filter(({ there }) => there).map(({ who, place: { body } }) => ({ who, x: body.x, z: body.z }));
    },
    /** Somebody has come to stay, and one has not seen it yet. It is told to whoever knows the island. */
    get news() {
      const last = store.knows(id) && leaving(false);
      if (last) return { look: last.parting.look, tell: () => goodbye(last) };
      const one = store.knows(id) ? all.find((other) => lives(other) && !known(other.who) && !taken(other.who)) : null;
      if (!one) return null;
      const { who: first = one.who } = content.homes[one.who].hello.begin;
      return { look: first === about.host ? atHost : one.view, tell: () => welcome(one) };
    },
    person(who) {
      const one = find(who);
      if (!one) return null;
      const { actor, face } = actorOf(one);
      const { x, z, tall } = one.place.body;
      const at = new THREE.Vector3(x, land.terrain.floorAt(x, z), z);
      return standing(actor, {
        at,
        turn: towards(at, one.place),
        tall: Math.max(tall, face().y - at.y),
        root: one.own?.root,
      });
    },
    view: (who) => find(who)?.view ?? null,
    keeps: (who) => (find(who)?.wares ? 'Danach steht es hier.' : undefined),
    *things() {
      for (const one of all)
        if (one.there)
          yield {
            id: `person ${one.who}`,
            who: one.who,
            ...one.place,
            stop: 0.35,
            lead: 0.2,
            large: true,
            look: actorOf(one).face(),
            offer: () =>
              atPerson(one.who, {
                fresh: Boolean(chapter().folk.fresh(one.who)),
                more: [...one.touches].flatMap(([name, own]) => (own.place ? [] : [button(one.who, name, own)])),
              }),
          };
      for (const one of all)
        if (one.there)
          for (const [name, own] of one.touches)
            if (own.place)
              yield {
                id: `touch ${one.who} ${name}`,
                ...own.place,
                stop: 0.35,
                lead: 0.3,
                offer: () => ({ buttons: [{ ...button(one.who, name, own), plain: false, main: true }] }),
              };
    },
    /** Whoever is there is seen as long as the island is. */
    look: () => all.forEach(look),
    refresh() {
      for (const one of all) {
        look(one);
        const goods = lives(one) ? (store.world.shelves[one.who] ?? []) : [];
        one.wares?.show(
          goods.slice(-one.wares.spots.length).map(({ good }, n) => [n, good]),
          { still: !one.shown },
        );
        one.shown = true;
      }
    },
    /** Whatever they do by themselves, also while one looks at the island from the boat. gaze: where the child is, or the boat. */
    live(dt, gaze) {
      for (const one of all) {
        look(one);
        one.wares?.move(dt);
        if (one.there) one.own?.move(dt, Math.hypot(gaze.x - one.place.x, gaze.z - one.place.z));
        if (one.dozes) dreams(one);
      }
      const last = store.knows(id) ? leaving(true) : null;
      if (last && !chapter().busy) goesOn(last);
      touching.move(dt);
    },
    /** Is somebody asleep whom one would wake with a loud word there? */
    hush: ({ x, z }) =>
      all.some(({ there, hush, place: { body } }) => there && hush && Math.hypot(x - body.x, z - body.z) < hush),
    leave: () => touching.clear(),
  };
}
