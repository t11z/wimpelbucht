/*
 * Whoever lives on an island out of a pack, or in one of its rooms, and stays where they are: one goes there, talks to
 * them and brings them something. Where that is and what one sees meanwhile comes with the pack. Some of them come to stay
 * only once there is room for them. From then on they are there, and nobody misses how they arrive: everybody sees it once,
 * as soon as they know the island and have a moment to look around.
 */
import * as THREE from 'three';
import { towards } from '../actors.js';
import { art } from '../packs/art.js';
import { swimmer } from './aunt.js';
import { atPerson } from './offers.js';
import { content, store } from './store.js';
import { tell } from './tales.js';
import { Wares } from './wares.js';
import { nameOf, text } from './words.js';

const DEG = Math.PI / 180;
/** Whoever is as tall as a house takes a present at this height. */
const TALL = 2.8;
/** The figures of the game that can come to stay, by the name the pack asks for. */
const FIGURES = { aunt: swimmer };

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
export const portrait = (game, ground, view) => () => {
  const { eye, stage } = game;
  const [w, h] = stage.size;
  const { beside, low } = game.room();
  const { points, look, ...more } = ground.view(view, w < h);
  eye.show(points, look, {
    ...more,
    margins: [h < 520 ? 84 : w < 700 ? 150 : 170, w < 700 ? 14 : 50, low],
    beside,
    pace: 2.2,
  });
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
    };
  });
  /** Whoever comes with a drawing is on the island as soon as they live there. A figure of the game is asked for itself. */
  const actorOf = ({ who, own }) => own ?? land.people.get(who);
  const lives = ({ who }) => !content.cast[who].stays || store.world.islands[id].traces.includes(who);

  /** Looks who is there. Whoever takes part in a show is not at home meanwhile. */
  function look(one) {
    const { who, own } = one;
    const there = lives(one) && Boolean(actorOf(one)) && (one.comes || known(who)) && !taken(who);
    if (own) own.root.visible = there && land.visible;
    if (there === one.there) return;
    one.there = there;
    if (there) {
      one.before = talk.people.get(who) ?? null;
      const { actor, head } = actorOf(one);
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

  return {
    /** Everybody who is there now, for the maps: { who, x, z }. */
    get here() {
      return all.filter(({ there }) => there).map(({ who, place: { body } }) => ({ who, x: body.x, z: body.z }));
    },
    /** Somebody has come to stay, and one has not seen it yet. It is told to whoever knows the island. */
    get news() {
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
            offer: () => atPerson(one.who, { fresh: Boolean(chapter().folk.fresh(one.who)) }),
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
      }
    },
  };
}
