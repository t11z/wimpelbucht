/*
 * What has always been on the bay does something too: trees let go of what they carry when one shakes them, bushes
 * rustle, somebody may live in the old lime tree, and flat stones hop over the water. A tree gives nothing but leaves.
 * Whatever can be gathered lies where it always lies.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { ball, Kit, VEIL } from '../kit.js';
import { fromShore, heightAt, ISLAND, PLACES } from '../land.js';
import { MOORING } from '../voyage/harbour.js';
import { mix, NEAR, smooth } from './doings.js';
import { RING } from './greenery.js';
import { card } from './offers.js';
import { content, store } from './store.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
/** For each kind: where the leaves begin and end, how far they reach, and how thick the trunk is, all at size 1. */
const SHAPES = {
  fruit: { low: 1.7, high: 4.3, wide: 1.5, trunk: 0.34 },
  birch: { low: 2.4, high: 4.8, wide: 1.05, trunk: 0.22 },
  fir: { low: 0.7, high: 4.5, wide: 1.3, trunk: 0.5 },
};
/** What comes down, by season: which kind, in which colours, and how many. */
const FALLS = {
  spring: {
    fruit: [
      ['petal', ['#FFD6E4', '#F2AFC6'], 26],
      ['petal', ['#FFF3F7', '#E8CFDC'], 14],
    ],
    birch: [['leaf', ['#B5E08C', '#84C06A'], 14]],
  },
  summer: { fruit: [['leaf', ['#7CCB7F', '#4FAE6E'], 16]], birch: [['leaf', ['#8AD18A', '#5FB072'], 16]] },
  autumn: {
    fruit: [
      ['leaf', ['#EA8A35', '#C46A24'], 22],
      ['leaf', ['#D9573F', '#B23E30'], 14],
    ],
    birch: [['leaf', ['#F2B632', '#D0921E'], 34]],
  },
  winter: { fruit: [['snow', ['#FFFFFF', '#C6D4F2', 0.1], 40]], birch: [['snow', ['#FFFFFF', '#C6D4F2', 0.1], 36]] },
};
const NEEDLES = [['needle', ['#4E9E78', '#35795D'], 40]];
const SAYS = {
  fir: ['Kein Zapfen.', 'Nur Nadeln, und die pieksen.'],
  spring: { fruit: ['Es schneit rosa.', 'Der Baum hat noch mehr davon.'], birch: ['Die Birke raschelt zurück.'] },
  summer: { fruit: ['Die Äpfel halten sich fest.'], birch: ['Die Birke raschelt zurück.'] },
  autumn: { fruit: ['Eins, zwei, viele.'], birch: ['Alles gelb.', 'Die Birke hat jetzt weniger zu tragen.'] },
  winter: {
    fruit: ['Alles, was oben lag, liegt jetzt auf dir.'],
    birch: ['Alles, was oben lag, liegt jetzt auf dir.'],
  },
};
/** The knothole in the old lime tree: in the frame of the tree, and where one stands on the bench to reach it. */
const HOLE = { y: 1.86, z: 0.42 };
/** What a throw is worth, by the number of hops. */
const HOPS = [
  'Plumps. Der war zum Versenken, nicht zum Flitschen.',
  'Einmal. Der Stein hat es sich anders überlegt.',
  'Zweimal. Einer mehr als der letzte Stein von Bolle.',
  'Dreimal. So fängt es an.',
  'Viermal. Die Fische zählen mit.',
  'Fünfmal. Das macht man nicht aus Versehen.',
  'Sechsmal. Norwegen hat kurz hergeschaut.',
  'Siebenmal. Möwen nicken anerkennend.',
  'Achtmal. Der Stein fährt jetzt zur See.',
];

