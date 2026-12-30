/*
 * What somebody says: one bubble at a time, word by word, with the voices of Plauderkiste. A line
 * waits until its reader goes on. Only remarks go by themselves, and nothing ever waits for them.
 */
import { wordStarts } from '../voice.js';

const PACE = 0.62;
/** So loud a whisper is. */
const LOW = 0.42;
const now = () => performance.now() / 1000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Whatever goes on in small letters is still the same sentence. */
const SENTENCE = /[^.!?…]*[.!?…]+[“”»«)]*(?=\s+[^a-zäöüß\s]|\s*$)/g;
const letters = (text) => text.replace(/[^\p{L}]/gu, '');
/** The way one speaks somewhere: this word after every sentence, and small letters for whoever whispers. */
function mannered(text, { ends, low }) {
  const said = ends
    ? text
        .replace(SENTENCE, (one) => (letters(one) === letters(ends) ? one : `${one} ${ends}`))
        .replace(/[^.!?…“”»«)\s]\s*$/, (last) => `${last.trimEnd()}. ${ends}`)
    : text;
  return low ? said.toLocaleLowerCase('de') : said;
}

export class Talk {
  /** Whoever may speak: id -> { name, voice, head: () => a place in the world, actor, pen }. pen: their colour. */
  people = new Map();
  bubble = null;
  /**
   * Free room for bubbles on the page: pixels taken at the top, right, bottom and left. A fifth number
   * says from which height on the left side is free as well, as it is below a row of buttons.
   */
  area = () => [70, 0, 0, 0];
  /** Called with every line that is read, so that somebody can count them. */
  onLine = () => {};
  /** How one speaks where one is: { ends, low }, see mannered(). */
  manner = () => ({ ends: null, low: false });

  constructor({ sound, project, bubbles, answers, live }) {
    Object.assign(this, { sound, project, bubbles, answers, live });
  }

  /**
   * One line. Returns when the reader goes on, or with the number of the answer that was picked.
   * A free line returns at once. from: a place in the world, for a voice whose owner is nowhere to be seen.
   */
  say(id, line, { mood = null, free = false, ask: options = null, feel = 3, from = null } = {}) {
    this.hush();
    const { name, voice, actor, pen } = this.people.get(id);
    const manner = this.manner();
    const text = mannered(line, manner);
    const ask = options?.map((one) => mannered(one, manner)) ?? null;
    const words = wordStarts(text, 2).map((w) => ({ ...w, start: w.start * PACE, ms: w.ms * PACE }));
    const seconds = (words.at(-1).start + words.at(-1).ms) / 1000;
    const element = document.createElement('div');
    element.className = `bubble is-${id}${manner.low ? ' is-low' : ''}`;
    if (pen) element.style.setProperty('--speaker', pen);
    const label = document.createElement('span');
    label.className = 'bubble-name';
    label.textContent = name;
    const body = document.createElement('p');
    for (const { word, start } of words) {
      const span = document.createElement('span');
      span.className = 'w';
      span.textContent = word;
      span.style.animationDelay = `${Math.round(start)}ms`;
      body.append(span, ' ');
    }
    element.append(label, body);
    if (!free && !ask)
      element.insertAdjacentHTML(
        'beforeend',
        '<svg class="more" viewBox="0 0 20 24" aria-hidden="true"><path d="M2 2h16L10 22Z"/></svg>',
      );
    this.bubbles.replaceChildren(element);
    this.live.textContent = `${name}: ${text}`;
    this.bubble = {
      id,
      element,
      free,
      ask,
      from,
      full: now() + seconds,
      until: free ? now() + seconds + 2.2 + text.length * 0.045 : Infinity,
    };
    actor?.talk(seconds);
    if (mood) actor?.feel(mood, seconds + feel);
    this.sound.speak(words, voice, manner.low ? LOW : 1);
    this.place();
    if (free) return Promise.resolve();
    this.onLine(id);
    if (!ask) return new Promise((done) => (this.turn = done));
    return this.offer(ask);
  }

  /** Is there a line that waits for its reader? */
  get waiting() {
    return Boolean(this.bubble && !this.bubble.free);
  }
  get full() {
    return !this.bubble || now() >= this.bubble.full;
  }
  /** Seconds until the last word of the line stands. */
  get left() {
    return this.bubble ? Math.max(0, this.bubble.full - now()) : 0;
  }
  /** The first press shows the whole line, the next one goes on. */
  advance() {
    const { bubble } = this;
    if (!bubble || bubble.free) return false;
    if (!this.full) this.complete();
    else if (!bubble.ask) {
      const { turn } = this;
      this.turn = null;
      turn?.();
    }
    return true;
  }
  complete() {
    const { bubble } = this;
    bubble.element.classList.add('is-full');
    bubble.full = 0;
    this.people.get(bubble.id).actor?.hush();
    this.sound.hush();
  }
  hush() {
    if (!this.bubble) return;
    this.people.get(this.bubble.id).actor?.hush();
    this.bubble.element.remove();
    this.bubble = null;
    this.sound.hush();
  }

  /** Answers to choose from, once the line stands. */
  async offer(options) {
    const { bubble, answers } = this;
    while (this.bubble === bubble && !this.full) await new Promise((done) => setTimeout(done, 40));
    // Somebody has left in the middle of the line. Then nobody waits for an answer any more.
    if (this.bubble !== bubble) return new Promise(() => {});
    return new Promise((done) => {
      const buttons = options.map((text, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        const key = document.createElement('kbd');
        key.textContent = i + 1;
        button.append(key, text);
        button.addEventListener('click', () => this.choose?.(i));
        return button;
      });
      this.choose = (i) => {
        if (!options[i]) return;
        this.choose = null;
        answers.hidden = true;
        done(i);
      };
      answers.replaceChildren(...buttons);
      answers.hidden = false;
      // The first press after a line must not pick an answer, so the focus goes there without a press.
      if (matchMedia('(pointer: fine)').matches) buttons[0].focus({ preventScroll: true });
    });
  }
  /** Takes everything away, for example when the reader leaves. */
  stop() {
    this.hush();
    this.turn = null;
    this.choose = null;
    this.answers.hidden = true;
  }

  /** Keeps the bubble above the head it belongs to, inside the free part of the page. */
  place() {
    const { bubble } = this;
    if (!bubble) return;
    if (now() > bubble.until) {
      this.hush();
      return;
    }
    const { element } = bubble;
    element.classList.toggle('is-said', this.full);
    const head = this.project((bubble.from ?? this.people.get(bubble.id).head)());
    // Whoever is behind one is heard from above.
    if (head.behind) Object.assign(head, { x: head.w / 2, y: 0 });
    const { offsetWidth: bw, offsetHeight: bh } = element;
    const [top, right, bottom, left, free = Infinity] = this.area();
    const y1 = head.h - bottom - 12 - (this.answers.hidden ? 0 : this.answers.offsetHeight + 14);
    let y = clamp(head.y - bh - 20, top, Math.max(top, y1 - bh));
    if (y > free - 24) y = Math.max(y, free);
    const [x0, x1] = [(y >= free ? 0 : left) + 12, head.w - right - 12];
    const x = clamp(head.x - bw * 0.42, x0, Math.max(x0, x1 - bw));
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    element.style.setProperty('--tail', `${clamp(head.x - x, 34, bw - 34).toFixed(0)}px`);
    // A bubble that had to move away from its head shows no tail at all.
    const off = head.behind || head.x < x0 - 30 || head.x > x1 + 30 || head.y < y + bh - 30;
    element.classList.toggle('is-off', off || Boolean(bubble.from));
  }
}
