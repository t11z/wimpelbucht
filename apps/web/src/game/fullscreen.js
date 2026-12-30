/* The picture without the browser around it, where a browser can do that. */

const root = document.documentElement;
/** Whoever has put the page on the home screen has no browser around it anyway. */
const isApp = ['fullscreen', 'standalone'].some((mode) => matchMedia(`(display-mode: ${mode})`).matches);
/** On an iPad every long stroke downwards would end it again, and the game is full of them. */
const isPad =
  /iPad|iPhone/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const LARGER = 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5';
const SMALLER = 'M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5';
const picture = (path) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const fullscreen = {
  can: Boolean(document.fullscreenEnabled) && !isApp && !isPad,
  get on() {
    return Boolean(document.fullscreenElement);
  },
  async turn(on = !this.on) {
    try {
      await (on ? root.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen());
    } catch {
      // The browser does not want to. Then everything stays as it is.
    }
  },
  /** hear(on): it has changed, by a button or by a key. */
  watch(hear) {
    document.addEventListener('fullscreenchange', () => hear(this.on));
  },
  /** The button for it, or none. make(name, picture, act) builds one. */
  buttons(make) {
    if (!this.can) return [];
    const one = make('Vollbild', picture(LARGER), () => this.turn());
    this.watch((on) => {
      const name = on ? 'Vollbild verlassen' : 'Vollbild';
      one.innerHTML = picture(on ? SMALLER : LARGER);
      one.title = name;
      one.setAttribute('aria-label', name);
    });
    return [one];
  },
};
