/*
 * What stands in front of the houses of those who have always lived here, and what one may touch of it. None of it can
 * be taken along, and all of it is as before a moment later.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { SNEEZE } from '../actors.js';
import { HOMES } from '../land.js';
import { NEAR } from './doings.js';
import { DRAGON, LOGS } from './habits.js';
import { content, store } from './store.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/**
 * at: [east, south] of the middle of the house, or a place of its own. wide, tall: what one can point at. stop: how close one
 * goes. does: what happens, in happenings below. says: one sentence after the other, each as [title, words].
 */
const THINGS = {
  herbs: {
    who: 'bolle',
    at: [-2.05, 2.75],
    wide: 0.95,
    tall: 0.75,
    stop: 0.85,
    label: 'Kräuter riechen',
    icon: 'nose',
    does: 'smell',
    says: [['Rosmarin, Thymian und eine Spur Zimt.', 'Das Zimtbeet hat Bolle abgestritten.']],
  },
  ring: {
    who: 'bolle',
    at: [4.9, 3.5],
    wide: 0.95,
    tall: 2,
    stop: 1.15,
    label: 'Durchs Loch gucken',
    icon: 'scope',
    does: 'peep',
    says: [['Ein Busch in Donutform.', 'Das Loch ist Absicht.']],
  },
  heap: {
    who: 'hugo',
    at: [4.75, 2.3],
    wide: 1.05,
    tall: 0.6,
    stop: 1.15,
    label: 'Einen Stein einsortieren',
    icon: 'hand',
    does: 'sort',
    says: [
      ['Hugo sortiert nach Größe, Farbe und Laune.', 'Deiner liegt jetzt bei Laune.'],
      ['Passt.', 'Der Stein daneben guckt trotzdem komisch.'],
    ],
  },
  post: {
    who: 'pixel',
    at: [2.95, 1.6],
    wide: 0.4,
    tall: 1.3,
    stop: 0.72,
    label: 'Anfassen',
    icon: 'hand',
    does: 'charge',
    says: [['Du bist zu 100 Prozent geladen.'], ['Immer noch 100 Prozent.', 'Mehr geht nicht rein.']],
  },
  trestle: {
    who: 'bodo',
    at: [-3.3, 5.1],
    wide: 0.95,
    tall: 1,
    stop: 0.95,
    label: 'Weitersägen',
    icon: 'saw',
    does: 'saw',
    says: [['Noch genau so halb wie vorher.', 'Bodo misst morgen nach.']],
  },
  barrow: {
    who: 'bodo',
    at: [4.7, 3.1],
    wide: 0.9,
    tall: 0.9,
    stop: 1.15,
    label: 'Anheben',
    icon: 'up',
    does: 'heave',
    says: [['Schwerer, als sie aussieht.', 'Und sie sieht schwer aus.']],
  },
  pond: {
    who: 'fluffi',
    at: [-2.35, 3.05],
    wide: 1.15,
    tall: 0.35,
    stop: 1.45,
    label: 'Hand reinhalten',
    icon: 'drop',
    does: 'dip',
    says: [
      ['Angenehm.', 'Fluffi nennt das den Garten. Andere sagen Teich.'],
      ['Ein Seerosenblatt ist zur Seite gerückt.', 'Sehr höflich.'],
    ],
  },
  socks: {
    who: 'fluffi',
    at: [5.95, 0.92],
    wide: 0.45,
    tall: 1.6,
    stop: 0.75,
    label: 'Socken vergleichen',
    icon: 'cloth',
    does: 'peep',
    says: [['Eine rosa, eine blau.', 'Fluffi sagt, das ist ein Paar.']],
  },
  candles: {
    who: 'funki',
    at: [3.35, 2.2],
    wide: 0.5,
    tall: 0.8,
    stop: 0.85,
    label: 'Auspusten',
    icon: 'blow',
    does: 'puff',
    says: [
      ['Drachenkerzen gehen nicht aus.', 'Die machen nur Pause.'],
      ['Sie sind schon wieder an.', 'Sie finden das lustig.'],
    ],
  },
  buckets: {
    who: 'funki',
    at: [-2.25, 3.08],
    wide: 0.7,
    tall: 0.6,
    stop: 0.95,
    label: 'In die Eimer gucken',
    icon: 'drop',
    does: 'peep',
    says: [['Eimer eins: Wasser. Eimer zwei: Wasser.', 'Eimer drei steht drüben. Man weiß nie, wo es brennt.']],
  },
  draft: {
    at: LOGS[2],
    wide: 0.55,
    tall: 1.6,
    stop: 0.95,
    label: 'Ganz leicht antippen',
    icon: 'hand',
    does: 'tap',
    says: [
      ['Es wackelt. Es hält.', 'Bodo hat nichts gesehen. Hoffentlich.'],
      ['Es hält immer noch.', 'Das ist die Kunst daran.'],
    ],
  },
  dragon: {
    at: DRAGON,
    wide: 0.7,
    tall: 1.7,
    stop: 1.1,
    label: 'Streicheln',
    icon: 'hand',
    does: 'stroke',
    says: [['Für einen Drachen sehr kalt.', 'Für Schnee genau richtig.']],
    when: () => rules.skyOver(content, store.world, content.start.home).season === 'winter',
  },
};

