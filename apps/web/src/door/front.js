/*
 * The page one stands in front of before the game begins. It is as flat as a sheet of paper as long as there is only a
 * code to be typed in. After that the bay itself is behind it (view.js), just as it is right now.
 */
import './door.css';
import { fullscreen } from '../game/fullscreen.js';
import { garland } from './garland.js';
import { opened } from './opened.js';
import { pennant } from './pennant.js';

const box = document.createElement('section');
box.className = 'door';
box.innerHTML = `<div class="door-tools"></div><div class="door-page"><h1>${garland('Wimpelbucht')}</h1><div class="door-room"></div><p class="door-says" role="status"></p></div>`;
/** Where there is something to choose. */
export const room = box.querySelector('.door-room');
const says = box.querySelector('.door-says');
const loading = document.getElementById('loading');

export const say = (text = '') => {
  says.textContent = text;
};

/** The bay behind the page, once there is a picture of it. */
let view = null;
let menu = null;

/** Lays the page over whatever is there. */
export function show() {
  if (!box.isConnected) document.body.append(box);
  box.hidden = false;
  box.classList.toggle('is-view', Boolean(view?.runs));
}
/** The page is gone, and one hears what is being built. The bay stands still until somebody else moves it. */
export function wait() {
  box.hidden = true;
  view?.stop();
  document.body.classList.toggle('has-view', Boolean(view));
  loading.classList.remove('is-done');
}

/** On a flat page there is only room beside the others, on any other one below them. */
function cover() {
  const { left, top } = room.getBoundingClientRect();
  if (!view || !top) return;
  const flat = innerHeight <= 520;
  view.cover(flat ? innerWidth - left : 0, flat ? 0 : innerHeight - top);
}
new ResizeObserver(cover).observe(room);
addEventListener('resize', cover);

const GEAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M12 3.200v3M12 17.800v3M3.200 12h3M17.800 12h3M5.800 5.800l2 2M16.200 16.200l2 2M18.200 5.800l-2 2M7.800 16.200l-2 2" stroke-width="3.400"/><circle cx="12" cy="12" r="5.900" fill="#C9CFF2" stroke-width="2"/><circle cx="12" cy="12" r="2" fill="#fff" stroke-width="2"/></svg>';
const button = (name, picture, act) => {
  const one = Object.assign(document.createElement('button'), {
    type: 'button',
    className: 'tool is-round',
    title: name,
    innerHTML: picture,
  });
  one.setAttribute('aria-label', name);
  one.addEventListener('click', act);
  return one;
};

/**
 * Shows the bay behind the page. now: { seed, day, time }, or null for the very first morning. people: who lives there.
 * home(menu): what the settings say about the household. Returns the settings.
 */
export async function lift({ now, people, home }) {
  if (!view) {
    // Nothing of the game is to be seen until it has begun.
    document.body.classList.add('is-before');
    const [{ View }, { Menu }, { raise, sound }] = await Promise.all([
      import('./view.js'),
      import('../game/menu.js'),
      import('../scenery.js'),
    ]);
    view = new View(await raise());
    menu = new Menu(document.getElementById('menu'), { sound, home });
    box.querySelector('.door-tools').append(
      ...fullscreen.buttons(button),
      button('Einstellungen', GEAR, () => menu.show()),
    );
  }
  view.sky(now);
  await view.people(people);
  view.run();
  loading.classList.add('is-done');
  document.body.classList.remove('has-view');
  show();
  return menu;
}
/** Things have changed in the bay while one stands in front of it. */
export function renew({ now, people }) {
  view?.sky(now);
  view?.people(people);
}
/** The one large button that most people are looking for. */
export function onward({ flag, name, note, act }) {
  const one = Object.assign(document.createElement('button'), { type: 'button', className: 'door-go' });
  one.innerHTML = `${pennant(flag)}<b></b><span></span>`;
  one.querySelector('b').textContent = name;
  one.querySelector('span').textContent = note;
  one.addEventListener('click', act);
  return one;
}
/** Somebody is pointed at, and waves. */
export const greet = (id) => view?.greet(id);

/** The game begins. It takes over the picture, and everything else of the page goes. */
export function close() {
  wait();
  view?.clear();
  menu?.release();
  box.remove();
  opened.title = Boolean(view);
}
