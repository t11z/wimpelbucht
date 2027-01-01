/*
 * What one does at Hugo's table: one looks at his sea charts, throws stars into the jars beside them and takes them out
 * again. Once a jar is full everybody who is near sees it, and a little later its pack is there. ashore.js takes this as a
 * part of what only the bay has.
 */
import * as THREE from 'three';
import { clamp, towards, wrap } from '../actors.js';
import { PLACES } from '../land.js';
import { escaped } from '../voyage/bench.js';
import { chartImage } from './chartsheet.js';
import { chartTable, FRONT, flyingStar } from './charttable.js';
import { head } from './panels.js';
import { bought, isOpen, look, offered, onTable, saversOf } from './saving.js';
import { ME, store } from './store.js';
import { giverOf, join, nameOf, stars } from './words.js';

/** Whoever looks at the charts stands beside the table, and not in front of them. In the frame of the table. */
const SIDES = [
  [1.32, 0.52],
  [-1.36, 0.74],
];
/** So near one sees a star fly, and sees the jar when it is full. Metres. */
const [FLIES, CHEERS] = [40, 9];
/** What flies around when a jar is full. */
const PARTY = [
  ['#FFE27A', '#F8BF3C'],
  ['#F7A6C4', '#E07FA6'],
  ['#8EDDD2', '#5CBFB3'],
];
const GLINT = ['#FFF3C4', '#FFD24A', 0, -2];

/* ------------------------------------------------------------------ the card */

/** The same said to somebody who plays alone, and to several of them. */
const said = (one, many) => (Object.keys(store.world.players).length > 1 ? many : one);
const hugo = (words) => `<p class="gigi"><b>Hugo</b> ${words}</p>`;
const ofStars = (n) => `von ${n === 1 ? 'einem Stern' : `${n} Sternen`}`;

const GEM = 'm12 2.8 2.7 6.2 6.7.6-5.1 4.4 1.5 6.6-5.8-3.5-5.8 3.5 1.5-6.6-5.1-4.4 6.7-.6Z';
/** More than so many are too small to be told apart in the picture. In a jar that takes more, one of them stands for several. */
const MOST = 30;
/** How many of them lie side by side, so that each is as big as it can be, and how much room that leaves it. */
const beside = (many) =>
  [1, 2, 3, 4, 5, 6]
    .map((side) => [Math.min(45 / side, 41 / Math.ceil(many / side)), side])
    .reduce((a, b) => (b[0] > a[0] ? b : a));
/** The jar, as full as it is. Whoever counts the stars in it gets as many as there are. */
function jar({ stars: count, price }) {
  const many = Math.min(price, MOST);
  const part = Math.round((count / price) * many);
  const shown = count && (count < price ? Math.min(many - 1, Math.max(1, part)) : many);
  const [room, side] = beside(many);
  const r = Math.min(13, room * 0.59);
  const up = Math.min(r * 1.9, (40 - r * 2) / Math.max(1, Math.ceil(many / side) - 1));
  const all = Array.from({ length: shown }, (_, n) => {
    const [row, k] = [Math.floor(n / side), n % side];
    const x = 39 + (k - (side - 1) / 2) * (45 / side) + (row % 2 ? 1 : -1);
    const y = 68.6 - r - row * up - (k % 2) * r * 0.3;
    return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(n * 47) % 72}) scale(${(r / 9.7).toFixed(2)}) translate(-12 -12.5)" d="${GEM}"/>`;
  });
  const glass = 'd="M21 19v5c-6 2-9 5-9 11v27q0 9 9 9h36q9 0 9-9V35c0-6-3-9-9-11v-5Z"/>';
  return `<svg class="jar" viewBox="0 0 78 78" role="img" aria-label="${count} ${ofStars(price)} im Glas"><path class="inside" ${glass}<path class="shine" d="M19 38v18"/><g fill="#FFD24A" stroke="#C88A14" stroke-width="1.7" stroke-linejoin="round">${all.join('')}</g><path class="glass" ${glass}<path d="M18.500 11h41q2.500 0 2.500 2.500v4q0 2.500-2.500 2.500h-41q-2.500 0-2.500-2.500v-4q0-2.500 2.500-2.500Z" fill="#4F5FCC"/></svg>`;
}
/** A chart that is still rolled up. */
const ROLL =
  '<svg class="jar" viewBox="0 0 78 78" aria-hidden="true"><path d="M15 28h50q6 0 6 11t-6 11H15Z" fill="#FBF0D9" stroke="#8C6A3A" stroke-width="2.500" stroke-linejoin="round"/><ellipse cx="15" cy="39" rx="6" ry="11" fill="#EAD9B4" stroke="#8C6A3A" stroke-width="2.500"/><path d="M15 34q3 0 3 5t-3 5" fill="none" stroke="#8C6A3A" stroke-width="2" stroke-linecap="round"/><path d="M36 27h9v24h-9Z" fill="#E0527B" stroke="#8E2440" stroke-width="2" stroke-linejoin="round"/><path d="m40 51-5 11m7-11 4 11" fill="none" stroke="#BC3A60" stroke-width="3" stroke-linecap="round"/></svg>';

