/*
 * The cards on the bench of an island: what to put on a plot, whom to invite, what is in store, and
 * what to give away. Each returns { view, body } for the bench. Whatever a card offers was asked of
 * the rules before.
 */
import * as rules from '@wimpelbucht/rules/play';
import { unpack } from '../house/share.js';
import { escaped, STAR } from '../voyage/bench.js';
import { cargoBody } from './cargo.js';
import { calledBy, caseOn, notesOn, readsAs, solvedOn } from './cases.js';
import { fromAbroad } from './goals.js';
import { swaps } from './offers.js';
import { rowOf } from './party.js';
import { clue, house, portrait, row, SEASON_TONES, sign, skyOf, ware, craft as workshop } from './pictures.js';
import { content, ME, store } from './store.js';
import { bySelf, toBuild } from './where.js';
import {
  callsOf,
  count,
  giverOf,
  hourWords,
  inNights,
  isWho,
  join,
  lacksIt,
  nameOf,
  SEASONS,
  text,
  titleOf,
  toWhom,
  weatherName,
  weatherWords,
} from './words.js';

export const head = (title, lead = '') =>
  `<div class="head"><h2>${title}</h2><button type="button" class="shut" data-do="shut" aria-label="Zumachen" title="Zumachen">${sign('shut')}</button></div>${lead ? `<p class="lead">${lead}</p>` : ''}`;
const missing = (goods) => rules.lacking(store.reach, goods);

/* ------------------------------------------------------------------ a plot */

/** One thing one can put here: picture, name, what it is good for, and what it costs. */
export const choice = ({ act, picture, name, words, cost = {}, meant = false }) => {
  const short = missing(cost);
  return `<button type="button" class="choice${meant ? ' is-meant' : ''}" data-do="${act}"${short ? ' aria-disabled="true"' : ''}>${picture}<span><b>${name}</b><span>${words}</span>${row(cost, { need: true })}</span></button>`;
};
/** seeks: what one is looking for just now. Whatever makes it comes first. */
export function plotPanel(n, seeks = null) {
  const { use } = store.isle.plots[n];
  if (use) return usedPanel(n, use);
  const crafts = Object.values(content.crafts).filter((craft) => rules.suits(craft.only, store.me.at));
  const makes = ({ gives }) => Boolean(seeks && gives[seeks]);
  const all = [
    {
      act: `dig:${n}`,
      picture: ware('field'),
      name: 'Feld',
      words: 'Hier wächst, was du säst. Einmal am Tag gießen genügt.',
      cost: content.start.field,
      meant: Object.values(content.crops).some(makes),
    },
    ...crafts.map((craft) => ({
      act: `install:${n}:${craft.id}`,
      picture: workshop(craft.id),
      name: text(craft).name,
      words: text(craft).about,
      cost: craft.cost,
      meant: makes(craft),
    })),
  ].sort((a, b) => b.meant - a.meant);
  const body = `${head('Was kommt hierher?')}<div class="choices">
    ${all.map(choice).join('')}
    <button type="button" class="choice" data-do="houses:${n}">${ware('plot')}<span><b>Ein Haus für jemanden</b><span>Wer hier einzieht, hilft mit. Jeden Tag ein bisschen.</span></span></button>
  </div>`;
  return { view: `plot ${n}`, body };
}
function usedPanel(n, use) {
  const back = rules.worthOf(use, content);
  const names = {
    field: use.crop ? `Feld mit ${text(content.crops[use.crop]).name}` : 'Leeres Feld',
    workshop: use.craft && text(content.crafts[use.craft]).name,
    home: 'Haus',
  };
  const helpers =
    use.kind === 'workshop'
      ? store.home.plots.map((p) => p.use?.who).filter((who) => who && content.cast[who].moves.gift.helps === use.craft)
      : [];
  const words = {
    field: use.crop
      ? `Reif nach ${content.crops[use.crop].days} Tagen mit Wasser. Vertrocknen kann hier nichts, es wartet nur.`
      : 'Noch ist nichts gesät.',
    workshop:
      use.craft &&
      `${text(content.crafts[use.craft]).about} Heute noch ${rules.goesLeft(content, store.world, store.isle, use, store.by)} Mal.${helpers.length ? ` ${nameOf(helpers[0])} hilft mit.` : ''}`,
    home: use.who ? `Hier wohnt ${isWho(use.who)}.` : 'Hier wohnt noch niemand.',
  }[use.kind];
  const why = store.why({ do: 'clear', plot: n });
  return {
    view: `plot ${n}`,
    body: `${head(names[use.kind], words)}
      <h3>Abbauen</h3><p class="lead">Alles, was es gekostet hat, kommt zurück ins Lager.</p>${row(back, { plus: '+' })}
      <div class="acts"><button type="button" class="act-button" data-do="clear:${n}"${why ? ' disabled' : ''}>Abbauen</button></div>`,
  };
}

