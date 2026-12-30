/*
 * What everything in a yard is good for besides looking nice: one jumps over fences, blows at the pinwheel, makes a wish
 * at the fountain and says good morning to the snowman. Nobody earns anything by it, nothing is used up, and nothing
 * takes any time. Only a lantern stays as one has left it, for everybody.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp, SNEEZE, towards, wrap } from '../actors.js';
import { ball, Kit, VEIL } from '../kit.js';
import { art } from '../packs/art.js';
import { heightOf, isPlanted } from '../packs/planted.js';
import { mix, NEAR, smooth } from './doings.js';
import { creature } from './fauna/index.js';
import { HOOK, petal } from './festive.js';
import { card } from './offers.js';
import { LINKS } from './pieces.js';
import { content, store } from './store.js';
import { Band } from './tunes.js';
import { text } from './words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
/** How one gets at each of them. r: from how far, stop: how close one goes, wide: how much of it one can point at. */
const REACH = {
  lantern: { r: 1.15, stop: 0.62, wide: 0.42, up: 1.2 },
  tub: { r: 1.25, stop: 0.74, wide: 0.45, up: 0.5 },
  mast: { r: 1.15, stop: 0.6, wide: 0.45, up: 2 },
  pinwheel: { r: 1.2, stop: 0.66, wide: 0.5, up: 1.12 },
  birdbath: { r: 1.35, stop: 0.86, wide: 0.45, up: 0.85 },
  firebowl: { r: 1.6, stop: 1, wide: 0.52, up: 0.5 },
  fountain: { r: 2.6, stop: 1.95, wide: 1.5, up: 1.1 },
  castle: { r: 1.3, stop: 0.86, wide: 0.5, up: 0.2 },
  snowman: { r: 1.35, stop: 0.95, wide: 0.45, up: 1.07 },
  maypole: { r: 1.4, stop: 0.85, wide: 0.5, up: 2 },
  lampion: { r: 1.15, stop: 0.66, wide: 0.5, up: 1 },
  kite: { r: 1.2, stop: 0.66, wide: 0.5, up: 1.8 },
  startree: { r: 1.45, stop: 0.95, wide: 0.6, up: 1 },
};
/** What has come with a pack is as wide as the place it takes. Whatever is in the middle of it, like a seat, goes first. */
function reachOf({ what, size }) {
  if (REACH[what]) return REACH[what];
  const wide = Math.max(...size) / 2;
  return { r: wide + 0.75, stop: wide + 0.35, wide, up: Math.min(1.5, heightOf(what) * 0.6), large: true };
}
/** What of a drawing only moves because somebody touches it. */
const TOUCHED = new Set(['speak', 'swing', 'hop']);
const SCENTS = {
  tulip: 'Riecht nach Frühling und ein bisschen nach Regen.',
  sunflower: 'Riecht nach fast nichts. Dafür guckt sie dich an.',
  dahlia: 'Riecht nach Spätsommer. Den gibt es sonst nirgends.',
  hellebore: 'Riecht nach Schnee und nach Geduld.',
};
/** What the pinwheel makes of it, by how often somebody has blown at it without a break. */
const GUSTS = {
  1: 'Pffft.',
  3: 'Es surrt.',
  5: 'Wenn du noch doller pustest, hebt der Garten ab.',
  8: 'Kurz war der Garten wirklich in der Luft. Einen Zentimeter. Vielleicht zwei.',
};
const WISHES = [
  'Gewünscht. Jetzt nur nichts verraten.',
  'Der Wal hat genickt. Vielleicht war es auch das Wasser.',
  'Plopp heißt ja.',
];
const HOPS = { 3: 'Dafür gibt es Gartentore. Aber so geht es auch.', 8: 'Der Zaun zählt mit. Er ist bei acht.' };
/** The surface of the water in the basin, and how far it reaches. */
const BASIN = { y: 0.335, r: 0.98 };
/** How high a pole is, and how far its flag comes down. */
const HAUL = 2.15;

