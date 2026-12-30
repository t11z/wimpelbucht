/*
 * What one can do with each of the goods while one holds it. Most of it is good for nothing, and that is what it is for.
 * Whatever can be eaten is gone afterwards, everything else stays in the hand.
 *
 * A use: { label(), use(), move?(dt), arms?(), clear?(), stops?, on?, how?, model? }. hand: see hand.js. stops: pressing
 * again while it goes on is allowed. on: for what stays the way it is until one uses it again. how: another way to carry
 * it. model: another model than the one in held.js. use() says false if it was not for the others to see.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { ease, SNEEZE } from '../actors.js';
import { ball, Kit, limb, slab, sweep } from '../kit.js';
import { art } from '../packs/art.js';
import { toneOf } from '../packs/draw.js';
import { mix, smooth } from './doings.js';
import { creature } from './fauna/index.js';
import { bulbs, star } from './festive.js';
import { PETALS } from './flowers.js';
import { BERRY, BLACK, CREAM, HAZEL, SUN } from './goods.js';
import { flyer, held, lantern, piece, spoon, umbrella, WAYS } from './held.js';
import { content, store } from './store.js';
import { SITS } from './walk.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
/** From 0 up to 1 and back again. */
const bump = (k) => Math.sin(clamp(k) * Math.PI);
/** Says something once, and then not again before the next visit. */
const said = new Set();
function once(hand, id, words) {
  if (!hand.tells || said.has(id)) return;
  said.add(id);
  hand.game.hint(words, 7);
}
/** The arm that brings something to the mouth, and one that holds it up. */
const TO_MOUTH = { x: -1.95, z: -0.3, out: [-16, 20, 34] };
const UP = { x: -2.6, z: 0.1, out: [-4, 10, 10] };

/* ------------------------------------------------------------------ what can be eaten */

const CRUMBS = {
  berry: BLACK,
  pea: ['#8FD665', '#57A347', 0.6],
  tomato: ['#F2503F', '#BF2E33', 0.9],
  rhubarb: ['#E05A78', '#B93A58', 0.4],
  nut: HAZEL,
  roastednuts: HAZEL,
  berrytart: BLACK,
  macaroons: ['#F4B6CC', '#D98CAA'],
};
const CRUST = ['#EDB566', '#CB8A3F', 0.2];
/** Small enough to be thrown up and caught. */
const TOSSED = { berry: 0.036, nut: 0.036, pea: 0.028, roastednuts: 0.034, cookies: 0.05, macaroons: 0.045 };
const STEAM = ['#FFFFFF', '#E6ECF8'];
const YUM = ['Mmh!', 'Lecker!', 'Mampf.', 'Hm!'];

function tossed(hand, id) {
  const { game } = hand;
  const { noise, hud } = game;
  const tone = CRUMBS[id] ?? CRUST;
  let flying = null;
  const clear = () => {
    flying?.removeFromParent();
    flying = null;
  };
  return {
    label: () => 'Essen',
    clear,
    use() {
      const [ONE, MANY] = [0.95, 3];
      // Now and then one of them lands somewhere else.
      const misses = Math.random() < 0.3 ? 1 : -1;
      let [thrown, landed] = [-1, -1];
      let from = V();
      hand.play(
        ONE * MANY + 0.1,
        (s) => {
          const n = Math.min(MANY - 1, Math.floor(s / ONE));
          const u = clamp((s - n * ONE - 0.14) / 0.7);
          hand.arms = [null, { ...WAYS.palm[1], x: -1.24 - 0.75 * bump((s - n * ONE) / 0.34) }];
          hand.look = hand.from(0, 3, 1.4);
          if (u > 0 && thrown < n) {
            thrown = n;
            from = hand.you.palm().add(V(0, 0.08, 0));
            flying ??= piece(tone, TOSSED[id], id === 'cookies' ? 0.4 : 1);
            game.scene.add(flying);
            hand.size = 1 - (n + 1) * 0.16;
            noise.toss();
          }
          if (!flying) return;
          const to = n === misses ? hand.from(0.12, hand.you.figure.height * 0.74, 0.34) : hand.mouth;
          flying.visible = u < 1;
          flying.position.lerpVectors(from, to, u);
          flying.position.y += 0.95 * 4 * u * (1 - u);
          flying.rotation.set(u * 7, 0, u * 4);
          if (u < 1 || landed >= n) return;
          landed = n;
          if (n !== misses) {
            noise.nibble();
            hand.flurry.burst('crumb', to, { tone, many: 4, up: 0.8, out: 0.6, wide: 0.03, size: 0.6 });
            return;
          }
          // It bounces off the nose and rolls away.
          noise.under();
          hud.word('Hoppla!', hand.head);
          hand.you.feel('amazed', 1.4);
          hand.flurry.send('crumb', to, hand.from(0.7, 0.02, 1.1), {
            tone,
            seconds: 0.55,
            size: TOSSED[id] / 0.022,
            stays: 0.7,
          });
        },
        (done) => {
          clear();
          if (!done) return;
          hud.word(YUM[Math.floor(Math.random() * YUM.length)], hand.head);
          hand.you.feel('happy', 2.6);
          hand.gone();
        },
      );
    },
  };
}

function bitten(hand, id) {
  if (TOSSED[id]) return tossed(hand, id);
  const { game } = hand;
  const { noise, hud } = game;
  const { you } = hand;
  const sour = id === 'rhubarb';
  return {
    label: () => 'Essen',
    use() {
      const ONE = sour ? 0.95 : 0.78;
      let bites = 0;
      hand.lift.at = null;
      hand.play(
        ONE * 3 + 0.2,
        (s) => {
          const n = Math.min(2, Math.floor(s / ONE));
          const u = (s - n * ONE) / ONE;
          const near = smooth(clamp(u / 0.3)) * (1 - smooth(clamp((u - 0.66) / 0.3)));
          hand.arms = near > 0.3 ? [null, TO_MOUTH] : WAYS[hand.model.how];
          // A stalk is eaten from below. Nobody eats the leaf.
          if (sour) hand.tilt.x = 1.25 * near;
          if (near > 0.3)
            hand.lift.at = sour
              ? () => hand.from(0, you.figure.height * 0.7, 0.36 + hand.model.high * hand.size * 0.24)
              : () => hand.mouth.add(V(0, -hand.model.middle * hand.size, 0));
          else hand.lift.at = null;
          hand.look = hand.from(0, 0.8, 1);
          if (u < 0.45 || bites > n) return;
          bites = n + 1;
          noise.crunch();
          hand.size = [0.78, 0.52, 0.01][n];
          hand.flurry.burst('crumb', hand.mouth, {
            tone: CRUMBS[id] ?? CRUST,
            many: 9,
            up: 0.9,
            out: 0.8,
            wide: 0.05,
            floor: hand.you.at.y + 0.02,
          });
          if (sour && n < 2) {
            hud.word(n ? 'Sauer!' : 'Uiii!', hand.head);
            hand.you.feel('amazed', 0.9);
            hand.shiver(0.5);
          }
        },
        (done) => {
          if (!done) return;
          hud.word(sour ? 'Gar nicht so sauer.' : YUM[Math.floor(Math.random() * YUM.length)], hand.head);
          hand.you.feel('happy', 3);
          hand.gone();
        },
      );
    },
  };
}

