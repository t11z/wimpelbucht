/*
 * The world as this page has it. Whatever happens to it goes through the rules: the page asks, the rules answer, and
 * what has changed comes back as news. Whoever plays alone has the whole world in the browser. That of a household lies
 * on its server, and what the others do comes back as news in the same way (door/link.js).
 */
import * as rules from '@wimpelbucht/rules/play';
import { content } from '../content.js';
import { opened } from '../door/opened.js';
import { START } from '../voyage/boat.js';
import { washed } from '../voyage/choices.js';
import { aboutOf } from './about.js';
import { furnished, helped, turned } from './probe.js';

export { content };

const { link } = opened;
// Whoever loads this before somebody has come in would play alone, and nobody would notice.
if (!link && import.meta.env.MODE !== 'alone') throw new Error('the game begins before anybody has come in');
/** Who plays here. */
export const ME = link?.player ?? 'me';
const KEY = 'wimpelbucht.ausschnitt';
/** The bay to look around in is kept beside the own one, and always in this browser. */
const PROBE = link ? `wimpelbucht.probe.${ME}` : `${KEY}.probe`;
/** Somebody of a household wants to look around there, once the page is loaded again. */
const ASIDE = 'wimpelbucht.probe';
const FORMAT = 1;

/** What somebody is like at home, where they live by now. */
export const homeNow = (who) => rules.homeNow(content, store.world, who);

/** Clothes and parts of the boat are wares like any other: "hat krone" is sold as "hat-krone". */
export const wareOf = (piece) => piece.replace(' ', '-');
const pieces = Object.values(content.shop).flatMap(({ piece }) => (piece ? [piece] : []));

/** What belongs to the player but not to the rules: how one looks, what one is called, and the boat. */
const nobody = () => ({
  recipe: washed(),
  name: '',
  flag: { sign: 'stern', a: '#27BFB0', b: '#FFF3C4' },
  boat: { ...START },
  crew: null,
  /**
   * seen: what has been told once already; hello, the islands where one has introduced oneself. ready: somebody has
   * been to the sewing room.
   * sea: which places were seen from the boat, and the pennant on the chart.
   */
  seen: {},
  ready: false,
  folded: false,
  sea: { met: [], flag: null, opened: false },
});

/** The islands where one has introduced oneself. As long as there was only one of them, a yes was enough. */
const known = () => (self.seen.hello === true ? content.start.charted.slice(0, 1) : (self.seen.hello ?? []));

const listeners = new Set();
let world = null;
let self = nobody();
let storage = null;
/** Is this the bay to look around in? */
let probing = Boolean(link && sessionStorage.getItem(ASIDE));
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

/** Does everybody see what happens here? */
const shared = () => link !== null && !probing;

