/* The settings, as a sheet in the middle of the picture. As long as it lies there, the game waits. */
import { fullscreen } from './fullscreen.js';
import { set, settings } from './settings.js';

/** Somebody from the back, and where the camera is. */
const child =
  '<path d="M44 74c0-12 5-19 16-19s16 7 16 19Z" fill="#D8433B"/><path d="M51 73h7v9h-7ZM62 73h7v9h-7Z" fill="#5B3B2A"/><circle cx="60" cy="40" r="18" fill="#2F9C8F"/><path d="M44 45c1 8 7 13 16 13s15-5 16-13c-4 6-28 6-32 0Z" fill="#23786F"/>';
const camera = (x, y) =>
  `<g transform="translate(${x} ${y})"><rect x="-13" y="-8" width="26" height="17" rx="5" fill="#2B3170"/><path d="M-5-8l2-4h6l2 4Z" fill="#2B3170"/><circle r="5.400" fill="#C9CFF2"/><circle r="2.400" fill="#2B3170"/></g>`;
const ground = '<ellipse cx="60" cy="84" rx="50" ry="17" fill="#A9DD8B"/>';
const CAMERAS = {
  free: [
    'Frei',
    'Du drehst sie selbst, wohin du willst.',
    `${ground}<path d="M15 84c6 13 24 20 45 20s39-7 45-20" fill="none" stroke="#2B3170" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/><path d="m9 91 6-9 8 7M97 89l8-7 6 9" fill="none" stroke="#2B3170" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/>${child}${camera(82, 100)}`,
  ],
  behind: [
    'Hinter dir',
    'Sie bleibt in deinem Rücken und dreht sich mit.',
    `${ground}<path d="M60 84v12" stroke="#2B3170" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>${child}${camera(60, 105)}`,
  ],
};
const KEYS = {
  free: ['W A S D', 'gehen, die Pfeiltasten können es auch'],
  behind: ['W A S D', 'vor, drehen, zurück, die Pfeiltasten können es auch'],
};
const MOUSE = [
  ['Klick', 'hingehen, oder etwas tun'],
  ['Ziehen', 'umsehen'],
  ['Mausrad', 'näher heran oder weiter weg'],
  ['Eingabe', 'tun, was hier möglich ist'],
  ['L, K, M', 'Lager, Kalender, Landkarte'],
  ['Esc', 'diese Einstellungen'],
];
const FINGERS = [
  ['Tippen', 'hingehen, oder etwas tun'],
  ['Wischen', 'umsehen'],
  ['Zwei Finger', 'näher heran oder weiter weg'],
];
const touch = matchMedia('(pointer: coarse)').matches;
const speaker =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Z" fill="currentColor"/><g class="on"><path d="M15.500 9.200a4 4 0 0 1 0 5.600"/><path d="M18.200 6.600a7.600 7.600 0 0 1 0 10.800"/></g><path class="off" d="m16 9.500 5 5m0-5-5 5"/></svg>';

/** What there is to say about the first steps (lessons.js), and whether they lie ready. */
function stepsIn({ on, known, all }) {
  if (known === all) return 'Du kennst schon alles. Schaltest du sie ein, fangen sie noch einmal von vorn an.';
  const so = known ? ` ${known} von ${all} kennst du schon.` : '';
  return on
    ? `Kleine Zettel zeigen dir, wie hier alles geht.${so}`
    : `Kleine Zettel, die dir zeigen, wie hier alles geht.${so} Gerade sind sie weggeräumt.`;
}

/** What the game is called, which one it is, and what it comes with. */
function aboutPage() {
  const sheet = document.createElement('div');
  sheet.className = 'menu-about';
  sheet.innerHTML = `<p><b>Wimpelbucht ${__VERSION__}</b></p>
    <p>Eine Bucht für alle, die zusammen wohnen.</p>
    <p>Das Programm ist freie Software, die Figuren, ihre Gespräche und Geschichten sind es nicht. Was wofür gilt, steht bei den <a href="https://github.com/t11z/wimpelbucht#license" target="_blank" rel="noreferrer">Quellen des Spiels</a>.</p>
    <p>Mit dabei sind Schriften und Programme von anderen, unter <a href="licenses.txt" target="_blank">ihren eigenen Lizenzen</a>.</p>`;
  return sheet;
}

