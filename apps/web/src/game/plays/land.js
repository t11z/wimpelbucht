/* What happens in the quiet corners of the island while nobody is looking. */
import * as THREE from 'three';
import { ball, Kit } from '../../kit.js';
import { PLACES, strand } from '../../land.js';
import { creature } from '../fauna/index.js';
import { arc, clamp, cues, even, from, mix } from './beats.js';
import { dough, hat, hermit, home, lid } from './props.js';

const TAU = Math.PI * 2;
const RIGHT = Math.PI / 2;

/* ------------------------------------------------------------------ where there is room for it */

/** From where one may look: best from the lighthouse, or else a little from the side. */
const WAYS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5, 2, -2];
/**
 * The first of these places where nothing stands in the way. wide: so many metres to either side have to be free,
 * deep: how far it is to where one looks from, high: how high it is there.
 */
function corner({ terrain, walk, isle }, eyes, places, { wide, deep, high = 0.16 }) {
  // Where something may be found there is always something in the way.
  const finds = Object.values(isle.site.spots).flat();
  for (const { x, z } of places) {
    const to = Math.atan2(eyes.x - x, eyes.z - z);
    for (const way of WAYS) {
      const turn = to + way;
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      let good = !walk.hidden({ x, y: terrain.floorAt(x, z) + 0.5, z }, turn, high, deep);
      for (let u = -wide; good && u <= wide; u += 0.5) good = terrain.free(x + u * c, z - u * s, 0.3);
      /** Is something there between whoever looks and the play? It gets narrower towards the eye. */
      const between = (one, r, from) => {
        const [dx, dz] = [one.x - x, one.z - z];
        const far = dx * s + dz * c;
        return far > from && far < deep + 1 && Math.abs(dx * c - dz * s) < r + (wide * (deep - far)) / deep;
      };
      // Trees are round and stand wherever they like.
      good &&=
        !terrain.circles.some((one) => between(one, one.r + 0.5, 0)) && !finds.some((one) => between(one, 0.7, -0.8));
      if (good) return { x, z, turn };
    }
  }
  return null;
}
/** Places all along the beach, so far from the water. from, to: metres from the jetty, going south. */
const along = (off, start, end, step = 1.7) =>
  Array.from({ length: Math.floor((end - start) / step) }, (_, n) => strand(off).at(start + n * step));
/** Places on a meadow, the nearest to its middle first. */
const meadow = (x, z, r, step = 1.4) => {
  const all = [];
  for (let u = -r; u <= r; u += step)
    for (let v = -r; v <= r; v += step) if (Math.hypot(u, v) <= r) all.push({ x: x + u, z: z + v });
  return all.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
};

/** Somebody who plays along. x and z say where, y how far above the ground. Whoever moves looks where it goes. */
function part(stage, who, start) {
  const one = { ...stage.borrow(who), z: 0, y: 0, face: 0, look: null, free: false, wind: 0.5, ...start };
  let was = [one.x, one.z];
  one.put(one.x, one.z, one.face);
  one.move = (dt) => {
    const [dx, dz] = [one.x - was[0], one.z - was[1]];
    const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
    const walks = !one.free && speed > 0.15 && speed < 12;
    was = [one.x, one.z];
    const p = stage.world(one.x, one.z);
    one.put(one.x, one.z, null, one.y ? stage.chapter.terrain.floorAt(p.x, p.z) + one.y : null);
    one.live(dt, {
      speed: walks ? speed : 0,
      face: walks ? Math.atan2(dx, dz) : one.face,
      look: one.look,
      wind: one.wind,
    });
  };
  return one;
}
/** How high above the ground the top of a head is. */
function crown({ actor }) {
  actor.figure.root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(actor.figure.head).max.y - actor.at.y;
}
/** Whoever looks through the telescope. */
const ME = { x: 0, y: 1.4, z: 30 };

/* ------------------------------------------------------------------ four crabs and a teapot */

