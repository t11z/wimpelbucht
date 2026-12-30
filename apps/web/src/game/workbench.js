/*
 * The cards of the workbench: what can become of a wall, a roof or a room, what it is painted with, and
 * what stands in it. They draw what is picked on the building site, and every button carries the verb
 * that builder.js knows. The site comes as one object: { plan, house, pick, mode, level, focus, scope, liked, fresh }.
 */
import * as rules from '@wimpelbucht/rules/play';
import { floorOf, paperOf, windowsOf } from '../house/defaults.js';
import { COVERS, DOORS, FLOORS, PAPERS, TILES, TRIMS, WALLS } from '../house/looks.js';
import { field, keyOf, OPEN, Plan, parse, ROOFS, roomKey, SHUT, sidesOf, WAY, WINDOWS } from '../house/plan.js';
import { pack } from '../house/share.js';
import { SHEETS } from '../house/sheets.js';
import { findPlace, purposeOf, THINGS, TONES } from '../house/things.js';
import { WISHES } from '../house/wishes.js';
import { house as housePic, portrait, row } from './pictures.js';
import { content } from './store.js';
import { text } from './words.js';

export const TABS = [
  ['bauen', 'Bauen'],
  ['malen', 'Anmalen'],
  ['moebel', 'Einrichten'],
].map(([id, name]) => ({ id, name, sections: [] }));
export const STOREYS = ['Erdgeschoss', '1. Stock', '2. Stock'];
/** What cannot be had: made of things nobody sells or builds. */
export const STOCK = Object.keys(THINGS).filter((id) => id !== 'gaben');
const same = (a, b) => a.every((v, n) => v === b[n]);

/* ------------------------------------------------------------------ names */

const NAMES = {
  room: { title: 'Wand zwischen zwei Zimmern', states: ['Wand', 'Türbogen', 'Großer Raum'], art: 'room' },
  yard: { title: 'Wand zum Innenhof', states: ['Wand mit Fenstern', 'Hoftür', 'Offen zum Hof'], art: 'ground' },
  above: { title: 'Zwischendecke', states: ['Decke', 'Wendeltreppe', 'Halle'], art: 'above' },
  ground: { title: 'Außenwand', states: ['Wand mit Fenstern', 'Haustür', 'Veranda'], art: 'ground' },
  air: { title: 'Außenwand', states: ['Wand mit Fenstern', 'Balkon', 'Loggia'], art: 'air' },
  terrace: { title: 'Außenwand', states: ['Wand mit Fenstern', 'Terrassentür', 'Offene Wand'], art: 'air' },
  roof: {
    title: 'Wand über einem Dach',
    states: ['Wand', 'Tür zur Dachterrasse', 'Offen zur Dachterrasse'],
    art: 'air',
  },
  sky: { title: 'Dach', states: ['Dach', 'Dachterrasse', 'Innenhof'], art: 'sky' },
};
const OUTER = new Set(['ground', 'air', 'terrace', 'roof', 'yard']);
/** What a border is called: { title, state, states, where, context, outside, art }. */
export function nameOf(plan, key) {
  let context = plan.context(key);
  const [a, b] = sidesOf(key);
  if (context === 'room' && plan.isYard(...a) !== plan.isYard(...b)) context = 'yard';
  const { axis, j } = parse(key);
  const names = NAMES[context];
  return {
    ...names,
    context,
    state: names.states[plan.of(key)],
    where: context === 'sky' ? names.title : `${names.title}, ${axis === 'y' ? `über dem ${STOREYS[j]}` : STOREYS[j]}`,
    outside: OUTER.has(context),
  };
}
const WINDOW_NAMES = { zwei: 'Zwei', eins: 'Eins', breit: 'Breit', rund: 'Rund', erker: 'Erker', keins: 'Keins' };
const ROOF_NAMES = {
  sattel: 'Satteldach',
  zelt: 'Zeltdach',
  pult: 'Pultdach',
  kuppel: 'Kuppel',
  zipfel: 'Zipfelmütze',
};

/* ------------------------------------------------------------------ small parts */