export const store = {
  content,
  by: ME,
  get world() {
    return shared() ? link.world : world;
  },
  get me() {
    return this.world.players[ME];
  },
  get self() {
    return self;
  },
  /** The island one stands on. */
  get isle() {
    return this.world.islands[this.me.at];
  },
  get home() {
    return this.world.islands[content.start.home];
  },
  get about() {
    return content.islands[this.me.at];
  },
  /** The household, as long as one is really there. */
  get link() {
    return shared() ? link : null;
  },
  get keeps() {
    return storage !== null;
  },
  /** Has one introduced oneself to whoever lives on this island? */
  knows: (island) => known().includes(island),
  meets(island) {
    self.seen.hello = [...new Set([...known(), island])];
  },
  /** What is swapped where one is, as it is today. */
  get trades() {
    return rules.offersAt(content, this.world, this.me.at);
  },
  /** What is at hand here: the store of the island and the hold. */
  get reach() {
    return rules.sum(this.isle.store, this.me.hold, rules.inHand(this.me));
  },

  /** Goes on where one stopped, or begins. A snapshot from the page itself comes first. */
  open(snapshot = null) {
    if (link) {
      self = { ...nobody(), ...JSON.parse(link.notes ?? '{}') };
      if (probing) this.aside(storage?.getItem(PROBE));
      return true;
    }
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
    if (shared()) {
      link.keep(JSON.stringify(self), self.ready ? JSON.stringify(aboutOf(self)) : null);
      return;
    }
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

  /** The own bay as it moves in with a household (door/box.js), or null if there is nothing to pack. */
  get moves() {
    if (link) return null;
    const mine = probing ? JSON.parse(waits ?? storage?.getItem(KEY) ?? 'null') : { world, self };
    if (!mine?.self.ready) return null;
    const me = { ...nobody(), ...mine.self };
    return { format: 1, world: mine.world, players: { [ME]: { about: aboutOf(me), notes: JSON.stringify(me) } } };
  },

  get probing() {
    return probing;
  },
  /** Over into the bay to look around in, as oneself, or back into the own one. Both wait as they were left. */
  async probe(on) {
    if (on === probing) return;
    this.save();
    if (link) {
      // Everybody has the first lot there, so the page has to begin anew.
      if (on) sessionStorage.setItem(ASIDE, 'yes');
      else sessionStorage.removeItem(ASIDE);
      location.reload();
      await new Promise(() => {});
    }
    if (!on) {
      // Without a place to keep it, the own bay has waited here.
      this.open(storage ? null : waits);
      if (!storage) probing = false;
      return;
    }
    waits = this.snapshot();
    probing = true;
    this.aside(storage?.getItem(PROBE));
  },
  /** Puts oneself into the bay to look around in. before: how it was left the last time, if ever. */
  aside(before) {
    const mine = self;
    let saved = null;
    try {
      saved = before ? read(before) : null;
    } catch {
      saved = null;
    }
    world = saved ? helped(content, saved.world, ME) : furnished(content, ME);
    world.players[ME].at = content.start.home;
    world.players[ME].voyage = null;
    self = {
      ...nobody(),
      ...structuredClone(mine),
      crew: null,
      ready: true,
      folded: true,
      seen: { ...saved?.self.seen, hello: [...content.start.charted] },
      sea: { met: [...content.start.charted, 'piano'], flag: null, opened: true },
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
    const before = this.world;
    const outcome = shared() ? link.act(action) : rules.apply(content, world, ME, action);
    if (!outcome.ok) return outcome;
    if (!shared()) ({ world } = outcome);
    this.save();
    for (const hear of listeners) hear(action, outcome.news, before, ME);
    return outcome;
  },
  /** The reason why something would not work, or null. With what is missing, for the words. */
  why(action) {
    const outcome = rules.apply(content, this.world, ME, action);
    return outcome.ok ? null : { reason: outcome.reason, goods: outcome.goods };
  },
  can(action) {
    return rules.apply(content, this.world, ME, action).ok;
  },
  /** hear(action, news, before, by) after everything that has happened, whoever has done it. */
  on(hear) {
    listeners.add(hear);
    return () => listeners.delete(hear);
  },
  owns: (piece) => store.me.owned.includes(wareOf(piece)),
  /** All clothes and parts of the boat that have been bought. */
  get pieces() {
    return pieces.filter((piece) => this.owns(piece));
  },

  /** How much of a crossing has gone by, 0 to 1. The rules count its hours when the boat lands. */
  afloat: 0,
  /** How late it is, in minutes since midnight: as late as much has been done. */
  get clock() {
    return Math.min(content.calendar.hours.late * 60, this.world.time + this.afloat * content.calendar.takes.land);
  },
};

link?.on(({ what, by, action, news, before }) => {
  if (what === 'deed' && shared()) for (const hear of listeners) hear(action, news, before, by);
});

/** What the page held just before a new version of it took over. Nobody waits for that longer than a moment. */
const { hot } = window.claude ?? {};
const kept = await Promise.race([
  new Promise((done) => (hot?.ready ? hot.ready(done) : done(hot?.data))),
  new Promise((done) => setTimeout(done, 1500)),
]);
store.open(kept?.spiel ?? null);
/** Has this page gone on where the one before it has been a moment ago? Then nobody has to begin anew. */
export const resumed = Boolean(kept?.spiel);
