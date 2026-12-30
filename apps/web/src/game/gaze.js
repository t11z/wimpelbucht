/*
 * Looking out of the windows of a room. If they are somebody's eyes one sees what they see: the island as it is right
 * now, and every few seconds nothing at all, because they blink. One can look around, and there is something to be told
 * about what is to be seen from there.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp, ease, wrap } from '../actors.js';
import { card } from './offers.js';
import { store } from './store.js';

const DEG = Math.PI / 180;
/** The camera looks at a place so far in front of the eyes. Metres. */
const FAR = 10;
/** So far up and down one can look, in radians, and so far down for whatever lies right below the window. */
const TILT = [-0.12, 0.52];
const STEEP = 1.4;
/** With the keys one turns so fast, in radians a second. */
const TURNS = 0.9;
/** So long one's own eyes are shut on the way to the window and back. Seconds. */
const BLINK = 0.24;

/** here(): the room one is in, as hall.js keeps it. inside(on): puts on the light of the room, or that of outside. */
export function gaze(game, { here, chapter, island, inside }) {
  const { eye, noise, stage, shore } = game;
  const { you } = game.actors;
  /** What one looks through: a hole in the ice, and the cloth that comes down in front of it. */
  const frame = document.createElement('div');
  frame.className = 'gaze';
  frame.hidden = true;
  frame.innerHTML = '<i></i>';
  document.querySelector('main').insertBefore(frame, document.getElementById('pops'));
  const lid = frame.firstChild;
  /** Which way one looks. to: where one is about to look. */
  const look = { yaw: 0, pitch: 0, to: null };
  let on = false;

  /** What there is to be seen by now. What somebody has to bring first is there only once they have. */
  function sights() {
    const { isle, about } = store;
    return here().about.sights.filter(({ after }) => {
      if (!after) return true;
      if (after.who) return isle.traces.includes(after.who);
      const n = about.lists.findIndex(({ id }) => id === after.list);
      if (isle.list !== n) return isle.list > n;
      return (
        rules.missingOf(
          isle,
          about.lists[n].orders.find(({ id }) => id === after.order),
        ) <= 0
      );
    });
  }
  const eyes = () => island().land.point(here().room.places.windows.eyes);
  /** The camera is where the eyes are. */
  function hold() {
    const { x, y, z } = eyes();
    const { yaw, pitch } = look;
    const flat = Math.cos(pitch) * FAR;
    const at = new THREE.Vector3(x - Math.sin(yaw) * flat, y - Math.sin(pitch) * FAR, z - Math.cos(yaw) * flat);
    eye.stand(at, { yaw, pitch, dist: FAR, pace: 60 });
  }
  /** Straight ahead, as the camera counts it. */
  const ahead = () => here().room.turn + (here().room.places.windows.turn + 180) * DEG + Math.PI;
  function turn(dx, dy) {
    const most = (here().room.places.windows.wide / 2) * DEG;
    look.to = null;
    look.yaw = ahead() + clamp(wrap(look.yaw + dx - ahead()), -most, most);
    look.pitch = clamp(look.pitch + dy, TILT[0], Math.max(TILT[1], look.pitch));
  }
  /** Turns to something on the island. */
  function towards(place) {
    const [a, b] = [eyes(), island().land.point(place)];
    const pitch = Math.atan2(a.y - b.y, Math.hypot(b.x - a.x, b.z - a.z));
    look.to = { yaw: Math.atan2(a.x - b.x, a.z - b.z), pitch: clamp(pitch, TILT[0], STEEP) };
  }

  function leave() {
    if (!on) return;
    on = false;
    frame.hidden = true;
    document.body.classList.remove('is-gazing');
    eye.clear = null;
    you.figure.root.visible = true;
    inside(true);
  }
  return {
    get on() {
      return on;
    },
    /** Does somebody point at a window there? From behind it, where the camera may be, one looks through it into the room. */
    hit(p) {
      const { room } = here();
      const { position } = stage.camera;
      return room.places.windows.panes.some(({ at, r, turn: to }) => {
        const { x, y, z } = room.point(at);
        const facing = room.turn + (to * Math.PI) / 180;
        const before = (position.x - x) * Math.sin(facing) + (position.z - z) * Math.cos(facing) > 0;
        return before && Math.hypot(p.x - x, p.y - y, p.z - z) < r + 0.3;
      });
    },
    /** Whatever goes on outside goes on, and one looks around. */
    move(t, dt) {
      const { room } = here();
      island().life(t, dt);
      room.move(t, dt, { look: null, out: stage.out, dusk: shore.dusk });
      const { keys } = game;
      const way = (more, less) => (keys.has(more) ? 1 : 0) - (keys.has(less) ? 1 : 0);
      const [side, down] = [way('ArrowRight', 'ArrowLeft'), way('ArrowDown', 'ArrowUp')];
      if (side || down) turn(-side * TURNS * dt, down * TURNS * 0.6 * dt);
      if (look.to) {
        const k = ease(2.4, dt);
        look.yaw = wrap(look.yaw + wrap(look.to.yaw - look.yaw) * k);
        look.pitch += (look.to.pitch - look.pitch) * k;
      }
      lid.style.height = `${(room.shut * 100).toFixed(1)}%`;
      hold();
    },
    leave,
    look() {
      const { room, texts, people } = here();
      const { lids, sights: places } = room.places.windows;
      const own = people.get(lids)?.alive;
      chapter().play(
        () => on && hold(),
        async ({ next, show, drag }) => {
          own?.doze(BLINK * 2);
          await game.wait(BLINK);
          on = true;
          inside(false);
          frame.hidden = false;
          document.body.classList.add('is-gazing');
          eye.clear = FAR;
          you.figure.root.visible = false;
          Object.assign(look, { yaw: ahead(), pitch: 0.12, to: null });
          hold();
          eye.jump();
          drag((dx, dy) => turn(dx * 0.0034, dy * 0.0026));
          noise.swish();
          const list = sights();
          for (let n = 0, did = 'next'; did && did !== 'stop'; n += 1) {
            const { id, after } = list[n % list.length];
            towards(places[id]);
            // Whoever lives there feels it at once when somebody looks out up here.
            if (after?.who) island().residents.person(after.who)?.wave();
            show(
              card({
                words: texts.sights[id],
                buttons: [
                  { act: 'next', label: 'Weiter', icon: 'next', main: true },
                  { act: 'stop', label: 'Zurück', icon: 'door', plain: true, aside: true },
                ],
              }),
            );
            did = await next(900, ['next', 'tap', 'stop']);
            if (did === 'next' || did === 'tap') noise.page();
          }
          show('');
          own?.doze(BLINK * 2);
          await game.wait(BLINK);
          leave();
          game.stageTalk(null);
          chapter().walk.look(0, { now: true });
        },
      );
    },
  };
}