function spooned(hand, id) {
  const { game } = hand;
  const { noise, hud } = game;
  const hot = !/jam|crumble|grits/.test(id);
  let tool = null;
  const clear = () => {
    tool?.removeFromParent();
    tool = null;
  };
  return {
    label: () => 'Löffeln',
    how: 'hug',
    clear,
    use() {
      const ONE = 0.95;
      let spoons = 0;
      // The other arm holds it where it was.
      const low = hand.root.position.y - hand.you.at.y;
      tool = spoon();
      game.scene.add(tool);
      hand.play(
        ONE * 3 + 0.25,
        (s, k, dt) => {
          const n = Math.min(2, Math.floor(s / ONE));
          const u = (s - n * ONE) / ONE;
          const near = smooth(clamp((u - 0.22) / 0.28)) * (1 - smooth(clamp((u - 0.74) / 0.24)));
          hand.arms = [
            WAYS.hug[0],
            near > 0.4 ? TO_MOUTH : { x: -1.62 + 0.12 * Math.sin(s * 16), z: -0.1, out: [-6, 6, 16] },
          ];
          hand.lift.at = () => hand.from(-0.03, low, 0.2 + hand.model.deep * 0.5);
          const over = hand.root.position.clone().add(V(0, hand.model.high * 0.92 - hand.model.foot + 0.02, 0));
          tool.position.lerpVectors(over, hand.mouth.add(V(0, -0.04, 0)), near);
          tool.position.y += 0.08 * bump(near);
          tool.rotation.set(0.25 * (1 - near), hand.you.turn + Math.PI, 0);
          hand.look = near > 0.4 ? hand.from(0, 0.8, 1) : hand.from(0, 0.2, 0.7);
          if (hot && Math.random() < dt * 3)
            hand.flurry.burst('ash', over, { tone: STEAM, many: 1, up: 0.35, out: 0.1, wide: 0.07, size: 0.7 });
          if (u < 0.5 || spoons > n) return;
          spoons = n + 1;
          noise.slurp();
        },
        (done) => {
          clear();
          if (!done) return;
          hud.word(YUM[Math.floor(Math.random() * YUM.length)], hand.head);
          hand.you.feel('happy', 3);
          hand.gone();
        },
      );
    },
  };
}

function sipped(hand) {
  const { game } = hand;
  const { noise, hud } = game;
  return {
    label: () => 'Trinken',
    move(dt) {
      if (Math.random() < dt * 2)
        hand.flurry.burst('ash', hand.root.position.clone().add(V(0, hand.model.high * hand.size, 0)), {
          tone: STEAM,
          many: 1,
          up: 0.35,
          out: 0.08,
          wide: 0.03,
          size: 0.6,
        });
    },
    use() {
      const ONE = 1.05;
      let sips = 0;
      hand.play(
        ONE * 3,
        (s) => {
          const n = Math.min(2, Math.floor(s / ONE));
          const u = (s - n * ONE) / ONE;
          const near = smooth(clamp(u / 0.3)) * (1 - smooth(clamp((u - 0.68) / 0.3)));
          hand.arms = [null, near > 0.3 ? TO_MOUTH : WAYS.palm[1]];
          hand.lift.at = near > 0.3 ? () => hand.mouth.add(V(0, hand.model.foot - hand.model.high * 0.8, 0)) : null;
          hand.tilt.x = -0.6 * near;
          if (u < 0.4 || sips > n) return;
          sips = n + 1;
          noise.slurp();
        },
        (done) => {
          if (!done) return;
          hud.word('Aaah.', hand.head);
          hand.you.feel('happy', 3);
          hand.gone();
        },
      );
    },
  };
}

function licked(hand) {
  const { game } = hand;
  const { noise, hud } = game;
  return {
    label: () => 'Schlecken',
    use() {
      const ONE = 0.62;
      let licks = 0;
      hand.play(
        ONE * 5,
        (s) => {
          const n = Math.min(4, Math.floor(s / ONE));
          const u = (s - n * ONE) / ONE;
          hand.arms = [null, TO_MOUTH];
          hand.lift.at = () => hand.mouth.add(V(0, hand.model.foot - hand.model.high * (0.93 - 0.4 * smooth(u)), 0));
          hand.squash = 1 - 0.13 * (n + u);
          if (u < 0.4 || licks > n) return;
          licks = n + 1;
          if (n < 4) noise.lick(n);
          else noise.crunch();
          if (n === 2) {
            hud.word('Brrr!', hand.head);
            hand.shiver(0.5);
          }
        },
        (done) => {
          hand.squash = 1;
          if (!done) return;
          hud.word('Mmh!', hand.head);
          hand.you.feel('happy', 3);
          hand.gone();
        },
      );
    },
  };
}
const EATEN = { bite: bitten, spoon: spooned, sip: sipped, lick: licked };

/* ------------------------------------------------------------------ the umbrella */

function umbrellaUse(hand) {
  const { game } = hand;
  const { noise, hud } = game;
  const model = umbrella();
  /** The hand comes in front of the shoulder, so that the stick passes beside the cheek and the cloth lies over the head. */
  const OPEN = { x: -1.72, z: 0.2, out: [6, 12, 12] };
  /** On the shoulder, as long as it is shut. */
  const SHUT = { x: -1.05, z: 0.5, out: [0, 0, 6] };
  let [want, k, fast, flip] = [0, 0, 0, 0];
  let [turned, lifted, gust, drum] = [0, 0, 2.4, 0];
  /** Whoever has hair that stands up, or a high hat, holds it by the lower end. */
  const higher = () =>
    clamp(new THREE.Box3().setFromObject(hand.you.figure.head).max.y - hand.you.at.y - 1.42, 0, 0.12);
  const top = () => hand.root.localToWorld(V(0, model.HIGH + 0.06, 0));
  const flap = (much = 6) => hand.flurry.burst('drop', top(), { many: much, wide: 0.7, tall: 0.1, up: 1.2, out: 1.6 });
  return {
    model: { ...model, how: 'fist', high: 1, wide: 0.3, deep: 0.3 },
    stops: true,
    label: () => (want ? 'Zuklappen' : 'Aufspannen'),
    arms: () => [null, want || k > 0.3 ? OPEN : SHUT],
    get on() {
      return want === 1;
    },
    use() {
      want = 1 - want;
      [turned, lifted] = [0, 0];
      gust = 2.4;
      noise.flap(want === 1);
      if (!want) {
        if (game.weather.over(store.me.at).weather === 'rain' && !game.within) flap(16);
        return;
      }
      model.group.position.y = higher();
      hand.you.feel('happy', 1.6);
      if (game.within)
        once(
          hand,
          'indoors',
          'Drinnen einen Schirm aufzuspannen bringt Unglück. Das steht auf einer von Hugos Listen, auf einer anderen steht das Gegenteil.',
        );
    },
    move(dt) {
      // It springs open and a little too far, and folds without any of that.
      if (want) {
        for (let n = 0; n < 3; n += 1) {
          fast += ((1 - k) * 420 - fast * 21) * (dt / 3);
          k += fast * (dt / 3);
        }
      } else {
        fast = 0;
        k += (0 - k) * ease(15, dt);
      }
      model.open(clamp(k, 0, 1.14));
      const inside = turned > 0 ? 1 : 0;
      flip += (inside - flip) * ease(17, dt);
      model.flip(flip);
      hand.tilt.set(mix(-0.95, -0.25, clamp(k)), 0, mix(-0.24, 0.23, clamp(k)));
      const { weather } = game.weather.over(store.me.at);
      const wind = !game.within ? game.wind : 0;
      const { speed } = game.chapter.walk;
      if (!want || k < 0.7) {
        hand.you.rise += (0 - hand.you.rise) * ease(9, dt);
        return;
      }
      if (!game.within && weather === 'rain') {
        drum -= dt;
        if (drum < 0) {
          drum = 0.05 + Math.random() * 0.13;
          noise.patter();
          const [a, r] = [Math.random() * TAU, Math.sqrt(Math.random())];
          hand.root.updateWorldMatrix(true, false);
          hand.flurry.burst('drop', hand.root.localToWorld(model.top(a, r)), {
            many: 2,
            wide: 0.02,
            up: 1.3,
            out: 0.9,
            size: 0.8,
            floor: hand.you.at.y,
          });
        }
      }
      if (wind > 1.9) {
        gust -= dt;
        if (gust < 0) {
          gust = 5 + Math.random() * 6;
          noise.gust();
          if (speed > 3) {
            lifted = 1.25;
            hud.word('Huiii!', hand.head);
            hand.you.feel('happy', 1.8);
          } else {
            turned = 1.7;
            hud.word('Wupp!', hand.head);
            hand.you.feel('amazed', 1.7);
            noise.flap(false);
          }
        }
      }
      if (turned > 0) {
        turned -= dt;
        if (turned <= 0) noise.flap(true);
        // It takes some shaking until it is an umbrella again.
        if (turned < 0.7) hand.tilt.z += 0.16 * Math.sin(turned * 34);
      }
      lifted = Math.max(0, lifted - dt);
      const rise = 0.5 * bump(1 - lifted / 1.25) * (lifted > 0 ? 1 : 0);
      if (hand.you.rise > 0.02 && !lifted) noise.under(0.4);
      hand.you.rise = rise;
    },
    clear() {
      hand.you.rise = 0;
    },
  };
}