/* ------------------------------------------------------------------ houses for those who want to move here */

export const movers = () =>
  Object.values(content.cast)
    .filter(({ moves }) => moves)
    .map(({ id }) => id);
const lives = (who) =>
  Object.values(store.world.islands).some(({ plots }) => plots.some(({ use }) => use?.who === who));
const suitsWho = (house, who) => rules.fulfils(rules.unpack(house), content.cast[who].moves.wish);

export function housesPanel(n) {
  const waiting = movers().filter((who) => !lives(who));
  const cards = Object.values(content.houses)
    .map(({ id, house: plan, ...rest }) => {
      const cost = rules.bill(rules.unpack(plan), content.building);
      const fits = waiting.filter((who) => suitsWho(plan, who));
      return { id, cost, fits, name: text(rest).name, rooms: unpack(plan).rooms().length };
    })
    .sort((a, b) => b.fits.length - a.fits.length || a.rooms - b.rooms);
  return {
    view: `houses ${n}`,
    body: `${head('Ein Haus für jemanden', 'Unter jedem Haus steht, wem es gefallen würde.')}<div class="choices">
      ${cards.map(({ id, cost, fits, name }) => `<button type="button" class="choice is-house" data-do="settle:${n}:${id}"${missing(cost) ? ' aria-disabled="true"' : ''}>${house(id)}<span><b>${name}</b><span>${fits.length ? `Das wäre etwas für ${fits.map(nameOf).join(' und ')}.` : waiting.length ? 'Das hat sich noch niemand gewünscht.' : ''}</span>${row(cost, { need: true })}</span></button>`).join('')}
    </div><div class="acts"><button type="button" class="act-button" data-do="plot:${n}">Zurück</button></div>`,
  };
}

/** The notice board: who is looking for a house, and what for. */
export function boardPanel() {
  const { plots } = store.home;
  const empty = plots.flatMap(({ use }, n) => (use?.kind === 'home' && !use.who ? [n] : []));
  const cards = movers().map((who) => {
    const { wish } = text(content.cast[who]);
    if (lives(who))
      return `<li class="notice is-done">${portrait(who)}<span><b>${nameOf(who)}</b><span>wohnt jetzt in der Bucht.</span></span></li>`;
    const n = empty.find((k) => !store.why({ do: 'invite', plot: k, who }));
    return `<li class="notice">${portrait(who)}<span><b>${nameOf(who)} sucht ein Haus</b><span>„${wish}“</span>${n === undefined ? '' : `<button type="button" class="main-button" data-do="invite:${n}:${who}">Einladen</button>`}</span></li>`;
  });
  return {
    view: 'board',
    body: `${head('Schwarzes Brett')}<ul class="notices">${feastNotice()}${cards.join('')}</ul>`,
  };
}

/* ------------------------------------------------------------------ the feast of the season */

