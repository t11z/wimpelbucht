/*
 * What the things in a house are good for. All of them can be used, at home and at everybody else's: one sits and lies
 * down, opens lids and doors, plays the piano and asks the clock for the time. At home the rules remember what lies
 * where. At somebody else's everything is as it was once one has left, and each thing has something to tell.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { UNIT } from '../figures/figures.js';
import { placeOf, sizeOf, THINGS, TILE } from '../house/things.js';
import { ball, Kit, limb, ring, turned, VEIL } from '../kit.js';
import { bookPanel, goodsIn, ID, keepPanel, usedAt } from './chests.js';
import { atSeat, card } from './offers.js';
import { atPiano, STAND } from './pianist.js';
import { vantage } from './sight.js';
import { inBed } from './slumber.js';
import { content, ME, store } from './store.js';
import { clockWords, list, text, whose } from './words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const smooth = (t) => t * t * (3 - 2 * t);
/** One stands in front of what stands at a wall, and anywhere around the rest. r: from how far it can be used. */
const REACH = {
  bett: { r: 1.75, stop: 1 },
  tisch: { r: 1.4, stop: 0.95 },
  stuhl: { r: 1.1, stop: 0.7 },
  sofa: { r: 1.55, stop: 1.05 },
  herd: { r: 1.45, stop: 0.95 },
  regal: { front: 0.74, r: 1.05 },
  gaben: { front: 0.74, r: 1.05 },
  schrank: { front: 0.86, r: 1.05 },
  truhe: { front: 0.74, r: 1.05 },
  wanne: { r: 1.5, stop: 1.1 },
  klavier: { front: 0.74, r: 1.1 },
  lampe: { r: 1.1, stop: 0.7 },
  pflanze: { r: 1.1, stop: 0.75 },
  globus: { r: 1.1, stop: 0.7 },
  uhr: { front: 0.7, r: 1 },
  teppich: { r: 1.1, stop: 0.3, lead: -0.5, flat: true },
};
/** Lids and doors: which part turns around which axis, and how far. */
const LEAVES = {
  truhe: [['lid', 'x', -1.05]],
  schrank: [
    ['left', 'y', -1.9],
    ['right', 'y', 1.9],
  ],
};
/** From so far away one still gets at a thing, for instance at the chair behind the table. */
const NEAR = 2.2;
/** Where one sits, in the frame of the thing. */
const SEATS = {
  stuhl: [[0, 0.535, 0.03]],
  sofa: [
    [-0.29, 0.575, 0.17],
    [0.29, 0.575, 0.17],
  ],
};
const places = (what) => THINGS[what].spots;
/** From where one sees best what one does there. ways: [side, tilt], the best first. see: what matters. box: all of it, as [x, y, z] from and to. */
const VIEWS = {
  truhe: {
    stand: [
      [-0.84, 0.5],
      [0.84, 0.5],
      [-0.42, 0.76],
      [0.42, 0.76],
      [0, 0.8],
    ],
    ways: [
      [0.22, 0.84],
      [-0.22, 0.84],
      [0.5, 0.86],
      [-0.5, 0.86],
      [0.8, 0.8],
      [-0.8, 0.8],
      [0.3, 1.05],
      [-0.3, 1.05],
      [1.15, 0.8],
      [-1.15, 0.8],
    ],
    see: () => places('truhe').map(([x, , z]) => [x, 0.3, z]),
    box: [
      [-0.55, 0.1, -0.3],
      [0.55, 0.92, 0.4],
    ],
  },
  schrank: {
    stand: [
      [-0.62, 1.16],
      [0.62, 1.16],
      [-0.42, 1],
      [0.42, 1],
      [0, 1.1],
    ],
    ways: [
      [0.34, 0.14],
      [-0.34, 0.14],
      [0.2, 0.22],
      [-0.2, 0.22],
      [0.36, 0.4],
      [-0.36, 0.4],
      [0.55, 0.24],
      [-0.55, 0.24],
      [0.1, 0.6],
      [-0.1, 0.6],
    ],
    see: () => places('schrank'),
    box: [
      [-0.62, 0.1, -0.25],
      [0.62, 2, 0.6],
    ],
  },
  regal: {
    stand: [
      [-0.7, 0.9],
      [0.7, 0.9],
      [-0.45, 0.8],
      [0.45, 0.8],
      [0, 0.9],
    ],
    ways: [
      [0.35, 0.2],
      [-0.35, 0.2],
      [0.62, 0.28],
      [-0.62, 0.28],
      [0.12, 0.34],
      [-0.12, 0.34],
      [0.2, 0.55],
      [-0.2, 0.55],
    ],
    see: () => places('regal'),
    box: [
      [-0.55, 0.1, -0.2],
      [0.55, 1.95, 0.25],
    ],
  },
  tisch: {
    stand: [
      [-0.86, 0],
      [0.86, 0],
      [0, 0.86],
      [0, -0.86],
    ],
    ways: [
      [0.6, 0.5],
      [-0.6, 0.5],
      [1.2, 0.5],
      [-1.2, 0.5],
      [2, 0.5],
      [-2, 0.5],
      [2.8, 0.55],
      [0, 0.8],
    ],
    see: () => places('tisch'),
    box: [
      [-0.5, 0.4, -0.5],
      [0.5, 1.25, 0.5],
    ],
  },
  klavier: {
    stand: [STAND],
    ways: [
      [0.95, 0.42],
      [-0.95, 0.42],
      [1.2, 0.4],
      [-1.2, 0.4],
      [0.7, 0.6],
      [-0.7, 0.6],
      [1.4, 0.5],
      [-1.4, 0.5],
    ],
    see: () => [
      [-0.6, 0.72, 0.17],
      [-0.1, 0.72, 0.17],
      [-0.3, 1.02, 0.5],
    ],
    box: [
      [-0.75, 0.6, -0.1],
      [0.5, 1.25, 0.3],
    ],
  },
};
/** From where one looks at somebody who sits. */
const SEATED = [
  [0.5, 0.3],
  [-0.5, 0.3],
  [0.95, 0.3],
  [-0.95, 0.3],
  [0.3, 0.6],
  [-0.3, 0.6],
  [1.4, 0.45],
  [-1.4, 0.45],
];
/** What one sees in the chests of the others. Whoever is not named here has a box in there. */
const INSIDE = {
  bodo: ['plank', 'plank', 'screw', 'screw', 'box'],
  bolle: ['blanket', 'blanket', 'blanket', 'nut'],
  fluffi: ['flax', 'flax', 'paint', 'blanket'],
  funki: ['blanket', 'umbrella', 'box'],
  hugo: Array(8).fill('boot'),
  pixel: Array(6).fill('screw'),
  mimi: ['box'],
  theo: ['blanket', 'boot', 'blanket'],
};
/** Whoever wrote a book has it lying around: on the first of these there is in the house. */
const DESKS = ['regal', 'gaben', 'tisch', 'truhe', 'schrank', 'bett'];
const LANDS = [
  'Dein Finger landet mitten im Meer. Da ist am meisten Platz.',
  'Dein Finger landet in Norwegen. Er wird ein bisschen kalt.',
  'Dein Finger landet auf einer Insel, die niemand kennt. Es ist ein Krümel.',
  'Dein Finger landet genau hier. Weit bist du nicht gekommen.',
  'Dein Finger landet am Südpol. Da steht alles auf dem Kopf, nur der Globus nicht.',
  'Dein Finger landet auf dem Äquator. Er ist dünner, als man denkt.',
  'Dein Finger landet auf der Schraube, die alles zusammenhält. Lieber nicht drehen.',
  'Dein Finger landet auf einem Berg. Von da oben sieht man bestimmt den Fußboden.',
];
/** Pixel's clocks, one after the other: how many minutes they are off, or where they have stopped. */
const CLOCKS = { pixel: [{ off: 23 }, { off: -17 }, { still: 252 }] };