/* ------------------------------------------------------------------ what one lets fly, shine and turn */

function kiteUse(hand) {
  const { game } = hand;
  const { noise } = game;
  const model = flyer();
  const LONG = 3.5;
  // The kite itself hangs in the world. In the hand there is only a place for it.
  const seat = new THREE.Group();
  const at = V();
  let [on, back, high, way, t] = [false, 1, 0.1, null, 0];
  game.scene.add(model.group, model.line);
  model.line.visible = false;
  return {
    model: { group: seat, how: 'fist', high: 0.9, wide: 0.7, deep: 0.1 },
    stops: true,
    get on() {
      return on;
    },
    label: () => (on ? 'Einholen' : 'Steigen lassen'),
    arms: () => (on ? [null, { ...UP, x: -2.1 + 0.16 * Math.sin(t * 2.2) }] : WAYS.fist),
    use() {
      on = !on;
      if (!on) {
        back = 0;
        noise.whirl();
        return;
      }
      if (game.within) {
        on = false;
        noise.no();
        once(hand, 'kite', 'Unter der Zimmerdecke ist der Himmel schon zu Ende. Draußen geht es höher.');
        return;
      }
      high = 0.35;
      way = null;
      noise.swish();
      hand.you.feel('happy', 2);
      if (game.wind < 0.9) once(hand, 'calm', 'Heute weht kaum Wind. Wenn du rennst, steigt der Drachen trotzdem.');
    },
    move(dt) {
      t += dt;
      const { you } = hand;
      const { walk, terrain } = game.chapter;
      const palm = you.palm();
      const home = palm.clone().add(hand.from(0.12, 0, 0.02).sub(you.at));
      home.y = palm.y + 0.26;
      if (on) {
        const wind = game.wind;
        const pull = clamp(wind * 0.5 + walk.speed * 0.13, 0, 1.15);
        high += (mix(0.3, 1.18, clamp(pull)) - high) * ease(pull > high ? 1.6 : 0.8, dt);
        // The wind takes it along, and whoever runs has it behind.
        const [wx, wz] = [
          0.94 * wind - Math.sin(walk.heading) * walk.speed * 0.75,
          0.35 * wind - Math.cos(walk.heading) * walk.speed * 0.75,
        ];
        const want = Math.atan2(wx, wz);
        way = way === null ? want : way + Math.atan2(Math.sin(want - way), Math.cos(want - way)) * ease(1.1, dt);
        const up = high + 0.05 * Math.sin(t * 0.9) * pull;
        const off = way + 0.13 * Math.sin(t * 0.7) * pull;
        const goal = palm
          .clone()
          .add(V(Math.sin(off) * Math.cos(up) * LONG, Math.sin(up) * LONG, Math.cos(off) * Math.cos(up) * LONG));
        goal.y = Math.max(goal.y, (terrain?.floorAt(goal.x, goal.z) ?? you.at.y) + 0.5);
        at.lerp(goal, ease(3.2, dt));
        back = 0;
      } else {
        back = Math.min(1, back + dt * 1.9);
        at.lerp(home, back === 1 ? 1 : ease(4 + 16 * back, dt));
      }
      const { group, tail, line } = model;
      group.visible = hand.root.visible && hand.there > 0.02;
      group.position.copy(at);
      group.scale.setScalar(Math.max(0.01, hand.there * (on ? 1.35 : mix(1.35, 0.66, back))));
      // Its face is turned to whoever holds it, and half of it to whoever looks on.
      const { position } = game.stage.camera;
      const [near, far] = [palm.clone().sub(at).setY(0).normalize(), position.clone().sub(at).setY(0).normalize()];
      const eyes = Math.atan2(near.x + far.x * 1.2, near.z + far.z * 1.2);
      if (on || back < 1) group.rotation.set(0.34 * high, eyes, 0.2 * Math.sin(t * 1.3) * clamp(high * 2), 'YXZ');
      else group.rotation.set(-0.1, you.turn + you.twist, -0.12, 'YXZ');
      tail.rotation.set(0.2 * Math.sin(t * 2.3) - 0.3 * high, 0, 0.24 * Math.sin(t * 1.7) + 0.1 * Math.sin(t * 4.3));
      line.visible = group.visible && (on || back < 1);
      if (!line.visible) return;
      const to = at.clone().sub(palm);
      const long = to.length();
      line.position.copy(palm);
      line.quaternion.setFromUnitVectors(V(0, 0, 1), to.divideScalar(long || 1));
      line.scale.set(1, 1, long);
      hand.look = at.clone();
    },
    hide() {
      model.group.visible = false;
      model.line.visible = false;
    },
    clear() {
      model.group.removeFromParent();
      model.line.removeFromParent();
    },
  };
}