/** Who has thrown in how much, as long as there is anybody else who could have. */
function shares(id) {
  const all = saversOf(id).map(([who, n]) => `${n} von ${who === ME ? 'dir' : escaped(nameOf(who))}`);
  return all.length && said(false, true) ? ` Bis jetzt ${join(all)}.` : '';
}
/** What one can save up for. */
function offer(one) {
  const { id, name, about, price, stars: count, late } = one;
  if (late)
    return `<li class="notice">${ROLL}<span><b>${escaped(name)}</b><span>${escaped(about)}</span><span>Die Karte klemmt noch: Für diese Insel braucht die Bucht ein Update. Sag es der Person, die sie eingerichtet hat.</span></span></li>`;
  const { stars: have } = store.me;
  const mine = saversOf(id).some(([who]) => who === ME);
  const ways = [
    `<button type="button" class="main-button" data-do="pool:${id}:1"${have ? '' : ' aria-disabled="true"'}>${have ? 'Stern hineinwerfen' : 'Kein Stern dabei'}</button>`,
    // They stay where they are, so that nobody who presses one of them often suddenly presses another.
    price < 5 ? '' : button(`pool:${id}:5`, 'Gleich fünf', have < 5 || price - count < 5),
    count ? button(`pool:${id}:-1`, 'Einen herausnehmen', !mine) : '',
  ];
  return `<li class="notice">${jar(one)}<span><b>${escaped(name)} <em>${count} ${ofStars(price)}</em></b><span>${escaped(about)}${shares(id)}</span><span class="settle">${ways.join('')}</span></span></li>`;
}
const button = (act, label, off = false) =>
  `<button type="button" class="act-button" data-do="${act}"${off ? ' disabled' : ''}>${label}</button>`;
/** By whom a chart is, as it says on its rim. */
const names = (id) => saversOf(id).map(([who]) => giverOf(who));
/** A chart that belongs to the household, small enough for a list. */
function own({ id, name }) {
  const by = names(id).map(escaped);
  return `<li class="notice is-done"><button type="button" class="thumb" data-do="chart:${id}" aria-label="${escaped(name)} ansehen">${chartImage({ id, name, saved: names(id) })}</button><span><b>${escaped(name)}</b><span>${by.length ? `Zusammengespart von ${join(by)}.` : 'Bezahlt ist bezahlt.'}</span></span></li>`;
}

const VIEW = 'charts';
/** Everything on the table, and the charts one has got already. */
function panel() {
  const open = offered().filter(({ paid }) => !paid);
  const has = bought();
  const saves = open.some(({ late }) => !late);
  const lead = said('Ist ein Glas voll, gehört die Karte dir.', 'Ist ein Glas voll, gehört die Karte euch allen.');
  const nearly = open.some(({ stars: count, price, late }) => !late && count < price && count >= price * 0.7);
  const words = !open.length
    ? 'Erstens: ausverkauft. Zweitens: Den Tisch behalte ich. Ich behalte alles.'
    : open.every(({ late }) => late)
      ? 'Erstens: Ich habe daran gezogen. Zweitens: Ich habe daran gedreht. Drittens hat Bodo daran gezogen.'
      : !store.me.stars
        ? 'Erstens: Leere Taschen sind die ordentlichsten. Zweitens: Auf dem Meer treiben Sterne. Drittens: Ich habe sie gezählt.'
        : nearly
          ? 'Erstens: Es fehlt nicht mehr viel. Zweitens: Ich habe dreimal nachgezählt. Drittens: viermal.'
          : open.some(({ stars: count }) => count)
            ? `Erstens ist das ${said('dein', 'euer')} Glas. Zweitens zähle ich jeden Abend nach. Drittens nur aus Spaß.`
            : 'Erstens: Ich war selbst noch nicht dort. Zweitens: Deshalb das Fragezeichen.';
  return {
    view: VIEW,
    body: `${head('Hugos Seekarten', saves ? lead : '')}${open.length ? `<ul class="notices">${open.map(offer).join('')}</ul>` : ''}${has.length ? `<h3>${said('Deine Karten', 'Eure Karten')}</h3><ul class="notices">${has.map(own).join('')}</ul>` : ''}${hugo(words)}`,
    foot: saves ? `<p>Du hast ${store.me.stars ? stars(store.me.stars) : 'gerade keinen Stern'}.</p>` : '',
  };
}
/** One of the own charts, as large as the card is wide. */
function paper(id) {
  const one = bought().find((chart) => chart.id === id);
  if (!one) return panel();
  const { name } = one;
  const by = names(id);
  const wet = !store.world.packs.includes(id);
  const alt = `Seekarte: ${name}${by.length ? `, zusammengespart von ${join(by)}` : ''}`;
  const lead = wet
    ? said('Das Glas ist voll, und die Karte gehört dir.', 'Das Glas ist voll, und die Karte gehört euch allen.')
    : 'Die Insel liegt auf deiner Seekarte. Am Steg wartet dein Boot.';
  const words = wet
    ? 'Erstens: Glückwunsch. Zweitens: Die Tinte ist noch feucht. Drittens: Bitte noch nicht zusammenrollen.'
    : `Erstens: Sie ist trocken. Zweitens: Was das Fragezeichen war, ${said('erzählst du', 'erzählt ihr')} mir hinterher.`;
  return {
    view: `${VIEW} ${id}`,
    body: `${head(escaped(name), lead)}${chartImage({ id, name, saved: by }, escaped(alt))}${hugo(words)}<div class="acts">${button('charts', 'Alle Karten')}</div>`,
  };
}

