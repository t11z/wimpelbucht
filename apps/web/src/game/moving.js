/* The settings of whoever plays alone: how the own bay gets to the server of a household. */
import { boxed } from '../door/box.js';
import { store } from './store.js';

const el = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/** It takes the place that the household has in the settings of the others (door/hosting.js). */
export class Hosting {
  section = el('section', 'menu-moving');
  /** It stands below everything else: most of the time nobody moves. */
  isLast = true;

  /** menu.page(title, element) shows a page of its own. */
  constructor(menu) {
    this.menu = menu;
    const go = Object.assign(el('button', 'plain-button', 'Umzugskarton packen'), { type: 'button' });
    go.addEventListener('click', () => this.pack());
    this.section.append(
      el('h3', '', 'Umzug'),
      el('p', '', 'Spielt ihr zu mehreren auf einem eigenen Server? Dann kann deine Bucht mitkommen.'),
      go,
    );
  }
  show() {
    this.section.hidden = !store.moves;
  }

  async pack() {
    const sheet = el('div', 'menu-moving');
    const box = Object.assign(el('textarea', ''), { readOnly: true, rows: 5, spellcheck: false });
    box.setAttribute('aria-label', 'Deine Bucht als Text');
    const copy = Object.assign(el('button', 'main-button', 'Kopieren'), { type: 'button' });
    const says = el('p', 'menu-says');
    says.setAttribute('role', 'status');
    copy.addEventListener('click', async () => {
      box.select();
      let done = false;
      try {
        // Inside of another page one may not ask for the clipboard, and the old way works all the same.
        done = document.execCommand('copy');
        if (!done) {
          await navigator.clipboard.writeText(box.value);
          done = true;
        }
      } catch {
        done = false;
      }
      says.textContent = done ? 'Kopiert.' : 'Bitte markiere den Text und kopiere ihn selbst.';
    });
    sheet.append(
      el(
        'p',
        '',
        'Hier ist alles drin: deine Bucht, dein Haus, dein Boot und du. Kopiere den Text und wähle am Eingang des Servers „Ich bringe meine Bucht mit“, bevor dort jemand einzieht.',
      ),
      box,
      copy,
      says,
      el(
        'p',
        'menu-small',
        'Deine Bucht hier bleibt, wie sie ist. Was du danach in der einen tust, weiß die andere nicht.',
      ),
    );
    this.menu.page('Umzugskarton', sheet);
    box.value = await boxed(store.moves);
  }
}