/** A picture out of one of the kit's sheets. */
function pic(sheet, key) {
  const { keys, cols } = SHEETS[sheet];
  const n = keys.indexOf(key);
  const rows = Math.ceil(keys.length / cols);
  return `<i class="pic is-${sheet}" style="background-position:${((n % cols) / (cols - 1)) * 100}% ${rows > 1 ? (Math.floor(n / cols) / (rows - 1)) * 100 : 0}%"></i>`;
}
const tile = (act, picture, name, { on = false, off = false, more = '' } = {}) =>
  `<button type="button" class="tile" data-do="${act}" aria-pressed="${on}"${off ? ' disabled' : ''}>${picture}${name}${more}</button>`;
const line = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  close: `<path d="m5.5 5.5 13 13m0-13-13 13" ${line} stroke-width="2.6"/>`,
  gone: `<path d="M5 7h14M10 7V4.5h4V7m-7.5 0 1 13h9l1-13M10.5 10.5v6m3-6v6" ${line} stroke-width="2"/>`,
  add: '<path d="M12 5v14M5 12h14" fill="none" stroke="#C63E68" stroke-width="3" stroke-linecap="round"/>',
  turn: `<path d="M19 12a7 7 0 1 1-2.3-5.2" ${line} stroke-width="2.4"/><path d="m17.5 2.5-.3 4.8-4.8-.4" ${line} stroke-width="2.4"/>`,
  box: `<path d="M4 9h16v10.5H4ZM3 5h18v4H3Zm7 7.5h4" ${line} stroke-width="2"/>`,
  copy: `<path d="M8.5 8.5h10.5v11H8.5Zm-3 7V4.5h10" ${line} stroke-width="2"/>`,
  dice: `<rect x="3.5" y="3.5" width="17" height="17" rx="4.5" ${line} stroke-width="2"/><g fill="#C63E68"><circle cx="8.3" cy="8.3" r="1.7"/><circle cx="15.7" cy="8.3" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="8.3" cy="15.7" r="1.7"/><circle cx="15.7" cy="15.7" r="1.7"/></g>`,
};
const button = (act, art, label, off = false) =>
  `<button type="button" class="act-button" data-do="${act}"${off ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[art]}</svg>${label}</button>`;
const head = (title, where) =>
  `<div class="head"><div><h2>${title}</h2>${where ? `<p class="where">${where}</p>` : ''}</div><button type="button" class="shut" data-do="close" aria-label="Auswahl aufheben"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.close}</svg></button></div>`;

/* ------------------------------------------------------------------ building */

/** Why a border cannot take a state: what would break if it did. */
function whyNot(plan, key, state) {
  const next = plan.copy();
  next.put(key, state);
  const flaws = next.flaws();
  if (flaws.includes('no front door')) return 'Das ist die einzige Haustür.';
  if (flaws.some((f) => f.startsWith('no way'))) return 'Sonst käme man nicht mehr in jedes Zimmer.';
  return 'Das passt hier nicht.';
}
/** The three states of a border as pictures. */
function states(plan, key) {
  const { art, states: names } = nameOf(plan, key);
  const offers = plan.offers(key);
  const now = plan.of(key);
  const why = [SHUT, WAY, OPEN].filter((s) => !offers.includes(s)).map((s) => [names[s], whyNot(plan, key, s)]);
  const reasons = [...new Set(why.map(([, words]) => words))]
    .map(
      (words) =>
        `<p class="reason">${why
          .filter(([, t]) => t === words)
          .map(([n]) => n)
          .join(' und ')}: ${words}</p>`,
    )
    .join('');
  return `<div class="tiles is-states">${names.map((name, s) => tile(`state:${s}:${key}`, pic('bauteile', `${art}${s}`), name, { on: s === now, off: !offers.includes(s) })).join('')}</div>${reasons}`;
}
const demolish = (plan, i, k, j) =>
  button(
    `remove:${i}:${k}`,
    'gone',
    j === plan.high[field(i, k)] - 1 ? 'Zimmer abreißen' : 'Oberstes Zimmer abreißen',
    !plan.canRemove(i, k),
  );
const roofOver = (house, i, k) => house.roofs.find((r) => r.isIn(i, k));