/** doings: see doings.js. chapterOf(): the island one is on, with its yard. */
export function playthings(game, doings, chapterOf) {
  const { noise, hud, eye } = game;
  const { you } = game.actors;
  const { flurry } = doings;
  const band = new Band(game.sound);
  /** How often somebody has done the same thing in a row, by the place of the piece. */
  const counts = new Map();
  /** Lampions that swing: { one, paper, a, v } with the angle and how fast it changes. */
  const swings = new Map();
  /** Pieces that are busy with something, so that nobody begins it again in the middle. */
  const busy = new Set();
  /** What each kind of piece out of a pack has said last, of all that it has to say. */
  const told = {};
  let dancing = false;
  let known = null;
  let all = [];

  const yard = () => chapterOf().isle.yard;
  const night = () => (game.shore.dusk ?? 0) > 0.42;
  const find = (place) => yard().ones.get(`p ${place}`) ?? null;
  const middle = (one) => ({ x: one.x + yard().at[0], z: one.z + yard().at[1] });
  const idOf = (one) => `piece ${one.place}`;
  /** From the frame of a piece into the world. */
  function out(one, [x, y, z]) {
    const [dx, dz] = [
      [x, z],
      [z, -x],
      [-x, -z],
      [-z, x],
    ][one.turn];
    const at = middle(one);
    return V(at.x + dx, yard().level(one) + y, at.z + dz);
  }
  /** From the world into the frame of a piece. */
  function into(one, p) {
    const at = middle(one);
    const [x, z] = [p.x - at.x, p.z - at.z];
    const [u, v] = [
      [x, z],
      [-z, x],
      [-x, -z],
      [z, -x],
    ][one.turn];
    return V(u, p.y - yard().level(one), v);
  }
  function survey() {
    const { ones } = yard();
    if (ones === known) return;
    known = ones;
    all = [...ones.values()].filter(({ kind, what }) => kind === 'piece' && (REACH[what] || isPlanted(what)));
  }
  const isAt = (one, p) => {
    const { x, z } = middle(one);
    if (Math.hypot(p.x - x, p.z - z) > reachOf(one).wide) return false;
    const floor = yard().level(one);
    return p.y > floor - 0.05 && p.y < floor + yard().tall(one) + 0.1;
  };
  const goTo = (one) => doings.goTo(middle(one), reachOf(one).stop);
  const say = (one, title, words = '') => doings.tell(idOf(one), title, words);
  /** So often in a row, beginning with 1. Whoever does something else in between begins anew. */
  function count(one, key = idOf(one)) {
    const n = (counts.get(key) ?? 0) + 1;
    counts.clear();
    counts.set(key, n);
    return n;
  }
  /** What one does to a piece as long as it is free, and what is done in the end in any case. */
  function claim(one, seconds, end = () => {}) {
    busy.add(one.key);
    doings.run(
      (s) => s < seconds,
      () => {
        busy.delete(one.key);
        end();
      },
    );
  }
  function sneeze(kind, at, tone) {
    you.sneeze();
    noise.sneeze(SNEEZE);
    doings.after(SNEEZE, () => {
      const way = [Math.sin(you.turn) * 1.5, Math.cos(you.turn) * 1.5];
      hud.word('Hatschi!', doings.head);
      flurry.burst(kind, at, {
        tone,
        many: 26,
        wide: 0.2,
        up: 1.5,
        out: 1.2,
        way,
        floor: doings.floor(at.x, at.z) + 0.03,
      });
    });
  }
  const pebbles = new Kit().add(ball(0.045, 0.03, 0.038, 9), ['#FFF8EC', '#CFC8DC', 0.4]).geometry();
  /** Throws a small stone. to(k): where it is after it has landed, if it goes on. */
  async function pebble(target, { high = 0.75, seconds = 0.62, on = null, slides = 0 } = {}) {
    const stone = new THREE.Mesh(pebbles, VEIL);
    stone.visible = false;
    game.scene.add(stone);
    const LET = 0.36;
    doings.arm(LET + 0.3, (s) =>
      s < LET ? mix(0, -2.7, smooth(clamp(s / 0.26, 0, 1))) : mix(-2.7, -0.9, clamp((s - LET) / 0.12, 0, 1)),
    );
    let from = null;
    await new Promise((done) => {
      let landed = false;
      doings.run(
        (s) => {
          if (s < LET) return true;
          if (!from) {
            from = you.palm();
            stone.visible = true;
            noise.toss();
          }
          const k = Math.min(1, (s - LET) / seconds);
          if (k < 1) {
            stone.position.lerpVectors(from, target, k);
            stone.position.y += high * 4 * k * (1 - k);
            return true;
          }
          if (!landed) {
            landed = true;
            done();
          }
          const left = s - LET - seconds;
          stone.visible = Boolean(on);
          if (on) stone.position.copy(on(Math.min(1, left / Math.max(0.01, slides))));
          return left < slides + (on ? 1.6 : 0);
        },
        () => {
          stone.removeFromParent();
          done();
        },
      );
    });
  }

  /* ---------------------------------------------------------------- what is on offer */

  const use = (deed, one, label, icon) => ({ act: `use:${deed}:${one.place}`, label, icon, main: true });
  const flick = (one) => use('flick', one, one.off ? 'Licht anmachen' : 'Licht ausmachen', 'lamp');
  const WAYS = {
    lantern: (one) => (night() || one.off ? flick(one) : use('wipe', one, 'Scheibe putzen', 'cloth')),
    tub: (one) => use('smell', one, 'Schnuppern', 'nose'),
    mast: (one) => use('haul', one, 'Am Seil ziehen', 'hand'),
    pinwheel: (one) => use('blow', one, 'Pusten', 'blow'),
    birdbath: (one) =>
      yard().frozen
        ? use('rap', one, 'Aufs Eis klopfen', 'knock')
        : night() || yard().wet
          ? use('dabble', one, 'Wasser spritzen', 'drop')
          : use('hush', one, 'Stillhalten', 'bird'),
    firebowl: (one) =>
      yard().power > 0.4 ? use('warm', one, 'Hände wärmen', 'hand') : use('ashes', one, 'In die Asche pusten', 'blow'),
    fountain: (one) => use('wish', one, 'Etwas wünschen', 'wish'),
    castle: (one) => use('gate', one, 'Anklopfen', 'crab'),
    snowman: (one) => use('hail', one, 'Begrüßen', 'wave'),
    maypole: (one) => use('dance', one, 'Drumherum tanzen', 'dance'),
    lampion: (one) => use('sway', one, 'Anstupsen', 'swing'),
    kite: (one) => use('loop', one, 'An der Schnur ziehen', 'hand'),
    startree: (one) => use('jingle', one, 'Kugeln anstupsen', 'bell'),
  };
  const curioOf = ({ what }) => text(rules.pieceOf(content, what)).curio;
  /** Does something of it wait for a touch? The bell above a swing waits for whoever swings there. */
  const waits = ({ moves = [], seats = [] }) =>
    moves.some(({ joint, does }) => TOUCHED.has(does) && !seats.some(({ swings }) => swings?.bell === joint));
  /** What has come with a pack can be put out if it shines, and gives a little unless one just sits on it. */
  function waysOf(one) {
    if (WAYS[one.what]) return [WAYS[one.what](one)];
    const drawing = art.pieces[one.what];
    return [
      ...(drawing.lamps && (night() || one.off) ? [flick(one)] : []),
      ...(curioOf(one) || !drawing.seats || waits(drawing) ? [use('poke', one, 'Anstupsen', 'hand')] : []),
    ];
  }

  /* ---------------------------------------------------------------- over fences and through hedges */

  const SIDES = { e: 'z', w: 'z', n: 'x', s: 'x' };
  /** The fence one stands at, and where one gets to on the other side: { one, from, to }. */
  function crossing() {
    const { walk } = doings;
    if (walk.chair || walk.away || doings.still < 0.1) return null;
    const { terrain } = chapterOf();
    const {
      ones,
      at: [ox, oz],
    } = yard();
    const [u, v] = [walk.at.x - ox, walk.at.z - oz];
    let best = null;
    for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i += 1)
      for (let k = Math.floor(v) - 1; k <= Math.floor(v) + 1; k += 1) {
        const one = ones.get(`p ${i},${k}`);
        if (!one || !LINKS.has(one.what) || one.gate) continue;
        const [dx, dz] = [u - one.x, v - one.z];
        const runs = Object.keys(one.sides ?? {});
        const across = new Set(runs.length ? runs.map((side) => SIDES[side]) : [one.turn % 2 ? 'x' : 'z']);
        // At a corner one jumps the way one is standing.
        const way = across.size > 1 ? (Math.abs(dx) > Math.abs(dz) ? 'x' : 'z') : [...across][0];
        const [near, aside] = way === 'x' ? [dx, dz] : [dz, dx];
        if (Math.abs(aside) > 0.52 || Math.abs(near) > 0.98 || Math.abs(near) < 0.2) continue;
        const cost = Math.abs(near) + Math.abs(aside) * 0.4;
        if (best && best.cost <= cost) continue;
        const to = [0.78, 1, 1.3]
          .map((far) =>
            way === 'x'
              ? { x: one.x - Math.sign(near) * far + ox, z: walk.at.z }
              : { x: walk.at.x, z: one.z - Math.sign(near) * far + oz },
          )
          .find(({ x, z }) => terrain.free(x, z, terrain.girth) && Math.abs(terrain.floorAt(x, z) - walk.at.y) < 0.55);
        if (to) best = { one, to, cost };
      }
    return best;
  }

  /* ---------------------------------------------------------------- each of them */

  const DEEDS = {
    async flick(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      doings.pose('give', 0.45);
      noise.click();
      const [x, z] = place.split(',').map(Number);
      if (!chapterOf().attempt({ do: 'flick', x, z }).ok) return;
      say(
        one,
        !one.off
          ? 'Dunkel. Die Motten sind enttäuscht.'
          : night()
            ? 'Hell. Die Motten sind zurück.'
            : 'Heute Abend leuchtet sie wieder.',
      );
    },
    /** Something out of a pack moves as it can, and says something if it has something to say. */
    async poke(place) {
      const one = find(place);
      if (!one || busy.has(one.key) || !(await goTo(one))) return;
      claim(one, 0.8);
      doings.pose('give', 0.45);
      doings.after(0.16, () => {
        noise.put();
        yard().nudge(one, 0.72);
        const { actor } = yard().live.get(one.key) ?? {};
        actor?.chime();
        actor?.feel('happy', 2.4);
        const lines = curioOf(one);
        if (!lines) return;
        told[one.what] = ((told[one.what] ?? -1) + 1) % lines.length;
        const words = lines[told[one.what]];
        actor?.talk(1 + words.length * 0.045);
        say(one, words);
      });
    },
    async wipe(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      doings.pose('give', 1.5);
      doings.pose('stir', 1.4);
      for (let n = 0; n < 5; n += 1) doings.after(0.18 + n * 0.25, () => noise.squeak(n % 2));
      doings.after(1.5, () => say(one, 'Jetzt sieht man durch.', 'Dahinter ist auch nur draußen.'));
    },
    async smell(place) {
      const one = find(place);
      if (!one || busy.has(one.key) || !(await goTo(one))) return;
      const n = count(one);
      claim(one, 1.2);
      doings.pose('lean', 1.25);
      noise.sniff();
      const { plant, colour } = rules.flowerOf(content, one.flower) ?? {};
      doings.after(1.1, () => {
        say(one, SCENTS[plant] ?? 'Riecht nach draußen.');
        if (n % 3 === 0) sneeze('petal', out(one, [0, 0.72, 0]), petal(colour));
      });
    },
    /** The own flag comes down and goes up again. Where pennants hang, all of them flutter. */
    async haul(place) {
      const one = find(place);
      if (!one || busy.has(one.key) || !(await goTo(one))) return;
      const alone = one.alone ?? true;
      const long = alone ? 3.4 : 1.6;
      const flag = alone ? yard().loosen(one, ['pole', 'flag'])[1] : null;
      claim(one, long, () => flag && yard().fasten(one.key));
      doings.arm(long - 0.1, (s) => -1.75 + 0.72 * Math.sin(s * 9.5));
      for (let s = 0.1; s < long - 0.2; s += 0.33) doings.after(s, () => noise.squeak(s < long / 2));
      if (flag)
        doings.run((s) => {
          flag.position.y = -HAUL * smooth(clamp(s < 1.6 ? s / 1.4 : (long - 0.15 - s) / 1.55, 0, 1));
          return s < long;
        });
      else yard().flap = 1;
      doings.after(long, () =>
        say(
          one,
          alone ? 'Einmal runter, einmal rauf.' : 'Alle Wimpel wackeln.',
          alone ? 'Jetzt weiß es jeder.' : 'Einer winkt zurück.',
        ),
      );
    },
    async blow(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      const n = count(one);
      doings.pose('lean', 0.4, 0.7);
      noise.puff();
      yard().live.get(one.key)?.blow();
      if (GUSTS[n]) say(one, GUSTS[n]);
      if (n < 8) return;
      counts.clear();
      // The whole garden has felt that.
      you.hop(1);
      const { x, z } = middle(one);
      for (const other of all)
        if (other !== one && Math.hypot(middle(other).x - x, middle(other).z - z) < 9) yard().nudge(other, 0.62);
    },
    async rap(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      doings.pose('lean', 0.7, 0.6);
      you.knock();
      noise.knock();
      say(one, 'Zu.', 'Das Rotkehlchen hat Betriebsferien.');
    },
    async dabble(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      doings.pose('give', 0.7);
      noise.plop(1);
      const at = out(one, [0, 0.78, 0]);
      flurry.burst('drop', at, {
        many: 22,
        wide: 0.24,
        tall: 0.02,
        up: 2.4,
        out: 0.9,
        floor: doings.floor(at.x, at.z),
      });
      doings.after(0.5, () =>
        say(
          one,
          ...(yard().wet
            ? ['Noch nasser geht es heute nicht.']
            : ['Das Rotkehlchen schläft schon.', 'Das Wasser noch nicht.']),
        ),
      );
    },
    hush: (place) => holdStill(find(place)),
    async warm(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      doings.pose('keys', 3.4);
      you.feel('happy', 4);
      for (const s of [0.3, 1.1, 2, 2.7])
        doings.after(s, () => {
          noise.crackle(1);
          flurry.burst('spark', out(one, [0, 0.62, 0]), { many: 6, wide: 0.16, up: 1.1, out: 0.3 });
        });
      doings.after(1, () => say(one, 'Erst die Finger. Dann die Nase.', 'Dann der Rest.'));
    },
    async ashes(place) {
      const one = find(place);
      if (!one || busy.has(one.key) || !(await goTo(one))) return;
      claim(one, 1.8);
      doings.pose('lean', 0.8);
      noise.puff();
      if (yard().wet) {
        doings.after(0.6, () => say(one, 'Nichts. Nasse Asche fliegt nicht.', 'Sie guckt nur.'));
        return;
      }
      const way = [Math.sin(you.turn), Math.cos(you.turn)];
      const at = out(one, [0, 0.52, 0]);
      flurry.burst('ash', at, {
        many: 34,
        wide: 0.24,
        tall: 0.05,
        up: 1.3,
        out: 0.6,
        way: way.map((k) => k * 1.5),
        over: 0.15,
      });
      doings.after(0.7, () => sneeze('ash', V(at.x - way[0] * 0.5, at.y + 0.45, at.z - way[1] * 0.5)));
      doings.after(0.8 + SNEEZE, () => say(one, 'Das war eine mittelgute Idee.'));
    },
    async wish(place) {
      const one = find(place);
      if (!one || busy.has(one.key) || !(await goTo(one))) return;
      const n = count(one);
      claim(one, 2.2);
      const near = into(one, doings.walk.at);
      const a = Math.atan2(near.x, near.z);
      const spot = (angle, r) => out(one, [Math.sin(angle) * r, BASIN.y + 0.02, Math.cos(angle) * r]);
      // On ice it goes on, once along the rim.
      const slide = yard().frozen ? (k) => spot(a + 1.9 * (1 - (1 - k) ** 2.2), BASIN.r * (0.86 + 0.1 * k)) : null;
      await pebble(spot(a, BASIN.r * 0.86), { on: slide, slides: 1.5 });
      if (slide) {
        noise.skip(3);
        doings.after(0.7, () => say(one, 'Der Wunsch rutscht noch.'));
        return;
      }
      noise.plop(2);
      flurry.burst('drop', spot(a, BASIN.r * 0.86), {
        many: 14,
        wide: 0.05,
        tall: 0.01,
        up: 2.6,
        out: 0.7,
        floor: yard().level(one) + BASIN.y - 0.02,
      });
      doings.after(0.35, () => {
        yard().live.get(one.key)?.surge();
        noise.water();
      });
      doings.after(0.8, () => say(one, WISHES[(n - 1) % WISHES.length]));
    },
    gate: (place) => atGate(find(place)),
    /** The snowman lifts his pail, but only once. */
    async hail(place) {
      const one = find(place);
      if (!one || busy.has(one.key) || !(await goTo(one))) return;
      const n = count(one);
      you.wave(1.5);
      if (n % 2 === 0) {
        doings.after(1.3, () => say(one, 'Er tut wieder so, als wäre nichts.'));
        return;
      }
      const [, pail] = yard().loosen(one, ['body', 'pail']);
      claim(one, 3, () => yard().fasten(one.key));
      doings.after(1, () => noise.toss());
      doings.after(2.4, () => noise.put());
      // The pail turns around its own middle, and not around the feet of the snowman.
      const at = V(0.015, 1.215, -0.01);
      doings.run((s) => {
        const k = smooth(clamp(Math.min((s - 1) / 0.35, (2.55 - s) / 0.35), 0, 1));
        pail.rotation.set(-0.1 * k, 0, -0.42 * k);
        pail.position.copy(at).sub(at.clone().applyEuler(pail.rotation));
        pail.position.y += 0.2 * k;
        return s < 3;
      });
      doings.after(2.7, () => say(one, 'Er hat den Eimer gelüpft.', 'Niemand wird dir das glauben.'));
    },
    dance: (place) => roundDance(find(place)),
    async sway(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      doings.pose('give', 0.3);
      noise.rustle();
      let swing = swings.get(one.key);
      if (!swing) {
        const [, paper] = yard().loosen(one, ['stick', 'paper']);
        swing = { one, paper, a: 0, v: 0 };
        swings.set(one.key, swing);
        const hook = V(...HOOK);
        doings.run(
          (s, dt) => {
            swing.v += (-19 * Math.sin(swing.a) - 0.34 * swing.v) * dt;
            swing.a += swing.v * dt;
            paper.rotation.set(swing.a * swing.way[1], 0, -swing.a * swing.way[0]);
            paper.position.copy(hook).sub(hook.clone().applyEuler(paper.rotation));
            return s < 1 || Math.abs(swing.a) + Math.abs(swing.v) * 0.2 > 0.03;
          },
          () => {
            swings.delete(one.key);
            yard()?.fasten(one.key);
          },
        );
      }
      // It goes away from whoever has pushed it.
      const from = into(one, doings.walk.at);
      const far = Math.hypot(HOOK[0] - from.x, HOOK[2] - from.z) || 1;
      swing.way = [(HOOK[0] - from.x) / far, (HOOK[2] - from.z) / far];
      swing.v = Math.min(5.4, Math.abs(swing.v) + 3.1);
      say(one, 'Er schaukelt noch, wenn du längst weg bist.');
    },
    async loop(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      doings.arm(0.7, (s) => mix(-2.1, -0.7, smooth(clamp(s / 0.4, 0, 1))));
      noise.swish();
      yard().live.get(one.key)?.loop();
      doings.after(1.5, () => say(one, 'Ein Looping.', 'Der Drachen guckt stolz.'));
    },
    async jingle(place) {
      const one = find(place);
      if (!one || !(await goTo(one))) return;
      doings.pose('give', 0.4);
      yard().nudge(one, 0.7);
      for (let n = 0; n < 6; n += 1) doings.after(0.05 + n * 0.1, () => noise.chime(n));
      say(
        one,
        rules.skyOver(content, store.world, store.me.at).season === 'winter'
          ? 'Klingt nach Dezember.'
          : 'Klingt nach Dezember, egal wann.',
      );
    },
    async leap() {
      const way = crossing();
      const { walk } = doings;
      if (!way || chapterOf().busy) return;
      const { one, to } = way;
      const from = walk.at.clone();
      const turn = Math.atan2(to.x - from.x, to.z - from.z);
      const land = doings.floor(to.x, to.z);
      const hedge = one.what === 'hedge';
      const high = hedge ? 0 : Math.max(from.y, land) - Math.min(from.y, land) + yard().tall(one) * 0.92;
      const n = count(one, 'link');
      if (hedge) {
        yard().nudge(one, 0.72);
        noise.rustle();
        doings.pose('lean', 0.5);
        const { x, z } = middle(one);
        flurry.burst(
          'leaf',
          { x, y: from.y + 0.7, z },
          { many: 16, wide: 0.35, tall: 0.3, up: 1.4, out: 1, floor: land + 0.02 },
        );
      } else noise.jump();
      await walk.guide(hedge ? 0.5 : 0.56, (k) => ({
        x: mix(from.x, to.x, k),
        z: mix(from.z, to.z, k),
        y: mix(from.y, land, k) + high * 4 * k * (1 - k),
        turn,
        leap: hedge ? 0 : Math.sin(k * Math.PI),
        speed: hedge ? 3.4 : 0,
      }));
      noise.step();
      const words = hedge ? (n % 4 === 1 ? 'Ein Blatt kommt mit.' : '') : (HOPS[n] ?? '');
      const next = crossing();
      if (words) doings.tell(`link ${(next?.one ?? one).place}`, words);
    },
  };

  /** The robin comes as long as nobody moves, and in the end it comes very close. */
  async function holdStill(one) {
    if (!one || busy.has(one.key) || !(await goTo(one))) return;
    const robin = yard().live.get(one.key);
    const chapter = chapterOf();
    if (!robin || chapter.busy) return;
    const { walk } = chapter;
    const { turnTo } = walk;
    busy.add(one.key);
    const at = out(one, [0, 0.3, 0]);
    const side = into(one, walk.at);
    const away = Math.atan2(-side.x, -side.z);
    /** Places on the rim, counted from the far side of the child. */
    const rim = (angle, r = 0.385) => V(Math.sin(away + angle) * r, 0.88, Math.cos(away + angle) * r);
    const sky = V(Math.sin(away + 0.7) * 3.4, 4.4, Math.cos(away + 0.7) * 3.4);
    const crown = () => into(one, V(you.at.x, you.at.y + you.figure.height + 0.075, you.at.z));
    /** Where it goes and how long it stays there: [place, seconds, what it does]. */
    const stops = [
      [() => rim(0.5), 1.5],
      [() => rim(0.1, 0.1).setY(0.81), 2, 'bath'],
      [() => rim(-0.6), 1.2],
      [() => rim(-2.3), 1.5, 'look'],
      [crown, 3.4, 'crown'],
    ];
    let flight = { from: sky, to: stops[0][0], k: 0, high: 0 };
    let n = 0;
    let stays = 0;
    let state = 'comes';
    let onHead;
    let gone;
    const sits = new Promise((done) => (onHead = done));
    const left = new Promise((done) => (gone = done));
    robin.follow((bird, head, dt, t) => {
      const { from, to, high } = flight;
      flight.k = Math.min(1, flight.k + dt / (state === 'goes' ? 0.9 : n ? 0.42 : 1.1));
      const k = smooth(flight.k);
      const end = typeof to === 'function' ? to() : to;
      bird.position.lerpVectors(from, end, k);
      bird.position.y += high * 4 * k * (1 - k);
      const [dx, dz] = [end.x - from.x, end.z - from.z];
      const [, seconds, what] = stops[n];
      if (flight.k < 1) bird.rotation.set(-0.15, Math.atan2(dx, dz), 0.2 * Math.sin(t * 40));
      else if (state === 'goes') {
        gone();
        return;
      } else {
        const bath = what === 'bath' ? 1 : 0;
        const face =
          what === 'crown'
            ? Math.atan2(at.x - you.at.x, at.z - you.at.z) - (one.turn * Math.PI) / 2
            : what === 'look'
              ? Math.atan2(side.x - end.x, side.z - end.z)
              : away + 2.2 + n;
        bird.rotation.set(0, face + bath * 0.16 * Math.sin(t * 17), bath * 0.14 * Math.sin(t * 23));
        bird.position.y += bath * 0.014 * Math.sin(t * 21);
        if (bath && Math.random() < dt * 9)
          flurry.burst('drop', out(one, end.toArray()), {
            many: 4,
            wide: 0.06,
            tall: 0.02,
            up: 1.5,
            out: 0.6,
            floor: at.y + 0.44,
            size: 0.7,
          });
        if (!stays) {
          if (what === 'crown') onHead(true);
          else noise.step();
        }
        stays += dt;
        if (stays > seconds) {
          stays = 0;
          state = n === stops.length - 1 ? 'goes' : 'comes';
          flight = {
            from: end.clone(),
            to: state === 'goes' ? sky : stops[n + 1][0],
            k: 0,
            high: state === 'goes' ? 0.2 : 0.14,
          };
          if (state !== 'goes') n += 1;
        }
      }
      head.rotation.set(
        0.1 * Math.sin(t * 1.3),
        what === 'look' ? 0 : 0.7 * Math.sin(Math.floor(t * 1.1) * 2.3),
        what === 'look' ? 0.4 * Math.sign(Math.sin(t * 2.6)) : 0.16 * Math.sin(Math.floor(t * 0.8) * 1.7),
      );
    });
    let says = ['Mehr kann man von einem Vogel nicht verlangen.'];
    await chapter.play(doings.watch(at, { wide: 0.5, high: 0.9 }), async ({ next, show }) => {
      walk.turnTo = turnTo;
      show(card({ title: 'Ganz still …', buttons: [{ act: 'stop', label: 'Aufhören', icon: 'stand' }] }));
      const moved = next(40, ['tap', 'keys', 'stop']);
      const first = await Promise.race([sits, moved]);
      if (first === true) {
        noise.chirp();
        you.feel('amazed', 4);
        show(card({ title: 'Es sitzt auf deinem Kopf.' }));
        await Promise.race([left, moved]);
      } else says = first === 'stop' ? [] : ['Weg.', 'Rotkehlchen mögen keine schnellen Entscheidungen.'];
      if (state !== 'goes') {
        const { position } = robin.group.children[0];
        [state, flight] = ['goes', { from: position.clone(), to: sky, k: 0, high: 0.2 }];
        noise.chirp();
        await Promise.race([left, game.wait(1.1)]);
      }
      walk.turnTo = null;
    });
    robin.follow(null);
    busy.delete(one.key);
    if (says.length) say(one, ...says);
  }

  /** Somebody knocks at the gate of a sand castle, and it is not empty. */
  async function atGate(one) {
    if (!one || busy.has(one.key)) return;
    const { terrain, walk } = chapterOf();
    // Beside the gate, so that one does not stand in the way of whoever looks at it.
    const place = [
      [0.62, 0, 0.66],
      [-0.62, 0, 0.66],
      [0.25, 0, 0.95],
      [-0.25, 0, 0.95],
    ]
      .map((p) => out(one, p))
      .filter(({ x, z }) => terrain.free(x, z, terrain.girth))
      .sort((a, b) => a.distanceTo(walk.at) - b.distanceTo(walk.at))[0];
    if (place && place.distanceTo(walk.at) > 0.2) {
      if (!(await doings.goTo(place, 0.1))) return;
    } else if (!(await goTo(one))) return;
    if (chapterOf().busy) return;
    const group = new THREE.Group();
    const at = out(one, [0, 0, 0]);
    group.position.copy(at);
    group.rotation.y = (one.turn * Math.PI) / 2;
    const crab = creature('crab');
    crab.group.scale.setScalar(0.34);
    group.add(crab.group);
    game.scene.add(group);
    let k = 0;
    let to = 0;
    let wild = 0;
    let t = 0;
    doings.run(
      (s, dt) => {
        t += dt;
        k = clamp(k + (to ? dt / 0.5 : -dt / 0.26), 0, 1);
        crab.group.visible = k > 0.02;
        crab.group.position.set(
          0.05 * Math.sin(t * 3) * k,
          0.06 + 0.012 * Math.abs(Math.sin(t * 14)) * (k < 1 ? 1 : 0.2),
          mix(0.1, 0.37, smooth(k)),
        );
        crab.live({ t, wild });
        return s < 9 && Boolean(group.parent);
      },
      () => group.removeFromParent(),
    );
    const gate = (one.turn * Math.PI) / 2;
    // From the other side than the child, or one would see nothing but its back.
    const side = Math.sign(wrap(towards(at, walk.at) - gate)) || 1;
    const yaws = [0.8, 1.1, 0.5].map((k) => gate - side * k);
    await chapterOf().scene(
      doings.watch(at, { wide: 0.45, high: 0.75, pitch: 0.34, yaws, nearest: 2.3, low: 60 }),
      async () => {
        walk.turnTo = Math.atan2(at.x - walk.at.x, at.z - walk.at.z);
        await game.wait(0.5);
        doings.pose('lean', 2.8, 1.2);
        await game.wait(0.35);
        you.knock();
        noise.knock();
        await game.wait(0.8);
        to = 1;
        await game.wait(0.55);
        wild = 1;
        noise.click();
        hud.word('Besetzt!', out(one, [0, 0.42, 0.4]));
        await game.wait(0.95);
        wild = 0;
        to = 0;
        noise.put();
        await game.wait(0.45);
      },
    );
    group.removeFromParent();
    say(one, 'Besetzt.', 'Die Krabbe wohnt hier bis zum nächsten Regen.');
  }

  /** Twice around the maypole, and whoever is near joins in. */
  async function roundDance(one) {
    if (!one || !(await goTo(one))) return;
    const { terrain, walk, folk } = chapterOf();
    const { x, z } = middle(one);
    const ring = [1.75, 1.5, 2, 1.25].find((r) =>
      Array.from({ length: 24 }, (_, n) => (n / 24) * TAU).every((a) =>
        terrain.free(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.2),
      ),
    );
    if (!ring) {
      say(one, 'Zum Tanzen fehlt ringsherum ein bisschen Platz.');
      return;
    }
    const from = walk.at.clone();
    const a0 = Math.atan2(from.x - x, from.z - z);
    const start = Math.hypot(from.x - x, from.z - z);
    const { yaw } = eye.now;
    const y = terrain.floorAt(x, z);
    dancing = true;
    await chapterOf().scene(
      () => eye.stand(V(x, y + 1.25, z), { yaw, pitch: 0.3, dist: 8.4, frame: [0, 0], pace: 3 }),
      async () => {
        you.feel('happy', 9);
        const others = [...folk.here.values()].filter(
          (other) => Math.hypot(other.x - x, other.z - z) < 13 && !other.seat,
        );
        for (const other of others)
          doings.after(0.6 + 0.3 * Math.random(), () => {
            other.actor.feel('happy', 7);
            other.actor.hop(5);
          });
        await walk.guide(8, (k) => {
          // The first and the last steps are slower.
          const s = k - (Math.sin(k * TAU) / TAU) * 0.55;
          const a = a0 + s * TAU * 2;
          const r = mix(start, ring, smooth(clamp(k * 6, 0, 1))) + (start - ring) * smooth(clamp(k * 6 - 5, 0, 1));
          const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
          return {
            x: px,
            z: pz,
            y: terrain.floorAt(px, pz) + 0.17 * Math.abs(Math.sin(s * TAU * 6)),
            turn: a + Math.PI / 2,
            speed: 3.4,
          };
        });
        walk.turnTo = Math.atan2(x - walk.at.x, z - walk.at.z);
        await game.wait(0.4);
      },
    );
    dancing = false;
    say(one, 'Zwei Runden.', 'Der Baum dreht sich noch, du nicht mehr.');
  }

  function thing(one) {
    const id = idOf(one);
    return doings.thing({
      id,
      ...middle(one),
      ...reachOf(one),
      top: yard().tall(one) + 0.15,
      at: (p) => isAt(one, p),
      offer: () => doings.card(id, waysOf(one)),
    });
  }
  return {
    DEEDS,
    *things() {
      if (!yard()) return;
      survey();
      const { walk } = doings;
      if (walk.chair || walk.away) return;
      for (const one of all) {
        const { x, z } = middle(one);
        if (Math.hypot(x - walk.at.x, z - walk.at.z) < NEAR && waysOf(one).length) yield thing(one);
      }
      const way = crossing();
      if (!way) return;
      const { one } = way;
      const { x, z } = middle(one);
      const id = `link ${one.place}`;
      const tall = doings.floor(walk.at.x, walk.at.z) + yard().tall(one);
      const hedge = one.what === 'hedge';
      yield {
        id,
        x: walk.at.x,
        z: walk.at.z,
        r: 1,
        lead: -0.72,
        goes: () => true,
        idle: true,
        body: { x, z, r: 0.6, tall: yard().tall(one) },
        at: (p) => Math.abs(p.x - x) < 0.6 && Math.abs(p.z - z) < 0.6 && p.y < tall && p.y > tall - 1.4,
        offer: () => doings.card(id, [use('leap', one, hedge ? 'Durchschlüpfen' : 'Drüberspringen', 'leap')]),
      };
    },
    /** What is further away and was pointed at. Fences are not meant to be, one points at what lies behind them. */
    hit(p) {
      if (!yard()) return null;
      survey();
      const one = all.find((each) => doings.sees(middle(each)) && isAt(each, p) && waysOf(each).length);
      return one ? thing(one) : null;
    },
    move() {
      band.play(dancing ? 'blossom' : null, 0.9);
    },
    leave() {
      dancing = false;
      band.play(null, 0);
      counts.clear();
      swings.clear();
      busy.clear();
      for (const [key, live] of yard()?.live ?? []) if (key && live.follow) live.follow(null);
    },
  };
}
