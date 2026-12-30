/*
 * On a swing. One gives it a push whenever one likes, with a tap, a click or the space bar, and the better the moment, the
 * farther it goes: best of all on the way through the middle. At any other time a push does nothing, so nobody can do
 * anything wrong. Whoever gets all the way up to the front reaches the bell that may hang there.
 */
import { goodAt, paceOf, push } from '@wimpelbucht/packs/swing';
import * as THREE from 'three';
import { wrap } from '../actors.js';
import { HOLDS } from '../packs/swing.js';
import { Flurry } from './flurry.js';
import { card } from './offers.js';
import { store } from './store.js';

const finger = matchMedia('(pointer: coarse)').matches;
const HOW = finger
  ? 'Tipp immer dann, wenn du durch die Mitte saust.'
  : 'Klick oder drück die Leertaste, immer wenn du durch die Mitte saust.';
/** From so good a moment on the button glows. */
const READY = 0.72;
/** One gets off once it goes no farther than this and is no faster, and after so many seconds in any case. */
const [SLOW, LAZY, PATIENCE] = [0.075, 0.12, 2.6];
/** From where one looks: beside the way it goes, on a wide picture and on a high one. Radians, the first ones are the best. */
const SIDES = { wide: [1.45, -1.45, 1.15, -1.15, 1.9, -1.9], high: [0.62, -0.62, 0.95, -0.95, 2.5, -2.5] };
/** So much of the way the picture goes along, because there is not enough room for all of it on a high one. */
const ALONG = { wide: 0.2, high: 0.55 };
const PITCH = 0.13;
/** So high above the seat a head is, so far below it the feet, and so far in front of the farthest place the bell. */
const [HEAD, FEET, BELL] = [1.3, 0.6, 1];

let flurry = null;

/**
 * seat: one that swings, see land.js. cheers: what else happens once the bell has been hit: rang(n, seat) for the n-th time
 * in a row, and over() as soon as one has got off.
 */
export async function swinging(game, chapter, seat, cheers = {}) {
  const { eye, noise, stage, hud } = game;
  const { you } = game.actors;
  const { walk } = chapter;
  const { swing } = seat;
  const { hung, now } = swing;
  const { seen } = store.self;
  flurry ??= new Flurry(game.scene);

  const ends = [-hung.far, 0, hung.far];
  /** The side with the clearest view, and rather one that is not far from where one looks from already. */
  function yawOf(shape) {
    const dist = shape === 'wide' ? 9 : 11;
    return SIDES[shape]
      .map((side, n) => {
        const yaw = seat.face + side;
        const hides = ends.filter((angle) => {
          const { x, y, z } = swing.spot(angle);
          return walk.hidden(new THREE.Vector3(x, y + 0.7, z), yaw, PITCH, dist);
        });
        return [hides.length * 4 + n * 0.12 + Math.abs(wrap(yaw - eye.now.yaw)) * 0.25, yaw];
      })
      .sort(([a], [b]) => a - b)[0][1];
  }
  /** What has to fit into the picture, seen from its middle, which goes along a part of the way. */
  function viewOf(shape) {
    const around = ends.flatMap((angle) => {
      const at = swing.spot(angle).sub(swing.spot(angle * ALONG[shape]));
      const more = hung.bell && angle > 0 ? BELL : 0;
      const [x, z] = [at.x + Math.sin(seat.face) * more, at.z + Math.cos(seat.face) * more];
      return [
        [x, at.y + HEAD, z],
        [x, at.y - FEET, z],
      ];
    });
    return { yaw: yawOf(shape), along: ALONG[shape], around };
  }
  const views = { wide: viewOf('wide'), high: viewOf('high') };
  const look = () => {
    if (seat.gone) return;
    const [w, h] = stage.size;
    const flat = h < 520;
    const { yaw, along, around } = views[w < h ? 'high' : 'wide'];
    const here = swing.spot(now.angle * along);
    const points = around.map(([x, y, z]) => [here.x + x, here.y + y, here.z + z]);
    here.y += 0.8;
    eye.show(points, here, {
      yaw,
      pitch: PITCH,
      margins: [flat ? 16 : 70, w < 700 ? 18 : 60, flat ? 72 : 130],
      nearest: 6,
      pace: 2.6,
    });
  };
  const buttons = [
    { act: 'push', label: 'Schwung holen', icon: 'swings', main: true },
    { act: 'stop', label: 'Absteigen', icon: 'stand' },
  ];

  await chapter.play(look, async ({ next, show, each, letters }) => {
    letters({ ' ': 'push' });
    Object.assign(now, { pushed: false, stops: false });
    noise.pick();
    walk.sit(seat);
    you.arms = [HOLDS, HOLDS];
    let [hot, hits] = [null, 0];
    let [was, went] = [now.angle, now.speed];
    // Whoever has come with a key held down does not want to get off at once.
    let free = !game.keys.size;
    const off = each((t, dt) => {
      // Somebody else has just taken it away.
      if (seat.gone) return now.stops || game.act('stop');
      const { angle, speed } = now;
      const share = Math.abs(paceOf(now, hung));
      if (was * angle < 0) noise.whoosh(share, speed > 0);
      if (went * speed < 0 && Math.abs(angle) > hung.far * 0.4) noise.ropes(Math.abs(angle) / hung.far);
      [was, went] = [angle, speed];
      free ||= !game.keys.size;
      if (seat.rang) {
        seat.rang = false;
        hits += 1;
        rings();
      }
      flurry.move(dt, game.wind);
      look();
      const ready = !now.stops && goodAt(now, hung) > READY;
      if (ready === hot || now.stops) return;
      hot = ready;
      show(card({ words: seen.swung ? '' : HOW, buttons }), { hot });
    });
    function rings() {
      const at = swing.spot(now.angle);
      const feet = { x: at.x + Math.sin(seat.face) * 0.5, y: at.y + 0.3, z: at.z + Math.cos(seat.face) * 0.5 };
      swing.actor.chime();
      noise.slideBell(86);
      noise.slideBell(81, 0.5);
      hud.word(hits > 1 ? `Ding! ${hits}` : 'Ding!', feet);
      flurry.burst('leaf', feet, { many: 9, wide: 0.5, up: 1.6, out: 1.2 });
      you.feel('happy', 2.6);
      seen.swung = (seen.swung ?? 0) + 1;
      store.save();
      cheers.rang?.(hits, seat);
    }

    for (;;) {
      const did = await next(120, ['push', 'tap', 'drag', 'stop', 'keys']);
      if (did === 'stop' || (did === 'keys' && free)) break;
      if (!['push', 'tap', 'drag'].includes(did)) continue;
      const good = push(now, hung);
      if (!good) continue;
      noise.push(good);
      if (good > 0.9) you.feel('happy', 1.2);
    }
    // The feet come down, and one gets off where one has got on.
    show('');
    now.stops = true;
    const since = game.clock;
    const goes = () => !seat.gone && (Math.abs(now.angle) > SLOW || Math.abs(now.speed) > LAZY);
    while (goes() && game.clock - since < PATIENCE) await game.wait(0);
    you.arms = [null, null];
    if (walk.chair) walk.chair.up = true;
    while (walk.chair) await game.wait(0);
    off();
    Object.assign(seat, seat.rest);
  });
  cheers.over?.();
}
