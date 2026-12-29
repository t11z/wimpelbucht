/* The first steps on land: how one walks, and whom one asks for the way. Whoever knows it already is not told. */
import { content, store } from './store.js';

const touch = () => matchMedia('(pointer: coarse)').matches;
/** done: has it been understood? said: how it is put. */
const LESSONS = [
  {
    id: 'walk',
    far: 4,
    said: () =>
      touch()
        ? 'Tipp auf den Boden, dann läufst du dorthin. Wenn du wischst, drehst du dich um.'
        : 'Klick auf den Boden, dann läufst du dorthin. Pfeiltasten gehen auch. Mit gedrückter Maus drehst du dich um.',
  },
  {
    id: 'point',
    far: 18,
    said: () =>
      `${touch() ? 'Tipp' : 'Klick'} etwas an, dann passiert etwas. Wo mehr geht als eins, suchst du dir ein Zeichen aus.`,
  },
  { id: 'note', far: 34, said: () => 'Du suchst etwas? Tipp auf den Zettel oben links, dann siehst du, wo es liegt.' },
];
/** This one waits until it is needed, on whatever day that is. lies: the tool that would lie there. */
const PICK = {
  id: 'pick',
  far: Infinity,
  soon: 0.4,
  lies: 'basket',
  said() {
    const how = `${touch() ? 'Tipp' : 'Klick'} es an, dann`;
    return {
      basket: `Hier ist etwas reif. ${how} liegt der Korb für dich bereit.`,
      can: `Hier hat etwas Durst. ${how} steht die Kanne für dich bereit.`,
    }[this.lies];
  },
};
/** And this one until the tools lie there for the first time. draws: which of them. */
const DRAW = {
  id: 'draw',
  far: Infinity,
  soon: 0,
  draws: 'can',
  said() {
    return {
      can: 'Zieh die Kanne über alles, was Durst hat.',
      basket: 'Zieh den Korb über alles, was reif ist.',
      bag: 'Zieh den Samen über freie Beete.',
      field: 'Zieh den Samen über das Feld.',
    }[this.draws];
  },
};
/** This one comes last, also to those who have been here for a while. */
const MAP = {
  id: 'map',
  far: 60,
  said: () => 'Unten links ist deine Karte. Tipp darauf, dann wird sie groß und zeigt dir, wo es was gibt.',
};

export class Lessons {
  constructor(game) {
    this.game = game;
    this.quiet = 0;
  }
  /** Learned by doing, by what: 'walk', 'point', 'note', 'pick', 'draw' or 'map'. */
  knows(id) {
    const { seen } = store.self;
    if (seen.lessons?.includes(id)) return;
    seen.lessons = [...(seen.lessons ?? []), id];
    if (this.now?.id === id) this.hush();
    this.from = null;
  }
  /** Takes back what it has said, if it can still be read. */
  hush() {
    if (document.getElementById('hint').textContent === this.now.said()) this.game.hint();
    this.now = null;
  }
  /** Whoever has clicked on something like that need not be told to. tool: they have only touched it, and not drawn it. */
  shows(tool = null) {
    this.knows(PICK.id);
    if (!tool) return;
    DRAW.draws = tool;
    this.game.hint(DRAW.said(), 5);
  }
  /**
   * Only in the first days, and never in the middle of something. walked: how far one has come so far. waits(): for which
   * tool something waits close by. asks(): the signs of a garden or a field that somebody has asked about.
   */
  move(dt, { walked, busy, waits, asks }) {
    const { game } = this;
    const learned = store.self.seen.lessons ?? [];
    const first = store.world.day < 3 ? LESSONS.find(({ id }) => !learned.includes(id)) : null;
    const tools = learned.includes(DRAW.id) ? [] : (asks()?.buttons ?? []).filter(({ tool }) => tool);
    if (tools.length && this.now !== DRAW) {
      const [name, what] = (tools.find(({ main }) => main) ?? tools[0]).tool.split(':');
      DRAW.draws = content.crops[what] ? 'field' : name;
    }
    const lies = tools.length || learned.includes(PICK.id) ? null : waits();
    const lesson = tools.length ? DRAW : lies ? PICK : (first ?? (learned.includes(MAP.id) ? null : MAP));
    if (this.now && this.now !== lesson) this.hush();
    if (lies && this.now !== PICK) PICK.lies = lies;
    if (!lesson) return;
    this.from ??= walked;
    if (walked - this.from > lesson.far) {
      this.knows(lesson.id);
      return;
    }
    const box = document.getElementById('hint');
    // While somebody talks or something happens, it is not the time to learn how to walk.
    if (busy && this.now) this.hush();
    const silent = box.classList.contains('is-gone');
    this.quiet = silent && !busy ? this.quiet + dt : 0;
    if (this.quiet < (this.now ? 5 : (lesson.soon ?? 1.6))) return;
    this.now = lesson;
    game.hint(lesson.said());
  }
}
