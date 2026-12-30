/*
 * The cards for whatever keeps goods in one's own house: chests and wardrobes with a pile of one kind in every
 * place, shelves and tables with single pieces to look at. And the books that the residents have written.
 */
import * as rules from '@wimpelbucht/rules/play';
import { THINGS } from '../house/things.js';
import { head } from './panels.js';
import { sign, ware } from './pictures.js';
import { content, store } from './store.js';
import { count, nameOf, text } from './words.js';

/** The names of the furniture in the rules. */
export const ID = {
  bett: 'bed',
  tisch: 'table',
  stuhl: 'chair',
  sofa: 'sofa',
  herd: 'stove',
  regal: 'shelf',
  gaben: 'shelf',
  schrank: 'wardrobe',
  truhe: 'chest',
  wanne: 'tub',
  klavier: 'piano',
  lampe: 'lamp',
  pflanze: 'plant',
  globus: 'globe',
  uhr: 'clock',
  teppich: 'rug',
};
const LEADS = {
  truhe: 'Was hier liegt, gehört nur dir. Gebaut und gekocht wird damit erst, wenn du es wieder herausnimmst.',
  schrank: 'Was hier liegt, gehört nur dir. Gebaut und gekocht wird damit erst, wenn du es wieder herausnimmst.',
  regal: 'Vier schöne Stücke haben hier Platz. Man sieht sie dann jeden Tag.',
  tisch: 'Ein schönes Stück hat hier Platz. Sonst steht die Vase da.',
};

/** What belongs to a piece of furniture in the own house. */
export const usedAt = (thing, { used } = store.me) => used[rules.addressOf(thing)] ?? {};
/** The goods in it, as [place, good]. */
export const goodsIn = (thing, player = store.me) =>
  Object.entries(usedAt(thing, player).holds ?? {}).map(([n, { good }]) => [Number(n), good]);

/** One place in it, with what lies there. */
function placed(n, one, single) {
  if (!one) return '<span class="place"></span>';
  const name = count(one.good, one.count);
  return `<button type="button" class="place is-full" data-do="use:take:${n}" aria-label="${name} herausnehmen" title="${name}">${ware(one.good)}${single ? '' : `<b>${one.count}</b>`}</button>`;
}
/** thing: the piece. pile: a whole pile goes in and out at once. */
export function keepPanel(thing, { pile = true } = {}) {
  const { what } = thing;
  const { places, single = false } = rules.furnitureOf(ID[what]);
  const { holds = {} } = usedAt(thing);
  const fits = (good) => rules.roomIn(ID[what], holds, good) > 0;
  const mine = Object.entries(store.reach).filter(([, n]) => n > 0);
  const many =
    !single && [...mine.map(([, n]) => n), ...Object.values(holds).map((one) => one.count)].some((n) => n > 1);
  const chips = many
    ? `<div class="scope" role="group" aria-label="Wie viel auf einmal?">${[
        ['all', 'Ganzer Stapel', pile],
        ['one', 'Einzeln', !pile],
      ]
        .map(
          ([id, label, on]) => `<button type="button" data-do="use:pile:${id}" aria-pressed="${on}">${label}</button>`,
        )
        .join('')}</div>`
    : '';
  const tile = ([good, n]) =>
    `<button type="button" class="tile is-good" data-do="use:put:${good}"${fits(good) ? '' : ' aria-disabled="true"'}>${ware(good)}<span>${count(good, n)}</span></button>`;
  const read = what === 'regal' ? store.me.read : [];
  const full = !mine.some(([good]) => fits(good));
  const lead = !Object.keys(holds).length
    ? LEADS[what]
    : full && mine.length
      ? 'Voll. Ein Tipp auf etwas nimmt es wieder heraus.'
      : '';
  return {
    view: `keep ${thing.id}`,
    body: `${head(THINGS[what].name, lead)}
      <div class="places${single ? ' is-single' : ''}" style="--n:${Math.min(4, places)}">${Array.from({ length: places }, (_, n) => placed(n, holds[n], single)).join('')}</div>
      ${read.length ? `<h3>Gelesen</h3><div class="turns">${read.map((who) => `<button type="button" class="turn" data-do="use:read:${who}">${sign('book')}<span>${text(content.homes[who]).book.title}</span></button>`).join('')}</div>` : ''}
      ${mine.length ? `<h3>In deinen Kisten</h3>${chips}<div class="stock">${mine.map(tile).join('')}</div>` : '<p class="lead">In deinen Kisten liegt gerade nichts.</p>'}`,
  };
}

/** One page of a book that somebody has written. */
export function bookPanel(who, page) {
  const { title, pages } = text(content.homes[who]).book;
  const last = page === pages.length - 1;
  return {
    view: `book ${who} ${page}`,
    body: `${head(title, `Geschrieben von ${nameOf(who)}`)}<blockquote class="page">${pages[page]}</blockquote>`,
    foot: `<p>Seite ${page + 1} von ${pages.length}</p>${page ? '<button type="button" class="plain-button" data-do="use:leaf:back">Zurück</button>' : ''}<button type="button" class="main-button" data-do="use:leaf:on">${last ? 'Zuklappen' : 'Umblättern'}</button>`,
  };
}
