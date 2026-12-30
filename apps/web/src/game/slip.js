/*
 * A slip of paper at the top of the picture that says how something is done. From its upper edge hangs a line with a
 * pennant for everything there is to learn, and each of them gets its colour once one has done it.
 */
import { sign } from './pictures.js';

const $ = (id) => document.getElementById(id);
const CLOTHS = ['#E0527B', '#FFD24A', '#27BFB0', '#8C9BF2', '#F2943A'];
const line = (width) =>
  `fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const finger =
  '<path d="M9.200 13V5.300a1.600 1.600 0 0 1 3.200 0v5.400l4.300.9c1.500.3 2.200 1.400 2 2.800l-.6 3.600c-.3 1.600-1.400 2.500-3 2.500h-3.300c-1 0-1.800-.4-2.400-1.200l-3.200-4.400c-.9-1.200.6-2.700 1.800-1.900Z" fill="#FFE3C2" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/>';
const mouse =
  '<rect x="7" y="4" width="10" height="16" rx="5" fill="#fff" stroke="currentColor" stroke-width="1.900"/><path d="M7 11V9a5 5 0 0 1 5-5v7Z" fill="#E0527B" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/>';
const ring =
  '<ellipse class="slip-ring" cx="12" cy="18.500" rx="8" ry="3.400" fill="none" stroke="#C63E68" stroke-width="1.700"/>';
/** What a hand does that no sign in the game stands for: with a mouse, and with a finger. */
const HANDS = {
  turn: [mouse, finger].map(
    (hand) =>
      `<path d="M4.200 9 1.500 12l2.700 3M19.800 9l2.700 3-2.700 3" ${line(2)}/><g class="slip-to-and-fro">${hand}</g>`,
  ),
  step: [
    `${ring}<path class="slip-press" d="M10 2.500v14l3.300-3 2.300 5 2.400-1.100-2.300-4.900 4.500-.4Z" fill="#fff" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/>`,
    `${ring}<g class="slip-press" transform="translate(1.500 -1) rotate(180 11 11)">${finger}</g>`,
  ],
  done: Array(2).fill(`<path d="m5 12.500 4.600 4.700L19.300 7" ${line(3.2)}/>`),
};
const touch = () => matchMedia('(pointer: coarse)').matches;
/** One of the hands above, or a sign as it hangs on things. */
const drawn = (name) =>
  HANDS[name] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${HANDS[name][Number(touch())]}</svg>` : sign(name);

/** The line with its pennants, so wide that there is one for each. */
function pennants(learned, now) {
  const step = 27;
  const [w, sag] = [learned.length * step, 9];
  const at = (x) => 2 + 4 * sag * (x / w) * (1 - x / w);
  const all = learned.map((is, n) => {
    const x = (n + 0.5) * step;
    const slope = (Math.atan2(at(x + 4) - at(x - 4), 8) * 180) / Math.PI;
    const look = is ? `class="is-learned" fill="${CLOTHS[n % CLOTHS.length]}"` : n === now ? 'class="is-now"' : '';
    return `<g transform="translate(${x} ${at(x).toFixed(1)}) rotate(${slope.toFixed(1)})"><path ${look} d="M-8.500 0Q0 2 8.500 0L0 18Z"/></g>`;
  });
  return `<svg viewBox="0 0 ${w} 30" style="width:${w}px" aria-hidden="true">${all.join('')}<path d="M0 2Q${w / 2} ${2 + 2 * sag} ${w} 2" fill="none" stroke="#3A4390" stroke-width="2.400" stroke-linecap="round"/></svg>`;
}

export class Slip {
  /** What there is to read, or null. */
  shown = null;
  #gone = 0;

  /** ask(): somebody has tapped it. off(): somebody wants none of this. moved(): it takes up another space. */
  constructor({ ask, off, moved }) {
    Object.assign(this, { box: $('slip'), moved });
    this.box.innerHTML = `<div class="slip-line"></div><button type="button" class="slip-ask"><i></i><span></span></button><button type="button" class="slip-off" title="Ausschalten" aria-label="Erste Schritte ausschalten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" ${line(3)}/></svg></button>`;
    const give = (act) => () => {
      act();
      // The keys belong to the game again.
      $('view').focus({ preventScroll: true });
    };
    this.box.querySelector('.slip-ask').addEventListener('click', give(ask));
    this.box.querySelector('.slip-off').addEventListener('click', give(off));
  }
  /** learned: for each pennant, has one done it? now: which of them it is about. */
  show(said, picture, learned, now) {
    const { box } = this;
    this.shown = said;
    clearTimeout(this.#gone);
    box.hidden = false;
    box.querySelector('i').innerHTML = drawn(picture);
    box.querySelector('span').textContent = said;
    this.hang(learned, now);
    box.classList.remove('is-gone', 'is-done');
    this.#again('is-new');
    this.moved();
  }
  /** Hoists what has been learned. */
  hang(learned, now = -1) {
    this.box.querySelector('.slip-line').innerHTML = pennants(learned, now);
  }
  /** One has done what it says. */
  tick(learned) {
    this.box.querySelector('i').innerHTML = drawn('done');
    this.hang(learned);
    this.#again('is-done');
  }
  hide() {
    if (!this.shown) return;
    this.shown = null;
    this.box.classList.add('is-gone');
    this.#gone = setTimeout(() => (this.box.hidden = true), 400);
    this.moved();
  }
  #again(name) {
    const { box } = this;
    box.classList.remove(name);
    void box.offsetWidth;
    box.classList.add(name);
  }
}