function border({ plan, house, pick: { key } }) {
  const { axis, i, k, j } = parse(key);
  const n = nameOf(plan, key);
  let more = '';
  if (n.outside && n.context !== 'roof' && plan.of(key) === SHUT) {
    const now = windowsOf(plan, key);
    more += `<h3>Fenster</h3><div class="tiles is-small">${WINDOWS.map((w) => tile(`window:${w}`, pic('bauteile', `fenster-${w}`), WINDOW_NAMES[w], { on: w === now })).join('')}</div>`;
  }
  if (n.context === 'sky') {
    const roof = roofOver(house, i, k);
    if (roof?.form === 'glas')
      more +=
        '<p class="reason">Zwischen so hohen Wänden wird jedes Dach zum Glasdach. Sonst wäre es unten finster.</p>';
    else if (roof)
      more += `<h3>Dachform</h3><div class="tiles is-small">${ROOFS.map((r) => tile(`roof:${r}`, pic('bauteile', `dach-${r}`), ROOF_NAMES[r], { on: r === roof.form })).join('')}</div>`;
    const acts = [];
    if (roof && (roof.form === 'sattel' || roof.form === 'pult')) acts.push(button('ridge', 'turn', 'Dach drehen'));
    if (plan.canAdd(i, k)) acts.push(button(`add:${i}:${k}`, 'add', 'Zimmer obendrauf'));
    acts.push(demolish(plan, i, k, j));
    more += `<div class="acts">${acts.join('')}</div>`;
  } else if (n.outside && n.context !== 'yard') {
    const [a, b] = sidesOf(key);
    more += `<div class="acts">${demolish(plan, ...(plan.isRoom(...a) ? a : b))}</div>`;
  }
  return head(n.state, axis === 'y' && n.context === 'sky' ? null : n.where) + states(plan, key) + more;
}
function room({ plan, pick }) {
  const [i, k, j] = pick.room;
  const up = keyOf('y', i, k, j);
  const sky = plan.context(up) === 'sky';
  let out = head(purposeOf(plan, i, k, j) ?? 'Leeres Zimmer', STOREYS[j]);
  out += `<h3>${sky ? 'Darüber liegt der Himmel' : `Darüber liegt der ${STOREYS[j + 1]}`}</h3>${states(plan, up)}`;
  if (j > 0)
    out += `<h3>Darunter liegt ${j > 1 ? 'der 1. Stock' : 'das Erdgeschoss'}</h3>${states(plan, keyOf('y', i, k, j - 1))}`;
  return `${out}<div class="acts">${plan.canAdd(i, k) ? button(`add:${i}:${k}`, 'add', 'Zimmer obendrauf') : ''}${demolish(plan, i, k, j)}</div>`;
}
function wholeHouse({ plan, level, liked, fresh, differs }) {
  return `<h2>Dein Haus</h2>
    <p class="lead">${level === null ? 'Tippe auf eine Wand oder ein Dach.' : 'Tippe auf eine Wand oder auf den Boden.'} Jedes Plus setzt ein Zimmer an. Planen kostet nichts.</p>
    ${differs ? `<div class="acts">${button('drop', 'gone', 'Plan verwerfen')}</div>` : ''}
    <h3>Wem gefällt es? <small>${liked.size} von ${WISHES.length}</small></h3>
    <div class="faces">${WISHES.map((w) => `<button type="button" class="face${liked.has(w.id) ? ' is-in' : ''}${fresh.has(w.id) ? ' is-new' : ''}" data-do="who:${w.id}" aria-label="${w.name}, ${liked.has(w.id) ? 'mag dein Haus' : 'hat noch einen Wunsch'}" title="${w.name}">${portrait(w.id)}</button>`).join('')}</div>
    <h3>Fertige Baupläne</h3>
    <div class="houses">${Object.values(content.houses)
      .map((one) => tile(`example:${one.id}`, housePic(one.id), text(one).name))
      .join('')}</div>
    <div class="acts">${button('surprise', 'dice', 'Überrasch mich')}</div>
    <details class="share"><summary>Bauplan weitergeben</summary>
      <p class="where">Derselbe Text ergibt überall dasselbe Haus, mit Farben und Möbeln.</p>
      <textarea id="code" class="code" aria-label="Bauplan als Text" spellcheck="false" autocomplete="off">${pack(plan)}</textarea>
      <p id="code-note" class="reason" role="status"></p>
      <div class="acts">${button('copy', 'copy', 'Kopieren')}${button('load', 'box', 'Haus daraus planen')}</div>
    </details>`;
}

