/* What the page shows around the picture: the note with the next idea, the stars, and what has just come in. */
import { STAR } from '../voyage/bench.js';
import { row, sheetOf, sign, ware } from './pictures.js';
import { content, store } from './store.js';
import { count, SEASONS, WEATHERS } from './words.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(game) {
    this.game = game;
    this.pops = $('pops');
    this.bag = $('bag');
    this.shown = 0;
    const fold = (folded) => {
      store.self.folded = folded;
      store.save();
      this.note(this.goal);
      this.game.settleHint();
    };
    // Whoever asks the note is shown the way, and whoever asks for a good gets the map. Folded away, it only opens again.
    $('note').addEventListener('click', (e) => {
      const deed = e.target.closest('[data-do]');
      if (deed) this.game.act(...deed.dataset.do.split(':'));
      else if (store.self.folded) fold(false);
      else this.game.where();
    });
    $('fold').addEventListener('click', () => fold(true));
  }

  /** The next idea. goal: { text, goods } or null. It can be folded away. */
  note(goal) {
    this.goal = goal;
    const box = $('note');
    const { folded } = store.self;
    box.hidden = !goal || document.body.classList.contains('is-away');
    $('fold').hidden = box.hidden || Boolean(folded);
    if (!goal) return;
    box.classList.toggle('is-folded', Boolean(folded));
    const html = `<button type="button" class="ask" title="Zeig mir, wo" aria-expanded="${!folded}">${sign('pennant')}<span class="note-text">${goal.text}</span></button>${goal.goods ? row(goal.goods, { need: true, seek: true }) : ''}`;
    if (box.dataset.html === html) return;
    const fresh = box.dataset.text !== goal.text;
    Object.assign(box.dataset, { html, text: goal.text });
    box.innerHTML = html;
    this.game.settleHint();
    if (!fresh || folded) return;
    // In the first days a new idea shows by itself where it leads.
    if (store.world.day < 3 && !box.hidden) this.game.where({ quiet: true });
    box.classList.remove('is-new');
    void box.offsetWidth;
    box.classList.add('is-new');
  }

  /** The leaf of the calendar: the day of the season, and the weather of the day. */
  day() {
    const { season, date } = this.game.weather.over(content.start.home);
    const { weather } = this.game.weather.over(store.me.at);
    const box = $('day');
    const html = sheetOf(season, date, weather);
    if (box.dataset.html === html) return;
    box.dataset.html = html;
    box.innerHTML = html;
    const words = `Kalender: ${date}. Tag im ${SEASONS[season]}, ${WEATHERS[weather]}`;
    box.setAttribute('aria-label', words);
    box.title = words;
  }

  stars(fresh = false) {
    const box = $('stars');
    box.querySelector('b').textContent = store.me.stars;
    box.classList.remove('is-new');
    if (!fresh) return;
    void box.offsetWidth;
    box.classList.add('is-new');
  }

  /** Something has come in or gone out: chips that rise from the place where it happened. */
  pop(goods, at, { out = false, stars = 0, aside = 0 } = {}) {
    const { x, y, behind, w, h } = at
      ? this.game.eye.project(at)
      : { x: innerWidth / 2, y: innerHeight * 0.42, w: innerWidth, h: innerHeight };
    if (behind) return;
    const list = [
      ...Object.entries(goods ?? {}).map(([good, n]) => [ware(good), `${out ? '−' : '+'}${n}`]),
      ...(stars ? [[STAR, `+${stars}`]] : []),
    ];
    list.forEach(([picture, text], n) => {
      const chip = document.createElement('span');
      chip.className = `pop${out ? ' is-out' : ''}`;
      chip.innerHTML = `${picture}<b>${text}</b>`;
      chip.style.left = `${Math.min(w - 60, Math.max(60, x + aside + (n - (list.length - 1) / 2) * 92))}px`;
      chip.style.top = `${Math.min(h - 160, Math.max(110, y))}px`;
      chip.style.animationDelay = `${n * 0.09}s`;
      this.pops.append(chip);
      chip.addEventListener('animationend', () => chip.remove());
      // A page in the background draws nothing, so nothing ever ends there.
      setTimeout(() => chip.remove(), 3000);
    });
  }
  /** A word that rises from where it was heard. */
  word(say, at) {
    const { x, y, behind } = this.game.eye.project(at);
    if (behind) return;
    const chip = document.createElement('span');
    chip.className = 'pop is-word';
    chip.textContent = say;
    chip.style.left = `${x}px`;
    chip.style.top = `${y}px`;
    this.pops.append(chip);
    setTimeout(() => chip.remove(), 900);
  }
  /** What is there of the goods that have just changed, for a moment beside the crate. */
  tally(goods) {
    this.told = goods;
    this.recount();
    this.bag.classList.add('is-on');
    clearTimeout(this.shown);
    this.shown = setTimeout(() => {
      this.told = null;
      this.bag.classList.remove('is-on');
    }, 3200);
  }
  /** Something else may have used some of it meanwhile. */
  recount() {
    if (!this.told) return;
    const { reach } = store;
    this.bag.innerHTML = Object.keys(this.told)
      .slice(0, 3)
      .map(
        (good) =>
          `<span class="ware" title="${count(good, reach[good] ?? 0)}">${ware(good)}<b>${reach[good] ?? 0}</b></span>`,
      )
      .join('');
  }
}