function feastNotice() {
  const now = rules.feastNow(content, store.world);
  if (!now) return '';
  const { about, feast, stage } = now;
  const { name, note, ready } = text(about);
  const card = (title, words, more = '', kind = '') =>
    `<li class="notice${kind}">${portrait(about.host)}<span><b>${title}</b><span>${words}</span>${more}</span></li>`;
  if (stage === 'over')
    return card(name, `Das war schön. Im nächsten ${SEASONS[about.season]} wieder.`, '', ' is-done');
  if (stage === 'ready') return card(`${name}: ${inNights(rules.nightsToFeast(content, store.world))}`, `„${ready}“`);
  const all = about.orders.reduce((sum, order) => sum + order.count, 0);
  const left = about.orders.reduce((sum, order) => sum + rules.stillNeeded(feast, order), 0);
  return card(
    `${name}${left < all ? ` <em>${all - left} von ${all}</em>` : ''}`,
    `„${note}“`,
    '<button type="button" class="main-button" data-do="feast">Was dafür fehlt</button>',
  );
}
/** Where one gets something that counts, as a sentence. */
function sourceOf({ takes }) {
  const plant = content.garden.plants.find(({ id }) => takes.includes(id));
  if (plant) return `${text(plant).many} wachsen im Garten. ${text(content.goods[plant.seed]).many} hat Gigi am Steg.`;
  if (takes.includes(rules.DISH)) return 'Aus dem eigenen Topf oder aus Bolles Ofen.';
  const { many, from } = text(content.goods[takes[0]]);
  return `${many} ${from}.`;
}
/** Everything a feast takes, with a place for each piece. Whatever counts and is at hand can be tapped. */
export function feastPanel() {
  const { about, feast, stage } = rules.feastNow(content, store.world);
  const { name, note } = text(about);
  const cards = about.orders.map((order) => {
    const { id, takes, count: all } = order;
    const left = stage === 'gathering' ? rules.stillNeeded(feast, order) : 0;
    const given = Object.entries(feast.given[id] ?? {}).flatMap(([good, n]) => Array(n).fill(good));
    const slots = `<span class="gifts" role="img" aria-label="${given.length} von ${all}">${given.map((good) => ware(good)).join('')}${'<i class="is-free"></i>'.repeat(Math.max(0, left))}</span>`;
    const mine = Object.fromEntries(
      Object.entries(store.reach).filter(([good, n]) => n > 0 && rules.countsFor(content, order, good)),
    );
    const [[good, n] = []] = takes.length === 1 && content.goods[takes[0]] ? Object.entries(mine) : [];
    const have = Math.min(left, n ?? 0);
    let hand = '';
    if (left <= 0) hand = '<span>Ist da.</span>';
    else if (have)
      hand = `<span class="settle"><button type="button" class="main-button" data-do="bring:${id}:${good}:${have}">${have < left ? `${have} davon abgeben` : 'Abgeben'}</button></span>`;
    else if (Object.keys(mine).length) hand = tiles(mine, `bring:${id}`);
    else hand = `<span>${sourceOf(order)}</span>`;
    return `<li class="notice is-order${left > 0 ? '' : ' is-done'}"><span><b>${all} × ${text(order).name}</b>${left > 0 ? `<span>„${text(order).text}“</span>` : ''}${slots}${hand}</span></li>`;
  });
  return { view: 'feast', body: `${head(name, `„${note}“`)}<ul class="notices">${cards.join('')}</ul>` };
}
/** Marks the notice as read. */
export function readNotice() {
  const now = rules.feastNow(content, store.world);
  if (now) store.self.seen.feast = noticeOf(now);
}
/** Each feast hangs up a new notice every year. */
export const noticeOf = ({ about }) => `${about.id} ${rules.skyOver(content, store.world, content.start.home).year}`;

/* ------------------------------------------------------------------ goods */

