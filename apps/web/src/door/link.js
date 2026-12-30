/*
 * The household as the game sees it: the world that everybody shares, what the page notes for its player, and who else
 * is there. What the player does shows at once, and the server says later whether it has worked (Mirror).
 */
import { Mirror } from '@wimpelbucht/protocol';
import { Line } from './line.js';
import { isOld } from './opened.js';

/** After so much time what has been noted is on its way to the server, in milliseconds. */
const SOON = 600;

export class Link {
  /** Who plays here. */
  player;
  /** Everybody in the household by their ids: { about, here, on }. */
  members = {};
  /** What was noted for the player the last time, as text. */
  notes = null;
  /** The page and the content that belong to the server: { build, content }. */
  latest = null;
  /** The game has become another one, and this page only waits to load itself again. */
  #left = false;
  #mirror = null;
  #about = null;
  #told = null;
  #waits = 0;
  #ears = new Set();
  #first = null;

  /** version: the name under which the server keeps this content. */
  constructor({ player, content, version }) {
    Object.assign(this, { player, content, version });
    /** It holds as soon as the world has arrived. */
    this.ready = new Promise((done) => (this.#first = done));
    this.line = new Line({
      player,
      hear: (message) => this.#hear(message),
      turn: (state) => this.#tell({ what: 'line', state }),
    });
    // Whoever shuts the page right after something does not lose it.
    addEventListener('pagehide', () => this.#hasten());
    document.addEventListener('visibilitychange', () => document.hidden && this.#hasten());
  }

  get world() {
    return this.#mirror.world;
  }
  get isLeft() {
    return this.#left;
  }
  act(action) {
    return this.#mirror.act(action);
  }
  /**
   * hear(change): a deed of somebody else, { what: 'deed', by, action, news, before }, or what has come to nothing
   * after all: { what: 'refused', action, reason, goods }. 'whole': everything may look different. 'member': somebody
   * has come, gone, moved or changed clothes: { who }. 'line': { state }. 'old': the game has become another one, and
   * this page has to load itself again.
   */
  on(hear) {
    this.#ears.add(hear);
    return () => this.#ears.delete(hear);
  }
  #tell(change) {
    for (const hear of this.#ears) hear(change);
  }

  /** Keeps what the page notes for its player, and what the others see of them. */
  keep(notes, about) {
    if (notes === this.notes && about === this.#about) return;
    Object.assign(this, { notes });
    this.#about = about;
    this.#waits ||= setTimeout(() => this.#send(), SOON);
  }
  #hasten() {
    if (this.#waits) this.#send();
  }
  #send() {
    clearTimeout(this.#waits);
    this.#waits = 0;
    const { notes: before = null, about: looks = null } = this.#told ?? {};
    if (this.line.state !== 'open') return;
    if (this.notes !== null && this.notes !== before) this.line.say({ t: 'notes', notes: this.notes });
    if (this.#about && this.#about !== looks) {
      const about = JSON.parse(this.#about);
      this.members[this.player].about = about;
      this.line.say({ t: 'about', about });
    }
    this.#told = { notes: this.notes, about: this.#about };
  }
  /** Where the player is right now. */
  here(here) {
    this.line.say({ t: 'here', here });
  }
  /** Nobody is at the page any more, or somebody is again. */
  away(away) {
    this.line.say({ t: 'away', away });
  }

  #hear(message) {
    if (this.#left) return;
    const { t, who } = message;
    if (t === 'world') this.#begin(message);
    else if (t === 'about' || t === 'here') {
      this.members[who] = { about: null, here: null, ...this.members[who], [t]: message[t], on: true };
      this.#tell({ what: 'member', who });
    } else if (t === 'gone') {
      this.members[who] = { about: null, ...this.members[who], here: null, on: false };
      this.#tell({ what: 'member', who });
    } else {
      const change = this.#mirror?.hear(message);
      if (change && change.what !== 'lost') this.#tell(change);
    }
  }
  #begin(message) {
    const { members, notes, build, content } = message;
    this.members = members;
    this.latest = { build, content };
    if (!this.#mirror) {
      this.#mirror = new Mirror(this.content, message, (say) => this.line.say(say));
      this.notes = notes;
      this.#told = { notes, about: null };
      this.#first();
      return;
    }
    // What was noted while there was no line has not arrived. Nobody else notes anything for this player.
    this.#told = { notes, about: null };
    // The line opens only after this message has been heard.
    setTimeout(() => this.#send(), 0);
    if (isOld(this.latest, this.version)) {
      this.#left = true;
      this.#mirror.leave(message);
      this.#tell({ what: 'old' });
      return;
    }
    const before = this.world;
    this.#mirror.hear(message);
    this.#mirror.repeat();
    this.#tell({ what: 'whole', before });
  }
}