/* ------------------------------------------------------------------ small things that come out for a moment */

const lazily = (make) => {
  let made = null;
  return () => (made ??= make());
};
const canShape = lazily(() =>
  new Kit()
    .add(
      turned(
        [
          [0, 0],
          [0.085, 0],
          [0.095, 0.02],
          [0.085, 0.15],
          [0.05, 0.17],
          [0, 0.17],
        ],
        20,
      ),
      ['#27BFB0', '#178F86'],
    )
    .add(limb([0.07, 0.05, 0], [0.24, 0.17, 0], 0.02, 0.014, 8), ['#27BFB0', '#178F86'])
    .add(ball(0.036, 0.036, 0.036, 10), ['#FFD24A', '#E0A52A'], { p: [0.25, 0.178, 0] })
    .add(ring(0.075, 0.012, 20, 6, Math.PI), ['#FFD24A', '#E0A52A'], { p: [-0.02, 0.14, 0] })
    .geometry(),
);
const dropShape = lazily(() => new Kit().add(ball(0.012, 0.03, 0.012, 6), ['#8FD3F4', '#58B8E0', 0.6]).geometry());
const bubbleShape = lazily(() => new Kit().add(ball(0.05, 0.05, 0.05, 12), ['#FFFFFF', '#D3E8F6', 0.7]).geometry());
const sprite = (shape) => {
  const mesh = new THREE.Mesh(shape(), VEIL);
  mesh.castShadow = false;
  return mesh;
};

/** home: puts looks on the furniture of the own house, also for the builder. */
export function dressOwn(interior, who = ME) {
  interior.wears = (thing) => {
    const player = store.world.players[who] ?? store.me;
    const used = usedAt(thing, player);
    const goods = goodsIn(thing, player);
    if (thing.what === 'regal')
      return {
        state: goods.length ? [0, 1, 2, 3].map((n) => Number(goods.some(([k]) => k === n))).join('') : false,
        goods,
      };
    if (thing.what === 'tisch') return { state: goods.length > 0, goods };
    if (thing.what === 'lampe') return { state: used.off ? 'off' : false };
    if (thing.what === 'pflanze') return { state: used.watered >= store.world.day - 1 ? 'bloom' : false };
    return {};
  };
  return interior;
}