/* ------------------------------------------------------------------ at the table */

/** chapter(): the chapter on the bay. */
export function charting(game, chapter) {
  const { eye, noise } = game;
  const { you } = game.actors;
  const { charts: place } = PLACES;
  let table = null;
  /** How many stars are still on their way into a jar. */
  const air = new Map();
  /** How many handfuls each of the others is just throwing in or taking out. */
  const reaching = new Map();
  /** Whose jar has been full while this page was open. */
  const cheered = new Set();

  const away = (one) => Math.hypot(one.at.x - place.x, one.at.z - place.z);
  function fill(id) {
    const one = onTable().find((chart) => chart.id === id);
    if (one && !one.late) table.fill(id, one.stars - (air.get(id) ?? 0));
  }
  function refresh() {
    if (!isOpen()) return;
    if (!table) {
      table = chartTable();
      game.shore.land.add(table.group);
      chapter().terrain.put('charts', table.solid);
    }
    const all = onTable();
    table.show(all.map(({ id, name, price, late }) => ({ id, name, price, late })));
    for (const { id } of all) fill(id);
  }

  /** From where one looks at it: a little from the other side, so that one sees more than the back of the child's head. */
  function yaw() {
    const across = (you.at.x - place.x) * Math.cos(place.turn) - (you.at.z - place.z) * Math.sin(place.turn);
    return place.turn - 0.32 * clamp(across, -1, 1);
  }
  /** Looks at the whole table, or at one of the charts on it, and at whoever stands beside it. */
  function before(id = null) {
    const [w, h] = game.stage.size;
    const { x, y, z } = you.at;
    const from = yaw();
    const child = [-0.42, 0.42].flatMap((s) =>
      [0.45, you.figure.height + 0.1].map((up) => [x + s * Math.cos(from), y + up, z - s * Math.sin(from)]),
    );
    const at = new THREE.Vector3(place.x, table.group.position.y + 0.8, place.z);
    eye.show([...table.corners(id), ...child], at, {
      yaw: from,
      pitch: 0.3,
      margins: h < 520 ? [64, 14, 20] : [96, w < 700 ? 14 : 40, 60],
      nearest: 2.6,
      pace: 2.6,
    });
  }
  /** Steps to the side of the table that is nearer, or where nobody else of the household stands. Says whether one got there. */
  async function aside() {
    const { walk } = chapter();
    const others = [...(game.household?.others?.all.values() ?? [])].flatMap(({ actor }) => (actor ? [actor.at] : []));
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const [spot] = SIDES.map(([u, v]) => table.at(u, v)).sort(
      (a, b) =>
        far(a, walk.at) +
        (others.some((one) => far(a, one) < 0.8) ? 9 : 0) -
        far(b, walk.at) -
        (others.some((one) => far(b, one) < 0.8) ? 9 : 0),
    );
    return far(spot, walk.at) < 0.4 || walk.to(spot.x, spot.z, 0.1);
  }
  /** Opens a card, and one looks at the table meanwhile. */
  function show(make, id = null) {
    const walks = chapter();
    walks.open(make);
    walks.walk.turnTo = towards(you.at, place);
    game.stageTalk(() => before(id));
  }

  /** One of the others holds a hand out for as long as something flies. The own one does so by itself (flights.js). */
  function reach(by, more) {
    if (by === ME) return;
    const now = (reaching.get(by) ?? 0) + more;
    reaching.set(by, now);
    const who = game.household.others.actorOf(by);
    if (who) who.give = now ? 1 : 0;
  }
  /** Somebody has thrown stars into a jar, or has taken some out again. They fly, and only then they are there. */
  function flies(id, count, by) {
    const who = by === ME ? you : game.household?.others?.actorOf(by);
    const walks = chapter();
    if (game.chapter !== walks || !who || away(who) > 6 || away(you) > FLIES) return Promise.resolve();
    const [hand, mouth] = [() => who.palm(), () => table.mouth(id)];
    const many = Math.abs(count);
    let left = many;
    const lands = (n) => {
      left -= n;
      if (count > 0) air.set(id, air.get(id) - n);
      fill(id);
    };
    if (count > 0) air.set(id, (air.get(id) ?? 0) + many);
    fill(id);
    reach(by, 1);
    return walks.flights
      .send(
        Array.from({ length: many }, () => ({ thing: flyingStar(), big: 1 })),
        ...(count > 0 ? [hand, mouth] : [mouth, hand]),
        {
          mine: by === ME,
          wait: 0.12,
          long: 0.62,
          high: 0.5,
          each() {
            lands(1);
            if (count < 0) {
              if (by === ME) noise.tick();
              return;
            }
            const { stars: all, price } = onTable().find((chart) => chart.id === id) ?? { stars: 1, price: 1 };
            noise.clink((all - air.get(id)) / price);
            walks.reaper.flurry.burst('spark', mouth(), { tone: GLINT, many: 5, wide: 0.05, up: 0.9, out: 0.5 });
          },
        },
      )
      .then(() => {
        // Whoever leaves meanwhile does not see the rest of them land, but they do.
        lands(left);
        reach(by, -1);
      });
  }
  /** A jar is full. Whoever is near is there when it happens, and everybody else reads about it. */
  async function full(id) {
    if (cheered.has(id)) return;
    cheered.add(id);
    const walks = chapter();
    const reads = walks.busy === 'panel' && game.bench.view?.startsWith(VIEW);
    if (game.chapter !== walks || away(you) > CHEERS || (walks.busy && !reads) || walks.walk.chair) {
      const { name } = bought().find((chart) => chart.id === id);
      game.hint(`Hugos Glas ist voll. Die Karte „${name}“ gehört jetzt ${said('dir', 'euch allen')}.`, 7);
      return;
    }
    await walks.scene(
      () => before(id),
      async () => {
        // Half towards the jar, and half towards whoever looks on.
        const there = towards(you.at, place);
        walks.walk.turnTo = there + wrap(yaw() - there) * 0.6;
        await game.wait(0.45);
        noise.fanfare();
        const { x, y, z } = table.mouth(id);
        for (const tone of PARTY)
          walks.reaper.flurry.burst(
            'petal',
            { x, y: y + 0.1, z },
            {
              tone,
              many: 16,
              wide: 0.12,
              tall: 0.05,
              up: 3.1,
              out: 1.6,
              size: 1.2,
              floor: table.group.position.y + 0.03,
            },
          );
        you.feel('happy', 4);
        you.hop(2);
        await game.wait(1.5);
      },
    );
    show(() => paper(id), id);
  }
  store.on(async ({ do: verb, chart: id }, news, was, by) => {
    if (verb !== 'pool' || !table) return;
    const own = ({ jars, charts }) => (charts[id] ?? jars[id]?.stars)?.[by] ?? 0;
    const count = own(store.world) - own(was);
    if (count) await flies(id, count, by);
    if (news.some(({ what }) => what === 'chart')) full(id);
  });

  return {
    DO: {
      async charts() {
        if (!(await aside())) return;
        look();
        show(panel);
        // The note with the next idea need not send anybody here any more.
        chapter().changed();
      },
      chart(id) {
        noise.page();
        show(() => paper(id));
      },
      pool: (id, n) => chapter().attempt({ do: 'pool', chart: id, stars: Number(n) }),
    },
    *things() {
      if (!table) return;
      const { y } = table.group.position;
      yield {
        id: 'charts',
        ...table.at(0, FRONT),
        r: 2.1,
        stop: 0.4,
        // Whoever stands behind it is met before it.
        large: true,
        look: { ...table.at(0, 0), y: y + 0.8 },
        body: { ...table.at(0, 0), r: 1, tall: 2.3 },
        offer: () => ({ buttons: [{ act: 'charts', label: 'Seekarten ansehen', icon: 'list', main: true }] }),
      };
    },
    refresh,
  };
}