export const tiles = (goods, act = null, extra = () => '') =>
  `<div class="stock">${Object.entries(goods)
    .filter(([, n]) => n > 0)
    .map(
      ([good, n]) =>
        `<${act ? `button type="button" data-do="${act}:${good}"` : 'div'} class="tile is-good">${ware(good)}<span>${count(good, n)}</span>${extra(good)}</${act ? 'button' : 'div'}>`,
    )
    .join('')}</div>`;

export function storePanel() {
  const { store: here } = store.isle;
  const { hold } = store.me;
  const any = (goods) => Object.values(goods).some((n) => n > 0);
  const some = any(here) || any(hold);
  const known = Object.values(content.goods).filter(
    ({ id }) =>
      !(here[id] > 0) &&
      !(hold[id] > 0) &&
      !['bottle', 'boot', 'box', 'umbrella', 'coconut'].includes(id) &&
      !Object.values(content.crops).some(({ seed }) => seed === id) &&
      !rules.flowerOf(content, id) &&
      !rules.dishCalled(content, id) &&
      isAbout(id),
  );
  return {
    view: 'store',
    body: `${some ? head('Lager', 'Tippe etwas an, dann nimmst du es in die Hand.') : `${head('Lager')}<p class="lead">Hier liegt noch nichts.</p>`}${any(here) ? tiles(here, 'hold') : ''}
      ${any(hold) ? `<h3>Im Boot</h3>${tiles(hold, 'hold')}` : ''}
      ${known.length ? `<h3>Woher bekommt man …</h3><ul class="where-from">${known.map(({ id }) => `<li>${ware(id)}<span><b>${text(content.goods[id]).many}</b> ${text(content.goods[id]).from}${toBuild(id) ? `. ${bySelf(toBuild(id))}` : ''}</span></li>`).join('')}</ul>` : ''}`,
  };
}
/** where: what becomes of a present, in a sentence of its own. */
export function giftPanel(who, where = 'Beim nächsten Besuch steht es im Regal.') {
  const mine = store.me.presents[who] ?? [];
  return {
    view: `gift ${who}`,
    body: `${head(`Was schenkst du ${toWhom(who)}?`, `Ein Geschenk am Tag. ${where}`.trim())}${tiles(store.reach, `give:${who}`, (good) => (mine.includes(good) ? '<em class="price is-own">schon mal</em>' : ''))}`,
  };
}

/** What somebody has been given and shows to everybody. gifts: { good, by: whom it came from }. */
/** The best times on a slide. times: { name, time, bells, own }, the fastest first. */
export function timesPanel({ texts, about }, times) {
  const line = ({ name, time, bells, own }) =>
    `<li${own ? ' class="is-own"' : ''}><b>${escaped(name)}</b><em>${time}</em>${about.bells && bells !== null ? `<span>Glocken: ${bells} von ${about.bells}</span>` : ''}</li>`;
  return { view: 'times', body: `${head(texts.board, texts.name)}<ol class="times">${times.map(line).join('')}</ol>` };
}

export function museumPanel({ name, about, empty, cards }, gifts) {
  const said = ({ good, by }, n) =>
    cards[n % cards.length].replaceAll('{good}', titleOf(good)).replaceAll('{who}', escaped(join(by.map(giverOf))));
  return {
    view: 'museum',
    body: `${head(name, gifts.length ? about : empty)}<ul class="notices">${gifts.map((one, n) => `<li class="notice">${ware(one.good)}<span><span>${said(one, n)}</span></span></li>`).join('')}</ul>`,
  };
}

/* ------------------------------------------------------------------ the law of the day */

