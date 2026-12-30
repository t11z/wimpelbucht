/*
 * Whoever an island belongs to comes to look when there is something to cheer about: the bell above a swing has rung,
 * somebody stands on a podium, has leapt over one hurdle after the other, or has run through a ribbon. They have something
 * new to say about it every time, and go on with what they have been doing as soon as it is over.
 */
import * as rules from '@wimpelbucht/rules/play';
import { towards } from '../actors.js';
import { content, store } from './store.js';

/** So far to the side of somebody they stand, and so far behind them, the best place first. Metres. */
const PLACES = {
  swing: [
    [2.3, 1.1],
    [2.3, -0.2],
    [2.8, 2.2],
    [3.1, 0.5],
  ],
  podium: [
    [1.55, -1],
    [1.9, -0.7],
    [2.4, -0.8],
    [2.9, -0.4],
    [1.2, -1.9],
  ],
  run: [
    [2.2, -1.2],
    [2.2, 0.4],
    [2.8, -2.4],
    [1.7, -2.6],
    [2.6, 1.6],
    [3.4, 0],
  ],
};
/**
 * Somebody who stands between a child and the camera is as bad as so many places further down in the list, and somebody of
 * whom one sees nothing but the back as so many.
 */
const [BETWEEN, BACK] = [6, 4];
/** After so many more hits, or cheers, there is something new to say about them. */
const EVERY = 3;
/** Nobody says something about every leap: not before so many seconds have gone by. */
const REST = 9;
/** From so far away they call what they have to say, and from further away they come running, once in so many seconds. */
const [NEAR, AGAIN] = [9, 30];
/** So long they stay with somebody who does not stand still. */
const STAYS = 5.5;

/**
 * who: the host of an island. words: what they say, by what there is to cheer about: swing, podium, hurdle and tape, each a
 * list of sentences. chapter: tells what goes on there. Whoever has no legs, or is not at home, stays where they are.
 */
export function cheering(game, { island, who, words, terrain, chapter }) {
  const { talk, eye, actors } = game;
  const { you } = actors;
  const host = actors[who];
  /** Whether they have come because of somebody, and how many times something has changed since. */
  let [here, turn] = [false, 0];
  let [said, came] = [-REST, -AGAIN];
  const isHome = () => rules.whereabouts(content, store.world, who).island === island;
  const can = (what) => Boolean(words[what]?.length) && store.knows(island) && isHome();

  function says(what) {
    const { seen } = store.self;
    const told = seen.cheers?.[island] ?? {};
    const n = told[what] ?? 0;
    seen.cheers = { ...seen.cheers, [island]: { ...told, [what]: n + 1 } };
    store.save();
    said = game.clock;
    // Whoever stands on a podium wants to be seen.
    talk.say(who, words[what][n % words[what].length], {
      free: true,
      mood: 'happy',
      spares: what === 'podium' ? 'you' : null,
    });
  }
  function jumps() {
    host.feel('happy', 4);
    host.hop(2);
  }
  /** The best free place beside somebody who looks that way, but rather not between them and the camera. */
  function beside(at, face, places) {
    const { yaw } = eye.now;
    return (
      [face + Math.PI / 2, face - Math.PI / 2]
        .flatMap((side) =>
          places.map(([out, back], n) => {
            const place = {
              x: at.x + Math.sin(side) * out - Math.sin(face) * back,
              z: at.z + Math.cos(side) * out - Math.cos(face) * back,
            };
            const between = Math.max(0, Math.cos(side - yaw));
            const turned = Math.max(0, -Math.cos(towards(place, at) - yaw));
            return { ...place, costs: n + BETWEEN * between + BACK * turned };
          }),
        )
        .sort((a, b) => a.costs - b.costs)
        .find((place) => terrain.free(place.x, place.z, 0.45)) ?? null
    );
  }
  async function comes(at, face, places) {
    const place = beside(at, face, places);
    if (!place) return false;
    here = true;
    turn += 1;
    await chapter().folk.summon(who, { ...place, face: towards(place, at) });
    return here;
  }
  function ends() {
    if (!here) return;
    here = false;
    chapter().folk.dismiss(who);
  }
  /** Nobody runs away in the middle of a sentence. */
  async function leaves(seconds) {
    turn += 1;
    const now = turn;
    await game.wait(seconds);
    if (now === turn) ends();
  }
  /** Somebody on a seat has done it for the n-th time, from 0 on. */
  async function again(what, n, seat, places) {
    if (!can(what)) return;
    if (n === 0) await comes(seat.rest, seat.face, places);
    if (!here) return;
    jumps();
    if (n % EVERY === 0) says(what);
  }
  /** Something to cheer about while somebody runs past. Whoever is near calls it, and else they come. */
  async function passing(what) {
    const { folk, busy } = chapter();
    if (!can(what) || busy || game.clock - said < REST || talk.bubble) return;
    const one = folk.here.get(who);
    // Whoever sleeps is not woken up by somebody who runs past.
    if (one?.sign === 'sleep' || rules.whereabouts(content, store.world, who).asleep) return;
    if (one && Math.hypot(one.x - you.at.x, one.z - you.at.z) < NEAR) {
      jumps();
      says(what);
      return;
    }
    if (game.clock - came < AGAIN) return;
    came = game.clock;
    if (!(await comes(you.at, you.turn, PLACES.run))) return;
    if (!talk.bubble) says(what);
    jumps();
    leaves(STAYS);
  }

  return {
    /** The bell above a swing has rung for the n-th time, from 1 on. */
    rang: (hits, seat) => again('swing', hits - 1, seat, PLACES.swing),
    /** Somebody is up there now, and has cheered for the n-th time since, from 0 on. */
    crowned: (times, seat) => again('podium', times, seat, PLACES.podium),
    /** So many leaps in a row. */
    leapt: () => passing('hurdle'),
    /** Somebody has just run through a ribbon. */
    tore: () => passing('tape'),
    /** Somebody gets up from a seat. */
    over() {
      if (!here) return;
      host.wave(1.6);
      leaves(2.6);
    },
    /** Where they stand and cheer, if they have come. */
    stands: () => (here ? (chapter().folk.here.get(who) ?? null) : null),
    ends,
  };
}
