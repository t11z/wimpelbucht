/*
 * What goes into the boat. The hold is a row of crates: a tap on something in store packs a crate with
 * it, and a tap on a crate puts it back. What the other shore is waiting for can be packed at once.
 */
import * as rules from '@wimpelbucht/rules/play';
import { STAR } from '../voyage/bench.js';
import { due } from './goals.js';
import { row, ware } from './pictures.js';
import { content, store } from './store.js';
import { because, count, text } from './words.js';

const amount = (goods, good) => goods[good] ?? 0;
const some = (goods) => Object.entries(goods).filter(([, n]) => n > 0);

/** What an island is waiting for and nobody has brought yet: its list, and the quests that lead there. */
export function wanted(id) {
  const { world, me } = store;
  if (!me.routes.includes(id)) return {};
  const [island, about] = [world.islands[id], content.islands[id]];
  const need = {};
  const add = (good, n) => (need[good] = amount(need, good) + n);
  for (const order of rules.listAt(island, about)?.orders ?? [])
    add(order.good, Math.max(0, rules.missingOf(island, order)));
  for (const [key, run] of Object.entries(me.quests))
    if (content.quests[key].island === id)
      for (const [good, n] of Object.entries(rules.stepOf(content.quests[key], run)?.takes ?? {})) add(good, n);
  for (const good of Object.keys(need)) need[good] -= amount(island.store, good) + amount(me.hold, good);
  return Object.fromEntries(some(need));
}

/** So much goes in with one tap: what is missing in a crate that is half full, else a whole one. */
function handful(good) {
  const { crate } = content.goods[good];
  const here = amount(store.isle.store, good);
  if (!crate) return here;
  const { hold, crates } = store.me;
  return Math.min(
    here,
    crate - (amount(hold, good) % crate),
    rules.roomFor(hold, crates, content.goods[good], content.goods),
  );
}
const homeward = (id) => id === content.start.home;
/** As much of what is wanted as is there and fits. Home goes everything, and first of all what the own plan is waiting for. */
function packed(id) {
  const { crates, house, drawing } = store.me;
  const hold = { ...store.me.hold };
  const goods = {};
  const plan = homeward(id) && drawing ? due(house, drawing) : {};
  const want = homeward(id)
    ? some(store.isle.store).sort(([a], [b]) => amount(plan, b) - amount(plan, a))
    : some(wanted(id));
  for (const [good, n] of want) {
    const fits = Math.min(
      n,
      amount(store.isle.store, good),
      rules.roomFor(hold, crates, content.goods[good], content.goods),
    );
    if (fits < 1) continue;
    goods[good] = fits;
    hold[good] = amount(hold, good) + fits;
  }
  return goods;
}

/** The hold, and what could go into it for every island one has been to. */
export function cargoBody() {
  const to = store.me.routes.filter((id) => id !== store.me.at);
  const { hold, crates } = store.me;
  const boxes = some(hold).flatMap(([good, n]) => {
    const { crate } = content.goods[good];
    return crate ? Array.from({ length: Math.ceil(n / crate) }, (_, k) => [good, Math.min(crate, n - k * crate)]) : [];
  });
  const next = ['crate-five', 'crate-six'].find((one) => !store.me.owned.includes(one));
  const slots = [
    ...boxes.map(
      ([good, n]) =>
        `<button type="button" class="box" data-do="unload:${good}:${n}" aria-label="${count(good, n)} ausladen" title="${count(good, n)}">${ware(good)}<b>${n}</b></button>`,
    ),
    ...Array.from({ length: Math.max(0, crates - boxes.length) }, () => '<span class="box is-empty"></span>'),
    ...(next
      ? [
          `<button type="button" class="box is-new" data-do="crate:${next}"${content.shop[next].price > store.me.stars ? ' aria-disabled="true"' : ''} title="${text(content.shop[next]).name}"><span>Noch eine</span><b>${content.shop[next].price}${STAR}</b></button>`,
        ]
      : []),
  ];
  const pocket = some(hold).filter(([good]) => !content.goods[good].crate);
  const want = Object.assign({}, ...to.filter((id) => !homeward(id)).map(wanted));
  const packs = to.map((id) => [id, packed(id)]).filter(([, goods]) => some(goods).length);
  const here = some(store.isle.store).sort(([a], [b]) => Boolean(want[b]) - Boolean(want[a]));
  return `<div class="hold">${slots.join('')}</div>
    ${pocket.length ? `<p class="pocket">In der Tasche: ${pocket.map(([good, n]) => `<button type="button" data-do="unload:${good}:${n}" title="Hierlassen">${ware(good)}${count(good, n)}</button>`).join('')}</p>` : ''}
    ${packs.map(([id, goods]) => `<button type="button" class="act-button is-pack" data-do="pack:${id}"><span>${homeward(id) ? 'Alles einladen, was passt' : `Einpacken, was ${text(content.islands[id]).name} sucht`}</span>${row(goods, { plus: '' })}</button>`).join('')}
    <h3>${homeward(store.me.at) ? 'Im Lager' : 'Am Steg'}</h3>${here.length ? `<div class="stock">${here.map(([good, n]) => `<button type="button" class="tile is-good" data-do="load:${good}"${handful(good) ? '' : ' aria-disabled="true"'}>${ware(good)}<span>${count(good, n)}</span>${want[good] ? '<em class="price is-own">gesucht</em>' : ''}</button>`).join('')}</div>` : '<p class="lead">Hier liegt noch nichts.</p>'}`;
}

/** What the buttons of the hold set in motion. done(): draws what has changed. where(): { flights, shore }, who lets the crates fly, and from where. */
export function cargo(game, done, where) {
  const { noise } = game;
  /** The crates fly to their places on deck, or away from there. What needs no new crate flies as it is. */
  function fly(goods, aboard) {
    const { flights, shore } = where();
    const { boat, hold } = game;
    const { came, went } = hold.look();
    const [land, deck] = [() => shore, () => boat.middle];
    for (const n of came) hold.put(n, false);
    const crates = aboard
      ? came.map((n) => ({
          good: hold.slots[n].good,
          from: land,
          to: () => hold.spot(n),
          stays: true,
          land: () => hold.put(n),
        }))
      : went.map(([n, good]) => ({ good, from: () => hold.spot(n), to: land }));
    const loose = Object.keys(goods)
      .filter((good) => !crates.some((one) => one.good === good))
      .map((good) => ({ good, loose: true, from: aboard ? land : deck, to: aboard ? deck : land }));
    // Whoever leaves meanwhile has everything in its place.
    flights.crates([...crates, ...loose], { each: noise.crate }).then(() => came.forEach((n) => hold.put(n)));
  }
  /** aboard: which way it goes, null if nothing does. */
  const act = (action, aboard = null) => {
    const outcome = store.act(action);
    if (outcome.ok) {
      if (aboard === null) noise.star();
      else fly(action.goods, aboard);
    } else {
      noise.no();
      game.hint(because(outcome, action), 4);
    }
    done();
  };
  return {
    load(good) {
      act({ do: 'load', goods: { [good]: handful(good) || 1 } }, true);
    },
    unload: (good, n) => act({ do: 'unload', goods: { [good]: Number(n) } }, false),
    pack: (to) => act({ do: 'load', goods: packed(to) }, true),
    crate: (which) => act({ do: 'buy', ware: which }),
  };
}