/** A sheet with a stroke for everybody who is for it. The fifth goes across the other four. */
function strokes(n) {
  const lines = Array.from({ length: n }, (_, i) => {
    const x = 18 + 9 * (i % 5) + 52 * Math.floor(i / 5);
    return i % 5 === 4 ? `M${x - 42} 52 ${x - 3} 26` : `M${x} 25l${i % 2 ? 1.5 : -1.5} 28`;
  });
  const wide = Math.max(78, 60 + 52 * Math.floor((n - 1) / 5));
  return `<svg class="strokes" viewBox="0 0 ${wide} 78" role="img" aria-label="${n === 1 ? 'Eine Stimme' : `${n} Stimmen`}"><path d="${lines.join('') || 'M0 0'}"/></svg>`;
}
/** What may hold next on this island. One can change one's mind until it does. */
export function votesPanel(id) {
  const about = content.islands[id];
  const { law } = store.world.islands[id];
  const { ask, about: words } = text(about).laws;
  const own = law.votes[store.by];
  const count = rules.votesFor(law);
  const cards = law.next.map((next, n) => {
    const { title, text: says } = text(about.laws.find((one) => one.id === next));
    const way =
      own === next
        ? '<em class="price is-own">Deine Stimme</em>'
        : `<button type="button" class="${own ? 'act' : 'main'}-button" data-do="vote:${next}">${own ? 'Doch lieber das hier' : 'Dafür stimmen'}</button>`;
    return `<li class="notice">${strokes(count[n])}<span><b>${title}</b><span>${says}</span><span class="settle">${way}</span></span></li>`;
  });
  return { view: 'votes', body: `${head(ask, words)}<ul class="notices">${cards.join('')}</ul>` };
}

/* ------------------------------------------------------------------ the case of the day */

/** What one is called by now because of all the cases one has solved, and what it takes to be called something else. */
function passOf(today, id) {
  const { about, texts } = today;
  const done = solvedOn(id);
  const next = about.ranks.findIndex(({ cases }) => cases > done);
  const left = next < 0 ? 0 : about.ranks[next].cases - done;
  const far = left ? `${left === 1 ? 'Noch ein Fall' : `Noch ${left} Fälle`} bis: ${texts.ranks[next]}.` : '';
  const many = `${done === 1 ? '1 Fall' : `${done} Fälle`} gelöst.`;
  return `<p class="pass"><em>${texts.pass}</em><b>${calledBy(today, done) ?? 'Hier steht noch nichts'}</b><span>${done ? `${many} ` : ''}${far}</span></p>`;
}
/**
 * What has gone from an island, what the traces say, and those who may have it. It is one's own notebook as well: one
 * crosses out whoever cannot have been it, and nobody says whether that is right.
 */
export function casePanel(id) {
  const today = caseOn(id);
  if (!today) return { view: 'case', body: head('Kein Fall') };
  const { about, texts, thing, pictures, traces, solved, who } = today;
  const { found, asked, out } = notesOn(id);
  const { peeps } = text(content.islands[id]);
  const { name, text: says } = texts.things[thing];
  const gone = `<div class="notice is-lost">${clue('gone', id, thing)}<span><b>${solved ? 'Wieder da' : 'Verschwunden'}: ${name}</b><span>${solved ? texts.closed : says}</span></span></div>`;
  const rows = traces.map(({ spot }, n) =>
    found.includes(n)
      ? `<li><i>${n + 1}</i><span>${readsAs(today, n)}</span></li>`
      : `<li class="is-open"><i>${n + 1}</i><span>Die liegt ${texts.spots[spot]}.</span><button type="button" class="act-button" data-do="trail:${n}">Zeig mir, wo</button></li>`,
  );
  const cards = pictures.map((hole) => {
    const facts = about.suspects[hole].is.map((trait) => `<span>${texts.traits[trait].is}</span>`).join('');
    const free = solved || !(asked.includes(hole) || out.includes(hole));
    const state = solved ? (hole === who ? ' has-it' : '') : free ? '' : ' is-out';
    // Whoever has been asked and has said no stays crossed out.
    const off = solved || asked.includes(hole) ? ' aria-disabled="true"' : '';
    return `<button type="button" class="suspect${state}" data-do="cross:${hole}" aria-pressed="${!free}"${off}>${clue('suspect', id, hole)}<b>${peeps[hole].name}</b><span class="facts">${facts}</span><span>${texts.suspects[hole].about}</span></button>`;
  });
  return {
    view: 'case',
    body: `${head(texts.board)}${gone}${solved ? '' : `<h3>Spuren</h3><ol class="traces">${rows.join('')}</ol>`}<h3>Steckbriefe</h3>${solved ? '' : '<p class="lead">Wer passt zu allen Spuren? Tipp an, wer es nicht gewesen sein kann.</p>'}<div class="suspects">${cards.join('')}</div>${passOf(today, id)}`,
  };
}

