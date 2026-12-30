/*
 * A state visit: how it is played, on the island of the pack that asks for it. aunt.js has everything one sees of it.
 * For a guest of this size the boat makes room, whoever has come along steps aside, and a gull that has business out at
 * sea is here for an hour.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { ease } from '../actors.js';
import { visit } from './aunt.js';
import { content, store } from './store.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The talks of the quest that are played on a stage: the carpet, and the visit itself. */
const STAGED = ['carpet', 'visit'];
/** On which side of the picture whoever speaks is. */
const SIDES = { aunt: 'right', herring: 'left', gull: 'left' };
/** What goes on while nobody needs the last line any more. */
const LOUD = ['carpet', 'arrive', 'anthem'];
/** Places in front of the door: to the right of it, and away from it. */
const [STAND, ASIDE, AWAY, BOOK, PAGES] = [
  [0.8, 7],
  [-6.3, 6.7],
  [13.5, 13],
  [3.3, 6.7],
  [3.72, 5.85],
];

/**
 * quest: the one it belongs to. land: its island. known(): what has been noted so far. chapter(): the one that goes on
 * there. What comes back is what abroad.js wants of a show.
 */
export function stateVisit(game, { quest, land, known, chapter }) {
  const { talk, actors, stage, eye } = game;
  const { you } = actors;
  const about = content.islands[quest.island];
  const host = land.people.get(about.host).actor;
  const { actor: herring } = land.people.get('herring');
  const floor = land.ground.level(0, 0);
  const guests = visit(game.scene, { game, host, herring, floor });
  /** A place in front of the iceberg: to the right, up, and towards the sea. */
  const front = (u, y, v) => host.group.localToWorld(V(u, y, v)).toArray();
  const spot = ([u, v]) => {
    const [x, , z] = front(u, 0, v);
    return { x, z };
  };
  const [stand, aside, away, book, pages] = [STAND, ASIDE, AWAY, BOOK, PAGES].map(spot);
  const turn = host.group.rotation.y;

  /** At a state visit all of them cannot be in one picture. The iceberg is in both, so the camera has a short way. */
  const atGuests = (who, side) => () => {
    const [w, h] = stage.size;
    const [upright, flat] = [w < h, h < 520];
    const { beside, low } = game.room();
    const views = {
      right: [front(-2.2, 0.5, 5), front(-1.9, 6.1, 3), front(11.2, 0.2, 4.2), front(8.4, 3.6, 4.2)],
      left: [front(-5.6, 0.5, 8), front(-5, 2.7, 7.7), front(2, 6.1, 3), front(2.4, 0.5, 5.6)],
      // An upright picture is too narrow for more than one of them.
      host: [front(-2, 0.5, 5.2), front(-1.9, 6.1, 3), front(2.4, 6.1, 3), front(3.6, 0.5, 5.6)],
      aunt: [front(2.6, 0.4, 4.6), front(9.6, 0.1, 4.2), front(7, 3.5, 4.2), front(9.4, 3.3, 4.2)],
      herring: [front(-3.4, 0.5, 5), front(-3.2, 2.3, 4.9), front(1.2, 3.4, 3.4), front(1.1, 0.5, 5.2)],
      gull: [front(-5.8, 0.4, 8), front(-5.5, 2.8, 7.7), front(-1.6, 3, 5), front(-1.4, 0.4, 5.6)],
    };
    const points = views[upright ? who : side] ?? views.host;
    const middle = points.reduce(([x, y, z], [a, b, c]) => [x + a / 4, y + b / 4, z + c / 4], [0, 0, 0]);
    eye.show(points, V(...middle), {
      yaw: turn - (side === 'right' ? 0.44 : 0.3),
      pitch: side === 'right' ? 0.2 : 0.14,
      margins: [flat ? 96 : w < 700 ? 176 : 190, w < 700 ? 14 : 44, low],
      beside,
      nearest: 6,
      pace: 1.9,
    });
  };

  /** Whom everybody looks at right now, and on which side of the picture they are. */
  let turned = null;
  let side = 'right';
  /** How much of the way the boat has made for the guest. */
  let room = 0;
  let makes = false;
  let atSea = null;
  /** Gives everything back in the end. */
  function clear(on) {
    makes = on;
    const { folk, mate } = chapter();
    for (const one of folk.here.values()) {
      const to = on ? { ...aside, face: turn - 2.6 } : mate;
      Object.assign(one, to);
      one.actor.place(to.x, floor, to.z, to.face);
    }
    if (on) {
      atSea = talk.people.get('gull');
      talk.people.set('gull', { ...atSea, actor: guests.bird, head: guests.head.gull });
    } else if (atSea) talk.people.set('gull', atSea);
  }

  return {
    root: guests.root,
    people: { aunt: { actor: guests.lady, head: guests.head.aunt } },
    /** Whoever is a guest right now is not at home. */
    has: (who) => who === 'aunt' && guests.here,
    grand: (id) => STAGED.includes(id),
    loud: (cue) => LOUD.includes(cue),
    stand,
    begin: () => clear(true),
    end: () => clear(false),
    /** Somebody is about to speak in a talk of the quest. Returns where one looks for them. */
    frame(id, { who = about.host, cue }) {
      if (STAGED.includes(id)) {
        side = SIDES[who] ?? side;
        // The carpet and the guest are what one wants to see while they arrive, whoever is about to speak.
        const comes = cue === 'arrive';
        game.stageTalk(
          atGuests(comes ? 'aunt' : who === about.host ? 'host' : who, comes || cue === 'carpet' ? 'right' : side),
        );
        turned = who;
      }
      return guests.at[who] ?? null;
    },
    over() {
      guests.playing(false);
      turned = null;
    },
    cues: {
      carpet: () => guests.lay(),
      blush: () => guests.blush(guests.here ? 1 : 0.34),
      async arrive() {
        store.self.seen.visit = store.world.day;
        guests.playing(true);
        host.feel('amazed', 6);
        await guests.arrive();
        you.feel('amazed', 3);
      },
      async anthem() {
        for (const { actor } of [{ actor: you }, ...chapter().folk.here.values()]) actor.feel('happy', 8);
        await guests.anthem(known());
        you.hop(2);
      },
      book: () => guests.open(),
    },
    after: { carpet: () => guests.mend() },
    extras: [
      {
        id: 'book',
        ...book,
        r: 1.5,
        stop: 0.3,
        look: true,
        body: { ...pages, r: 0.5, tall: 1.4 },
        when: () => guests.book.visible,
        offer: () => ({
          title: 'Gästebuch',
          words: 'Seite eins: „Kleines Land, großer Empfang. Ich komme wieder.“ Seite zwei ist auch für sie.',
          buttons: [],
        }),
      },
    ],
    /** What a visit has left behind, and whether it is still going on today. */
    refresh() {
      const run = store.me.quests[quest.id];
      const steps = quest.steps.map(({ id }) => id);
      const next = run && rules.stepOf(quest, run);
      const at = next ? steps.indexOf(next.id) : run ? steps.length : 0;
      guests.stay({
        laid: at > steps.indexOf('carpet'),
        here: store.self.seen.visit === store.world.day,
        written: store.world.islands[quest.island].traces.includes(quest.leaves),
      });
    },
    /** Whom the iceberg looks at instead of the child. */
    get gaze() {
      return (turned && guests.at[turned]) ?? null;
    },
    /** Where the boat is as long as it makes room, or null. from: where it lies otherwise. */
    berth(from) {
      return room < 0.004
        ? null
        : { x: from.x + (away.x - from.x) * room, z: from.z + (away.z - from.z) * room, turn: from.turn + 0.6 * room };
    },
    move(t, dt) {
      guests.move(t, dt);
      room += ((makes ? 1 : 0) - room) * ease(makes ? 1.3 : 2.2, dt);
    },
  };
}
