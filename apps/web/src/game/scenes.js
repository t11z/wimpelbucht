/*
 * What one only sees through the telescope: short plays out on the water and in quiet corners of the island. Each of
 * them is a list of beats. A beat has a sentence, lasts at least as long as it takes to read it, and says what happens
 * meanwhile. Nothing of this touches the rules.
 *
 * A play is written as one sees it: x goes to the right, y up and z towards whoever looks. Metres, y = 0 is the water.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { heightAt } from '../land.js';
import { splashes } from '../voyage/creatures.js';
import { Flurry } from './flurry.js';
import { LAND } from './plays/land.js';
import { SEA } from './plays/sea.js';
import { content, store } from './store.js';
import { Band } from './tunes.js';

/**
 * All plays, the best to begin with first. when: what has to be true for it, tip: what the logbook tells about that,
 * log: what the logbook says afterwards, make(stage): sets it up and returns its beats.
 */
const PLAYS = [...SEA, ...LAND].sort((a, b) => a.rank - b.rank);
export const play = (id) => PLAYS.find((one) => one.id === id);

/** So many plays are on each time one climbs up. */
const MOST = 3;
/** How long it takes to read a sentence. Children take their time. */
const reading = (say) => (say ? 1.7 + say.length * 0.066 : 0);

/* ------------------------------------------------------------------ the programme */

/** Which plays one has seen: { id: [on which day first, as the how manyth of all last] }. */
const seen = () => (store.self.seen.plays ??= {});

/** Can this be on right now? folk: who is out on the island. */
function fits({ when = {} }, { folk, isle }) {
  const { weather, season } = rules.skyOver(content, store.world, isle.id);
  const { phase, sky, not, who, after = 0, seasons } = when;
  if (phase && !phase.includes(rules.phaseOf(content, store.world))) return false;
  if (sky && !sky.includes(weather)) return false;
  if (not?.includes(weather) || (seasons && !seasons.includes(season))) return false;
  if (who) {
    // Whoever is on the way home, or sits at the fire with the others, has no time for this.
    const one = folk.here.get(who);
    if (!one || one.leaves || one.along || one.plan.late || one.plan.swims) return false;
  }
  return Object.keys(seen()).length >= after;
}
/** What is on now: whatever one has not seen yet, and after that what was longest ago. */
export function programme(place) {
  const known = seen();
  const last = ({ id }) => known[id]?.[1] ?? 0;
  return PLAYS.filter((one) => fits(one, place))
    .sort((a, b) => last(a) - last(b))
    .slice(0, MOST)
    .map(({ id }) => id);
}
export function note(id) {
  const known = seen();
  known[id] = [known[id]?.[0] ?? store.world.day, 1 + Math.max(0, ...Object.values(known).map(([, n]) => n))];
  store.save();
}
/** The pages of the logbook: all plays in the order in which one has seen them, then the ones that are still missing. */
export function logbook() {
  const known = seen();
  return PLAYS.map(({ id, log, tip = 'Kommt noch.' }) =>
    known[id] ? { id, day: known[id][0], log } : { id, tip },
  ).sort((a, b) => (a.day ?? 1e6) - (b.day ?? 1e6));
}

/* ------------------------------------------------------------------ the stage */

export class Theatre {
  /** The play that is on, or null. */
  on = null;
  /** child: how whoever looks stands up there, { angle, turn, high }. reach(wide): from how far one sees so many metres. */
  constructor(game, chapterOf, { child, reach }) {
    Object.assign(this, { game, chapterOf, child, reach });
    this.band = new Band(game.sound);
  }

