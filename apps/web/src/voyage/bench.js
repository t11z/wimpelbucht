/*
 * The bench beside the picture: tabs, sections and cards to choose from. What there is to choose
 * comes from an editor, the bench only draws it and says which button was pressed.
 */

import { COLOURS, EYES, GROUPS, HAIRS, nameOfPiece, PLAIN, PRINTS, SHOP, SKINS, TIES, TIMBRES } from './choices.js';
import { COLUMNS, KEYS, ROWS } from './sheet.js';

export const escaped = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const STAR =
  '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.7 6.2 6.7.6-5.1 4.4 1.5 6.6-5.8-3.5-5.8 3.5 1.5-6.6-5.1-4.4 6.7-.6Z" fill="#FFD24A" stroke="#C88A14" stroke-width="1.5" stroke-linejoin="round"/></svg>';

const line = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  stellen:
    '<path d="M7 14.500h10l-1.300 6.700H8.300Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round"/><path d="M12 14.500V9.500" fill="none" stroke="#4F9A3E" stroke-width="2.200" stroke-linecap="round"/><g fill="#E0527B" stroke="currentColor" stroke-width="1.200"><circle cx="12" cy="3.700" r="2.100"/><circle cx="14.600" cy="6.200" r="2.100"/><circle cx="12" cy="8.700" r="2.100"/><circle cx="9.400" cy="6.200" r="2.100"/></g><circle cx="12" cy="6.200" r="1.600" fill="#FFD24A"/>',
  wege: '<path d="M9 21c0-5 6.500-5 6.500-9.500C15.500 8 12 7.500 12 3.500" fill="none" stroke="#E0B075" stroke-width="5" stroke-linecap="round"/><path d="M4.500 20.500v-9l1.700-2 1.700 2v9Zm11.800 0v-5.500l1.700-2 1.700 2v5.500Z" fill="#fff" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/>',
  bauen:
    '<path d="M13.2 9.8 5 18a2.1 2.1 0 0 0 3 3l8.2-8.2" fill="#DDA56A" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m11 7.5 3.5-3.6c2.6-1.7 5.4-1 6.7.4l-2.4 1 .5 2.3 2.3.5-3.2 4.4-2.3-.4-5.1-5.1Z" fill="#8C9BF2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  malen:
    '<path d="m13.5 13-2.7-2.7L18 3.2a1.9 1.9 0 0 1 2.7 2.7Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10.4 11.2c2.3 0 3.3 2.5 2.3 4.6-1.3 2.9-4.9 4.6-9.7 4.2 2-1.2 1.9-2.6 2.3-4.5.6-2.7 2.4-4.3 5.1-4.3Z" fill="#E0527B" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  moebel:
    '<path d="M5.5 11V8a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v3" fill="#7FD8CE" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 10.5A2.3 2.3 0 0 0 3 12.8V17h18v-4.2a2.3 2.3 0 0 0-2.5-2.3 2.3 2.3 0 0 0-2.2 2.3v.7H7.7v-.7a2.3 2.3 0 0 0-2.2-2.3Z" fill="#27BFB0" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M5.5 17v2.2M18.5 17v2.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  koerper: `<circle cx="12" cy="6.5" r="3.6" fill="#FFE1C7" stroke="currentColor" stroke-width="2"/><path d="M7 21v-5.5c0-2.5 2.2-4 5-4s5 1.5 5 4V21" fill="#8C9BF2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 17v4" ${line}/>`,
  haare: `<path d="M4 7.5h16v4H4Z" fill="#E0527B" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M5.5 11.5V18m3.3-6.5V18m3.2-6.5V18m3.2-6.5V18m3.3-6.5V18" ${line}/>`,
  gesicht: `<circle cx="12" cy="12" r="8.5" fill="#FFE1C7" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="11" r="1.4" fill="currentColor"/><circle cx="15" cy="11" r="1.4" fill="currentColor"/><path d="M8.8 15q3.2 2.6 6.4 0" ${line}/>`,
  kleidung:
    '<path d="M8.5 4 3 7.5l2 4 2.5-1.2V20h9v-9.7l2.5 1.2 2-4L15.5 4c-.5 1.5-1.9 2.4-3.5 2.4S9 5.5 8.5 4Z" fill="#27BFB0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  extras: `<circle cx="7" cy="13" r="4" fill="#D9F2FF" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="13" r="4" fill="#D9F2FF" stroke="currentColor" stroke-width="2"/><path d="M11 12.5q1-.9 2 0M3 12l1.5-5M21 12l-1.5-5" ${line}/>`,
  laden:
    '<path d="M4 9.5V20h16V9.5" fill="#FFF8EC" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 9.5 5 4h14l2 5.5q-1.5 2-3 2t-3-2q-1.5 2-3 2t-3-2q-1.5 2-3 2t-3-2Z" fill="#FFD24A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 20v-5h5v5" fill="#8A5633" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  stimme: `<path d="M4 5h16v11h-8l-4.5 4v-4H4Z" fill="#fff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9.5v2m4-3.5v5m4-3.5v2" ${line}/>`,
  muster: `<path d="M4 4h16v16H4Z" fill="#FFF8EC" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 7.5 6.8 9.6l1.2 2.2 1.4-.6v5.3h5.2v-5.3l1.4.6 1.2-2.2-2.7-2.1q-.9 1.3-2.5 1.3T9.5 7.5Z" fill="none" stroke="#C63E68" stroke-width="1.7" stroke-dasharray="2.4 1.7" stroke-linejoin="round"/>`,
  kopie: `<path d="M8.5 8.5h11v11h-11Z" fill="#fff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M15.5 5.5v-1h-11v11h1" ${line}/>`,
  wuerfel: `<rect x="3.5" y="3.5" width="17" height="17" rx="4.5" ${line}/><g fill="#C63E68"><circle cx="8.3" cy="8.3" r="1.7"/><circle cx="15.7" cy="8.3" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="8.3" cy="15.7" r="1.7"/><circle cx="15.7" cy="15.7" r="1.7"/></g>`,
  mannschaft: `<circle cx="8.5" cy="8" r="3.4" fill="#FFD24A" stroke="currentColor" stroke-width="2"/><path d="M2.8 20v-1.6c0-3 2.4-4.6 5.7-4.6s5.7 1.6 5.7 4.6V20Z" fill="#27BFB0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M15 4.9a3.2 3.2 0 0 1 0 6.2M17 14.2c2.6.5 4.2 2 4.2 4.4V20" ${line}/>`,
  ladung: `<path d="M3.5 8h17v12h-17Z" fill="#DDA56A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3.5 12h17M8.5 12v8m7-8v8" ${line}/><path d="M5.5 8 7 4.5h10L18.5 8" fill="#EBC493" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  boot: '<path d="M11 3v10H4.5Z" fill="#FFD24A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M13.5 6 19 13h-5.5Z" fill="#FFF8EC" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 16.5h18l-3 4.5H6Z" fill="#A56B42" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  rumpf: '<path d="M3 11h18l-3 7H6.5Z" fill="#A56B42" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  segel:
    '<path d="M11 3v15H4Z" fill="#FFD24A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M13.5 6 20 18h-6.5Z" fill="#FFF8EC" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  bug: '<path d="M7 20c-3-1.5-3.5-5-1.5-7.5C7 11 9.5 11 10.5 10c-1-3 .5-6 3.5-6s4.5 2.5 4 5l2 1.2-2.3 1C17 16 14 21 7 20Z" fill="#FFD24A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="15" cy="7.7" r="1" fill="currentColor"/>',
};
export const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

/** The picture of an option, cut out of the sheet by its place. */
export function pic(key) {
  const n = KEYS.indexOf(key);
  return `<i class="pic is-kind" style="background-position:${((n % COLUMNS) / (COLUMNS - 1)) * 100}% ${(Math.floor(n / COLUMNS) / (ROWS - 1)) * 100}%"></i>`;
}
export const tile = (act, picture, name, { on = false, price = 0, own = false } = {}) =>
  `<button type="button" class="tile" data-do="${act}" aria-pressed="${on}">${picture}<span>${name}</span>${price ? `<em class="price${own ? ' is-own' : ''}">${own ? 'deins' : `${price}${STAR}`}</em>` : ''}</button>`;

const SETS = { skins: SKINS, hairs: HAIRS, eyes: EYES, ties: TIES, cloth: COLOURS };
/** Colours to pick, and at the end a pot in which one can mix an own one. */
export function swatches(act, set, now) {
  const list = SETS[set];
  const own = !list.some(([hex]) => hex.toLowerCase() === now?.toLowerCase());
  return `<div class="swatches">${list.map(([hex, name]) => `<button type="button" class="swatch" style="--a:${hex};--b:${hex}" data-do="${act}:${hex}" aria-label="${name}" title="${name}" aria-pressed="${hex.toLowerCase() === now?.toLowerCase()}"></button>`).join('')}<label class="swatch is-mixed${own ? ' is-on' : ''}" title="Eigene Farbe" style="--own:${now ?? '#ffffff'}"><input type="color" value="${now ?? '#ffffff'}" data-mix="${act}" aria-label="Eigene Farbe"></label></div>`;
}
/** A patch of printed cloth in the colours that are picked right now. */
export function patch(print, a, b) {
  const marks = {
    uni: '',
    ringel: [4, 16, 28].map((y) => `<path d="M0 ${y}h40v6H0Z"/>`).join(''),
    punkte: [
      [8, 8],
      [28, 8],
      [18, 20],
      [38, 20],
      [-2, 20],
      [8, 32],
      [28, 32],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`)
      .join(''),
    karo: '<g opacity=".5"><path d="M4 0h10v40H4ZM24 0h10v40H24ZM0 4h40v10H0ZM0 24h40v10H0Z"/></g>',
    sterne: [
      [10, 11],
      [30, 11],
      [20, 29],
    ]
      .map(
        ([x, y]) =>
          `<path transform="translate(${x} ${y})" d="m0-7 1.9 4.8 5.1.3-4 3.2 1.4 5L0 3.5l-4.4 2.8 1.4-5-4-3.2 5.1-.3Z"/>`,
      )
      .join(''),
    herzen: [
      [10, 10],
      [30, 10],
      [20, 28],
    ]
      .map(
        ([x, y]) =>
          `<path transform="translate(${x} ${y})" d="M0 6C-5 2-7-.5-7-3a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1C7-.5 5 2 0 6Z"/>`,
      )
      .join(''),
    wellen: [6, 20, 34]
      .map(
        (y) =>
          `<path fill="none" stroke="${b}" stroke-width="5" d="M-5 ${y}l7.5-5 7.5 5 7.5-5 7.5 5 7.5-5 7.5 5 7.5-5"/>`,
      )
      .join(''),
  }[print];
  return `<svg class="patch" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="${a}"/><g fill="${b}">${marks}</g></svg>`;
}
const prints = (act, now, a, b) =>
  `<div class="patches">${PRINTS.map(([id, name]) => `<button type="button" class="swatch is-patch" data-do="${act}:${id}" aria-label="${name}" title="${name}" aria-pressed="${id === now}">${patch(id, a, b)}</button>`).join('')}</div>`;