const krebse = {
  id: 'krebse',
  rank: 2.5,
  tune: 'stroll',
  when: { phase: ['day', 'evening'], not: ['rain', 'snow'] },
  tip: 'Am Strand, wenn es trocken ist. Ganz unten.',
  log: 'Umzug am Strand. Fünf Krebse, fünf Häuser, eine Teekanne.',
  at: (chapter, eyes) =>
    corner(chapter, eyes, [...along(2.1, -26, -4), ...along(2.1, 12, 90)], { wide: 1, deep: 2.2, high: 0.36 }),
  make(stage) {
    const { noise, sound } = stage;
    const HOUSES = [
      ['whelk', ['#F2A66B', '#D98546', 0.4], ['#FFE9C7', '#EBC996', 0.3]],
      ['whelk', ['#8FB6F0', '#6C90D6', 0.4], ['#F4F8FF', '#C9D8F2', 0.3]],
      ['whelk', ['#F48FB0', '#D96C92', 0.4], ['#FFF0F4', '#F0C6D4', 0.3]],
      ['whelk', ['#8ED6A4', '#66B783', 0.4], ['#F2FFF4', '#C7E8CF', 0.3]],
    ];
    const SIZES = [1.2, 0.98, 0.79, 0.62, 0.46];
    const POT = { x: -0.37, z: -0.02 };
    const pot = home(['pot']);
    const cover = lid();
    pot.scale.setScalar(1.42);
    cover.scale.setScalar(1.42);
    const crabs = SIZES.map((size, n) =>
      Object.assign(hermit(HOUSES[n]), {
        size,
        n,
        x: [-0.08, 0.13, 0.3, 0.44, 0.85][n],
        z: 0,
        y: 0,
        face: -0.95,
        wild: 0,
        tip: 0,
      }),
    );
    // What is still free in the end, and where.
    const FREE = 0.66;
    const left = home(HOUSES[3]);
    left.scale.setScalar(SIZES[3]);
    left.position.set(FREE, stage.ground(FREE, 0), 0);
    left.rotation.y = -0.5;
    left.visible = false;
    stage.add(pot, cover, left, ...crabs.map(({ group }) => group));
    const high = stage.ground(0, 0);
    const top = { x: POT.x, y: 0, z: POT.z - 0.03 * 1.42, tilt: 0 };
    crabs[4].group.visible = false;
    pot.position.set(POT.x, stage.ground(POT.x, POT.z), POT.z);
    stage.look({ x: 0.02, y: high + 0.1, wide: 1.24, pitch: 0.36 });
    /** Everybody lives one size larger than before. */
    const swap = () => {
      crabs.slice(0, 4).forEach((one, n) => {
        one.move(n ? HOUSES[n - 1] : ['pot']);
        // The house has kept its size, whoever is in it.
        one.house.scale.setScalar((n ? SIZES[n - 1] : 1.42) / SIZES[n]);
      });
      pot.visible = false;
      left.visible = true;
      Object.assign(crabs[0], { x: POT.x, tip: 0, face: -0.25 });
      Object.assign(crabs[1], { x: 0.07, z: 0.04 });
      Object.assign(crabs[2], { x: 0.31, z: 0.02 });
      Object.assign(crabs[3], { x: 0.5, z: 0.05 });
      stage.look({ x: 0.06, y: high + 0.1, wide: 1.5, pitch: 0.36 });
    };
    return {
      always(t) {
        for (const { group, live, size, n, x, z, y, face, wild, tip } of crabs) {
          live(t + n, wild);
          group.position.set(x, stage.ground(x, z) + y, z);
          group.scale.setScalar(size);
          group.rotation.set(tip, face, group.rotation.z, 'YXZ');
        }
        cover.position.set(top.x, stage.ground(top.x, top.z) + 0.15 * 1.42 + top.y, top.z);
        cover.rotation.z = top.tilt;
      },
      beats: [
        {
          say: 'Vier Krebse, der Größe nach. Eine Wohnungsbesichtigung.',
          secs: 6,
          play: (t) => {
            // Everybody wants to see something, and somebody stands in front of everybody.
            crabs
              .slice(0, 4)
              .forEach((one, n) =>
                Object.assign(one, {
                  y: n ? 0.045 * Math.abs(arc(t, 1 + n * 0.7, 1.5 + n * 0.7)) : 0,
                  wild: n ? arc(t, 0.9 + n * 0.7, 1.7 + n * 0.7) : 0,
                }),
              );
          },
        },
        {
          say: 'Der Größte sieht sich die Kanne an.',
          secs: 6.4,
          play: (() => {
            const at = cues(
              [1.8, noise.tick],
              [2.2, noise.tick],
              [2.9, () => (noise.lid(), sound.bell(1568, 0, 0.03))],
              [3.75, () => sound.bell(1175, 0, 0.035)],
              [4.6, noise.sniff],
            );
            return (t) => {
              at(t);
              Object.assign(crabs[0], {
                x: mix(-0.08, -0.17, from(t, 0.3, 1.6)),
                wild: arc(t, 1.6, 2.5),
                face: -1.35,
                y: 0.1 * from(t, 3.9, 4.6),
                tip: 0.42 * from(t, 4, 4.8),
              });
              const k = even(t, 2.9, 3.75);
              Object.assign(top, {
                x: mix(POT.x, POT.x - 0.1, k),
                z: mix(-0.06, 0.17, k),
                y: 0.24 * Math.sin(k * Math.PI) - 0.2 * k,
                tilt: k * 2.9,
              });
            };
          })(),
        },
        {
          say: 'Jetzt wird umgezogen. Bitte mal weggucken.',
          secs: 6.6,
          play: (() => {
            const at = cues(
              [1.7, () => (stage.blink = 4.2)],
              [2.3, noise.pluck],
              [2.7, noise.under],
              [3, noise.squeak],
              [3.4, noise.pluck],
              [3.7, () => (noise.crate(), swap())],
              [4.1, noise.pluck],
              [4.4, noise.tick],
              [4.7, noise.pluck],
              [5.1, () => sound.bell(1175, 0, 0.03)],
              [5.5, () => noise.yes()],
            );
            return (t) => at(t);
          })(),
        },
        {
          say: 'Alle eine Nummer größer. Ein Haus bleibt übrig.',
          secs: 5.6,
          play: (t) =>
            crabs
              .slice(0, 4)
              .forEach((one, n) =>
                Object.assign(one, {
                  face: -0.25 - n * 0.05,
                  y: 0.05 * arc(t, 0.8 + n * 0.35, 1.2 + n * 0.35),
                  wild: arc(t, 0.6 + n * 0.35, 1.6 + n * 0.35),
                }),
              ),
        },
        {
          say: 'Nicht lange.',
          secs: 5,
          on: () => (crabs[4].group.visible = true),
          play: (() => {
            const at = cues(
              ...[0.5, 0.75, 1, 1.25, 1.5].map((s) => [s, noise.tick]),
              [
                2.9,
                () => {
                  left.visible = false;
                  crabs[4].move(HOUSES[3]);
                  crabs[4].house.scale.setScalar(SIZES[3] / SIZES[4]);
                  crabs[4].face = -0.4;
                  noise.pluck();
                },
              ],
              [3.5, () => noise.squeak()],
            );
            return (t) => {
              at(t);
              const one = crabs[4];
              const k = even(t, 2.4, 2.9);
              one.x = mix(mix(1.1, FREE + 0.13, from(t, 0.3, 1.7)), FREE, k);
              one.z = mix(0.04, 0, k);
              one.y = 0.16 * Math.sin(k * Math.PI) + 0.05 * arc(t, 3.5, 3.9);
              if (t < 2.9) one.face = mix(-1.5, 0, from(t, 1.6, 2.1));
              one.wild = arc(t, 3.3, 4.4);
            };
          })(),
        },
        {
          say: 'Der Große pfeift ab jetzt, wenn ihm warm wird.',
          secs: 7,
          play: (() => {
            const whistle = () => {
              sound.tone(1480, { to: 2090, seconds: 0.5, level: 0.022, type: 'sine' });
              sound.tone(2090, { at: 0.45, seconds: 1.1, level: 0.02, type: 'sine' });
              for (const over of [0, 0.35, 0.7, 1.05])
                stage.burst(
                  'ash',
                  { x: POT.x + 0.245, y: stage.ground(POT.x, 0) + 0.21, z: 0 },
                  {
                    tone: ['#FFFFFF', '#D9E4F6', 0.1],
                    many: 5,
                    wide: 0.02,
                    up: 0.55,
                    out: 0.12,
                    way: [0.14, 0],
                    size: 0.95,
                    over,
                  },
                );
            };
            const at = cues([1, whistle], [1.9, () => noise.squeak()], [5, whistle], [9, whistle], [14, whistle]);
            return (t) => {
              at(t);
              crabs.forEach((one, n) =>
                Object.assign(one, {
                  wild: n ? arc(t, 1.7, 3.4) : 0,
                  y: n
                    ? 0.045 * Math.abs(Math.sin(t * 9 + n)) * arc(t, 1.7, 3.2)
                    : 0.012 * Math.sin(t * 40) * arc(t, 1, 2.6),
                }),
              );
            };
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ dough goes up */

const teig = {
  id: 'teig',
  rank: 3.5,
  tune: 'waltz',
  when: { phase: ['day'], who: 'bolle', not: ['rain', 'fog'] },
  tip: 'Wenn Bolle draußen backt.',
  log: 'Bolle hat Teig geworfen. Er kam zurück. Der Teig.',
  at: (chapter, eyes) => corner(chapter, eyes, meadow(9.4, -9.2, 4.2), { wide: 1, deep: 8, high: 0.1 }),
  make(stage) {
    const { noise, sound } = stage;
    const bolle = part(stage, 'bolle', { x: 0, look: ME });
    const { actor } = bolle;
    const { group, lump, flat } = dough();
    stage.add(group);
    const floor = stage.ground(0, 0);
    const top = crown(bolle);
    // It goes up from one of the paws, and comes down where he does not expect it.
    const PAW = [-0.44, 1.12, 0.1];
    const HANDS = PAW[1];
    const ball = { x: PAW[0], y: HANDS, wobble: 0, gone: false };
    /** Up from the hands and back into them. */
    const toss = (t, a, b, high) => {
      const k = even(t, a, b);
      return k > 0 && k < 1 ? 4 * high * k * (1 - k) : 0;
    };
    const slide = (up) =>
      sound.tone(up ? 420 : 1900, { to: up ? 1900 : 380, seconds: up ? 1 : 0.9, level: 0.03, type: 'sine' });
    stage.look({ y: floor + 1.35, wide: 4.3, pitch: 0.1 });
    return {
      always(t, dt) {
        bolle.look = ball.gone
          ? { x: -0.3, y: floor + 9, z: 0.7 }
          : ball.y > HANDS + 0.2
            ? { x: ball.x, y: floor + ball.y + 1, z: 0.7 }
            : ME;
        bolle.move(dt);
        lump.visible = !ball.gone && !flat.visible;
        const quick = 1 + 0.12 * Math.sin(t * 13) * ball.wobble;
        lump.scale.set(1 / quick, quick, 1 / quick);
        lump.rotation.z = t * 5 * ball.wobble;
        group.position.set(
          flat.visible ? 0 : ball.x,
          floor + (flat.visible ? top - 0.04 : ball.y),
          flat.visible ? 0.02 : PAW[2],
        );
      },
      beats: [
        {
          say: 'Bolle wirft Teig. Hoch und runter.',
          secs: 5.6,
          play: (() => {
            const TIMES = [
              [0.5, 1.5],
              [1.9, 2.9],
              [3.3, 4.3],
            ];
            const at = cues(
              ...TIMES.flatMap(([a, b]) => [
                [a, noise.swish],
                [b, () => noise.under(0.2)],
              ]),
            );
            return (t) => {
              at(t);
              const y = TIMES.reduce((sum, [a, b]) => sum + toss(t, a, b, 0.75), 0);
              Object.assign(ball, { y: HANDS + y, wobble: y > 0 ? 1 : 0 });
              actor.load = 1;
            };
          })(),
        },
        {
          say: 'Höher.',
          secs: 3.8,
          play: (() => {
            const at = cues([0.7, noise.swish], [2.7, () => noise.under(0.2)]);
            return (t) => {
              at(t);
              const y = toss(t, 0.7, 2.7, 2);
              Object.assign(ball, { y: HANDS + y, wobble: y > 0 ? 1 : 0 });
              actor.lean = 0.5 * arc(t, 0.2, 0.7);
            };
          })(),
        },
        {
          say: 'Noch höher.',
          secs: 4.2,
          play: (() => {
            const at = cues(
              [1, () => (noise.swish(), slide(true), actor.hop(1))],
              [2, () => ((ball.gone = true), (stage.quiet = true))],
            );
            return (t) => {
              at(t);
              actor.lean = arc(t, 0.3, 1);
              Object.assign(ball, { y: HANDS + Math.max(0, t - 1) * 5.2, wobble: t > 1 ? 1 : 0 });
            };
          })(),
        },
        { say: 'Er wartet.', secs: 4 },
        {
          say: 'Er wartet immer noch.',
          secs: 5.4,
          play: (() => {
            const at = cues([2.4, () => actor.feel('thinking', 5)]);
            return (t) => {
              at(t);
              actor.load = 1 - from(t, 1.6, 2.4);
            };
          })(),
        },
        {
          say: 'Da ist er ja.',
          secs: 4.2,
          play: (() => {
            const at = cues(
              [0.2, () => slide(false)],
              [
                0.95,
                () => {
                  flat.visible = true;
                  stage.quiet = false;
                  noise.under(0.8);
                  noise.plop(0);
                  actor.feel('amazed', 6);
                  stage.burst(
                    'snow',
                    { x: 0, y: floor + top + 0.1, z: 0.1 },
                    { many: 26, wide: 0.3, up: 1.3, out: 1.5, size: 0.9 },
                  );
                },
              ],
            );
            return (t) => {
              at(t);
              ball.gone = t < 0.62;
              Object.assign(ball, { x: 0, y: top + Math.max(0, 0.95 - t) * 9, wobble: 1 });
              const s = Math.max(0, t - 0.95);
              const squash = t > 0.95 ? Math.exp(-6 * s) * Math.cos(s * 18) : 0;
              flat.scale.set(1 + 0.22 * squash, 1 - 0.45 * squash, 1 + 0.22 * squash);
            };
          })(),
        },
        {
          say: 'Bolle sagt, das muss so. Das heißt Fladen.',
          secs: 7,
          on: () => actor.feel('happy'),
          play: (() => {
            const at = cues([0.8, () => actor.talk(1.6)], [3, () => (actor.wave(2.4), noise.yes())]);
            return (t) => at(t);
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ eight stones, for the time being */

const zaehlen = {
  id: 'zaehlen',
  rank: 5.5,
  tune: 'sneak',
  when: { phase: ['day', 'evening'], who: 'pixel', not: ['rain', 'fog'] },
  tip: 'Wenn Pixel draußen ist und zählt.',
  log: 'Pixel hat acht Steine gezählt. Dann sieben. Dann sechs. Der Rest ist verbaut.',
  at: (chapter, eyes) =>
    corner(chapter, eyes, [...along(4.4, 8, 120), ...along(4.4, -28, -8)], { wide: 3, deep: 9, high: 0.2 }),
  make(stage) {
    const { noise } = stage;
    const SHADES = [
      ['#C9CFE4', '#9FA8CB', 0.2],
      ['#B7BEDB', '#8D97BF', 0.2],
      ['#DAD6E6', '#B1ABC9', 0.2],
    ];
    const stones = Array.from({ length: 11 }, (_, n) => {
      const kit = new Kit();
      kit.add(ball(0.16 + 0.02 * (n % 3), 0.105, 0.14 + 0.015 * (n % 2), 18), SHADES[n % 3], { r: [0, n * 47, 0] });
      const mesh = kit.mesh();
      stage.add(mesh);
      return { mesh, n, x: -2.55 + n * 0.5, z: 0.55, y: 0.07, hop: -9 };
    });
    // Three of them are somewhere else already, one on top of the other.
    const TOWER = { x: 4.35, z: 0.35 };
    const pile = (one, level) =>
      Object.assign(one, { x: TOWER.x + 0.02 * Math.sin(level * 2.3), z: TOWER.z, y: 0.08 + level * 0.185 });
    stones.slice(8).forEach(pile);
    const pixel = part(stage, 'pixel', { x: -0.8, z: -0.35 });
    const { actor } = pixel;
    const thief = { ...creature('crab'), x: TOWER.x, z: TOWER.z, y: 0, face: 0, wild: 0, size: 2.1, bears: null };
    stage.add(thief.group);
    stage.look({ x: -0.7, y: stage.ground(0, 0) + 0.72, wide: 5.2, pitch: 0.2 });
    /** Counts what is there, and beeps at each of them. gap: after how many somebody is missing something. */
    const count = (many, start, every = 0.42) =>
      cues(
        ...Array.from({ length: many }, (_, n) => [
          start + n * every,
          () => {
            noise.beep(n);
            stones[n].hop = stage.t;
          },
        ]),
      );
    const looks = (t, many, start, every = 0.42) => {
      const n = clamp(Math.floor((t - start) / every), 0, many - 1);
      pixel.look = { x: stones[n].x, y: stage.ground(0, 0) + 0.1, z: 0.55 };
      pixel.face = clamp((stones[n].x + 0.8) * 0.42, -0.75, 0.75);
      actor.aim = t > start - 0.3 && t < start + many * every ? -0.95 : null;
    };
    /** The crab comes from the right, takes the last of them and leaves with it. */
    const fetch = (t, n, a) => {
      const goal = -2.55 + n * 0.5 + 0.32;
      const back = from(t, a + 1.9, a + 3.6);
      thief.x = mix(mix(3.1, goal, from(t, a, a + 1.5)), 3.3, back);
      thief.z = 0.62;
      thief.y = 0;
      thief.wild = arc(t, a, a + 1.6) + arc(t, a + 1.9, a + 3.7);
      if (t > a + 1.65) Object.assign(stones[n], { x: thief.x, z: thief.z, y: 0.4 });
    };
    return {
      always(t, dt) {
        pixel.move(dt);
        for (const one of stones) {
          const up = arc(t - one.hop, 0, 0.3);
          one.mesh.position.set(one.x, stage.ground(one.x, one.z) + one.y + 0.12 * up, one.z);
        }
        thief.live({ t, wild: thief.wild });
        thief.group.position.set(thief.x, stage.ground(thief.x, thief.z) + thief.y, thief.z);
        thief.group.rotation.y = thief.face;
        thief.group.scale.setScalar(thief.size);
      },
      beats: [
        {
          say: 'Pixel zählt Steine. Es sind acht.',
          secs: 6.6,
          play: (() => {
            const at = count(8, 1);
            return (t) => {
              at(t);
              looks(t, 8, 1);
              if (t > 4.7) Object.assign(pixel, { look: ME, face: 0 });
              if (t > 4.7 && actor.mood !== 'happy') actor.feel('happy', 3);
            };
          })(),
        },
        {
          say: 'Zur Sicherheit wird das notiert.',
          secs: 6.2,
          on: () => actor.feel('thinking', 5),
          play: (() => {
            const at = cues(...[1.2, 1.5, 1.9, 2.2, 2.6].map((s) => [s, () => noise.tick()]));
            return (t) => {
              at(t);
              Object.assign(pixel, { look: { x: -3, y: stage.ground(0, 0) + 0.7, z: -1.6 }, face: -2.2 });
              actor.aim = t > 0.6 && t < 3.4 ? -1.35 + 0.1 * Math.sin(t * 17) : null;
              fetch(t, 7, 1.4);
            };
          })(),
        },
        {
          say: 'Und noch mal gezählt. Es sind sieben.',
          secs: 6.8,
          play: (() => {
            const at = count(7, 1);
            return (t) => {
              at(t);
              looks(t, 7, 1);
              if (t > 4.2)
                Object.assign(pixel, {
                  look: t < 5.2 ? { x: 1.3, y: stage.ground(0, 0), z: 0.55 } : ME,
                  face: t < 5.2 ? 0.6 : 0,
                });
              if (t > 4.2 && actor.mood !== 'amazed') actor.feel('amazed', 4);
            };
          })(),
        },
        {
          say: 'Das Ergebnis wird jedes Mal kleiner. Pixel schreibt auch das auf.',
          secs: 7.4,
          on: () => actor.feel('thinking', 9),
          play: (() => {
            const at = cues(...[1.8, 2.1, 2.5, 2.8, 3.2, 3.6].map((s) => [s, () => noise.tick()]));
            return (t) => {
              at(t);
              Object.assign(pixel, { look: { x: -3, y: stage.ground(0, 0) + 0.7, z: -1.6 }, face: -2.2 });
              actor.aim = t > 1 && t < 4.6 ? -1.35 + 0.1 * Math.sin(t * 17) : null;
              fetch(t, 6, 1.6);
            };
          })(),
        },
        {
          say: 'Nebenan zählt auch jemand. Da werden es mehr.',
          secs: 9,
          on: () => {
            pile(stones[7], 3);
            stage.look({
              x: TOWER.x - 0.1,
              y: stage.ground(TOWER.x, TOWER.z) + 0.55,
              z: TOWER.z,
              wide: 2.5,
              pitch: 0.16,
              pace: 1.1,
            });
          },
          play: (() => {
            const at = cues(
              [2.6, noise.jump],
              [3.2, () => (noise.crate(), noise.squeak())],
              [4.2, () => noise.yes()],
              [7, () => noise.squeak()],
            );
            return (t) => {
              at(t);
              // Up the tower with number seven, and then it stands on top of it all.
              const up = even(t, 2.5, 3.2);
              const high = 0.93;
              Object.assign(thief, {
                x: mix(3.55, TOWER.x, up),
                z: mix(0.62, TOWER.z, up),
                y: mix(0, high, up) + 0.3 * Math.sin(up * Math.PI) + 0.07 * arc(t, 4.1, 4.5) + 0.07 * arc(t, 6.9, 7.3),
                wild: arc(t, 3.8, 6) + arc(t, 6.8, 8),
              });
              if (up < 1) Object.assign(stones[6], { x: thief.x, z: thief.z, y: Math.max(0.4, thief.y + 0.38) });
              else pile(stones[6], 4);
            };
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ whoever learns to fly */

const flug = {
  id: 'flug',
  rank: 4.5,
  tune: 'gallop',
  when: { phase: ['day', 'evening'], who: 'funki', not: ['fog'] },
  tip: 'Wenn Funki allein am Strand ist. Oder glaubt, allein zu sein.',
  log: 'Funki ist geflogen. Von mir weiß es niemand.',
  at: (chapter, eyes) =>
    corner(chapter, eyes, [...along(4.6, 96, 190), ...along(4.6, 20, 96)], { wide: 3.4, deep: 11, high: 0.14 }),
  make(stage) {
    const { noise } = stage;
    const funki = part(stage, 'funki', { x: -2.4, face: 0.5 });
    const { actor } = funki;
    const floor = stage.ground(0, 0);
    stage.look({ x: -0.6, y: floor + 1, wide: 6.4, pitch: 0.14 });
    const flap = (...times) => times.map((s) => [s, noise.swish]);
    /** Runs up, takes off at x = -0.6 and comes down again further to the right. */
    const go = (t, { secs, high, far }) => {
      const off = 1.5;
      const k = even(t, off, off + secs);
      funki.x = mix(-2.6, -0.6, even(t, 0.6, off)) + far * k;
      funki.y = high * 4 * k * (1 - k);
      const up = k > 0 && k < 1;
      funki.free = up;
      funki.face = RIGHT;
      actor.leap = up ? 0.75 : 0;
      return k;
    };
    const dust = (x) => (
      stage.burst('crumb', { x, y: floor + 0.08, z: 0.1 }, { many: 16, wide: 0.3, up: 1.1, out: 1.1, size: 1.6 }),
      noise.under(0.5)
    );
    return {
      always(_, dt) {
        funki.move(dt);
      },
      beats: [
        {
          say: 'Funki übt fliegen. Hier guckt nie jemand.',
          secs: 5.6,
          play: (t) =>
            (funki.look =
              t < 2
                ? { x: -9, y: floor + 1, z: 2 }
                : t < 3.6
                  ? { x: 9, y: floor + 1, z: 2 }
                  : { x: 4, y: floor + 1.6, z: 0 }),
        },
        {
          say: 'Eine halbe Sekunde!',
          secs: 4.2,
          on: () => (actor.feel('happy', 3), (funki.look = null)),
          play: (() => {
            const at = cues(...flap(1.5, 1.7, 1.9), [2, () => dust(0.2)]);
            return (t) => (at(t), go(t, { secs: 0.5, high: 0.4, far: 0.8 }));
          })(),
        },
        {
          say: 'Eine ganze!',
          secs: 5.6,
          play: (() => {
            const at = cues([1.6, () => actor.feel('happy', 3)], ...flap(2.9, 3.1, 3.3, 3.5, 3.7), [
              3.9,
              () => dust(1.1),
            ]);
            return (t) => {
              at(t);
              if (t < 1.4) return Object.assign(funki, { x: mix(0.2, -2.6, even(t, 0, 1.4)), y: 0, free: false });
              return go(t - 1.4, { secs: 1, high: 0.85, far: 1.7 });
            };
          })(),
        },
        {
          say: 'Zwei! Drei! Vier!',
          secs: 9,
          on: () => stage.look({ x: -0.3, y: floor + 1.7, wide: 7.6, pitch: 0.1, pace: 1.2 }),
          play: (() => {
            const at = cues(
              [1.7, () => actor.feel('happy', 7)],
              ...flap(...Array.from({ length: 20 }, (_, n) => 3.3 + n * 0.21)),
              ...[3.3, 4.3, 5.3, 6.3].map((s, n) => [
                s,
                () => noise.key(523 * 2 ** (n / 6), { long: 0.3, level: 0.05 }),
              ]),
              [7.5, () => (dust(1.2), actor.roll(), actor.feel('amazed', 1.6))],
            );
            return (t) => {
              at(t);
              if (t < 1.7) return Object.assign(funki, { x: mix(1.1, -2.6, even(t, 0, 1.7)), y: 0, free: false });
              const k = even(t, 3.3, 7.5);
              if (k <= 0) return Object.assign(funki, { x: mix(-2.6, -0.8, even(t, 2.2, 3.3)), y: 0, free: false });
              // Once round in a large bend, and rather steep towards the end.
              const a = k * TAU * 1.02;
              const up = k < 1;
              Object.assign(funki, {
                free: up,
                x: -0.8 + 2.6 * Math.sin(a) * (1 - 0.2 * k) + 1.9 * k,
                z: -1.5 * (1 - Math.cos(a)) * 0.6,
                y: up ? 2.5 * Math.sin(k * Math.PI) ** 0.75 + 0.14 * Math.sin(t * 9) * Math.sin(k * Math.PI) : 0,
                face: RIGHT - a,
              });
              actor.leap = up ? 0.8 : 0;
              return null;
            };
          })(),
        },
        {
          say: 'Und niemand hat es gesehen.',
          secs: 5.4,
          on: () => (
            Object.assign(funki, { free: false, face: 0.4 }),
            stage.look({ x: 0.8, y: floor + 0.95, wide: 3.6, pitch: 0.12, pace: 1.1 })
          ),
          play: (t) => {
            funki.look =
              t < 1.6 ? { x: 9, y: floor + 1, z: 1 } : t < 3 ? { x: -9, y: floor + 1, z: 1 } : { x: 1, y: floor, z: 2 };
            if (t > 3 && actor.mood !== 'caring') actor.feel('caring', 3);
          },
        },
        {
          say: 'Doch. Aber das bleibt unter uns.',
          secs: 7,
          on: () => (stage.quiet = true),
          play: (() => {
            const at = cues(
              [0.7, () => (noise.squeak(true), actor.feel('amazed', 2.2), actor.hop(1))],
              [2.9, () => ((stage.quiet = false), actor.feel('happy', 9))],
              [3.4, () => actor.wave(2.6)],
            );
            return (t) => {
              at(t);
              Object.assign(funki, t > 0.6 ? { look: ME, face: 0 } : {});
            };
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ a hat goes out */

const hut = {
  id: 'hut',
  rank: 6.5,
  tune: 'waltz',
  when: { phase: ['day', 'evening'], who: 'fluffi', not: ['rain', 'snow'] },
  tip: 'Wenn Fluffi spazieren geht. Am liebsten bei Wind.',
  log: 'Fluffis Hut war allein unterwegs. Er ist zurück und sagt nichts.',
  at: (chapter, eyes) =>
    corner(chapter, eyes, [...meadow(0, 17, 9), ...meadow(6, 44, 9), ...along(6.5, 14, 80)], {
      wide: 3.2,
      deep: 10,
      high: 0.14,
    }),
  make(stage) {
    const { noise } = stage;
    const fluffi = part(stage, 'fluffi', { x: -1.2, look: ME, wind: 1.6 });
    const { actor } = fluffi;
    const straw = hat();
    straw.scale.setScalar(1.4);
    stage.add(straw);
    const floor = stage.ground(0, 0);
    const top = crown(fluffi) - 0.2;
    // on: it sits on the head. x, y, z: where it is otherwise.
    const it = { on: 1, x: -1.2, y: top, z: 0, spin: 0, tilt: 0 };
    const LOW = 0.02;
    stage.look({ x: 0.2, y: floor + 1.05, wide: 5.8, pitch: 0.14 });
    const puff = (x) =>
      stage.burst('leaf', { x, y: floor + 0.3, z: 0 }, { many: 6, wide: 0.6, up: 0.8, way: [1.4, 0] });
    /** From one place on the grass to the next, in a small jump. */
    const jump = (t, a, b, x0, x1, high = 0.5) => {
      const k = even(t, a, b);
      if (k <= 0) return false;
      Object.assign(it, {
        x: mix(x0, x1, k),
        y: LOW + high * Math.sin(k * Math.PI),
        spin: it.spin,
        tilt: 0.5 * Math.sin(k * TAU),
      });
      return true;
    };
    return {
      always(t, dt) {
        fluffi.move(dt);
        const [hx, hy, hz] = [fluffi.x, top + fluffi.y + (actor.figure.hop.position.y * 0.0031 || 0), fluffi.z];
        const [x, y, z] = [mix(it.x, hx, it.on), mix(it.y, hy, it.on), mix(it.z, hz, it.on)];
        const base = stage.ground(x, z);
        straw.position.set(x, base + y, z);
        straw.rotation.set(
          -0.1 * it.on + it.tilt * 0.4,
          it.spin + it.on * (actor.turn - stage.turn),
          it.tilt + 0.05 * it.on,
          'YXZ',
        );
      },
      beats: [
        {
          say: 'Fluffis Hut hat heute etwas vor.',
          secs: 6,
          play: (() => {
            const at = cues(
              [1.5, () => (noise.swish(), puff(-3))],
              [2.3, () => (noise.pluck(), actor.feel('amazed', 3))],
              [4.4, () => noise.under(0.1)],
            );
            return (t) => {
              at(t);
              // First only a little, to see whether anybody minds.
              const lift = from(t, 1.4, 2.2);
              const k = even(t, 2.2, 4.4);
              it.on = t < 1.4 ? 1 : 0;
              if (t >= 1.4)
                Object.assign(it, {
                  x: mix(-1.2, 1.7, k),
                  y: k > 0 ? mix(top + 0.35, LOW, k ** 1.6) + 0.7 * Math.sin(k * Math.PI) : top + 0.35 * lift,
                  z: 0,
                  spin: k * TAU * 1.5,
                  tilt: 0.3 * Math.sin(k * 9) * (1 - k),
                });
              fluffi.look = t > 2.2 ? { x: it.x, y: floor + it.y, z: 0 } : ME;
              fluffi.face = t > 2.6 ? 0.9 : 0;
            };
          })(),
        },
        {
          say: 'Fluffi auch.',
          secs: 6.2,
          play: (() => {
            const at = cues(
              [1.9, () => (noise.swish(), puff(0.8))],
              [2.5, () => noise.under(0.1)],
              [4.2, () => (noise.swish(), puff(-0.4))],
              [4.9, () => noise.under(0.1)],
            );
            return (t) => {
              at(t);
              fluffi.x = mix(mix(-1.2, 1.1, even(t, 0.2, 1.7)), -0.9, even(t, 3, 4));
              fluffi.face = t < 2.6 ? 0.9 : -0.9;
              actor.lean = arc(t, 1.4, 2.4) + arc(t, 3.8, 4.8);
              if (!jump(t, 4.2, 4.9, -1.6, 2.3, 1.7)) jump(t, 1.85, 2.5, 1.7, -1.6, 1.8);
              fluffi.look = { x: it.x, y: floor + it.y, z: 0 };
            };
          })(),
        },
        {
          say: 'Der Hut gewinnt. Vorerst.',
          secs: 5.6,
          on: () => actor.feel('thinking', 6),
          play: (() => {
            const at = cues([1.2, () => (noise.swish(), puff(1.6))], [2.2, noise.swish], [3.1, noise.swish]);
            return (t) => {
              at(t);
              const k = from(t, 1.2, 4.2);
              const a = k * TAU;
              fluffi.x = -0.9 + 0.7 * even(t, 0.2, 0.9);
              if (k > 0)
                Object.assign(it, {
                  x: 2.3 - 5.4 * k + 1.2 * Math.sin(a),
                  y: LOW + 3.6 * k + 0.9 * Math.sin(a),
                  spin: k * 14,
                  tilt: 0.4 * Math.sin(a * 2),
                });
              fluffi.look = { x: it.x, y: floor + it.y, z: 0.4 };
              fluffi.face = clamp((it.x + 0.2) * 0.5, -0.9, 0.9);
            };
          })(),
        },
        {
          say: 'Allein macht es ihm nur keinen Spaß.',
          secs: 8.6,
          play: (() => {
            const at = cues([1.1, () => noise.rustle()], [3.1, () => noise.rustle()], [5.7, () => noise.rustle()]);
            return (t) => {
              at(t);
              // It creeps closer whenever nobody looks, and lies there as if it had never moved.
              const near = mix(mix(mix(4.6, 3, from(t, 0.8, 2)), 2, from(t, 3, 4)), 0.95, from(t, 5.6, 6.6));
              const moves = arc(t, 0.8, 2) + arc(t, 3, 4) + arc(t, 5.6, 6.6);
              Object.assign(it, {
                x: near,
                y: LOW + 0.05 * Math.abs(Math.sin(t * 16)) * Math.min(1, moves),
                z: 0.1,
                spin: -0.5,
                tilt: 0.14 * Math.sin(t * 16) * Math.min(1, moves),
              });
              const turned = (t > 2.2 && t < 2.8) || (t > 4.2 && t < 5.2);
              Object.assign(fluffi, {
                x: -0.2,
                face: turned ? 0.7 : -1.9,
                look: turned ? { x: it.x, y: floor + 0.2, z: 0.1 } : { x: -6, y: floor + 1.6, z: -2 },
              });
            };
          })(),
        },
        {
          say: 'Erwischt!',
          secs: 4.4,
          play: (() => {
            const at = cues(
              [0.5, noise.jump],
              [1, () => (noise.pluck(), actor.feel('happy'))],
              [1.3, () => (noise.yes(), actor.hop(3), puff(0))],
            );
            return (t) => {
              at(t);
              const k = even(t, 0.5, 1);
              Object.assign(fluffi, {
                x: mix(-0.2, 0.7, k),
                y: t < 1 ? 0.45 * Math.sin(k * Math.PI) : 0,
                face: t < 1 ? RIGHT : 0,
                look: t < 1 ? { x: it.x, y: floor, z: 0.1 } : ME,
              });
              actor.leap = k > 0 && k < 1 ? 0.7 : 0;
              it.on = from(t, 0.85, 1.05);
              if (t > 1.1) Object.assign(it, { tilt: 0, spin: 0 });
            };
          })(),
        },
        {
          say: 'Er sagt, er wollte sowieso gerade nach Hause.',
          secs: 7,
          play: (() => {
            const at = cues([1, () => actor.wave(2.4)]);
            return (t) => (at(t), (it.on = 1));
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ one more lighthouse */

const turm = {
  id: 'turm',
  rank: 9,
  tune: 'sneak',
  when: { after: 5, phase: ['day', 'evening'], not: ['fog', 'rain'] },
  tip: 'Erst, wenn du oft genug hier oben warst.',
  log: 'Da hinten steht noch ein Leuchtturm. Wer da wohnt, winkt gern.',
  at: (_, eyes) => ({ x: PLACES.tower.x, z: PLACES.tower.z, turn: Math.atan2(62, 30) + 0.25, eyes }),
  make(stage) {
    const { noise } = stage;
    const { you } = stage.game.actors;
    const top = stage.child.high;
    // Beside the lamp, and with the back to whoever looks.
    Object.assign(stage.child, { angle: stage.turn + Math.PI + 1.75, turn: stage.turn + Math.PI });
    stage.look({ y: top - 1.6, wide: 27, pitch: 0.12 });
    return {
      always() {},
      beats: [
        { say: 'Ganz weit hinten steht noch ein Leuchtturm.', secs: 6 },
        {
          say: 'Oben steht jemand und guckt durch ein Fernrohr.',
          secs: 6,
          on: () => stage.look({ x: -0.2, y: top + 0.4, wide: 8, pitch: 0.12, pace: 1 }),
        },
        {
          say: 'Von hinten kommt dir das bekannt vor.',
          secs: 5.4,
          on: () => stage.look({ x: -0.8, y: top + 0.7, wide: 3.1, pitch: 0.12, pace: 1 }),
        },
        { say: 'Wink mal.', secs: 5, play: cues([1.8, () => ((stage.quiet = true), you.wave(3.4))]) },
        { say: 'Da drüben winkt auch jemand. Im selben Moment.', secs: 5.6, play: cues([0.6, () => you.wave(1.4)]) },
        {
          say: 'Du drehst dich um. Da ist niemand.',
          secs: 9,
          play: (() => {
            const at = cues(
              [1.2, () => noise.under(0.1)],
              [2.2, () => (you.feel('amazed', 2.4), noise.squeak(true))],
              [5.4, () => (stage.quiet = false)],
            );
            return (t) => {
              at(t);
              const round = from(t, 1, 1.9) - from(t, 5, 6);
              stage.child.turn = stage.turn + Math.PI * (1 - round) + 0.35 * arc(t, 2.6, 3.4) - 0.35 * arc(t, 3.4, 4.3);
            };
          })(),
        },
      ],
    };
  },
};

export const LAND = [krebse, teig, flug, zaehlen, hut, turm];