/* ------------------------------------------------------------------ on another island */

/** What an island is still missing. What is there already moves to the end. */
export function listPanel() {
  const { isle, about } = store;
  const { orders } = rules.listAt(isle, about);
  const open = orders
    .map((order) => ({ order, left: rules.missingOf(isle, order) }))
    .sort((a, b) => (a.left > 0 ? 0 : 1) - (b.left > 0 ? 0 : 1));
  const cards = open.map(({ order, left }) => {
    const { id, good, count: all, stars } = order;
    const have = Math.min(left, store.reach[good] ?? 0);
    const so = left < all && left > 0 ? ` <em>${all - left} sind schon da</em>` : '';
    if (left <= 0)
      return `<li class="notice is-done">${ware(good)}<span><b>${count(good, all)}</b><span>Ist da.</span></span></li>`;
    return `<li class="notice">${ware(good)}<span><b>${count(good, all)}${so}</b><span>${text(order).text}</span><span class="settle"><button type="button" class="main-button" data-do="deliver:${id}:${have || left}"${have ? '' : ' aria-disabled="true"'}>${have ? (have < left ? `${have} davon abgeben` : 'Abgeben') : 'Noch nichts dabei'}</button><i class="earns">${stars}${STAR}</i></span></span></li>`;
  });
  const done = open.every(({ left }) => left <= 0);
  // After the last one the first comes again, and what they asked for then has been standing there for a while.
  const words =
    (done && 'Alles da. Morgen fällt bestimmt wieder etwas ein.') ||
    (isle.list >= about.lists.length && 'Eigentlich steht das alles schon. Aber Vorrat hat noch nie geschadet.') ||
    'Die Liste hängt, bis alles da ist. Eilig ist nichts.';
  return {
    view: 'list',
    body: `${head(`Was ${lacksIt(about.id)} fehlt`, words)}<ul class="notices">${cards.join('')}</ul>`,
  };
}

