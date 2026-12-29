/*
 * The world in this browser. Whatever happens to it goes through the rules: the page asks, the rules
 * answer, and what has changed comes back as news. A server can take the place of this module later.
 */
import { content as shipped } from 'virtual:content';
import * as rules from '@wimpelbucht/rules/play';
import { PRICES, START } from '../voyage/boat.js';
import { SHOP, washed } from '../voyage/choices.js';
import { furnished, turned } from './probe.js';

const KEY = 'wimpelbucht.ausschnitt';
/** The bay to look around in is kept beside the own one. */
const PROBE = `${KEY}.probe`;
const FORMAT = 1;
export const ME = 'me';

/** Clothes and parts of the boat are wares like any other: "hat krone" is sold as "hat-krone". */
export const wareOf = (piece) => piece.replace(' ', '-');
const pieces = [
  ...SHOP.map(([place, kind, name, price]) => [`${place} ${kind}`, name.replaceAll('\u00AD', ''), price]),
  ...Object.entries(PRICES).map(([piece, price]) => [piece, piece, price]),
];
const wares = pieces.map(([piece, name, price]) => ({ id: wareOf(piece), price, texts: { de: { name } } }));
export const content = {
  ...shipped,
  shop: { ...shipped.shop, ...Object.fromEntries(wares.map((ware) => [ware.id, ware])) },
};

/** What belongs to the player but not to the rules: how one looks, what one is called, and the boat. */
const nobody = () => ({
  recipe: washed(),
  name: '',
  flag: { sign: 'stern', a: '#27BFB0', b: '#FFF3C4' },
  boat: { ...START },
  crew: null,
  /**
   * seen: what has been told once already. ready: somebody has been to the sewing room.
   * sea: which places were seen from the boat, and the pennant on the chart.
   */
  seen: {},
  ready: false,
  folded: false,
  sea: { met: [], flag: null, opened: false },
});

const listeners = new Set();
let world = null;
let self = nobody();
let storage = null;
/** Is this the bay to look around in? */
let probing = false;
let waits = null;
try {
  storage = window.localStorage;
  storage.setItem(`${KEY}.test`, '1');
  storage.removeItem(`${KEY}.test`);
} catch {
  storage = null;
}

/** A saved world is only taken if this page can go on with it. */
function read(text) {
  const saved = JSON.parse(text);
  if (saved?.format !== FORMAT || saved.world?.format !== 1 || !saved.world.players?.[ME]) return null;
  // Whoever has begun with older rules goes on with the new ones.
  return { ...saved, world: rules.renew(content, saved.world) };
}

export const store = {
  content,
  by: ME,
  get world() {
    return world;
  },
  get me() {
    return world.players[ME];
  },
  get self() {
    return self;
  },
  /** The island one stands on. */
  get isle() {
    return world.islands[world.players[ME].at];
  },
  get home() {
    return world.islands[content.start.home];
  },
  get about() {
    return content.islands[world.players[ME].at];
  },
  get keeps() {
    return storage !== null;
  },
  /** What is at hand here: the store of the island and the hold. */
  get reach() {
    return rules.sum(this.isle.store, this.me.hold, rules.inHand(this.me));
  },

  /** Goes on where one stopped, or begins. A snapshot from the page itself comes first. */
  open(snapshot = null) {
    let saved = null;
    const text = snapshot ?? storage?.getItem(KEY) ?? null;
    try {
      saved = text ? read(text) : null;
    } catch (trouble) {
      console.error(trouble);
    }
    // What cannot be read is not thrown away. A later version may know how.
    if (text && !saved && snapshot === null) storage?.setItem(`${KEY}.unread`, text);
    probing = Boolean(saved?.probing);
    if (saved) ({ world } = saved);
    else this.begin();
    self = { ...nobody(), ...saved?.self };
    return Boolean(saved);
  },
  begin(seed = Math.floor(Math.random() * 2 ** 31)) {
    self = nobody();
    world = rules.newWorld(content, seed);
    this.act({ do: 'come' });
  },
  snapshot: () => JSON.stringify({ format: FORMAT, world, self, ...(probing ? { probing } : {}) }),
  save() {
    try {
      storage?.setItem(probing ? PROBE : KEY, this.snapshot());
    } catch {
      // Without a place to keep it, the world lasts as long as the page is open.
    }
  },
  forget() {
    storage?.removeItem(KEY);
    this.begin();
  },

  get probing() {
    return probing;
  },
  /** Over into the bay to look around in, as oneself, or back into the own one. Both wait as they were left. */
  probe(on) {
    if (on === probing) return;
    this.save();
    const mine = self;
    const before = on ? storage?.getItem(PROBE) : this.snapshot();
    if (!on) {
      // Without a place to keep it, the own bay has waited here.
      this.open(storage ? null : waits);
      if (!storage) probing = false;
      return;
    }
    waits = this.snapshot();
    probing = true;
    let saved = null;
    try {
      saved = before ? read(before) : null;
    } catch {
      saved = null;
    }
    world = saved?.world ?? furnished(content, ME);
    world.players[ME].at = content.start.home;
    world.players[ME].voyage = null;
    self = {
      ...nobody(),
      ...structuredClone(mine),
      crew: null,
      ready: true,
      folded: true,
      seen: { ...saved?.self.seen, lessons: mine.seen.lessons, hello: true },
      sea: { met: ['norway', 'piano'], flag: null, opened: true },
    };
    this.save();
  },
  /** Only there: another season, another weather, another hour. */
  turn(to) {
    if (!probing) return;
    world = turned(content, world, to);
    this.save();
  },

  /** Does it and tells everybody who draws the world. Returns the outcome of the rules. */
  act(action) {
    const before = world;
    const outcome = rules.apply(content, world, ME, action);
    if (!outcome.ok) return outcome;
    ({ world } = outcome);
    this.save();
    for (const hear of listeners) hear(action, outcome.news, before);
    return outcome;
  },
  /** The reason why something would not work, or null. With what is missing, for the words. */
  why(action) {
    const outcome = rules.apply(content, world, ME, action);
    return outcome.ok ? null : { reason: outcome.reason, goods: outcome.goods };
  },
  can(action) {
    return rules.apply(content, world, ME, action).ok;
  },
  /** hear(action, news, before) after everything that has happened. */
  on(hear) {
    listeners.add(hear);
    return () => listeners.delete(hear);
  },
  owns: (piece) => world.players[ME].owned.includes(wareOf(piece)),
  /** All clothes and parts of the boat that have been bought. */
  get pieces() {
    return pieces.map(([piece]) => piece).filter((piece) => this.owns(piece));
  },

  /** How much of a crossing has gone by, 0 to 1. The rules count its hours when the boat lands. */
  afloat: 0,
  /** How late it is, in minutes since midnight: as late as much has been done. */
  get clock() {
    return Math.min(content.calendar.hours.late * 60, world.time + this.afloat * content.calendar.takes.land);
  },
};
