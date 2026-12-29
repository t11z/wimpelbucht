/* The first steps on land: how one walks, and whom one asks for the way. Whoever knows it already is not told. */
import { store } from './store.js';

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
/** This one waits until it is needed, on whatever day that is. */
const PICK = {
  id: 'pick',
  far: Infinity,
  soon: 0.4,
  said: () =>
    `Das ist reif. ${touch() ? 'Tipp' : 'Klick'} es an, dann nimmst du den Korb. Beim Weiterlaufen pflückst du alles Reife am Weg.`,
};
/** And this one until the watering can is out, and more than one plant is thirsty. */
const CAN = {
  id: 'can',
  far: Infinity,
  soon: 0.2,
  said: () => 'Beim Weiterlaufen gießt du jede durstige Pflanze am Weg, solange du die Kanne hältst.',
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
  /** Learned by doing, by what: 'walk', 'point', 'note', 'pick', 'can' or 'map'. */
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
  /**
   * Only in the first days, and never in the middle of something. walked: how far one has come so far. ripe(): something
   * close by waits to be picked. can(): the watering can is out, and close by there is more that is thirsty.
   */
  move(dt, { walked, busy, ripe, can }) {
    const { game } = this;
    const learned = store.self.seen.lessons ?? [];
    const first = store.world.day < 3 ? LESSONS.find(({ id }) => !learned.includes(id)) : null;
    const lesson =
      !learned.includes(CAN.id) && can()
        ? CAN
        : !learned.includes(PICK.id) && ripe()
          ? PICK
          : (first ?? (learned.includes(MAP.id) ? null : MAP));
    if (this.now && this.now !== lesson) this.hush();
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