const round = (className, name, path) =>
  `<button type="button" class="tool is-round ${className}" aria-label="${name}" title="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;

export class Menu {
  open = false;
  /** What to do when the page that lies on top of the settings is left. */
  #gone = null;
  /**
   * changed(name): something has been set. closed(): the game goes on. home(menu): the household, for whoever does not
   * play alone. It has a section and hears show() whenever the settings are opened. title(): back to the title, for
   * whoever is not there anyway. lessons(): the first steps, or nothing as long as nobody plays.
   */
  constructor(
    element,
    { sound, changed = () => {}, closed = () => {}, home = null, title = null, lessons = () => null },
  ) {
    Object.assign(this, { element, sound, changed, closed, lessons });
    const cards = Object.entries(CAMERAS).map(
      ([id, [name, words, picture]]) =>
        `<button type="button" role="radio" class="menu-choice" data-camera="${id}"><svg viewBox="4 16 112 102" aria-hidden="true">${picture}</svg><b>${name}</b><span>${words}</span></button>`,
    );
    element.innerHTML = `<div class="menu-sheet">
      <header>${round('menu-back', 'Zurück', 'M14.500 5.500 8 12l6.500 6.500')}<h2 id="menu-title"></h2>${round('menu-shut', 'Schließen', 'm6 6 12 12M18 6 6 18')}</header>
      <div class="menu-page" hidden></div>
      <div class="menu-main"><h3 id="menu-camera">Kamera</h3><div class="menu-choices" role="radiogroup" aria-labelledby="menu-camera">${cards.join('')}</div>
      <h3 id="menu-sound">Ton</h3><div class="menu-sound"><button type="button" id="sound" class="tool is-round" aria-label="Ton">${speaker}</button><input type="range" min="0" max="10" step="1" aria-label="Lautstärke"></div>
      <div class="menu-steps"><h3 id="menu-steps">Erste Schritte</h3><div class="menu-switch"><p></p><button type="button" id="steps" role="switch" class="switch" aria-labelledby="menu-steps"><i></i></button></div></div>
      <h3>${touch ? 'Mit den Fingern' : 'Tasten und Maus'}</h3><dl class="menu-keys"></dl></div>
    </div>`;
    this.main = element.querySelector('.menu-main');
    this.top = element.querySelector('.menu-page');
    this.home = home?.(this) ?? null;
    if (this.home) this.main[this.home.isLast ? 'append' : 'prepend'](this.home.section);
    this.main.append(this.#foot(title));
    const [slider, mute] = [element.querySelector('input'), element.querySelector('#sound')];
    element.addEventListener('click', (e) => {
      const card = e.target.closest('[data-camera]');
      if (card) this.#set('camera', card.dataset.camera);
      else if (e.target === element || e.target.closest('.menu-shut')) this.close();
      else if (e.target.closest('.menu-back')) this.page();
      else if (e.target.closest('#sound')) this.#set('mute', !settings.mute && settings.loud > 0);
      else if (e.target.closest('#steps')) {
        const steps = this.lessons();
        steps.turn(!steps.on);
        this.#draw();
      }
    });
    slider.addEventListener('input', () => {
      this.#set('loud', Number(slider.value));
      this.#set('mute', false);
    });
    // One hears how loud it is as soon as one lets go.
    slider.addEventListener('change', () => this.sound.ready && this.sound.bell(660, 0, 0.12));
    // Nothing of what is pressed here reaches the game.
    element.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') this.close();
      const at = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key);
      if (at < 0 || !e.target.matches('[data-camera]')) return;
      e.preventDefault();
      const other = element.querySelector('[data-camera][aria-checked="false"]');
      other.focus();
      this.#set('camera', other.dataset.camera);
    });
    Object.assign(this, { slider, mute });
    this.#hear();
  }
  show() {
    if (this.open) return;
    this.open = true;
    this.page();
    this.#draw();
    this.home?.show();
    this.element.hidden = false;
    this.element.focus({ preventScroll: true });
  }
  /** The way out, and what the game is. */
  #foot(title) {
    const foot = document.createElement('footer');
    const ways = Object.assign(document.createElement('div'), { className: 'menu-ways' });
    const button = (text, act) => {
      const one = Object.assign(document.createElement('button'), {
        type: 'button',
        className: 'plain-button',
        textContent: text,
      });
      one.addEventListener('click', act);
      return one;
    };
    if (title) ways.append(button('Zum Hauptmenü', title));
    if (fullscreen.can) {
      const names = ['Vollbild', 'Vollbild verlassen'];
      const one = button(names[Number(fullscreen.on)], () => fullscreen.turn());
      fullscreen.watch((on) => (one.textContent = names[Number(on)]));
      ways.append(one);
    }
    ways.append(button('Über das Spiel', () => this.page('Über das Spiel', aboutPage())));
    foot.append(
      ways,
      Object.assign(document.createElement('p'), {
        textContent: 'Gespeichert wird von selbst. Du kannst jederzeit aufhören.',
      }),
    );
    return foot;
  }
  /** Gives the sheet back, so that somebody else can write on it. */
  release() {
    this.close();
    this.element.replaceWith(this.element.cloneNode(false));
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.page();
    this.element.hidden = true;
    // The keys belong to the game again, and Enter must not press the gear.
    document.activeElement?.blur?.();
    this.closed();
  }
  /** Lays a page on top of the settings, or takes it away again. gone: called when it is left, however that happens. */
  page(title = '', content = null, gone = null) {
    this.#gone?.();
    this.#gone = gone;
    const { element, main, top } = this;
    element.querySelector('#menu-title').textContent = content ? title : 'Einstellungen';
    element.querySelector('.menu-back').hidden = !content;
    main.hidden = Boolean(content);
    top.hidden = !content;
    top.replaceChildren(...(content ? [content] : []));
    element.firstElementChild.scrollTop = 0;
    // What had the focus may be gone, and then Escape would be heard by the game.
    if (this.open) element.focus({ preventScroll: true });
  }
  #set(name, value) {
    if (name === 'loud' || name === 'mute') this.sound.unlock();
    set(name, value);
    this.#hear();
    this.#draw();
    this.changed(name);
  }
  #hear() {
    this.sound.set(settings.mute ? 0 : settings.loud / 10);
  }
  #draw() {
    const { element } = this;
    for (const card of element.querySelectorAll('[data-camera]')) {
      const on = card.dataset.camera === settings.camera;
      card.setAttribute('aria-checked', String(on));
      card.tabIndex = on ? 0 : -1;
    }
    const quiet = settings.mute || settings.loud === 0;
    this.mute.setAttribute('aria-pressed', String(!quiet));
    this.slider.value = String(quiet ? 0 : settings.loud);
    const steps = this.lessons();
    element.querySelector('.menu-steps').hidden = !steps;
    if (steps) {
      element.querySelector('.menu-steps p').textContent = stepsIn(steps);
      element.querySelector('#steps').setAttribute('aria-checked', String(steps.on));
    }
    const list = touch ? FINGERS : [KEYS[settings.camera], ...MOUSE];
    element.querySelector('dl').innerHTML = list
      .map(([key, words]) => `<div><dt>${key}</dt><dd>${words}</dd></div>`)
      .join('');
  }
}