export function furniture(game, chapterOf, { cook, gifts }) {
  const { actors, noise, hud, eye } = game;
  const { you } = actors;
  /** All things of the storey one is on: { thing, one, x, z, r, stop, lead, flat, at }. */
  let spots = [];
  let known = '';
  /** Lids and doors on their way, or open, by the number of the thing: { one, k, to }. */
  const leaves = new Map();
  /** What goes on for a while. */
  const going = new Set();
  /** What somebody has turned, lit or opened in a house that is not their own. */
  const touched = new Set();
  /** What a thing has just said: { id, title, words }. */
  let told = null;
  /** What one is putting things into. */
  let at = null;
  let pile = true;
  /** The book one reads: { who, page }. */
  let book = null;
  /** Only the last thing one wanted is done, once one has got there. */
  let errand = 0;

  const house = () => chapterOf().house;
  const isOwn = () => !house().who;
  /** What a resident has to say about their house. Nothing in one's own, and nothing in that of another child. */
  const resident = () => (content.homes[house().who] ? text(content.homes[house().who]) : null);
  const find = (id) => spots.find(({ thing }) => thing.id === Number(id));
  /** From the frame of a thing into the world. */
  const out = (one, [x, y, z]) => one.mesh.localToWorld(V(x, y, z));
  const facing = (one) => one.mesh.rotation.y + (house().home.lot.turn ?? 0);
  const again = () => chapterOf().redraw();

  /** What a thing at somebody's has to tell, if it has something. Where there is a real bookshelf, the other one is only for presents. */
  const lineOf = ({ what }) => {
    const { home } = house();
    if (!resident()) return null;
    if (what === 'gaben' && home.plan.things.some((one) => one.what === 'regal'))
      return 'Hier kommen Geschenke hin. Noch ist viel Platz.';
    return resident().things?.[ID[what]] ?? null;
  };
  const titleOf = ({ what }) =>
    isOwn() ? THINGS[what].name : `${whose(house().who)} ${what === 'gaben' ? 'Regal' : THINGS[what].name}`;
  function tell(thing, title = titleOf(thing), words = lineOf(thing) ?? '') {
    // At home nobody has to be told what one owns.
    told = words || title !== titleOf(thing) ? { id: thing.id, title, words } : null;
    again();
  }

  /* ---------------------------------------------------------------- what is here */

  function survey() {
    const { home, level, interior } = house();
    const ground = chapterOf().terrain;
    const now = `${level} ${home.plan.things.map(({ id }) => id).join()}`;
    if (now === known) return;
    known = now;
    spots = home.plan.things
      .filter(({ j }) => j === level)
      .map((thing) => {
        const one = interior.things.get(thing.id);
        const { front, r, stop = 0.35, lead = 0, flat = false } = REACH[thing.what];
        const [x, z] = placeOf(thing);
        const turn = ((thing.turn ?? 0) * Math.PI) / 2;
        let place = ground.world(x + Math.sin(turn) * (front ?? 0), z + Math.cos(turn) * (front ?? 0));
        let reach = { r, stop };
        // Where something else stands in front of it, one gets at it from the side.
        if (front && !ground.free(place.x, place.z, 0.12)) [place, reach] = [ground.world(x, z), { r: 1.5, stop: 1 }];
        const [w, d] = sizeOf(thing);
        const tall = clamp(
          (one.mesh.geometry.boundingBox ?? (one.mesh.geometry.computeBoundingBox(), one.mesh.geometry.boundingBox)).max
            .y,
          0.35,
          2.3,
        );
        const middle = ground.world(x, z);
        return {
          thing,
          one,
          ...place,
          ...reach,
          lead,
          flat,
          middle,
          top: tall + 0.12,
          eyes: { x: middle.x, y: ground.y + Math.min(1.2, tall * 0.7), z: middle.z },
          at(p) {
            const q = ground.inHouse(p);
            return (
              p.y > ground.y - 0.05 &&
              p.y < ground.y + tall &&
              Math.abs(q.x - x) < (w * TILE) / 2 &&
              Math.abs(q.z - z) < (d * TILE) / 2
            );
          },
        };
      });
  }
  /** Does somebody sleep on it? */
  const taken = ({ middle }) => {
    const { host, level } = house();
    return Boolean(host?.asleep) && host.level === level && Math.hypot(host.x - middle.x, host.z - middle.z) < 0.2;
  };
  function writes({ thing }) {
    if (!resident()?.book) return false;
    const { things } = house().home.plan;
    const desk = DESKS.map((what) => things.find((one) => one.what === what)).find(Boolean);
    return desk?.id === thing.id;
  }

  /* ---------------------------------------------------------------- what one can do with it */

  const use = (deed, label, icon, more = {}) => ({ act: `use:${deed}`, label, icon, main: true, ...more });
  const WAYS = {
    bett: ({ id }, own) =>
      own
        ? [{ act: `sleep:${id}`, label: 'Schlafen', icon: 'moon', asks: true }, use(`lie:${id}`, 'Hinlegen', 'bed')]
        : [use(`lie:${id}`, 'Probeliegen', 'bed')],
    stuhl: ({ id }) => [use(`sit:${id}`, 'Hinsetzen', 'sit')],
    sofa: ({ id }) => [use(`sit:${id}`, 'Hinsetzen', 'sit')],
    tisch: ({ id }, own) => (own ? [use(`keep:${id}`, 'Tisch decken', 'vase')] : []),
    regal: ({ id }, own) => (own ? [use(`keep:${id}`, 'Regal einräumen', 'shelf')] : []),
    gaben: () => [],
    truhe: (thing, own) => [
      own ? use(`keep:${thing.id}`, 'Truhe öffnen', 'chest') : use(`peep:${thing.id}`, 'Reinschauen', 'chest'),
    ],
    schrank: (thing, own) => [
      own ? use(`keep:${thing.id}`, 'Schrank öffnen', 'wardrobe') : use(`peep:${thing.id}`, 'Reinschauen', 'wardrobe'),
    ],
    herd: (thing, own) => (own ? cook(thing).buttons : [use(`lift:${thing.id}`, 'In den Topf gucken', 'pot')]),
    wanne: ({ id }) => [use(`nudge:${id}`, 'Ente anstupsen', 'duck')],
    klavier: ({ id }) => [use(`play:${id}`, 'Klavier spielen', 'keys')],
    // One may still point at a lamp on the storey one has just left.
    lampe: (thing) => [
      use(`light:${thing.id}`, find(thing.id)?.one.state === 'off' ? 'Licht anmachen' : 'Licht ausmachen', 'lamp'),
    ],
    pflanze: (thing, own) =>
      own && usedAt(thing).watered === store.world.day ? [] : [use(`pour:${thing.id}`, 'Gießen', 'drop')],
    globus: ({ id }) => [use(`spin:${id}`, 'Drehen', 'globe')],
    uhr: ({ id }) => [use(`hour:${id}`, 'Wie spät ist es?', 'clock')],
    teppich: ({ id }) => [use(`roll:${id}`, 'Purzelbaum', 'roll')],
  };
  function offerOf(spot) {
    const { thing } = spot;
    const { who } = house();
    const buttons = [...WAYS[thing.what](thing, !who)];
    if (writes(spot))
      buttons.push({
        act: `use:read:${who}`,
        label: 'Buch lesen',
        icon: 'book',
        main: !buttons.length,
        plain: buttons.length > 1,
      });
    if (told?.id === thing.id) return { title: told.title, words: told.words, buttons, told: true };
    if (thing.what === 'gaben' && gifts().length)
      return {
        title: 'Im Regal stehen Geschenke.',
        words: `${list(rules.sum(...gifts().map((good) => ({ [good]: 1 }))))}.`,
        buttons,
      };
    if (thing.what === 'pflanze' && !buttons.length)
      return { title: 'Frisch gegossen.', words: 'Bis morgen hat sie genug.' };
    // What cannot be used says what it has to say by itself.
    if (who && !WAYS[thing.what](thing, false).length && lineOf(thing))
      return { title: titleOf(thing), words: lineOf(thing), buttons };
    return { buttons };
  }
  function seated(seat) {
    const thing = find(seat.id)?.thing;
    if (!isOwn())
      return {
        title: thing ? titleOf(thing) : '',
        words: (thing && lineOf(thing)) ?? '',
        buttons: [{ act: 'rise', label: 'Aufstehen', icon: 'stand', main: true }],
      };
    if (seat.lie)
      return {
        buttons: [
          { act: `sleep:${seat.id}`, label: 'Schlafen', icon: 'moon', asks: true },
          { act: 'rise', label: 'Aufstehen', icon: 'stand', main: true },
        ],
      };
    return atSeat(seat, { sits: true });
  }

  /* ---------------------------------------------------------------- lids, doors and what goes on for a while */

  function run(step, end = () => {}) {
    going.add({ s: 0, step, end });
  }
  /** Opens a lid or doors, or shuts them. goods: what lies behind them. state: how it looks inside. */
  function swing(one, to, { goods = [], state = true } = {}) {
    const { interior } = house();
    let leaf = leaves.get(one.thing.id);
    if (!leaf) {
      if (!to) return;
      leaf = { one, k: 0 };
      leaves.set(one.thing.id, leaf);
      interior.loosen(one);
      interior.dress(one, { state, goods, still: true });
    }
    if (leaf.to !== to) noise.creak(Boolean(to));
    leaf.to = to;
  }
  function turnLeaf({ one, k }) {
    for (const [name, axis, angle] of LEAVES[one.thing.what]) one.parts[name].rotation[axis] = angle * smooth(k);
  }
  function shutUp(leaf) {
    const { interior } = house();
    leaves.delete(leaf.one.thing.id);
    interior.dress(leaf.one, { ...interior.wears(leaf.one.thing), still: true });
    interior.fasten(leaf.one);
  }

  /** Goes and stands in front of a thing. False if one has gone elsewhere meanwhile, or wants something else by now. */
  async function goTo({ one, middle }, stands) {
    const chapter = chapterOf();
    const { walk, terrain } = chapter;
    const mine = (errand += 1);
    const here = house();
    // The first two are the best, one on each side.
    const [place] = stands
      .map(([x, z], n) => Object.assign(out(one, [x, 0, z]), { rank: Math.floor(n / 2) }))
      .filter(({ x, z }) => terrain.free(x, z, 0.12))
      .sort((a, b) => a.rank - b.rank || a.distanceTo(walk.at) - b.distanceTo(walk.at));
    const far = (p) => Math.hypot(p.x - walk.at.x, p.z - walk.at.z);
    if (place && far(place) > 0.12 && !(await walk.to(place.x, place.z, 0.08))) {
      // Somebody wants to go elsewhere. Or there is something in the way, and then one does it from here.
      if (walk.goal || game.keys.size || far(middle) > 1.8) return false;
    }
    if (mine !== errand || house() !== here || (chapter.busy && chapter.busy !== 'panel')) return false;
    walk.turnTo = Math.atan2(middle.x - walk.at.x, middle.z - walk.at.z);
    return true;
  }
  /** Holds the camera where one sees best what one does there. child: whoever does it is to be seen as well. */
  function watch({ one }, { ways, see, box }, { child = true } = {}) {
    const { home } = house();
    const { x, y, z } = you.at.clone();
    const tall = you.figure.height;
    const [[x0, y0, z0], [x1, y1, z1]] = box;
    const corners = [x0, x1].flatMap((u) =>
      [y0, y1].flatMap((v) => [z0, z1].map((w) => out(one, [u, v, w]).toArray())),
    );
    const head = child
      ? [0, 1, 2, 3].flatMap((n) =>
          [tall - 0.02, tall - 0.5].map((up) => [
            x + 0.27 * Math.sin(n * 1.571),
            y + up,
            z + 0.27 * Math.cos(n * 1.571),
          ]),
        )
      : [];
    const middle = out(one, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
    const front = facing(one);
    const points = see().map((p) => out(one, p));
    const brow = child ? V(x, y + tall - 0.34, z) : null;
    const look = (side, tilt) => {
      const [w, h] = game.stage.size;
      const flat = h < 520;
      eye.show([...corners, ...head], middle, {
        yaw: front + side,
        pitch: tilt,
        margins: [flat ? 14 : w < 700 ? 66 : 80, flat ? 18 : 30, 24],
        nearest: 2,
        pace: 3.4,
      });
    };
    let best = null;
    let free = '';
    return () => {
      const now = [...game.stage.size, ...game.covered()].map(Math.round).join();
      if (now !== free) best = vantage(game, home, { ways, look, own: one.mesh, points, brow });
      free = now;
      look(best.side, best.tilt);
    };
  }

  /* ---------------------------------------------------------------- each of them */

  const DEEDS = {
    /** Opens what keeps goods, in the own house. */
    async keep(id) {
      const spot = find(id);
      if (!spot || at) return;
      const { one, thing } = spot;
      if (!(await goTo(spot, VIEWS[thing.what].stand))) return;
      const chapter = chapterOf();
      const panel = () => keepPanel(thing, { pile });
      const { turnTo } = chapter.walk;
      at = { spot, panel };
      if (LEAVES[thing.what]) swing(one, 1, { goods: goodsIn(thing) });
      chapter.open(panel);
      chapter.walk.turnTo = turnTo;
      game.stageTalk(watch(spot, VIEWS[thing.what]));
    },
    put(good) {
      if (!at) return;
      const { thing } = at.spot;
      const { single } = rules.furnitureOf(ID[thing.what]);
      const count = single || !pile ? 1 : (store.reach[good] ?? 1);
      const outcome = chapterOf().attempt({ do: 'stash', at: rules.addressOf(thing), good, count }, noise.put);
      if (outcome.ok) hud.pop({ [good]: count }, over(at.spot), { out: true });
    },
    take(place) {
      if (!at) return;
      const { thing } = at.spot;
      const there = usedAt(thing).holds?.[place];
      if (!there) return;
      const { good } = there;
      const outcome = chapterOf().attempt(
        { do: 'fetch', at: rules.addressOf(thing), place: Number(place), count: pile ? there.count : 1 },
        noise.pick,
      );
      if (outcome.ok) hud.tally({ [good]: 1 });
    },
    pile(all) {
      pile = all === 'all';
      if (at) chapterOf().open(at.panel);
    },
    /** Looks into a chest or a wardrobe of somebody else. */
    async peep(id) {
      const spot = find(id);
      const { one, thing } = spot;
      if (!(await goTo(spot, VIEWS[thing.what].stand))) return;
      const { who } = house();
      const { play, walk } = chapterOf();
      const { turnTo } = walk;
      touched.add(one);
      await play(watch(spot, VIEWS[thing.what]), async ({ next, show }) => {
        walk.turnTo = turnTo;
        if (thing.what === 'schrank') swing(one, 1, { state: 'dressed' });
        else {
          const child = store.world.players[who];
          const goods = child ? goodsIn(thing, child) : (INSIDE[who] ?? ['box']).map((good, n) => [n, good]);
          swing(one, 1, { goods });
        }
        if (!(await next(0.6, ['stop']))) {
          show(
            card({
              title: titleOf(thing),
              words: lineOf(thing) ?? (resident() ? '' : 'Gucken ist erlaubt. Nehmen nicht.'),
              buttons: [{ act: 'stop', label: 'Zumachen', icon: WAYS[thing.what](thing, false)[0].icon, main: true }],
            }),
          );
          await next(60, ['stop', 'tap', 'keys']);
        }
        swing(one, 0);
      });
    },
    sit(id) {
      const { one, thing } = find(id);
      const { walk } = chapterOf();
      const [seat] = SEATS[thing.what]
        .map((p) => out(one, p))
        .sort((a, b) => a.distanceTo(walk.at) - b.distanceTo(walk.at));
      noise.pick();
      errand += 1;
      walk.sit({ key: `${id}`, id: thing.id, x: seat.x, y: seat.y, z: seat.z, face: facing(one) });
    },
    lie(id) {
      noise.pick();
      errand += 1;
      lieDown(find(id));
    },
    async lift(id) {
      const spot = find(id);
      if (
        !(await goTo(spot, [
          [0, 0.72],
          [-0.7, 0.4],
          [0.7, 0.4],
        ]))
      )
        return;
      noise.lid();
      you.peer(1.6);
      run(
        (s) => s < 0.4,
        () => {
          noise.bubble();
          hud.word('Blubb', out(spot.one, [-0.2, 1.1, 0]));
        },
      );
      tell(spot.thing);
    },
    /** The duck rocks, turns around once and has something to say about it. */
    nudge(id) {
      const spot = find(id);
      const { one, thing } = spot;
      if (one.nudged) return;
      one.nudged = true;
      const { interior } = house();
      const { duck } = interior.loosen(one);
      const rest = duck.position.clone();
      noise.plop(1);
      noise.quack();
      hud.word('Quak!', out(one, [0.2, 0.95, 0.06]));
      const foam = [0, 1, 2, 3, 4, 5].map((n) => {
        const mesh = sprite(bubbleShape);
        one.mesh.add(mesh);
        return {
          mesh,
          from: [-0.45 + n * 0.17, 0.62, ((n * 7) % 5) * 0.09 - 0.18],
          wait: n * 0.18,
          size: 0.6 + ((n * 3) % 4) * 0.25,
        };
      });
      run(
        (s) => {
          const k = Math.min(1, s / 3.2);
          duck.rotation.set(0, smooth(k) * TAU, 0.5 * Math.exp(-1.5 * s) * Math.sin(s * 9) * (1 - k));
          duck.position.y = rest.y + 0.035 * Math.abs(Math.sin(s * 5)) * (1 - k);
          for (const {
            mesh,
            from: [x, y, z],
            wait,
            size,
          } of foam) {
            const up = clamp((s - wait) / 1.9, 0, 1);
            mesh.visible = up > 0 && up < 1;
            mesh.position.set(x + 0.05 * Math.sin(s * 3 + wait * 9), y + up * 0.8, z);
            mesh.scale.setScalar(Math.max(0.01, size * Math.min(1, up * 5) * (up > 0.93 ? 1.3 : 1)));
          }
          return k < 1;
        },
        () => {
          duck.position.copy(rest);
          duck.rotation.set(0, 0, 0);
          for (const { mesh } of foam) mesh.removeFromParent();
          one.nudged = false;
          interior.fasten(one);
        },
      );
      tell(thing);
    },
    async play(id) {
      const spot = find(id);
      if (!(await goTo(spot, VIEWS.klavier.stand))) return;
      const chapter = chapterOf();
      const { host, level } = house();
      const { season } = rules.skyOver(content, store.world, store.me.at);
      const { turnTo } = chapter.walk;
      told = null;
      const done = atPiano(game, chapter, {
        one: spot.one,
        season: content.feasts.find((feast) => feast.season === season).id,
        look: watch(spot, VIEWS.klavier),
        cheer: () => host && !host.asleep && host.level === level && host.actor.hop(2),
      });
      chapter.walk.turnTo = turnTo;
      await done;
      chapter.walk.turnTo = null;
      tell(spot.thing);
    },
    light(id) {
      const { one, thing } = find(id);
      reachOut(0.45);
      noise.click();
      if (isOwn()) chapterOf().attempt({ do: 'flip', at: rules.addressOf(thing) });
      else {
        touched.add(one);
        house().interior.dress(one, { state: one.state === 'off' ? false : 'off' });
        tell(thing);
      }
      again();
    },
    async pour(id) {
      const spot = find(id);
      const { one, thing } = spot;
      if (one.poured) return;
      one.poured = true;
      const { walk } = chapterOf();
      walk.turnTo = Math.atan2(spot.middle.x - walk.at.x, spot.middle.z - walk.at.z);
      const can = sprite(canShape);
      can.castShadow = true;
      const side = one.mesh.worldToLocal(walk.at.clone()).setY(0).setLength(0.34);
      one.mesh.add(can);
      const drops = Array.from({ length: 14 }, (_, n) => {
        const mesh = sprite(dropShape);
        one.mesh.add(mesh);
        return { mesh, wait: 0.35 + n * 0.05, x: Math.sin(n * 2.4) * 0.05, z: Math.cos(n * 2.4) * 0.05 };
      });
      reachOut(1.3);
      noise.water();
      let done = false;
      run(
        (s) => {
          const k = Math.min(1, s / 0.3) * Math.min(1, Math.max(0, (1.35 - s) / 0.25));
          can.scale.setScalar(Math.max(0.01, k));
          can.position.set(side.x * 1.15, 0.98 + 0.04 * Math.sin(s * 5), side.z * 1.15);
          // The spout points at the pot.
          can.rotation.set(0, Math.atan2(side.z, -side.x), -0.75 * smooth(clamp((s - 0.15) / 0.3, 0, 1)));
          for (const { mesh, wait, x, z } of drops) {
            const fall = clamp((s - wait) / 0.34, 0, 1);
            mesh.visible = fall > 0 && fall < 1;
            mesh.position.set(
              side.x * (0.34 - fall * 0.2) + x,
              0.92 - 0.55 * fall * fall,
              side.z * (0.34 - fall * 0.2) + z,
            );
          }
          if (s > 0.95 && !done) {
            done = true;
            if (isOwn()) chapterOf().attempt({ do: 'tend', at: rules.addressOf(thing) }, noise.grow);
            else {
              touched.add(one);
              house().interior.dress(one, { state: 'bloom' });
              noise.grow();
              tell(thing);
            }
          }
          return s < 1.35;
        },
        () => {
          can.removeFromParent();
          for (const { mesh } of drops) mesh.removeFromParent();
          one.poured = false;
        },
      );
    },
    spin(id) {
      const { one, thing } = find(id);
      const { interior } = house();
      const { ball: earth } = interior.loosen(one);
      touched.add(one);
      reachOut(0.4);
      noise.whirl();
      told = null;
      const before = one.whirl;
      one.whirl = 11;
      if (before > 0.4) return;
      run(
        (s, dt) => {
          earth.rotation.y += one.whirl * dt;
          one.whirl *= Math.exp(-1.7 * dt);
          return one.whirl > 0.35;
        },
        () => {
          one.whirl = 0;
          const { here } = chapterOf();
          if (here?.id !== `thing ${thing.id}`) return;
          noise.tick();
          reachOut(0.5);
          tell(thing, '', lineOf(thing) ?? LANDS[Math.floor(Math.random() * LANDS.length)]);
        },
      );
    },
    /** The clock strikes, and one reads what it says. */
    hour(id) {
      const { thing } = find(id);
      const minutes = minutesOf(thing);
      const hours = Math.round(minutes / 60) % 12 || 12;
      if (noise.striking > performance.now()) return;
      noise.striking = performance.now() + hours * 620;
      for (let n = 0; n < hours; n += 1) noise.strike(n);
      const says = clockWords(minutes);
      tell(thing, isOwn() ? `Es ist ${says}.` : `${titleOf(thing)}: ${says}.`, lineOf(thing) ?? '');
    },
    /** Head over heels along the rug, whichever way there is room. */
    async roll(id) {
      const spot = find(id);
      const { one, thing } = spot;
      const chapter = chapterOf();
      const { walk, terrain } = chapter;
      const FAR = 1.05;
      const starts = [
        [-0.62, 0, Math.PI / 2],
        [0.62, 0, -Math.PI / 2],
        [0, -0.45, 0],
        [0, 0.45, Math.PI],
      ]
        .map(([x, z, turn]) => {
          const from = out(one, [x, 0, z]);
          const way = turn + facing(one);
          const to = V(from.x + Math.sin(way) * FAR, 0, from.z + Math.cos(way) * FAR);
          const free = [0, 0.25, 0.5, 0.75, 1].every((k) =>
            terrain.free(from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k, 0.16),
          );
          return { from, way, free, cost: from.distanceTo(walk.at) };
        })
        .filter(({ free }) => free)
        .sort((a, b) => a.cost - b.cost);
      const mine = (errand += 1);
      const [start] = starts;
      if (start && start.cost > 0.15 && !(await walk.to(start.from.x, start.from.z, 0.1))) return;
      if (mine !== errand || chapter.busy) return;
      const way = start?.way ?? you.turn;
      await chapter.scene(null, async () => {
        walk.turnTo = way;
        await game.wait(0.32);
        noise.tumble();
        you.roll();
        const from = walk.at.clone();
        run((s) => {
          const k = smooth(clamp(s / 0.9, 0, 1));
          if (start) walk.at.set(from.x + Math.sin(way) * FAR * k, walk.at.y, from.z + Math.cos(way) * FAR * k);
          return s < 0.9;
        });
        await game.wait(0.95);
        you.feel('happy', 2);
        you.wave(0.9);
        await game.wait(0.5);
        walk.turnTo = null;
      });
      tell(thing);
    },
    read(who) {
      book = { who, page: 0 };
      noise.page();
      chapterOf().open(() => bookPanel(book.who, book.page));
    },
    leaf(way) {
      if (!book) return;
      const { who } = book;
      const { title, pages } = text(content.homes[who]).book;
      book.page += way === 'back' ? -1 : 1;
      noise.page();
      if (book.page < pages.length) {
        chapterOf().open(() => bookPanel(book.who, book.page));
        return;
      }
      // The card goes first, because it is drawn anew with every deed.
      if (at) chapterOf().open(at.panel);
      else chapterOf().shut();
      book = null;
      const fresh = !store.me.read.includes(who);
      if (fresh && chapterOf().attempt({ do: 'read', who }).ok) {
        noise.star();
        game.hint(
          hasShelf()
            ? `„${title}“ steht jetzt auch in deinem Bücherregal.`
            : `„${title}“ kommt in dein Bücherregal, sobald du eins hast.`,
          6,
        );
      }
    },
  };
  const hasShelf = () => rules.unpack(store.me.house).things.some(({ what }) => what === 'shelf');
  const over = ({ one }) => out(one, [0, 1.3, 0.2]);
  /** The arm goes out for a moment. */
  function reachOut(seconds) {
    you.give = 1;
    run(
      (s) => s < seconds,
      () => (you.give = 0),
    );
  }
  /** Lies down on a bed, and pulls the blanket up. */
  function lieDown({ one, thing }) {
    const { walk } = chapterOf();
    const { x, y, z, hill } = inBed(you, thing);
    const feet = out(one, [x, y, z]);
    hill.visible = false;
    one.mesh.add(hill);
    walk.sit({
      key: `${thing.id}`,
      id: thing.id,
      x: feet.x,
      y: feet.y,
      z: feet.z,
      face: facing(one),
      lie: true,
      settles(k) {
        hill.visible = k > 0.7;
        hill.scale.set(1, Math.max(0.05, smooth(clamp((k - 0.7) / 0.3, 0, 1))), 1);
        if (k) return;
        hill.removeFromParent();
        hill.geometry.dispose();
      },
    });
  }
  /** What is odd about a clock, if anything: see CLOCKS. */
  function oddity({ id }) {
    const { who, home } = house();
    return CLOCKS[who]?.[home.plan.things.filter(({ what }) => what === 'uhr').findIndex((one) => one.id === id)] ?? {};
  }
  /** What a clock says, in minutes since midnight. */
  function minutesOf(thing) {
    const { off = 0, still = game.weather.shown + off } = oddity(thing);
    return still;
  }

  /** These look for the best place by themselves. For everything else one has to go there first. */
  const leads = (deed) => /^use:(keep|peep|play|lift|roll):/.test(deed);
  return {
    /** Everything here, as onfoot.js wants it. */
    *things() {
      survey();
      const { walk } = chapterOf();
      const seat = walk.chair && !walk.chair.up ? walk.chair.seat : null;
      if (seat)
        yield {
          id: `seated ${seat.key}`,
          x: walk.at.x,
          z: walk.at.z,
          r: 2,
          lead: 9,
          flat: true,
          top: seat.lie ? 1.1 : 1.55,
          offer: () => seated(seat),
        };
      for (const spot of spots) {
        const { thing, middle, x, z, r, stop, lead, flat, eyes, top } = spot;
        if (seat?.id === thing.id || taken(spot)) continue;
        // What one looks at goes before what one has in the back.
        const way = Math.atan2(middle.x - walk.at.x, middle.z - walk.at.z) - you.turn;
        // And what has just said something keeps the word for as long as one is there.
        const on = told?.id === thing.id ? 0.5 : 0;
        yield {
          id: `thing ${thing.id}`,
          x,
          z,
          r,
          stop,
          lead: lead + on + 0.22 * Math.cos(way),
          flat,
          look: flat ? null : eyes,
          at: spot.at,
          body: { ...middle, r: 0.5, tall: top },
          goes: leads,
          near: NEAR,
          offer: () => offerOf(spot),
        };
      }
    },
    get sits() {
      return Boolean(chapterOf().walk.chair);
    },
    get hasBed() {
      return house().home.plan.things.some(({ what }) => what === 'bett');
    },
    /** The world has changed, or one is somewhere else. */
    refresh() {
      const { interior } = house();
      known = '';
      if (resident()) return;
      const player = store.world.players[house().who] ?? store.me;
      for (const one of interior.things.values()) {
        const leaf = leaves.get(one.thing.id);
        interior.dress(one, leaf ? { state: true, goods: goodsIn(one.thing, player) } : interior.wears(one.thing));
      }
    },
    move(t, dt) {
      const chapter = chapterOf();
      const { interior } = house();
      const busy = chapter.busy === 'panel';
      if (at && !busy) {
        swing(at.spot.one, 0);
        chapter.walk.turnTo = null;
        at = null;
      }
      if (book && !busy) book = null;
      if (told && chapter.busy === null && chapter.here && chapter.here.id !== `thing ${told.id}`) told = null;
      for (const leaf of [...leaves.values()]) {
        leaf.k = clamp(leaf.k + (leaf.to ? dt : -dt) * 2.1, 0, 1);
        turnLeaf(leaf);
        if (!leaf.to && !leaf.k) shutUp(leaf);
      }
      for (const one of [...going]) {
        one.s += dt;
        if (one.step(one.s, dt) !== false) continue;
        going.delete(one);
        one.end();
      }
      interior.clocks(t, (thing) => [minutesOf(thing), Boolean(oddity(thing).still)]);
    },
    /** Everything is as it was. */
    leave() {
      errand += 1;
      for (const one of going) one.end();
      going.clear();
      for (const leaf of [...leaves.values()]) shutUp(leaf);
      const { interior } = house();
      for (const one of touched) {
        interior.dress(one, { ...interior.wears(one.thing), still: true });
        interior.fasten(one);
      }
      touched.clear();
      Object.assign(you, { give: 0, keys: 0 });
      [told, at, book, known, spots] = [null, null, null, '', []];
    },
    /** Goes to bed, if one is named, and gives back what puts the child where it gets up. */
    async toBed(id) {
      const { walk } = chapterOf();
      const spot = id === undefined ? null : find(id);
      if (!spot) return;
      if (!walk.chair) lieDown(spot);
      while (walk.chair && walk.chair.k < 1) await game.wait(0.05);
      you.feel('asleep', 8);
      await game.wait(0.8);
    },
    /** Looks at whoever sits, from the front. */
    beside(seat) {
      const spot = find(seat.id);
      const { one } = spot;
      const [x, y, z] = one.mesh.worldToLocal(V(seat.x, seat.y, seat.z)).toArray();
      const tall = you.figure.height - 42 * UNIT;
      return watch(
        spot,
        {
          ways: SEATED,
          see: () => [
            [x, y + tall - 0.3, z + 0.1],
            [x, y + 0.25, z + 0.1],
          ],
          box: [
            [x - 0.45, y - 0.4, z - 0.3],
            [x + 0.45, y + tall, z + 0.5],
          ],
        },
        { child: false },
      );
    },
    DO: { use: (deed, ...rest) => DEEDS[deed]?.(...rest) },
  };
}