/** Two pots of colour and the print between them. */
export function clothes(verb, w, side, { plain = false } = {}) {
  const pot = (id, name) =>
    `<button type="button" data-do="side:${id}" aria-pressed="${side === id}"><i style="background:${w[id]}"></i>${name}</button>`;
  return `<div class="scope" role="group" aria-label="Welche Farbe?">${pot('a', 'Stoff')}${pot('b', plain ? 'Besatz' : 'Muster und Besatz')}</div>${swatches(`${verb}:${side}`, 'cloth', w[side])}${plain ? '' : prints(`${verb}:print`, w.print, w.a, w.b)}`;
}

export class Bench {
  /** act(verb, ...rest) is called for every press, slide(name, value) while a slider moves. */
  constructor(root, { act, slide }) {
    this.root = root;
    root.addEventListener('click', (e) => {
      const button = e.target.closest('[data-do]');
      if (!button || button.disabled) return;
      // A form is not sent anywhere, its button does the work.
      if (button.type === 'submit') e.preventDefault();
      act(...button.dataset.do.split(':'));
    });
    root.addEventListener('input', (e) => {
      const { mix, slide: name } = e.target.dataset;
      if (mix) act(...mix.split(':'), e.target.value, 'live');
      else if (name) slide(name, e.target.value);
    });
  }
  /** tabs: [{ id, name, sections: [{ name }] }]. body: the cards of the section that is open. foot: what always stays in sight. */
  show({ tabs, tab, section, body, view, foot = '' }) {
    const { root } = this;
    const active = root.contains(document.activeElement) ? document.activeElement.dataset : null;
    const [key] = [active?.do ?? null];
    const top = this.view === view ? (root.querySelector('.card')?.scrollTop ?? 0) : 0;
    const open = tabs?.find((t) => t.id === tab);
    root.hidden = false;
    root.innerHTML = `${tabs ? `<div class="rack" role="group" aria-label="Was möchtest du ändern?">${tabs.map((t) => `<button type="button" data-do="tab:${t.id}" aria-pressed="${t.id === tab}" aria-label="${t.name}" title="${t.name}">${icon(t.id)}<span>${t.name}</span></button>`).join('')}</div>` : ''}${open?.sections.length > 1 ? `<div class="chips" role="group" aria-label="${open.name}">${open.sections.map((s, i) => `<button type="button" data-do="section:${i}" aria-pressed="${i === section}">${s.name}</button>`).join('')}</div>` : ''}<div class="card">${body}</div>${foot ? `<div class="sill">${foot}</div>` : ''}`;
    const card = root.querySelector('.card');
    card.scrollTop = top;
    this.view = view;
    if (key) root.querySelector(`[data-do="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }
  /** Shows what is at the very end of the card, which may be further down than one sees. */
  end() {
    const card = this.root.querySelector('.card');
    card.scrollTop = card.scrollHeight;
  }
  hide() {
    this.root.hidden = true;
    this.view = null;
  }
}

/* ------------------------------------------------------------------ the cards of the child */

/** Draws one part of a section for a recipe. */
export function part(p, r, { side, owned, worn }) {
  if (p.when && !p.when(r)) return '';
  const title = (text) => (text ? `<h3>${text}</h3>` : '');
  if (p.colour) return title(p.title) + swatches(`dye:${p.colour}`, p.set, r.colours[p.colour]);
  if (p.grid) {
    const group = GROUPS[p.grid];
    if (group.when && !group.when(r)) return '';
    return `${title(p.title)}<div class="tiles is-kinds">${group.options.map(([id, name]) => tile(`pick:${p.grid}:${id}`, pic(`${p.grid} ${id}`), name, { on: r[p.grid] === id })).join('')}</div>`;
  }
  if (p.slide)
    return `${title(p.title)}<label class="slide"><input type="range" min="${p.min}" max="${p.max}" step="0.01" value="${r[p.slide]}" data-slide="${p.slide}" aria-label="${p.title}"><span>${p.ends[0]}</span><span>${p.ends[1]}</span></label>`;
  if (p.wear) {
    const group = GROUPS[p.wear];
    if (group.when && !group.when(r))
      return '<p class="lead">Die Latzhose ist oben und unten zugleich. Wenn du sie ausziehst, kannst du hier wieder wählen.</p>';
    const w = r.wear[p.wear];
    const extra = SHOP.filter(([place, kind]) => place === p.wear && owned.has(`${place} ${kind}`));
    const cards = [...group.options.map(([id, name]) => [id, name]), ...extra.map(([, id, name]) => [id, name])];
    const on = w.kind !== 'nichts' && cards.some(([id]) => id === w.kind);
    const note = group.note?.(r);
    return `${note ? `<p class="lead">${note}</p>` : ''}<div class="tiles is-kinds">${cards.map(([id, name]) => tile(`wear:${p.wear}:${id}`, pic(`${p.wear} ${id}`), name, { on: w.kind === id })).join('')}</div>${on ? clothes(`cloth:${p.wear}`, w, side, { plain: PLAIN.has(w.kind) }) : ''}`;
  }
  if (p.shop) {
    const on = worn && r.wear[worn[0]]?.kind === worn[1] ? r.wear[worn[0]] : null;
    return `<p class="lead">Anprobieren kostet nichts. Sterne findest du auf dem Meer.</p><div class="tiles is-kinds">${SHOP.map(([place, id, name, price]) => tile(`shop:${place}:${id}`, pic(`${place} ${id}`), name, { on: r.wear[place]?.kind === id, price, own: owned.has(`${place} ${id}`) })).join('')}</div>${on ? `<h3>${nameOfPiece(...worn)}</h3>${clothes(`cloth:${worn[0]}`, on, side, { plain: PLAIN.has(worn[1]) || !['neck', 'bottom', 'hat'].includes(worn[0]) })}` : ''}`;
  }
  if (p.voices) {
    const { timbre } = r.voice;
    return `<div class="tones">${TIMBRES.map(([id, name]) => `<button type="button" class="act-button" data-do="timbre:${id}" aria-pressed="${id === timbre}">${name}</button>`).join('')}</div>
      <label class="slide"><input type="range" min="0" max="1" step="0.01" value="${p.pitch}" data-slide="pitch" aria-label="Höhe"><span>tief</span><span>hoch</span></label>
      <label class="slide"><input type="range" min="0.8" max="1.35" step="0.01" value="${r.voice.pace}" data-slide="pace" aria-label="Tempo"><span>gemütlich</span><span>flott</span></label>
      <div class="acts"><button type="button" class="act-button" data-do="speak">${icon('stimme')}Noch mal hören</button></div>`;
  }
  return '';
}