/** Is this something one can have at this time of the year? What is baked of rhubarb is there as long as rhubarb is. */
function isAbout(good) {
  const { season } = rules.skyOver(content, store.world, content.start.home);
  const { sources, trades } = content.islands[content.start.home];
  const feast = content.feasts.find(({ gift }) => gift[good]);
  if (feast) return feast.season === season;
  const plant = content.garden.plants.find(({ fruit }) => fruit?.[good]);
  if (plant && plant.seasons.length < 4 && !plant.seasons.includes(season)) return false;
  const from = sources.filter(({ gives }) => gives[good]);
  if (from.length) return from.some(({ seasons }) => rules.inSeason(seasons, season));
  const deals = trades.filter(({ gives }) => gives[good]);
  return (
    !deals.length ||
    deals.some(({ takes, seasons }) => rules.inSeason(seasons, season) && Object.keys(takes).every(isAbout))
  );
}
/** What can be swapped here today. What nobody can have now is not on offer, unless somebody has kept some. */
export function dealsOf(by = null) {
  const { season } = rules.skyOver(content, store.world, store.me.at);
  return store.trades.filter(
    (deal) =>
      (!by || deal.by === by) &&
      rules.inSeason(deal.seasons, season) &&
      Object.keys(deal.takes).every((good) => isAbout(good) || store.reach[good] > 0),
  );
}
/** Everything that can be swapped at one place. verb: what it is called there. */
export function swapPanel({ title = 'Tauschen', verb = 'Tauschen', by = null, lead = '', foot = '' } = {}) {
  // What the own plan is waiting for comes first.
  const plan = fromAbroad();
  const sought = ({ gives }) => Object.keys(gives).some((good) => plan[good]);
  const cards = dealsOf(by)
    .sort((a, b) => sought(b) - sought(a))
    .map((deal) => {
      const { left, most } = swaps(deal);
      const { id, takes, gives } = deal;
      const buttons =
        left < 1
          ? '<span class="settle">Morgen wieder.</span>'
          : `<span class="settle"><button type="button" class="main-button" data-do="trade:${id}:1"${most ? '' : ' aria-disabled="true"'}>${verb}</button>${most > 1 ? `<button type="button" class="act-button" data-do="trade:${id}:${most}">${most} Mal</button>` : ''}</span>`;
      return `<li class="notice">${ware(Object.keys(gives)[0])}<span><b>${row(takes, { need: true, seek: true })}<svg class="for" viewBox="0 0 24 16" aria-hidden="true"><path d="M2 8h18m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${row(gives)}</b><span>${text(deal).text}</span>${sought(deal) ? '<em class="price is-own">Fehlt deinem Bauplan</em>' : ''}${buttons}</span></li>`;
    });
  return {
    view: `swap ${by ?? ''}`,
    body: `${head(title, lead)}<ul class="notices is-swaps">${cards.join('')}</ul>${foot ? `<div class="acts">${foot}</div>` : ''}`,
  };
}

/** The own boat, as it lies at a foreign shore: the hold, and the way back. mates: who could come along, if one can choose. */
export function boatPanel(mates = '') {
  const party = rowOf(ME).slice(1).map(nameOf);
  const aboard = party.length
    ? `<p class="lead">${escaped(join(party))} ${party.length > 1 ? 'fahren' : 'fährt'} bei dir mit.</p>`
    : '';
  const how = 'Ein Tipp auf etwas am Steg packt eine Kiste voll. Ein Tipp auf die Kiste packt sie wieder aus.';
  return {
    view: 'boat',
    body: `${mates ? `${head('Wer fährt mit zurück?')}${mates}<h3>Ladung</h3><p class="lead">${how}</p>` : head('Dein Boot', how)}
      ${aboard}${cargoBody()}
      <div class="acts"><button type="button" class="act-button" data-do="sleep">${sign('moon')}An Bord schlafen</button><button type="button" class="main-button" data-do="cast">Leinen los</button></div>`,
  };
}

/* ------------------------------------------------------------------ the calendar */