export function nature(game, doings, chapterOf) {
  const { noise, hud, eye } = game;
  const { you } = game.actors;
  const { plants } = game.shore;
  const { flurry } = doings;
  const { trees, bushes } = plants;
  const lime = { x: PLACES.lime.x, y: heightAt(PLACES.lime.x, PLACES.lime.z), z: PLACES.lime.z };
  const shaken = new Set();
  /** Bushes that still sway, because somebody has walked through them. */
  const brushed = new Set();
  let knocks = 0;
  /** What one stands at by the water: which way it is to the sea, or null. */
  let shore = { x: Infinity, z: Infinity, way: null };

  const season = () => rules.skyOver(content, store.world, content.start.home).season;
  const night = () => (game.shore.dusk ?? 0) > 0.42;
  const near = ({ x, z }, far) => Math.hypot(x - doings.walk.at.x, z - doings.walk.at.z) < far;

  /* ---------------------------------------------------------------- trees and bushes */

  /** The trunk and the thick of the leaves. */
  function isTree({ x, z, s, kind }, p) {
    const { low, high, wide, trunk } = SHAPES[kind];
    const y = p.y - doings.floor(x, z);
    if (y < 0 || y > high * s) return false;
    const r =
      y < low * s
        ? trunk * s + 0.1
        : wide * s * 0.8 * Math.sin(Math.PI * clamp((y / s - low) / (high - low), 0.08, 0.92)) ** 0.5;
    return Math.hypot(p.x - x, p.z - z) < r;
  }
  /** What stands between the camera and the child is faded, and one points through it. */
  const isVeiled = ({ x, z }) => {
    const { camera } = game.stage;
    const far = (px, pz) => Math.hypot(px - camera.position.x, pz - camera.position.z);
    return far(x, z) < far(doings.walk.at.x, doings.walk.at.z) - 1;
  };
  const stopAt = ({ s }) => 0.42 * s + 0.5;
  async function shake(n) {
    const tree = trees[n];
    if (!tree || shaken.has(tree) || !(await doings.goTo(tree, stopAt(tree)))) return;
    shaken.add(tree);
    const { x, z, s, kind } = tree;
    const { low, high, wide } = SHAPES[kind];
    const now = season();
    const snowy = now === 'winter' && game.weather.lying(content.start.home) > 0.3;
    doings.pose('keys', 1);
    doings.pose('lean', 0.9, 0.5);
    noise.rustle();
    doings.after(0.32, noise.rustle);
    const way = [Math.sin(you.turn), Math.cos(you.turn)];
    doings.run(
      (t) => {
        const a = 0.075 * Math.exp(-1.7 * t) * Math.sin(t * 13);
        tree.lean([way[0] * a, way[1] * a]);
        return t < 2.6;
      },
      () => {
        tree.lean(null);
        shaken.delete(tree);
      },
    );
    const floor = doings.floor(x, z);
    const falls =
      kind === 'fir'
        ? snowy
          ? [...NEEDLES, ['snow', ['#FFFFFF', '#C6D4F2', 0.1], 30]]
          : NEEDLES
        : now === 'winter' && !snowy
          ? []
          : FALLS[now][kind];
    doings.after(0.12, () => {
      for (const [what, tone, many] of falls)
        flurry.burst(
          what,
          { x, y: floor + mix(low, high, 0.36) * s, z },
          { tone, many, wide: wide * s * 0.85, tall: 0.6 * s, up: 0.4, out: 0.7, over: 0.7, floor: floor + 0.03 },
        );
      // Snow goes for whoever stands below.
      if (snowy)
        flurry.burst(
          'snow',
          { x: you.at.x, y: you.at.y + 2.3, z: you.at.z },
          { many: 22, wide: 0.3, tall: 0.4, up: 0.1, out: 0.2, over: 0.4, floor: floor + 0.03, size: 1.2 },
        );
    });
    doings.after(1, () => {
      if (snowy) you.hop(1);
      const says =
        kind === 'fir'
          ? snowy
            ? SAYS.winter.fruit
            : SAYS.fir
          : now === 'winter' && !snowy
            ? ['Nichts mehr oben.', 'Der Baum wartet auf den Frühling.']
            : SAYS[now][kind];
      doings.tell(`tree ${n}`, ...says);
    });
  }
  /** Whoever walks through a bush hears it, and so does the bush. */
  function brush() {
    if (doings.walk.speed < 0.8) return;
    for (const bush of bushes) {
      if (brushed.has(bush) || !near(bush, 0.72 * bush.s) || bush.isGone()) continue;
      brushed.add(bush);
      noise.rustle();
      const way = [Math.sin(you.turn), Math.cos(you.turn)];
      const y = doings.floor(bush.x, bush.z);
      const tone =
        season() === 'winter' ? null : season() === 'autumn' ? ['#EA8A35', '#C46A24'] : ['#7CCB7F', '#4FAE6E'];
      flurry.burst(
        tone ? 'leaf' : 'snow',
        { x: bush.x, y: y + 0.55 * bush.s, z: bush.z },
        { ...(tone && { tone }), many: 5, wide: 0.4, tall: 0.2, up: 1.2, out: 0.7, floor: y + 0.02, size: 0.9 },
      );
      doings.run(
        (t) => {
          const a = 0.2 * Math.exp(-2.6 * t) * Math.cos(t * 11);
          bush.lean([way[0] * a, way[1] * a]);
          return t < 1.8 || near(bush, 0.72 * bush.s);
        },
        () => {
          bush.lean(null);
          brushed.delete(bush);
        },
      );
    }
  }

  /* ---------------------------------------------------------------- the old lime tree */

  const eyes = new THREE.Group();
  for (const s of [-1, 1]) {
    const kit = new Kit()
      .add(ball(0.042, 0.046, 0.02, 12), ['#FFD24A', '#FFB52E', 0, 1])
      .add(ball(0.018, 0.026, 0.02, 10), ['#2A2745', '#1D1A35'], { p: [0, 0, 0.012] });
    const eyeball = kit.mesh([s * 0.062, 0, 0], VEIL);
    eyeball.castShadow = false;
    eyes.add(eyeball);
  }
  eyes.position.set(lime.x + 0.02, lime.y + HOLE.y + 0.03, lime.z + HOLE.z + 0.1);
  eyes.visible = false;
  game.shore.land.add(eyes);
  const bench = (RING.near + RING.far) / 2 - 0.12;
  const steps = { x: lime.x + 0.02, z: lime.z + bench };
  /** Nobody climbs over somebody who sits there. */
  const isTaken = () =>
    [...chapterOf().folk.here.values()].some((one) => Math.hypot(one.x - steps.x, one.z - steps.z) < 0.75);
  async function visitLime() {
    const { walk, terrain } = chapterOf();
    if (!(await doings.goTo({ x: steps.x, z: lime.z + RING.far + terrain.girth + 0.1 }, 0.12)) || isTaken()) return;
    const from = walk.at.clone();
    const high = lime.y + RING.high + 0.035;
    const up = (a, b, y0, y1) => (k) => ({
      x: mix(a.x, b.x, k),
      z: mix(a.z, b.z, k),
      y: mix(y0, y1, k) + 0.9 * k * (1 - k),
      turn: Math.PI,
      leap: 0.4 * Math.sin(k * Math.PI),
    });
    const wakes = night();
    const nth = (knocks += 1);
    await chapterOf().scene(
      doings.watch(
        { x: lime.x, y: lime.y + 0.6, z: lime.z + 0.6 },
        { wide: 0.7, high: 1.7, pitch: 0.12, yaws: [0.75, -0.75, 1.05, -1.05], nearest: 4, low: 70 },
      ),
      async () => {
        walk.turnTo = Math.PI;
        noise.jump();
        await walk.guide(0.5, up(from, steps, from.y, high));
        noise.step();
        // Up here nothing holds one but the bench, so one stays led until one is down again.
        walk.guide(1e9, () => ({ ...steps, y: high, turn: Math.PI }));
        await game.wait(0.45);
        doings.arm(0.75, (s) => -2.35 - 0.3 * Math.abs(Math.sin(s * 8.4)));
        noise.knock();
        await game.wait(1.15);
        if (wakes) {
          noise.hoot();
          eyes.visible = true;
          doings.run(
            (s) => {
              // It blinks once, and thinks about it.
              eyes.scale.y = Math.max(
                0.06,
                Math.min(1, s / 0.12) * (Math.abs(s - 0.85) < 0.09 ? 0.06 : 1) * clamp((2.1 - s) / 0.12, 0, 1),
              );
              return s < 2.1;
            },
            () => (eyes.visible = false),
          );
          hud.word('Huh.', V(lime.x, lime.y + HOLE.y + 0.45, lime.z + 0.7));
          you.feel('amazed', 3);
          await game.wait(2.2);
        } else {
          you.peer(0.9);
          await game.wait(1.1);
        }
        noise.toss();
        await walk.guide(0.42, up(steps, from, high, from.y));
        noise.step();
        walk.turnTo = Math.PI;
      },
    );
    if (wakes) doings.tell('lime', 'Doch jemand da.', 'Aber nur nachts, wie bei Hugo.');
    else
      doings.tell(
        'lime',
        'Niemand da.',
        nth % 2 ? 'Oder jemand, der sich gut versteckt.' : 'Oder jemand, der nachts mehr Zeit hat.',
      );
  }

  /* ---------------------------------------------------------------- flat stones */

  const flat = new THREE.Mesh(
    new Kit().add(ball(0.075, 0.024, 0.062, 12), ['#B9B5CC', '#8A86A6', 0.5]).geometry(),
    VEIL,
  );
  flat.visible = false;
  game.shore.land.add(flat);
  /** From where one stands to the open water, as an angle. Null where there is none, or where the boat is in the way. */
  function seaward({ x, z }) {
    const off = fromShore(x, z);
    if (off < -0.3 || off > 2.3) return null;
    const slope = (dx, dz) => fromShore(x + dx, z + dz) - fromShore(x - dx, z - dz);
    const way = Math.atan2(-slope(0.4, 0), -slope(0, 0.4));
    const { jetty } = PLACES;
    for (let s = 3; s <= 21; s += 1.5) {
      const [px, pz] = [x + Math.sin(way) * s, z + Math.cos(way) * s];
      if (s >= off + 2 && fromShore(px, pz) > -0.4) return null;
      if (Math.abs(pz - jetty.z) < 1.9 && px < jetty.x + 1 && px > jetty.x - jetty.length - 1) return null;
      if (Math.hypot(px - MOORING.x, pz - MOORING.z) < 3.4) return null;
    }
    return way;
  }
  const wayNow = () => {
    const { x, z } = doings.walk.at;
    if (Math.hypot(x - shore.x, z - shore.z) > 0.05)
      shore = { x, z, way: Math.hypot(x - ISLAND.x, z - ISLAND.z) < 30 ? null : seaward({ x, z }) };
    return shore.way;
  };
  /** One throw: the arm swings, and whoever lets go at the right moment throws far. */
  async function skipping() {
    const chapter = chapterOf();
    const way = wayNow();
    if (way === null || chapter.busy) return;
    const { walk } = chapter;
    const { seen } = store.self;
    const from = walk.at.clone();
    const out = V(from.x + Math.sin(way) * 4.5, 0.4, from.z + Math.cos(way) * 4.5);
    let chase = 0;
    const look = () => {
      const [w, h] = game.stage.size;
      const upright = w < h;
      const at = V(from.x, from.y + 0.9, from.z).lerp(out, 0.55 + 0.35 * chase);
      eye.stand(at, {
        yaw: way + Math.PI + 0.42,
        pitch: 0.3,
        dist: (upright ? 9.6 : 7.4) + 2.6 * chase,
        frame: [0, h < 520 ? 60 : 120],
        pace: 2.6,
      });
    };
    /** The arm goes back and forth. 1 is as far back as it goes. */
    const PERIOD = 1.5;
    const swing = (s) => 0.5 - 0.5 * Math.cos((s / PERIOD) * TAU);
    await chapter.play(look, async ({ next, show, each, letters }) => {
      letters({ ' ': 'throw' });
      walk.turnTo = way + 0.35;
      const record = () => (seen.skips ? `Dein Rekord: ${seen.skips}` : 'Loslassen, wenn der Arm ganz hinten ist.');
      for (;;) {
        flat.visible = true;
        let s = 0;
        let hot = null;
        const buttons = [
          { act: 'throw', label: 'Loslassen', icon: 'skip', main: true },
          { act: 'stop', label: 'Genug', icon: 'stand' },
        ];
        const off = each((t, dt) => {
          s += dt;
          you.aim = mix(-0.55, 1.15, swing(s));
          flat.position.copy(you.palm());
          const now = swing(s) > 0.78;
          if (now === hot) return;
          hot = now;
          show(card({ title: 'Flacher Stein, ruhige Hand', words: record(), buttons }), { hot });
        });
        const did = await next(60, ['throw', 'tap', 'stop', 'keys']);
        off();
        const good = swing(s);
        if (!['throw', 'tap'].includes(did)) break;
        show('');
        // The forward swing.
        const start = you.aim;
        doings.arm(0.34, (k) => mix(start, -1.75, smooth(clamp(k / 0.16, 0, 1))));
        let k = 0;
        const hold = each((t, dt) => {
          k += dt;
          flat.position.copy(you.palm());
        });
        while (k < 0.11) await game.wait(0);
        hold();
        noise.toss();
        const n = Math.round(clamp((good - 0.12) / 0.8, 0, 1) ** 1.6 * 6.4 + Math.random() * 1.7);
        // The camera runs after the stone, and comes back.
        chase = 1;
        look();
        await fly(n, way, each);
        chase = 0;
        look();
        const best = n > (seen.skips ?? 0);
        if (best) {
          seen.skips = n;
          if (n > 2) {
            noise.star();
            you.hop(2);
          }
        }
        show(
          card({
            title: HOPS[n],
            words: best && n > 1 ? 'Das ist dein neuer Rekord.' : seen.skips ? `Dein Rekord: ${seen.skips}` : '',
            buttons: [
              { act: 'throw', label: 'Noch mal', icon: 'skip', main: true },
              { act: 'stop', label: 'Genug', icon: 'stand' },
            ],
          }),
        );
        if (!['throw', 'tap'].includes(await next(60, ['throw', 'tap', 'stop', 'keys']))) break;
      }
      flat.visible = false;
      you.aim = null;
      walk.turnTo = null;
    });
  }
  /** The stone touches the water n times, each hop shorter than the one before, and then it stays there. */
  async function fly(n, way, each) {
    const from = flat.position.clone();
    const step = [Math.sin(way), Math.cos(way)];
    // The first touch comes where the water is deep enough for one.
    let far = 1.6;
    while (fromShore(from.x + step[0] * far, from.z + step[1] * far) > -0.9) far += 0.2;
    if (!n) far = Math.max(far, 2.6);
    const touches = [far];
    for (let i = 0; i < n; i += 1) touches.push(touches.at(-1) + 2.5 * 0.84 ** i + 0.5);
    let [leg, k] = [0, 0];
    let done;
    const over = new Promise((yes) => (done = yes));
    const off = each((t, dt) => {
      const [a, b] = [leg ? touches[leg - 1] : 0, touches[leg]];
      const seconds = leg ? 0.42 * 0.93 ** leg : n ? 0.34 : 0.72;
      const high = leg ? 0.62 * 0.8 ** leg : n ? 0.12 : 1.5;
      k = Math.min(1, k + dt / seconds);
      const s = mix(a, b, k);
      flat.position.set(
        from.x + step[0] * s,
        mix(leg ? 0.04 : from.y, 0.04, k) + high * 4 * k * (1 - k),
        from.z + step[1] * s,
      );
      flat.rotation.set(0.12, t * 21, 0);
      if (k < 1) return;
      game.splash.at(flat.position.x, flat.position.z, leg === n ? 0.62 : 0.34);
      if (leg === n) {
        noise.plop(n ? 2 : 0);
        flat.visible = false;
        off();
        done();
        return;
      }
      noise.skip(leg);
      hud.word(String(leg + 1), V(flat.position.x, 0.7, flat.position.z));
      [leg, k] = [leg + 1, 0];
    });
    await over;
    await game.wait(0.5);
  }

  function treeOf(n) {
    const tree = trees[n];
    const id = `tree ${n}`;
    return doings.thing({
      id,
      x: tree.x,
      z: tree.z,
      r: stopAt(tree) + 0.72,
      stop: stopAt(tree),
      lead: -0.1,
      up: 2.4 * tree.s,
      top: 2.3,
      large: true,
      at: (p) => isTree(tree, p) && !isVeiled(tree),
      offer: () => doings.card(id, [{ act: `use:shake:${n}`, label: 'Schütteln', icon: 'tree', main: true }]),
    });
  }
  return {
    DEEDS: { shake: (n) => shake(Number(n)), lime: visitLime, skip: skipping },
    *things() {
      const { walk } = doings;
      if (walk.chair || walk.away) return;
      for (let n = 0; n < trees.length; n += 1) {
        if (near(trees[n], NEAR)) yield treeOf(n);
      }
      if (near(steps, 3.2)) {
        yield doings.thing({
          id: 'lime',
          x: steps.x,
          z: lime.z + RING.far + 0.5,
          r: 1.2,
          stop: 0.3,
          up: 1.9,
          top: 2.4,
          at: (p) => Math.hypot(p.x - steps.x, p.y - lime.y - HOLE.y) < 0.42 && p.z > lime.z && p.z < lime.z + 0.8,
          offer: () =>
            doings.card(
              'lime',
              isTaken() ? [] : [{ act: 'use:lime', label: 'Am Astloch klopfen', icon: 'knock', main: true }],
            ),
        });
      }
      if (doings.still > 0.3 && wayNow() !== null) {
        const { x, z } = walk.at;
        yield {
          id: 'shore',
          x,
          z,
          r: 1,
          lead: -0.95,
          flat: true,
          idle: true,
          offer: () => ({
            title: '',
            words: '',
            buttons: [{ act: 'use:skip', label: 'Steine flitschen', icon: 'skip', main: true }],
          }),
        };
      }
    },
    hit(p) {
      const tree = trees.findIndex((one) => doings.sees(one) && isTree(one, p) && !isVeiled(one));
      return tree < 0 ? null : treeOf(tree);
    },
    move() {
      brush();
    },
    leave() {
      flat.visible = false;
      eyes.visible = false;
      shaken.clear();
      brushed.clear();
      shore = { x: Infinity, z: Infinity, way: null };
    },
  };
}