  /** Sets up a play. eyes: where whoever looks stands, { x, z }. False if there is no room for it today. */
  open(id, eyes) {
    this.close();
    const about = play(id);
    const { game } = this;
    const chapter = this.chapterOf();
    const place = typeof about.at === 'function' ? about.at(chapter, eyes) : about.at;
    if (!place) return false;
    const { x, z, turn = Math.atan2(eyes.x - x, eyes.z - z) } = place;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    game.scene.add(group);
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const lent = [];
    const drops = splashes(group);
    const flurry = new Flurry(group);
    const stage = {
      game,
      group,
      turn,
      noise: game.noise,
      sound: game.sound,
      chapter,
      place,
      child: this.child,
      add: (...all) => (group.add(...all), all[0]),
      splash: (px, pz, size = 1, y = 0) => drops.at(px, pz, size, y),
      burst: (kind, at, how) => flurry.burst(kind, at, how),
      /** From the picture to the world, and how high the ground is there. */
      world: (px, pz) => ({ x: x + px * c + pz * s, z: z - px * s + pz * c }),
      ground: (px, pz) => heightAt(x + px * c + pz * s, z - px * s + pz * c),
      /** Where one looks: a point in the picture, and how many metres of it fit into the lens. pace: how fast it gets there. */
      look: ({ x: px = 0, y = 1, z: pz = 0, wide = 8, pitch = 0.1, yaw = 0, pace = 2.2 }) => {
        const p = stage.world(px, pz);
        stage.view = { at: new THREE.Vector3(p.x, y, p.z), yaw: turn + yaw, wide, pitch, pace, z: pz };
      },
      /** So many metres in front of the lens. */
      near: (far) => stage.view.z + this.reach(stage.view.wide) * Math.cos(stage.view.pitch) - far,
      /** Somebody who lives here plays along. Until it is over they belong to the play. */
      borrow: (who) => {
        const one = chapter.folk.here.get(who);
        one.lent = true;
        lent.push(one);
        const { actor } = one;
        actor.figure.root.visible = true;
        return {
          actor,
          /** face: 0 looks at whoever looks, a quarter turn is to the right. */
          put(px, pz, face = null, y = null) {
            const p = stage.world(px, pz);
            const high = y ?? Math.max(heightAt(p.x, p.z), -0.1);
            actor.at.set(p.x, high, p.z);
            if (face !== null) actor.turn = turn + face;
          },
          live(dt, { speed = 0, face = null, look = null, wind = 0.5 } = {}) {
            const p = look && stage.world(look.x, look.z);
            actor.update(dt, {
              speed,
              face: face === null ? null : turn + face,
              look: p && { x: p.x, y: look.y, z: p.z },
              wind,
            });
          },
        };
      },
      /** The lens is covered for so many seconds. */
      blink: 0,
      /** Not even the piano. */
      quiet: false,
      t: 0,
      view: null,
    };
    const { beats, always = () => {} } = about.make(stage);
    this.on = { id, about, stage, group, beats, always, drops, flurry, lent, t: 0, beat: null, from: 0, secs: 1 };
    this.always(0);
    return true;
  }
  always(dt) {
    const { on } = this;
    on.always(on.t, dt);
  }
  /** Begins a beat and tells how long it takes. */
  begin(beat) {
    const { on } = this;
    this.settle();
    const n = on.beats.indexOf(beat);
    Object.assign(on, {
      beat,
      n,
      last: n === on.beats.length - 1,
      from: on.t,
      secs: Math.max(beat.secs ?? 0, reading(beat.say)),
    });
    beat.on?.();
    return on.secs;
  }
  /** Brings the present beat to where it ends, however long it has lasted. */
  settle() {
    const { on } = this;
    if (on?.beat) on.beat.play?.(on.secs, 1, 0);
  }
  move(dt, wind) {
    const { on } = this;
    if (!on) return;
    on.t += dt;
    on.stage.t = on.t;
    this.always(dt);
    const s = on.t - on.from;
    // The last beat goes on until one has seen enough of it.
    on.beat?.play?.(s, Math.min(1, s / on.secs), dt);
    on.drops.move(on.t);
    on.flurry.move(dt, wind);
    this.band.play(on.stage.quiet ? null : (on.about.tune ?? null), 0.9);
  }
  close() {
    const { on } = this;
    if (!on) return;
    this.on = null;
    this.band.play(null, 0);
    Object.assign(this.child, { angle: null, turn: 0 });
    for (const one of on.lent) {
      const { actor } = one;
      Object.assign(actor, { load: 0, lean: 0, aim: null, leap: 0, give: 0, seat: one.seat ?? 0 });
      actor.feel('neutral');
      one.lent = false;
    }
    on.group.removeFromParent();
    on.group.traverse((o) => o.geometry?.dispose());
  }
}