/** While it burns, it lends its light to whatever is close by. */
const glowing = (hand, on, reach, up = 0.2) => {
  const { shore, within } = hand.game;
  if (within) return;
  const { x, y, z } = hand.root.position;
  shore.spare(on ? { x, y: y + up, z, reach } : null);
};
const lampionUse = (hand) => {
  const { group, swing, light } = lantern();
  return burns(hand, { group, how: 'fist', high: 0.65, wide: 0.3, deep: 0.4 }, { swing, light, reach: 4.6, up: 0.3 });
};
/** A lantern out of a pack. Its flame is where its drawing has a lamp, and is to be seen only while it burns. */
function shines(hand, id) {
  const model = held(id);
  const [inner] = model.group.children;
  const { lamps: [{ at, r }] = [{ at: [0, 0.2, 0], r: 4.5 }] } = art.goods[id];
  const kit = new Kit();
  kit.add(ball(0.03, 0.05, 0.03, 10), ['#FFF6D0', '#FFE08A', 0, 1], { p: [0, 0.012, 0] });
  kit.add(ball(0.05, 0.07, 0.05, 10), ['#FFC95C', '#FFB23A', 0, 1], { p: [0, 0.01, -0.02] });
  const flame = kit.mesh();
  flame.position.set(...at);
  inner.children[0].add(flame);
  // It hangs from the hand, so it swings around the place where that is.
  const swing = new THREE.Group();
  swing.add(inner);
  model.group.add(swing);
  const light = (on) => {
    flame.visible = on;
  };
  return burns(hand, model, { swing, light, reach: r, up: -model.high * 0.5 });
}
/** Something with a flame in it that swings with every step. light(on): how it looks then. */
function burns(hand, model, { swing, light, reach, up }) {
  const { game } = hand;
  const { noise } = game;
  let on = rules.phaseOf(content, store.world) !== 'day';
  let lent = false;
  const [sway, fast] = [new THREE.Vector2(), new THREE.Vector2()];
  light(on);
  return {
    model,
    stops: true,
    get on() {
      return on;
    },
    get glows() {
      return on || lent;
    },
    label: () => (on ? 'Auspusten' : 'Anzünden'),
    use() {
      on = !on;
      light(on);
      if (on) noise.lid();
      else {
        noise.puff();
        hand.flurry.burst('ash', hand.root.position.clone().add(V(0, up, 0)), {
          many: 5,
          up: 0.5,
          out: 0.2,
          wide: 0.05,
        });
      }
    },
    move(dt) {
      if (on || lent) glowing(hand, on, reach, up);
      lent = on;
      // It swings with every step, and a little in the wind.
      const { you } = hand;
      const pull = [
        0.3 * you.stride * Math.sin(you.phase) + 0.16 * you.stride,
        0.2 * you.stride * Math.sin(you.phase * 0.5) +
          (!game.within ? 0.05 * game.wind * Math.sin(game.clock * 1.7) : 0),
      ];
      for (const [n, axis] of ['x', 'y'].entries()) {
        fast[axis] += ((pull[n] - sway[axis]) * 46 - fast[axis] * 3.4) * dt;
        sway[axis] += fast[axis] * dt;
      }
      swing.rotation.set(sway.x, 0, sway.y);
    },
    clear() {
      if (lent) glowing(hand, false);
      lent = false;
    },
  };
}
function startreeUse(hand) {
  const { game } = hand;
  const { noise } = game;
  const model = held('startree');
  const tree = model.group.children[0].children[0];
  const kit = new Kit();
  for (const p of bulbs({ high: 1.62, foot: 0.3, many: 22 }))
    kit.add(ball(0.031, 0.031, 0.031, 7), ['#FFF0B8', '#FFD770', 0.2, 1], { p });
  star(kit, { r: 0.135, p: [0, 1.68, 0], lit: 1 });
  const lights = kit.mesh();
  lights.position.set(0, 0.06, 0);
  lights.scale.setScalar(0.72);
  tree.add(lights);
  let [on, t, lent] = [rules.phaseOf(content, store.world) !== 'day', 0, false];
  lights.visible = on;
  return {
    model,
    stops: true,
    get on() {
      return on;
    },
    get glows() {
      return on || lent;
    },
    label: () => (on ? 'Ausmachen' : 'Leuchten lassen'),
    use() {
      on = !on;
      lights.visible = on;
      t = 0;
      if (on) {
        [0, 1, 2, 3].forEach((n) => game.wait(n * 0.09).then(() => noise.chime(n)));
        hand.flurry.burst('spark', hand.root.position.clone().add(V(0, 0.35, 0)), {
          many: 12,
          wide: 0.16,
          tall: 0.25,
          up: 0.4,
          out: 0.4,
        });
        hand.you.feel('happy', 2);
      } else noise.click();
    },
    move(dt) {
      t += dt;
      lights.scale.setScalar(0.72 * (1 + 0.012 * Math.sin(t * 5)));
      if (on || lent) glowing(hand, on, 4.4);
      lent = on;
    },
    clear() {
      if (lent) glowing(hand, false);
      lent = false;
    },
  };
}
function maypoleUse(hand) {
  const { noise } = hand.game;
  return {
    label: () => 'Drehen',
    use() {
      const TUNE = [523, 659, 784, 659, 880, 784, 659, 523];
      let played = -1;
      const from = hand.you.twist;
      hand.play(
        2.5,
        (s, k) => {
          hand.you.twist = from + TAU * 2 * smooth(k);
          hand.arms = [
            { x: 0, z: 1.3 },
            { ...UP, x: -2.3 },
          ];
          const n = Math.min(TUNE.length - 1, Math.floor(s / 0.3));
          if (n === played) return;
          played = n;
          noise.key(TUNE[n], { long: 0.34, level: 0.05 });
          hand.flurry.burst('note', hand.head, {
            many: 1,
            wide: 0.4,
            up: 0.9,
            out: 0.7,
            tone: [BERRY, SUN, ['#6FB6E8', '#4F97CE']][n % 3],
          });
        },
        () => {
          hand.you.twist = 0;
          hand.you.feel('happy', 2.4);
        },
        { still: true },
      );
    },
  };
}

/* ------------------------------------------------------------------ what one smells, blows into and shakes */

function flowerUse(hand, id) {
  const { noise, hud } = hand.game;
  const [, colour] = id.split('-');
  const tone = PETALS[colour]?.[0] ?? BERRY;
  let times = 0;
  return {
    label: () => 'Daran riechen',
    use() {
      times += 1;
      const itches = times % 3 === 0;
      let [sniffed, burst] = [false, false];
      hand.play(itches ? 1.1 + SNEEZE + 0.5 : 1.5, (s) => {
        hand.arms = [null, s < 1.1 ? TO_MOUTH : WAYS.fist[1]];
        hand.lift.at = s < 1.1 ? () => hand.mouth.add(V(0, 0.05 - hand.model.high * 0.8, -0.02)) : null;
        if (s > 0.35 && !sniffed) {
          sniffed = true;
          noise.sniff();
          if (itches) hand.you.sneeze();
          if (itches) noise.sneeze(SNEEZE);
          else hand.you.feel('happy', 3);
        }
        if (itches && s > 0.35 + SNEEZE && !burst) {
          burst = true;
          hud.word('Hatschi!', hand.head);
          hand.flurry.burst('petal', hand.root.position.clone().add(V(0, hand.model.high * 0.8, 0)), {
            tone,
            many: 14,
            up: 1.4,
            out: 1.5,
            floor: hand.you.at.y + 0.02,
          });
        }
      });
    },
  };
}
/** The herbs that make one sneeze at once, and a branch that only looks nice. */
function tickle(hand) {
  const { noise, hud } = hand.game;
  return {
    label: () => 'Kitzeln',
    use() {
      let [breath, burst] = [false, false];
      hand.play(0.95 + SNEEZE + 0.6, (s) => {
        const near = s < 0.95 + SNEEZE * 0.7;
        hand.arms = [null, near ? TO_MOUTH : WAYS.fist[1]];
        hand.lift.at = near ? () => hand.mouth.add(V(0, hand.model.foot - hand.model.high, 0)) : null;
        hand.tilt.z = near ? 0.24 * Math.sin(s * 17) : 0;
        if (s > 0.95 && !breath) {
          breath = true;
          hand.you.sneeze();
          noise.sneeze(SNEEZE);
        }
        if (s < 0.95 + SNEEZE || burst) return;
        burst = true;
        hud.word('Hatschi!', hand.head);
        hand.flurry.burst('petal', hand.root.position.clone().add(V(0, hand.model.high * 0.8, 0)), {
          tone: ['#8FA8F4', '#6C82DA'],
          many: 16,
          up: 1.5,
          out: 1.6,
          floor: hand.you.at.y + 0.02,
        });
      });
    },
  };
}
const SCALE = [523.3, 587.3, 659.3, 784, 880, 1046.5];
function pipe(hand) {
  const { game } = hand;
  const { noise, hud } = game;
  return {
    label: () => 'Pfeifen',
    use() {
      const tune = Array.from({ length: 5 }, () => SCALE[Math.floor(Math.random() * SCALE.length)]);
      let played = -1;
      let heard = false;
      hand.play(3.1, (s) => {
        const blows = s < 1.75;
        hand.arms = [null, blows ? TO_MOUTH : WAYS.fist[1]];
        hand.lift.at = blows ? () => hand.mouth.add(V(0, -0.02, 0.0)) : null;
        // One blows into the lower end, and the rest of it points to the front.
        hand.tilt.x = blows ? 1.2 : 0;
        const n = Math.floor((s - 0.25) / 0.3);
        if (n > played && n < tune.length) {
          played = n;
          noise.pipe(tune[n], n === tune.length - 1 ? 0.45 : 0.24);
          hand.flurry.burst('note', hand.from(0, 0.75, 0.95), {
            many: 1,
            wide: 0.05,
            up: 0.9,
            out: 0.3,
            tone: [SUN, BERRY][n % 2],
          });
        }
        if (s < 2.15 || heard) return;
        heard = true;
        if (game.within) return;
        // Somewhere up there somebody knows the tune.
        noise.chirp();
        game.wait(0.32).then(() => noise.chirp());
        hud.word('Piep!', hand.from(1.4, 2.5, 1));
        hand.you.feel('amazed', 1.4);
      });
    },
  };
}
function horn(hand) {
  const { game } = hand;
  const { noise, hud } = game;
  return {
    label: () => 'Tuten',
    use() {
      let [blown, answered] = [false, false];
      hand.play(3.4, (s) => {
        const blows = s < 1.35;
        hand.arms = [null, blows ? TO_MOUTH : WAYS.fist[1]];
        hand.lift.at = blows ? () => hand.mouth.add(V(0, -hand.model.high * 0.62, 0)) : null;
        if (s > 0.25 && !blown) {
          blown = true;
          noise.horn(0);
          hud.word('Tuuut!', hand.head);
        }
        if (s < 2.1 || answered || game.within) return;
        answered = true;
        // Somebody out at sea is polite.
        noise.horn(1);
        hud.word('Tuuut.', hand.from(-1.6, 1.9, 1));
        hand.you.feel('amazed', 1.5);
        once(hand, 'horn', 'Da draußen hat jemand geantwortet. Gesehen hat man noch nie, wer es war.');
      });
    },
  };
}
/** Seeds and bulbs. In the garden they go into the ground, everywhere else one can hear how many there are. */
function seedUse(hand, id) {
  const { game } = hand;
  const { noise } = game;
  // What comes out of a bed of snow sounds like it.
  const frosty = Object.keys(content.crops).some(
    (crop) => content.crops[crop].seed === id && art.crops[crop]?.crumbs === 'snow',
  );
  const free = () => (frosty ? null : (game.chapter.bed?.(id) ?? null));
  return {
    label: () => (free() !== null ? 'Einpflanzen' : 'Schütteln'),
    use() {
      const bed = free();
      if (bed !== null) {
        game.chapter.sow(bed, id);
        return false;
      }
      let last = 0;
      hand.play(1.25, (s) => {
        hand.arms = [null, { x: -2.2, z: 0.62, out: [2, 14, 4] }];
        hand.lift.at = () => hand.from(0.44, hand.you.figure.height * 0.62 + 0.05 * Math.sin(s * 25), 0.06);
        hand.tilt.z = 0.26 * Math.sin(s * 25 + 1);
        if (s - last < 0.13) return;
        last = s;
        if (frosty) {
          noise.chime(Math.floor(s * 8));
          hand.flurry.burst('snow', hand.root.position, {
            many: 3,
            wide: 0.1,
            up: 0.5,
            out: 0.6,
            size: 0.6,
            floor: hand.you.at.y + 0.02,
          });
        } else {
          noise.rattle();
          if (/root|rod|stock/.test(id))
            hand.flurry.burst('crumb', hand.root.position, {
              tone: ['#A56B42', '#7E4C2A'],
              many: 2,
              wide: 0.06,
              up: 0.4,
              out: 0.4,
              floor: hand.you.at.y + 0.02,
            });
        }
      });
    },
  };
}

