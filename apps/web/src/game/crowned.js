/*
 * On a podium. One leaps up there, and is celebrated for it. Whoever likes cheers along, as often as they like, and steps
 * down again whenever they want to. Nobody has to have won anything.
 */
import * as THREE from 'three';
import { wrap } from '../actors.js';
import { Flurry } from './flurry.js';
import { card } from './offers.js';

/** An arm up, beside the hair and not behind it. */
export const UP = { x: 0, z: 2.1, quick: 17 };
/** Out to the side, and on the hip. */
const [WIDE, HIP] = [
  { x: 0, z: 1.45, quick: 17 },
  { x: 0.25, z: 0.62, quick: 17 },
];
/** One hand in front of the belly, and the other one behind the back. */
const [FRONT, BEHIND] = [
  { x: -0.95, z: -0.35, quick: 14 },
  { x: 0.7, z: 0.1, quick: 14 },
];
/** What one does for joy, one after the other: for so many seconds, with so many hops, once around, or with a bow. */
const JOYS = [
  { seconds: 1.15, hops: 2, arms: [UP, UP] },
  { seconds: 1, hops: 1, arms: [HIP, UP] },
  { seconds: 0.95, hops: 2, arms: [WIDE, WIDE], turns: 1 },
  { seconds: 1.35, hops: 0, arms: [BEHIND, FRONT], bow: 1 },
];
/** From where one looks: from the front and a little from the side, the best first. */
const SIDES = [0.24, -0.24, 0.5, -0.5, 0, 0.85, -0.85];
/**
 * How far to both sides the picture reaches, and how far down one looks, on a wide picture and on a high one, on which there
 * is more to see of what lies in front. beside: so much of it is enough on the side where nobody else stands.
 */
const VIEWS = {
  wide: { reach: 2.5, beside: 2.5, pitch: 0.08 },
  high: { reach: 1.35, beside: 0.8, pitch: 0.22 },
};
/** So far above the feet the picture ends, and so much room somebody takes who stands beside the podium. */
const [HEAD, ROOM] = [1.75, 0.5];
/** What rains down on whoever stands there. */
const PETALS = [
  ['#F08BAE', '#D0638C'],
  ['#FFD65C', '#E8AE35'],
  ['#57CFC2', '#2FA598'],
];
const smooth = (k) => k * k * (3 - 2 * k);

let flurry = null;

/**
 * seat: a step of a podium, see seats.js. cheers: what else happens: crowned(n, seat) as soon as one is up there, with 0, and
 * whenever one has cheered for the n-th time, and over() once one has stepped down.
 */
export async function crowned(game, chapter, seat, cheers = {}) {
  const { eye, noise, stage } = game;
  const { you } = game.actors;
  const { walk } = chapter;
  flurry ??= new Flurry(game.scene);
  const floor = walk.terrain.floorAt(walk.at.x, walk.at.z);
  const middle = new THREE.Vector3(seat.x, (floor + seat.y + HEAD) / 2, seat.z);
  const view = () => VIEWS[stage.size[0] < stage.size[1] ? 'high' : 'wide'];
  const [yaw] = SIDES.map((side, n) => {
    const one = seat.face + side;
    const hidden = walk.hidden(new THREE.Vector3(seat.x, seat.y + 0.9, seat.z), one, view().pitch, 8);
    return [one, (hidden ? 4 : 0) + n * 0.12 + Math.abs(wrap(one - eye.now.yaw)) * 0.1];
  }).sort(([, a], [, b]) => a - b)[0];
  const look = () => {
    const [w, h] = stage.size;
    const flat = h < 520;
    const { reach, beside, pitch } = view();
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    let [from, to] = [-reach, reach];
    const guest = cheers.stands?.();
    if (guest) {
      const aside = (guest.x - seat.x) * c - (guest.z - seat.z) * s;
      [from, to] = [Math.min(-beside, aside - ROOM), Math.max(beside, aside + ROOM)];
    }
    const points = [from, to].flatMap((u) => [floor, seat.y + HEAD].map((y) => [seat.x + c * u, y, seat.z - s * u]));
    eye.show(points, middle, {
      yaw,
      pitch,
      margins: [flat ? 16 : 90, w < 700 ? 14 : 40, flat ? 76 : 130],
      nearest: 4.6,
      pace: 3,
    });
  };
  const rain = (many) => {
    const above = { x: seat.x, y: seat.y + 2.7, z: seat.z };
    const falls = { many, wide: 1.5, tall: 0.5, up: 0.5, out: 0.7, floor: floor + 0.02 };
    for (const tone of PETALS) flurry.burst('petal', above, { ...falls, tone });
    flurry.burst('leaf', above, falls);
  };

  await chapter.play(look, async ({ next, show, each, letters }) => {
    letters({ ' ': 'cheer' });
    noise.jump();
    walk.sit(seat);
    const { chair } = walk;
    let [joy, since, times] = [null, 0, 0];
    const rests = () => {
      Object.assign(you, { arms: [null, null], lean: 0, twist: 0 });
      chair.cheers = false;
      joy = null;
    };
    const cheer = () => {
      rests();
      joy = JOYS[times % JOYS.length];
      since = game.clock;
      chair.cheers = true;
      Object.assign(you, { arms: joy.arms, lean: joy.bow ?? 0 });
      if (joy.hops) you.hop(joy.hops);
      you.feel('happy', 3);
      noise.applause(Math.min(1, 0.35 + times * 0.12));
      rain(4 + Math.min(6, times));
      cheers.crowned?.(times, seat);
      times += 1;
    };
    // Whoever has come with a key held down does not want to step down at once.
    let free = !game.keys.size;
    const off = each((t, dt) => {
      flurry.move(dt, game.wind);
      // Somebody may have come to look.
      look();
      free ||= !game.keys.size;
      // Somebody has just taken the podium away.
      if (walk.chair !== chair || chair.up) return game.act('stop');
      if (!joy) return;
      const k = (game.clock - since) / joy.seconds;
      if (k >= 1) rests();
      else if (joy.turns) you.twist = joy.turns * Math.PI * 2 * smooth(k);
    });
    while (walk.chair === chair && chair.k < 1) await game.wait(0);
    noise.under(0.2);
    noise.fanfare();
    cheer();
    show(
      card({
        words: '',
        buttons: [
          { act: 'cheer', label: 'Jubeln', icon: 'cheer', main: true },
          { act: 'stop', label: 'Absteigen', icon: 'stand' },
        ],
      }),
    );
    for (;;) {
      const did = await next(120, ['cheer', 'tap', 'stop', 'keys']);
      if (did === 'stop' || (did === 'keys' && free)) break;
      // Whoever is still in the middle of something finishes that first.
      if (['cheer', 'tap'].includes(did) && (!joy || game.clock - since > joy.seconds * 0.6)) cheer();
    }
    show('');
    rests();
    if (walk.chair) walk.chair.up = true;
    while (walk.chair) await game.wait(0);
    noise.under(0.3);
    off();
  });
  cheers.over?.();
}