/** What the calendar says about the feast. */
function feastLine() {
  const now = rules.feastNow(content, store.world);
  if (!now) return '';
  const { about, stage } = now;
  const [when, words] = {
    gathering: ['', 'Am schwarzen Brett steht, was dafür noch fehlt.'],
    ready: [
      `: ${inNights(rules.nightsToFeast(content, store.world))}`,
      'Unten am Strand. Bei Regen wartet es bis zum nächsten trockenen Abend.',
    ],
    over: ['', `Ist gefeiert. Im nächsten ${SEASONS[about.season]} gibt es wieder eins.`],
  }[stage];
  return `<h3>Fest im ${SEASONS[about.season]}</h3><div class="sky">${sign('feast')}<span><b>${text(about).name}${when}</b>${words}</span></div>`;
}
/** The day, the weather here and wherever one has been, and what this time of the year is good for. */
export function dayPanel() {
  const { world, me } = store;
  const { home } = content.start;
  const { season, date, year } = rules.skyOver(content, world, home);
  const days = Array.from(
    { length: content.calendar.season },
    (_, n) => `<i${n + 1 === date ? ' class="is-now"' : n + 1 < date ? ' class="is-gone"' : ''}></i>`,
  ).join('');
  const next = Object.keys(SEASONS)[(Object.keys(SEASONS).indexOf(season) + 1) % 4];
  const known = [me.at, ...[home, ...me.routes].filter((id) => id !== me.at && content.islands[id])];
  const when = (id, ahead, label) => {
    const { weather } = rules.skyOver(content, world, id, ahead);
    return `<div class="sky">${sign(skyOf(id, weather))}<span><b>${label}: ${weatherName(id, weather)}</b>${weatherWords(id, weather)}</span></div>`;
  };
  const skies = [...new Set(known)]
    .map((id) => `<h3>Wetter ${callsOf(id).in}</h3>${when(id, 0, 'Heute')}${when(id, 1, 'Morgen')}`)
    .join('');
  const wild = content.islands[home].sources
    .filter(({ seasons }) => seasons?.includes(season))
    .flatMap(({ gives }) => Object.keys(gives));
  const baked = content.islands[home].trades.filter(({ takes }) => wild.some((good) => takes[good]));
  const now =
    world.time >= content.calendar.hours.late * 60
      ? 'Es ist Mitternacht, und das bleibt es, bis du schläfst.'
      : `Es ist ${hourWords(world.time)}.`;
  return {
    view: 'day',
    body: `${head(`${date}. Tag im ${SEASONS[season]}`, `${now} Du bist seit ${world.day === 1 ? 'heute' : `${world.day} Tagen`} hier${year > 1 ? `, und es ist dein ${year}. ${SEASONS[season]}` : ''}.`)}
      <div class="days" style="--season:${SEASON_TONES[season]}">${days}<span title="${SEASONS[next]}">${sign(next)}</span></div>
      ${store.probing ? probeBody() : ''}
      ${skies}
      ${feastLine()}
      ${
        store.probing
          ? ''
          : `<h3>Nur im ${SEASONS[season]}</h3><ul class="where-from">${wild
              .concat(baked.flatMap(({ gives }) => Object.keys(gives)))
              .map(
                (good) =>
                  `<li>${ware(good)}<span><b>${text(content.goods[good]).many}</b> ${text(content.goods[good]).from}</span></li>`,
              )
              .join('')}</ul>${probeBody()}`
      }`,
  };
}

const PHASE_WORDS = { day: ['sun', 'Tag'], evening: ['dusk', 'Abend'], night: ['moon', 'Nacht'] };
/** The way into the bay to look around in, and in there everything one can set by hand. */
function probeBody() {
  if (!store.probing)
    return `<h3>Zum Umsehen</h3><p class="lead">In der Probebucht ist schon alles gebaut. Jahreszeit, Wetter und Uhr stellst du dort selbst. Deine eigene Bucht wartet solange.</p><div class="acts"><button type="button" class="act-button" data-do="probe:on">Zur Probebucht</button></div>`;
  const { world, me } = store;
  const { season } = rules.skyOver(content, world, content.start.home);
  const { weather, season: here } = rules.skyOver(content, world, me.at);
  const phase = rules.phaseOf(content, world);
  const chips = (verb, list, now) =>
    `<div class="turns" role="group">${list.map(([id, icon, label]) => `<button type="button" class="turn" data-do="${verb}:${id}" aria-pressed="${id === now}">${sign(icon)}<span>${label}</span></button>`).join('')}</div>`;
  return `<h3>Hier stellst du alles selbst</h3>
    ${chips(
      'season',
      Object.entries(SEASONS).map(([id, name]) => [id, id, name]),
      season,
    )}
    ${chips(
      'phase',
      Object.entries(PHASE_WORDS).map(([id, [icon, name]]) => [id, icon, name]),
      phase,
    )}
    ${chips(
      'sky',
      Object.keys(rules.skiesOf(content, me.at, here)).map((id) => [id, skyOf(me.at, id), weatherName(me.at, id)]),
      weather,
    )}
    <div class="acts"><button type="button" class="act-button" data-do="probe:off">Zurück in deine Bucht</button></div>`;
}