/* ------------------------------------------------------------------ games of skill */

/** Upright on the open hand, or lying on the head without any hands. It goes well for a while. */
function balance(hand) {
  const { noise, hud } = hand.game;
  const onHead = hand.id === 'beam';
  return {
    label: () => 'Balancieren',
    use() {
      const LONG = 6.2;
      const FALLS = 5.4;
      let caught = false;
      const [a, b] = [Math.random() * 6, Math.random() * 6];
      hand.play(
        LONG,
        (s) => {
          const much = clamp(s / FALLS) ** 1.6;
          const sway = (0.05 + 0.3 * much) * Math.sin(s * 2.7 + a) + 0.1 * much * Math.sin(s * 5.1);
          const falls = clamp((s - FALLS) / 0.3);
          if (falls < 1) {
            hand.tilt.set(
              (0.04 + 0.16 * much) * Math.sin(s * 2.1 + b),
              0,
              sway + falls * falls * (sway < 0 ? -0.7 : 0.7),
            );
            // The hand runs after it.
            hand.arms = onHead
              ? [
                  { x: 0.2 * Math.sin(s * 3), z: 1.45 + sway },
                  { x: -0.2 * Math.sin(s * 3), z: 1.45 - sway },
                ]
              : [
                  { x: 0, z: 0.9 - sway },
                  { x: -0.85 + 0.2 * hand.tilt.x, z: 1.1 - sway * 0.7, out: [4, 4, 6] },
                ];
            hand.lift.at = () => (onHead ? hand.head : hand.you.palm()).add(V(0, hand.model.foot, 0));
            hand.look = hand.from(0.1, 2.2, 0.9);
            hand.you.twist = sway * 0.35;
            return;
          }
          if (caught) return;
          caught = true;
          hand.rest();
          hand.you.twist = 0;
          noise.back();
          hud.word('Uff!', hand.head);
          hand.you.feel('happy', 2.4);
        },
        () => (hand.you.twist = 0),
        { still: true },
      );
    },
  };
}
/** One, two or three of them, as many as there are. */
function juggle(hand, id) {
  const { noise, hud } = hand.game;
  let others = [];
  const clear = () => {
    for (const one of others) one.removeFromParent();
    others = [];
  };
  return {
    label: () => 'Jonglieren',
    clear,
    use() {
      const many = clamp(store.reach[id] ?? 1, 1, 3);
      const ROUND = 1.05;
      clear();
      others = Array.from({ length: many }, () => {
        const { group } = held(id);
        hand.game.scene.add(group);
        return group;
      });
      const seen = others.map(() => -1);
      hand.play(
        5.6,
        (s) => {
          hand.size = 0.001;
          const beat = Math.sin((s / ROUND) * TAU * Math.min(2, many));
          hand.arms = [
            { x: -1.2 - 0.22 * beat, z: -0.05, out: [0, 0, 12] },
            { x: -1.2 + 0.22 * beat, z: -0.05, out: [0, 0, 12] },
          ];
          hand.look = hand.from(0, 1.75, 0.8);
          others.forEach((one, n) => {
            // Up from the one hand to the other, and low back again.
            const u = (s / ROUND + n / many) % 1;
            const round = Math.floor(s / ROUND + n / many);
            const up = u < 0.74;
            const v = up ? u / 0.74 : (u - 0.74) / 0.26;
            const side = up ? mix(0.27, -0.27, v) : mix(-0.27, 0.27, v);
            one.position.copy(hand.from(side, 0.56 + (up ? 4 * 0.66 * v * (1 - v) : 0.05 * bump(v)), 0.36));
            one.rotation.set(s * 5 + n, s * 3, n * 2);
            one.scale.setScalar(clamp(s * 6) * clamp((5.6 - s) * 6));
            if (round !== seen[n]) {
              seen[n] = round;
              noise.skip(n * 2);
            }
          });
        },
        (done) => {
          clear();
          if (done && many === 1) hud.word('Mit zweien wäre es schwerer.', hand.head);
          if (done) hand.you.feel('happy', 2.4);
        },
      );
    },
  };
}
function top(hand) {
  const { noise } = hand.game;
  return {
    label: () => 'Drehen',
    use() {
      let [ticked, caught] = [0, false];
      hand.play(
        4.6,
        (s) => {
          const left = clamp(1 - s / 4.1);
          const fast = 26 * left ** 0.8;
          hand.spin += fast * 0.016;
          const wobble = (1 - left) ** 3 * 0.5;
          hand.tilt.set(wobble * Math.cos(s * 9), 0, wobble * Math.sin(s * 9));
          hand.arms = [
            { x: -0.2, z: 0.6 },
            { x: -1, z: 0.95, out: [3, 3, 8] },
          ];
          hand.lift.at = () => hand.you.palm().add(V(0, hand.model.foot, 0));
          hand.look = hand.root.position.clone();
          if (s - ticked > 0.07 + 0.3 * (1 - left)) {
            ticked = s;
            noise.whirr(left);
          }
          if (left > 0 || caught) return;
          caught = true;
          hand.rest();
          noise.back();
          hand.you.feel('happy', 2);
        },
        () => (hand.spin = 0),
      );
    },
  };
}
function drums(hand) {
  const { noise } = hand.game;
  const BEAT = [0, 0.3, 0.45, 0.75, 1.05, 1.2, 1.35, 1.65, 1.95, 2.1, 2.25, 2.55, 2.7, 2.85, 3];
  return {
    label: () => 'Trommeln',
    use() {
      let n = -1;
      const low = hand.root.position.y - hand.you.at.y;
      hand.play(
        3.4,
        (s) => {
          const next = BEAT.findLastIndex((at) => at <= s);
          if (next > n) {
            n = next;
            noise.drum(n % 3 === 0);
            hand.squash = 0.93;
            if (n % 2 === 0)
              hand.flurry.burst('note', hand.from(0, 0.9, 0.5), {
                many: 1,
                wide: 0.2,
                up: 1,
                out: 0.5,
                tone: [SUN, BERRY][(n / 2) % 2],
              });
          }
          hand.squash = Math.min(1, (hand.squash ?? 1) + 0.01);
          const hit = clamp(1 - (s - BEAT[Math.max(0, n)]) / 0.14);
          const [left, right] = n % 2 ? [hit, 0] : [0, hit];
          hand.arms = [
            { x: -1.78 + 0.45 * left, z: -0.25, out: [-4, 4, 18] },
            { x: -1.78 + 0.45 * right, z: -0.25, out: [-4, 4, 18] },
          ];
          // Without a hand underneath it stays where it was.
          hand.lift.at = () => hand.from(0, low - 0.04, 0.2 + hand.model.deep * 0.5);
          hand.look = hand.from(0, 0.4, 0.8);
        },
        () => {
          hand.squash = 1;
          hand.you.feel('happy', 2.4);
        },
      );
    },
  };
}
/** Whoever stands around gets into a better mood, whether there is anything to cheer about or not. */
function cheer(hand) {
  const { game } = hand;
  const { noise, hud } = game;
  return {
    label: () => 'Anfeuern',
    use() {
      const { you } = hand;
      you.hop(4);
      hud.word('Hurra!', hand.head);
      noise.reap();
      let shaken = 0;
      hand.play(
        1.9,
        (s) => {
          hand.arms = [
            { x: 0, z: 2.5 + 0.3 * Math.sin(s * 13) },
            { x: 0, z: 2.5 - 0.3 * Math.sin(s * 13) },
          ];
          hand.tilt.z = 0.5 * Math.sin(s * 13);
          if (s - shaken < 0.17) return;
          shaken = s;
          noise.rustle();
          hand.flurry.burst('leaf', hand.root.position, {
            many: 1,
            wide: 0.1,
            up: 0.6,
            out: 0.8,
            size: 0.5,
            floor: you.at.y + 0.02,
          });
        },
        () => {
          you.feel('happy', 2.4);
          const near = [...(game.chapter.folk?.here?.values() ?? [])].filter(
            ({ x, z }) => Math.hypot(x - you.at.x, z - you.at.z) < 9,
          );
          for (const { who } of near) {
            game.actors[who].feel('happy', 3);
            game.actors[who].hop(2);
          }
        },
      );
    },
  };
}