/* ------------------------------------------------------------------ painting */

const swatches = (what, set, now) =>
  `<div class="swatches">${Object.entries(set)
    .map(
      ([id, [name, [a, b]]]) =>
        `<button type="button" class="swatch" style="--a:${a};--b:${b}" data-do="tone:${what}:${id}" aria-label="${name}" title="${name}" aria-pressed="${id === now}"></button>`,
    )
    .join('')}</div>`;
const cloths = (what, set, now) =>
  `<div class="swatches">${Object.entries(set)
    .map(
      ([id, [name]]) =>
        `<button type="button" class="swatch is-cloth" data-do="tone:${what}:${id}" aria-label="${name}" title="${name}" aria-pressed="${id === now}">${pic('stoffe', `${what}-${id}`)}</button>`,
    )
    .join('')}</div>`;
/** What the picked place can be painted with: { here, whole, more, list: [{ name, what, set, cloth, now, place, all }] }. */
export function paints({ plan, pick, level, focus }) {
  const one = (name, what, set, cloth, now, place = null, all = false) => ({ name, what, set, cloth, now, place, all });
  const all = (what, fallback) => plan.taste.get(what) ?? fallback;
  const trims = (whole) => [
    one('Fenster, Pfosten und Geländer', 'rahmen', TRIMS, false, all('rahmen', 'creme'), null, whole),
    one('Fensterläden', 'laden', DOORS, false, all('laden', 'petrol'), null, whole),
  ];
  const inner = (at) => [
    one('Tapete', 'tapete', PAPERS, true, paperOf(plan, ...at), roomKey(...at)),
    one('Boden', 'boden', FLOORS, true, floorOf(plan, ...at), roomKey(...at)),
  ];
  if (!pick || pick.thing) {
    if (level !== null) return { here: 'Nur dieses Zimmer', list: inner([...focus, level]) };
    return {
      whole: true,
      more: true,
      list: [
        one('Wände', 'wand', WALLS, false, all('wand', 'creme')),
        one('Verkleidung', 'stoff', COVERS, true, all('stoff', 'putz')),
        one('Dach', 'ziegel', TILES, false, all('ziegel', 'beere')),
        one('Türen', 'tuer', DOORS, false, all('tuer', 'beere')),
        ...trims(false),
      ],
    };
  }
  if (pick.room) return { here: 'Nur dieses Zimmer', list: inner(pick.room).reverse() };
  const { key } = pick;
  const { i, k, j } = parse(key);
  const n = nameOf(plan, key);
  if (n.context === 'sky') {
    const place = roomKey(i, k, j);
    if (plan.of(key) !== SHUT) return { whole: true, list: trims(false) };
    return {
      here: 'Nur dieses Dach',
      list: [one('Dach', 'ziegel', TILES, false, plan.wish('ziegel', place) ?? 'beere', place), trims(true)[0]],
    };
  }
  const [a, b] = sidesOf(key);
  if (!n.outside) {
    const at = plan.isRoom(...a) && same(focus, a) ? a : b;
    return { here: 'Nur dieses Zimmer', list: inner(at).slice(0, 1) };
  }
  const at = plan.isRoom(...a) ? a : b;
  const place = roomKey(...at);
  const list = [];
  if (plan.of(key) === WAY && (n.context === 'ground' || n.context === 'yard'))
    list.push(one('Tür', 'tuer', DOORS, false, plan.wish('tuer', key) ?? 'beere', key));
  if (level !== null) list.push(inner(at)[0]);
  list.push(
    one('Wand von außen', 'wand', WALLS, false, plan.wish('wand', place) ?? 'creme', place),
    one('Verkleidung', 'stoff', COVERS, true, plan.wish('stoff', place) ?? 'putz', place),
  );
  return { here: 'Nur hier', more: true, list: [...list, ...trims(true)] };
}
function painting(site) {
  const { plan, pick, level, focus, scope } = site;
  const { list, here, whole, more } = paints(site);
  const at = pick?.room ?? (level === null ? null : [...focus, level]);
  const title = pick?.key
    ? nameOf(plan, pick.key).state
    : at
      ? (purposeOf(plan, ...at) ?? 'Leeres Zimmer')
      : 'Ganzes Haus';
  let out =
    pick && !pick.thing
      ? head(title, pick.key ? nameOf(plan, pick.key).where : STOREYS[pick.room[2]])
      : `<h2>${title}</h2><p class="lead">${level === null ? 'Die Farben gelten überall. Tippe auf eine Wand oder ein Dach, um nur dort zu malen.' : 'Tippe in ein Zimmer, um es zu tapezieren.'}</p>`;
  if (!whole)
    out += `<div class="scope" role="group" aria-label="Wo gilt die Farbe?"><button type="button" data-do="scope:here" aria-pressed="${scope === 'here'}">${here}</button><button type="button" data-do="scope:all" aria-pressed="${scope === 'all'}">Ganzes Haus</button></div>`;
  for (const { name, what, set, cloth, now, all } of list)
    out += `<h3>${name}${all ? ' <small>ganzes Haus</small>' : ''}</h3>${(cloth ? cloths : swatches)(what, set, now)}`;
  if (more)
    out += `<h3>Blumenkästen</h3><div class="scope"><button type="button" data-do="flowers:1" aria-pressed="${plan.wish('blumen') !== 0}">Mit Blumen</button><button type="button" data-do="flowers:0" aria-pressed="${plan.wish('blumen') === 0}">Ohne</button></div>`;
  return out;
}