export function porches(game, doings) {
  const { noise, hud } = game;
  const { you } = game.actors;
  const { flurry } = doings;
  const counts = new Map();
  const all = Object.entries(THINGS).map(([id, one]) => {
    const place = one.who
      ? { x: HOMES[one.who].x + one.at[0], z: HOMES[one.who].z + one.at[1] }
      : { x: one.at.x, z: one.at.z };
    return { id, ...one, ...place };
  });
  const isAt = (one, p) => {
    const floor = doings.floor(one.x, one.z);
    return Math.hypot(p.x - one.x, p.z - one.z) < one.wide && p.y > floor - 0.05 && p.y < floor + one.tall;
  };
  const isThere = (one) =>
    !one.when || (one.when() && (one.id !== 'dragon' || game.weather.lying(content.start.home) > 0.8));
  const above = ({ x, z }, up) => V(x, doings.floor(x, z) + up, z);

  /** What happens there. The answer is how long it takes until one has something to say about it. */
  const HAPPENS = {
    smell(one, n) {
      doings.pose('lean', 1.2);
      noise.sniff();
      if (n % 3 === 0)
        doings.after(1, () => {
          you.sneeze();
          noise.sneeze(SNEEZE);
          doings.after(SNEEZE, () => hud.word('Hatschi!', doings.head));
        });
      return 1.1;
    },
    peep() {
      doings.pose('lean', 1.3);
      noise.stroke();
      return 0.9;
    },
    sort(one) {
      doings.pose('lean', 0.9);
      doings.pose('give', 0.8);
      noise.crate();
      doings.after(0.5, noise.put);
      flurry.burst('crumb', above(one, 0.5), {
        many: 6,
        wide: 0.2,
        up: 1.4,
        out: 0.7,
        floor: doings.floor(one.x, one.z) + 0.1,
      });
      return 0.8;
    },
    charge(one) {
      doings.pose('give', 1);
      doings.after(0.35, () => {
        noise.beep();
        you.hop(1);
        you.feel('amazed', 2);
        flurry.burst('spark', above(one, 1.2), {
          tone: ['#8FF0D8', '#5AD6BC', 0, 1],
          many: 16,
          wide: 0.12,
          up: 1.3,
          out: 0.9,
          size: 1.3,
        });
      });
      return 0.7;
    },
    saw(one) {
      doings.pose('lean', 1.8, 0.7);
      doings.arm(1.7, (s) => -1.05 + 0.36 * Math.sin(s * 11));
      for (const s of [0.05, 0.62, 1.2]) doings.after(s, noise.saw);
      for (const s of [0.3, 0.8, 1.3])
        doings.after(s, () =>
          flurry.burst('crumb', above(one, 0.62), {
            many: 7,
            wide: 0.12,
            tall: 0.02,
            up: 0.7,
            out: 0.5,
            floor: doings.floor(one.x, one.z) + 0.02,
          }),
        );
      return 1.8;
    },
    heave(one) {
      doings.pose('lean', 1.4, 1.2);
      doings.pose('keys', 1.4);
      noise.creak(true);
      doings.after(1.1, () => {
        noise.put();
        hud.word('Uff.', doings.head);
      });
      return 1.4;
    },
    dip(one) {
      doings.pose('lean', 1.3, 1.2);
      doings.pose('give', 1.2);
      doings.after(0.4, () => {
        noise.plop(1);
        const [dx, dz] = [one.x - you.at.x, one.z - you.at.z];
        const far = Math.hypot(dx, dz) || 1;
        flurry.burst(
          'drop',
          { x: you.at.x + (dx / far) * 0.75, y: doings.floor(one.x, one.z) + 0.14, z: you.at.z + (dz / far) * 0.75 },
          { many: 16, wide: 0.1, tall: 0.02, up: 1.9, out: 0.7, floor: doings.floor(one.x, one.z) + 0.05 },
        );
      });
      return 1;
    },
    /** The flames cannot be seen to go out, but one sees the smoke, and then sparks. */
    puff(one) {
      doings.pose('lean', 0.7, 0.8);
      noise.puff();
      flurry.burst('ash', above(one, 0.72), { many: 12, wide: 0.2, tall: 0.05, up: 0.6, out: 0.25, size: 0.8 });
      doings.after(0.9, () => {
        noise.crackle(1);
        flurry.burst('spark', above(one, 0.62), { many: 10, wide: 0.2, up: 0.9, out: 0.3 });
      });
      return 1.2;
    },
    tap() {
      doings.pose('give', 0.4);
      noise.tick();
      for (const s of [0.12, 0.24, 0.37, 0.52]) doings.after(s, noise.tick);
      return 0.8;
    },
    stroke(one) {
      doings.pose('give', 1.3);
      doings.pose('stir', 1.2);
      noise.stroke();
      doings.after(0.5, noise.stroke);
      flurry.burst('snow', above(one, 1.2), {
        many: 8,
        wide: 0.2,
        up: 0.5,
        out: 0.4,
        floor: doings.floor(one.x, one.z) + 0.05,
      });
      return 1.2;
    },
  };

  async function touch(id) {
    const one = all.find((each) => each.id === id);
    if (!one || !(await doings.goTo(one, one.stop))) return;
    const n = (counts.get(id) ?? 0) + 1;
    counts.set(id, n);
    const seconds = HAPPENS[one.does](one, n);
    doings.after(seconds, () => doings.tell(`porch ${id}`, ...one.says[(n - 1) % one.says.length]));
  }

  const thing = (one) => {
    const { id, x, z, stop, tall, label, icon } = one;
    return doings.thing({
      id: `porch ${id}`,
      x,
      z,
      r: stop + 0.62,
      stop,
      up: tall * 0.7,
      top: tall + 0.2,
      at: (p) => isAt(one, p),
      offer: () => doings.card(`porch ${id}`, [{ act: `use:touch:${id}`, label, icon, main: true }]),
    });
  };
  return {
    DEEDS: { touch },
    *things() {
      const { walk } = doings;
      if (walk.chair || walk.away) return;
      for (const one of all)
        if (Math.hypot(one.x - walk.at.x, one.z - walk.at.z) < NEAR && isThere(one)) yield thing(one);
    },
    hit(p) {
      const one = all.find((each) => doings.sees(each) && isAt(each, p) && isThere(each));
      return one ? thing(one) : null;
    },
    leave: () => counts.clear(),
  };
}
