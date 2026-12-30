/*
 * The first steps on land: how one looks around and walks, what the note at the top is for, what comes of a crate, and
 * when a day is over. There is a slip of paper for each of them, one after the other, and only when there is a chance to
 * do it. One learns it by doing it, and whoever does it unasked is not told. Everybody of a household has their own, and
 * can put them away in the settings and get them out again.
 */
import { roofless, roofReady, sowing } from './goals.js';
import { Slip } from './slip.js';
import { content, store } from './store.js';
import { whereIs } from './where.js';

const touch = () => matchMedia('(pointer: coarse)').matches;
const tap = () => (touch() ? 'Tipp' : 'Klick');
const home = () => ({ at: 'home' });
/** Whoever is out and about right now and belongs to nobody of the household. */
const residents = ({ guide }) => guide.people.filter(({ plays }) => !plays);
const nearest = (list, { x, z }) =>
  [...list].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] ?? null;
/** Does the next idea still take something? */
const lacks = ({ hud }) => Object.entries(hud.goal?.goods ?? {}).some(([good, n]) => (store.reach[good] ?? 0) < n);

/**
 * said, picture: how it is put. can(game): is there a chance to do it right now? done(game): has it come about? All the
 * others say so themselves, see knows(). at(game): where it leads, as where.js wants it, or as { x, z, who }. far:
 * whoever has walked so many metres with the slip in front of them gets along without it.
 */
const STEPS = [
  {
    id: 'look',
    picture: () => 'turn',
    far: 14,
    said: () =>
      `${touch() ? 'Wisch über das Bild.' : 'Halt die Maus gedrückt und zieh.'} So siehst du, was hinter dir los ist.`,
  },
  {
    id: 'walk',
    picture: () => 'step',
    said: () =>
      touch()
        ? 'Tipp auf den Boden, dann läufst du hin.'
        : 'Klick auf den Boden, dann läufst du hin. Mit den Pfeiltasten geht es auch.',
  },
  {
    id: 'note',
    picture: () => 'pennant',
    far: 45,
    can: lacks,
    said: () =>
      `Oben links steht immer die nächste Idee. ${tap()} auf das, was dir noch fehlt, dann zeigt dir die Karte, wo du es findest.`,
  },
  {
    id: 'take',
    picture: () => 'crate',
    far: 150,
    // One stalk of reed is not a roof yet.
    done: ({ lessons }) => (roofless() ? roofReady() : lessons.picked),
    said: () =>
      'Was wild wächst oder herumliegt, nimmst du im Vorbeilaufen mit. Es landet im Lager, das ist die Kiste oben rechts.',
  },
  {
    id: 'roof',
    picture: () => 'build',
    far: 130,
    at: home,
    can: () => roofless() && roofReady(),
    said: () =>
      'An allem, womit du etwas machen kannst, hängen Zeichen. Geh zu deiner Kiste und such dir da ein Dach aus.',
  },
  {
    id: 'build',
    picture: () => 'build',
    far: 40,
    at: home,
    can: () => !roofless(),
    said: () => 'Jetzt wird ein Haus daraus. Mit „Umbauen“ kommen Zimmer, Farben und Möbel dazu. Planen kostet nichts.',
  },
  {
    id: 'beds',
    picture: () => 'sprout',
    far: 70,
    at: () => ({ at: 'bed' }),
    can: sowing,
    said: () => `Vor deinem Haus warten leere Beete. ${tap()} eins an, dann liegt bereit, was du dort säen kannst.`,
  },
  {
    // This one waits until it is needed, on whatever day that is.
    id: 'tend',
    picture: ({ lessons }) => lessons.lies,
    can: ({ lessons }) => lessons.lies !== null,
    said: ({ lessons }) =>
      lessons.lies === 'can'
        ? `Hier hat etwas Durst. ${tap()} es an, dann steht die Kanne für dich bereit.`
        : `Hier ist etwas reif. ${tap()} es an, dann liegt der Korb für dich bereit.`,
  },
  {
    id: 'talk',
    picture: () => 'talk',
    far: 120,
    at: (game) => nearest(residents(game), game.guide.from),
    can: (game) => residents(game).length > 0,
    said: () => `Hier wohnen noch andere. ${tap()} jemanden an, und ihr kommt ins Gespräch.`,
  },
  {
    id: 'sleep',
    picture: () => 'moon',
    far: 130,
    at: home,
    said: () =>
      store.link
        ? 'Ein Tag dauert hier, solange ihr wollt. Er endet erst, wenn alle sich in ihrem Haus schlafen legen. Über Nacht wächst alles nach.'
        : 'Ein Tag dauert hier, solange du willst. Er endet erst, wenn du dich in deinem Haus schlafen legst. Über Nacht wächst alles nach.',
  },
];
/** Whoever has done one of these knows how. The names are those of the rules. */
const DEEDS = {
  build: 'roof',
  plant: 'beds',
  sprinkle: 'tend',
  water: 'tend',
  pluck: 'tend',
  harvest: 'tend',
  sleep: 'sleep',
};
/** As soon as the tools lie there for the first time, one is told what to do with them. */
const DRAW = 'draw';
const DRAWN = {
  can: 'Zieh die Kanne über alles, was Durst hat.',
  basket: 'Zieh den Korb über alles, was reif ist.',
  bag: 'Zieh den Samen über freie Beete.',
  field: 'Zieh den Samen über das Feld.',
};
/** what: the good that comes with the tool, if there is one. */
const drawnOver = (tool, what) => DRAWN[content.crops[what] ? 'field' : tool];
const LAST = {
  id: 'last',
  picture: () => 'feast',
  at: () => ({ at: 'jetty' }),
  said: () => 'Mehr musst du nicht wissen. Den Rest sagt dir der Zettel oben links, und am Steg wartet dein Boot.',
};
/** Whoever has learned one of these has played before there were slips of paper, and knows their way around. */
const BEFORE = ['pick', 'point', 'map'];
/** A slip waits until nothing else has gone on for so many seconds. What one has just done stays so long, the last one so long. */
const [WAITS, STAYS, LASTS] = [1.2, 1.3, 11];