/* ------------------------------------------------------------------ furniture */

const prices = new Map();
/** What a piece of furniture costs: a room with it, less the same room without it. */
function priceOf(what) {
  if (!prices.has(what)) {
    const plan = new Plan();
    plan.high[field(1, 1)] = 1;
    plan.settle();
    const bill = () => rules.bill(rules.unpack(pack(plan)), content.building);
    const empty = bill();
    plan.things.push(findPlace(plan, what, [1, 1, 0], { tone: THINGS[what].tone }));
    prices.set(what, rules.change(empty, bill()).due);
  }
  return prices.get(what);
}
const stock = () =>
  `<div class="stock is-furniture">${STOCK.map((id) => tile(`thing:${id}`, pic('moebel', id), THINGS[id].name, { more: row(priceOf(id)) })).join('')}</div>`;
function furniture({ plan, pick, level, focus }) {
  const thing = pick?.thing ? plan.things.find((t) => t.id === pick.thing) : null;
  if (thing)
    return `${head(THINGS[thing.what].name, `${purposeOf(plan, thing.i, thing.k, thing.j) ?? 'Zimmer'}, ${STOREYS[thing.j]}`)}
      <div class="acts">${button('stow', 'gone', 'Wegräumen')}</div>
      <h3>Farbe</h3><div class="swatches">${Object.entries(TONES)
        .map(
          ([id, [name, [a, b]]]) =>
            `<button type="button" class="swatch" style="--a:${a};--b:${b}" data-do="dye:${id}" aria-label="${name}" title="${name}" aria-pressed="${id === (thing.tone ?? THINGS[thing.what].tone)}"></button>`,
        )
        .join('')}</div>
      <p class="reason">Ziehen verschiebt, auch ins Zimmer nebenan. Der Pfeil darüber dreht. Zwischen den Türen bleibt immer ein Weg frei.</p>
      <h3>Dazustellen</h3>${stock()}`;
  const purpose = purposeOf(plan, ...focus, level ?? 0);
  return `<h2>${purpose ?? 'Leeres Zimmer'}</h2><p class="lead">${purpose ? 'Wozu ein Zimmer da ist, entscheiden seine Möbel.' : 'Stell etwas hinein, dann weiß das Zimmer, wozu es da ist.'}</p>
    ${stock()}`;
}

/** All of the bench for what is picked now. */
export function workbench(site) {
  const { mode, pick } = site;
  const body =
    mode === 'malen'
      ? painting(site)
      : mode === 'moebel'
        ? furniture(site)
        : pick?.key
          ? border(site)
          : pick?.room
            ? room(site)
            : wholeHouse(site);
  return { tabs: TABS, tab: mode, view: `${mode}|${pick?.key ?? pick?.room ?? pick?.thing ?? ''}`, body };
}