/* ------------------------------------------------------------------ what is not meant for that */

function roof(hand) {
  const { game } = hand;
  const { noise } = game;
  let [on, drip] = [false, 0];
  return {
    stops: true,
    get on() {
      return on;
    },
    label: () => (on ? 'Abnehmen' : 'Aufsetzen'),
    arms: () => (on ? [null, null] : WAYS.palm),
    use() {
      on = !on;
      if (on) noise.put();
      else noise.pick();
      hand.lift.at = null;
      hand.tilt.x = on ? 0.12 : 0;
      hand.size = on ? 1.3 : 1;
      hand.look = null;
      if (!on) return;
      hand.you.hop(1);
      hand.you.feel('happy', 2);
      once(hand, 'roof', 'Ein Dach über dem Kopf. Für ein ganzes Haus fehlt jetzt nur noch das Haus.');
    },
    move(dt) {
      if (on) hand.lift.at = () => hand.head.add(V(0, 0.035, 0));
      if (!on || game.within || game.weather.over(store.me.at).weather !== 'rain') return;
      drip -= dt;
      if (drip > 0) return;
      drip = 0.08 + Math.random() * 0.2;
      noise.patter();
      hand.flurry.burst('drop', hand.head.add(V(0, 0.1, 0)), {
        many: 2,
        wide: 0.12,
        up: 1.1,
        out: 0.8,
        size: 0.8,
        floor: hand.you.at.y,
      });
    },
  };
}
/** The pane in the middle of something that one holds up before the mouth, and which way it looks. */
function paneOf(id) {
  const { group, middle } = held(id);
  group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const front = (x, y) => {
    ray.set(V(x, middle + y, 1), V(0, 0, -1));
    return ray.intersectObject(group)[0]?.point ?? V(x, middle + y);
  };
  const FAR = 0.13;
  const way = front(FAR, 0)
    .sub(front(-FAR, 0))
    .cross(front(0, FAR).sub(front(0, -FAR)))
    .normalize();
  return { at: front(0, 0).addScaledVector(way, 0.003), way };
}
/** Fog on the pane, and a finger that draws a face into it. */
function breathe(hand, id) {
  const { noise } = hand.game;
  const inner = hand.model?.group;
  let pane = null;
  let fog = 0;
  return {
    label: () => 'Anhauchen',
    use() {
      if (!pane) {
        pane = new THREE.Group();
        const mist = new Kit().add(ball(0.13, 0.13, 0.004, 24), ['#FFFFFF', '#EAF2FC']).mesh();
        const face = new Kit();
        for (const x of [-0.04, 0.04])
          face.add(ball(0.011, 0.016, 0.006, 8), ['#8FB9D6', '#7AA5C6'], { p: [x, 0.035, 0.004] });
        face.add(
          sweep(
            [
              [-0.06, -0.015, 0.004],
              [-0.03, -0.05, 0.005],
              [0.03, -0.05, 0.005],
              [0.06, -0.015, 0.004],
            ],
            0.008,
            { rows: 14, seg: 6 },
          ),
          ['#8FB9D6', '#7AA5C6'],
        );
        const both = [face.mesh(), face.mesh()];
        both[1].rotation.y = Math.PI;
        pane.add(mist, ...both);
        pane.userData.faces = both;
        (inner ?? hand.model.group).add(pane);
        const { at, way } = paneOf(id);
        pane.position.copy(at);
        pane.quaternion.setFromUnitVectors(V(0, 0, 1), way);
        pane.rotateZ(hand.model.lean);
      }
      let drawn = false;
      for (const one of pane.userData.faces) one.visible = false;
      hand.play(2.6, (s) => {
        const near = s < 1;
        hand.arms = [
          s > 1.05 && s < 2 ? { x: -1.75, z: -0.25 + 0.12 * Math.sin(s * 9), out: [-10, 14, 26] } : null,
          near ? TO_MOUTH : { x: -1.45, z: 0.1, out: [-14, 8, 16] },
        ];
        hand.lift.at = near ? () => hand.mouth.add(V(0, -hand.model.middle - hand.model.high * 0.29, 0)) : null;
        if (s > 0.35 && !fog) {
          fog = 8;
          noise.puff();
          hand.flurry.burst('ash', hand.mouth, { tone: STEAM, many: 6, up: 0.2, out: 0.5, wide: 0.06, size: 0.8 });
        }
        if (s < 1.5 || drawn) return;
        drawn = true;
        noise.squeak(true);
        for (const one of pane.userData.faces) one.visible = true;
        hand.you.feel('happy', 2.6);
      });
    },
    move(dt) {
      if (!pane) return;
      fog = Math.max(0, fog - dt);
      const k = clamp(fog / 1.4) * clamp((8 - fog) * 3);
      pane.visible = k > 0.02;
      pane.scale.set(k, k, 1);
    },
  };
}
const CRAB = 0.95;
function empties(hand) {
  const { game } = hand;
  const { noise, hud, scene } = game;
  let times = 0;
  let crab = null;
  return {
    label: () => 'Umdrehen',
    use() {
      times += 1;
      const lives = !crab && (times === 1 || Math.random() < 0.3);
      let [last, out] = [0, false];
      hand.play(2.5, (s) => {
        const over = smooth(clamp(s / 0.35)) * (1 - smooth(clamp((s - 2.1) / 0.35)));
        hand.arms = [null, { x: -1.35, z: 0.8, out: [4, 6, 10] }];
        hand.tilt.x = 2.6 * over;
        hand.lift.at =
          over > 0.3
            ? () =>
                hand.you
                  .palm()
                  .add(V(0, 0.1, 0))
                  .add(hand.from(0.04, 0, 0.08).sub(hand.you.at))
            : null;
        const mouth = hand.root.position.clone().add(hand.from(0, -0.02, 0.05).sub(hand.you.at));
        if (s > 0.4 && s < 1.7 && s - last > 0.03) {
          last = s;
          hand.flurry.burst('drop', mouth, {
            many: 2,
            wide: 0.05,
            up: 0.1,
            out: 0.25,
            size: 1.2,
            floor: hand.you.at.y + 0.01,
          });
          if (Math.random() < 0.2) noise.bubble();
        }
        if (s < 1.35 || out) return;
        out = true;
        if (!lives) {
          noise.sow();
          hand.flurry.burst('crumb', mouth, { many: 14, wide: 0.05, up: 0.1, out: 0.3, floor: hand.you.at.y + 0.01 });
          return;
        }
        // Somebody lived in there.
        const one = creature('crab');
        // Whatever it does with itself, it does inside of this.
        crab = new THREE.Group();
        crab.add(one.group);
        crab.scale.setScalar(CRAB);
        scene.add(crab);
        const [from, side] = [mouth, Math.random() < 0.5 ? -1 : 1];
        const to = hand.from(side * 2.6, 0, 1.3);
        const facing = hand.you.turn;
        noise.plop();
        hud.word('Klack, klack!', hand.head);
        hand.you.feel('amazed', 2.4);
        const floor = (x, z) => (game.chapter.terrain?.floorAt(x, z) ?? hand.you.at.y) + 0.045;
        const ground = from.clone();
        ground.y = floor(from.x, from.z);
        hand.doings.run(
          (t) => {
            const fall = clamp(t / 0.3);
            const k = clamp((t - 0.7) / 2.4);
            crab.position.lerpVectors(fall < 1 ? from : ground, fall < 1 ? ground : to, fall < 1 ? fall * fall : k);
            if (fall === 1)
              crab.position.y =
                floor(crab.position.x, crab.position.z) + 0.02 * Math.abs(Math.sin(t * 16)) * (k > 0 ? 1 : 0);
            crab.rotation.y = facing;
            crab.scale.setScalar(Math.max(0.001, CRAB * clamp((3.3 - t) * 4)));
            one.live({ t, wild: 1 });
            return t < 3.3;
          },
          () => {
            crab.removeFromParent();
            crab = null;
          },
        );
      });
    },
  };
}
function boxes(hand) {
  const { game } = hand;
  const { noise } = game;
  const SIZES = [1, 0.74, 0.54, 0.38, 0.25];
  return {
    label: () => 'Aufmachen',
    use() {
      let n = 0;
      hand.play(
        4.6,
        (s) => {
          const next = Math.min(SIZES.length - 1, Math.floor(s / 0.62));
          hand.look = hand.from(0, 0.3, 0.7);
          if (s < 3.6 && next > n) {
            n = next;
            noise.pin();
            if (n === SIZES.length - 1) noise.star();
            hand.flurry.burst('crumb', hand.root.position.clone().add(V(0, 0.2, 0)), {
              many: 7,
              wide: 0.12,
              up: 1.2,
              out: 0.9,
              floor: hand.you.at.y + 0.02,
            });
            hand.you.feel(n > 2 ? 'amazed' : 'happy', 1.6);
          }
          // What comes out of it is always the same, only smaller. And then all of them go back.
          const back = clamp((s - 3.7) / 0.7);
          const want = back ? mix(SIZES.at(-1), 1, smooth(back)) : SIZES[n];
          hand.size += (want - hand.size) * 0.4;
        },
        () =>
          once(
            hand,
            'box',
            'In der Kiste ist eine Kiste, und darin noch eine. Die kleinste bleibt zu. Irgendwo muss Schluss sein.',
          ),
      );
    },
  };
}
function knocks(hand) {
  const { game } = hand;
  const { noise, hud } = game;
  return {
    label: () => 'Anklopfen',
    use() {
      let [asked, heard] = [false, false];
      const shy = Math.random() < 0.25;
      const low = hand.root.position.y - hand.you.at.y;
      hand.play(2.9, (s) => {
        const tap = s > 0.2 && s < 0.75 ? Math.abs(Math.sin((s - 0.2) * 17)) : 0;
        hand.arms = [WAYS.hug[0], { x: -1.62 + 0.36 * tap, z: -0.4, out: [-6, 2, 18] }];
        hand.lift.at = () => hand.from(-0.04, low, 0.2 + hand.model.deep * 0.5);
        hand.look = hand.from(0, 0.45, 0.7);
        if (s > 0.2 && !asked) {
          asked = true;
          noise.knock();
        }
        if (s > 1.7 && s < 2.2 && !shy) hand.tilt.z = 0.09 * Math.sin(s * 40);
        else hand.tilt.z = 0;
        if (s < 1.7 || heard) return;
        heard = true;
        if (shy) {
          hud.word('Nichts.', hand.head);
          return;
        }
        for (const at of [0, 0.17, 0.34]) game.wait(at).then(() => noise.under());
        hud.word('Klopf, klopf, klopf.', hand.head);
        hand.you.feel('amazed', 2.4);
      });
    },
  };
}
/** A cloth on the grass, big enough for one and a basket that nobody has brought. */
function picnic(hand) {
  const { game } = hand;
  const { noise } = game;
  let [cloth, k, want, sat] = [null, 0, 0, false];
  const clear = () => {
    cloth?.removeFromParent();
    cloth = null;
    [k, want, sat] = [0, 0, false];
    hand.size = 1;
    // Nobody goes on sitting on a cloth that is gone.
    const { chair } = game.chapter?.walk ?? {};
    if (chair?.seat.key === 'blanket') chair.up = true;
  };
  const make = () => {
    const kit = new Kit();
    kit.add(slab(1.5, 0.028, 1.2, 0.05, 0.012, 3, 1), BERRY, { p: [0, 0.016, 0] });
    for (const x of [-0.5, 0, 0.5]) kit.add(slab(0.2, 0.006, 1.19, 0.01, 0.002, 1, 1), CREAM, { p: [x, 0.032, 0] });
    for (const z of [-0.35, 0.35])
      kit.add(slab(1.49, 0.006, 0.12, 0.01, 0.002, 1, 1), ['#F28AAA', '#D9648B'], { p: [0, 0.0335, z] });
    for (let i = 0; i < 13; i += 1)
      for (const s of [-1, 1])
        kit.add(limb([-0.69 + i * 0.115, 0.018, s * 0.6], [-0.69 + i * 0.115, 0.01, s * 0.67], 0.012, 0.009, 6), SUN);
    return kit.mesh();
  };
  return {
    stops: true,
    get on() {
      return want === 1;
    },
    label: () => (want ? 'Zusammenlegen' : 'Ausbreiten'),
    use() {
      const { walk, terrain } = game.chapter;
      if (want) {
        want = 0;
        noise.swish();
        if (walk.chair?.seat.key === 'blanket') walk.chair.up = true;
        return;
      }
      if (walk.chair && hand.tells) {
        // Whoever sits gets up first.
        walk.chair.up = true;
        game.wait(0.8).then(() => {
          if (hand.shown === 'blanket' && hand.there > 0.9 && !game.chapter?.walk?.chair && !want) this.use();
        });
        return;
      }
      // Somebody else whom one finds sitting there has it underneath already.
      const { x, z } = hand.from(0, 0, walk.chair ? 0 : 0.95);
      const flat = terrain.floorAt(x, z);
      // It needs level ground, and nothing that stands on it.
      const round = [0, 1, 2, 3].map((n) => [x + Math.sin(n * 1.571) * 0.7, z + Math.cos(n * 1.571) * 0.7]);
      if (
        hand.tells &&
        (!terrain.free(x, z, 0.75) || round.some(([u, v]) => Math.abs(terrain.floorAt(u, v) - flat) > 0.34))
      ) {
        noise.no();
        game.hint('Hier liegt es sich schlecht. Ein Stück weiter ist mehr Platz.', 4);
        return;
      }
      clear();
      want = 1;
      cloth = make();
      cloth.position.set(x, flat + 0.012, z);
      cloth.rotation.set(0, hand.you.turn, 0, 'YXZ');
      // On a slope it lies as the ground does.
      const [s, c] = [Math.sin(hand.you.turn), Math.cos(hand.you.turn)];
      cloth.rotation.x = Math.atan2(
        terrain.floorAt(x - s * 0.5, z - c * 0.5) - terrain.floorAt(x + s * 0.5, z + c * 0.5),
        1,
      );
      cloth.rotation.z = Math.atan2(
        terrain.floorAt(x + c * 0.5, z - s * 0.5) - terrain.floorAt(x - c * 0.5, z + s * 0.5),
        1,
      );
      game.scene.add(cloth);
      noise.swish();
      const face = hand.you.turn + Math.PI;
      game.wait(0.55).then(() => {
        if (!want || walk.chair || hand.shown !== 'blanket') return;
        walk.sit({ key: 'blanket', x, z, y: flat + SITS - 0.03, face, middle: { x, z } });
        sat = true;
        hand.you.feel('happy', 3);
      });
    },
    move(dt) {
      const { chair, speed } = game.chapter.walk;
      // Whoever gets up takes it along, and so does whoever walks away before.
      if (want && hand.tells && (sat ? !chair || chair.up : speed > 0.6)) {
        want = 0;
        noise.swish();
      }
      k = clamp(k + (want ? dt : -dt) * 2.6);
      hand.size = cloth ? Math.max(0.001, 1 - clamp(k * 3)) : 1;
      if (!cloth) return;
      cloth.scale.set(clamp(k * 4), 1, Math.max(0.02, smooth(k)));
      if (!k && !want) clear();
    },
    clear,
  };
}
/** Over one's own head. Just before it happens one thinks better of it. */
function cold(hand) {
  const { noise, hud } = hand.game;
  return {
    label: () => 'Abkühlen',
    use() {
      let fell = false;
      hand.play(
        3.1,
        (s) => {
          const up = smooth(clamp(s / 0.4)) * (1 - smooth(clamp((s - 2.6) / 0.4)));
          hand.arms = up > 0.3 ? WAYS.head : null;
          hand.lift.at = up > 0.3 ? () => hand.head.add(V(0, hand.model.foot + 0.02, 0)) : null;
          // Once a little, once a little more.
          hand.tilt.x = 0.3 * bump((s - 0.6) / 0.45) + 0.5 * bump((s - 1.2) / 0.6);
          if (s < 1.55 || fell) return;
          fell = true;
          const nose = hand.from(0, hand.you.figure.height * 0.66, 0.4);
          hand.flurry.send('drop', hand.head.add(V(0, 0.2, 0)).lerp(nose, 0.4), nose, {
            seconds: 0.24,
            size: 2.2,
            stays: 0.3,
          });
          noise.plop(3);
          hud.word('Brrr!', hand.head);
          hand.you.feel('amazed', 1.8);
          hand.shiver(0.9);
        },
        () => once(hand, 'cold', 'Ein Tropfen auf der Nase genügt. Mehr ist etwas für Heringe.'),
      );
    },
  };
}
/** Whoever has been in the pot can be followed for a while. */
function prints(hand, id) {
  const { game } = hand;
  const { noise, hud, scene } = game;
  const LAST = 22;
  const kit = new Kit();
  const TONE = toneOf(art.goods[id], art.goods[id].stain);
  kit
    .add(ball(0.066, 0.008, 0.08, 12), TONE, { p: [0, 0, 0.045] })
    .add(ball(0.054, 0.008, 0.057, 12), TONE, { p: [0, 0, -0.07] });
  let all = [];
  let [left, from, foot] = [0, 0, 1];
  const clear = () => {
    for (const { mesh } of all) mesh.removeFromParent();
    all = [];
    left = 0;
  };
  return {
    label: () => 'Reintreten',
    clear,
    use() {
      const { you } = hand;
      noise.plop(1);
      hud.word('Platsch!', hand.head);
      you.hop(1);
      you.feel('happy', 2.4);
      hand.flurry.burst('drop', hand.from(0, 0.1, 0.1), {
        tone: TONE,
        many: 14,
        wide: 0.12,
        up: 1.7,
        out: 1.1,
        floor: you.at.y + 0.02,
      });
      left = LAST;
      from = game.chapter.walk.steps;
      once(hand, 'prints', 'Jetzt weiß jeder, wo du warst. Lauf ein Stück.');
    },
    move(dt) {
      const { walk, terrain } = game.chapter;
      if (left && walk.steps - from > 0.4 && terrain && !hand.you.rise) {
        from = walk.steps;
        foot = -foot;
        const mesh = kit.mesh();
        mesh.castShadow = false;
        const { x, z } = hand.from(foot * 0.095, 0, 0);
        mesh.position.set(x, terrain.floorAt(x, z) + 0.018, z);
        mesh.rotation.y = hand.you.turn;
        scene.add(mesh);
        // Each one is a little paler than the last, which here means smaller.
        all.push({ mesh, s: 0, big: 0.55 + 0.45 * (left / LAST) });
        left -= 1;
      }
      for (const one of all) {
        one.s += dt;
        one.mesh.scale.setScalar(Math.max(0.001, one.big * clamp(one.s * 9) * clamp((14 - one.s) / 2)));
      }
      while (all[0]?.s > 14) all.shift().mesh.removeFromParent();
    },
  };
}
function smells(hand) {
  return { ...flowerUse(hand, 'rosehip-red') };
}

/* ------------------------------------------------------------------ all of them */

const USES = {
  umbrella: umbrellaUse,
  kite: kiteUse,
  lampion: lampionUse,
  startree: startreeUse,
  maypole: maypoleUse,
  driftwood: balance,
  plank: balance,
  beam: balance,
  stone: juggle,
  potato: juggle,
  screw: top,
  reed: pipe,
  bottle: horn,
  tile: roof,
  flax: tickle,
  boot: empties,
  box: boxes,
  coconut: knocks,
  blanket: picnic,
  pumpkin: drums,
  kale: cheer,
  rosehip: smells,
};
/** And with what comes out of a pack, which names one of these. */
const NAMED = { balance, juggle, spin: top, breathe, cool: cold, step: prints, drum: drums, tickle, shine: shines };
/** Does this one give light? */
export const isLight = (id) => [lampionUse, startreeUse].includes(USES[id]) || art.goods[id]?.use === 'shine';
/** What one can do with this one. */
export function usesOf(id, hand) {
  const { eaten } = content.goods[id] ?? {};
  const make = USES[id] ?? NAMED[art.goods[id]?.use] ?? (eaten ? EATEN[eaten] : id.includes('-') ? flowerUse : seedUse);
  return make(hand, id);
}