export class Lessons {
  /** What is to be read right now, one of the steps, or null. */
  now = null;
  /** The tool that would lie there if one clicked on what is ripe or thirsty close by, or null. */
  lies = null;
  /** Has one picked something up? */
  picked = false;
  /** How far the camera has been turned by hand, in radians, and how far one has walked, in all and with this slip. */
  #turned = 0;
  #walked = 0;
  #far = 0;
  #steps = null;
  #quiet = 0;
  #looked = 0;
  /** Until then the slip stays as it is. */
  #until = 0;
  /** All is learned, and nobody has said so yet. */
  #over = false;

  constructor(game) {
    this.game = game;
    this.slip = new Slip({
      ask: () => this.#lead(),
      off: () => {
        this.turn(false);
        game.hint('Die ersten Schritte sind aus. In den Einstellungen gehen sie wieder an.', 6);
      },
      moved: game.makeRoom,
    });
  }

  /* ---------------------------------------------------------------- what the settings say */

  #has(id) {
    const { lessons = [] } = store.self.seen;
    return lessons.includes(id) || BEFORE.some((one) => lessons.includes(one));
  }
  get #row() {
    return STEPS.map(({ id }) => this.#has(id));
  }
  /** How many there are, and how many of them one knows. */
  get all() {
    return STEPS.length;
  }
  get known() {
    return this.#row.filter(Boolean).length;
  }
  get on() {
    return !store.self.seen.unasked && this.known < this.all;
  }
  /** Whoever knows it all and wants to be told again begins anew. */
  turn(on) {
    const { seen } = store.self;
    seen.unasked = !on;
    if (on && this.known === this.all) {
      Object.assign(seen, { lessons: [], builder: 0 });
      Object.assign(this, { picked: false });
      this.#turned = 0;
      this.#walked = 0;
    }
    this.#over = false;
    this.#until = 0;
    this.#hush();
    store.save();
  }

  /* ---------------------------------------------------------------- what one does */

  /** Learned by doing. */
  knows(id) {
    if (store.probing || this.#has(id)) return;
    const { game, now, slip } = this;
    const { seen } = store.self;
    const was = this.on;
    seen.lessons = [...(seen.lessons ?? []), id];
    // Nobody is shown the same thing again tomorrow because the page was closed right after it.
    store.save();
    if (was && !this.on) this.#over = true;
    if (!slip.shown) return;
    if (now?.id === id) {
      slip.tick(this.#row);
      game.noise.learned();
      this.#until = game.clock + STAYS;
    } else slip.hang(this.#row, STEPS.indexOf(now));
  }
  /** The camera has been turned by hand, by so much. */
  turned(by) {
    this.#turned += Math.abs(by);
    if (this.#turned > 0.9) this.knows('look');
  }
  /** What the rules have allowed. */
  did({ do: what }) {
    if (what === 'gather') this.picked = true;
    else if (DEEDS[what]) this.knows(DEEDS[what]);
  }
  /** Somebody has clicked on what waits close by, and need not be told that one can. */
  tries() {
    if (this.lies) this.knows('tend');
  }
  /** Somebody has only touched the tool, and is told what else one can do with it. */
  touched(tool, what) {
    this.game.hint(drawnOver(tool, what), 5);
  }

  /* ---------------------------------------------------------------- the slips */

  #hush() {
    this.now = null;
    this.#far = 0;
    this.slip.hide();
    delete document.body.dataset.slip;
  }
  /** One goes somewhere else, and is told there what there is to learn. */
  leave() {
    this.#hush();
    this.#until = 0;
    this.#quiet = 0;
    this.#steps = null;
  }
  /** Shows where it leads. */
  #lead() {
    const { game, now } = this;
    const to = now?.at?.(game);
    const at = to && ('x' in to ? { x: to.x, z: to.z, who: to.who, high: 2.2 } : whereIs(to, game.guide.place));
    if (at) game.pointer.show(at, game.chapter.terrain, 9);
  }
  /** What there is to be told, if anything. */
  #next(asks) {
    const { game } = this;
    const tools = this.#has(DRAW) ? [] : (asks()?.buttons ?? []).filter(({ tool }) => tool);
    if (tools.length) {
      const [name, what] = (tools.find(({ main }) => main) ?? tools[0]).tool.split(':');
      return { id: DRAW, picture: () => (name === 'bag' ? 'sprout' : name), said: () => drawnOver(name, what) };
    }
    for (const step of STEPS) {
      if (this.#has(step.id)) continue;
      if (step.done?.(game)) this.knows(step.id);
      else if (step.can?.(game) ?? true) return step;
    }
    return null;
  }
  /**
   * With every picture out of doors. walked: how far one has come so far. busy: something else goes on. waits(): for which
   * tool something waits close by. asks(): the signs of a garden or a field that somebody has asked about.
   */
  move(dt, { walked, busy, waits, asks }) {
    const { game, slip } = this;
    const steps = Math.max(0, walked - (this.#steps ?? walked));
    this.#steps = walked;
    this.#walked += steps;
    if (slip.shown) this.#far += steps;
    if (this.#walked > 3) this.knows('walk');
    if (store.probing) return;
    this.#quiet = busy ? 0 : this.#quiet + dt;
    if (game.clock < this.#until) return;
    if (this.#until) {
      this.#until = 0;
      this.#hush();
    }
    if (this.#over) {
      if (this.#quiet < WAITS) return;
      this.#over = false;
      this.#tell(LAST);
      this.#until = game.clock + LASTS;
      return;
    }
    if (!this.on) {
      if (this.now) this.#hush();
      return;
    }
    if (this.now?.far && this.#far > this.now.far) {
      const { id } = this.now;
      this.#hush();
      this.knows(id);
      return;
    }
    this.#looked += dt;
    if (this.#looked > 0.2) {
      this.#looked = 0;
      this.lies = waits();
      const next = this.#next(asks);
      if (this.#until || this.#over) return;
      if (next?.id !== this.now?.id || (slip.shown && next && next.said(game) !== slip.shown)) {
        this.#hush();
        this.now = next;
        // Whoever has just got a tool wants to know at once what it is for.
        if (next?.id !== DRAW) this.#quiet = Math.min(this.#quiet, WAITS - 0.5);
      }
    }
    if (busy) slip.hide();
    else if (this.now && !slip.shown && (this.#quiet > WAITS || this.now.id === DRAW)) this.#tell(this.now);
  }
  #tell(step) {
    const { game, slip } = this;
    this.now = step;
    document.body.dataset.slip = step.id;
    slip.show(step.said(game), step.picture(game), this.#row, STEPS.indexOf(step));
    if (!game.guide.aim) this.#lead();
  }
}
